"""Real Easter Basket acquisition, Egg extraction/breaking, refresh and native Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. Empty roster avoids
pet interference; this checks player toy use, not autonomous pet behavior.

Build once with ``python -m tests.prepare_native_legacy_easter_candidate``.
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
from tests.prepare_native_legacy_easter_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

from tests.check_browser_native_flower_seeds import NAV,CASE_STATE
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['easterbasket','easteregg'].includes(nativeFamilyRoomToyKind(a.execution.field0))).map(a=>{const s=a.execution,k=nativeFamilyRoomToyKind(s.field0);return{kind:k,id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],parent:tok(s.field3b64),host:tok(s.field3430),children:s.field3430.field114,inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),saveable:s.flag366a,frame:s.field3c24?.field112,variant:k==='easteregg'?s.field3c68:null,armed:k==='easteregg'?s.flag3c6c:null,breaking:k==='easteregg'?s.flag3c6d:null};})};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input; explicit P4-to-P5 semantic compatibility'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(5)
  def basket():
   rows=[r for r in state()['toys']if r['kind']=='easterbasket'and r['inArea']];assert len(rows)==1,state();return rows[0]
  def find(identity):return next((r for r in state()['toys']if r['id']==identity),None)
  def take():
   owner=basket();children=[r for r in state()['toys']if r['parent']==owner['host']];assert len(children)==1,state();egg=children[0]
   move(*centre(egg['rect']));page.mouse.down();wait(2);held=find(egg['id']);assert held and held['held'],state()
   children=[r for r in state()['toys']if r['parent']==owner['host']];assert len(children)==1 and children[0]['id']!=egg['id'],state();return egg['id']
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  row=native(page,CASE_ROW,'Easter Basket.toy')
  for _ in range(3):
   if row:break
   nav=native(page,NAV,'Easter Basket.toy');assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
   for _ in range(5):
    nav=native(page,NAV,'Easter Basket.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
    move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
    if native(page,CASE_ROW,'Easter Basket.toy'):break
   page.mouse.up();wait(5);row=native(page,CASE_ROW,'Easter Basket.toy')
  assert row,{'case':native(page,NAV,'Easter Basket.toy')}
  move(row['x'],row['y']);page.mouse.down();wait(3);assert basket()['held'];drop(550,450);wait(20)
  low=take();drop(750,450);wait(15);assert find(low)['inArea']and not find(low)['held'];result['lowEgg']=find(low);assert result['lowEgg']['saveable']==0,'original Egg constructor disables saving'
  high=take();move(850,100);page.mouse.up()
  breaking=False;armed=False;frames=set();until=time.monotonic()+90
  while (egg:=find(high))is not None:
   armed|=bool(egg['armed']);breaking|=bool(egg['breaking'])
   if egg['breaking']:frames.add(egg['frame'])
   assert time.monotonic()<until,{'unbroken':egg};wait(1)
  assert breaking and len(frames)>1,{'armed':armed,'breaking':breaking,'frames':sorted(frames)}
  before=basket();result['break']={'armed':armed,'frames':sorted(frames),'retiredId':high}
  print(json.dumps({'stage':'easter-player-use','runtime':runtime,'basket':before,'lowEgg':find(low),'break':result['break']}),flush=True)
  page.screenshot(path=str(ROOT/f'local/legacy-easter-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored=basket();assert restored['id']==before['id']and restored['module']==before['module'];assert restored['saveable']==1;assert find(low)is None,'original non-saveable loose Egg is excluded on reload';result['restored']={'basket':restored,'looseEggExcludedByOriginalSaveFlag':low}
  again=take();drop(850,450);assert find(again)['inArea'];wait(20)
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'easter-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'easter-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/legacy-easter-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'easter-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
