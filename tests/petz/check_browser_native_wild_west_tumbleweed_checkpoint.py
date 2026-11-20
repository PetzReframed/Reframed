"""Selected original InitTemp Tumbleweed gate, live checkpoint exclusion and refresh.
Only that gate's random input is controlled. The original RNG draw still occurs;
all factories, placements, updates, saves and native cleanup run unchanged.
This is not natural-spawn probability acceptance.
"""
import argparse,hashlib,json,os,struct,subprocess,sys,threading,time,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.native_application_context import native,application_worker
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close

OBS=r'''async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;return{area:String.fromCharCode(...a.field32a).split('\0')[0],tick:R.snapshot().tick,actors:m.actors.slice(0,m.actorCount).filter(x=>x?.execution.field0?.module?.container==='Toyz/Tumbleweedz.toy').map(x=>{const s=x.execution;return{token:h.token(x),id:s.field3694&65535,registered:true,kind:nativeFamilyRoomToyKind(s.field0),moduleHash:s.field0.module.sha256,inArea:s.field3b64===a,saveable:s.flag366a,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c]};}),gate:globalThis.__westTumbleGate,runtime:R.snapshot()};}'''
INSTALL=r"""(R,C,G)=>{G.__westTumbleGate={select:true,draws:[]};G.__westCheckpointProbe={before(){if(G.__westCheckpointObservation)return null;const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820;const actors=m.actors.slice(0,m.actorCount).filter(x=>x?.execution.field0?.module?.container==='Toyz/Tumbleweedz.toy'&&x.execution.field3b64===a);if(!actors.length)return null;return{area:String.fromCharCode(...a.field32a).split('\0')[0],tick:R.snapshot().tick,actors:actors.map(x=>({token:h.token(x),id:x.execution.field3694&65535,saveable:x.execution.flag366a,film:!!x.execution.field3c24}))};},after(before,generation){if(before&&generation&&!G.__westCheckpointObservation)G.__westCheckpointObservation={before,generation};}};return true;}"""
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def child(a):
 out=a.out;out.mkdir(parents=True,exist_ok=True);source_paths=list((ROOT/'web').rglob('*.js'))+[Path(__file__)];pins={str(p):digest(p)for p in source_paths};result={'status':'running','scope':__doc__,'sourceBefore':pins}
 def save(stage):result['stage']=stage;(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(stage,flush=True)
 source=(ROOT/'web/petz/native-wild-west-room-contents.js').read_text(encoding='utf-8')
 needle='if(rand()%100<10)area.fieldc9c='
 assert source.count(needle)==1
 source=source.replace(needle,"if((value=>{const p=globalThis.__westTumbleGate??={select:false,draws:[]};p.draws.push({original:value,selected:p.select});return p.select?0:99;})(rand())%100<10)area.fieldc9c=")
 data=source.encode();result['servedControlledModuleSha256']=hashlib.sha256(data).hexdigest()
 app=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
 anchor=' const unchangedStorage=!optionCheckpoint.dirty;';assert app.count(anchor)==1
 app=app.replace(anchor,' const observedCheckpoint=globalThis.__westCheckpointProbe?.before();\n'+anchor)
 anchor=' if(result.captured)worldCheckpoint.accept();';assert app.count(anchor)==1
 app=app.replace(anchor," if(result.captured){worldCheckpoint.accept();globalThis.__westCheckpointProbe?.after(observedCheckpoint,optionStorage.getItem(storageNamespace+':world-checkpoint.v1'));}")
 app_data=app.encode();result['servedObservationModuleSha256']=hashlib.sha256(app_data).hexdigest()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]=='/petz/native-wild-west-room-contents.js':self.send_data(200,data,'text/javascript; charset=utf-8');return
   if self.path.split('?')[0]=='/petz/browser-native-application.js':self.send_data(200,app_data,'text/javascript; charset=utf-8');return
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
    deadline=time.monotonic()+20
    while not native(page,'(R,C,G)=>!!G.__westCheckpointObservation'):
     assert time.monotonic()<deadline,'No automatic committed checkpoint with live Tumbleweed';page.wait_for_timeout(50)
    native(page,'async R=>{await R.debugOptions.pause();return true;}')
    result['live']=native(page,OBS);live=result['live'];assert len(live['actors'])==1,live
    actor=live['actors'][0];assert actor['kind']=='tumbleweed'and actor['moduleHash']=='684625eb16019b5a2a588a9c74b188099ce2b3ae296d81f2e431fcd3ce913066'and actor['inArea']and actor['film']and actor['saveable']==0,live
    assert live['gate']['draws']and all(r['selected']for r in live['gate']['draws']),live
    result['checkpoint']=native(page,'(R,C,G)=>G.__westCheckpointObservation');observed=result['checkpoint'];assert observed['before']['area']=='Wild West'and observed['before']['actors'][0]['token']==actor['token'],observed
    count_bytes=checkpoint_option(observed['generation'],"Host Wild West's ListSize")
    row_bytes=checkpoint_option(observed['generation'],"Host Wild West's AlpoInfo")
    result['committed']={'generation':True,'count':list(count_bytes)if count_bytes is not None else None,'rows':list(row_bytes)if row_bytes is not None else None}
    stored=result['committed'];assert stored['generation']and stored['count']is not None,stored
    raw=bytes(stored['rows']or[]);count=struct.unpack('<i',bytes(stored['count']))[0];assert count>=1 and len(raw)==count*0x2b4,stored
    row_paths=[raw[i*0x2b4:i*0x2b4+0x104].split(b'\0')[0].lower()for i in range(count)]
    assert any(b'bird feeder.toy'in p for p in row_paths)and not any(b'tumbleweed'in p for p in row_paths),stored
    page.screenshot(path=str(out/'live-tumbleweed.png'));save('live-checkpoint-excluded')
    native(page,'async R=>{await R.debugOptions.resume();return true;}')
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    result['freshStartupScene']=native(page,AREA)
    if result['freshStartupScene']!='Wild West':
     adoption=result['freshStartupScene']=='Adoption Center'
     travel(page,poll,tick,'global66aacc'if adoption else'global66ab54',0x3c90 if adoption else 0x3ca4,'Wild West')
    result['fresh']=native(page,OBS);fresh=result['fresh'];assert fresh['area']=='Wild West'and not fresh['actors'],fresh
    assert fresh['gate']['draws']and not any(r['selected']for r in fresh['gate']['draws']),fresh
    page.screenshot(path=str(out/'fresh-no-tumbleweed.png'));save('refresh-no-restored-owner')
    result['status']='passed'
   except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
   finally:
    if page:
     try:result['close']=close_game(page,poll);strict_close(result['close']);save('closed')
     except BaseException as e:result.update(status='failed',closeError=repr(e))
    context.close();browser.close()
 finally:
  server.shutdown();server.server_close();after={str(p):digest(p)for p in source_paths};result['changedSource']=[p for p in pins if pins[p]!=after[p]]
  if result['changedSource']:result['status']='failed'
  save('terminal')
 return 0 if result['status']=='passed'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);env=dict(os.environ,PYTHONPATH=str(ROOT),PYTHONUTF8='1');started=time.monotonic()
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=proc.wait(timeout=360)
  except subprocess.TimeoutExpired:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=124
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'seconds':time.monotonic()-started}));print('exit',code,flush=True);raise SystemExit(code)
