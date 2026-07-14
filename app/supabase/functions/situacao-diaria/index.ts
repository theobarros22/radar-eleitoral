// situacao-diaria — motor do dia da Central de Comando (PEDIDO_CODEX_10 Tarefa 3)
// Delta deterministico por codigo -> Gemini gera riscos/oportunidades/acoes -> regra
// de status_geral em codigo (nao IA) -> insert imutavel em situacao_diaria.
// Invocacao: service key (cron 06h ou manual). Nunca reescreve dia ja gerado.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

const SYSTEM_PROMPT = `Você é o Estrategista-Chefe de Campanha. Recebe o dossiê do candidato e o delta determinístico do dia (fatos novos apurados por código, não por IA). Sua tarefa: produzir a situação diária da campanha.
Regras:
1. Nenhum risco/oportunidade/ação sem base em dado presente no dossiê ou no delta. Se faltar dado, diga menos itens — não invente.
2. Cada ação recomendada tem: territorio (município ou "Geral"), motivo (1 frase) e dado_fonte (qual dado sustenta).
3. Seja direto, frio e tático. Máximo 3 riscos, 3 oportunidades, 5 ações.
Responda APENAS JSON válido:
{"riscos":[{"titulo":"...","detalhe":"...","dado_fonte":"..."}],"oportunidades":[{"titulo":"...","detalhe":"...","dado_fonte":"..."}],"acoes_recomendadas":[{"titulo":"...","territorio":"...","motivo":"...","dado_fonte":"..."}]}`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const secret = (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
    const auth = req.headers.get("Authorization") ?? "";
    if (auth.replace("Bearer ", "") !== secret) {
      return json({ error: "somente service role (cron/manual)" }, 401);
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret);
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const body = await req.json().catch(() => ({}));
    let campanhas: { id: string }[] = [];
    if (body.campanha_id) {
      campanhas = [{ id: body.campanha_id }];
    } else {
      const { data } = await admin.from("campanhas").select("id").eq("status", "ativa");
      campanhas = data ?? [];
    }

    const hoje = new Date().toISOString().slice(0, 10);
    const resultados: Record<string, string> = {};

    for (const camp of campanhas) {
      const cid = camp.id;
      try {
        // imutavel: se ja existe linha do dia, pula (nunca upsert)
        const { data: existente } = await admin.from("situacao_diaria")
          .select("id").eq("campanha_id", cid).eq("data", hoje).maybeSingle();
        if (existente) { resultados[cid] = "ja_gerada"; continue; }

        // ===== DELTA DETERMINISTICO (codigo, nao IA) =====
        const ontem = new Date(Date.now() - 86400e3).toISOString();
        const amanha = new Date(Date.now() + 2 * 86400e3).toISOString();

        const [noticias, tarefasAbertas, tarefasAtrasadas, agendasProx, abandonados] = await Promise.all([
          admin.from("inteligencia_territorial").select("titulo,tema,sentimento,urgencia,bairro")
            .eq("campanha_id", cid).gte("created_at", ontem).order("urgencia", { ascending: false }).limit(10),
          admin.from("tarefas").select("id", { count: "exact", head: true })
            .eq("campanha_id", cid).in("status", ["aberta", "em_andamento"]),
          admin.from("tarefas").select("titulo,prazo")
            .eq("campanha_id", cid).in("status", ["aberta", "em_andamento"]).lt("prazo", hoje).limit(20),
          admin.from("agendas").select("titulo,data_hora,cd_municipio,status")
            .eq("campanha_id", cid).eq("status", "planejada").gte("data_hora", new Date().toISOString()).lte("data_hora", amanha).limit(10),
          admin.from("vw_territorio_abandonado").select("*").eq("campanha_id", cid).limit(10),
        ]);

        const nAbertas = tarefasAbertas.count ?? 0;
        const atrasadas = tarefasAtrasadas.data ?? [];
        const noticiasNegativas = (noticias.data ?? []).filter((n: any) => n.sentimento === "negativo");

        const mudancas = [
          { tipo: "noticias_24h", qtd: (noticias.data ?? []).length, negativas: noticiasNegativas.length },
          { tipo: "tarefas_atrasadas", qtd: atrasadas.length, itens: atrasadas.map((t: any) => t.titulo).slice(0, 5) },
          { tipo: "agendas_48h", qtd: (agendasProx.data ?? []).length },
          { tipo: "territorios_abandonados", qtd: (abandonados.data ?? []).length },
        ];

        // ===== STATUS GERAL: regra em codigo (spec S3.1; sem "crise ativa" — tabela nao existe) =====
        const pctAtrasadas = nAbertas > 0 ? atrasadas.length / nAbertas : 0;
        let status_geral = "verde";
        const temAlerta = atrasadas.length > 0 || noticiasNegativas.some((n: any) => (n.urgencia ?? 0) >= 8) ||
          (abandonados.data ?? []).length > 0;
        if (pctAtrasadas > 0.3) status_geral = "vermelho";
        else if (temAlerta) status_geral = "ambar";

        // ===== DOSSIE (snapshot-first, mesmo padrao da inteligencia-superior) =====
        let dossie: any = null; let dossieHash: string | null = null;
        const { data: fresco } = await admin.from("dossie_snapshots").select("dossie,hash")
          .eq("campanha_id", cid).gt("expires_at", new Date().toISOString())
          .order("criado_em", { ascending: false }).limit(1).maybeSingle();
        if (fresco?.dossie) { dossie = fresco.dossie; dossieHash = fresco.hash; }
        else {
          const { data: gerado } = await admin.rpc("fn_dossie_candidato", { p_campanha_id: cid });
          dossie = gerado ?? {};
          const { data: snap } = await admin.from("dossie_snapshots").select("hash")
            .eq("campanha_id", cid).order("criado_em", { ascending: false }).limit(1).maybeSingle();
          dossieHash = snap?.hash ?? null;
        }

        // ===== GEMINI =====
        const prompt = `DELTA DO DIA (apurado por código):\n${JSON.stringify({
          mudancas,
          noticias_top: (noticias.data ?? []).slice(0, 5),
          tarefas_atrasadas: atrasadas.slice(0, 5),
          agendas_proximas: agendasProx.data ?? [],
          territorios_abandonados: abandonados.data ?? [],
        })}\n\nDOSSIÊ DO CANDIDATO (resumo):\n${JSON.stringify(dossie).slice(0, 14000)}`;

        const gr = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 3072, responseMimeType: "application/json" },
          }),
        });
        const gd = await gr.json();
        if (!gr.ok) throw new Error(gd?.error?.message ?? "Falha Gemini");
        const rawText = gd?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        let parsed: any = {};
        try { parsed = JSON.parse(rawText); } catch {
          const m = rawText.match(/\{[\s\S]*\}/); if (m) parsed = JSON.parse(m[0]);
        }

        // ===== INSERT IMUTAVEL =====
        const { error: insErr } = await admin.from("situacao_diaria").insert({
          campanha_id: cid,
          data: hoje,
          status_geral,
          mudancas,
          riscos: parsed.riscos ?? [],
          oportunidades: parsed.oportunidades ?? [],
          acoes_recomendadas: parsed.acoes_recomendadas ?? [],
          dossie_hash: dossieHash,
        });
        if (insErr) throw insErr;
        resultados[cid] = `ok:${status_geral}`;
      } catch (e) {
        resultados[cid] = `erro:${(e as Error).message}`;
      }
    }

    return json({ data: hoje, resultados });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
