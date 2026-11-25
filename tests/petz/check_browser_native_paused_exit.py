"""Public Debug Pause -> File Exit No -> File Exit Yes; no internal resume/stop."""
from pathlib import Path
import argparse,hashlib,json,subprocess,sys,time,threading,traceback
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from server.shared.server import PetzHTTPServer,handler_for
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import menu
from tests.petz.native_manual_close import request_close
from tests.petz.check_browser_native_pig_environment import strict_close
IDENTITY='''(R,C,G,capture)=>{const w=R.owners.world,h=R.owners.heap,a=w.global66a820;if(capture)G.pausedExitIdentity={runtime:R,area:a,owner:h.owner(a)};const old=G.pausedExitIdentity;return{sameRuntime:old.runtime===R,sameArea:old.area===a&&old.owner===h.owner(a),tick:w.getShlGlobals().field368,areaToken:h.token(a),paused:R.debugOptions.status(),stack:h.stackDiagnostics()};}'''
CLOSE_DIAGNOSTIC="""R=>{const {world:w,heap:h,application:a,messages}=R.owners;const rows=(pointer,count)=>{if(!Number.isInteger(count)||count<0||count>32)return{count,ids:null,bounded:false};if(!count)return{count,ids:[],bounded:true};const b=h.bytes(pointer,0,count*20),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return{count,ids:Array.from({length:count},(_,i)=>d.getInt32(i*20,true)),bounded:true};};const notice=w.global6587e0,fixed=w.global6587c0;return{tick:w.getShlGlobals().field368,notices:rows(notice.field0,notice.field4),applicationCommands:rows(a.field20,a.field24),fixedApplicationCommands:rows(fixed.field20,fixed.field24),pendingClose:messages.pendingCloseContinuation()!==null,debug:R.debugOptions.status(),messages:messages.diagnostics()};}"""
def child(a):
 from playwright.sync_api import sync_playwright
 files=[p for folder in ['web','petz','tests'] for p in (ROOT/folder).rglob('*') if p.is_file() and p.suffix in {'.js','.mjs','.json','.py','.wasm'}]+[Path(__file__).resolve()]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
 e={'status':'running','runtime':a.runtime,'pinsBefore':pins(),'rows':{},'cleanupErrors':[]};server=None;s=None;browser=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 def capture_close(stage):
  try:e.setdefault('closeDiagnostics',[]).append({'stage':stage,'snapshot':native(s.page,CLOSE_DIAGNOSTIC)})
  except Exception as error:e.setdefault('closeDiagnosticErrors',[]).append({'stage':stage,'error':repr(error)})
 def page_state():
  assert not s.errors,s.errors
  value=s.page.evaluate('()=>{const s=entryModule.applicationSession.snapshot();return{...s,error:s.error?String(s.error.stack??s.error):null};}')
  assert not value['error'],value
  return value
 def wait(fn,label,seconds=30):
  end=time.monotonic()+seconds
  while True:
   value=fn()
   if time.monotonic()>=end:raise AssertionError(label+' exceeded bound')
   if value:return value
   s.page.wait_for_timeout(50)
 try:
  base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':40,'frameInterpolation':'pose'})
  class Handler(base):
   def log_message(self,*args):pass
  server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
  with sync_playwright() as pw:
   try:
    browser=pw.chromium.launch(channel='msedge',headless=True);s=Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[],print);assert bool(application_worker(s.page))==(a.runtime=='worker')
    def sampling():return native(s.page,'R=>R.owners.world.nativeBallzPoseFrames.stats().idleSampling')
    before=sampling();assert before is True,'running game has no pose budget sampler';e['rows']['samplingBeforePause']=before
    menu(s.page,'^Debug Options');panel=s.page.locator('[data-browser-options=debug]');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    wait(lambda:native(s.page,'R=>{const s=R.debugOptions.status();return s.paused&&!s.busy;}'),'public pause')
    paused=sampling();assert paused is False,'pose budget sampler still runs after public Pause';e['rows']['samplingAfterPause']=paused
    first=native(s.page,IDENTITY,True);s.page.wait_for_timeout(300);stable=native(s.page,IDENTITY,False);assert stable['tick']==first['tick'] and stable['paused']['paused'] and stable['sameRuntime'] and stable['sameArea'];e['rows']['paused']=[first,stable];save('paused-stable')
    dialog=s.page.get_by_role('alertdialog')
    def confirmation():
     state=page_state()
     if state['phase']=='closed':e['unexpectedPopuplessClose']=state;save('closed-without-confirmation');raise AssertionError('Cannot prove cancel path: public Exit closed without confirmation')
     return dialog.count()==1 and dialog.is_visible()
    capture_close('before-first-exit');request_close(s.page);capture_close('after-first-exit');save('first-exit-requested');wait(confirmation,'first Exit confirmation');e['rows']['confirmationText']=dialog.inner_text();assert dialog.get_by_role('button',name='Yes',exact=True).count()==1
    s.page.keyboard.press('Escape');assert dialog.is_visible(),'Original Yes/No Escape contract changed';dialog.get_by_role('button',name='No',exact=True).click()
    wait(lambda:page_state()['phase']=='playing' and not dialog.count(),'No returns to game')
    after=native(s.page,IDENTITY,False);s.page.wait_for_timeout(300);after2=native(s.page,IDENTITY,False)
    cancelled=sampling();assert cancelled is False,'cancelled Exit restarted a paused sampler';e['rows']['samplingAfterNo']=cancelled
    assert after['tick']==stable['tick']==after2['tick'] and all(row['sameRuntime'] and row['sameArea'] and row['paused']['paused'] and row['stack']['frames']==0 for row in [after,after2]);e['rows']['afterNo']=[after,after2];save('cancel-preserved-paused-game')
    request_close(s.page);wait(confirmation,'second Exit confirmation');dialog.get_by_role('button',name='Yes',exact=True).click()
    def closed():
     state=page_state();return state if state['phase']=='closed' else None
    result=wait(closed,'confirmed shutdown',90);e['closed']=result;strict_close(result['application']);assert not s.errors;e['status']='passed';save('closed-zero-owners')
   except BaseException:
    if s:
     capture_close('failure-before-context-close')
     try:e['failureSnapshot']=s.page.evaluate('()=>entryModule.applicationSession.snapshot()')
     except Exception as capture:e['captureError']=repr(capture)
     try:s.page.screenshot(path=str(a.out/'failure.png'))
     except Exception as capture:e['screenshotError']=repr(capture)
    raise
   finally:
    for obj in [s.context if s else None,browser]:
     if obj:
      try:obj.close()
      except Exception as error:e['cleanupErrors'].append(repr(error))
 except BaseException as error:
  e.update(status='failed',error=repr(error),traceback=traceback.format_exc())
  if s and 'failureSnapshot' not in e:
   try:e['failureSnapshot']=s.page.evaluate('()=>entryModule.applicationSession.snapshot()')
   except Exception as capture:e['captureError']=repr(capture)
 finally:
  if server:server.shutdown();server.server_close()
  e['pinsAfter']=pins();e['changedPins']=[p for p in e['pinsBefore'] if e['pinsBefore'][p]!=e['pinsAfter'][p]]
  if e['cleanupErrors'] or e['changedPins']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed' else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);start=time.monotonic();timed=False;errors=[];code=1
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',__file__,'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW);(a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdog':300}));print('PID',proc.pid,flush=True)
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:
   timed=True
   try:subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True,check=True,timeout=15)
   except Exception as error:errors.append(repr(error))
   try:code=proc.wait(timeout=20)
   except Exception as error:errors.append(repr(error))
 result={'exitCode':code,'seconds':time.monotonic()-start,'timedOut':timed,'cleanupErrors':errors,'childStillRunning':proc.poll() is None};(a.out/'terminal.json').write_text(json.dumps(result));print(json.dumps(result),flush=True);raise SystemExit(code or int(timed or bool(errors) or result['childStillRunning']))
