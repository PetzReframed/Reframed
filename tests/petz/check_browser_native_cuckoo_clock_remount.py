"""Public stock Cuckoo remount, exact committed Physical/rectangle and abrupt reload; new-runtime Close only."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_options import menu
from tests.petz.native_cuckoo_clock_remount_source import transformed,HERE
from tests.petz.native_cuckoo_clock_remount_acceptance import saved_clock,mounted,restored
from tests.petz.native_checkpoint_options import checkpoint_option
OWNED={'check.py': 'check_browser_native_cuckoo_clock_remount.py', 'source.py': 'native_cuckoo_clock_remount_source.py', 'fixture.mjs': 'native-cuckoo-clock-remount-fixture.mjs', 'observer.mjs': 'native-cuckoo-clock-remount-observer.mjs', 'acceptance.py': 'native_cuckoo_clock_remount_acceptance.py', 'test_acceptance.py': 'test_native_cuckoo_clock_remount_acceptance.py', 'observer.test.mjs': 'native-cuckoo-clock-remount-observer.test.mjs', 'test_transform.py': 'test_native_cuckoo_clock_remount_transform.py'}
CALL="async(R,C,G,a)=>(await import('/__cuckoo/fixture.mjs'))[a.method](R)"
class Incomplete(Exception):pass

def child(a):
 out=a.out;paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*(HERE/n for n in OWNED.values())]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served={n:v.encode()for n,v in transformed().items()};served.update({'fixture.mjs':(HERE/OWNED['fixture.mjs']).read_bytes(),'observer.mjs':(HERE/OWNED['observer.mjs']).read_bytes()})
 proof={'before':pins(),'servedSha256':{n:hashlib.sha256(b).hexdigest()for n,b in served.items()}};e={'status':'running','scope':__doc__}
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8');print(stage,flush=True)
 (out/'served').mkdir()
 for n,b in served.items():(out/'served'/n).write_bytes(b)
 for name in OWNED.values():
  p=HERE/name;(out/p.name).write_bytes(p.read_bytes())
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   name=path.rsplit('/',1)[-1]
   if (path=='/'+name or path in ['/__cuckoo/fixture.mjs','/__cuckoo/observer.mjs'])and name in served:self.send_data(200,served[name],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    e['actualRuntime']='worker'if application_worker(page)else'main';assert e['actualRuntime']==a.runtime
    call=lambda method:native(page,CALL,{'method':method})
    room=native(page,AREA)
    if room!='Family Room':travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'Family Room')
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
    began=time.monotonic();initialTick=tick()
    def health():
     assert not errors,errors
     snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap.get('error'),snap
     row=call('state');assert not row['error']and not row['overflow'],row
     if time.monotonic()-began>180:raise Incomplete('Workflow exceeded180seconds')
     return row
    def current():
     s=health();assert s['scene']=='Family Room'and s['canonicalArea']and len(s['clocks'])==1,s
     return s['clocks'][0]
    def move(x,y,steps=8):
     t=health()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
    def pickup():
     r=current();l,t,rr,b=r['rect']
     for fx,fy in[(.5,.5),(.4,.6),(.6,.6),(.5,.75)]:
      move(l+(rr-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
      if current()['held']:return
      page.mouse.up();wait(3)
     raise Incomplete('Public stock Cuckoo pickup missed')
    def remount():
     pickup();s=health();assert not s['modifier'],'Region3 modifier requires separate source proof'
     points=[]
     for l,t,r,b in sorted(s['wall'],key=lambda r:(r[2]-r[0])*(r[3]-r[1]),reverse=True):
      for fy in[.3,.5,.7]:
       for fx in[.3,.7,.5]:points.append((l+(r-l)*fx,t+(b-t)*fy))
     for x,y in points[:27]:
      move(x,y);wait(12);s=health();r=current();box=r['rect'];inside=any(box[0]>=w[0]+2 and box[1]>=w[1]+2 and box[2]<=w[2]-2 and box[3]<=w[3]-2 for w in s['wall'])
      overlap=any(o['token']!=r['token']and o['rect'][0]<box[2]and o['rect'][2]>box[0]and o['rect'][1]<box[3]and o['rect'][3]>box[1]for o in s['obstacles'])
      if not inside or overlap or r['speed']>1:continue
      before=len(s['rows']);page.mouse.up();wait(8);after=health();e.setdefault('drops',[]).append(after);save('public-drop')
      new=after['rows'][before:]
      if len(new)!=1:raise Incomplete('Expected one tracked original drop callback')
      mounted(new[0]);return current()
     raise Incomplete('No clear full Region3 placement found; no forced drop')
    e['initial']=call('arm');before=remount();save('first-mounted')
    deadline=time.monotonic()+30
    while True:
     health();capture=call('readCommitted')
     if capture and capture['row']['rect']==before['rect']:break
     if time.monotonic()>deadline:raise Incomplete('No mounted idle checkpoint within30seconds')
     page.wait_for_timeout(100)
    menu(page,'^Debug Options');panel=page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    stable=tick();page.wait_for_timeout(250);assert tick()==stable
    capture=call('readCommitted');assert capture and capture['complete']and not capture['error']and not capture['overflow']
    capture['stableStored']=page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
    assert capture['stored']and capture['stored']==capture['stableStored']
    row=capture['row'];name=capture['hostName'];size=checkpoint_option(capture['stored'],f"Host {name}'s ListSize");assert size is not None and len(size)==4
    n=int.from_bytes(size,'little',signed=True);assert 0<n<=256
    blob=checkpoint_option(capture['stored'],f"Host {name}'s AlpoInfo");assert blob is not None and len(blob)==n*0x2b4
    physical=checkpoint_option(capture['stored'],f"{row['name']} {row['id']}'s Physical")
    saved_clock(blob,physical,row);e['committed']=capture;page.screenshot(path=str(out/'mounted.png'));save('committed')
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    # Same trusted startup gate as activated_start if the new document needs it.
    deadline=time.monotonic()+60
    while True:
     phase=page.evaluate('entryModule.applicationSession.snapshot().phase')
     if phase=='playing':break
     button=page.get_by_role('button',name='Start game',exact=True)
     if button.is_visible():button.click()
     if time.monotonic()>deadline:raise Incomplete('Fresh startup timeout')
     page.wait_for_timeout(100)
    wait(20);e['actualFreshRuntime']='worker'if application_worker(page)else'main';assert e['actualFreshRuntime']==a.runtime
    e['freshStartup']=native(page,"R=>({area:String.fromCharCode(...R.owners.world.global66a820.field32a).split('\\0')[0],registryCount:R.owners.world.global66aa04})")
    room=e['freshStartup']['area']
    if room!='Family Room':travel(page,poll,tick,'global66aacc'if room=='Adoption Center'else'global66ab54',0x3c90 if room=='Adoption Center'else 0x3ca4,'Family Room')
    wait(8);fresh=current();restored(row,fresh);e['restored']=fresh;call('arm');e['remounted']=remount();wait(40);e['healthy']=health();assert not current()['held']and current()['physical']==0
    page.screenshot(path=str(out/'restored-remounted.png'));e['status']='passed';save('accepted')
   except Incomplete as error:e.update(status='incomplete',reason=str(error));save('incomplete')
   except BaseException as error:e.update(status='failed',error=repr(error),traceback=traceback.format_exc());save('failed')
   finally:
    if page is None and context.pages:page=context.pages[-1]
    if page and not page.is_closed():
     for button in ['left','right']:
      try:page.mouse.up(button=button)
      except Exception as error:e.setdefault('releaseErrors',[]).append(repr(error));e['status']='failed'
     try:e['cleanupTrace']=call('state')
     except Exception as error:e['cleanupTraceError']=repr(error)
     try:e['finalSession']=page.evaluate('()=>{const s=entryModule.applicationSession.snapshot();return{...s,error:s.error?.stack??String(s.error??"")};}')
     except Exception as error:e['captureError']=repr(error);e['status']='failed'
     try:page.screenshot(path=str(out/'final.png'))
     except Exception as error:e['screenshotError']=repr(error)
     try:native(page,CALL,{'method':'remove'})
     except Exception as error:e['observerCleanupError']=repr(error);e['status']='failed'
     if poll:finish_page(page,poll,e,out)
     else:e['startupCloseUnproved']=True;e['status']='failed'
    close_context(context,e,out)
    try:browser.close()
    except Exception as error:e['browserCloseError']=repr(error);e['status']='failed'
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changed']:e['status']='failed'
  save('terminal')
 return 0 if e['status']=='passed'else 2 if e['status']=='incomplete'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
