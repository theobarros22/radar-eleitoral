/**
 * RADAR 2.0 -- ligacao com o MOTOR LOCAL
 *
 * REGRA: a eleicao de 2026 e a eleicao de 2026.
 *   - A IDENTIDADE do candidato vem de 2026 (campanhas / registro TSE 2026).
 *   - A BASE HISTORICA (2022/2024) e usada para CONSULTA ESTATISTICA do
 *     TERRITORIO: onde estao os eleitores, quantos locais e secoes,
 *     abstencao. NAO para atribuir voto passado ao candidato atual.
 *   - Historico pessoal so aparece se bater pelo NOME do proprio
 *     candidato. Numero de urna e reaproveitado entre eleicoes: cruzar
 *     por numero atribui voto de outra pessoa. Nao se faz isso aqui.
 *   - O que o motor nao tem, aparece vazio. Nada e inventado.
 *   - Enquanto o motor local nao responde, a tela fica coberta por um
 *     overlay de carregamento -- nunca mostra o mockup de exemplo
 *     (Carlos Jordy) como se fosse dado real.
 */
(function () {
  const ANO_ELEITORADO = 2024;
  const ANO_COMPARECIMENTO = 2022;
  const nf = new Intl.NumberFormat("pt-BR");

  function overlay(msg) {
    let o = document.getElementById("motor-overlay");
    if (!o) {
      o = document.createElement("div");
      o.id = "motor-overlay";
      o.style.cssText =
        "position:fixed;inset:0;z-index:999999;background:#0b0e14;" +
        "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
        "gap:14px;font:13px/1.6 'JetBrains Mono',monospace;color:#7bd0ff;letter-spacing:.04em;text-align:center;padding:0 24px;";
      const spinner = document.createElement("div");
      spinner.id = "motor-overlay-spin";
      spinner.style.cssText =
        "width:34px;height:34px;border-radius:50%;border:3px solid rgba(123,208,255,.2);" +
        "border-top-color:#4edea3;animation:motorspin 0.9s linear infinite;";
      const style = document.createElement("style");
      style.textContent = "@keyframes motorspin{to{transform:rotate(360deg)}}";
      document.head.appendChild(style);
      const txt = document.createElement("div");
      txt.id = "motor-overlay-txt";
      o.appendChild(spinner);
      o.appendChild(txt);
      document.body.appendChild(o);
    }
    document.getElementById("motor-overlay-txt").textContent = msg;
  }
  function overlayOff() {
    const o = document.getElementById("motor-overlay");
    if (o) o.remove();
  }
  function overlayErro(msg) {
    const spin = document.getElementById("motor-overlay-spin");
    if (spin) spin.remove();
    const txt = document.getElementById("motor-overlay-txt");
    if (txt) {
      txt.style.whiteSpace = "pre-line";
      txt.textContent = msg;
    }
  }

  async function parseResponse(res) {
    if (res.status === 204) return null;
    const text = await res.text();
    if (!text || !text.trim()) return null;
    try {
      return JSON.parse(text);
    } catch (e) {
      return text;
    }
  }

  // F0.2 (RADAR_2_PLANO_DEFINITIVO_V2.md): rpc() reenviava um segundo POST
  // identico em qualquer falha de fetch/leitura da resposta. Para leitura
  // isso e inofensivo; para mutacao, o primeiro POST pode ja ter sido
  // aplicado no motor e o replay duplica o efeito (ex.: lancamento de gasto
  // em dobro). Passe { retry: false } em toda chamada de escrita.
  async function rpc(fn, args, opts) {
    const retry = !opts || opts.retry !== false;
    const isDirect = (window.location.protocol === "file:" || window.location.port === "3001");
    const primaryUrl = isDirect ? "http://127.0.0.1:3001/rpc/" + fn : "/rest/v1/rpc/" + fn;
    try {
      const r = await fetch(primaryUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args || {}),
      });
      if (r.ok) return await parseResponse(r);
      throw new Error("HTTP " + r.status);
    } catch (err) {
      if (!isDirect && retry) {
        try {
          const r2 = await fetch("http://127.0.0.1:3001/rpc/" + fn, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(args || {}),
          });
          if (r2.ok) return await parseResponse(r2);
          throw new Error(fn + ": HTTP " + r2.status + " -- " + (await r2.text()).slice(0, 180));
        } catch (err2) {
          throw new Error(fn + ": " + (err2.message || err2));
        }
      }
      // Sem retry: nao sabemos se o POST original chegou a ser aplicado no
      // motor. Marcar como resultado incerto em vez de deixar o chamador
      // (e o usuario) interpretar isso como "nao foi salvo".
      if (!retry) {
        try { err.resultadoIncerto = true; } catch (_) { /* err pode ser imutavel */ }
      }
      throw err;
    }
  }

  // F0.2: trava simples de escrita em voo por operacao. Nao substitui a
  // idempotencia transacional server-side prevista para F1.4 -- so evita que
  // um duplo clique no mesmo formulario dispare um segundo POST desta aba
  // enquanto o primeiro ainda nao respondeu.
  const radarEscritasEmVoo = new Set();
  async function executarEscritaUnica(nomeOperacao, fn) {
    if (radarEscritasEmVoo.has(nomeOperacao)) {
      throw new Error(
        "Ja existe um envio de '" + nomeOperacao + "' em andamento. " +
        "Aguarde a resposta antes de tentar novamente -- reenviar agora poderia duplicar o lancamento."
      );
    }
    radarEscritasEmVoo.add(nomeOperacao);
    try {
      return await fn();
    } catch (err) {
      if (err && err.resultadoIncerto) {
        console.warn(
          "[Motor] Resultado incerto para " + nomeOperacao + ": a rede falhou apos o envio; " +
          "nao repetido automaticamente (F0.2). " + (err.message || err)
        );
      }
      throw err;
    } finally {
      radarEscritasEmVoo.delete(nomeOperacao);
    }
  }

  function barra(msg, tipo) {
    let b = document.getElementById("motor-barra");
    if (!b) {
      b = document.createElement("div");
      b.id = "motor-barra";
      b.style.cssText =
        "position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:7px 16px;" +
        "font:11px/1.5 'JetBrains Mono',monospace;letter-spacing:.04em;" +
        "border-top:1px solid rgba(255,255,255,.12);backdrop-filter:blur(8px)";
      document.body.appendChild(b);
    }
    const c = {
      ok:     ["rgba(16,185,129,.14)", "#34d399"],
      erro:   ["rgba(239,68,68,.16)",  "#f87171"],
      alerta: ["rgba(245,158,11,.14)", "#fbbf24"],
    }[tipo] || ["rgba(16,185,129,.14)", "#34d399"];
    b.style.background = c[0];
    b.style.color = c[1];
    b.textContent = msg;
  }

  function mesmaPessoa(nomeCampanha, nomeRegistro) {
    const limpar = (s) => (s || "")
      .toUpperCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z ]/g, " ").split(/\s+/).filter(Boolean);
    const ignorar = new Set(["DA", "DE", "DO", "DAS", "DOS", "E", "JUNIOR", "FILHO", "NETO"]);
    const a = limpar(nomeCampanha).filter((p) => p.length > 2 && !ignorar.has(p));
    const b = new Set(limpar(nomeRegistro));
    if (a.length < 2) return false;
    return a.every((p) => b.has(p));
  }

  function montar(camp, pracas, locais, abstencao, historico, anoEleitorado, totalUF, cac, alocacaoPraca, aliancas, ideologiaRows, instagramAudiencia, instagramReels, concorrentesRows, matrizTrafegoRows, planoMidiaRows, audienciaEleitoradoRows, cruzamentoAvancadoRows, pinosMetaAdsRows, estrategiaConcorrentesRows) {
    const ideoPorMunicipio = new Map((ideologiaRows || []).map((r) => [r.cd_municipio, r]));
    const top = pracas[0] || {};
    const totEleitores = pracas.reduce((s, p) => s + Number(p.eleitores || 0), 0);
    const totLocais    = pracas.reduce((s, p) => s + Number(p.locais || 0), 0);
    const totSecoes    = pracas.reduce((s, p) => s + Number(p.secoes || 0), 0);
    const absUF = abstencao.length
      ? (abstencao.reduce((s, m) => s + Number(m.abstencoes || 0), 0) /
         Math.max(abstencao.reduce((s, m) => s + Number(m.aptos || 0), 0), 1)) * 100
      : null;

    const secoesTop = Number(top.secoes || 0);

    // Cobertura TSE (Secao A): antes fixo em "94.2%" sem formula nenhuma.
    // Definicao adotada (05-06/09/2026): eleitores somados nas pracas carregadas
    // (tse_perfil_eleitorado, ano usado) dividido pelo total oficial de
    // eleitores da UF (tse_eleitores_municipio), em %. Mede quanto da base
    // eleitoral real da UF o motor conseguiu carregar -- nao e popularidade
    // nem intencao de voto. Sem base de comparacao pra essa UF -> null
    // (renderCandidate mostra "pendente"), nunca inventar numero.
    const totalOficialUF = totalUF && totalUF.total_eleitores ? Number(totalUF.total_eleitores) : null;
    const coberturaTSE = (totalOficialUF && totEleitores)
      ? Math.min((totEleitores / totalOficialUF) * 100, 100)
      : null;

    // Score de Blindagem (Secao A): antes fixo em "98.5" sem formula nenhuma.
    // Definicao adotada: media entre (a) concentracao real do eleitorado nas
    // 3 maiores pracas carregadas (soma de pct_uf, que ja vem pronto da RPC)
    // e (b) comparecimento real medio (100 - abstencao media real, TSE 2022).
    // Proxy de "controle/previsibilidade territorial" -- formula interna do
    // RADAR 2.0, nao e indice de mercado nem benchmark contra concorrentes.
    // Sem pracas ou abstencao carregadas -> null (mostra "pendente").
    const concentracaoTop3 = pracas.slice(0, 3).reduce((s, p) => s + Number(p.pct_uf || 0), 0);
    const comparecimentoReal = absUF != null ? (100 - absUF) : null;
    const scoreBlindagem = (pracas.length && comparecimentoReal != null)
      ? Math.round(((concentracaoTop3 * 3 + comparecimentoReal) / 2) * 10) / 10
      : null;

    return {
      name: camp.nome_urna || camp.nome,
      number: camp.numero || "s/ numero",
      party: camp.partido || "-",
      uf: camp.uf,
      cargo: camp.cargo,
      urlFoto: camp.url_foto || camp.avatar || null,
      targetCargo: (camp.cargo || "-") + " . " + camp.uf + " . 2026",
      slogan: historico.length
        ? "Candidatura 2026 . " + historico.length + " registro(s) anterior(es) no nome"
        : "Primeira candidatura nesta base -- sem historico eleitoral proprio",

      totalVotes:  nf.format(totEleitores),
      fortress:    top.municipio || "-",
      opportunityBudget: nf.format(totLocais),
      opportunityCity:   top.municipio || "-",
      opportunityVotes:  nf.format(Number(top.locais || 0)) + " na praca",
      dobradinhaPotential: nf.format(totSecoes),
      digitalReach: absUF != null ? absUF.toFixed(1) + "%" : "-",
      coberturaTSE: coberturaTSE,
      scoreBlindagem: scoreBlindagem,
      metaVotos: camp.meta_votos || null,
      orcamento: camp.orcamento ? Number(camp.orcamento) : null,
      campanhaId: camp.id,
      cac: cac,
      alocacaoPraca: alocacaoPraca || [],
      aliancas: aliancas || [],
      concorrentes: (concorrentesRows || []).map((c) => ({
        id: c.id,
        nome: c.nome_urna || c.nome,
        partido: c.sg_partido || "-",
        tipo: c.tipo,
        cargo: c.cargo,
        municipio: c.municipio,
        ano: c.ano_referencia,
        votos: c.votos_referencia,
        situacao: c.situacao,
        fonte: c.fonte,
        observacao: c.observacao,
      })),
      matrizTrafego: matrizTrafegoRows || [],
      planoMidia: planoMidiaRows || [],
      cruzamentoEleitorado: audienciaEleitoradoRows || [],
      cruzamentoAvancado: cruzamentoAvancadoRows || [],
      pinosMetaAds: pinosMetaAdsRows || [],
      estrategiaConcorrentes: estrategiaConcorrentesRows || [],
      // Instagram real (Windsor.ai / API oficial Meta) -- null enquanto nao
      // houver extracao feita; nunca inventado.
      instagram: {
        audiencia: instagramAudiencia || null,
        reels: instagramReels || null,
      },

      territorial: (() => {
        const t = Math.max(totEleitores, 1);
        const cap = Number((pracas.find((p) => /RIO DE JANEIRO/i.test(p.municipio)) || {}).eleitores || 0);
        const baixadaNomes = /DUQUE DE CAXIAS|NOVA IGUA|SAO JOAO DE MERITI|BELFORD|NILOPOLIS|MESQUITA|QUEIMADOS|JAPERI|MAGE/i;
        const bx = pracas.filter((p) => baixadaNomes.test(p.municipio))
                         .reduce((s, p) => s + Number(p.eleitores || 0), 0);
        const capP = Math.round((cap / t) * 100);
        const bxP = Math.round((bx / t) * 100);
        return { capital: capP, baixada: bxP, interior: Math.max(100 - capP - bxP, 0) };
      })(),

      history: historico.length
        ? historico.map((x) => ({
            year: String(x.ano),
            cargo: x.cargo + " . " + (x.partido || "-"),
            votes: nf.format(x.votos),
            status: x.nome,
            statusClass: "text-on-surface-variant",
          }))
        : [{
            year: "-",
            cargo: "Sem candidatura anterior registrada no nome deste candidato",
            votes: "-",
            status: "1a eleicao",
            statusClass: "text-tertiary",
          }],

      // Secao B: Alianças e Dobradinhas (campanha_aliancas)
      dobradinha: (() => {
        const ali = (aliancas && aliancas[0]) || null;
        if (!ali) {
          return {
            partnerFederal: "sem dado",
            partnerFederalNum: "-",
            partnerEstadual: "sem dado",
            partnerEstadualNum: "-",
            sharedVotes: "-",
            leakage: "-",
            efficiency: "-",
          };
        }
        const isFederal = /federal/i.test(camp.cargo || "");
        return {
          partnerFederal: isFederal ? (camp.nome_urna || camp.nome) : ali.nome_aliado,
          partnerFederalNum: isFederal ? (camp.numero || "-") : (ali.numero || "-"),
          partnerEstadual: isFederal ? ali.nome_aliado : (camp.nome_urna || camp.nome),
          partnerEstadualNum: isFederal ? (ali.numero || "-") : (camp.numero || "-"),
          sharedVotes: ali.votos_compartilhados ? nf.format(Number(ali.votos_compartilhados)) + " votos" : "-",
          leakage: "-",
          nota: ali.observacao || null,
          efficiency: ali.votos_compartilhados ? "Base de cálculo ativa" : "Pendente",
        };
      })(),
      leakageData: [],

      pollingStations: locais.map((l) => ({
        school: l.local_votacao,
        city: l.municipio || "-",
        neighborhood: l.bairro || l.endereco || "-",
        zone: "Z" + String(l.nr_zona).padStart(3, "0"),
        votes: Number(l.secoes || 0),
        share: secoesTop ? ((Number(l.secoes || 0) / secoesTop) * 100).toFixed(1) + "%" : "-",
        action: Number(l.secoes) >= 20 ? "PRIORIDADE FISCAL"
              : Number(l.secoes) >= 10 ? "CORPO A CORPO" : "MONITORAR",
      })),

      geoPlaces: Object.fromEntries(
        pracas.filter((p) => p.latitude && p.longitude).slice(0, 14).map((p, i) => [
          p.municipio,
          {
            coords: [Number(p.latitude), Number(p.longitude)],
            color: i === 0 ? "#4edea3" : i < 4 ? "#7bd0ff" : "#ffb95f",
            status: i === 0 ? "MAIOR COLEGIO" : i < 4 ? "ALTA DENSIDADE" : "COBERTURA",
            electors: nf.format(Number(p.eleitores)),
            schools: nf.format(Number(p.locais)) + " locais . " + nf.format(Number(p.secoes)) + " secoes",
            ads: p.pct_uf + "% do eleitorado da UF",
            risk: (() => {
              const a = abstencao.find((x) => x.cd_municipio === p.cd_municipio);
              return a ? "abstencao " + a.pct_abstencao + "% (" + ANO_COMPARECIMENTO + ")" : "sem dado de abstencao";
            })(),
            // Aspecto ideologico real (Secao adicional): media ponderada por
            // votos reais TSE 2022 do espectro de cada partido que recebeu
            // votos no municipio (partidos_espectro + tse_resultado_municipio_partido).
            // Nao e opiniao -- e onde o voto real historico foi parar. null
            // quando nao ha resultado TSE 2022 pra aquele municipio.
            ideologia: (() => {
              const r = ideoPorMunicipio.get(p.cd_municipio);
              if (!r) return null;
              return {
                espectro: r.espectro_dominante,
                partido: r.partido_dominante,
                sharePartido: r.share_dominante,
                scoreMedio: r.score_medio_ponderado,
              };
            })(),
            action: nf.format(Number(p.eleitores)) + " eleitores em " + p.zonas + " zonas. " +
                    "Fonte: perfil do eleitorado TSE " + (anoEleitorado || ANO_ELEITORADO) + ". " +
                    "Este numero e do territorio, nao do candidato.",
          },
        ]),
      ),
    };
  }

  async function pracasComFallback(uf) {
    for (const ano of [2024, 2022]) {
      const r = await rpc("fn_radar2_pracas_eleitorado", { p_uf: uf, p_ano: ano });
      if (r && r.length) return { pracas: r, ano };
    }
    return { pracas: [], ano: null };
  }

  let cargaToken = 0;

  async function carregar(camp) {
    const tokenAtual = ++cargaToken;
    barra("Consultando o motor local -- " + (camp.nome_urna || camp.nome) + " (" + camp.uf + ")...", "ok");
    overlay("Carregando dados reais do motor local -- " + (camp.nome_urna || camp.nome) + "...");

    const safeRpc = (p, nome) => p.catch((err) => {
      console.warn(`[Motor RPC] Aviso em ${nome}:`, err.message || err);
      return [];
    });

    try {
      const [{ pracas, ano: anoUsado }, locais, abstencao, brutos, parceiros, totalUF, ideologiaRows, cacRows, alocacaoPraca, aliancas, instagramAudienciaRows, instagramReelsRows, concorrentesRows, matrizTrafegoRows, planoMidiaRows, audienciaEleitoradoRows, cruzamentoAvancadoRows, pinosMetaAdsRows, estrategiaConcorrentesRows] = await Promise.all([
        pracasComFallback(camp.uf),
        rpc("fn_radar2_maiores_locais", { p_uf: camp.uf, p_limit: 12 }),
        rpc("fn_radar2_comparecimento", { p_uf: camp.uf, p_ano: ANO_COMPARECIMENTO }),
        rpc("fn_radar2_historico_por_nome", { p_uf: camp.uf, p_nome: camp.nome }),
        safeRpc(rpc("fn_radar2_locais_parceiros", { p_uf: camp.uf }), "locais_parceiros"),
        safeRpc(rpc("fn_radar2_total_eleitores_uf", { p_uf: camp.uf }), "total_eleitores_uf"),
        safeRpc(rpc("fn_radar2_forca_ideologica", { p_uf: camp.uf, p_ano: 2022 }), "forca_ideologica"),
        safeRpc(rpc("fn_radar2_cac", { p_campanha_id: camp.id }), "cac"),
        safeRpc(rpc("fn_radar2_alocacao_praca", { p_campanha_id: camp.id }), "alocacao_praca"),
        safeRpc(rpc("fn_radar2_aliancas", { p_campanha_id: camp.id }), "aliancas"),
        safeRpc(rpc("fn_radar2_instagram_audiencia", { p_campanha_id: camp.id }), "instagram_audiencia"),
        safeRpc(rpc("fn_radar2_instagram_reels", { p_campanha_id: camp.id }), "instagram_reels"),
        safeRpc(rpc("fn_radar2_concorrentes", { p_campanha_id: camp.id }), "concorrentes"),
        safeRpc(rpc("fn_radar2_matriz_trafego", { p_campanha_id: camp.id }), "matriz_trafego"),
        safeRpc(rpc("fn_radar2_plano_midia_recomendado", { p_campanha_id: camp.id }), "plano_midia_recomendado"),
        safeRpc(rpc("fn_radar2_audiencia_eleitorado_cruzamento", { p_campanha_id: camp.id }), "audiencia_eleitorado"),
        safeRpc(rpc("fn_radar2_cruzamento_trafego_avancado", { p_campanha_id: camp.id }), "cruzamento_trafego_avancado"),
        safeRpc(rpc("fn_radar2_pinos_meta_ads", { p_campanha_id: camp.id }), "pinos_meta_ads"),
        safeRpc(rpc("fn_radar2_estrategia_concorrentes_trafego", { p_campanha_id: camp.id }), "estrategia_concorrentes"),
      ]);

      if (tokenAtual !== cargaToken) {
        console.warn("Carga descartada por selecao simultanea de candidato:", camp.nome);
        return { descartado: true, token: tokenAtual, camp };
      }

      const historico = (brutos || []).filter((x) => mesmaPessoa(camp.nome, x.nome));

      const dados = montar(camp, pracas, locais, abstencao, historico, anoUsado, (totalUF && totalUF[0]) || null, (cacRows && cacRows[0]) || null, alocacaoPraca || [], aliancas || [], ideologiaRows || [], (instagramAudienciaRows && instagramAudienciaRows[0]) || null, (instagramReelsRows && instagramReelsRows[0]) || null, concorrentesRows || [], matrizTrafegoRows || [], planoMidiaRows || [], audienciaEleitoradoRows || [], cruzamentoAvancadoRows || [], pinosMetaAdsRows || [], estrategiaConcorrentesRows || []);
      window.RADAR_CAMPANHA_ATUAL_ID = camp.id;
      window.RADAR_DATA.candidates.__MOTOR__ = dados;
      window.RADAR_DATA.candidates[camp.id] = dados;
      window.RADAR_DATA.geoPlaces = dados.geoPlaces;
      window.RADAR_DATA.locaisParceiros = parceiros || [];

      try {
        if (typeof window.renderCandidate === "function") window.renderCandidate("__MOTOR__");
      } catch (errRender) {
        console.warn("Aviso ao renderizar candidato:", errRender);
      }
      try {
        if (typeof window.initLeafletMap === "function") {
          if (window.__radarMapa) {
            window.__radarMapa.remove();
            window.__radarMapa = null;
          }
          window.initLeafletMap();
        }
      } catch (errMap) {
        console.warn("Aviso ao inicializar mapa Leaflet:", errMap);
      }

      overlayOff();

      const totEl = pracas.reduce((s, p) => s + Number(p.eleitores || 0), 0);
      const rotuloAno = anoUsado || "sem dado";
      if (!pracas.length) {
        barra("Motor local . sem perfil de eleitorado carregado para " + camp.uf + " ainda. Nada foi inventado -- os KPIs de territorio ficam vazios ate a base ser carregada.", "alerta");
      } else if (historico.length) {
        barra("Motor local . " + nf.format(totEl) + " eleitores em " + pracas.length + " municipios (TSE " + rotuloAno + ") . " +
              historico.length + " candidatura(s) anterior(es) confirmada(s) pelo nome", "ok");
      } else {
        barra("Motor local . " + nf.format(totEl) + " eleitores em " + pracas.length + " municipios (TSE " + rotuloAno + "). " +
              (camp.nome_urna || camp.nome) + ": sem candidatura anterior na base -- numeros do territorio, " +
              "nunca atribuidos ao candidato.", "alerta");
      }
      return { descartado: false, token: tokenAtual, camp, dados };
    } catch (err) {
      if (tokenAtual === cargaToken) {
        // Limpar o estado para impedir que o candidato anterior continue visivel
        window.RADAR_CAMPANHA_ATUAL_ID = null;
        if (window.RADAR_DATA && window.RADAR_DATA.candidates) {
          window.RADAR_DATA.candidates.__MOTOR__ = null;
        }
        overlayErro("Falha ao carregar o motor local para " + (camp.nome_urna || camp.nome) + ":\n" + (err.message || err) + "\n\nOs dados da tela foram limpos para evitar contaminação.");
        barra("Erro na carga de " + (camp.nome_urna || camp.nome) + ": " + (err.message || err), "erro");
      }
      throw err;
    }
  }

  async function esperarCampanhas(tentativas) {
    for (let i = 1; i <= tentativas; i++) {
      try {
        return await rpc("fn_radar2_campanhas", {});
      } catch (e) {
        overlay("Conectando ao motor local... (tentativa " + i + "/" + tentativas + ")");
        barra("Aguardando o motor local subir (Postgres + PostgREST)...", "alerta");
        await new Promise((res) => setTimeout(res, 1500));
      }
    }
    throw new Error("motor local nao respondeu apos varias tentativas");
  }

  async function iniciar() {
    overlay("Conectando ao motor local...");
    let campanhas;
    try {
      campanhas = await esperarCampanhas(30);
    } catch (e) {
      overlayErro("Motor local fora do ar.\n" + e.message + "\n\nNenhum dado de exemplo sera exibido.");
      barra("Motor local fora do ar: " + e.message, "erro");
      return;
    }
    const ativas = campanhas.filter((c) => c.status === "ativa");
    const lista = ativas.length ? ativas : campanhas;

    const salvoId = localStorage.getItem("RADAR_ULTIMA_CAMPANHA_ID");
    const padrao = (salvoId && lista.find((c) => c.id === salvoId)) || lista[0] || null;

    const sel = document.getElementById("candidateSelect");
    if (sel) {
      sel.innerHTML = lista.map((c) =>
        '<option value="' + c.id + '"' + (padrao && c.id === padrao.id ? ' selected' : '') + '>' + (c.nome_urna || c.nome) + (c.numero ? " . " + c.numero : "") + " -- " + c.uf + "</option>"
      ).join("");
      sel.onchange = () => {
        const c = lista.find((x) => x.id === sel.value);
        if (c) {
          localStorage.setItem("RADAR_ULTIMA_CAMPANHA_ID", c.id);
          // F0.3 (RADAR_2_PLANO_DEFINITIVO_V2.md, cenario T06): carregar()
          // ja decide overlayErro()/barra() olhando a geracao vigente. Este
          // catch externo chamava overlayOff() incondicionalmente e apagava
          // a mensagem de erro que carregar() acabou de exibir, deixando a
          // tela parecer "carregada" quando na verdade falhou. Nao duplicar
          // o tratamento aqui -- so registrar, sem mexer no overlay/barra.
          carregar(c).catch((e) => {
            console.warn("Erro ao trocar de candidato:", e.message || e);
          });
        }
      };
    }
    if (padrao) {
      localStorage.setItem("RADAR_ULTIMA_CAMPANHA_ID", padrao.id);
      await carregar(padrao);
    } else {
      overlayOff();
    }
  }

  // ===== Cadastro manual (Theo) -- gasto de trafego, alocacao por praca, aliancas =====
  // Nunca chamado automaticamente. So grava o que for digitado na tela.
  window.radarRecarregarAtual = async function () {
    const alvoId = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!alvoId) return;
    const campanhas = await esperarCampanhas(30);
    const c = campanhas.find((x) => x.id === alvoId);
    if (c) await carregar(c);
  };

  window.radarSetMetaCampanha = async function (metaVotos, orcamento) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    await executarEscritaUnica("fn_radar2_set_meta_campanha", () => rpc("fn_radar2_set_meta_campanha", {
      p_campanha_id: id,
      p_meta_votos: metaVotos ? Number(metaVotos) : null,
      p_orcamento: orcamento ? Number(orcamento) : null,
    }, { retry: false }));
    await window.radarRecarregarAtual();
  };

  window.radarLerPerfilCampanha = async function () {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    const perfil = await rpc("fn_radar2_perfil_campanha", { p_campanha_id: id });
    return (perfil && perfil[0]) || {};
  };

  window.radarSalvarPerfilCampanha = async function (perfil) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    await executarEscritaUnica("fn_radar2_salvar_perfil_campanha", () => rpc("fn_radar2_salvar_perfil_campanha", {
      p_campanha_id: id,
      p_nome_urna: perfil.nomeUrna || null,
      p_url_foto: perfil.urlFoto || null,
      p_links_redes: perfil.redes || {},
      p_biografia: perfil.biografia || null,
      p_base: perfil.baseEleitoral || null,
      p_fonte: perfil.fonteBase || null,
      p_meta: perfil.metaVotos ? Number(perfil.metaVotos) : null,
      p_orcamento: perfil.orcamento ? Number(perfil.orcamento) : null,
    }, { retry: false }));
    await window.radarRecarregarAtual();
  };

  window.radarAddGastoTrafego = async function (plataforma, valor, periodoInicio, periodoFim, observacao) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    await executarEscritaUnica("fn_radar2_add_gasto_trafego", () => rpc("fn_radar2_add_gasto_trafego", {
      p_campanha_id: id, p_plataforma: plataforma, p_valor: Number(valor),
      p_periodo_inicio: periodoInicio || null, p_periodo_fim: periodoFim || null, p_observacao: observacao || null,
    }, { retry: false }));
    await window.radarRecarregarAtual();
  };

  window.radarAddAlocacaoPraca = async function (municipio, tipo, valor, observacao) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    await executarEscritaUnica("fn_radar2_add_alocacao_praca", () => rpc("fn_radar2_add_alocacao_praca", {
      p_campanha_id: id, p_municipio: municipio, p_tipo: tipo, p_valor: Number(valor), p_observacao: observacao || null,
    }, { retry: false }));
    await window.radarRecarregarAtual();
  };

  window.radarAddAlianca = async function (nivel, nomeAliado, numero, votosCompartilhados, observacao) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    await executarEscritaUnica("fn_radar2_add_alianca", () => rpc("fn_radar2_add_alianca", {
      p_campanha_id: id, p_nivel: nivel, p_nome_aliado: nomeAliado, p_numero: numero || null,
      p_votos_compartilhados: votosCompartilhados ? Number(votosCompartilhados) : null, p_observacao: observacao || null,
    }, { retry: false }));
    await window.radarRecarregarAtual();
  };

  window.radarCarregarPinosMetaAds = async function (municipio) {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    return await rpc("fn_radar2_pinos_meta_ads", { p_campanha_id: id, p_municipio: municipio || null });
  };

  window.radarCarregarEstrategiaConcorrentes = async function () {
    const id = window.RADAR_CAMPANHA_ATUAL_ID;
    if (!id) throw new Error("nenhuma campanha carregada");
    return await rpc("fn_radar2_estrategia_concorrentes_trafego", { p_campanha_id: id });
  };

  // Expor utilitarios do motor para testes e integracao estrita
  window.__radarMotor = {
    carregar,
    montar,
    rpc,
    getCargaToken: () => cargaToken,
    resetCargaToken: () => { cargaToken = 0; }
  };

  overlay("Iniciando...");
  const arrancar = () => iniciar().catch((e) => {
    barra(String(e.message || e), "erro");
    overlayErro("Erro ao carregar o motor local:\n" + String((e && e.stack) || e.message || e));
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(arrancar, 50));
  } else {
    setTimeout(arrancar, 50);
  }
})();
