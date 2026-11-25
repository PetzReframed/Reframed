"""Real Case acquisition, planting/watering/growth, abrupt refresh and Close for Exotic Seeds I/II.

Only the isolated resource inventory is extended. No actors, native flags,
traits, timers, growth stages or RNG results are injected. Empty roster avoids
pet interference; this checks player gardening, not autonomous pet behavior.

Build once with ``python -m tests.petz.prepare_native_legacy_exotic_seeds_candidate``.
The original P4 modules run as explicit compatible P5 Sprite_SBox/Sprite_Seed owners.
Run this module with ``--runtime main`` or ``--runtime worker``. Both modes
use a new temporary browser profile and a separate ephemeral HTTP server.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.prepare_native_legacy_exotic_seeds_candidate import served
ROOT=Path(__file__).parents[2]
NAMES=['Exotic Seeds I','Exotic Seeds II']
CASE_STATE="""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,holder:!!s.field3c38};}"""
STATE=r"""async R=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const {world:w,heap:h,manager:m,windows}=R.owners,a=w.global66a820,shell=w.getShlGlobals(),client=windows.clientElement(shell.field540),b=client.getBoundingClientRect(),cursor=w.global66a338,rect=s=>[s.field140,s.field144,s.field148,s.field14c],all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=x=>x?h.token(x):0;const row=x=>{const s=x.execution;return{token:tok(x),id:s.field3694&65535,module:s.field0.module?.container,rect:rect(s),inArea:tok(s.field3b64)===tok(a),held:tok(s.field3c38)===tok(cursor),frame:s.field3c24?.field112,...(nativeFamilyRoomToyKind(s.field0)==='seed'?{seed:s.flag3c68&255,live:s.flag3c70&255,stage:s.field3c78,percent:s.field3c7c,rush:s.field3c80,timer:s.field3c84,variety:s.field3c6c,group:String.fromCharCode(...s.field3c24.field10).split('\0')[0]}:{})};};const can=all.find(x=>nativeFamilyRoomToyKind(x.execution.field0)==='wcan'),k=w.global66ab54.execution;return{tick:shell.field368,roster:w.global66aa04,cursor:[shell.field2f8,shell.field2fc],case:rect(k),transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},can:can?{...row(can),pouring:can.execution.flag3c68&255}:null,boxes:all.filter(x=>nativeFamilyRoomToyKind(x.execution.field0)==='tbox').map(row),seeds:all.filter(x=>nativeFamilyRoomToyKind(x.execution.field0)==='seed').map(row)};}"""
NAV=r"""async(R,C,G,name)=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');const{world:w,heap:h}=R.owners,s=w.global66ab54.execution,rows=nativeLoadInfoRows(s.field3dc8),text=b=>String.fromCharCode(...b).split('\0')[0];let index=-1;for(let i=0;i<s.field3dcc;i++)if(text(rows[i].field202).endsWith(name)){index=i;break;}const f=createNativeFilmstripFrames(w),named={},frame={};f.namedRectangle(s.field3c24,named,'ToyzA');f.rectangle(s.field3c24,frame,s.field3c24.field112);const delta=s.field140-frame.field0,b=h.bytes(w.global66ab54,0x3ce4,16),d=new DataView(b.buffer,b.byteOffset,16);return{index,columns:s.field3dfc,row:s.field3de4,max:s.field3e40,start:delta+named.field0+8,end:delta+named.field8-12,knob:[d.getInt32(0,true),d.getInt32(4,true),d.getInt32(8,true),d.getInt32(12,true)]};}"""

from tests.petz.native_manual_close import request_close

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime,'scope':'empty-roster real player input; explicit P4-to-P5 compatible seed owners'}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  print(json.dumps({'stage':'exotic-started','runtime':runtime,'tick':tick()}),flush=True)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def pickup(which):
   # What is picked up may still be moving (a box dropped onto another toy slides off it, and a mouse or another
   # animal of the yard can push it), so its place is read again for every try, after it has been the same for two reads.
   for fx,fy in [(0.5,0.5),(0.4,0.7),(0.6,0.7),(0.3,0.5),(0.7,0.5),(0.5,0.8),(0.5,0.3)]:
    r=which()['rect']
    for _ in range(20):
     wait(2);again=which()['rect']
     if again==r:break
     r=again
    l,t,rr,b=r;move(l+(rr-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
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
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard');wait(25)
  assert state()['roster']==0 and state()['can'] and state()['can']['inArea'],state()
  clear_case()
  def case_row(name):
   row=native(page,CASE_ROW,name+'.toy')
   if row:return row
   for _ in range(3):
    nav=native(page,NAV,name+'.toy');assert nav['index']>=0,nav
    move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,name+'.toy');target=min(nav['max']-0.1,nav['index']//nav['columns']+0.5)
     # Keep holding until native input has consumed the final pointer position.
     move(nav['start']+(nav['end']-nav['start'])*target/nav['max'],centre(nav['knob'])[1],1);wait(5)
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
   assert any(x['seed']['rush']>0 or x['seed']['stage']==0 for x in samples),samples # SetRush is min(n,stage): a plant already rushed to maturity by a neighbour's pour keeps 0
   return samples
  grown=[]
  for ordinal,name in enumerate(NAMES):
   row=case_row(name);move(row['x'],row['y']);page.mouse.down();wait(3);drop(520,650)
   boxes=[x for x in state()['boxes']if x['module']==f'Toyz/{name}.toy'and x['inArea']];assert boxes,state()
   candidates=[x for x in state()['seeds']if x['module']==f'Toyz/{name}.toy'];assert candidates,state();seed_id=candidates[-1]['id']
   def seed():
    found=[x for x in state()['seeds']if x['module']==f'Toyz/{name}.toy'and x['id']==seed_id];assert len(found)==1,state();return found[0]
   pickup(seed);drop(180+ordinal*260,710);assert seed()['inArea'],seed();progress('exotic-extracted',name=name,seed=seed())
   first=water(seed);progress('exotic-watered',name=name,seed=seed());deadline=time.monotonic()+600
   while not seed()['live']:
    assert time.monotonic()<deadline,seed();wait(20)
   planted=seed();assert planted['seed']==0 and planted['stage']==2 and planted['percent']==0,planted;progress('exotic-rooted',name=name,seed=planted)
   second=water(seed);history=[];deadline=time.monotonic()+600
   while seed()['stage']>=planted['stage']:
    history.append(seed());assert time.monotonic()<deadline,history[-5:];wait(20)
   after=seed();assert after['live'] and after['stage']<planted['stage'],after
   grown.append(after);progress('exotic-grown',name=name,planted=planted,grown=after,waterSamples=len(first)+len(second))
  wait(10);result['grown']=grown;page.screenshot(path=str(ROOT/f'local/legacy-exotic-seeds-{runtime}-grown.png'))
  # Abrupt navigation, with no native room exit or Close beforehand.
  page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=300)
  # Empty-roster startup returns to the Adoption Center. Revisit through
  # the actual Go To command; the already restored room owners stay intact.
  current=native(page,AREA)
  if current!='Back Yard':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard')
  clear_case();wait(5);fresh=state();assert fresh['roster']==0
  for old in grown:
   restored=[s for s in fresh['seeds']if s['module']==old['module']and s['id']==old['id']and s['inArea']]
   assert len(restored)==1 and restored[0]['live'] and restored[0]['stage']==1 and restored[0]['percent']==50,{'old':old,'fresh':fresh}
  result['fresh']=fresh;progress('exotic-refresh-accepted',state=fresh)
  # Fresh readers restore plants at stage1. Water through actual input again,
  # then follow the final native transition and the packed-film group it selects.
  for old in grown:
   def restored_seed():
    found=[s for s in state()['seeds']if s['module']==old['module']and s['id']==old['id']and s['inArea']];assert len(found)==1,state();return found[0]
   if restored_seed()['stage']>0:water(restored_seed)
  deadline=time.monotonic()+600
  while True:
   mature=[s for s in state()['seeds']if any(s['module']==o['module']and s['id']==o['id']for o in grown)]
   if len(mature)==2 and all(s['stage']==0 and s['percent']==100 for s in mature):break
   assert time.monotonic()<deadline,mature;wait(20)
  wait(40);mature=[s for s in state()['seeds']if any(s['module']==o['module']and s['id']==o['id']for o in grown)]
  for s in mature:
   assert s['live']and s['stage']==0 and s['percent']==100 and s['rect'][2]>s['rect'][0]and s['rect'][3]>s['rect'][1],s
   # Growth gives BloomAA; the can watering a mature plant pushes Used (SetRush 4a23f0); an animal of the yard that uses
   # it (a visiting pig in one run) pushes Used and then Planted (SetUsed 4a2360).
   assert s['variety']==0 and s['group']in('BloomAA','UsedAA','PlantedAA'),s
  result['mature']=mature;progress('exotic-restored-maturity-accepted',seeds=mature)
  request_close(page)
  until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed;assert closed['stack']=={'frames':0,'bytes':0}and closed['audio']=={'interfaces':0,'comInitializations':0},closed
  assert not errors,errors;result['closed']=closed;progress('exotic-seeds-accepted',result=result)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'exotic-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(ROOT/f'local/legacy-exotic-seeds-{runtime}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 protected=[ROOT/'resources/petz/index.json'];hashes={str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in protected}
 bundle,overlays=served();base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True},application_bundle_root=bundle)
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   if self.path in overlays:self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8');return
   super().do_GET()
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  origin=f'http://127.0.0.1:{server.server_port}'
  with urlopen(origin+'/api/native-application/manifest.json')as r:assert json.load(r)==json.loads((bundle/'manifest.json').read_text())
  for path,data in overlays.items():
   with urlopen(origin+path)as r:assert r.read()==data,path
  print(json.dumps({'stage':'exotic-candidate-provenance','manifestSha256':hashlib.sha256((bundle/'manifest.json').read_bytes()).hexdigest(),'overlayHashes':{p:hashlib.sha256(b).hexdigest()for p,b in overlays.items()}}),flush=True)
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,origin,args.runtime)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close()
  assert hashes=={str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in protected},'Protected original Exotic Seeds sources changed'
  print(json.dumps({'stage':'exotic-protected-hashes','hashes':hashes}),flush=True)
if __name__=='__main__':main()
