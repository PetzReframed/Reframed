"""Isolated real Xmas dispensing, Tree decoration, abrupt refresh and native Close/relaunch."""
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
from tests.prepare_native_xmas_candidate import DEFAULT_DESTINATION,module_overlays
ROOT=Path(__file__).parents[1]

from tests.check_browser_native_flower_seeds import NAV
STATE=r"""(R,C,G)=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820;const region=h.bytes(area.field668,3*52,52),rd=new DataView(region.buffer,region.byteOffset,52),cells=h.readPointer(area.field668,3*52),walls=[];for(let i=0;i<rd.getInt32(4,true);i++){const z=h.bytes(cells,i*16,16),d=new DataView(z.buffer,z.byteOffset,16);walls.push([0,4,8,12].map(o=>d.getInt32(o,true)));}return{walls,obstacles:h.pointerWords(area.field110).slice(0,area.field114).filter(a=>a&&tok(a)!==tok(w.global66a338)).map(a=>({token:tok(a),rect:[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]})),tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a?.execution?.field0?.module?.container?.startsWith('Toyz/Xmas ')).map(a=>{const s=a.execution,box=s.field0.module.container!=='Toyz/Xmas Tree.toy'&&h.bytes(a).length>0x3c90,tree=s.field0.module.container==='Toyz/Xmas Tree.toy',cells=[];if(box)for(let i=0;i<(s.field0.module.container.includes('Light')?4:3);i++){const raw=h.bytes(a,0x3c68+i*16,16),d=new DataView(raw.buffer,raw.byteOffset,16);cells.push([0,4,8,12].map(o=>d.getInt32(o,true)));}const rows=[];if(tree)for(let i=0;i<s.field3c6c;i++){const raw=h.bytes(s.field3c68,i*24,24),d=new DataView(raw.buffer,raw.byteOffset,24);rows.push({type:d.getUint16(0,true),id:d.getUint16(2,true),color:d.getInt32(4,true),delay:d.getInt32(8,true),child:tok(h.readPointer(s.field3c68,i*24+12)),offset:[d.getInt32(16,true),d.getInt32(20,true)]});}return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,box,tree,cells,rows,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),physical:s.flag3669,saveable:s.flag366a,depth:s.field3b6c,speed:new DataView(h.bytes(a,0x3bd0,8).buffer,h.bytes(a,0x3bd0,8).byteOffset,8).getFloat64(0,true),attached:tok(s.field3b88),hung:tree||box?null:s.flag3c6c,color:tree||box?null:s.field3c68,frame:s.field3c24?.field112,group:s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null};})};}"""
NAMES=['Xmas Ornament Box','Xmas Light Box','Xmas Tree']

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'real Case input, decorated Tree abrupt refresh, further decoration, native Close/relaunch'}
 try:
  page,errors,poll,tick=start(context,origin,runtime);state=lambda:native(page,STATE)
  assert ('worker'if application_worker(page)else'main')==runtime
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=180)
   if errors:raise AssertionError(errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def toy(name):
   rows=[r for r in state()['toys']if r['module']==f'Toyz/{name}.toy'and(r['tree']or r['box'])];assert len(rows)==1,state();return rows[0]
  def family():
   wait(25) # Let original first-entry timers settle before reading the active room.
   current=native(page,AREA)
   if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
   wait(25);assert native(page,AREA)=='Family Room'
  def acquire(name):
   filename=name+'.toy';row=native(page,CASE_ROW,filename)
   for _ in range(3):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5);move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert toy(name)['held']
  def close():
   request_close(page);until=time.monotonic()+180
   while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
    snap=page.evaluate(SNAPSHOT)
    if snap['error']or errors:raise RuntimeError(snap['error']or errors)
    alert=page.get_by_role('alertdialog')
    if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
    assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
   closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed;return closed
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible');poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'");assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  family();assert state()['roster']==0
  for name,x in zip(NAMES,[420,550,800]):
   acquire(name);move(x,430);wait(15);page.mouse.up();wait(30);assert not toy(name)['held'];print(json.dumps({'stage':'xmas-acquired','runtime':runtime,'toy':toy(name)}),flush=True)
  for index,name in enumerate(NAMES[:2]):
   before={r['token']for r in state()['toys']};move(*centre(toy(name)['cells'][index]));page.mouse.down();wait(3)
   children=[r for r in state()['toys']if r['token']not in before and not r['tree']and not r['box']];assert len(children)==1,state();child=children[0];assert child['held']and child['color']==index,child
   l,t,r,b=toy('Xmas Tree')['rect'];move((l+r)/2,t+90+index*50);wait(15);page.mouse.up();wait(20)
   tree=toy('Xmas Tree');assert len(tree['rows'])==index+1,{'tree':tree,'all':state()};child=next(v for v in state()['toys']if v['token']==child['token']);assert tree['rows'][-1]['child']==child['token']and child['hung']==1 and child['physical']==0 and child['saveable']==0,child
   print(json.dumps({'stage':'xmas-attached','runtime':runtime,'tree':tree,'child':child}),flush=True)
  # Original AddOrnament stores its row first; movement publishes the borrowed
  # follow-reference only when FixRects actually repositions the decoration.
  for fx,fy in[(.5,.94),(.4,.9),(.6,.9),(.25,.7),(.75,.7)]:
   l,t,r,b=toy('Xmas Tree')['rect'];move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
   if toy('Xmas Tree')['held']:break
   page.mouse.up();wait(3)
  assert toy('Xmas Tree')['held'],state();move(750,420);wait(15)
  tree=toy('Xmas Tree');now=state()
  for row in tree['rows']:assert next(v for v in now['toys']if v['token']==row['child'])['attached']==tree['token'],now
  page.mouse.up();wait(25)
  # Standalone wall lights are saveable independently of Tree-owned lights.
  previous={r['token']for r in state()['toys']};move(*centre(toy('Xmas Light Box')['cells'][3]));page.mouse.down();wait(3);wall=[r for r in state()['toys']if r['token']not in previous];assert len(wall)==1 and wall[0]['held']and wall[0]['color']==3,state();wallId=wall[0]['id']
  positions=[];geometry=state()
  for l,t,r,b in sorted(geometry['walls'],key=lambda v:(v[2]-v[0])*(v[3]-v[1]),reverse=True):
   for y in range(int(t)+30,min(int(b)-30,350),40):
    for x in range(max(int(l)+30,30),min(int(r)-30,990),40):
     if not any(o['token']!=wall[0]['token']and x+20>o['rect'][0]and x-20<o['rect'][2]and y+30>o['rect'][1]and y-20<o['rect'][3]for o in geometry['obstacles']):positions.append((x,y))
  assert positions,{'walls':geometry['walls'],'obstacles':geometry['obstacles']}
  for x,y in positions[:12]:
   row=next(v for v in state()['toys']if v['id']==wallId)
   if not row['held']:move(*centre(row['rect']));page.mouse.down();wait(3);assert next(v for v in state()['toys']if v['id']==wallId)['held'],state()
   move(x,y);wait(15);print(json.dumps({'stage':'xmas-wall-attempt','runtime':runtime,'point':[x,y],'held':next(v for v in state()['toys']if v['id']==wallId)}),flush=True);page.mouse.up();wait(20);wall=next(v for v in state()['toys']if v['id']==wallId)
   if wall['physical']==0 and wall['saveable']==1:break
  assert wall['physical']==0 and wall['saveable']==1 and wall['attached']==0 and wall['hung']==0 and wall['depth']==-50000,{'wall':wall,'positions':positions,'geometry':geometry};result['wallLight']=wall
  print(json.dumps({'stage':'xmas-wall-light','runtime':runtime,'light':wall}),flush=True)
  before=state();result['decorated']=before;page.screenshot(path=str(ROOT/f'local/xmas-{runtime}-decorated.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);family()
  oldtree=next(t for t in before['toys']if t['tree']);tree=toy('Xmas Tree');assert tree['id']==oldtree['id'];assert [(r['type'],r['color'],r['delay'],r['offset'])for r in tree['rows']]==[(r['type'],r['color'],r['delay'],r['offset'])for r in oldtree['rows']],state();result['abruptRestored']=state()
  for row in tree['rows']:assert next(v for v in state()['toys']if v['token']==row['child'])['attached']==tree['token'],state()
  wall=next(v for v in state()['toys']if v['id']==wallId);assert wall['color']==3 and wall['physical']==0 and wall['saveable']==1 and wall['attached']==0 and wall['hung']==0,wall
  print(json.dumps({'stage':'xmas-abrupt-restored','runtime':runtime,'state':state()}),flush=True)
  # A new real decoration after refresh must replace the last snapshot at Close.
  previous={r['token']for r in state()['toys']};move(*centre(toy('Xmas Ornament Box')['cells'][2]));page.mouse.down();wait(3);new=[r for r in state()['toys']if r['token']not in previous];assert len(new)==1 and new[0]['held']and new[0]['color']==2,state()
  l,t,r,b=tree['rect'];move((l+r)/2+40,t+150);wait(15);page.mouse.up();wait(25);assert len(toy('Xmas Tree')['rows'])==3,state();before=state();result['editedAfterRefresh']=before
  result['firstClose']=close();print(json.dumps({'stage':'xmas-first-close','runtime':runtime,'closed':result['firstClose']}),flush=True)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);family();after=state();result['restored']=after;assert all(v['inArea']and v['rect'][2]>v['rect'][0]and v['rect'][3]>v['rect'][1]for v in after['toys']),after
  oldtree=next(t for t in before['toys']if t['tree']);tree=toy('Xmas Tree');assert tree['id']==oldtree['id'];assert [(r['type'],r['color'],r['delay'],r['offset'])for r in tree['rows']]==[(r['type'],r['color'],r['delay'],r['offset'])for r in oldtree['rows']],after
  for row in tree['rows']:
   child=next(v for v in after['toys']if v['token']==row['child']);assert child['attached']==tree['token']and child['physical']==0 and child['color']==row['color'],child
  for name in NAMES:assert toy(name)['id']==next(v['id']for v in before['toys']if v['module']==f'Toyz/{name}.toy'and(v['tree']or v['box']))
  wall=next(v for v in after['toys']if v['id']==wallId);assert wall['color']==3 and wall['physical']==0 and wall['saveable']==1 and wall['attached']==0 and wall['hung']==0,wall
  result['secondClose']=close();assert not errors,errors;print(json.dumps({'stage':'xmas-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'xmas-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/xmas-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'xmas-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
