# Serves the project on http://localhost:4410 like `python3 -m http.server`, but
# tells the browser to check every file on each load (Cache-Control: no-cache),
# so a plain refresh always picks up a changed scene, texture or lib/ module.
#   python3 tools/serve.py [port]
import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4410


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


handler = functools.partial(Handler, directory=ROOT)
with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler) as server:
    print(f'serving {ROOT} on http://localhost:{PORT}')
    server.serve_forever()
