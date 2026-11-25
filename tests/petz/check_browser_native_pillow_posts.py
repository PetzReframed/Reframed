"""Real Case acquisition, carry, refresh and cleanup for three pillows and both scratching posts.
Uses the published application inventory.
Empty-roster input acceptance; autonomous pet use requires separate evidence.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
ROOT=Path(__file__).parents[2]
DEFAULT_DESTINATION=ROOT/'build/resources/petz/native-application'
NAMES=['Red Pillow','Red Round Pillow','Satin Pillow','Burlap Scratching Post','Wool Scratching Post']

from tests.petz.check_browser_native_flower_seeds import NAV,CASE_STATE
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['Toyz/Red Pillow.toy','Toyz/Red Round Pillow.toy','Toyz/Satin Pillow.toy','Toyz/Burlap Scratching Post.toy','Toyz/Wool Scratching Post.toy'].includes(a.execution.field0.module?.container)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],boundary:s.field3678?{token:tok(s.field3678),rect:[s.field3678.fieldc,s.field3678.field10,s.field3678.field14,s.field3678.field18],riders:s.field3678.field20}:null,inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}"""

from tests.petz.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, carry, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def toy(filename):
   rows=[r for r in state()['toys']if r['inArea']and r['module']=='Toyz/'+filename];assert len(rows)==1,state();return rows[0]
  def check_boundary(row):
   if 'Scratching Post'in row['module']:
    l,t,r,b=row['rect'];assert row['adjectives'][35]==100 and row['boundary']['rect']==[l,t,r,t+1] and row['boundary']['riders']==0,row
  def pickup(filename):
   l,t,r,b=toy(filename)['rect']
   for fx,fy in[(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if toy(filename)['held']:check_boundary(toy(filename));return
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
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  # The published Family Room starts with Wool behind the open Case. Real
  # Cleanup returns it before unambiguous acquisition of each requested row.
  menu(page,'^Cleanup');confirm_cleanup(page);wait(30)
  assert not [r for r in state()['toys']if r['inArea']],state()
  before={}
  for index,name in enumerate(NAMES):
   filename=name+'.toy';x=330+index*120
   acquire(filename,x,600);owner=toy(filename)['boundary'];pickup(filename);drop(x+15,600);wait(25)
   check_boundary(toy(filename))
   if owner:assert toy(filename)['boundary']['token']==owner['token'],'carry updates the owned boundary'
   before[name]=toy(filename)
   assert before[name]['rect'][2]>before[name]['rect'][0],before[name]
   print(json.dumps({'stage':'pillow_post-player-use','runtime':runtime,'name':name,'before':before[name]}),flush=True)
  # Later placements can push previously dropped toys. Record settled geometry
  # immediately before refresh, not the earlier per-acquisition position.
  last=None;stable=0
  for _ in range(60):
   current={name:toy(name+'.toy')for name in NAMES}
   positions={name:row['rect']for name,row in current.items()}
   stable=stable+1 if positions==last else 0
   if stable>=3:break
   last=positions;wait(10)
  assert stable>=3,{'unsettled':current}
  for name,row in current.items():
   assert row['id']==before[name]['id']and row['adjectives']==before[name]['adjectives'],row
  before=current
  print(json.dumps({'stage':'pillow_post-before-refresh','runtime':runtime,'before':before}),flush=True)
  page.screenshot(path=str(ROOT/f'local/pillow-post-{runtime}-use.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored={}
  for index,name in enumerate(NAMES):
   filename=name+'.toy';r=toy(filename);previous=before[name];restored[name]=r;check_boundary(r)
   assert r['id']==previous['id']and r['module']==previous['module']and not r['held'],r
   assert r['adjectives']==previous['adjectives'],{'before':previous,'restored':r}
   assert r['rect']==previous['rect'],{'before':previous,'restored':r}
  for index,name in enumerate(NAMES):
   pickup(name+'.toy');drop(330+index*120,600)
  result['before']=before;result['restored']=restored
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
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'pillow_post-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'pillow_post-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/pillow-post-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 overlays={};base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=DEFAULT_DESTINATION)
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
  print(json.dumps({'stage':'pillow_post-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
