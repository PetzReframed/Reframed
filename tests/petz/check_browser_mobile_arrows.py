"""Trusted touch arrows and native Red Toy Car, empty roster, isolated MAIN/WORKER.
Only the served input owner adds a passive touch-key snapshot; no native state,
RNG, goal or toy write. Case acquisition/menu setup also uses ordinary public UI.
The Arrow keys button is not offered while the car is in the Case, and is once
the car has been taken out into the room.
Chromium mobile emulation, not physical Safari/Android or soft keyboard coverage.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.check_browser_native_options import menu,open_general,DIALOG
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_case_search import STATE as CASE
from tests.petz.check_browser_native_red_toy_car import STATE as CAR
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_application_context import native,application_worker

assert CAR.count('goal:dv.getInt32(0x3c70,true),')==1
CAR=CAR.replace('goal:dv.getInt32(0x3c70,true),','goal:dv.getInt32(0x3c70,true),arrowHold:dv.getInt32(0x3c90,true),left:raw[0x3c94],')
INPUT="R=>({keys:R.owners.input.touchArrowSnapshot(),tick:R.snapshot().tick,phase:R.snapshot().phase,stack:R.owners.heap.stackDiagnostics(),loop:R.snapshot().loop,foreground:R.owners.windows.hostServices.getForegroundWindow()===R.owners.world.getShlGlobals().field540})"
# The engine's word for whether a Red Toy Car stands in the room; the page offers the Arrow keys button by it.
OFFERED='R=>R.snapshot().redToyCar'
def transformed():
 source=(ROOT/'web/petz/browser-application-input-platform.js').read_bytes();old=b'return{setTouchArrow,recordApplicationPointer';assert source.count(old)==1
 return source.replace(old,b'return{touchArrowSnapshot:()=>[...touchKeys],setTouchArrow,recordApplicationPointer')
def car_slot(case):
 matches=[i for i,path in enumerate(case['paths'])if path.replace('\\','/').rsplit('/',1)[-1]=='Red Toy Car.toy'];assert len(matches)==1,case
 return case['shown'].index(matches[0])
def pins():
 files=[p for p in (ROOT/'web').rglob('*')if p.suffix in ('.js','.json','.wasm')]+list((ROOT/'tests').rglob('*.py'))+list((ROOT/'server').rglob('*.py'))+[Path(__file__)]
 return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(set(files))}
def run(a):
 before=pins();served=transformed();e={'runtime':a.runtime,'status':'running','scope':__doc__,'servedInputSha256':hashlib.sha256(served).hexdigest()};page=None;closed=False
 def record(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8')
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes());(a.out/'served-input.js').write_bytes(served)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path.split('?')[0]=='/petz/browser-application-input-platform.js':self.send_data(200,served,'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
   try:
    record('startup');page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',a.runtime);assert ('worker'if application_worker(page)else'main')==a.runtime
    cdp=context.new_cdp_session(page)
    active_touch=False
    def touch(kind,points):
     nonlocal active_touch
     cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y}for i,x,y in points]});active_touch=kind not in ('touchEnd','touchCancel')
    def point(locator):locator.wait_for(state='visible');locator.scroll_into_view_if_needed();r=locator.bounding_box();assert r;return r['x']+r['width']/2,r['y']+r['height']/2
    def tap(locator):x,y=point(locator);touch('touchStart',[(1,x,y)]);page.wait_for_timeout(60);touch('touchEnd',[])
    def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=30)
    def await_read(read,condition,seconds=12):
     deadline=time.monotonic()+seconds;last=None
     while time.monotonic()<deadline:
      snap=page.evaluate('entryModule.applicationSession.snapshot()');assert not snap['error'] and not errors,{'snapshot':snap,'errors':errors};last=read()
      if condition(last):return last
      page.wait_for_timeout(60)
     raise AssertionError({'timeout':last})
    def keys():return native(page,INPUT)
    def car():
     rows=native(page,CAR)['toys'];assert len(rows)==1,rows;return rows[0]
    # Public unlock, current Toys tab, public Go To; no direct factory or toy-list writes.
    menu(page,r'^Cheat Options');panel=page.locator('[data-browser-options=cheat]');panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock Supported Toys',exact=True).click();poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");assert not panel.locator('[role=alert]').inner_text();panel.get_by_role('button',name='Close window',exact=True).click()
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(20);assert native(page,'R=>R.owners.world.global66aa04')==0
    page.locator('[data-case-search-button=true]').click();field=page.locator('[data-case-search-field=true] input');field.fill('Red Toy Car');wait(3);case=native(page,CASE);e['caseSelection']=case;record('filtered-case');slot=car_slot(case);offered={'inCase':native(page,OFFERED)};x,y=case['cells'][slot];t=case['transform'];x=t['left']+x*t['sx'];y=t['top']+y*t['sy'];touch('touchStart',[(2,x,y)]);wait(3);assert car()['held'],car();page.wait_for_timeout(700);offered['held']=[native(page,OFFERED),page.get_by_role('button',name='Arrow keys',exact=True).is_visible()]
    tx=t['left']+500*t['sx'];ty=t['top']+560*t['sy']
    for step in range(1,11):touch('touchMove',[(2,x+(tx-x)*step/10,y+(ty-y)*step/10)]);page.wait_for_timeout(40)
    touch('touchEnd',[]);wait(10);assert not car()['held'];assert car()['module']=='Toyz/Red Toy Car.toy';e['acquired']=car();offered['dropped']=native(page,OFFERED);e['arrowKeysOffered']=offered;assert offered['inCase'] is False and offered['dropped'] is True and offered['held'][0]==offered['held'][1],offered;record('car-publicly-dropped')
    # Escape leaves the search field and returns native game focus; pad does not steal it.
    field.focus();page.keyboard.press('Escape');await_read(keys,lambda s:s['foreground']);toggle=page.get_by_role('button',name='Arrow keys',exact=True);tap(toggle)
    pad=page.get_by_role('group',name='Hold an arrow to drive the Red Toy Car',exact=True)
    point(pad.get_by_role('button',name='Up',exact=True))
    e['padBounds']={name:pad.get_by_role('button',name=name,exact=True).bounding_box()for name in ['Up','Down','Left','Right']};assert all(r['width']>=44 and r['height']>=44 and r['x']>=0 and r['y']>=0 and r['x']+r['width']<=390 and r['y']+r['height']<=844 for r in e['padBounds'].values());k=e['padBounds'];assert k['Up']['y']<k['Left']['y']==k['Right']['y']<k['Down']['y'] and k['Left']['x']<k['Up']['x']==k['Down']['x']<k['Right']['x'],k;page.screenshot(path=str(a.out/'portrait-pad.png'),full_page=True)
    up=pad.get_by_role('button',name='Up',exact=True);x,y=point(up);touch('touchStart',[(3,x,y)]);await_read(keys,lambda s:s['keys']==[38] and s['foreground']);initial=car();samples=[]
    def moving():r=car();samples.append(r);return r
    driven=await_read(moving,lambda r:r['goal']==1 and r['arrowHold']>0 and r['speed']>0 and r['rect']!=initial['rect'],seconds=20);e['up']={'initial':initial,'driven':driven,'samples':samples};touch('touchEnd',[]);await_read(keys,lambda s:not s['keys']);record('native-forward-drive')
    right=pad.get_by_role('button',name='Right',exact=True);x,y=point(right);touch('touchStart',[(7,x,y)]);await_read(keys,lambda s:s['keys']==[39]);turn_start=car();turn_samples=[]
    def turning():r=car();turn_samples.append(r);return r
    turned=await_read(turning,lambda r:r['arrowHold']>0 and r['left']==0 and r['heading']!=turn_start['heading'] and any(q['goal']==4 for q in turn_samples),seconds=20);e['rightTurn']={'initial':turn_start,'after':turned,'samples':turn_samples};touch('touchEnd',[]);await_read(keys,lambda s:not s['keys']);record('native-right-turn')
    # Native physical key state remains held after a separate touch release.
    page.keyboard.down('ArrowRight');x,y=point(up);touch('touchStart',[(4,x,y)]);await_read(keys,lambda s:s['keys']==[38]);touch('touchCancel',[]);await_read(keys,lambda s:not s['keys']);e['physicalRightAfterCancel']=native(page,'R=>R.owners.input.buttonDown(39)');assert e['physicalRightAfterCancel'];page.keyboard.up('ArrowRight')
    page.set_viewport_size({'width':844,'height':390});tap(toggle);tap(toggle);point(up);e['landscapePadBounds']={name:pad.get_by_role('button',name=name,exact=True).bounding_box()for name in ['Up','Down','Left','Right']};assert all(r['width']>=44 and r['height']>=44 and r['x']>=0 and r['y']>=0 and r['x']+r['width']<=844 and r['y']+r['height']<=390 for r in e['landscapePadBounds'].values());page.screenshot(path=str(a.out/'landscape-pad.png'),full_page=True)
    # Real pause boundary and original General modal reject actual pad presses without stealing focus.
    native(page,'R=>R.debugOptions.pause()');x,y=point(up);touch('touchStart',[(5,x,y)]);page.wait_for_timeout(200);e['paused']=keys();assert not e['paused']['keys'];touch('touchEnd',[]);native(page,'R=>R.debugOptions.resume()');wait(3)
    open_general(page);before_modal=keys();x,y=point(up);touch('touchStart',[(6,x,y)]);page.wait_for_timeout(200);e['modal']={'before':before_modal,'after':keys()};assert not e['modal']['after']['keys'];assert e['modal']['after']['foreground']==before_modal['foreground'];touch('touchEnd',[]);page.locator(DIALOG+' [data-native-control-id="2"]').click();page.locator(DIALOG).wait_for(state='detached');wait(4)
    assert not keys()['keys'];assert not errors;record('pause-modal-cancel');close_observed(page,poll,lambda s:e.update(close=s));closed=True;e['status']='passed';record('passed')
   except BaseException as error:
    e.update(status='failed',error=repr(error),traceback=traceback.format_exc());record('failed')
    if page:
     try:page.screenshot(path=str(a.out/'failure.png'),full_page=True);e['failureSession']=page.evaluate('entryModule.applicationSession.snapshot()');e['failureKeys']=keys();e['failureCars']=native(page,CAR)
     except Exception as capture:e['captureError']=repr(capture)
    raise
   finally:
    cleanup=[]
    if page:
     for action in [lambda:touch('touchCancel',[])if active_touch else None,lambda:page.keyboard.up('ArrowRight'),lambda:page.keyboard.press('Escape')]:
      try:action()
      except Exception as error:cleanup.append(repr(error))
     if not closed:
      try:close_observed(page,poll,lambda s:e.update(failureClose=s))
      except BaseException as error:cleanup.append(repr(error))
    for action in [context.close,browser.close]:
     try:action()
     except BaseException as error:cleanup.append(repr(error))
    if cleanup:e.update(status='failed',cleanupErrors=cleanup)
    record(e['stage'])
 finally:
  server.shutdown();server.server_close();thread.join(2);after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after
 assert e['status']=='passed',e

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:run(a);return
 assert not a.out.exists(),'Fresh output required';a.out.mkdir(parents=True);begun=time.monotonic();timed=False
 with(a.out/'run.log').open('w',encoding='utf8')as log:
  child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':child.pid,'runtime':a.runtime}),flush=True)
  try:code=child.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
