"""Every flower goes in the Marble Vase (port rule), with real input.

Production page, empty roster, isolated browser storage, the Back Yard. Hosts
Options is set to "No hosts" for the Back Yard and General Options to Mouse
Holes Closed: the host pet walks over the toys and takes the presses meant
for them, and a Mouse that runs into the Vase pushes it away. The
Cheat Options "Unlock supported toys" button supplies the Case rows. Real input
only: Case presses, drags, releases and the Back Yard's own Watering Can. Growth
uses the original timers and randomness. Two phases, each short enough for the
shared heavy lock:

  --phase plant  Each seed kind comes from its real box and is dropped in the
                 planting region and watered until it roots. The browser
                 profile is saved.
  --phase vase   The saved profile is reopened (an abrupt reload: the original
                 restore brings every rooted plant back live at stage 1). Each
                 is watered to full bloom, picked (which kills it, as in the
                 original) and released over the Vase mouth. A plant already
                 at full bloom is not watered: there SetRush (4a23f0) is the
                 lesser of 3 and the stages left, 0, so the can cannot rush
                 it (plants that stand close together are watered together,
                 and every plant blooms on its own timer). A pet over the
                 drop point answers the drop test (Alpo 4a7890) before the
                 Vase is asked, so a release waits until no pet covers the
                 mouth or the flower, and a flower that still lands on the
                 lawn is picked up and released again. The Flowers toy's
                 potted flower goes in too; a Catnip Plant is refused. For each
                 flower the held rectangle at release is recorded with the
                 original width rule's verdict (width < Vase width + 10). The
                 filled Vase is carried, the page is refreshed abruptly, every
                 flower must come back inside the same Vase, a second carry
                 moves them all, and Close must release every owner.

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,hashlib,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker,wait_native
from tests.petz.check_browser_native_options import start,menu,open_general,DIALOG
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
ROOT=Path(__file__).parents[2]
OUT=ROOT/'local/vase-flowers'
SEEDS=['Daisy Seeds','Tulip Seeds','Carnation Seeds','Rose Seeds','Violet Seeds','Exotic Seeds I','Exotic Seeds II','Sunflower Seeds']
BED=[(120+i*110,710)for i in range(len(SEEDS))] # Back Yard planting region (Area region 2)
VASE_AT=(560,560)
# Points of the Vase's body for a press, as fractions of its rectangle: the flowers standing in it cover its middle.
VASE_GRIP=((.5,.85),(.3,.8),(.7,.8),(.5,.95),(.15,.7),(.85,.7),(.2,.9),(.8,.9),(.35,.95),(.65,.95),(.1,.55),(.9,.55))
STATE=r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0,all=m.actors.slice(0,m.actorCount).filter(Boolean),kind=a=>nativeFamilyRoomToyKind(a.execution.field0),
 group=s=>s.field3c24?String.fromCharCode(...s.field3c24.field10).split('\0')[0]:null,
 row=a=>{const s=a.execution,k=kind(a);return{id:s.field3694&65535,token:tok(a),kind:k,module:s.field0.module?.container,rect:[s.field140,s.field144,s.field148,s.field14c],host:tok(s.field3b64),inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),group:group(s),...(k==='seed'?{seed:s.flag3c68&255,live:s.flag3c70&255,stage:s.field3c78,rush:s.field3c80}:{}),...(k==='wcan'?{pouring:s.flag3c68&255}:{}),...(k==='vase'?{hostToken:tok(s.field3430),mouth:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]}:{})};};
 return{tick:sh.field368,roster:w.global66aa04,cursor:[sh.field2f8,sh.field2fc],transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},toys:all.filter(a=>['seed','tbox','vase','bowl','wcan'].includes(kind(a))).map(row),
  pets:all.filter(a=>(isNativeBreedVtable(a.execution.field0)||a.stateMachine!==undefined)&&tok(a.execution.field3b64)===tok(w.global66a820)).map(a=>[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c])};}"""
CASE_STATE="""R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,holder:!!s.field3c38};}"""
# The visible Case cell of the row whose path ends with name, else null.
CASE_ROW=r"""async(R,C,G,name)=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world,heap}=R.owners,s=world.global66ab54.execution,rows=nativeLoadInfoRows(s.field3dc8);
 for(let i=0;i<s.field3e10;i++){const index=s.field3dfc*s.field3de4+i;if(index>=s.field3dcc)break;const r=rows[index],text=String.fromCharCode(...r.backing.subarray(0x202,0x202+260)).split('\0')[0];
  if(text.endsWith(name+'.toy')&&r.field308===0){const b=heap.bytes(s.field3e0c,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};}}
 return null;}"""
# The Case slider (button 7, rect +3ce4) and where a row lies along its ToyzA track.
NAV=r"""async(R,C,G,name)=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');const{world:w,heap:h}=R.owners,s=w.global66ab54.execution,rows=nativeLoadInfoRows(s.field3dc8),text=b=>String.fromCharCode(...b).split('\0')[0];let index=-1;for(let i=0;i<s.field3dcc;i++)if(text(rows[i].field202).endsWith(name+'.toy')&&rows[i].field308===0){index=i;break;}const f=createNativeFilmstripFrames(w),named={},frame={};f.namedRectangle(s.field3c24,named,'ToyzA');f.rectangle(s.field3c24,frame,s.field3c24.field112);const delta=s.field140-frame.field0,b=h.bytes(w.global66ab54,0x3ce4,16),d=new DataView(b.buffer,b.byteOffset,16);return{index,columns:s.field3dfc,max:s.field3e40,start:delta+named.field0+8,end:delta+named.field8-12,knob:[d.getInt32(0,true),d.getInt32(4,true),d.getInt32(8,true),d.getInt32(12,true)]};}"""
centre=lambda r:((r[0]+r[2])//2,(r[1]+r[3])//2)
# The first visible Case inventory cell (+3e0c): a caseable toy released there goes into the Case.
CASE_CELL=r"""R=>{const{world,heap}=R.owners,s=world.global66ab54.execution,b=heap.bytes(s.field3e0c,0,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}"""
PROFILE=OUT/'flowers-planted-profile.json'
MARKER=OUT/'flowers-planted.json'

from tests.petz.native_manual_close import request_close

def run(browser,origin,runtime,phase):
 options={}
 if phase=='vase':
  profile=json.loads(PROFILE.read_text());meta=json.loads(MARKER.read_text())
  for entry in profile['origins']:entry['origin']=origin
  options['storage_state']=profile
 context=browser.new_context(viewport={'width':1200,'height':900},**options);result={'runtime':runtime,'phase':phase,'scope':'empty-roster real player input on the production page','flowers':[]}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  state=lambda:native(page,STATE)
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
  def move(x,y,steps=8):
   t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def still():
   """Wait until the game's own cursor has rested for two of its updates: a release while it moves throws the toy."""
   for _ in range(60):
    a=state()
    while True:
     b=state()
     if b['tick']>=a['tick']+2:break
     page.wait_for_timeout(20)
    if b['cursor']==a['cursor']:return
  def drop(x,y):move(x,y);still();page.mouse.up();wait(10)
  def toy(token):
   found=[x for x in state()['toys']if x['token']==token];return found[0]if found else None
  def find(module,id):
   found=[x for x in state()['toys']if x['module']==module and x['id']==id];assert len(found)==1,{'module':module,'id':id,'toys':found};return found[0]
  def pickup(token,points=((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3),(.2,.6),(.8,.6),(.5,.15))):
   # A press goes to whatever lies on top. Each try reads the toy's rectangle again, takes first the points no
   # other toy covers, and waits while a pet covers the point.
   for turn in range(2):
    for fx,fy in points:
     s=state();l,t,r,b=next(x for x in s['toys']if x['token']==token)['rect'];x,y=l+(r-l)*fx,t+(b-t)*fy
     if turn==0 and any(k['rect'][0]<=x<k['rect'][2]and k['rect'][1]<=y<k['rect'][3]for k in s['toys']if k['token']!=token):continue
     clear_of_pets([(x,y)]);move(x,y);page.mouse.down();wait(3)
     if toy(token)['held']:return
     page.mouse.up();wait(3)
   raise AssertionError({'pickup':toy(token)})
  def clear_case():
   for _ in range(4):
    c=native(page,CASE_STATE)
    if c['rect'][3]<350:return
    hx,hy=centre(c['handle']);move(hx,hy);page.mouse.down();wait(3);assert native(page,CASE_STATE)['held']
    dx,dy=12-c['rect'][0],12-c['rect'][1]
    for step in range(1,11):move(hx+dx*step/10,hy+dy*step/10,1)
    page.mouse.up();wait(5);assert not native(page,CASE_STATE)['holder']
   assert native(page,CASE_STATE)['rect'][3]<350,native(page,CASE_STATE)
  def case_row(name):
   row=native(page,CASE_ROW,name)
   for _ in range(6):
    if row:return row
    nav=native(page,NAV,name);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(6):
     nav=native(page,NAV,name);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,name):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,name)
   if row:return row
   raise AssertionError({'case':native(page,NAV,name)})
  def from_case(name):
   before={x['token']for x in state()['toys']};row=case_row(name);clear_of_pets([(row['x'],row['y'])]);move(row['x'],row['y']);page.mouse.down();wait(3)
   made=[x for x in state()['toys']if x['token']not in before and x['module']=='Toyz/'+name+'.toy'and x['held']];assert len(made)==1,{'name':name,'made':made}
   return made[0]['token']
  def can():return next(x for x in state()['toys']if x['kind']=='wcan')
  def water(token):
   # A plant at full bloom needs no water and takes no rush: SetRush (4a23f0) is the lesser of 3 and the stages left.
   if toy(token)['stage']==0:return
   pickup(can()['token'])
   for _ in range(4):
    s=state();c=can();l,t,r,b=c['rect'];px=l+(r-l)//8;py=t+3*(b-t)//4;tx,ty=centre(toy(token)['rect']);hx,hy=s['cursor'];move(hx+tx-px,hy+ty-py,4)
   samples=[]
   for _ in range(8):wait(5);samples.append({'can':can()['pouring'],'rush':toy(token)['rush'],'stage':toy(token)['stage']})
   drop(1000,380)
   assert any(x['can']for x in samples)and(any(x['rush']>0 for x in samples)or samples[-1]['stage']==0),samples # rushed, or it bloomed as the can came
  def to_case(token):
   # Settle over the cell first: a release while the toy still moves fast skips every drop target.
   cell=native(page,CASE_CELL);move(*cell,10);wait(5);move(*cell,1);wait(5);page.mouse.up();wait(15);assert toy(token)is None,toy(token)
  def vase():return next(x for x in state()['toys']if x['kind']=='vase'and x['inArea'])
  def clear_of_pets(points):
   """Wait while a pet's rectangle covers one of the points."""
   for _ in range(120):
    if not any(p[0]-8<=x<p[2]+8 and p[1]-8<=y<p[3]+8 for p in state()['pets']for x,y in points):return
    wait(5)
  def into_vase(token,again=3):
   """Carry the held toy over the Vase mouth, settle, record the held geometry and release.
   again: how often a toy that landed on the lawn is picked up and released once more."""
   for attempt in range(again+1):
    for _ in range(3):
     mx,my=centre(vase()['mouth']);move(mx,my,10)
    held=toy(token);v=vase();assert held['held'],held
    clear_of_pets([centre(v['mouth']),centre(held['rect'])]);still()
    width=held['rect'][2]-held['rect'][0];vase_width=v['rect'][2]-v['rect'][0];pets=state()['pets']
    page.mouse.up();wait(12);after=toy(token);v=vase()
    row={'module':held['module'],'id':held['id'],'kind':held['kind'],'heldRect':held['rect'],'heldGroup':held['group'],'width':width,'vaseWidth':vase_width,
     'originalWidthRule':width<vase_width+10,'inside':after['host']==v['hostToken']and not after['held'],'after':after,'attempt':attempt,'pets':pets}
    if row['inside']or attempt==again or not after['inArea']:return row
    progress('flower-released-again',**row);pickup(token)
  def quiet_yard():
   # The Back Yard's host pet, a pig, walks over what this check presses and takes presses meant for the toys under it,
   # and a Mouse that runs into the Vase pushes it away. Hosts Options keeps hosts out of the Back Yard and General
   # Options closes the mouse holes (the original's own box, Shell +3ef); both choices are saved with the profile.
   menu(page,'^Hosts Options');panel=page.locator('[data-browser-options="hosts"]');panel.wait_for(state='visible')
   page.wait_for_function("()=>{const s=document.querySelector('[data-host-room=backYard]');return s&&!s.disabled}")
   panel.locator('[data-host-room="backYard"]').select_option('none');panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
   wait_native(page,"R=>R.owners.world.nativeHostOptions.get('backYard')==='none'")
   holes="R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3ef,1)[0]===1"
   if not native(page,holes):
    open_general(page);box=page.locator(DIALOG+' [data-native-control-id="1019"]');box.wait_for(state='visible');box.click()
    page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached');wait_native(page,holes)
  def back_yard():
   if native(page,AREA)!='Back Yard':
    current=native(page,AREA);travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Back Yard');wait(25)
  def reload():
   page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}",timeout=600)
   back_yard();clear_case()

  if phase=='plant':
   menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
   busy="()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
   poll(busy);panel.get_by_role('tab',name='Toys',exact=True).click();panel.get_by_role('button',name='Unlock supported toys',exact=True).click();poll(busy)
   assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
   quiet_yard();back_yard();assert state()['roster']==0 and not state()['pets'],state();clear_case()
   planted=[]
   for name,(x,y)in zip(SEEDS,BED):
    box=from_case(name);drop(520,540);seeds=[t for t in state()['toys']if t['kind']=='seed'and t['module']=='Toyz/'+name+'.toy'and not t['inArea']];assert seeds,state()['toys']
    seed=seeds[-1]['token'];pickup(seed);drop(x,y);assert toy(seed)['inArea']and toy(seed)['seed']==1,toy(seed)
    water(seed);planted.append(seed);progress('seed-planted',name=name,seed=toy(seed))
    pickup(box);to_case(box) # the empty box goes back; it hands out a fresh seed
   deadline=time.monotonic()+600
   while not all(toy(s)['live']for s in planted):
    assert time.monotonic()<deadline,[toy(s)for s in planted];wait(20)
   rooted=[toy(s)for s in planted];progress('seeds-rooted',seeds=rooted)
   context.storage_state(path=str(PROFILE));MARKER.write_text(json.dumps({'seeds':[(t['module'],t['id'])for t in rooted],'manifestSha256':hashlib.sha256((ROOT/'build/resources/petz/native-application/manifest.json').read_bytes()).hexdigest()}))
   print(json.dumps({'stage':'vase-flowers-planted','runtime':runtime,'seeds':[(t['module'],t['id'],t['stage'])for t in rooted]}),flush=True)
   return

  # Phase vase: the saved profile restores each rooted plant live at stage 1.
  assert meta['manifestSha256']==hashlib.sha256((ROOT/'build/resources/petz/native-application/manifest.json').read_bytes()).hexdigest(),'profile from another bundle'
  quiet_yard();back_yard();assert not state()['pets'],'a pet or a Mouse is in the Back Yard: run --phase plant again (its profile keeps hosts and mice out)';clear_case()
  plants=[find(m,i)['token']for m,i in meta['seeds']];assert all(toy(t)['live']and toy(t)['stage']<=1 for t in plants),[toy(t)for t in plants] # restored at stage 1; 0 once its timer has run out
  for t in plants:water(t)
  deadline=time.monotonic()+600
  while not all(toy(t)['stage']==0 for t in plants):
   assert time.monotonic()<deadline,[toy(t)for t in plants];wait(20)
  page.screenshot(path=str(OUT/f'flowers-{runtime}-bloom.png'))
  from_case('Marble Vase');drop(*VASE_AT);wait(20)
  for _ in range(3): # the Vase must stand where it was put, clear of the bed, where a plant over the mouth point can answer the drop first
   v=vase();cx,cy=centre(v['rect'])
   if abs(cx-VASE_AT[0])<=45 and abs(cy-VASE_AT[1])<=45:break
   pickup(v['token'],VASE_GRIP);drop(*VASE_AT);wait(20)
  v=vase();assert not v['held']and v['mouth'][2]>v['mouth'][0],v;result['vase']=v;progress('vase-placed',vase=v)
  for t in plants:
   pickup(t);f=toy(t);assert f['held']and f['seed']==0 and f['live']==0,f # picking a bloom kills it
   row=into_vase(t);result['flowers'].append(row);progress('flower-released',**row);assert row['inside'],row
  pot=from_case('Flowers');row=into_vase(pot);result['flowers'].append(row);progress('flower-released',**row);assert row['inside'],row
  catnip=from_case('Catnip Plant');row=into_vase(catnip,0);progress('catnip-released',**row);assert not row['inside']and row['after']['inArea'],row;result['catnip']=row
  pickup(catnip);to_case(catnip)
  wait(20);page.screenshot(path=str(OUT/f'flowers-{runtime}-in-vase.png'))
  v=vase();inside=[x for x in state()['toys']if x['host']==v['hostToken']];assert len(inside)==len(result['flowers']),inside
  old={x['token']:x['rect']for x in inside};pickup(v['token'],VASE_GRIP);move(VASE_AT[0]+180,VASE_AT[1]+20,10)
  carried=[x for x in state()['toys']if x['host']==v['hostToken']];assert len(carried)==len(inside)and all(x['rect']!=old[x['token']]for x in carried),carried
  drop(VASE_AT[0]+180,VASE_AT[1]+20);wait(20);before={'vase':vase(),'flowers':[x for x in state()['toys']if x['host']==vase()['hostToken']]};result['before']=before
  progress('vase-carried',vase=before['vase'],flowers=[(x['module'],x['id'],x['rect'])for x in before['flowers']])

  reload();wait(20);v=vase();assert v['id']==before['vase']['id'],{'before':before['vase'],'after':v}
  restored=[x for x in state()['toys']if x['host']==v['hostToken']]
  assert sorted((x['module'],x['id'])for x in restored)==sorted((x['module'],x['id'])for x in before['flowers']),{'before':before['flowers'],'restored':restored}
  assert all(x.get('live',0)==0 and not x['held']for x in restored),restored
  page.screenshot(path=str(OUT/f'flowers-{runtime}-restored.png'))
  old={x['token']:x['rect']for x in restored};pickup(v['token'],VASE_GRIP);move(*VASE_AT,10)
  carried=[x for x in state()['toys']if x['host']==v['hostToken']];assert len(carried)==len(restored)and all(x['rect']!=old[x['token']]for x in carried),carried
  drop(*VASE_AT);wait(20);result['restored']={'vase':vase(),'flowers':[(x['module'],x['id'],x['rect'],x['group'])for x in state()['toys']if x['host']==vase()['hostToken']]}
  progress('vase-flowers-restored',**result['restored'])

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
  assert not errors,errors;result['closed']=True
  (OUT/f'flowers-{runtime}.json').write_text(json.dumps(result,indent=1))
  print(json.dumps({'stage':'vase-flowers-accepted','runtime':runtime,'flowers':[(r['module'],r['width'],r['vaseWidth'],r['originalWidthRule'],r['inside'])for r in result['flowers']]}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'vase-flowers-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT),'state':state()}),flush=True);page.screenshot(path=str(OUT/f'flowers-{runtime}-{phase}-failure.png'))
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--phase',choices=['plant','vase'],required=True);args=parser.parse_args()
 OUT.mkdir(parents=True,exist_ok=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.phase)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
