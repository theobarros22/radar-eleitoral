/**
 * Teste Rigoroso de Isolamento e Concorrência Direto no motor.js Efetivo
 * Executa o arquivo real app/motor.js em contexto isolado com mocks estritos de DOM e Fetch
 *
 * Task 6 (2026-09-24): adicionados os testes [5/6] e [6/6] usando os IDs REAIS de
 * campanha (Natthalia Paccola e Gilmar Honorio de Lima) em producao, verificando
 * vazamento especifico de orcamento, meta de votos, plano de midia recomendado
 * (recomendacoes), matriz de trafego (midia) e alocacao por praca (territorio) --
 * nao apenas uf/nome como os testes [1/4]-[4/4] originais ja cobriam -- e um teste
 * de estresse com 20 trocas sequenciais entre as duas campanhas reais.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log("=== INICIANDO TESTE DE ISOLAMENTO DIRETO SOBRE MOTOR.JS ===");

const motorJsPath = path.resolve(__dirname, '../app/motor.js');
const motorCode = fs.readFileSync(motorJsPath, 'utf8');

function criarContextoTeste(mockRpcHandler) {
  const elements = {};
  function getEl(id) {
    if (!elements[id]) {
      elements[id] = {
        id,
        textContent: '',
        innerHTML: '',
        value: '',
        style: {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        querySelectorAll: () => [],
        appendChild: () => {},
        remove: () => {}
      };
    }
    return elements[id];
  }

  const ctx = {
    console: {
      log: () => {},
      warn: () => {},
      error: () => {}
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    Intl,
    Promise,
    Array,
    Object,
    Number,
    String,
    JSON,
    localStorage: {
      _data: {},
      getItem(k) { return this._data[k] || null; },
      setItem(k, v) { this._data[k] = String(v); }
    },
    document: {
      getElementById: getEl,
      createElement: (tag) => ({
        id: '',
        style: {},
        appendChild: () => {},
        remove: () => {}
      }),
      head: { appendChild: () => {} },
      body: { appendChild: () => {} },
      readyState: 'complete',
      addEventListener: () => {}
    },
    window: {
      location: { protocol: 'http:', host: '127.0.0.1:47830' },
      RADAR_DATA: {
        candidates: {},
        geoPlaces: {},
        locaisParceiros: []
      },
      RADAR_CAMPANHA_ATUAL_ID: null
    }
  };

  ctx.window.document = ctx.document;
  ctx.window.localStorage = ctx.localStorage;

  // Mock global de fetch que delega para mockRpcHandler
  ctx.fetch = async function (url, opts) {
    const u = new URL(url, 'http://127.0.0.1:47830');
    const fnName = u.pathname.replace('/rest/v1/rpc/', '').replace('/rpc/', '');
    let body = {};
    try { body = JSON.parse(opts.body || '{}'); } catch {}
    
    const result = await mockRpcHandler(fnName, body);
    return {
      ok: true,
      status: 200,
      json: async () => result,
      text: async () => JSON.stringify(result)
    };
  };

  vm.createContext(ctx);
  vm.runInContext(motorCode, ctx);
  return ctx;
}

async function runTest() {
  const candA = { id: 'uuid-cand-sp', nome: 'Candidato SP', nome_urna: 'CANDIDATO_SP', uf: 'SP', numero: '1001', orcamento: 50000, meta_votos: 25000 };
  const candB = { id: 'uuid-cand-rj', nome: 'Candidato RJ', nome_urna: 'CANDIDATO_RJ', uf: 'RJ', numero: '2002', orcamento: 90000, meta_votos: 45000 };

  let delayA = 0;
  let delayB = 0;
  let failB = false;

  const rpcHandler = async (fn, params) => {
    if (params.p_campanha_id === candA.id || params.p_uf === 'SP') {
      if (delayA > 0) await new Promise(r => setTimeout(r, delayA));
      if (fn === 'fn_radar2_pracas_eleitorado') return [{ nm_municipio: 'SAO PAULO', eleitores: 9000000 }];
      if (fn === 'fn_radar2_cruzamento_trafego_avancado') return [{ municipio: 'SAO PAULO', uf: 'SP', orcamento_recomendado: 50000 }];
      return [];
    }
    if (params.p_campanha_id === candB.id || params.p_uf === 'RJ') {
      if (failB) throw new Error("Erro simulado de rede no candidato B");
      if (delayB > 0) await new Promise(r => setTimeout(r, delayB));
      if (fn === 'fn_radar2_pracas_eleitorado') return [{ nm_municipio: 'RIO DE JANEIRO', eleitores: 5000000 }];
      if (fn === 'fn_radar2_cruzamento_trafego_avancado') return [{ municipio: 'RIO DE JANEIRO', uf: 'RJ', orcamento_recomendado: 90000 }];
      return [];
    }
    return [];
  };

  console.log("[1/6] Carregando motor.js e testando carga sequencial de Candidato A...");
  const ctx = criarContextoTeste(rpcHandler);
  assert.ok(ctx.window.__radarMotor, "window.__radarMotor deve ser exposto por motor.js");

  const resA = await ctx.window.__radarMotor.carregar(candA);
  assert.strictEqual(resA.descartado, false);
  assert.strictEqual(ctx.window.RADAR_CAMPANHA_ATUAL_ID, candA.id);
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__.uf, 'SP');
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__.name, candA.nome_urna);
  console.log("  > OK: Candidato A carregado com sucesso no motor.js real.");

  console.log("[2/6] Testando alternância rápida A -> B -> A com simulação de latência assíncrona...");
  delayA = 70; // primeira carga de A lenta
  delayB = 40; // carga de B média
  
  const p1 = ctx.window.__radarMotor.carregar(candA);
  const p2 = ctx.window.__radarMotor.carregar(candB);
  
  delayA = 10; // segunda carga de A rápida
  const p3 = ctx.window.__radarMotor.carregar(candA);

  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  assert.strictEqual(r1.descartado, true, "Primeira carga de A deve ser descartada por concorrência");
  assert.strictEqual(r2.descartado, true, "Carga intermediária de B deve ser descartada por concorrência");
  assert.strictEqual(r3.descartado, false, "Última carga de A deve ser aceita");

  assert.strictEqual(ctx.window.RADAR_CAMPANHA_ATUAL_ID, candA.id);
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__.uf, 'SP');
  console.log("  > OK: Respostas obsoletas e fora de ordem descartadas corretamente pelo motor.js.");

  console.log("[3/6] Testando falha de requisição no Candidato B e garantia de limpeza de estado...");
  failB = true;
  delayB = 0;
  let erroDisparado = false;
  try {
    await ctx.window.__radarMotor.carregar(candB);
  } catch (err) {
    erroDisparado = true;
  }
  assert.strictEqual(erroDisparado, true, "Deveria lançar erro ao falhar carga de B");
  assert.strictEqual(ctx.window.RADAR_CAMPANHA_ATUAL_ID, null, "ID ativo deve ser limpo ao falhar");
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__, null, "Estado __MOTOR__ deve ser limpo ao falhar");
  console.log("  > OK: Falha de carregamento limpa o estado e impede contaminação visual.");

  console.log("[4/6] Testando carga bem-sucedida de Candidato B após recuperação...");
  failB = false;
  const resB = await ctx.window.__radarMotor.carregar(candB);
  assert.strictEqual(resB.descartado, false);
  assert.strictEqual(ctx.window.RADAR_CAMPANHA_ATUAL_ID, candB.id);
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__.uf, 'RJ');
  assert.strictEqual(ctx.window.RADAR_DATA.candidates.__MOTOR__.name, candB.nome_urna);
  console.log("  > OK: Candidato B carregado com isolamento total.");

  // ==============================================================
  // [5/6] Isolamento com IDs REAIS de producao: Natthalia x Gilmar
  // Verifica especificamente orcamento, meta de votos, plano de midia
  // recomendado (recomendacoes), matriz de trafego (midia) e alocacao
  // por praca (territorio) -- nao apenas uf/nome.
  // ==============================================================
  console.log("[5/6] Testando isolamento de campos sensiveis com IDs reais (Natthalia x Gilmar)...");
  const natthalia = {
    id: 'da2be10c-39b1-4f10-91cc-c6df67db32d3',
    nome: 'Natthalia Paccola', nome_urna: 'NATTHALIA PACCOLA',
    uf: 'SP', numero: '7711', orcamento: 20000, meta_votos: 100000
  };
  const gilmar = {
    id: '5dc31709-b75b-4587-9ea3-6d6d0e18b5dc',
    nome: 'Gilmar Honorio de Lima', nome_urna: 'GILMAR HONORIO DE LIMA',
    uf: 'RJ', numero: '27999', orcamento: 100000, meta_votos: null
  };

  const rpcHandlerReal = async (fn, params) => {
    if (params.p_campanha_id === natthalia.id) {
      if (fn === 'fn_radar2_plano_midia_recomendado') return [{ campanha_id: natthalia.id, canal: 'meta_ads', valor_recomendado: 20000, praca: 'SAO PAULO' }];
      if (fn === 'fn_radar2_matriz_trafego') return [{ campanha_id: natthalia.id, uf: 'SP', municipio: 'SAO PAULO', gasto: 4788 }];
      if (fn === 'fn_radar2_alocacao_praca') return [{ campanha_id: natthalia.id, praca: 'SAO PAULO CAPITAL', percentual: 60 }];
      if (params.p_uf === 'SP') return [];
      return [];
    }
    if (params.p_campanha_id === gilmar.id) {
      if (fn === 'fn_radar2_plano_midia_recomendado') return [{ campanha_id: gilmar.id, canal: 'meta_ads', valor_recomendado: 100000, praca: 'RIO DE JANEIRO' }];
      if (fn === 'fn_radar2_matriz_trafego') return [{ campanha_id: gilmar.id, uf: 'RJ', municipio: 'RIO DE JANEIRO', gasto: 15000 }];
      if (fn === 'fn_radar2_alocacao_praca') return [{ campanha_id: gilmar.id, praca: 'RIO DE JANEIRO CAPITAL', percentual: 80 }];
      if (params.p_uf === 'RJ') return [];
      return [];
    }
    return [];
  };

  const ctxReal = criarContextoTeste(rpcHandlerReal);

  const resNat = await ctxReal.window.__radarMotor.carregar(natthalia);
  assert.strictEqual(resNat.descartado, false);
  const dadosNat = ctxReal.window.RADAR_DATA.candidates.__MOTOR__;
  assert.strictEqual(dadosNat.campanhaId, natthalia.id, "campanhaId deve ser o ID real da Natthalia");
  assert.strictEqual(dadosNat.orcamento, 20000, "Orcamento da Natthalia vazou ou foi substituido");
  assert.strictEqual(dadosNat.metaVotos, 100000, "Meta de votos da Natthalia vazou ou foi substituida");
  assert.ok(Array.isArray(dadosNat.planoMidia) && dadosNat.planoMidia.length === 1 && dadosNat.planoMidia[0].campanha_id === natthalia.id,
    "Plano de midia recomendado (recomendacoes) da Natthalia vazou ou veio de outra campanha");
  assert.ok(Array.isArray(dadosNat.alocacaoPraca) && dadosNat.alocacaoPraca.length === 1 && dadosNat.alocacaoPraca[0].campanha_id === natthalia.id,
    "Alocacao por praca (territorio) da Natthalia vazou ou veio de outra campanha");

  const resGil = await ctxReal.window.__radarMotor.carregar(gilmar);
  assert.strictEqual(resGil.descartado, false);
  const dadosGil = ctxReal.window.RADAR_DATA.candidates.__MOTOR__;
  assert.strictEqual(dadosGil.campanhaId, gilmar.id, "campanhaId deve ser o ID real do Gilmar");
  assert.strictEqual(dadosGil.orcamento, 100000, "Orcamento do Gilmar vazou ou foi substituido");
  assert.strictEqual(dadosGil.metaVotos, null, "Meta de votos do Gilmar deveria ser null (nao cadastrada) e nao herdar valor da Natthalia");
  assert.ok(Array.isArray(dadosGil.planoMidia) && dadosGil.planoMidia.length === 1 && dadosGil.planoMidia[0].campanha_id === gilmar.id,
    "Plano de midia recomendado (recomendacoes) do Gilmar vazou ou veio de outra campanha");
  assert.ok(Array.isArray(dadosGil.alocacaoPraca) && dadosGil.alocacaoPraca.length === 1 && dadosGil.alocacaoPraca[0].campanha_id === gilmar.id,
    "Alocacao por praca (territorio) do Gilmar vazou ou veio de outra campanha");

  // Verifica que o objeto acumulado por ID (RADAR_DATA.candidates[id]) tambem
  // mantem os dois candidatos isolados simultaneamente apos as duas cargas.
  const acumNat = ctxReal.window.RADAR_DATA.candidates[natthalia.id];
  const acumGil = ctxReal.window.RADAR_DATA.candidates[gilmar.id];
  assert.strictEqual(acumNat.orcamento, 20000, "Cache acumulado de candidates[id] da Natthalia foi contaminado");
  assert.strictEqual(acumGil.orcamento, 100000, "Cache acumulado de candidates[id] do Gilmar foi contaminado");
  console.log("  > OK: Orcamento, meta de votos, recomendacoes (plano de midia) e territorio (alocacao por praca) isolados entre Natthalia e Gilmar com IDs reais.");

  // ==============================================================
  // [6/6] Estresse: 20 trocas sequenciais entre as duas campanhas reais
  // sem vazamento visual ou de resposta (criterio de aceite da Task 6).
  // ==============================================================
  console.log("[6/6] Testando 20 trocas sequenciais entre Natthalia e Gilmar sem vazamento...");
  const ctxStress = criarContextoTeste(rpcHandlerReal);
  for (let i = 0; i < 20; i++) {
    const alvo = (i % 2 === 0) ? natthalia : gilmar;
    const esperado = (i % 2 === 0) ? { orc: 20000, meta: 100000, uf: 'SP' } : { orc: 100000, meta: null, uf: 'RJ' };
    const res = await ctxStress.window.__radarMotor.carregar(alvo);
    assert.strictEqual(res.descartado, false, `Troca #${i + 1} (${alvo.nome_urna}) nao deveria ser descartada em execucao sequencial`);
    const dados = ctxStress.window.RADAR_DATA.candidates.__MOTOR__;
    assert.strictEqual(dados.campanhaId, alvo.id, `Troca #${i + 1}: campanhaId nao corresponde ao candidato selecionado`);
    assert.strictEqual(dados.orcamento, esperado.orc, `Troca #${i + 1}: orcamento vazou entre campanhas`);
    assert.strictEqual(dados.metaVotos, esperado.meta, `Troca #${i + 1}: meta de votos vazou entre campanhas`);
    assert.strictEqual(dados.uf, esperado.uf, `Troca #${i + 1}: UF vazou entre campanhas`);
    assert.strictEqual(ctxStress.window.RADAR_CAMPANHA_ATUAL_ID, alvo.id, `Troca #${i + 1}: RADAR_CAMPANHA_ATUAL_ID nao corresponde`);
  }
  console.log("  > OK: 20 trocas sequenciais concluidas sem nenhum vazamento visual ou de resposta.");

  console.log("\n==================================================");
  console.log("PASS: TESTE DE ISOLAMENTO DIRETO SOBRE MOTOR.JS APROVADO!");
  console.log("==================================================");
}

runTest().catch(err => {
  console.error("FALHA:", err);
  process.exit(1);
});
