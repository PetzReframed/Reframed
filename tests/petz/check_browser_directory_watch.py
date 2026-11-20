"""Run the complete native directory-watcher cycle in offline Microsoft Edge."""
import json,re,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
def main():
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?',1)[0];status=200
   if path=='/':kind,body='text/html',b'<!doctype html><title>Native directory watcher check</title>'
   elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)',path) and (ROOT/path[1:]).is_file():kind,body='text/javascript',(ROOT/path[1:]).read_bytes()
   else:status,kind,body=404,'text/plain',b'Unknown test resource'
   self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    context=browser.new_context();page=context.new_page();page.goto(origin)
    page.evaluate("async()=>{window.watcherCase=(await import('/tests/petz/browser-directory-watch-fixture.mjs')).runDirectoryWatchBrowserCase;}")
    requests=[]
    def block(route):requests.append(route.request.url);route.abort()
    context.route('**/*',block);context.set_offline(True)
    result=page.evaluate('async()=>window.watcherCase()')
    if requests:raise AssertionError(f'Offline watcher requested network resources: {requests}')
    result['postLoadRequests']=len(requests);result['offline']=True;print(json.dumps(result),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
