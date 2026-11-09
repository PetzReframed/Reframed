"""Original flower growth, Vase insertion/carry, nested refresh and native Close.
All gameplay uses real input and unchanged original growth timers and RNG.
Build tests.prepare_native_marble_vase_candidate first.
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
from tests.prepare_native_marble_vase_candidate import DEFAULT_DESTINATION,module_overlays
from tests.check_browser_native_marble_vase import STATE as VASE_STATE
VASE_STATE=VASE_STATE.replace('token:tok(a),','token:tok(a),hostToken:tok(s.field3430),')
ROOT=Path(__file__).parents[1]
CASE_STATE="""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,holder:!!s.field3c38};}"""
STATE=r"""async R=>{const {nativeFamilyRoomToyKind}=await import('/native-family-room-toy-construction.js');const {world:w,heap:h,manager:m,windows}=R.owners,a=w.global66a820,shell=w.getShlGlobals(),client=windows.clientElement(shell.field540),b=client.getBoundingClientRect(),cursor=w.global66a338,rect=s=>[s.field140,s.field144,s.field148,s.field14c],all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=x=>x?h.token(x):0;const row=x=>{const s=x.execution;return{token:tok(x),host:tok(s.field3b64),id:s.field3694&65535,module:s.field0.module?.container,rect:rect(s),inArea:tok(s.field3b64)===tok(a),held:tok(s.field3c38)===tok(cursor),frame:s.field3c24?.field112,...(nativeFamilyRoomToyKind(s.field0)==='seed'?{seed:s.flag3c68&255,live:s.flag3c70&255,stage:s.field3c78,percent:s.field3c7c,rush:s.field3c80,timer:s.field3c84,variety:s.field3c6c,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0]}:{})};};const can=all.find(x=>nativeFamilyRoomToyKind(x.execution.field0)==='wcan'),k=w.global66ab54.execution;return{tick:shell.field368,roster:w.global66aa04,cursor:[shell.field2f8,shell.field2fc],case:rect(k),transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},can:can?{...row(can),pouring:can.execution.flag3c68&255}:null,boxes:all.filter(x=>nativeFamilyRoomToyKind(x.execution.field0)==='tbox').map(row),seeds:all.filter(x=>nativeFamilyRoomToyKind(x.execution.field0)==='seed').map(row)};}"""
NAV=r"""async(R,C,G,name)=>{const {nativeLoadInfoRows}=await import('/native-breed-load-info.js'),{createNativeFilmstripFrames}=await import('/native-filmstrip-frames.js');const{world:w,heap:h}=R.owners,s=w.global66ab54.execution,rows=nativeLoadInfoRows(s.field3dc8),text=b=>String.fromCharCode(...b).split('\0')[0];let index=-1;for(let i=0;i<s.field3dcc;i++)if(text(rows[i].field202).endsWith(name)){index=i;break;}const f=createNativeFilmstripFrames(w),named={},frame={};f.namedRectangle(s.field3c24,named,'ToyzA');f.rectangle(s.field3c24,frame,s.field3c24.field112);const delta=s.field140-frame.field0,b=h.bytes(w.global66ab54,0x3ce4,16),d=new DataView(b.buffer,b.byteOffset,16);return{index,columns:s.field3dfc,row:s.field3de4,max:s.field3e40,start:delta+named.field0+8,end:delta+named.field8-12,knob:[d.getInt32(0,true),d.getInt32(4,true),d.getInt32(8,true),d.getInt32(12,true)]};}"""

from tests.native_manual_close import request_close

def run(browser,origin,runtime,resume=False):
 saved=ROOT/f'local/marble-vase-flower-{runtime}-grown-profile.json';marker=ROOT/f'local/marble-vase-flower-{runtime}-grown-ids.json'
 options={}
 if resume:
  profile=json.loads(saved.read_text());meta=json.loads(marker.read_text());assert meta['manifestSha256']==hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest()
  for entry in profile['origins']:entry['origin']=origin
  options['storage_state']=profile
 context=browser.new_context(viewport={'width':1200,'height':900},**options);result={'runtime':runtime,'scope':'empty-roster real player input'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  print(json.dumps({'stage':'flower-started','runtime':runtime,'tick':tick()}),flush=True)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def pickup(which):
   r=which()['rect'];l,t,rr,b=r
   for fx,fy in [(0.5,0.5),(0.4,0.7),(0.6,0.7),(0.3,0.5),(0.7,0.5),(0.5,0.8),(0.5,0.3)]:
    move(l+(rr-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if which()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':which(),'state':state()})
  def drop(x,y):move(x,y);page.mouse.up();wait(10)
  def clear_case():
   for _ in range(4):
    c=native(page,CASE_STATE)
    if c['rect'][3]<350:return
    hx,hy=centre(c['handle']);move(hx,hy);page.mouse.down();wait(3);assert native(page,CASE_STATE)['held']
    dx,dy=12-c['rect'][0],12-c['rect'][1]
    for step in range(1,11):move(hx+dx*step/10,hy+dy*step/10,1)
    page.mouse.up();wait(5);assert not native(page,CASE_STATE)['holder']
   assert native(page,CASE_STATE)['rect'][3]<350,native(page,CASE_STATE)

  def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
  # The public menu adds only entries present in this candidate's verified catalog.
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard');wait(25)
  assert state()['roster']==0 and state()['can'] and state()['can']['inArea'],state()
  clear_case()
  def case_row(name):
   row=native(page,CASE_ROW,name+'.toy')
   if row:return row
   for _ in range(3):
    nav=native(page,NAV,name+'.toy');assert nav['index']>=0,nav
    move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(16):
     nav=native(page,NAV,name+'.toy');target=min(nav['max']-0.1,nav['index']//nav['columns']+0.5)
     # Keep holding until native input has consumed the final pointer position.
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-20,min(current+20,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,name+'.toy'):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,name+'.toy')
    if row:return row
   raise AssertionError({'name':name,'nav':native(page,NAV,name+'.toy')})
  def can():return state()['can']
  def water(seed):
   pickup(can)
   for _ in range(4):
    s=state();l,t,r,b=s['can']['rect'];px=l+(r-l)//8;py=t+3*(b-t)//4;tx,ty=centre(seed()['rect']);hx,hy=s['cursor'];move(hx+tx-px,hy+ty-py,4)
   samples=[]
   for _ in range(8):wait(5);samples.append({'can':can(),'seed':seed()})
   drop(750,360)
   assert any(x['can']['pouring']for x in samples),samples
   assert any(x['seed']['rush']>0 for x in samples),samples
   return samples
  def vase():
   rows=[r for r in native(page,VASE_STATE)['toys']if r['inArea']];assert len(rows)==1,rows;return rows[0]
  def pickup_vase():
   l,t,r,b=vase()['rect']
   for fx,fy in[(.2,.8),(.8,.8),(.5,.9),(.1,.5),(.9,.5)]:
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if vase()['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'vasePickup':vase()})
  name='Daisy Seeds'
  if not resume:
   row=case_row('Marble Vase');move(row['x'],row['y']);page.mouse.down();wait(3);drop(650,650);wait(20)
   initial=vase();assert initial['mouth'][2]>initial['mouth'][0],initial;result['vaseId']=initial['id'];progress('vase-acquired',vase=initial)
   name='Daisy Seeds';row=case_row(name);move(row['x'],row['y']);page.mouse.down();wait(3);drop(520,650)
   candidates=[x for x in state()['seeds']if x['module']=='Toyz/'+name+'.toy'];assert candidates,state();seed_id=candidates[-1]['id'];result['flowerId']=seed_id
  else:
   seed_id=meta['flowerId'];result.update(vaseId=meta['vaseId'],flowerId=seed_id)
  def seed():
   rows=[x for x in state()['seeds']if x['module']=='Toyz/'+name+'.toy'and x['id']==seed_id];assert len(rows)==1,state();return rows[0]
  if not resume:
   pickup(seed);drop(180,710);water(seed);deadline=time.monotonic()+600
   while not seed()['live']:
    assert time.monotonic()<deadline,seed();wait(20)
  progress('vase-flower-rooted',seed=seed(),vase=vase())
  while seed()['stage']>0:
   old_stage=seed()['stage'];water(seed);deadline=time.monotonic()+600
   while seed()['stage']>=old_stage:
    assert time.monotonic()<deadline,seed();wait(20)
   progress('vase-flower-growth-stage',seed=seed())
  wait(20);progress('vase-flower-grown',seed=seed(),vase=vase())
  context.storage_state(path=str(saved));marker.write_text(json.dumps({'vaseId':result['vaseId'],'flowerId':seed_id,'manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest()}))
  pickup(seed);assert seed()['seed']==0 and not seed()['live'],seed()
  move(*centre(vase()['mouth']));wait(5);page.mouse.up();wait(20)
  assert seed()['host']==vase()['hostToken']and not seed()['held'],{'seed':seed(),'vase':vase()}
  old=seed()['rect'];pickup_vase();move(760,620);wait(8)
  assert seed()['host']==vase()['hostToken']and seed()['rect']!=old,{'seed':seed(),'vase':vase()}
  page.mouse.up();wait(25);result['before']={'flower':seed(),'vase':vase()};progress('vase-containing-flower',result=result)
  page.screenshot(path=str(ROOT/f'local/marble-vase-flower-{runtime}-use.png'))
  page.reload();page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=600)
  current=native(page,AREA)
  if current!='Back Yard':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard')
  wait(20);clear_case()
  assert vase()['id']==result['vaseId']and seed()['host']==vase()['hostToken'],{'seed':seed(),'vase':vase()}
  assert seed()['seed']==0 and not seed()['live']and not seed()['held'],seed()
  old=seed()['rect'];pickup_vase();move(650,640);wait(8)
  assert seed()['host']==vase()['hostToken']and seed()['rect']!=old,{'seed':seed(),'vase':vase()}
  page.mouse.up();wait(20);result['restored']={'flower':seed(),'vase':vase()};progress('vase-flower-refresh-accepted',result=result)
  request_close(page)
  until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  for owner in ['watchers','windows','display','graphics']:assert all(v==0 for v in closed[owner].values()),closed
  assert closed['mixers']==0 and not any(closed['messages'].values()),closed
  assert not errors,errors;result['closed']=closed;progress('vase-flower-accepted',result=result)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'vase-flower-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state(),'vase':native(page,VASE_STATE)}),flush=True);page.screenshot(path=str(ROOT/f'local/marble-vase-flower-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--resume-grown',action='store_true',help='Reload this test profile checkpoint from a previous naturally grown flower');args=parser.parse_args()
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
  print(json.dumps({'stage':'flower-candidate-provenance','manifestSha256':hashlib.sha256((DEFAULT_DESTINATION/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime,args.resume_grown)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
