"""Real Tall Stool Case input, two ledges, abrupt refresh and native Close.

Private resource overlay only; no actor, physics, timing or RNG writes.
Ball-on-seat observation is reported separately from required gates.
"""
import argparse,hashlib,json,threading,time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native,application_worker
from tests.check_browser_native_options import start,menu
from tests.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.prepare_native_tall_stool_candidate import ROOT,DEFAULT_DESTINATION,module_overlays

STATE=r"""R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,area=w.global66a820,ledges=[];for(let i=0;i<area.field65c;i++)ledges.push(tok(h.readPointer(area.field658,i*4)));const boundary=x=>x?{token:tok(x),rect:[x.fieldc,x.field10,x.field14,x.field18],flag:x.flag29,occupant:tok(x.field2c)}:null;return{tick:sh.field368,roster:w.global66aa04,screen:[sh.field2ac,sh.field2b0,sh.field2b4,sh.field2b8],ledges,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:m.actors.slice(0,m.actorCount).filter(a=>a&&['Toyz/Tall Stool.toy','Toyz/Tennis Ball.toy'].includes(a.execution.field0.module?.container)).map(a=>{const s=a.execution;return{id:s.field3694&65535,token:tok(a),module:s.field0.module.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(area),held:tok(s.field3c38)===tok(w.global66a338),ledge:tok(s.field367c),rider:tok(s.field3b7c.fieldc),holder:tok(s.field3b88),grabbable:s.flag3667,caseable:s.flag365d,frame:s.field3c24?.field112,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0],...(s.field0.module.container==='Toyz/Tall Stool.toy'?{boundaries:[boundary(s.field3c68),boundary(s.field3c6c)],resting:s.flag3c70,head:s.field3c78.field0.rva}:{})};})};}"""
NAME='Tall Stool'

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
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
  def drop(x,y):move(x,y);wait(5);page.mouse.up();wait(35)
  def validate():
   s=state();row=toy(NAME);l,t,r,b=row['rect'];assert not row['held']and row['group']=='RestingA',row
   assert [r-l,b-t]==[110,148],row
   assert [v['rect']for v in row['boundaries']]==[[l+5,t,r-5,t+12],[l+20,t,r-20,t+12]],row
   assert [v['flag']for v in row['boundaries']]==[0,1],row
   assert all(s['ledges'].count(v['token'])==1 for v in row['boundaries']),s
   assert row['resting']==1 and row['head']==0x243c,row
   return row
  print(json.dumps({'stage':'stool-started','runtime':runtime,'tick':tick()}),flush=True)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  assert state()['roster']==0
  acquire(NAME);drop(650,450);before=validate();result['placed']=before
  print(json.dumps({'stage':'stool-placed','runtime':runtime,'state':state()}),flush=True)
  pickup(NAME);wait(5);held=toy(NAME);assert not held['resting'],held
  screen=state()['screen'];offscreen=[screen[2]-1,screen[3]-1,screen[2],screen[3]]
  assert all(v['rect']==offscreen for v in held['boundaries']),held
  drop(650,450);validate()
  acquire('Tennis Ball');seat=toy(NAME)['rect'];drop((seat[0]+seat[2])/2,seat[1]-70)
  deadline=time.monotonic()+15;observed=None
  while time.monotonic()<deadline:
   st=toy(NAME);ball=toy('Tennis Ball')
   if ball['ledge']in[v['token']for v in st['boundaries']]:observed={'stool':st,'ball':ball};break
   wait(3)
  result['riderObserved']=observed
  print(json.dumps({'stage':'stool-rider-observation','runtime':runtime,'observed':observed,'state':state()}),flush=True)
  pickup('Tennis Ball');drop(850,450);wait(20);validate()
  page.screenshot(path=str(ROOT/f'local/tall-stool-{runtime}-placed.png'))
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  if native(page,AREA)!='Family Room':
   current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  restored=validate();assert restored['id']==before['id']and restored['module']==before['module'],restored;result['restored']=restored
  pickup(NAME);drop(650,450);validate()
  print(json.dumps({'stage':'stool-restored','runtime':runtime,'state':state()}),flush=True)
  request_close(page);until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  for section in ['watchers','windows','display','graphics','messages']:assert all(v==0 for v in closed[section].values()),closed
  assert closed['mixers']==0 and closed['input']['disposed'] and not closed['input']['captured'],closed
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'tall-stool-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'stool-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/tall-stool-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'tall-stool-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
