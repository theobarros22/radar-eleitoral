import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

// ============================================================
// EDGE FUNCTION: calcular-scores-v1 (Motor Territorial v1)
// ------------------------------------------------------------
// Roda o modelo territorial_v1 em modo SHADOW: grava snapshots
// versionados em score_snapshots/score_execucoes SEM tocar em
// scores_territoriais (saída do v0). Comparação v0×v1 na War Room.
//
// Princípios (MODEL_V1_SPEC / DIRETOR_IA_TERRITORIAL_ARCHITECTURE):
//  - números vêm de SQL determinístico (fn_territorio_v1_zonas,
//    fn_aderencia_demografica_zonas) — nada é inventado aqui;
//  - dimensão indisponível = null + pesos renormalizados, nunca zero fake;
//  - todo snapshot carrega confiança 0-100 e componentes_json auditável.
// ============================================================

interface Input {
  campanha_id: string;
  sg_uf: string;
  ano_base?: number; // eleição usada como histórico (default 2022)
  cd_cargo?: number; // default 6 = Deputado Federal
}

const IAT_PESOS_DEFAULT = { demografica: 0.35, tematica: 0.3, digital: 0.2, historica: 0.15 };
const PRIORIDADE_PESOS_DEFAULT = { ioc: 0.6, iat: 0.4 };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
    );

    const { campanha_id, sg_uf, ano_base = 2022, cd_cargo = 6 }: Input = await req.json();
    if (!campanha_id || !sg_uf) {
      return json({ error: "campanha_id e sg_uf obrigatórios" }, 400);
    }

    // 1. Campanha (via userClient — RLS valida o dono) + modelo v1
    const { data: campanha, error: campErr } = await userClient
      .from("campanhas")
      .select("id, nr_candidato, sg_partido, bloco_partidos")
      .eq("id", campanha_id)
      .single();
    if (campErr || !campanha) return json({ error: "Campanha não encontrada" }, 404);

    const { data: modelo, error: modErr } = await adminClient
      .from("modelos_score")
      .select("id, codigo, pesos_json, status")
      .eq("codigo", "territorial_v1")
      .single();
    if (modErr || !modelo) return json({ error: "Modelo territorial_v1 não registrado (rodar migration 046)" }, 500);

    await consumeUsage(userClient, campanha_id, "score_recalculations");

    const pesos = modelo.pesos_json ?? {};
    const bloco: string[] = campanha.bloco_partidos?.length
      ? campanha.bloco_partidos
      : (pesos.bloco_default_hipotese ?? []);
    if (!bloco.length) return json({ error: "Bloco partidário não configurado (campanhas.bloco_partidos)" }, 400);

    // 2. Execução auditável
    const { data: exec, error: execErr } = await adminClient
      .from("score_execucoes")
      .insert({
        modelo_id: modelo.id,
        campanha_id,
        parametros_json: { sg_uf, ano_base, cd_cargo, bloco, bloco_origem: campanha.bloco_partidos?.length ? "campanha" : "hipotese_default" },
      })
      .select("id")
      .single();
    if (execErr) throw execErr;

    try {
      // 3. Insumos determinísticos (SQL)
      const { data: zonas, error: zonasErr } = await adminClient.rpc("fn_territorio_v1_zonas", {
        p_uf: sg_uf,
        p_ano: ano_base,
        p_cargo: cd_cargo,
        p_bloco: bloco,
        p_prior_m: pesos.prior_m ?? 1000,
      });
      if (zonasErr) throw zonasErr;
      if (!zonas?.length) {
        throw new Error(
          `Sem dados validados por cargo para ${sg_uf}/${ano_base}/cargo ${cd_cargo}. ` +
            `Verifique importação TSE e status_cargo='validado'.`,
        );
      }

      // 4. Aderência demográfica (só se houver config estruturada do alvo)
      const { data: perfil } = await adminClient
        .from("candidato_perfil")
        .select("perfil_alvo_demografico")
        .eq("campanha_id", campanha_id)
        .maybeSingle();

      const alvo = perfil?.perfil_alvo_demografico as
        | { generos?: string[]; faixas_etarias?: string[] }
        | null;

      let demoPorZona = new Map<string, { share_alvo: number; aderencia: number }>();
      const temAlvoDemografico = Boolean(alvo?.generos?.length || alvo?.faixas_etarias?.length);
      if (temAlvoDemografico) {
        const { data: demo, error: demoErr } = await adminClient.rpc("fn_aderencia_demografica_zonas", {
          p_uf: sg_uf,
          p_ano: ano_base,
          p_generos: alvo?.generos?.length ? alvo.generos : null,
          p_faixas: alvo?.faixas_etarias?.length ? alvo.faixas_etarias : null,
        });
        if (demoErr) throw demoErr;
        demoPorZona = new Map(
          (demo ?? []).map((d: any) => [`${d.cd_municipio}-${d.nr_zona}`, { share_alvo: Number(d.share_alvo), aderencia: Number(d.aderencia) }]),
        );
      }

      // 5. Aderência histórica = percentil do share suavizado do bloco
      const sharesOrdenados = zonas
        .map((z: any) => Number(z.share_bloco_suavizado ?? 0))
        .sort((a: number, b: number) => a - b);
      const percentilShare = (v: number) => {
        let lo = 0;
        for (const s of sharesOrdenados) {
          if (s < v) lo++;
          else break;
        }
        return sharesOrdenados.length > 1 ? (lo / (sharesOrdenados.length - 1)) * 100 : 50;
      };

      // 6. IAT com renormalização sobre dimensões DISPONÍVEIS
      const iatPesos = pesos.iat_pesos_hipotese ?? IAT_PESOS_DEFAULT;
      const prioridadePesos = pesos.prioridade_pesos_hipotese ?? PRIORIDADE_PESOS_DEFAULT;
      const hoje = new Date().toISOString().slice(0, 10);

      const snapshots = zonas.map((z: any) => {
        const chave = `${z.cd_municipio}-${z.nr_zona}`;
        const demo = temAlvoDemografico ? demoPorZona.get(chave) ?? null : null;
        const historica = percentilShare(Number(z.share_bloco_suavizado ?? 0));

        // dimensões: valor null = não conectada (temática/digital ainda sem fonte)
        const dims: Record<string, number | null> = {
          demografica: demo ? demo.aderencia : null,
          tematica: null,
          digital: null,
          historica,
        };
        let pesoTotal = 0;
        let acumulado = 0;
        for (const [dim, valor] of Object.entries(dims)) {
          if (valor !== null) {
            const p = iatPesos[dim] ?? 0;
            pesoTotal += p;
            acumulado += p * valor;
          }
        }
        const iat = pesoTotal > 0 ? round2(acumulado / pesoTotal) : null;
        const ioc = Number(z.ioc);
        const scorePrioridade = iat !== null
          ? round2(prioridadePesos.ioc * ioc + prioridadePesos.iat * iat)
          : round2(ioc); // sem IAT calculável, prioridade = IOC puro (declarado)

        return {
          campanha_id,
          territorio_tipo: "zona",
          territorio_id: chave,
          modelo_id: modelo.id,
          data_referencia: hoje,
          ioc,
          iat,
          concorrencia: round2(Number(z.hhi_concorrencia) * 100),
          confianca: Number(z.confianca),
          score_prioridade: scorePrioridade,
          componentes_json: {
            ano_base,
            cd_cargo,
            eleitorado: z.eleitorado,
            votos_validos: z.votos_validos,
            volume_bloco: z.volume_bloco,
            share_bloco_bruto: z.share_bloco_bruto,
            share_bloco_suavizado: z.share_bloco_suavizado,
            comparecimento_valido: z.comparecimento_valido,
            hhi: z.hhi_concorrencia,
            pool_enderecavel: z.pool_enderecavel,
            oportunidade: z.oportunidade,
            iat_dims: dims,
            iat_pesos_renormalizados: pesoTotal > 0 ? pesoTotal : null,
            share_alvo_demografico: demo?.share_alvo ?? null,
            lat_centro: z.lat_centro,
            lon_centro: z.lon_centro,
            nm_municipio: z.nm_municipio,
          },
          evidencias_json: {
            fontes: ["tse_votacao_secao", "tse_perfil_eleitorado", "tse_locais_votacao"],
            bloco,
            limitacoes: [
              ...(demo ? [] : ["aderencia_demografica indisponível: configurar candidato_perfil.perfil_alvo_demografico"]),
              "aderencia_tematica não conectada (inteligência territorial pendente)",
              "dimensão digital não conectada (Fase 2 do plano)",
            ],
          },
        };
      });

      // 7. Upsert dos snapshots (imutáveis por dia: onConflict na chave natural)
      const BATCH = 500;
      for (let i = 0; i < snapshots.length; i += BATCH) {
        const { error: snapErr } = await adminClient
          .from("score_snapshots")
          .upsert(snapshots.slice(i, i + BATCH), {
            onConflict: "campanha_id,territorio_tipo,territorio_id,modelo_id,data_referencia",
          });
        if (snapErr) throw snapErr;
      }

      await adminClient
        .from("score_execucoes")
        .update({
          finalizado_em: new Date().toISOString(),
          status: "success",
          territorios_processados: snapshots.length,
          metricas_json: {
            media_ioc: avg(snapshots.map((s: any) => s.ioc)),
            media_iat: avg(snapshots.map((s: any) => s.iat).filter((v: any) => v !== null)),
            media_confianca: avg(snapshots.map((s: any) => s.confianca)),
            zonas_sem_iat: snapshots.filter((s: any) => s.iat === null).length,
          },
        })
        .eq("id", exec.id);

      return json({
        ok: true,
        modelo: "territorial_v1",
        modo: modelo.status, // testing/shadow — NÃO substitui o v0 na UI
        zonas_calculadas: snapshots.length,
        media_ioc: avg(snapshots.map((s: any) => s.ioc)),
        media_iat: avg(snapshots.map((s: any) => s.iat).filter((v: any) => v !== null)),
        media_confianca: avg(snapshots.map((s: any) => s.confianca)),
        limitacoes_globais: [
          ...(temAlvoDemografico ? [] : ["IAT sem dimensão demográfica: configure candidato_perfil.perfil_alvo_demografico"]),
          "dimensões temática e digital ainda não conectadas",
        ],
      });
    } catch (innerError) {
      await adminClient
        .from("score_execucoes")
        .update({
          finalizado_em: new Date().toISOString(),
          status: "failed",
          metricas_json: { erro: innerError instanceof Error ? innerError.message : String(innerError) },
        })
        .eq("id", exec.id);
      throw innerError;
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erro interno" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function round2(v: number) {
  return Math.round(v * 100) / 100;
}
function avg(arr: number[]) {
  return arr.length ? round2(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
}
