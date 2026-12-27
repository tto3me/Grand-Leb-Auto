"""Serve the bundled game on a free loopback port and open the default browser."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from pathlib import Path
import webbrowser
root=Path(__file__).resolve().parent/'dist'
if not (root/'index.html').exists():
 raise SystemExit('Missing dist. Run npm run build first.')
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root))) as server:
 url=f'http://127.0.0.1:{server.server_port}/'
 print('Lebanon 3D',url,'Keep this window open while playing.')
 webbrowser.open(url)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
