"""Owner-reported Family Room game stops, replayed with real input on the production page.

reported-bugs.md (2026-10-31, worker runtime, Family Room):
- RF-10B37C28: the held Vacuum over a Sunflower seed reached the seed's +6c;
- RF-860D01E3: picking up the Cuckoo Clock reached its +40;
- RF-A9DAE0C5: dropping a Cat Night Light on the wall outlet ran its scene query.

Empty roster, isolated browser storage, the page's Cheat Options "Unlock
supported toys" button for the Case rows. No actor, flag, timer or RNG result is
set. Real input only: Case presses, drags and releases. Passive reads assert
that the seed is sucked up, the clock follows the cursor and the light is
dropped, with no page, worker or runtime error. Default worker; --runtime main
runs the same input on the main thread.
"""
import argparse,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
ROOT=Path(__file__).parents[2]

STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,all=m.actors.slice(0,m.actorCount).filter(Boolean),kind=a=>nativeFamilyRoomToyKind(a.execution.field0),
 group=s=>s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null,
 row=a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module?.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),adjective:s.field3acc,group:group(s),physical:h.bytes(a,0x3669,1)[0]};};
 return{tick:sh.field368,roster:w.global66aa04,cursor:[sh.field2f8,sh.field2fc],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  vacuums:all.filter(a=>kind(a)==='vacuum').map(a=>{const s=a.execution;return{...row(a),suction:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74],sucked:s.flag3c79};}),
  seeds:all.filter(a=>kind(a)==='seed').map(row),boxes:all.filter(a=>kind(a)==='tbox').map(row),clocks:all.filter(a=>kind(a)==='clock').map(row)};}"""
SEEDS='Toyz/Sunflower Seeds.toy'
OUTLET=[32,234,77,292] #Family Room Area region 13

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input on the production page'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def pickup(which):
   l,t,r,b=which()['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if which()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':which(),'state':state()})
  def case_row(filename):
   row=native(page,CASE_ROW,filename)
   for _ in range(6):
    if row:return row
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(6):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   if row:return row
   raise AssertionError({'case':native(page,NAV,filename)})
  def from_case(filename):
   row=case_row(filename);move(row['x'],row['y']);page.mouse.down();wait(3)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
  poll(busy);unlock_supported_toys(panel);poll(busy)
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  assert state()['roster']==0

  # RF-860D01E3: the Family Room's own Cuckoo Clock, carried by the cursor and put back on the wall.
  clocks=[c for c in state()['clocks']if c['module']=='Toyz/Cuckoo Clock.toy'and c['inArea']];assert len(clocks)==1,state()['clocks'];token=clocks[0]['token']
  clock=lambda:next(c for c in state()['clocks']if c['token']==token)
  before=clock();pickup(clock);path=[]
  for x,y in[(260,140),(300,150),(340,160)]:
   move(x,y);c=clock();assert c['held'],c;path.append(c['rect'])
  assert len({tuple(r)for r in path})==3,path
  drop(340,160);after=clock();assert not after['held'],after
  result['clock']={'before':before['rect'],'carried':path,'after':after['rect'],'group':after['group']};progress('clock-moved',**result['clock'])

  # RF-A9DAE0C5: a Cat Night Light from the Case, released slowly over the wall outlet.
  from_case('Cat Night Light.toy');lights=lambda:[c for c in state()['clocks']if c['module']=='Toyz/Cat Night Light.toy']
  assert any(c['held']for c in lights()),lights();ox,oy=centre(OUTLET);move(ox,oy,16);wait(20);page.mouse.up();wait(20)
  light=[c for c in lights()if c['inArea']];assert len(light)==1 and not light[0]['held'],lights()
  result['nightLight']=light[0];progress('night-light-dropped',light=light[0])

  # RF-10B37C28: a Sunflower seed on the floor and the held Vacuum's nozzle over it.
  from_case('Sunflower Seeds.toy');drop(620,520)
  assert [x for x in state()['boxes']if x['module']==SEEDS and x['inArea']],state()['boxes']
  inside=[x for x in state()['seeds']if x['module']==SEEDS and not x['inArea']];assert inside,state()['seeds'];seed_token=inside[-1]['token']
  def seed():
   found=[x for x in state()['seeds']if x['token']==seed_token];return found[0]if found else None
  pickup(seed);drop(260,560);floor=seed();assert floor and floor['inArea']and not floor['held']and floor['adjective']==31,floor
  progress('seed-on-floor',seed=floor)
  from_case('Vacuum.toy');vac=lambda:[v for v in state()['vacuums']if v['inArea']][0];assert vac()['held'],vac();move(820,420);wait(15)
  gone=None;aimed=[]
  for _ in range(8):
   s=state();sd=seed()
   if sd is None:gone={'tick':s['tick'],'vacuum':vac()};break
   v=vac();sx,sy=centre(v['suction']);tx,ty=centre(sd['rect']);hx,hy=s['cursor'];aimed.append({'suction':v['suction'],'seed':sd['rect']})
   tr=s['transform'];page.mouse.move(tr['left']+(hx+tx-sx)*tr['sx'],tr['top']+(hy+ty-sy)*tr['sy'],steps=4);wait(30)
  if gone is None and seed() is None:gone={'tick':tick(),'vacuum':vac()}
  assert gone,{'aimed':aimed,'vacuum':vac(),'seed':seed()}
  drop(820,640);wait(20)
  result['vacuum']={'seed':floor,'aimed':aimed,'gone':gone};progress('seed-vacuumed',**result['vacuum'])
  wait(40);assert not errors,errors
  print(json.dumps({'stage':'reported-toy-crashes-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'reported-toy-crashes-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/reported-toy-crashes/{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
