"""Real Case acquisition, driving, player pickup, refresh and cleanup for the Red Toy Car.
Build tests.prepare_native_red_toy_car_candidate before both runtime checks.
Empty-roster input acceptance; autonomous pet bumps require separate evidence.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native,application_worker
from tests.check_browser_native_options import start,menu
from tests.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.prepare_native_red_toy_car_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]
FILE='Red Toy Car.toy'

STATE=r"""async R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},screen:[sh.field2ac.left,sh.field2b0,sh.field2b4,sh.field2b8],toys:m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution.field0.module?.container==='Toyz/Red Toy Car.toy').map(a=>{const s=a.execution,raw=h.bytes(a),dv=new DataView(raw.buffer,raw.byteOffset,raw.length);return{token:tok(a),id:s.field3694&65535,module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),physical:s.flag3669,speed:dv.getFloat64(0x3c88,true),heading:dv.getInt32(0x3c68,true),goal:dv.getInt32(0x3c70,true),horn:dv.getInt32(0x3c74,true),honker:raw[0x3cac],goals:dv.getInt32(0x3c7c,true),film:tok(s.field3c24),frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}"""

FIRST=r"""R=>{const{world:w,heap:h,manager:m}=R.owners;if(!m||!w.global66a820)return null;const a=m.actors.slice(0,m.actorCount).find(a=>a&&a.execution.field0.module?.container==='Toyz/Red Toy Car.toy');if(!a)return null;const s=a.execution,raw=h.bytes(a),dv=new DataView(raw.buffer,raw.byteOffset,raw.length);return{tick:w.getShlGlobals().field368,id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],speed:dv.getFloat64(0x3c88,true),goal:dv.getInt32(0x3c70,true),inArea:h.token(s.field3b64)===h.token(w.global66a820)};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, driving, player pickup, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def car():
   rows=[r for r in state()['toys']if r['inArea']];assert len(rows)==1,state();return rows[0]
  def pickup(attempts=300):
   # The car drives itself, up to 200 pixels past the screen edges: chase its live rectangle.
   for attempt in range(attempts):
    observed=state();r=[x for x in observed['toys']if x['inArea']][0];l,top,right,bottom=r['rect'];x=(l+right)/2;y=(top+bottom)/2
    if not(25<x<1000 and 25<y<730):wait(2);continue
    t=observed['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy']);page.mouse.down();wait(1)
    if car()['held']:return attempt
    page.mouse.up();wait(1)
   raise AssertionError({'pickup':car()})
  def acquire(x,y):
   row=native(page,CASE_ROW,FILE)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,FILE);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,FILE);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     # Native held-scroll accepts only the moving knob's 60-pixel margin.
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,FILE):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,FILE)
   assert row,{'case':native(page,NAV,FILE)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert car()['held'],state();drop(x,y)
  def drive(limit=60):
   # After a release the original plays Dropped, Resting, its horn plan, then random goals.
   samples=[car()]
   for _ in range(limit):
    wait(3);samples.append(car())
    if len({tuple(r['rect'])for r in samples})>3 and len({(r['group'],r['frame'])for r in samples})>3 and any(r['group'].startswith('Driving')for r in samples):break
   assert len({tuple(r['rect'])for r in samples})>3,samples
   assert len({(r['group'],r['frame'])for r in samples})>3,samples
   assert any(r['group'].startswith('Driving')for r in samples),samples
   return{'samples':len(samples),'positions':len({tuple(r['rect'])for r in samples}),'frames':len({(r['group'],r['frame'])for r in samples}),'groups':sorted({r['group']for r in samples}),'goals':sorted({r['goal']for r in samples}),'maxSpeed':max(abs(r['speed'])for r in samples),'last':samples[-1]}
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  acquire(450,600);result['acquired']=car()
  result['drive']=drive();print(json.dumps({'stage':'red_toy_car-drive','runtime':runtime,'drive':result['drive']}),flush=True)
  result['caughtAfter']=pickup();held=car();assert held['speed']==0 and held['group'].startswith('Grabbed'),held;drop(500,620);wait(3)
  result['dropped']=car();assert not result['dropped']['held'],result['dropped']
  # Refresh while the car is parked (rest, horn or a stop): a pressed button suspends refresh
  # checkpoints, so the last complete checkpoint holds the parked rectangle.
  # Observation of the restored world can lag startup; repeat the genuine refresh until the
  # restored car is seen before its first goal (at most three refreshes).
  refreshes=[]
  for cycle in range(3):
   parked=None
   for attempt in range(600):
    # A fresh real drop near the centre parks it on screen through Dropped, Resting and the horn.
    if attempt%100==99:pickup();drop(500,450)
    a=car();wait(1);b=car()
    l,top,r,bottom=b['rect'];sl,st,sr,sb=state()['screen']
    # Fully on screen: off-screen restoration runs Alpo physics back toward the playpen.
    if a['rect']!=b['rect']or b['speed']!=0 or b['held']or not(sl<=l and st<=top and r<=sr and bottom<=sb):continue
    t=state()['transform'];x=900 if b['rect'][0]<600 else 200;page.mouse.move(t['left']+x*t['sx'],t['top']+300*t['sy'],steps=1);page.mouse.down()
    if car()['rect']==b['rect']:parked=b;break
    page.mouse.up()
   assert parked,car()
   wait(2);result['parkedWhileFrozen']=car()
   print(json.dumps({'stage':'red_toy_car-before-refresh','runtime':runtime,'before':parked}),flush=True)
   page.screenshot(path=str(ROOT/f'local/red-toy-car-{runtime}-use.png'))
   page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
   # Observe the restored car at once: it is a fresh constructor state whose next goal may start driving.
   first=None;until=time.monotonic()+600
   while first is None and time.monotonic()<until:
    try:first=native(page,FIRST)
    except Exception:page.wait_for_timeout(20)
   poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600)
   if native(page,AREA)!='Family Room':
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
    first=native(page,FIRST)
   # Let restored startup settle (the scene can still be published) before releasing the button.
   wait(25);page.mouse.up();wait(5)
   if native(page,AREA)!='Family Room':
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
   for _ in range(40):
    if any(r['inArea']for r in state()['toys']):break
    wait(2)
   refreshes.append(first)
   if first and first['speed']==0 and first['goal']==-1:break
  restored=car();result['firstRestoredObservation']=first;result['refreshes']=refreshes
  print(json.dumps({'stage':'red_toy_car-first-restored','runtime':runtime,'first':first,'before':parked}),flush=True)
  # Saved-object restoration places the toy at the saved rectangle's centre (native-host-saved-objects,
  # Host load); the restored film's first frame then sets the rectangle around it, so a different
  # frame size or hotspot than the parked Beeping/Resting frame may shift edges by a pixel.
  middle=lambda r:[int((r[0]+r[2])/2),int((r[1]+r[3])/2)]
  assert first and first['id']==parked['id']and first['speed']==0,{'before':parked,'first':first}
  assert all(abs(a-b)<=1 for a,b in zip(middle(first['rect']),middle(parked['rect']))),{'before':parked,'first':first}
  result['restoredRectExact']=first['rect']==parked['rect']
  assert restored['id']==parked['id']and restored['module']==parked['module']and not restored['held'],{'before':parked,'restored':restored}
  # The horn option is written only by the destructor, so an abrupt refresh rerolls it as the original would.
  assert restored['adjectives']==parked['adjectives'],{'before':parked,'restored':restored}
  result['restored']=restored
  print(json.dumps({'stage':'red_toy_car-restored','runtime':runtime,'restored':restored,'before':parked}),flush=True)
  pickup();drop(420,600);result['restoredDrive']=drive()
  result['before']=parked
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  for owner in ['watchers','windows','display','graphics']:assert all(v==0 for v in closed[owner].values()),closed
  assert closed['mixers']==0 and not any(closed['messages'].values()),closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'red_toy_car-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'red_toy_car-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/red-toy-car-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 overlays=module_overlays();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=DEFAULT_DESTINATION)
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json')as r:assert json.load(r)==json.loads((DEFAULT_DESTINATION/'manifest.json').read_text())
  for path,data in overlays.items():
   with urlopen(origin+path)as r:assert r.read()==data,path
  print(json.dumps({'stage':'red_toy_car-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
