"""Real Case acquisition, wand shaking, wire drawing, refresh and cleanup for Yellow Cat Dancer.
Build tests.prepare_native_yellow_cat_dancer_candidate before both runtime checks.
Empty-roster input acceptance; autonomous pet use requires separate evidence.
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
from tests.prepare_native_yellow_cat_dancer_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]
FILENAME='Yellow Cat Dancer.toy'
STATE=r"""async (R,C,G)=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,f64=(a,o)=>{const r=h.bytes(a);return new DataView(r.buffer,r.byteOffset,r.length).getFloat64(o,true);},group=f=>f?String.fromCharCode(...f.field10).split('\0')[0]:null,adj=s=>Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]);
return{tick:sh.field368,roster:w.global66aa04,wires:(G.dancerWires??[]).slice(-6),wireCount:G.dancerWireCount??0,wireError:G.dancerWireError??null,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&nativeFamilyRoomToyKind(a.execution.field0)==='danc').map(a=>{const s=a.execution,p=s.field3c68,ps=p?p.execution:null;
 return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),group:group(s.field3c24),away:tok(s.field3c60)!==0,hostOpen:s.field3430.field10c,wire:[f64(a,0x3c70),f64(a,0x3c78)],speed:f64(a,0x3c88),phase:f64(a,0x3ca8),adjectives:adj(s),
  pom:ps?{token:tok(p),kind:nativeFamilyRoomToyKind(ps.field0),inWand:tok(ps.field3b64)===tok(s.field3430),rect:[ps.field140,ps.field144,ps.field148,ps.field14c],frame:ps.field3c24?.field112,group:group(ps.field3c24),used:h.bytes(p)[0x3c68],adjectives:adj(ps)}:null};})};}"""
# Observation only: the stage XDrawPort virtuals XDrawCurveHack calls (+4 bits, +c bounds,
# +10 stride, +8 close) answer exactly as the default route and count the bytes the wire
# changed between GetBits and CloseBits during the real Draw.
OBSERVE=r"""async (R,C,G)=>{const{nativePlainHeapRecord}=await import('/native-actor-storage.js'),w=R.owners.world,h=R.owners.heap;G.dancerWires=[];G.dancerWireCount=0;
 const port=s=>{const o=h.owner(s),at=h.bytes(s).byteOffset-h.bytes(o).byteOffset;return nativePlainHeapRecord(h,o,at,0xa0,[0,0x94]);};
 w.invokeNativeYellowCatDancerPortVirtual=(surface,table,slot,out)=>{const r=port(surface);if(table?.address!==0x5aa34c){G.dancerWireError='unexpected port table';throw Error('Dancer wire observation requires the stage XDrawPort.');}
  if(slot===4){G.dancerBefore=h.bytes(r.field94).slice();return r.field94;}
  if(slot===0xc){out.field0=0;out.field4=0;out.field8=r.field14;out.fieldc=r.field18;return out;}
  if(slot===0x10)return r.field1c;
  if(slot===8){const now=h.bytes(r.field94),before=G.dancerBefore;let changed=0;for(let i=0;i<now.length;i++)if(now[i]!==before[i])changed++;G.dancerBefore=null;G.dancerWireCount++;G.dancerWires.push({changed,width:r.field14,height:r.field18,origin:[r.fieldc,r.field10]});if(G.dancerWires.length>64)G.dancerWires.shift();return;}
  throw Error('Dancer wire observation reached an unexpected XDrawPort slot.');};return true;}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, wand shaking, wire drawing, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy():
   rows=[r for r in state()['toys']if r['inArea']or r['held']];assert len(rows)==1,state();return rows[0]
  def pickup():
   l,t,r,b=toy()['rect']
   for fx,fy in[(.5,.5),(.4,.6),(.6,.6),(.3,.5),(.7,.5),(.5,.7),(.5,.4)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy()})
  def acquire(x,y):
   row=native(page,CASE_ROW,FILENAME)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,FILENAME);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,FILENAME);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,FILENAME):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,FILENAME)
   assert row,{'case':native(page,NAV,FILENAME)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy()['held'];drop(x,y);wait(25)
  def check_pom(row):
   p=row['pom'];assert p and p['kind']=='ppom'and p['inWand']and p['group']=='UsedA',row;assert row['hostOpen']==3 and row['away'],row;return p
  def settle(limit=40):
   for _ in range(limit):
    wait(10);r=toy()
    if r['speed']==0 and not r['held']:return r
   raise AssertionError({'unsettled':toy()})
  def shake():
   # Real mouse only: hold the wand and swing it; the native wire moves the Pom-Pom and
   # SetUsed plays its original UsedA strip. No velocity, RNG or film state is written.
   pickup();l,t,r,b=toy()['rect'];x,y=(l+r)/2,(t+b)/2;samples=[]
   for n in range(16):
    x+=40 if n%8<4 else -40;move(x,y,2);wait(2);row=toy();samples.append(row)
   drop(x,y);settled=settle()
   positions=len({tuple(s['pom']['rect'])for s in samples});frames=len({s['pom']['frame']for s in samples})
   assert positions>4,samples[-3:];assert frames>1,[s['pom']['frame']for s in samples]
   wires=state();assert wires['wireCount']>0 and any(v['changed']>0 for v in wires['wires']),wires['wires']
   use={'samples':len(samples),'pomPositions':positions,'pomFrames':frames,'wireDraws':wires['wireCount'],'wireChangedBytes':[v['changed']for v in wires['wires']],'settled':settled['wire']}
   print(json.dumps({'stage':'yellow_cat_dancer-shake','runtime':runtime,'use':use}),flush=True);return use
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0;native(page,OBSERVE)
  acquire(450,600);row=toy();check_pom(row);result['acquired']=row
  print(json.dumps({'stage':'yellow_cat_dancer-acquired','runtime':runtime,'row':row}),flush=True)
  result['use']=shake()
  before=settle();page.screenshot(path=str(ROOT/f'local/yellow-cat-dancer-{runtime}-use.png'))
  print(json.dumps({'stage':'yellow_cat_dancer-before-refresh','runtime':runtime,'before':before}),flush=True)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  native(page,OBSERVE);restored=toy()
  assert restored['id']==before['id']and restored['module']==before['module']and not restored['held'],restored
  assert restored['adjectives']==before['adjectives'],{'before':before,'restored':restored}
  assert restored['rect']==before['rect'],{'before':before,'restored':restored}
  pom=check_pom(restored);assert [pom['adjectives'][i]for i in(2,4,6,7)]==[12,100,5,10],restored #InitToyHostStuff builds a fresh Pom-Pom (module 100011f0 fixed rows)
  result['before']=before;result['restored']=restored;result['restoredSettled']=settle(60);result['afterRefreshUse']=shake()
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
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'yellow_cat_dancer-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'yellow_cat_dancer-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/yellow-cat-dancer-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'yellow_cat_dancer-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
