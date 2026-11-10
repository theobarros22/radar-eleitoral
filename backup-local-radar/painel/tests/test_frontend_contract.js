'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'app', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

function requireMatch(pattern, message) {
  assert.match(html, pattern, message);
}

requireMatch(/id=["']radar-critical-fix["']/, 'mantém o CSS crítico separado');
requireMatch(/\.hidden\s*\{\s*display\s*:\s*none\s*!important\s*;?\s*\}/, 'mantém .hidden independente do Tailwind');
requireMatch(/\.fixed\s*\{\s*position\s*:\s*fixed/, 'fixa position sem depender do JIT');
requireMatch(/\.inset-0\s*\{\s*inset\s*:\s*0/, 'fixa inset sem depender do JIT');
requireMatch(/\.z-\\\[99999\\\]\s*\{[^}]*z-index\s*:\s*99999/, 'fixa z-index arbitrário sem depender do JIT');

requireMatch(/--radar-bg\s*:/, 'define tokens visuais premium');
requireMatch(/html\s*\{[^}]*overflow-x\s*:\s*(?:clip|hidden)/s, 'impede overflow horizontal da página');
requireMatch(/@media\s*\([^)]*max-width\s*:\s*1439px\)/, 'possui ajuste específico para 1440px');
requireMatch(/@media\s*\([^)]*max-width\s*:\s*1023px\)/, 'possui ajuste específico para 1024px');

const dialogs = html.match(/<div\s+id=["'](?:modalGestao|modalDossie)["'][^>]*>/g) || [];
assert.equal(dialogs.length, 2, 'encontra os dois modais principais');
for (const dialog of dialogs) {
  assert.match(dialog, /role=["']dialog["']/, 'modal declara role=dialog');
  assert.match(dialog, /aria-modal=["']true["']/, 'modal declara aria-modal=true');
  assert.match(dialog, /aria-labelledby=["'][^"']+["']/, 'modal referencia o título');
}

requireMatch(/<nav[^>]*aria-label=["']Navegação da página["']/, 'explica que a navegação percorre uma página única');
requireMatch(/<a[^>]*aria-current=["']location["'][^>]*href=["']#visao-geral["']|<a[^>]*href=["']#visao-geral["'][^>]*aria-current=["']location["']/, 'define seção inicial ativa');
requireMatch(/role=["']tablist["'][^>]*aria-label=["']Áreas de tráfego pago["']/, 'agrupa as áreas de tráfego como tabs');
const trafficTabs = html.match(/<div class="radar-traffic-tabs"[\s\S]*?<\/div>/)?.[0] || '';
assert.equal((trafficTabs.match(/role=["']tab["']/g) || []).length, 6, 'declara exatamente seis tabs de tráfego (inclui Auditoria de entrega Meta/Windsor)');
assert.match(trafficTabs, /id=["']tabBtnAuditoria["'][^>]*aria-controls=["']tabAuditoriaContent["']/, 'aba de auditoria de entrega ligada ao seu painel');
requireMatch(/id=["']tabAuditoriaContent["'][^>]*role=["']tabpanel["'][^>]*aria-labelledby=["']tabBtnAuditoria["']/, 'painel de auditoria declara tabpanel acessível');
assert.ok((html.match(/role=["']tabpanel["']/g) || []).length >= 6, 'declara os seis painéis associados');
requireMatch(/id=["']radarFeedback["'][^>]*aria-live=["']polite["']/, 'mantém feedback operacional acessível');
requireMatch(/function\s+initSectionScrollSpy\s*\(/, 'inicializa indicação da seção visível');
requireMatch(/function\s+activateTrafficTab\s*\(/, 'centraliza ativação e teclado das tabs');
for (const id of ['trafficFollowersChart', 'trafficPenetrationChart', 'trafficCoverageChart']) {
  requireMatch(new RegExp(`id=["']${id}["']`), `inclui o infográfico ${id}`);
}
requireMatch(/function\s+renderTrafficInfographics\s*\(/, 'renderiza infográficos com os dados do candidato ativo');
requireMatch(/if\s*\(!rows\.length\)/, 'infográficos possuem estado pendente sem fabricar série');
assert.match(main, /minWidth\s*:\s*1024\b/, 'janela nativa permite a largura mínima validada de 1024px');
requireMatch(/\.material-symbols-outlined\s*\{[^}]*font-size\s*:\s*0/i, 'esconde o texto técnico dos ícones quando a fonte externa está indisponível');
requireMatch(/font-family:\s*"Cascadia Mono"/i, 'fornece uma fonte monoespaçada local para o modo offline');

requireMatch(/id=["']radarPlanosJanela["']/, 'janela de planos e recomendacoes na Secao B');
requireMatch(/window\.carregarPlanosCampanha\s*=/, 'carregador da janela de planos');
requireMatch(/<tfoot id=["']auditoriaCampanhasTableFoot["']/, 'tabela de auditoria tem linha de total');
requireMatch(/function\s+renderAuditoriaTotais\s*\(/, 'renderiza a linha de total da auditoria');
requireMatch(/window\.RADAR_AUDITORIA_ATUAL/, 'CSV da auditoria exporta o dado da tela, nao o snapshot');
console.log('PASS frontend contract');
