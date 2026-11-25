"""Calendar-controlled first hourly gift, public move, minute-one retention and abrupt reload; final-runtime Close only."""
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
from tests.petz.native_haunted_hourly_moved_source import sources, HERE, INPUTS, SERVED_INPUTS
from tests.petz.native_haunted_hourly_moved_oracle import restored_rows,healthy, retained, committed_rows
from tests.petz.native_haunted_hourly_moved_setup import dismiss_tip,park_case,pickup_point,clear_stock,ready_gift
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_haunted_inventory import verify_upgrade_restore
from tests.petz.native_checkpoint_options import checkpoint_option
CALL="async(R,C,G,a)=>(await import('/__gift/fixture.mjs'))[a.method](R,a.value)"
class Incomplete(Exception):pass

def child(a):
 out=a.out;paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.json'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),*[HERE/name for name in INPUTS]]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths}
 served={n:v.encode()for n,v in sources().items()};served.update({route:(HERE/name).read_bytes() for route,name in SERVED_INPUTS.items()})
 proof={'before':pins(),'servedSha256':{n:hashlib.sha256(b).hexdigest()for n,b in served.items()}};e={'status':'running','scope':__doc__}
 def save(stage):e['stage']=stage;(out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8');print(stage,flush=True)
 (out/'served').mkdir()
 for n,b in served.items():(out/'served'/n).write_bytes(b)
 for p in [HERE/name for name in INPUTS]:(out/p.name).write_bytes(p.read_bytes())
 save('prepared')
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   path=self.path.split('?')[0]
   name=path.rsplit('/',1)[-1]
   if (path=='/'+name or path in ['/__gift/fixture.mjs','/__gift/observer.mjs','/__gift/calendar.mjs'])and name in served:self.send_data(200,served[name],'text/javascript');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    e['actualRuntime']='worker'if application_worker(page)else'main';assert e['actualRuntime']==a.runtime
    call=lambda method,value=None:native(page,CALL,{'method':method,'value':value})
    travel_room(page,poll,tick,'Haunted Mansion')
    wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=20)
    began=time.monotonic()
    def dismiss():return dismiss_tip(page,lambda row:e.setdefault('dismissedTips',[]).append(row))
    def state():
     dismiss()
     row=call('state');healthy(row);assert not errors,errors
     if time.monotonic()-began>180:raise Incomplete('Fixed workflow180s bound')
     return row
    def until(predicate,label,seconds=20):
     end=time.monotonic()+seconds
     while True:
      row=state()
      if time.monotonic()>end:raise Incomplete(label)
      if predicate(row):return row
      page.wait_for_timeout(50)
    def move(x,y):
     t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=8);wait(3)
    dismiss();e['caseParking']=[];park_case(state,move,wait,page.mouse,e['caseParking'].append);save('case-parked')
    e['stockClearance']=[];clear_stock(state,move,wait,page.mouse,e['stockClearance'].append);save('stock-cleared')
    e['initial']=call('arm');e['calendarScope']='isolated runtime GetLocalTime minute59→0→1→2; OS/Date/monotonic untouched'
    call('minute',0)
    spawned=until(lambda s:s['gift'] is not None,'No first hourly gift');gift=spawned['gift'];assert gift['alive'] and gift['sameOwner'] and gift['inArea'];e['spawned']=spawned;save('spawned')
    first=gift;readyStarted=time.monotonic();ready=until(lambda s:ready_gift(s,first,time.monotonic()-readyStarted),'First gift rectangle not ready');gift=ready['gift'];e['ready']=ready;save('ready')
    if not gift['grabbable']:raise Incomplete('First native-selected gift is not grabbable; no substitute')
    l,t,r,b=gift['rect'];c=state()['case']['rect'];point=pickup_point(gift);e['pickupPoint']=point
    if point is None:raise Incomplete('First gift has no exposed parent body; no substitute')
    cx,cy=point
    if c[0]<=cx<c[2] and c[1]<=cy<c[3]:raise Incomplete('Parked Case still occludes first gift; no substitute')
    move(cx,cy);page.mouse.down();wait(4)
    pickedState=state();picked=pickedState['gift'];e['picked']=picked;e['pickupCursorHeld']=pickedState['cursorHeld']
    if not picked['held']:page.mouse.up();raise Incomplete('First public pickup missed; no reroll')
    assert picked['sameOwner'] and pickedState['cursorHeld'] and pickedState['cursorHeld']['token']==gift['token'],'Cursor must hold the original gift parent'
    # One deterministic clear destination, selected from current native rectangles.
    s=state();v=s['viewport'];target=None
    for x,y in [(v[0]+(v[2]-v[0])*fx,v[1]+(v[3]-v[1])*fy) for fy in [.75,.65,.85] for fx in [.55,.7,.4]]:
     width=r-l;height=b-t;box=[x-width/2,y-height/2,x+width/2,y+height/2]
     if box[0]<=v[0]+10 or box[2]>=v[2]-10 or box[1]<=v[1]+10 or box[3]>=v[3]-10:continue
     if any(o['token']!=gift['token'] and o['rect'][0]<box[2] and o['rect'][2]>box[0] and o['rect'][1]<box[3] and o['rect'][3]>box[1] for o in s['obstacles']):continue
     target=(x,y);break
    if target is None:page.mouse.up();raise Incomplete('No clear public destination for first gift')
    move(*target);held=state()['gift'];assert held['held'] and held['sameOwner']
    page.mouse.up();wait(8);dropped=state()['gift'];e['dropped']=dropped;save('dropped')
    if dropped['held'] or not dropped['inArea']:raise Incomplete('Public drop did not retain Area ownership')
    call('minute',1)
    after=until(lambda s:any(r['complete'] and r['after']['minute']==1 and r['after']['slotToken']==0 for r in s['rows']),'No original minute1 clearing')
    e['retention']=retained(after,picked,dropped);e['trace']=after;call('minute',2);save('retained')
    end=time.monotonic()+30
    while True:
     state();capture=call('readCommitted')
     if time.monotonic()>end:raise Incomplete('No exact retained-gift committed row')
     if capture and capture['tick']>=e['retention']['retainedTick']:
      try:saved=committed_rows(capture);break
      except AssertionError:pass
     page.wait_for_timeout(100)
    menu(page,'^Debug Options');panel=page.locator('[data-browser-options="debug"]');panel.wait_for(state='visible');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click()
    stable=tick();page.wait_for_timeout(250);assert tick()==stable
    capture=call('readCommitted');saved=committed_rows(capture)
    assert capture['stored']==page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
    e['committed']=capture;e['savedRows']=saved;page.screenshot(path=str(out/'retained.png'));save('committed')
    oldEpoch=state()['epoch'];call('remove');page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    deadline=time.monotonic()+60
    while page.evaluate('entryModule.applicationSession.snapshot().phase')!='playing':
     if errors:raise AssertionError(errors)
     button=page.get_by_role('button',name='Start game',exact=True)
     if button.is_visible():button.click()
     if time.monotonic()>deadline:raise Incomplete('Reload startup timeout')
     page.wait_for_timeout(100)
    if time.monotonic()>deadline:raise Incomplete('Reload startup exceeded60seconds')
    wait(20);assert ('worker' if application_worker(page) else 'main')==a.runtime
    call('minute',2);travel_room(page,poll,tick,'Haunted Mansion');wait(8);fresh=state();assert fresh['epoch']!=oldEpoch
    e['fresh']=fresh;restored_rows(saved,fresh)
    target=[r for r in saved if r['module']==gift['module'] and r['id']==gift['id']];assert len(target)==1
    traces=[r for r in fresh['restoreTrace'] if r['module']==gift['module'] and r['saved']==gift['id']];assert len(traces)==1
    live=[r for r in fresh['toys'] if r['module']==gift['module'] and r['id']==traces[0]['assigned']];assert len(live)==1
    point=pickup_point(live[0]);e['restoredPickupPoint']=point
    if point is None:raise Incomplete('Restored gift has no exposed parent body')
    move(*point);page.mouse.down();wait(3)
    pickedState=state();e['restoredPickupCursorHeld']=pickedState['cursorHeld'];check=[r for r in pickedState['toys'] if r['token']==live[0]['token']]
    assert len(check)==1 and check[0]['held'] and pickedState['cursorHeld'] and pickedState['cursorHeld']['token']==live[0]['token'],'Restored gift public pickup failed'
    page.mouse.up();wait(40);state();e['status']='passed';save('accepted')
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
     try:dismiss_tip(page,lambda row:e.setdefault('cleanupDismissedTips',[]).append(row))
     except Exception as error:e['tipCleanupError']=repr(error)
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
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code or int(timed))
