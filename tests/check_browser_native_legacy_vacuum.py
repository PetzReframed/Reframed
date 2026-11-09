"""Real legacy Vacuum Case acquisition, suction of a real treat, abrupt refresh and native Close.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers or RNG results are injected. The player takes a published
Beef Treat Box and its first treat from the Case, puts the treat on the floor,
then carries the Vacuum so its original lower-right suction rectangle covers
the treat. Empty roster avoids pet interference; this checks player toy use,
not autonomous pet behavior.

Build once with ``python -m tests.prepare_native_legacy_vacuum_candidate``.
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
from tests.check_browser_native_flower_seeds import NAV
from tests.prepare_native_legacy_vacuum_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,all=m.actors.slice(0,m.actorCount).filter(Boolean),kind=a=>nativeFamilyRoomToyKind(a.execution.field0),row=a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module?.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),host:tok(s.field3b64),hostTable:(t=>t?(t.module?.container??'EXE')+':'+(t.rva??t.address)?.toString(16):null)(s.field3b64?.field0),held:tok(s.field3c38)===tok(w.global66a338),adjective:s.field3acc};};return{tick:sh.field368,roster:w.global66aa04,cursor:[sh.field2f8,sh.field2fc],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},vacuums:all.filter(a=>kind(a)==='vacuum').map(a=>{const s=a.execution;return{...row(a),frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],head:s.field3c80.field0.rva,root:s.field0.rva,suction:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74],sucking:s.flag3c78,sucked:s.flag3c79};}),treats:all.filter(a=>kind(a)==='treat').map(row),boxes:all.filter(a=>kind(a)==='tbox').map(row)};}"""
FRAME=r"""async(R,C,G,id)=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),v=all.find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='vacuum').execution;return{tick:w.getShlGlobals().field368,held:!!v.field3c38&&h.token(v.field3c38)===h.token(w.global66a338),group:String.fromCharCode(...v.field3c24.field10).split('\0')[0],frame:v.field3c24.field112,treat:all.some(a=>nativeFamilyRoomToyKind(a.execution.field0)==='treat'&&(a.execution.field3694&65535)===id)};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input; explicit P4-to-P5 semantic compatibility'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  print(json.dumps({'stage':'vacuum-started','runtime':runtime,'tick':tick()}),flush=True)
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def vacuum():
   rows=[r for r in state()['vacuums']if r['inArea']];assert len(rows)==1,state();return rows[0]
  def pickup(which):
   l,t,r,b=which()['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if which()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':which(),'state':state()})
  def sample(held,n=20):
   seen=set()
   for _ in range(n):
    wait(2);row=vacuum();assert row['held']==held,row;assert row['rect'][2]>row['rect'][0]and row['rect'][3]>row['rect'][1],row;seen.add((row['group'],row['frame']))
   return sorted(seen)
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
  def family_room():
   if native(page,AREA)!='Family Room':
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  family_room();assert state()['roster']==0 # Family Room Case stays at left; every drop below is clear of it.
  # A published treat box from the Case; the player takes its first treat out onto the floor.
  row=case_row('Beef Treat Box.toy');move(row['x'],row['y']);page.mouse.down();wait(3);drop(620,520)
  assert [x for x in state()['boxes']if x['module']=='Toyz/Beef Treat Box.toy'and x['inArea']],state()
  inside=[x for x in state()['treats']if x['module']=='Toyz/Beef Treat Box.toy'and not x['inArea']];assert inside,state();treat_id=inside[-1]['id']
  def treat():
   found=[x for x in state()['treats']if x['id']==treat_id];assert len(found)<=1,state();return found[0]if found else None
  pickup(treat);drop(260,560);floor=treat();assert floor and floor['inArea']and not floor['held']and floor['adjective']==33,floor
  progress('vacuum-treat-on-floor',treat=floor)
  # The Vacuum from the Case on the cursor.
  row=case_row('Vacuum.toy');move(row['x'],row['y']);page.mouse.down();wait(3);assert vacuum()['held'],vacuum();move(820,420);wait(15)
  held=sample(True);assert all(g=='GrabbedA'for g,_ in held),held;first=vacuum();assert (first['root'],first['head'])==(0x3450,0x33fc),first
  progress('vacuum-held',vacuum=first,frames=held)
  # Carry the nozzle (suction rectangle) over the treat's draw point; observe suction and Cleaning.
  aimed=[];cleaning=set();gone=None
  def observe(seconds):
   # Light per-tick samples: a worker round trip can otherwise skip most of the 20 Cleaning frames.
   nonlocal gone
   until=time.monotonic()+seconds
   while time.monotonic()<until:
    q=native(page,FRAME,treat_id);assert q['held'],q
    if gone is None and not q['treat']:gone={'tick':q['tick'],'vacuum':vacuum()}
    if q['group']=='Cleaning':cleaning.add(q['frame'])
    if gone and cleaning and q['group']!='Cleaning':return
  for _ in range(6):
   s=state();t=treat()
   if t is None:break
   v=vacuum();sx,sy=centre(v['suction']);tx,ty=centre(t['rect']);hx,hy=s['cursor'];aimed.append({'suction':v['suction'],'treat':t['rect'],'cursor':[hx,hy]})
   tr=s['transform'];page.mouse.move(tr['left']+(hx+tx-sx)*tr['sx'],tr['top']+(hy+ty-sy)*tr['sy'],steps=4);observe(15)
   if gone:break
  observe(120)
  assert gone,{'aimed':aimed,'vacuum':vacuum(),'treat':treat()}
  assert len(cleaning)>=2,{'cleaning':sorted(cleaning),'gone':gone,'vacuum':vacuum()}
  assert gone['vacuum']['sucking']==1 and gone['vacuum']['sucked']==1,gone
  progress('vacuum-suction',aimed=aimed,gone=gone,cleaningFrames=sorted(cleaning))
  drop(820,640);wait(25);resting=sample(False);before=vacuum();assert not before['sucking']and before['sucked'],before
  result['use']={'treat':floor,'held':held,'aimed':aimed,'gone':gone,'cleaningFrames':sorted(cleaning),'resting':resting,'vacuum':before}
  progress('vacuum-player-use',use=result['use'])
  page.screenshot(path=str(ROOT/f'local/legacy-vacuum-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  family_room()
  restored=vacuum();assert restored['id']==before['id']and restored['module']==before['module'],(before,restored);assert restored['rect']==before['rect'],(before,restored);assert not restored['held']
  assert (restored['root'],restored['head'])==(0x3450,0x33fc)and restored['suction']==before['suction'],restored
  restingAgain=sample(False);pickup(vacuum);move(760,430);wait(15);heldAgain=sample(True);drop(760,600)
  result['restored']={'vacuum':restored,'resting':restingAgain,'held':heldAgain}
  progress('vacuum-restored',restored=result['restored'])
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'vacuum-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'vacuum-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/legacy-vacuum-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 protected=[ROOT/'assets/source/Resource/Toyz'/n for n in ['Vacuum.toy','Beef Treat Box.toy']]
 hashes={str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in protected}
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
  print(json.dumps({'stage':'vacuum-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close()
  assert hashes=={str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in protected},'Protected original sources changed'
  print(json.dumps({'stage':'vacuum-protected-hashes','hashes':hashes}),flush=True)
if __name__=='__main__':main()
