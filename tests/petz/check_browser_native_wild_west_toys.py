"""Real Case acquisition, use, refresh and Close for the Case-eligible Wild West toys.

Build ``python -m tests.petz.prepare_native_wild_west_candidate`` first, then run
``--runtime main`` and ``--runtime worker``. Empty-roster player input in the
Family Room; autonomous pet use requires separate evidence.

Original 1003 load-info flags: Arrowhead, Fossil, Longhorn Skull, Rattlesnake
Tail and Bird Feeder are 0x3 (Case-eligible); Desert Tortoise and Tumbleweedz
are 0x1, so they are room-spawn only and are not acquired here. No actors,
flags, traits, timers or RNG results are injected.
"""
import json,time
from pathlib import Path
from tests.petz import check_browser_native_wild_west_inventory as inventory
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
ROOT=Path(__file__).parents[2]
FINDS=['Arrowhead','Fossil','Longhorn Skull','Rattlesnake Tail']
FEEDER='Bird Feeder'
NAMES=FINDS+[FEEDER]
STATE=r"""async(R,C,G,names)=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820,modules=names.map(n=>'Toyz/'+n+'.toy'),live=x=>{if(!x)return false;try{h.bytes(x);return true;}catch(e){if(!/freed/.test(e.message))throw e;return false;}};
 const region=h.bytes(area.field668,3*52,52),rv=new DataView(region.buffer,region.byteOffset,52),rows=h.readPointer(area.field668,3*52),count=rv.getInt32(4,true),rects=[];for(let i=0;i<count;i++){const bytes=h.bytes(rows,i*16,16),d=new DataView(bytes.buffer,bytes.byteOffset,16);rects.push([0,4,8,12].map(o=>d.getInt32(o,true)));}
 return{tick:sh.field368,roster:w.global66aa04,wall:{rects,modifier:tok(h.readPointer(area.field668,3*52+44))},transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&modules.includes(a.execution.field0?.module?.container)).map(a=>{const s=a.execution,feeder=s.field0.module.container==='Toyz/Bird Feeder.toy';return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),physical:s.flag3669,depth:s.field3b6c,film:!!s.field3c24,group:s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null,birds:feeder&&h.bytes(h.owner(a)).length>=0x3ca4?[0x3c9c,0x3ca0].map(o=>live(h.readPointer(h.owner(a),o))):null,adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}"""

from tests.petz.native_manual_close import request_close

def run(browser,origin,args):
 runtime=args.runtime
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, use, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.location.get('url','').endswith('/favicon.ico') else None)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE,NAMES)
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=600)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(name):
   # Bird Feeder's two HummingBird children share its module; only the 0x3cb4 feeder owns bird slots.
   rows=[r for r in state()['toys']if r['inArea']and r['module']=='Toyz/'+name+'.toy'and(name!=FEEDER or r['birds']is not None)];assert len(rows)==1,state();return rows[0]
  def pickup(name):
   l,t,r,b=toy(name)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(name)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(name)})
  def acquire(name):
   filename=name+'.toy';row=native(page,CASE_ROW,filename)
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
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(name)['held'],toy(name)
  def mount(name):
   walls=state()['wall'];assert not walls['modifier'],walls
   points=[]
   for l,t,r,b in sorted(walls['rects'],key=lambda v:(v[2]-v[0])*(v[3]-v[1]),reverse=True):
    if r-l<50 or b-t<50:continue
    for fy in [.35,.55,.75]:
     for fx in [.5,.3,.7]:points.append((l+(r-l)*fx,t+(b-t)*fy))
   for x,y in points:
    if not(30<x<990 and 30<y<650):continue
    if not toy(name)['held']:pickup(name)
    move(x,y);wait(12);page.mouse.up();wait(20)
    row=toy(name)
    if row['physical']==0 and not row['held']:return row
   raise AssertionError({'mount':toy(name),'walls':walls})
  def settle():
   last=None;stable=0
   for _ in range(60):
    current={name:toy(name)for name in NAMES}
    positions={name:row['rect']for name,row in current.items()}
    stable=stable+1 if positions==last else 0
    if stable>=3:return current
    last=positions;wait(10)
   raise AssertionError({'unsettled':current})
  def family_room():
   current=native(page,AREA)
   if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  family_room();assert state()['roster']==0
  used={}
  for index,name in enumerate(FINDS):
   x=420+index*150
   acquire(name);drop(x,600);wait(25);pickup(name);drop(x+15,620);wait(25)
   used[name]=toy(name);assert used[name]['film'] and used[name]['rect'][2]>used[name]['rect'][0] and not used[name]['held'],used[name]
   print(json.dumps({'stage':'wild-west-toy-player-use','runtime':runtime,'name':name,'toy':used[name]}),flush=True)
  acquire(FEEDER);used[FEEDER]=mount(FEEDER);wait(20);used[FEEDER]=toy(FEEDER)
  assert used[FEEDER]['physical']==0 and used[FEEDER]['birds']==[True,True],used[FEEDER]
  print(json.dumps({'stage':'wild-west-toy-player-use','runtime':runtime,'name':FEEDER,'toy':used[FEEDER]}),flush=True)
  before=settle()
  for name,row in before.items():assert row['id']==used[name]['id']and row['adjectives']==used[name]['adjectives'],(used[name],row)
  print(json.dumps({'stage':'wild-west-toy-before-refresh','runtime':runtime,'before':before}),flush=True)
  page.screenshot(path=str(ROOT/f'local/wild-west-toys-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  family_room()
  restored={}
  for name in NAMES:
   r=toy(name);previous=before[name];restored[name]=r
   assert r['id']==previous['id']and r['module']==previous['module']and r['film']and not r['held'],{'before':previous,'restored':r}
   assert r['adjectives']==previous['adjectives'],{'before':previous,'restored':r}
   assert r['rect']==previous['rect']and r['physical']==previous['physical'],{'before':previous,'restored':r}
  print(json.dumps({'stage':'wild-west-toy-restored','runtime':runtime,'restored':restored}),flush=True)
  for index,name in enumerate(FINDS):pickup(name);drop(420+index*150,600)
  pickup(FEEDER);drop(500,560);wait(20);floor=toy(FEEDER);assert floor['physical']!=0 and floor['birds']==[False,False],floor
  result.update(before=before,restored=restored,feederFloor=floor)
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
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'wild-west-toys-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'wild-west-toys-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/wild-west-toys-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

if __name__=='__main__':inventory.main(run_case=run)
