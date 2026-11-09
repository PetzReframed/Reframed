"""Real Jack O'Lantern Case acquisition, animation, abrupt refresh and native Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. Empty roster avoids
pet interference; this checks player toy use, not autonomous pet behavior.

Build once with ``python -m tests.prepare_native_jack_o_lantern_candidate``.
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
from tests.prepare_native_jack_o_lantern_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

from tests.check_browser_native_flower_seeds import NAV
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&nativeFamilyRoomToyKind(a.execution.field0)==='jackolantern').map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],head:s.field3c70.field0.rva,lastSoundTick:s.field3c68,scary:s.flag3c6c,grabable:s.flag3667};})};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input; original standalone toy with unforced native clock/RNG'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy():
   rows=[r for r in state()['toys']if r['inArea']];assert len(rows)==1,state();return rows[0]
  def pickup():
   l,t,r,b=toy()['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy()})
  def resting():
   for _ in range(150):
    row=toy()
    if row['group']=='RestingA' and row['grabable']:return row
    wait(2)
   raise AssertionError({'restingTimeout':toy()})
  def observe_act():
   began=tick();frames=set();groups=set()
   for _ in range(30):
    wait(1);row=toy();frames.add(row['frame']);groups.add(row['group'])
    assert row['grabable']==1,row
    if errors:raise RuntimeError(errors)
   assert len(frames)>1 and groups=={'RestingA'}, {'frames':sorted(frames),'groups':sorted(groups)}
   return {'startTick':began,'endTick':tick(),'frames':sorted(frames),'groups':sorted(groups),'scope':'ordinary original resting animation; pet reactions are not covered by this empty-roster run'}
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  row=native(page,CASE_ROW,"Jack O'Lantern.toy")
  for _ in range(3):
   if row:break
   nav=native(page,NAV,"Jack O'Lantern.toy");assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
   for _ in range(5):
    nav=native(page,NAV,"Jack O'Lantern.toy");target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
    move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
    if native(page,CASE_ROW,"Jack O'Lantern.toy"):break
   page.mouse.up();wait(5);row=native(page,CASE_ROW,"Jack O'Lantern.toy")
  assert row,{'case':native(page,NAV,"Jack O'Lantern.toy")}
  move(row['x'],row['y']);page.mouse.down();wait(3)
  assert toy()['held'];move(650,420);wait(15)
  held=toy();assert held['group']=='GrabbedA' and held['grabable']==1,held
  drop(650,420);wait(25);resting();result['naturalAct']=observe_act();before=resting();assert before['head']==0x449c
  print(json.dumps({'stage':'jack-o-lantern-player-use','runtime':runtime,'toy':before,'naturalAct':result['naturalAct']}),flush=True)
  page.screenshot(path=str(ROOT/f'local/jack-o-lantern-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored=toy();assert restored['id']==before['id']and restored['module']==before['module'];assert not restored['held'];result['restored']=restored;resting()
  pickup();move(750,430);wait(15);assert toy()['group']=='GrabbedA' and toy()['grabable']==1;drop(750,430);resting()
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'jack-o-lantern-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'jack-o-lantern-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/jack-o-lantern-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'jack-o-lantern-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
