"""Real simple-clock Case acquisition, wall mounting, hand drawing, refresh and Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. Empty roster avoids
pet interference; this checks player toy use, not autonomous pet behavior.

Build once with ``python -m tests.prepare_native_simple_clock_candidate``.
Run this module with ``--runtime main`` or ``--runtime worker``. Both modes
use a new temporary browser profile and a separate ephemeral HTTP server.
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
from tests.prepare_native_simple_clock_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

from tests.check_browser_native_flower_seeds import NAV,CASE_STATE
STATE=r"""async (R,C,G)=>{const{isNativeSimpleClockTable}=await import('/native-simple-clock.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820,region=h.bytes(area.field668,3*52,52),rv=new DataView(region.buffer,region.byteOffset,52),rows=h.readPointer(area.field668,3*52),count=rv.getInt32(4,true),rects=[];for(let i=0;i<count;i++){const bytes=h.bytes(rows,i*16,16),d=new DataView(bytes.buffer,bytes.byteOffset,16);rects.push([0,4,8,12].map(o=>d.getInt32(o,true)));}return{tick:sh.field368,roster:w.global66aa04,wall:{rects,modifier:tok(h.readPointer(area.field668,3*52+44))},hands:G.clockHands??[],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeSimpleClockTable(a.execution.field0)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],face:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),physical:s.flag3669,depth:s.field3b6c,lastMinute:s.field3c78,frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],head:s.field3c80.field0.rva};})};}"""
OBSERVE=r"""async (R,C,G)=>{const{createNativeBallzWhiskers}=await import('/native-ballz-whiskers.js'),w=R.owners.world,original=w.drawNativeClockHand;G.clockHands=[];w.drawNativeClockHand=(...args)=>{const result=original?original.apply(w,args):createNativeBallzWhiskers(w).raster(...args);G.clockHands.push({from:[args[1].field0,args[1].field4],to:[args[2].field0,args[2].field4],color:args[3]});if(G.clockHands.length>256)G.clockHands.shift();return result;};return true;}"""
NAMES=['Art Deco Clock','School Clock']

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input, passive delegated raster observation'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  print(json.dumps({'stage':'clock-started','runtime':runtime,'tick':tick()}),flush=True)
  state=lambda:native(page,STATE)
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=180)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def toy(name):
   rows=[r for r in state()['toys']if r['inArea']and r['module']==f'Toyz/{name}.toy'];assert len(rows)==1,state();return rows[0]
  def pickup(name):
   l,t,r,b=toy(name)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(name)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(name)})
  def acquire(name):
   filename=name+'.toy';row=native(page,CASE_ROW,filename)
   for _ in range(3):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(name)['held']
  def mount(name,which):
   walls=state()['wall'];assert not walls['modifier'],walls
   points=[]
   for l,t,r,b in sorted(walls['rects'],key=lambda v:(v[2]-v[0])*(v[3]-v[1]),reverse=True):
    if r-l<50 or b-t<50:continue
    for fy in [.35,.55,.75]:
     for fx in ([.3,.7,.5]if which==0 else[.7,.3,.5]):points.append((l+(r-l)*fx,t+(b-t)*fy))
   for x,y in points:
    if not(30<x<990 and 30<y<650):continue
    if not toy(name)['held']:pickup(name)
    move(x,y);wait(12);page.mouse.up();wait(20)
    row=toy(name)
    if row['physical']==0 and row['depth']==-50000:
     assert not row['held'];assert row['group']in['MountedA','HangingA'];return row
   raise AssertionError({'mount':toy(name),'walls':walls})
  def hand_check(name):
   wait(5);s=state();row=toy(name);l,t,r,b=row['face'];center=[int((l+r)/2),int((t+b)/2)];lines=[v for v in s['hands']if v['from']==center and v['color']==244];assert len(lines)>=2,{'toy':row,'hands':s['hands'][-20:]};assert any(v['to']!=center for v in lines),lines;return lines[-2:]
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0;native(page,OBSERVE)
  before={}
  for i,name in enumerate(NAMES):
   acquire(name);before[name]=mount(name,i);before[name]['hands']=hand_check(name);assert before[name]['head']==0x243c
   print(json.dumps({'stage':'clock-mounted','runtime':runtime,'name':name,'toy':before[name]}),flush=True)
  # Natural CRT seconds only: allow one wall-clock minute without replacing time/RNG.
  deadline=time.monotonic()+65
  while time.monotonic()<deadline and any(toy(n)['lastMinute']==-1 for n in NAMES):wait(5)
  result['minuteCallbacks']={n:toy(n)['lastMinute']for n in NAMES};result['mounted']=before
  print(json.dumps({'stage':'clock-before-refresh','runtime':runtime,'tick':tick(),'minutes':result['minuteCallbacks']}),flush=True)
  page.screenshot(path=str(ROOT/f'local/simple-clocks-{runtime}-mounted.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  native(page,OBSERVE);result['restored']={}
  print(json.dumps({'stage':'clock-after-refresh','runtime':runtime,'tick':tick(),'toys':state()['toys']}),flush=True)
  for i,name in enumerate(NAMES):
   row=toy(name);assert row['id']==before[name]['id']and row['module']==before[name]['module'];assert not row['held'];assert row['physical']==0 and row['depth']==-50000,row;row['hands']=hand_check(name);result['restored'][name]=row
   pickup(name);mount(name,i);hand_check(name)
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'simple-clocks-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'clock-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/simple-clocks-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'simple-clock-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
