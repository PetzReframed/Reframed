"""Verify Wild West pump passage, foreground order, and real right-button drops.

Uses a male cat built for the run in a fresh profile. Controlled native Goal34
sets a target beyond the pump after a real drop on valid floor; original walking executes.
Case movement and pet drops use real mouse input. No user profile is touched.
"""
import sys,pathlib,json,threading,time,hashlib,argparse
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.built_pets import pet_id
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_carrying import SCRUFF
from tests.petz.check_browser_native_snow_decoration import close_observed
parser=argparse.ArgumentParser(description=__doc__.split('\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='main');parser.add_argument('--out',type=pathlib.Path);parser.add_argument('--scenario',choices=['all','walk','drops','lower'],default='all');args=parser.parse_args();RUNTIME=args.runtime
OUT=args.out or ROOT/('local/wild-west-pump-drop/final-'+RUNTIME);OUT.mkdir(parents=True,exist_ok=True)
INSTALL=r'''async R=>{const {world:w,heap:h,manager:m}=R.owners,{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createNativePetState10}=await import('/petz/native-pet-state10.js'),{createNativeFrameConstraints}=await import('/petz/native-frame-constraints.js'),{createNativeWorldSceneOrder}=await import('/petz/native-world-scene-order.js'),{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js'),api=createNativePetState10(w),constraints=createNativeFrameConstraints(w),original=w.dispatchWorldSpriteUpdateTask;
const pet=()=>m.actors.slice(0,m.actorCount).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&(a.execution.field3694&65535)===PET_ID);
const rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];},ref=a=>a?{token:h.token(a),rect:rect(a),rva:a.execution.field0?.rva??null,paintIndex:a.execution.field3b74,depth:a.execution.field3b6c,relative:h.token(a.execution.field3b88),relativeMode:a.execution.field3b8c}:null;
const read=()=>{const a=pet(),pump=w.global66a820.fieldc88,props={pump:ref(pump),handle:ref(pump.execution.field3c60),trough:ref(pump.execution.field3c64),water:ref(pump.execution.field3c68)};if(!a)return{tick:R.snapshot().tick,pet:null,props};const s=a.execution,c=api.invoke(a,s.field0,0x34,{}),f=a.fudgers['0xb38'];return{tick:R.snapshot().tick,pet:{token:h.token(a),paintIndex:s.field3b74,depth:s.field3b6c,depthMode:s.field3c10,groundBase:s.field3c0c,groundOffset:createNativeWorldSceneOrder(w).groundOffset(a),relative:h.token(s.field3b88),rect:rect(a),center:[c.field0,c.field4],feet:[6,7,8,9].map(k=>{const ball=constraints.invoke(a,s.field0,0xe8,k),pt=constraints.invoke(a,s.field0,0xf8,ball);return{key:k,ball,x:pt.x,y:pt.y,floor:createNativePetRestoredAdmission(w).floor(w.global66a820,w.global66a820.field0,{field0:pt.x,field4:pt.y})};}),field4968:s.field4968,frameMask:s.field3068,state:s.field3d04,action:s.field302c,next:s.field3030,frame:s.field31b8,held:s.field3c38===w.global66a338,inArea:s.field3b58?.fieldc===w.global66a820,support:ref(s.field3b7c.fieldc),supportType:s.field3b8c,target:[s.field3cc4,s.field3cc8],floor:createNativePetRestoredAdmission(w).floor(w.global66a820,w.global66a820.field0,c),vertical:[f.field0,f.field4,f.field8,f.field10,f.field14,f.field18]},props};};
const constrain=w.constrainFrameUpdateRect;w.pumpProbe={read,trace:[],constraints:[],constraintHook:typeof constrain==='function',restore(){w.dispatchWorldSpriteUpdateTask=original;if(constrain)w.constrainFrameUpdateRect=constrain;}};if(constrain)w.constrainFrameUpdateRect=function(a,context,...args){const selected=a===pet(),before=selected?{...context.drawRect}:null,result=constrain.call(this,a,context,...args);if(selected&&w.pumpProbe.constraints.length<1000)w.pumpProbe.constraints.push({tick:R.snapshot().tick,before,after:{...context.drawRect},sample:read()});return result;};w.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const selected=actor===pet();if(selected&&w.pumpProbe.trace.length<3000)w.pumpProbe.trace.push({phase,edge:'before',...read()});const value=yield* original.call(this,actor,receiver,phase,...args);if(selected&&w.pumpProbe.trace.length<3000)w.pumpProbe.trace.push({phase,edge:'after',...read()});return value;};return read();}'''
READ='R=>R.owners.world.pumpProbe.read()'
POINT="(R,C,G,p)=>{const c=R.owners.windows.clientElement(R.owners.world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+p[0]*r.width/c.clientWidth,y:r.top+p[1]*r.height/c.clientHeight};}"
# The cat is built for the run; the observers find it by the ID its file holds, which the page keeps at import.
petpath=soak.build_session_pets(['maleCat'],OUT/'pets')[0]['file'];PET_ID=pet_id(petpath);INSTALL=INSTALL.replace('===PET_ID','==='+str(PET_ID));assert 'PET_ID' not in INSTALL
files=sorted((ROOT/'web').rglob('*.js'))+[petpath,pathlib.Path(__file__)];pin=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files};pins=pin();evidence={};session=None
def save(stage,**kw):
 evidence.update(kw);(OUT/'evidence.json').write_text(json.dumps(evidence,indent=2));print(json.dumps({'stage':stage,**kw}),flush=True)
def capture_paused(name):
 # Invoke the same Debug controller as the UI without menu-navigation delay.
 running=native(page,'R=>R.debugOptions.status().running')
 if running:native(page,'R=>R.debugOptions.pause()')
 row=native(page,READ);page.screenshot(path=str(OUT/(name+'.png')));save(name,**{name+'Snapshot':row})
 if running:native(page,'R=>R.debugOptions.resume()');session.rest()
 return row

def pickup():
 # Queue the real click against a stationary pose. Resume drains posted input
 # before the next scheduled timer; Debug.step alone dispatches only a timer.
 for attempt in range(12):
  attempted=False;native(page,'R=>R.debugOptions.pause()')
  try:
   point=native(page,SCRUFF)
   case_state=native(page,case_js);sample=native(page,READ);case=case_state['rect'];corner=native(page,POINT,case[:2]);opposite=native(page,POINT,case[2:]);covered=point and not point.get('missing') and sample['pet'] and case_state['paintIndex']>sample['pet']['paintIndex'] and corner['x']<=point['x']<opposite['x'] and corner['y']<=point['y']<opposite['y']
   save('pickup-attempt',pickupAttempt={'attempt':attempt+1,'point':point,'caseAbovePet':bool(covered),'caseIndex':case_state['paintIndex'],'petIndex':sample['pet']['paintIndex'] if sample['pet'] else None})
   if point and not point.get('missing') and not covered:
    page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');attempted=True
  finally:native(page,'R=>R.debugOptions.resume()')
  if attempted:
   session.wait(4);held=native(page,READ)
   if held['pet'] and held['pet']['held']:return point,held
   page.mouse.up(button='right')
  session.rest();session.wait(6)
 raise AssertionError({'pickupAttempts':12,'last':native(page,READ)})

base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':60,'frameInterpolation':'pose'})
class Handler(base):
 def log_message(self,*args):pass
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   session=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',RUNTIME,[petpath.name],lambda x:print(x,flush=True));page=session.page
   if native(page,AREA)!='Family Room':travel(page,session.poll,session.tick,'global66ab54',0x3ca4,'Family Room')
   admit_native_case_pet(page,session.poll,PET_ID)
   travel(page,session.poll,session.tick,'global66ab54',0x3ca4,'Wild West')
   from tests.petz.check_browser_native_options import open_general,close_general,control,DIALOG
   open_general(page);page.locator(DIALOG).get_by_label('Presentation FPS',exact=True).select_option('60');assert page.locator(DIALOG).get_by_label('Presentation FPS',exact=True).input_value()=='60';close_general(page);page.locator(DIALOG).wait_for(state='detached')
   initial=native(page,INSTALL);save('entered',initial=initial);
   floor_columns=native(page,"async R=>{const {createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js'),w=R.owners.world,a=w.global66a820,api=createNativePetRestoredAdmission(w);return Array.from({length:28},(_,i)=>[96+i*8,api.floor(a,a.field0,{field0:96+i*8,field4:450})]);}");assert all(y==344 for x,y in floor_columns),floor_columns;save('floor-columns',floorColumns=floor_columns);page.screenshot(path=str(OUT/'initial.png'))
   case_js="R=>{const{world:w,heap:h}=R.owners,a=w.global66ab54,s=a.execution,b=h.bytes(a,0x3bb0,16),d=new DataView(b.buffer,b.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===w.global66a338,paintIndex:s.field3b74};}"
   case=native(page,case_js);handle=case['handle'];pt=native(page,POINT,[(handle[0]+handle[2])/2,(handle[1]+handle[3])/2]);page.mouse.move(pt['x'],pt['y']);page.mouse.down();session.wait(3);assert native(page,case_js)['held']
   page.mouse.move(pt['x']+580,pt['y']-40,steps=20);session.wait(4);page.mouse.up();session.rest();session.wait(4);moved=native(page,case_js);assert moved['rect'][0]>400,moved;save('case-moved',caseBefore=case,caseAfter=moved)
   for target_name in (['behind'] if args.scenario in ['all','walk'] else []):
    until=time.monotonic()+60
    while time.monotonic()<until:
     row=native(page,READ)
     if row['pet'] and row['pet']['inArea'] and row['pet']['state'] not in [13,15,16]:
      point=native(page,SCRUFF)
      if point and not point.get('missing'):break
     if row['pet'] is None:admit_native_case_pet(page,session.poll,PET_ID)
     session.rest();page.wait_for_timeout(100)
    assert row['pet'] and row['pet']['inArea'],row
    for setup_attempt in range(3):
     # Establish normal depth/ground bookkeeping through actual pickup and release.
     point,held=pickup()
     for _ in range(4):
      held=native(page,READ);center=held['pet']['center'];from_page=native(page,POINT,center);to_page=native(page,POINT,[380,350-setup_attempt*60]);point={'x':point['x']+to_page['x']-from_page['x'],'y':point['y']+to_page['y']-from_page['y']};page.mouse.move(point['x'],point['y'],steps=8);session.wait(4)
     setup_held=native(page,READ);page.mouse.up(button='right');session.rest();release_tick=session.tick()
     while session.tick()-release_tick<80:
      session.wait(1);setup_settled=native(page,READ)
      if setup_settled['pet'] and not setup_settled['pet']['held'] and setup_settled['pet']['state'] not in [9,10]:break
     assert setup_settled['pet'] and not setup_settled['pet']['held'] and setup_settled['pet']['state'] not in [9,10],setup_settled
     save('walk-public-drop',walkSetupHeld=setup_held,walkSetupSettled=setup_settled)
     q=setup_settled['pet'];pump=setup_settled['props']['pump'];
     if q['rect'][3]+q['groundOffset']+q['depth']<=pump['rect'][3]+pump['depth']-100:break
    assert q['rect'][3]+q['groundOffset']+q['depth']<=pump['rect'][3]+pump['depth']-100, {'walkSetupDepthMarginMissing':setup_settled}
    native(page,'R=>R.debugOptions.pause()')
    walk_y=450
    setup=native(page,"""async (R,C,G,y)=>{const {world:w,heap:h,manager:m}=R.owners,{createNativePetGoalNotification}=await import('/petz/native-pet-goal-notification.js'),{createNativeGoalTokens}=await import('/petz/native-petting-cleanup.js'),{createNativeGoalInsertion}=await import('/petz/native-goal-insertion.js'),{createNativeReferenceLink}=await import('/petz/native-reference-link.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeAlpoDrawPoint}=await import('/petz/native-alpo-draw-point.js');const a=m.actors.slice(0,m.actorCount).find(a=>a&&(a.execution.field3694&65535)===PET_ID),prior=w.pumpProbe.read();createNativeAlpoDrawPoint(a.execution.field4aec,w).setDrawPoint({},60,y);const raw=h.registerStackStorage(new Uint8Array(320)),notify=createNativePetGoalNotification(w),goal=notify.projectGoal(createNativeHeapRecordViews(h,raw),0),links=createNativeReferenceLink(w);createNativeGoalTokens(a,w).constructGoal(goal);try{goal.field4=34;goal.field38=99;goal.field28=a.execution.field3e04;links.assign(goal.field8,a.execution.field4aec);links.assign(goal.field18,w.global66acf8);createNativeGoalInsertion(a,w).addGoal(a.execution.field3d50,goal);}finally{notify.destroyGoal(goal);h.releaseStackStorage(raw);}w.pumpProbe.trace=[];w.pumpProbe.constraints=[];return{prior,positioned:w.pumpProbe.read(),goal:a.execution.field3d50.field14[0].field4,priority:a.execution.field3d50.field14[0].field38,target:[60,y]};}""".replace('===PET_ID','==='+str(PET_ID)),walk_y)
    assert setup['goal']==34,setup
    save('controlled-native-walk',setup=setup);page.screenshot(path=str(OUT/(target_name+'-before.png')))
    start=native(page,READ)['tick'];middle=None
    for walk_step in range(100):
     native(page,'R=>R.debugOptions.step()')
     row=native(page,READ)
     jump=native(page,"R=>R.owners.world.pumpProbe.constraints.find(x=>!x.sample.pet.held&&x.after.top-x.before.top>80)??null")
     if jump:save('unexpected-clamp',firstClamp=jump);raise AssertionError(jump)
     if row['pet'] and row['pet']['center'][0]<240 and row['pet']['rect'][3]+row['pet']['groundOffset']+row['pet']['depth']<row['props']['pump']['rect'][3]+row['props']['pump']['depth']-40 and row['pet']['rect'][2]>row['props']['pump']['rect'][0] and row['pet']['rect'][0]<row['props']['pump']['rect'][2] and row['pet']['rect'][3]>row['props']['pump']['rect'][1] and middle is None:
      row=capture_paused(target_name+'-overlap');q=row['pet'];pump=row['props']['pump'];
      if not(q and q['rect'][2]>81 and q['rect'][0]<329 and q['rect'][3]>385 and q['rect'][3]+q['groundOffset']+q['depth']<pump['rect'][3]+pump['depth']):continue
      middle=row;orders=[v['paintIndex'] for v in row['props'].values()];assert all(row['pet']['paintIndex']<i for i in orders),{'passage':target_name,'pet':row['pet'],'props':row['props']};save(target_name+'-overlap',**{target_name+'Overlap':row})
     if row['pet'] and row['pet']['center'][0]<100:break
    assert middle is not None,{'crossingMissing':row}
    final=native(page,READ);trace=native(page,'R=>R.owners.world.pumpProbe.trace');(OUT/(target_name+'-trace.json')).write_text(json.dumps(trace,indent=2));(OUT/(target_name+'-constraints.json')).write_text(json.dumps(native(page,'R=>({hook:R.owners.world.pumpProbe.constraintHook,rows:R.owners.world.pumpProbe.constraints})'),indent=2));page.screenshot(path=str(OUT/(target_name+'-after.png')));save('observed-'+target_name,**{target_name+'Final':final})
    assert native(page,'R=>R.owners.world.pumpProbe.constraintHook'), 'missing native constraint hook'
    corrections=native(page,'R=>R.owners.world.pumpProbe.constraints.map(x=>x.after.top-x.before.top)');assert corrections, 'no native constraints observed'
    assert max(corrections,default=0)==0,corrections
    save(target_name+'-corrections',**{target_name+'MaxDownCorrection':max(corrections,default=0)})
    native(page,'R=>R.debugOptions.resume()');session.rest()
   for target_name in ([] if args.scenario=='walk' else ['trough'] if args.scenario=='lower' else ['pump','trough']):
    until=time.monotonic()+60
    while time.monotonic()<until:
     row=native(page,READ)
     if row['pet'] and row['pet']['inArea'] and row['pet']['state'] not in [13,15,16]:
      point=native(page,SCRUFF)
      if point and not point.get('missing'):break
     if row['pet'] is None:admit_native_case_pet(page,session.poll,PET_ID)
     session.rest();page.wait_for_timeout(100)
    assert row['pet'] and row['pet']['inArea'],row
    assert point and not point.get('missing'),{'point':point,'state':row}
    native(page,'R=>{R.owners.world.pumpProbe.trace=[];R.owners.world.pumpProbe.constraints=[];}')
    point,held=pickup()
    bounds=held['props'][target_name]['rect'];target=[(bounds[0]+bounds[2])/2,bounds[1]-35]
    for _ in range(4):
     held=native(page,READ);center=held['pet']['center'];from_page=native(page,POINT,center);to_page=native(page,POINT,target);point={'x':point['x']+to_page['x']-from_page['x'],'y':point['y']+to_page['y']-from_page['y']};page.mouse.move(point['x'],point['y'],steps=8);session.wait(4)
    if target_name=='pump':
     # Original ledge admission uses foot8, not the animated body centre.
     for _ in range(6):
      held=native(page,READ);foot=next(x for x in held['pet']['feet'] if x['key']==8);front_foot=next(x for x in held['pet']['feet'] if x['key']==6)
      if 55<foot['x']<320 and 55<front_foot['x']<320 and 230<foot['y']<=360:break
      from_page=native(page,POINT,[foot['x'],foot['y']]);to_page=native(page,POINT,[205,330]);point={'x':point['x']+to_page['x']-from_page['x'],'y':point['y']+to_page['y']-from_page['y']};page.mouse.move(point['x'],point['y'],steps=6);session.wait(4)
     held=native(page,READ);foot=next(x for x in held['pet']['feet'] if x['key']==8);assert 55<foot['x']<320 and 230<foot['y']<380,{'pumpLedgeSetupMissing':held}
    page.screenshot(path=str(OUT/(target_name+'-held.png')));held=native(page,READ);page.mouse.up(button='right');session.rest();assert all(held['pet']['paintIndex']>v['paintIndex'] for v in held['props'].values()),{'heldPaintOrder':held};save('released-'+target_name,**{target_name+'Held':held})
    start=session.tick();settle_capture=None;autonomous_ledge_capture=None
    while session.tick()-start<100:
     session.wait(2);sample=native(page,READ)
     if target_name!='pump' and sample['pet'] and sample['pet']['state']==48 and sample['pet']['field4968'] and autonomous_ledge_capture is None:
      autonomous_ledge_capture=capture_paused(target_name+'-autonomous-ledge');save('autonomous-ledge',autonomousLedge=autonomous_ledge_capture)
     if target_name=='pump' and settle_capture and sample['tick']-settle_capture['tick']>=20:break
     if sample['pet'] and not sample['pet']['held'] and (sample['pet']['state']==48 if target_name=='pump' else sample['pet']['state'] not in [9,10]) and (target_name!='trough' or (sample['pet']['rect'][3]>650 and sample['pet']['rect'][0]<329 and sample['pet']['rect'][2]>81 and sample['pet']['rect'][1]<690)) and settle_capture is None:
      settle_capture=capture_paused(target_name+'-settled');save('settled-'+target_name,**{target_name+'Settled':settle_capture})
    final=native(page,READ);trace=native(page,'R=>R.owners.world.pumpProbe.trace');(OUT/(target_name+'-trace.json')).write_text(json.dumps(trace,indent=2));(OUT/(target_name+'-constraints.json')).write_text(json.dumps(native(page,'R=>({hook:R.owners.world.pumpProbe.constraintHook,rows:R.owners.world.pumpProbe.constraints})'),indent=2));page.screenshot(path=str(OUT/(target_name+'-after.png')));save('observed-'+target_name,**{target_name+'Final':final})
    drop_corrections=[x['after']['top']-x['before']['top'] for x in native(page,'R=>R.owners.world.pumpProbe.constraints') if not x['sample']['pet']['held']];assert max(drop_corrections,default=0)<80,drop_corrections
    save(target_name+'-drop-corrections',**{target_name+'MaxDownCorrection':max(drop_corrections,default=0)})
    supported=[x for x in trace if x.get('pet') and x['pet']['state']==48 and x['pet']['field4968'] and x['phase']==8 and x['edge']=='after']
    for previous,current in zip(supported,supported[1:]):
     if current['tick']-previous['tick']<=2 and current['pet']['rect'][2]>81 and current['pet']['rect'][0]<329 and current['pet']['rect'][3]>385:
      assert all(current['pet']['paintIndex']>v['paintIndex'] for v in current['props'].values()), {'supportedLedgePaintOrder':current,'drop':target_name}
    if target_name=='pump':
     ledge=[x for x in trace if x.get('pet') and x['pet']['state']==48 and x['phase']==8 and x['edge']=='after'];assert ledge, 'high drop never acquired pump ledge'
     stable=ledge[-1];assert all(stable['pet']['paintIndex']>v['paintIndex'] for v in stable['props'].values()),{'ledgePaintOrder':stable}
    if target_name=='trough':
     assert settle_capture is not None and settle_capture['pet']['rect'][3]>650 and settle_capture['pet']['rect'][0]<329 and settle_capture['pet']['rect'][2]>81 and settle_capture['pet']['rect'][1]<690, {'foregroundOverlapScreenshotMissing':settle_capture}
     foreground=[x for x in trace if x.get('pet') and x['pet']['rect'][3]>650 and x['pet']['rect'][0]<329 and x['pet']['rect'][2]>81 and x['pet']['rect'][1]<690 and x['pet']['state'] not in [9,10] and not x['pet']['held'] and x['phase']==8 and x['edge']=='after'];assert foreground, 'foreground drop never settled in front'
     stable=foreground[0];assert all(stable['pet']['paintIndex']>v['paintIndex'] for v in stable['props'].values()),{'frontPaintOrder':stable}
   native(page,'R=>R.owners.world.pumpProbe.restore()');close_observed(page,session.poll,lambda value:save('closed',closed=value));save('completed',status='completed')
  except BaseException as error:
   save('failed',error=repr(error))
   if session:
    try:
     failure_trace=native(page,'R=>({trace:R.owners.world.pumpProbe?.trace??[],constraints:R.owners.world.pumpProbe?.constraints??[]})');(OUT/'failure-trace.json').write_text(json.dumps(failure_trace,indent=2))
    except BaseException:pass
   if session:
    try:page.mouse.up(button='right');native(page,'R=>R.owners.world.pumpProbe?.restore()');page.screenshot(path=str(OUT/'failure.png'));close_observed(page,session.poll,lambda value:save('failure-closed',closed=value))
    except BaseException as close_error:save('close-error',closeError=repr(close_error))
   raise
  finally:
   if session:session.close()
   browser.close()
finally:
 server.shutdown();server.server_close();after=pin();(OUT/'pins.json').write_text(json.dumps({'before':pins,'after':after,'unchanged':pins==after},indent=2))
