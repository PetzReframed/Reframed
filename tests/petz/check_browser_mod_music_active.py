"""Isolated real active music selection IndexedDB contract; no game/original assets/activation."""
from pathlib import Path
import argparse,hashlib,json,subprocess,sys,time,threading,traceback,uuid
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
FILES=['web/petz/browser-mod-music-storage.js', 'tests/petz/browser-mod-music-active-idb-fixture.mjs', 'tests/petz/check_browser_mod_music_active.py', 'web/petz/browser-mod-manifest-schema.js', 'web/petz/browser-mod-music-profile.js', 'web/shared/browser-file-backup.js', 'web/vendor/fflate.js', 'tests/petz/mod-music-legacy-v1-storage.mjs']
def child(out):
 from playwright.sync_api import sync_playwright
 pins_before={str(ROOT/n):hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in FILES};extra=ROOT/'tests/petz/mod-music-pcm-fixture.mjs';pins_before[str(extra)]=hashlib.sha256(extra.read_bytes()).hexdigest()
 routes={'/'+n:(ROOT/n).read_bytes() for n in FILES if n.endswith(('.mjs','.js'))};routes['/tests/petz/mod-music-pcm-fixture.mjs']=extra.read_bytes()
 for n in FILES:(out/Path(n).name).write_bytes((ROOT/n).read_bytes())
 evidence={'status':'running','scope':'real IDB active selection only; no runtime mounting/save binding/capability','pinsBefore':pins_before,'database':'music-idb-proof-'+uuid.uuid4().hex,'rows':{},'cleanupErrors':[]};browser=context=None;pages=[];server=None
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
     p=context.new_page();pages.append(p);p.set_default_timeout(15000);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{server.server_port}/');p.evaluate("async()=>{window.proof=await import('/tests/petz/browser-mod-music-active-idb-fixture.mjs');}")
     assert call(p,'open',evidence['database'])=={'revision':0,'bytes':0,'count':0}
    a,b=pages;r=evidence['rows'];A='git-'+'a'*40
    r['upgrade']=call(a,'upgradeLegacy',evidence['database']+'-upgrade');assert r['upgrade']['oldClosed']=={'ok':False,'name':'Error','error':'Music store closed'};assert not r['upgrade']['oldReopen']['ok'] and r['upgrade']['oldReopen']['name']=='VersionError';assert r['upgrade']['record']=={'sentinel':'preserved'} and r['upgrade']['meta']=={'revision':1,'bytes':1,'count':1}
    for i,key in enumerate(['one.music','two.music','three.music']):assert call(a,'install',key,i,i==0)['ok']
    r['selectedA']=call(a,'select',['one.music@1.0.0'],3);assert r['selectedA']['ok'];r['snapshotA']=call(a,'snapshot');assert r['snapshotA']['value']['validatedEngineVersion']==A
    r['heldInitial']=call(a,'holdSnapshot');assert r['heldInitial']['packs'] and r['heldInitial']['packs'][0]['key']=='one.music@1.0.0'
    before=call(a,'dump');r['wrongEngine']=call(a,'wrongEngine');assert not r['wrongEngine']['ok'] and 'engine constraints' in r['wrongEngine']['error'] and call(a,'dump')==before
    r['activeRemove']=call(b,'remove','one.music@1.0.0',4);assert not r['activeRemove']['ok'] and 'retained' in r['activeRemove']['error']
    assert call(a,'select',[],4)['ok'];before=call(a,'dump');r['retainedRemove']=call(b,'remove','one.music@1.0.0',5);assert not r['retainedRemove']['ok'] and call(a,'dump')==before
    r['abort']=call(a,'abortSelection',['two.music@1.0.0'],5);assert r['abort']['result']=={'ok':False,'name':'AbortError','error':'Music store aborted'};assert r['abort']['successfulPuts']==['previous-active','active','retained','meta'];assert call(b,'dump')==before
    # Reopen after rollback, before racing, proving no partially published metadata.
    r['heldAfterDeselection']=call(a,'heldSnapshotDigest');assert r['heldAfterDeselection']==r['heldInitial'];call(a,'close');r['heldAfterClose']=call(a,'heldSnapshotDigest');assert r['heldAfterClose']==r['heldInitial'];a.reload();a.evaluate("async()=>{window.proof=await import('/tests/petz/browser-mod-music-active-idb-fixture.mjs');}");assert call(a,'open',evidence['database'])['revision']==5;assert call(a,'dump')==before
    r['aggregate']=call(a,'aggregateGate',['one.music@1.0.0','two.music@1.0.0'],5);assert not r['aggregate']['result']['ok'] and 'aggregate before records' in r['aggregate']['result']['error'];assert not any(str(k).startswith('pack:') for k in r['aggregate']['gets']);assert call(a,'dump')==before
    r['legacy']=call(a,'legacyGate','two.music@1.0.0',5);assert not r['legacy']['result']['ok'] and 'migration required' in r['legacy']['result']['error'] and r['legacy']['before']==r['legacy']['after'];assert call(a,'dump')==before
    assert call(a,'armRace',['one.music@1.0.0'],5);assert call(b,'armRace',['two.music@1.0.0'],5)
    for page in [a,b]:page.wait_for_function('window.proof.raceState()?.ready===true')
    r['raceReady']=[call(page,'raceState') for page in [a,b]];assert all(x['capturedRevision']==5 for x in r['raceReady'])
    # Both validation snapshots are captured before either RW publisher is released.
    call(a,'broadcastRace');r['raceResults']=[call(a,'raceResult'),call(b,'raceResult')];assert sum(x['ok'] for x in r['raceResults'])==1;assert 'revision conflict' in next(x['error'] for x in r['raceResults'] if not x['ok'])
    r['afterRace']=call(a,'snapshot');assert r['afterRace']['ok'] and r['afterRace']['value']['revision']==6 and r['afterRace']['value']['generation']==3
    r['inactiveRemove']=call(a,'remove','three.music@1.0.0',6);assert r['inactiveRemove']['ok']
    assert call(a,'install','four.music',7)['ok'];assert call(a,'armRace',['four.music@1.0.0'],8);a.wait_for_function('window.proof.raceState()?.ready===true')
    r['removeDuringSelection']=call(b,'remove','four.music@1.0.0',8);assert r['removeDuringSelection']['ok'];before=call(b,'dump');call(a,'releaseRace');r['removedSelection']=call(a,'raceResult');assert not r['removedSelection']['ok'] and 'revision conflict' in r['removedSelection']['error'];assert call(b,'dump')==before
    expected=call(a,'snapshot');expected_dump=call(a,'dump')
    for page in pages:call(page,'close')
    a.reload();a.evaluate("async()=>{window.proof=await import('/tests/petz/browser-mod-music-active-idb-fixture.mjs');}");r['reopen']=call(a,'open',evidence['database']);assert r['reopen']['revision']==9 and r['reopen']['count']==2;assert call(a,'snapshot')==expected and call(a,'dump')==expected_dump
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
  evidence['pinsAfter']={p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in pins_before};evidence['changedPins']=[p for p in pins_before if evidence['pinsAfter'][p]!=pins_before[p]]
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
