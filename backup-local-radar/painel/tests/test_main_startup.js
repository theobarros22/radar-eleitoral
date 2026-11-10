const assert = require('assert');
const fs = require('fs');
const path = require('path');

const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

assert.match(main, /did-finish-load[\s\S]*?janela\.show\(\)/,
  'A janela deve aparecer quando a pagina terminar de carregar');
assert.match(main, /did-fail-load[\s\S]*?showErrorBox/,
  'Falhas ao carregar a interface devem ser mostradas ao usuario');
assert.match(main, /second-instance[\s\S]*?janela\.show\(\)/,
  'Uma segunda abertura deve revelar a instancia existente, mesmo se estiver oculta');
assert.match(main, /appendFileSync\(logPath/,
  'O diagnostico de inicializacao deve ser persistido em run.log');

const pkg = require('../package.json');
assert.match(pkg.scripts.test, /test_main_startup\.js/,
  'O teste de inicializacao deve fazer parte do npm test');

console.log('[PASS] Ciclo de inicializacao da janela possui exibicao e diagnostico seguros.');
