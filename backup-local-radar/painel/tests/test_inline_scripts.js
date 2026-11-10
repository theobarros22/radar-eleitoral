const fs = require('fs');
const vm = require('vm');
const path = require('path');

const htmlPath = path.join(__dirname, '..', 'app', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const scripts = html.match(/<script[\s\S]*?<\/script>/gi) || [];
console.log(`Encontrados ${scripts.length} blocos <script> em index.html`);

let inlineIdx = 0;
for (const s of scripts) {
  if (s.includes('src=')) continue;
  inlineIdx++;
  const code = s.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');
  try {
    new vm.Script(code);
    console.log(`Script inline ${inlineIdx}: COMPILADO COM SUCESSO (${code.length} bytes)`);
  } catch (err) {
    console.error(`FALHA no script inline ${inlineIdx}:`, err.message);
    process.exit(1);
  }
}

console.log('TODOS OS SCRIPTS INLINE COMPILADOS SEM ERRO!');
process.exit(0);
