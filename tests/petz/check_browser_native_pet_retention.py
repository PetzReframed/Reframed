"""Native pet retention/migration proof using real IndexedDB/Web Locks; no game."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
HERE=Path(__file__).resolve().parent
FIXTURES={'fixture.mjs': 'native-pet-retention-fixture.mjs', 'races.mjs': 'native-pet-retention-races.mjs', 'worker.mjs': 'native-pet-retention-worker.mjs', 'old-native-pet-storage.js': 'native-pet-storage-v1-reference.js'}
INPUTS=[Path(__file__).resolve(),*(HERE/name for name in FIXTURES.values())]
def child(a):
 paths=[*ROOT.joinpath('web').rglob('*.js'),*INPUTS,ROOT/'web/content/ui-en.json',ROOT/'tests/petz/browser-file-library.test.js',ROOT/'tests/petz/test-pets.js'];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};result={'status':'running'}
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?')[0];file=None
   if path=='/':data=b'<body>Native PET retention</body>';mime='text/html'
   else:
    if path[1:] in FIXTURES:file=HERE/FIXTURES[path[1:]]
    elif path=='/content/ui-en.json':file=ROOT/'web/content/ui-en.json'
    elif path in ('/tests/petz/browser-file-library.test.js','/tests/petz/test-pets.js'):file=ROOT/path[1:]
    elif path.startswith('/')and '..'not in path and path.endswith('.js'):file=ROOT/'web'/path[1:]
    if not file or not file.is_file():self.send_error(404);return
    data=file.read_bytes();mime='application/json'if file.suffix=='.json'else'text/javascript'
   self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    context=browser.new_context();page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));origin=f'http://127.0.0.1:{server.server_port}';page.goto(origin)
    result['main']=page.evaluate("async()=>{window.fixture=await import('/fixture.mjs');return fixture.run();}")
    other=context.new_page();other.goto(origin);result['withoutLocks']=other.evaluate("async name=>(await import('/fixture.mjs')).withoutLocks(name)",result['main']['migratedName']);other.close();check=not errors;result['errors']=errors;assert check,errors
    result['status']='passed';context.close()
   finally:browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2));(a.out/'evidence.json').write_text(json.dumps(result,indent=2))
 return 0 if result['status']=='passed'and not proof['changed']else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',required=True,type=Path);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 for file in INPUTS:(a.out/file.name).write_bytes(file.read_bytes())
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':90}))
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
