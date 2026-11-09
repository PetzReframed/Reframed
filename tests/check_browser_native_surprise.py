"""Real Case acquisition, lid, Bubble Maker, bubbles, refresh and cleanup for Surprise.
Build tests.prepare_native_surprise_candidate before both runtime checks.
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
from tests.prepare_native_surprise_candidate import DEFAULT_DESTINATION,module_overlays
from tests.check_browser_native_flower_seeds import NAV
ROOT=Path(__file__).parents[1]
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;
 const all=[];const visit=list=>{for(const a of list){if(!a||all.includes(a))continue;if(a.execution?.field0?.module?.container==='Toyz/Surprise.toy')all.push(a);const host=a.execution?.field3430;if(host?.field114>0)visit(h.pointerWords(host.field110).slice(0,host.field114).map(p=>p));}};
 visit(m.actors.slice(0,m.actorCount));
 return{tick:sh.field368,roster:w.global66aa04,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},area:tok(w.global66a820),
  toys:all.map(a=>{const s=a.execution,host=s.field3430;return{kind:nativeFamilyRoomToyKind(s.field0),id:s.field3694&65535,token:tok(a),hostToken:tok(host),inHost:tok(s.field3b64),inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),state:host.field10c,children:host.field114>0?h.pointerWords(host.field110).slice(0,host.field114).map(tok):[],rect:[s.field140,s.field144,s.field148,s.field14c],band:nativeFamilyRoomToyKind(s.field0)==='surprise'?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null,frame:s.field3c24?.field112,group:s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null,saveable:s.flag366a,adjectives:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};})};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real Case input, lid, Bubble Maker, bubbles, refresh and cleanup'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def one(kind):
   rows=[r for r in state()['toys']if r['kind']==kind];assert len(rows)==1,{kind:rows};return rows[0]
  def pickup(kind,points=((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3),(.5,.2),(.2,.2),(.8,.2))):
   l,t,r,b=one(kind)['rect']
   for fx,fy in points:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if one(kind)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':kind,'state':state()})
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(4):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);assert one('surprise')['held'];drop(x,y);wait(25)
  def family():
   current=native(page,AREA)
   if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room');wait(25)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  family();assert state()['roster']==0
  acquire('Surprise.toy',450,600)
  present=one('surprise');lid=one('surpriselid');maker=one('bubblemaker')
  assert present['inArea'] and present['state']==0 and sorted(present['children'])==sorted([lid['token'],maker['token']]),state()
  assert lid['inHost']==present['hostToken'] and maker['inHost']==present['hostToken'],state()
  result['filled']={'present':present,'lid':lid,'maker':maker};print(json.dumps({'stage':'surprise-filled','runtime':runtime,'filled':result['filled']}),flush=True)
  # A click on the closed present goes to its lid; set the lid on the floor.
  pickup('surpriselid');drop(700,620);wait(10)
  present=one('surprise');lid=one('surpriselid');assert present['state']==3 and lid['inArea'] and lid['token']not in present['children'],state()
  assert present['group']=='RestingB',present
  # Take the Bubble Maker out of the open present.
  pickup('bubblemaker');drop(220,620);wait(10);maker=one('bubblemaker');assert maker['inArea']and not maker['held'],maker
  samples=[];bubbles=set();bubbleFrames=set();makerFrames=set();retired=set()
  for _ in range(30):
   wait(5);s=state();rows=[r for r in s['toys']if r['kind']=='bubble'];now={r['token']for r in rows};retired|=bubbles-now;bubbles|=now
   for r in rows:bubbleFrames.add((r['token'],r['frame']));assert r['saveable']==0,r
   makerFrames.add(next(r for r in s['toys']if r['kind']=='bubblemaker')['frame']);samples.append(len(rows))
  assert bubbles,{'noBubbles':state()};assert len(makerFrames)>1 and len({f for _,f in bubbleFrames})>1,{'maker':makerFrames,'bubbles':bubbleFrames}
  result['bubbles']={'blown':len(bubbles),'mostAtOnce':max(samples),'retired':len(retired),'makerFrames':len(makerFrames),'bubbleFrames':len({f for _,f in bubbleFrames})}
  print(json.dumps({'stage':'surprise-bubbles','runtime':runtime,'bubbles':result['bubbles']}),flush=True)
  # Close the present again by dropping the lid onto it: its contents must survive refresh.
  pickup('surpriselid');l,t,r,b=one('surprise')['band'];drop((l+r)//2,(t+b)//2);wait(15)
  present=one('surprise');lid=one('surpriselid');assert present['state']==0 and lid['token']in present['children'],state()
  page.screenshot(path=str(ROOT/f'local/surprise-{runtime}-use.png'))
  before={k:one(k)for k in('surprise','surpriselid','bubblemaker')}
  print(json.dumps({'stage':'surprise-before-refresh','runtime':runtime,'before':before}),flush=True)
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);wait(20)
  family()
  restored={k:one(k)for k in('surprise','surpriselid','bubblemaker')}
  for k,r in restored.items():
   p=before[k];assert r['id']==p['id']and r['adjectives']==p['adjectives']and not r['held'],{'before':p,'restored':r}
   if k=='surprise':assert r['rect']==p['rect'],{'before':p,'restored':r}
   if k=='bubblemaker':assert [r['rect'][0],r['rect'][2]]==[p['rect'][0],p['rect'][2]]and all(abs(r['rect'][i]-p['rect'][i])<=2 for i in(1,3)),{'before':p,'restored':r} #the maker keeps pumping between this sample and the checkpoint; its UsedA frames differ by up to2 rows
  assert restored['surprise']['state']==0 and restored['surpriselid']['inHost']==restored['surprise']['hostToken'],restored
  assert restored['bubblemaker']['inArea'],restored
  result['before']=before;result['restored']=restored;print(json.dumps({'stage':'surprise-restored','runtime':runtime,'restored':restored}),flush=True)
  # Another real interaction after restoration: lift the restored lid again.
  pickup('surpriselid');drop(700,620);wait(10);assert one('surprise')['state']==3,state()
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
  assert not errors,errors;result['closed']=closed;print(json.dumps({'stage':'surprise-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'surprise-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/surprise-{runtime}-failure.png'))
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
  print(json.dumps({'stage':'surprise-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
