"""
Simple HTTP server to serve SQL batch files with CORS headers.
Run: python serve_sql.py
"""
import http.server
import os
import json

PORT = 9876
SQL_DIR = r"D:\PROJETO RADAR ELEITORAL\sql_batches"

class CORSHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=SQL_DIR, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        if self.path == '/list':
            files = sorted(f for f in os.listdir(SQL_DIR) if f.endswith('.sql'))
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(files).encode())
        else:
            super().do_GET()

print(f"Serving {SQL_DIR} on http://localhost:{PORT}")
print(f"List: http://localhost:{PORT}/list")
server = http.server.HTTPServer(('127.0.0.1', PORT), CORSHandler)
server.serve_forever()
