"""Natural Pig Rooting observation; no manual filter, goal insertion, clock or actor writes.
Proof is same-generation phase0/movement plus a public persisted save, not full native reload.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT));HERE=Path(__file__).resolve().parent
import argparse,base64,hashlib,json,os,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from tests.petz.native_pig_rooting_natural_oracle import classify,final_status
from server.shared.server import PetzHTTPServer,handler_for
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_pig_performance import ready,disable_autosave_public
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.check_browser_native_active_pet_autosave import HEADS
from tests.petz.check_browser_native_options import menu
from tests.petz.native_manual_save import save_petz
from tests.petz.native_application_context import native,application_worker
CALL="async(R,C,G,method)=>(await import('/__pig/fixture.mjs'))[method](R)"
# The subject: a grown sow made by the port's own adoption (tests/petz/build-test-pets.mjs), not a saved file.
PIG={'name':'Sow','species':'dog','breed':'Pig','sex':'female','age':60,'lnzSeed':18,'pigsBunnies':True}
sha=lambda b:hashlib.sha256(b).hexdigest()
def child(a):
 built=json.loads(subprocess.run(['node',str(HERE/'build-test-pets.mjs'),str(a.out/'pets'),json.dumps(PIG)],cwd=ROOT,check=True,stdout=subprocess.PIPE,text=True).stdout.strip().splitlines()[-1])
 PET=Path(built[0]['file']);PET_SHA=built[0]['sha256'];assert sha(PET.read_bytes())==PET_SHA
 served=a.out/'served';subprocess.run(['node',str(HERE/'native-pig-rooting-natural-prepare.mjs'),str(served)],cwd=ROOT,check=True)
 # The observed copies replace the page's own modules, which it loads from /petz/ (web/petz); the probe modules are the check's.
 sources={('/petz/'+p.name if p.suffix=='.js' else '/__pig/'+p.name):p.read_bytes()for p in served.iterdir()if p.is_file()}
 assert len(sources)==8
 files=[p for folder in['web/petz','web/shared','web/content','web/vendor','server/petz','server/shared','tests/petz','tests/shared']for p in(ROOT/folder).rglob('*')if p.is_file()and p.suffix in{'.js','.mjs','.json','.py','.wasm'}]+[HERE/name for name in ['check_browser_native_pig_rooting.py', 'native-pig-rooting-natural-fixture.mjs', 'native-pig-rooting-natural-observer.mjs', 'native-pig-rooting-natural-observer.test.mjs', 'native_pig_rooting_natural_oracle.py', 'native-pig-rooting-natural-prepare.mjs', 'native-pig-rooting-natural-source.test.mjs', 'test_native_pig_rooting_natural_oracle.py', 'native-pig-rooting-source.mjs', 'native-pig-rooting-probe.mjs', 'native-pig-rooting-episode-tracker.mjs']]+[p for p in served.iterdir()if p.is_file()]+[PET]
 pins=lambda:{str(p):sha(p.read_bytes())for p in files}
 e={'status':'running','runtime':a.runtime,'scope':__doc__,'sourceBefore':pins(),'servedHashes':{k:sha(v)for k,v in sources.items()}};s=browser=pw=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 for url,data in sources.items():(a.out/('served-'+url.rsplit('/',1)[1])).write_bytes(data)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   data=sources.get(self.path.split('?')[0])
   if data is not None:self.send_data(200,data,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  pw=sync_playwright().start();browser=pw.chromium.launch(channel='msedge',headless=True);soak.ADOPTED=PET.parent
  def capture_imported(session):
   e['imported']=session.page.evaluate(HEADS);save('imported-before-run')
   assert len(e['imported'])==1 and e['imported'][0]['name']==PET.name and e['imported'][0]['id']==PET_SHA and sha(base64.b64decode(e['imported'][0]['encoded']))==PET_SHA
  s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[PET.name],print,on_imported=capture_imported)
  assert bool(application_worker(s.page))==(a.runtime=='worker')
  e['autosave']=disable_autosave_public(s.page)
  current=native(s.page,AREA)
  if current!='Family Room':travel(s.page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  e['admission']=ready(s,PIG['name']);s.rest();s.wait(20)
  e['postAdmission']=s.page.evaluate(HEADS);assert len(e['postAdmission'])==1 and e['postAdmission'][0]['name']==PET.name and sha(base64.b64decode(e['postAdmission'][0]['encoded']))==e['postAdmission'][0]['id']
  e['begin']=native(s.page,CALL,'begin');started=time.monotonic();save('natural-window-started')
  while True:
   s.page.wait_for_timeout(250);s.check();e['observation']=native(s.page,CALL,'status');elapsed=time.monotonic()-started
   obs=e['observation'];state=classify(obs);assert state!='failed',obs
   if elapsed>300: e['status']='incomplete';e['bound']='wall300s';break
   if state!='observing':
    e['status']=state;break
  e['observation']=native(s.page,CALL,'snapshot');e['status']=final_status(e['status'],e['observation']);save('natural-window-ended')
  if e['status']=='behavior-observed':
   menu(s.page,'^Debug Options');panel=s.page.locator('[data-browser-options=debug]');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close',exact=True).click()
   end=time.monotonic()+10
   while time.monotonic()<end:
    status=native(s.page,'R=>R.debugOptions.status()')
    if status['paused']and not status['busy']:break
    s.page.wait_for_timeout(50)
   else:raise AssertionError('Public pause not quiescent')
   tick=s.tick();s.page.wait_for_timeout(150);assert s.tick()==tick
   save_petz(s.page);s.poll("()=>[...document.querySelectorAll('[role=status]')].some(n=>/^Saved 1 pet in this browser\\.$/.test(n.textContent))",timeout=30)
   e['saved']=s.page.evaluate(HEADS);assert len(e['saved'])==1 and e['saved'][0]['name']==PET.name;saved=base64.b64decode(e['saved'][0]['encoded']);assert saved and sha(saved)==e['saved'][0]['id']
   e['persistenceScope']='Actual public save and exact committed content hash; no native fresh readback claimed';e['status']='passed';save('public-save-committed')
 except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failure')
 finally:
  if s:
   try:
    e['finalObserver']=native(s.page,CALL,'snapshot')
    final=e['finalObserver']
    e['status']=final_status(e['status'],final)
    native(s.page,CALL,'remove')
   except Exception as error:e.update(status='failed',observerCleanupError=repr(error))
   try:e['closed']=close_game(s.page,s.poll);strict_close(e['closed'])
   except Exception as error:e.update(status='failed',closeError=repr(error))
   try:s.close()
   except Exception as error:e.update(status='failed',contextCloseError=repr(error))
  if browser:
   try:browser.close()
   except Exception as error:e.update(status='failed',browserCloseError=repr(error))
  if pw:pw.stop()
  soak.ADOPTED=old;server.shutdown();server.server_close();e['sourceAfter']=pins();e['changed']=[k for k,v in e['sourceBefore'].items()if e['sourceAfter'].get(k)!=v]
  if e['changed']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',required=True,type=Path);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);started=time.monotonic();timed=False;cleanup=[]
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':480}));print(proc.pid,flush=True)
  try:code=proc.wait(timeout=480)
  except subprocess.TimeoutExpired:
   timed=True;code=124
   try:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True,timeout=20);proc.wait(timeout=20)
   except Exception as error:cleanup.append(repr(error))
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'seconds':time.monotonic()-started,'watchdog':timed,'cleanupErrors':cleanup,'childStillLive':proc.poll()is None}));raise SystemExit(code)
