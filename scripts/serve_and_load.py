"""
HTTP server that:
1. Serves SQL batch files
2. Accepts token via POST /token
3. Executes batches via POST /execute
"""
import http.server
import os
import json
import urllib.request
import urllib.error
import threading
import time

PORT = 9876
SQL_DIR = r"D:\PROJETO RADAR ELEITORAL\sql_batches_rj"
PROJECT_REF = "oshiovjmopuyrxzborli"
API_URL = f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query"

stored_token = [None]
execution_status = {"running": False, "results": [], "done": False, "total": 0}

def execute_sql(token, sql):
    data = json.dumps({"query": sql}).encode("utf-8")
    req = urllib.request.Request(
        API_URL, data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
            "Accept": "application/json",
            "Origin": "https://supabase.com",
            "Referer": "https://supabase.com/",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()
    except Exception as e:
        return 0, str(e)

def run_batches(token):
    execution_status["running"] = True
    execution_status["results"] = []
    execution_status["done"] = False

    files = sorted(f for f in os.listdir(SQL_DIR) if f.endswith(".sql"))
    execution_status["total"] = len(files)

    for i, fname in enumerate(files, 1):
        path = os.path.join(SQL_DIR, fname)
        with open(path, "r", encoding="utf-8") as f:
            sql = f.read()

        t0 = time.time()
        status, body = execute_sql(token, sql)
        elapsed = time.time() - t0

        result = {"batch": i, "file": fname, "status": status, "ok": status in (200, 201), "time": round(elapsed, 1)}
        execution_status["results"].append(result)
        print(f"  [{i}/{len(files)}] {fname} -> {status} ({elapsed:.1f}s)")

        if status not in (200, 201):
            result["error"] = body[:300]
            break

    # Final count
    status, body = execute_sql(token, "SELECT count(*) as n FROM tse_votacao_zona;")
    execution_status["final_count"] = body
    execution_status["running"] = False
    execution_status["done"] = True
    print(f"\nFinal count: {body}")

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=SQL_DIR, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        if self.path == '/list':
            files = sorted(f for f in os.listdir(SQL_DIR) if f.endswith('.sql'))
            self._json_response(files)
        elif self.path == '/status':
            self._json_response(execution_status)
        elif self.path == '/load_token':
            token_file = r"D:\PROJETO RADAR ELEITORAL\.sb_token"
            if os.path.exists(token_file):
                with open(token_file, "r") as f:
                    stored_token[0] = f.read().strip()
                self._json_response({"ok": True, "token_length": len(stored_token[0])})
            else:
                self._json_response({"error": "No .sb_token file"}, 404)
        elif self.path == '/':
            self._serve_page()
        else:
            super().do_GET()

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode()

        if self.path == '/token':
            data = json.loads(body)
            stored_token[0] = data.get('token', '')
            self._json_response({"ok": True, "token_length": len(stored_token[0])})

        elif self.path == '/execute':
            if not stored_token[0]:
                self._json_response({"error": "No token set"}, 400)
                return
            if execution_status["running"]:
                self._json_response({"error": "Already running"}, 409)
                return

            # Start in background thread
            t = threading.Thread(target=run_batches, args=(stored_token[0],))
            t.daemon = True
            t.start()
            self._json_response({"started": True})

        else:
            self._json_response({"error": "Not found"}, 404)

    def _json_response(self, data, code=200):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def _serve_page(self):
        html = """<!DOCTYPE html>
<html><head><title>TSE Data Loader</title>
<style>body{font-family:monospace;background:#111;color:#0f0;padding:20px}
button{background:#0f0;color:#000;border:none;padding:8px 16px;cursor:pointer;font-family:monospace;margin:5px}
#log{white-space:pre;margin-top:20px;max-height:600px;overflow-y:auto}
.error{color:#f00}.ok{color:#0f0}</style></head>
<body>
<h2>TSE Votacao Loader -> Supabase</h2>
<p>Status: <span id="status">Aguardando token...</span></p>
<button onclick="setToken()">1. Set Token (from Supabase tab)</button>
<button onclick="startExecution()">2. Execute All Batches</button>
<button onclick="checkStatus()">3. Check Status</button>
<div id="log"></div>
<script>
const log = document.getElementById('log');
const statusEl = document.getElementById('status');

function addLog(msg, cls) {
  const line = document.createElement('div');
  line.className = cls || '';
  line.textContent = msg;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}

async function setToken() {
  const token = prompt('Cole o access_token do Supabase:');
  if (!token) return;
  const resp = await fetch('/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({token})
  });
  const data = await resp.json();
  addLog('Token set: ' + data.token_length + ' chars', 'ok');
  statusEl.textContent = 'Token configurado (' + data.token_length + ' chars)';
}

async function startExecution() {
  addLog('Iniciando execucao dos batches...');
  const resp = await fetch('/execute', {method: 'POST'});
  const data = await resp.json();
  if (data.started) {
    addLog('Execucao iniciada! Monitorando...', 'ok');
    pollStatus();
  } else {
    addLog('Erro: ' + JSON.stringify(data), 'error');
  }
}

let pollInterval;
async function pollStatus() {
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(async () => {
    const resp = await fetch('/status');
    const data = await resp.json();
    const done = data.results.length;
    statusEl.textContent = `Executando: ${done}/${data.total} batches`;

    // Show new results
    while (log.children.length - 2 < done) {
      const idx = log.children.length - 2;
      if (idx < done) {
        const r = data.results[idx];
        addLog(`[${r.batch}/${data.total}] ${r.file} -> ${r.status} (${r.time}s)`, r.ok ? 'ok' : 'error');
      }
    }

    if (data.done) {
      clearInterval(pollInterval);
      addLog('\\n=== CONCLUIDO ===', 'ok');
      addLog('Final count: ' + data.final_count, 'ok');
      statusEl.textContent = 'Concluido! ' + data.final_count;
    }
  }, 2000);
}

async function checkStatus() {
  const resp = await fetch('/status');
  const data = await resp.json();
  addLog('Status: ' + JSON.stringify(data));
}
</script></body></html>"""
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(html.encode())

    def log_message(self, format, *args):
        pass  # Suppress request logging

print(f"Server on http://localhost:{PORT}")
server = http.server.HTTPServer(('127.0.0.1', PORT), Handler)
server.serve_forever()
