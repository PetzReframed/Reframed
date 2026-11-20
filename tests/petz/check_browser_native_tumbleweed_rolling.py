"""Selected original InitTemp spawn gate; passive original rolling decisions and motion.
No natural spawn-frequency, forced continuation, or persistence claim.
"""
import argparse,hashlib,json,os,struct,subprocess,sys,threading,time,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.native_tumbleweed_rolling_source import observed_source
from tests.petz.native_tumbleweed_rolling_oracle import accepted
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close

OBS=r'''async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;return{area:String.fromCharCode(...a.field32a).split('\0')[0],tick:R.snapshot().tick,actors:m.actors.slice(0,m.actorCount).filter(x=>x?.execution.field0?.module?.container==='Toyz/Tumbleweedz.toy').map(x=>{const s=x.execution;return{token:h.token(x),id:s.field3694&65535,registered:true,kind:nativeFamilyRoomToyKind(s.field0),moduleHash:s.field0.module.sha256,inArea:s.field3b64===a,saveable:s.flag366a,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c]};}),gate:globalThis.__westTumbleGate,runtime:R.snapshot()};}'''
INSTALL=(Path(__file__).with_name('native_tumbleweed_rolling_observer.js')).read_text(encoding='utf-8-sig')

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def child(a):
 out=a.out;out.mkdir(parents=True,exist_ok=True);source_paths=[p for folder,extensions in [('web',{'.js','.wasm','.json'}),('petz',{'.py'}),('tests',{'.py','.js','.mjs'})] for p in (ROOT/folder).rglob('*') if p.is_file() and p.suffix in extensions]+[p for p in Path(__file__).parent.iterdir() if p.is_file()];pins={str(p):digest(p)for p in source_paths};result={'status':'running','scope':__doc__,'sourceBefore':pins}
 def save(stage):result['stage']=stage;(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(stage,flush=True)
 source=(ROOT/'web/petz/native-wild-west-room-contents.js').read_text(encoding='utf-8')
 needle='if(rand()%100<10)area.fieldc9c='
 assert source.count(needle)==1
 source=source.replace(needle,"if((value=>{const p=globalThis.__westTumbleGate??={select:false,draws:[]};p.draws.push({original:value,selected:p.select});return p.select?0:99;})(rand())%100<10)area.fieldc9c=")
 data=source.encode();result['servedControlledModuleSha256']=hashlib.sha256(data).hexdigest()
 app_data=observed_source().encode();result['servedObservationModuleSha256']=hashlib.sha256(app_data).hexdigest()
 for name,blob in [('served-tumbleweed.js',app_data),('served-room.js',data)]: (out/name).write_bytes(blob)
 for name in ['check_browser_native_tumbleweed_rolling.py','native_tumbleweed_rolling_source.py','native_tumbleweed_rolling_observer.js','native_tumbleweed_rolling_oracle.py']: (out/name).write_bytes(Path(__file__).with_name(name).read_bytes())
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]=='/petz/native-wild-west-room-contents.js':self.send_data(200,data,'text/javascript; charset=utf-8');return
   if self.path.split('?')[0]=='/petz/native-tumbleweed.js':self.send_data(200,app_data,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None
   try:
    save('starting');page,errors,_,tick=start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    assert ('worker'if application_worker(page)else'main')==a.runtime
    def poll(expr,arg=None,timeout=120):
     end=time.monotonic()+timeout
     while time.monotonic()<end:
      state=page.evaluate(SNAPSHOT)
      if state['error']or errors:raise RuntimeError(state['error']or str(errors))
      notice=page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
      if notice.count()and notice.is_visible():notice.get_by_role('button',name='OK',exact=True).click()
      if page.evaluate(expr,arg):return
      page.wait_for_timeout(50)
     raise AssertionError('Timed out: '+expr)
    native(page,INSTALL)
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Wild West')
    deadline=time.monotonic()+150; initial=tick()
    trace=None
    while time.monotonic()<deadline and tick()-initial<=3000:
     state=page.evaluate(SNAPSHOT)
     if state['error'] or errors:raise RuntimeError(state['error'] or str(errors))
     trace=native(page,"(R,C,G)=>{const p=G.__tumbleProbe;return{rows:p.rows,decisions:p.decisions,continuations:p.continuations,error:p.error,overflow:p.overflow,gate:G.__westTumbleGate};}")
     result['trace']=trace
     if trace['error'] or trace['overflow']:raise AssertionError(trace)
     if accepted(trace):break
     page.wait_for_timeout(250)
    result['updates']=tick()-initial
    result['live']=native(page,OBS)
    assert trace and accepted(trace),'No witnessed original inside rolling continuation and motion within bound'
    assert result['updates']<=3000 and time.monotonic()<=deadline,'Observation exceeded bound'
    assert trace['gate']['draws'] and all(r['selected'] for r in trace['gate']['draws'])
    page.screenshot(path=str(out/'rolling.png'));save('rolling-accepted')
    result['status']='passed'
   except BaseException as e:
    result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
    if page:
     try:page.screenshot(path=str(out/'failure.png'))
     except BaseException:pass
   finally:
    if page:
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except BaseException as e:result.setdefault('cleanupErrors',[]).append({button:repr(e)});result['status']='failed'
     try:result['close']=close_game(page,poll);strict_close(result['close']);save('closed')
     except BaseException as e:result.update(status='failed',closeError=repr(e))
    for label,fn in [('context',context.close),('browser',browser.close)]:
     try:fn()
     except BaseException as e:result.setdefault('cleanupErrors',[]).append({label:repr(e)});result['status']='failed'
 finally:
  server.shutdown();server.server_close();after={str(p):digest(p)for p in source_paths};result['sourceAfter']=after;result['changedSource']=[p for p in pins if pins[p]!=after[p]]
  if result['changedSource']:result['status']='failed'
  save('terminal')
 return 0 if result['status']=='passed'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);env=dict(os.environ,PYTHONPATH=str(ROOT),PYTHONUTF8='1');started=time.monotonic()
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=124
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'seconds':time.monotonic()-started}));print('exit',code,flush=True);raise SystemExit(code)
