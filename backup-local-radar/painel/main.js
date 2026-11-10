/**
 * RADAR 2.0 — programa local
 * Volare Intelligence
 *
 * Abre numa janela propria. Sem navegador, sem login, sem internet.
 * Ao iniciar, sobe o motor local (Postgres + PostgREST) e serve a tela.
 */
const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');
const net = require('net');
const { spawn, spawnSync } = require('child_process');

const PORTA_APP = 47830;
const PORTA_API = 3001;
const PORTA_DB = 5433;

let janela, servidor;
const filhos = [];
const diario = [];
const logPath = path.join(__dirname, 'run.log');
const anotar = (m) => {
  const linha = `[${new Date().toISOString()}] ${m}`;
  diario.push(linha);
  console.log(m);
  try { fs.appendFileSync(logPath, linha + '\n', 'utf8'); } catch {}
};

// Task 2 (2026-09-23-estabilizacao-radar-eleitoral.md): a ordem antiga
// testava H:\...\motor e E:\...\motor ANTES do caminho canonico
// C:\RadarEleitoral\motor. Como o motor legado em H: ainda existe no disco
// (nunca foi apagado), qualquer execucao sem RADAR_MOTOR_DIR definido e sem
// resolver o caminho relativo (ex.: atalho apontando para outro lugar,
// copia futura do painel) escolheria silenciosamente o motor errado.
// Agora: variavel de ambiente valida -> caminho canonico C: -> caminho
// relativo (uso em desenvolvimento) -> legado H:/E: somente como ultimo
// recurso explicito, com aviso alto no log.
function acharMotor() {
  const canonico = 'C:\\RadarEleitoral\\motor';
  const legados = ['H:\\PROJETO RADAR ELEITORAL\\motor', 'E:\\PROJETO RADAR ELEITORAL\\motor'];
  const tentativas = [
    process.env.RADAR_MOTOR_DIR,
    canonico,
    path.join(__dirname, '..', 'motor'),
    ...legados,
  ].filter(Boolean);
  for (const t of tentativas) {
    if (fs.existsSync(path.join(t, 'api', 'postgrest.exe'))) {
      if (legados.includes(t)) {
        anotar(`ALERTA: motor resolvido para caminho LEGADO (${t}) -- o caminho canonico ${canonico} nao respondeu antes dele. Verifique RADAR_MOTOR_DIR e a instalacao em C:.`);
      }
      return t;
    }
  }
  return null;
}

const portaViva = (p) => new Promise((ok) => {
  const s = net.createConnection({ host: '127.0.0.1', port: p });
  const fim = (v) => { s.destroy(); ok(v); };
  s.setTimeout(1200);
  s.on('connect', () => fim(true));
  s.on('timeout', () => fim(false));
  s.on('error', () => fim(false));
});

async function esperar(p, seg, nome) {
  for (let i = 0; i < seg * 2; i++) {
    if (await portaViva(p)) { anotar(`${nome}: no ar`); return true; }
    await new Promise((r) => setTimeout(r, 500));
  }
  anotar(`${nome}: nao subiu`); return false;
}

// Task 2 (2026-09-23-estabilizacao-radar-eleitoral.md): "porta viva" so prova
// que algo aceita TCP na 3001 -- nao prova que o PostgREST carregou o schema
// nem que o Postgres por tras responde. Um PostgREST em pe com schema
// quebrado devolve 503/erro em qualquer RPC real, e a tela antiga carregava
// mesmo assim. Checar a RPC de verdade antes de considerar o motor saudavel.
function rpcSaudavel(porta, timeoutMs) {
  return new Promise((ok) => {
    const corpo = '{}';
    const req = http.request({
      host: '127.0.0.1', port: porta, path: '/rpc/fn_radar2_campanhas', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corpo) },
      timeout: timeoutMs || 4000,
    }, (res) => {
      res.resume();
      ok(res.statusCode >= 200 && res.statusCode < 300);
    });
    req.on('timeout', () => { req.destroy(); ok(false); });
    req.on('error', () => ok(false));
    req.end(corpo);
  });
}

async function esperarRpcSaudavel(porta, seg) {
  for (let i = 0; i < seg * 2; i++) {
    if (await rpcSaudavel(porta)) { anotar('postgrest: rpc fn_radar2_campanhas respondeu 2xx -- saudavel'); return true; }
    await new Promise((r) => setTimeout(r, 500));
  }
  anotar('postgrest: porta aceita conexao mas rpc fn_radar2_campanhas nunca respondeu 2xx -- motor NAO saudavel');
  return false;
}

async function subirMotor(motor) {
  const pgLog = path.join(motor, 'logs', 'postgres.log');
  const apiLog = path.join(motor, 'logs', 'postgrest.log');

  const pgData = process.env.RADAR_PGDATA || 'C:\\RadarEleitoral\\pgdata';
  const pidFile = path.join(pgData, 'postmaster.pid');

  if (!(await portaViva(PORTA_DB))) {
    // Sanitizar postmaster.pid obsoleto se o processo anterior morreu
    if (fs.existsSync(pidFile)) {
      try {
        const conteudo = fs.readFileSync(pidFile, 'utf8').trim().split('\n')[0].trim();
        const pidNum = parseInt(conteudo, 10);
        let vivo = false;
        if (pidNum > 0) {
          try { process.kill(pidNum, 0); vivo = true; } catch { vivo = false; }
        }
        if (!vivo) {
          anotar(`postgres: removendo postmaster.pid obsoleto (PID ${pidNum} inexistente)`);
          fs.unlinkSync(pidFile);
        }
      } catch (e) {
        anotar(`postgres: aviso ao verificar postmaster.pid: ${e.message}`);
      }
    }

    anotar('postgres: iniciando');
    const res = spawnSync(path.join(motor, 'pgsql', 'bin', 'pg_ctl.exe'),
      ['-D', pgData,
       '-l', pgLog, '-w', 'start'],
      { windowsHide: true, timeout: 90000 });
    if (res.status !== 0) {
      anotar(`postgres: aviso de inicio com codigo ${res.status}`);
    }
    const dbOk = await esperar(PORTA_DB, 60, 'postgres');
    if (!dbOk) return false;
  } else {
    anotar('postgres: ja estava no ar');
  }

  if (!(await portaViva(PORTA_API))) {
    anotar('postgrest: iniciando');
    let logFd;
    try {
      logFd = fs.openSync(apiLog, 'a');
    } catch {
      logFd = 'ignore';
    }
    const p = spawn(path.join(motor, 'api', 'postgrest.exe'),
      [path.join(motor, 'api', 'postgrest.conf')],
      { cwd: path.join(motor, 'api'), windowsHide: true, stdio: ['ignore', logFd, logFd] });
    p.on('error', (e) => anotar('postgrest erro: ' + e.message));
    filhos.push(p);
    const portaOk = await esperar(PORTA_API, 45, 'postgrest');
    if (!portaOk) return false;
    return esperarRpcSaudavel(PORTA_API, 20);
  }
  anotar('postgrest: ja estava no ar -- confirmando saude da rpc');
  return esperarRpcSaudavel(PORTA_API, 10);
}

const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2' };

function servidorLocal(pasta) {
  const basePasta = path.resolve(pasta);
  return new Promise((ok, falha) => {
    servidor = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://localhost');

      if (u.pathname === '/__motor') {
        const t = JSON.stringify({ ok: true, diario });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(t);
      }

      // Geração e salvamento nativo de PDF via Chromium printToPDF
      if (u.pathname === '/__export_pdf' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          try {
            const { html, titulo } = JSON.parse(body || '{}');
            if (!html) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              return res.end(JSON.stringify({ error: 'HTML obrigatorio' }));
            }
            const pastaPdf = path.resolve(__dirname, '..', 'relatorios_exportados');
            if (!fs.existsSync(pastaPdf)) fs.mkdirSync(pastaPdf, { recursive: true });

            const safeTitulo = (titulo || 'relatorio_trafego').replace(/[^a-zA-Z0-9_-]/g, '_');
            const dataHora = new Date().toISOString().replace(/[:.]/g, '-');
            const nomeArquivo = `${safeTitulo}_${dataHora}.pdf`;
            const caminhoArquivo = path.join(pastaPdf, nomeArquivo);

            const printWin = new BrowserWindow({
              show: false,
              webPreferences: { contextIsolation: true, nodeIntegration: false }
            });
            await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
            const pdfBuffer = await printWin.webContents.printToPDF({
              pageSize: 'A4',
              printBackground: true,
              margins: { marginType: 'none' }
            });
            fs.writeFileSync(caminhoArquivo, pdfBuffer);
            printWin.destroy();

            anotar(`pdf: gerado com sucesso em ${caminhoArquivo} (${pdfBuffer.length} bytes)`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              sucesso: true,
              arquivo: nomeArquivo,
              caminho: caminhoArquivo,
              bytes: pdfBuffer.length
            }));
          } catch (errPdf) {
            anotar('pdf erro: ' + errPdf.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: errPdf.message }));
          }
        });
        return;
      }

      // Download de PDF exportado
      if (u.pathname === '/__download_pdf') {
        const arq = u.searchParams.get('file');
        const pastaPdf = path.resolve(__dirname, '..', 'relatorios_exportados');
        const alvoPdf = path.resolve(pastaPdf, arq || '');
        if (alvoPdf.startsWith(pastaPdf) && fs.existsSync(alvoPdf) && fs.statSync(alvoPdf).isFile()) {
          res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${path.basename(alvoPdf)}"`
          });
          return fs.createReadStream(alvoPdf).pipe(res);
        }
        res.writeHead(404);
        return res.end('Arquivo nao encontrado');
      }

      // dados -> PostgREST
      if (u.pathname.startsWith('/rest/v1')) {
        const cab = { ...req.headers };
        delete cab.host;
        const prox = http.request({
          host: '127.0.0.1', port: PORTA_API,
          path: (u.pathname.replace('/rest/v1', '') || '/') + u.search,
          method: req.method, headers: cab,
        }, (r) => { res.writeHead(r.statusCode || 502, r.headers); r.pipe(res); });
        prox.on('error', (e) => {
          const t = JSON.stringify({ error: 'motor fora do ar', detalhe: e.message });
          res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(t);
        });
        return req.pipe(prox);
      }

      // arquivos da tela com protecao contra directory traversal
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
      const alvo = path.resolve(basePasta, rel);
      if (!alvo.startsWith(basePasta)) {
        res.writeHead(403);
        return res.end('acesso negado');
      }

      const arquivo = fs.existsSync(alvo) && fs.statSync(alvo).isFile()
        ? alvo : path.join(basePasta, 'index.html');
      fs.readFile(arquivo, (e, d) => {
        if (e) { res.writeHead(404); return res.end('nao encontrado'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo).toLowerCase()] || 'application/octet-stream' });
        res.end(d);
      });
    });
    servidor.once('error', falha);
    servidor.once('listening', () => ok());
    servidor.listen(PORTA_APP, '127.0.0.1');
  });
}

async function abrir() {
  janela = new BrowserWindow({
    width: 1600, height: 1000, minWidth: 1024, minHeight: 720,
    backgroundColor: '#0f131d', show: false, autoHideMenuBar: true,
    title: 'Radar Eleitoral 2.0',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  janela.once('ready-to-show', () => janela.show());
  janela.webContents.once('did-finish-load', () => {
    if (janela && !janela.isDestroyed()) janela.show();
  });
  janela.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    anotar(`tela: falha ${errorCode} em ${validatedURL}: ${errorDescription}`);
    dialog.showErrorBox('Falha ao abrir o RADAR',
      `A interface nao carregou (${errorCode}: ${errorDescription}).\nConsulte RADAR 2.0\\run.log.`);
  });
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url === 'about:blank' || !url) {
      return { action: 'allow' };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  const motor = acharMotor();
  if (!motor) {
    dialog.showErrorBox('Motor nao encontrado',
      'Nao achei motor\\api\\postgrest.exe.\nDefina RADAR_MOTOR_DIR ou instale o motor em C:\\RadarEleitoral\\motor (caminho canonico).');
    return app.quit();
  }
  anotar('motor: ' + motor);

  // Subir o motor e aguardar saude ANTES de carregar a tela.
  // Task 2: antes disso so logava um aviso e carregava a tela do mesmo jeito
  // -- o usuario via a interface "normal" com todos os paineis quebrados,
  // sem saber que o motor estava fora do ar. Agora, sem motor saudavel, a
  // tela nao carrega e o erro operacional aponta o log.
  const motorOk = await subirMotor(motor);
  if (!motorOk) {
    anotar('erro: motor NAO saudavel -- interface nao sera carregada');
    dialog.showErrorBox('Motor local fora do ar',
      `O Postgres/PostgREST nao respondeu de forma saudavel (RPC fn_radar2_campanhas).\n` +
      `Nenhum dado seria exibido de forma confiavel, entao a tela nao foi carregada.\n\n` +
      `Consulte o log: ${logPath}`);
    return app.quit();
  }

  await servidorLocal(path.join(__dirname, 'app'));
  anotar('tela: 127.0.0.1:' + PORTA_APP);
  try {
    await janela.loadURL(`http://127.0.0.1:${PORTA_APP}/`);
    if (!janela.isDestroyed()) janela.show();
  } catch (e) {
    anotar('tela: erro ao carregar: ' + e.message);
    dialog.showErrorBox('Falha ao abrir o RADAR', e.message);
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (janela && !janela.isDestroyed()) {
      if (janela.isMinimized()) janela.restore();
      janela.show();
      janela.focus();
    }
  });
  app.whenReady().then(abrir);
}
const encerrar = () => { filhos.forEach((p) => { try { p.kill(); } catch {} }); if (servidor) try { servidor.close(); } catch {} };
app.on('before-quit', encerrar);
app.on('window-all-closed', () => { encerrar(); app.quit(); });
