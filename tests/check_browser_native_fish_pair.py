"""Real Fish Food/Goldfish Bowl acquisition, carry, feeding, refresh and native Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. The actual bowl creates its fish. Empty roster avoids
pet interference; this checks player toy use, not autonomous pet behavior.

Build once with ``python -m tests.prepare_native_fish_pair_candidate``.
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
from tests.prepare_native_fish_pair_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

from tests.check_browser_native_flower_seeds import NAV,CASE_STATE
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['fishfood','goldfishbowl','goldfish'].includes(nativeFamilyRoomToyKind(a.execution.field0))).map(a=>{const s=a.execution,k=nativeFamilyRoomToyKind(s.field0);return{id:s.field3694&65535,token:tok(a),kind:k,module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),parent:tok(s.field3b64),host:tok(s.field3430),held:tok(s.field3c38)===tok(w.global66a338),frame:s.field3c24?.field112,group:s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null,feeding:k==='fishfood'?s.flag3c68:null,foodNearby:k==='goldfish'?s.flag3d9c:null,child:k==='goldfishbowl'?tok(s.field3c7c):null,direction:k==='goldfish'?s.flag3c68:null};})};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player Case acquisition, Bowl carry, Food feeding, ordinary fish motion; unchanged native RNG'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(filename='Fish Food.toy'):
   rows=[r for r in state()['toys']if r['inArea']and r['module']=='Toyz/'+filename];assert len(rows)==1,state();return rows[0]
  def pickup(filename='Fish Food.toy'):
   l,t,r,b=toy(filename)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(filename)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(filename)})
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     # Native held-scroll accepts only the moving knob's 60-pixel margin.
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(filename)['held'];drop(x,y);wait(25)
  def fish():
   bowl=toy('Goldfish Bowl.toy');rows=[r for r in state()['toys']if r['kind']=='goldfish'and r['token']==bowl['child']];assert len(rows)==1,state();assert rows[0]['parent']==bowl['host'];return rows[0]
  def feed():
   pickup();seen=set();foods=set();positions=set();frames=set();bowl=toy('Goldfish Bowl.toy');l,t,r,b=bowl['rect']
   for x,y in [((l+r)/2,t-20),((l+r)/2,t-5),((l+r)/2,t+5),(l+15,t-5),(r-15,t-5)]:
    move(x,y)
    for _ in range(100):
     wait(2);m=toy();f=fish();seen.add(f['group']);foods.add(m['group']);positions.add(tuple(f['rect']));frames.add(f['frame'])
     if f['foodNearby'] and any(g and g.startswith('Eat')for g in seen) and len(frames)>5:
      assert m['feeding']==1,m;result.setdefault('feeding',[]).append({'fishGroups':sorted(seen),'foodGroups':sorted(foods),'positions':len(positions),'frames':len(frames),'food':m,'fish':f});drop(650,430);wait(25);assert fish()['foodNearby']==0,state();return
    if fish()['foodNearby']:break
   raise AssertionError({'feeding':state(),'fishGroups':sorted(seen),'foodGroups':sorted(foods)})
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  acquire('Goldfish Bowl.toy',420,430)
  acquire('Fish Food.toy',650,430)
  firstFish=fish();firstBowl=toy('Goldfish Bowl.toy');pickup('Goldfish Bowl.toy');move(480,400);wait(15);carried=fish();assert carried['id']==firstFish['id']and carried['rect']!=firstFish['rect'];drop(440,440);wait(25)
  result['carry']={'before':firstFish,'carried':carried,'bowl':firstBowl}
  feed();before={name:toy(name)for name in ['Fish Food.toy','Goldfish Bowl.toy']};beforeFish=fish()
  print(json.dumps({'stage':'fish-player-feeding','runtime':runtime,'result':result,'before':before,'fish':beforeFish}),flush=True)
  page.screenshot(path=str(ROOT/f'local/fish-pair-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored={name:toy(name)for name in before}
  for name,row in restored.items():assert row['id']==before[name]['id']and row['module']==before[name]['module']and not row['held'],row
  restoredFish=fish();assert restoredFish['id']==beforeFish['id']and restoredFish['kind']=='goldfish',{'before':beforeFish,'after':restoredFish}
  assert len([r for r in state()['toys']if r['kind']=='goldfish'])==1,state()
  result['restored']=restored;result['restoredFish']=restoredFish;feed()
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'fish-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'fish-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/fish-pair-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'fish-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
