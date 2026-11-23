"""Local preview of the application checkout. Defaults to this computer only."""
import argparse,http.server,pathlib,urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Preview(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def allowed(self):
  parts=pathlib.PurePosixPath(urllib.parse.unquote(urllib.parse.urlparse(self.path).path)).parts
  if any(p.startswith('.') or p.lower()in {'research','raw','private'}for p in parts):return False
  try:pathlib.Path(self.translate_path(self.path)).resolve().relative_to(ROOT)
  except ValueError:return False
  return True
 def do_GET(self):
  if not self.allowed():self.send_error(404);return
  super().do_GET()
 def do_HEAD(self):
  if not self.allowed():self.send_error(404);return
  super().do_HEAD()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--host',default='127.0.0.1');p.add_argument('--port',type=int,default=8765);a=p.parse_args()
 print('NOEON preview: http://'+a.host+':'+str(a.port)+'/',flush=True)
 print('Only this checkout is served. Ctrl+C stops the preview.',flush=True)
 with http.server.ThreadingHTTPServer((a.host,a.port),Preview)as server:
  try:server.serve_forever()
  except KeyboardInterrupt:pass
