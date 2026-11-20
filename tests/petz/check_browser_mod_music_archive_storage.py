"""Isolated real archive-to-IndexedDB storage contract; no game/original assets/activation."""
from pathlib import Path
import argparse,hashlib,json,subprocess,sys,time,threading,traceback,uuid
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
FILES=['web/petz/browser-mod-music-storage.js', 'web/petz/browser-mod-manifest-schema.js', 'web/petz/browser-mod-music-profile.js', 'web/shared/browser-file-backup.js', 'tests/petz/browser-mod-music-archive-idb-fixture.mjs', 'tests/petz/check_browser_mod_music_archive_storage.py', 'web/vendor/fflate.js']
def child(out):
 from playwright.sync_api import sync_playwright
 before={str(ROOT/n):hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in FILES};extra=ROOT/'tests/petz/mod-music-pcm-fixture.mjs';before[str(extra)]=hashlib.sha256(extra.read_bytes()).hexdigest()
 routes={'/'+n:(ROOT/n).read_bytes() for n in FILES if n.endswith(('.mjs','.js'))};routes['/tests/petz/mod-music-pcm-fixture.mjs']=extra.read_bytes()
 for n in FILES:(out/Path(n).name).write_bytes((ROOT/n).read_bytes())
 evidence={'status':'running','scope':'real archive-to-IDB only; no native runtime, no installed capability','pinsBefore':before,'database':'music-idb-proof-'+uuid.uuid4().hex,'rows':{},'cleanupErrors':[]};browser=context=None;pages=[];server=None
 def save(): (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path=='/':raw=b'<!doctype html><title>Isolated IDB proof</title>';mime='text/html'
   elif self.path in routes:raw=routes[self.path];mime='text/javascript'
   else:self.send_error(404);return
   self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
 def call(page,method,*args):return page.evaluate('async ([method,args])=>await window.proof[method](...args)',[method,list(args)])
 try:
  server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
  with sync_playwright() as pw:
   try:
    browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context();errors=[]
    for _ in range(2):
     p=context.new_page();pages.append(p);p.set_default_timeout(15000);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{server.server_port}/');p.evaluate("async()=>{window.proof=await import('/tests/petz/browser-mod-music-archive-idb-fixture.mjs');}")
     assert call(p,'open',evidence['database'])=={'revision':0,'bytes':0,'count':0}
    a,b=pages;r=evidence['rows'];r['first']=call(a,'install','first.music',0);assert r['first']['ok'];first=call(a,'read','first.music');r['firstBytes']=first;meta=call(a,'metadata');assert meta['revision']==1
    r['abort']=call(a,'abortAfterPackWrite','aborted.music',1);assert not r['abort']['result']['ok'] and r['abort']['abortAfterSuccessfulPackPut']==1
    assert call(b,'metadata')==meta and call(b,'read','aborted.music') is None and call(b,'read','first.music')==first
    r['quota']=call(a,'quota','quota.music',1);assert not r['quota']['ok'] and r['quota']['error']=='Music pack: installed quota' and call(b,'metadata')==meta
    # Separate tab keeps old expected revision while another commits a newer pack.
    r['second']=call(b,'install','second.music',1);assert r['second']['ok'];r['stale']=call(a,'install','stale.music',1);assert not r['stale']['ok'] and 'revision' in r['stale']['error'];assert call(a,'read','stale.music') is None
    # Close both connections and re-open in a fresh document, retaining same isolated origin/profile.
    for p in pages:call(p,'close')
    a.reload();a.evaluate("async()=>{window.proof=await import('/tests/petz/browser-mod-music-archive-idb-fixture.mjs');}");r['reopen']=call(a,'open',evidence['database']);assert r['reopen']['revision']==2 and r['reopen']['count']==2;assert call(a,'read','first.music')==first
    second=call(a,'read','second.music');r['remove']=call(a,'remove','first.music',2);assert r['remove']['ok'];assert call(a,'read','first.music') is None and call(a,'read','second.music')==second
    r['closePending']=call(a,'closePending');assert r['closePending']=={'ok':False,'name':'AbortError','error':'Music store aborted','mutateCalled':False,'revisionBefore':3};r['finalReopen']=call(a,'open',evidence['database']);assert r['finalReopen']['revision']==3 and r['finalReopen']['count']==1;assert call(a,'read','second.music')==second
    evidence['pageErrors']=errors;assert not errors;evidence['status']='passed';save()
   except BaseException as e:evidence.update(status='failed',error=repr(e),traceback=traceback.format_exc());save()
   finally:
    for p in pages:
     try:call(p,'close')
     except Exception as e:evidence['cleanupErrors'].append(repr(e))
    if pages:
     try:call(pages[0],'erase');evidence['databaseDeleted']=True
     except Exception as e:evidence['cleanupErrors'].append(repr(e))
    if context:
     try:context.close()
     except Exception as e:evidence['cleanupErrors'].append(repr(e))
    if browser:
     try:browser.close()
     except Exception as e:evidence['cleanupErrors'].append(repr(e))
 finally:
  if server:server.shutdown();server.server_close()
  evidence['pinsAfter']={p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in before};evidence['changedPins']=[p for p in before if evidence['pinsAfter'][p]!=before[p]]
  if evidence['cleanupErrors'] or evidence['changedPins']:evidence['status']='failed'
  save()
 return 0 if evidence['status']=='passed' else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a.out))
 a.out.mkdir(parents=True,exist_ok=False);start=time.monotonic();timed=False
 cleanup=[];proc=None;code=1
 try:
  with(a.out/'run.log').open('wb')as log:
   proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);(a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':90}))
   try:code=proc.wait(timeout=90)
   except subprocess.TimeoutExpired:
    timed=True
    try:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True,timeout=15,check=True)
    except Exception as error:cleanup.append('taskkill: '+repr(error))
    try:code=proc.wait(timeout=20)
    except Exception as error:cleanup.append('final wait: '+repr(error))
 except Exception as error:cleanup.append('owned process: '+repr(error))
 finally:
  running=proc is not None and proc.poll() is None
  result={'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-start,'cleanupErrors':cleanup,'childStillRunning':running}
  (a.out/'terminal.json').write_text(json.dumps(result));print(json.dumps(result),flush=True)
 raise SystemExit(code or int(timed or bool(cleanup) or running))
