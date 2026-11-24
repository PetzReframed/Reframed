"""Real right-button pet releases preserve the scruff position over the floor.
Uses a fresh browser profile and free local server; supplied .pet files are read-only.
Observe native post-update geometry without replacing input, motion or state selection.
"""
import argparse,sys,json,threading,time,hashlib,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))

def first_settled(trace):
 """First native update after the drop, before later autonomous movement."""
 dropped=False
 for row in trace:
  if row is None:continue
  if row['state']==10:dropped=True
  elif dropped and row['state']!=9 and not row['held']:return row
 raise AssertionError('No settled native update after State10')

from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_carrying import ACTOR,SCRUFF
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_application_context import native,wait_native
from tests.petz.built_pets import build_pets
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--runtime',choices=['main','worker'],required=True)
parser.add_argument('--room',choices=['Family Room','Back Yard','Kitchen'],default='Family Room')
parser.add_argument('--fps',type=int,choices=[20,40,60],default=60)
parser.add_argument('--pets',type=Path,nargs='+',help='pet files to drop, one session each; without it the test boar and buck are built for the run')
parser.add_argument('--force-feet-eligible',action='store_true',help='Fixture-only State10 trait5=0; normal dispatch and action selection remain native')
parser.add_argument('--upper-fraction',type=float,default=.25)
parser.add_argument('--state10-variant',choices=['production','pre-ground-guard'],default='production')
parser.add_argument('--out',type=Path,default=ROOT/'local/pet-drop-position')
args=parser.parse_args()
assert 0<args.upper_fraction<.5
OUT=args.out/args.runtime/args.room.lower().replace(' ','-');OUT.mkdir(parents=True,exist_ok=True)
# Each built alone (tests/petz/test-pets.js); a pet's name is its file's.
if not args.pets:args.pets=[build_pets(OUT/'pets',role)[0]['file'] for role in ('boar','buck')]
FIND="const {world,manager,heap}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(a=>{try{const b=heap.bytes(a.execution.field4b64.field5bbb4.field8);return String.fromCharCode(...b.subarray(0,b.indexOf(0)))===name;}catch{return false;}});"
SCRUFF=SCRUFF.replace('async R=>','async (R,C,G,name)=>').replace(ACTOR,FIND)
SCRUFF=SCRUFF.replace("const {createNativePettingContact}=", "const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {createNativePettingContact}=").replace('if(!a)return null;', 'if(!a||!isNativeBreedVtable(a.execution.field0))return null;')
STATE="""async (R,C,G,name)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {createNativePetState10}=await import('/petz/native-pet-state10.js'),{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');"""+FIND+"""if(!a)return null;if(!isNativeBreedVtable(a.execution.field0))return{constructing:true,inCurrentArea:false,state:a.execution.field3d04};const s=a.execution,api=createNativePetState10(world),centre=api.invoke(a,s.field0,0x34,{}),floor=createNativePetRestoredAdmission(world).floor(world.global66a820,world.global66a820.field0,centre),r=[s.field140,s.field144,s.field148,s.field14c],client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect();return{state:a.stateMachine.field4,liveState:s.field3d04,inCurrentArea:s.field3b64===world.global66a820,caseSize:world.global66ab54.execution.field3c60,action:s.field4b30,held:s.field3c38===world.global66a338,rect:r,centre:[centre.field0,centre.field4],floor,above:floor-centre.field4,target:[s.field3cc4,s.field3cc8],flags:s.field39a8,velocity:s.field3bd0,dim:[client.clientWidth,client.clientHeight],page:[box.left,box.top,box.width/client.clientWidth,box.height/client.clientHeight]};}"""
STATE=STATE.replace('return{state:', "const raw=heap.bytes(a),dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),shell=world.getShlGlobals(),rel=api.invoke(a,s.field0,0x318,{},a),f=a.fudgers['0xb38'];const fudger=Object.fromEntries([0,4,8,0x10,0x14,0x18,0x1c,0x20,0x74].map(o=>[o.toString(16),f['field'+o.toString(16)]]));const scruffBall=api.invoke(a,s.field0,0xe8,2),scruff=api.invoke(a,s.field0,0xf8,{},scruffBall),bb=heap.bytes(s.field3080),bd=new DataView(bb.buffer,bb.byteOffset,bb.byteLength),scruffDiameter=(Math.imul((bd.getInt32(0x9218+scruffBall*4,true)+bd.getInt32(0x188+scruffBall*4,true))|0,s.field31f4)>>8);return{scruff:[scruff.field0,scruff.field4],scruffDiameter,activeAction:s.field302c,nextAction:s.field3030,scriptFrame:s.field31b8,decay:s.field3038,alignment:{active:dv.getUint8(0x2dc4),pending:dv.getUint8(0x2dc5),ball:dv.getInt32(0x2dc8,true),target:[dv.getInt32(0x2dcc,true),dv.getInt32(0x2dd0,true)],increments:[dv.getFloat32(0x2dd4,true),dv.getFloat32(0x2dd8,true)],accumulators:[dv.getFloat32(0x2ddc,true),dv.getFloat32(0x2de0,true)],elapsed:dv.getInt32(0x2de4,true),steps:dv.getInt32(0x2de8,true)},dimensions:[s.field3e04,s.field3e08],relative:[rel.field0,rel.field4],bottom:shell.field2b8,nearBottom:(shell.field2b8-rel.field4)<(s.field3e08<<2),mouseHistory:[[shell.field2f8,shell.field2fc],[shell.field300,shell.field304],[shell.field308,shell.field30c]],verticalFudger:fudger,nativeTick:shell.field368,state:")
READ_BODY=STATE[STATE.index(FIND):-1]
INSTALL="""async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {createNativePetState10}=await import('/petz/native-pet-state10.js'),{createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');const world=R.owners.world;world.dropRead=name=>{"""+READ_BODY+"""};const original=world.dispatchWorldSpriteUpdateTask;world.dropTrace=[];world.dropName=null;world.dropRestore=()=>{world.dispatchWorldSpriteUpdateTask=original;delete world.dropRead;delete world.dropRestore;};world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const value=yield* original.call(this,actor,receiver,phase,...args);if(phase===8&&world.dropName&&world.dropTrace.length<500){const s=actor.execution,b=R.owners.heap.bytes(s.field4b64?.field5bbb4?.field8??actor,0,0);try{const n=R.owners.heap.bytes(s.field4b64.field5bbb4.field8);if(String.fromCharCode(...n.subarray(0,n.indexOf(0)))===world.dropName)world.dropTrace.push(world.dropRead(world.dropName));}catch{}}return value;};}"""
# The observer delegates the original update untouched and only reads the selected pet.
INSTALL=INSTALL.replace("const s=actor.execution,b=R.owners.heap.bytes(s.field4b64?.field5bbb4?.field8??actor,0,0);", "const s=actor.execution;")

FORCE_FEET=r"""async R=>{
 const {createNativePetState10}=await import('/petz/native-pet-state10.js'),w=R.owners.world,h=R.owners.heap;
 const old=w.invokeNativeState10Virtual,had=Object.hasOwn(w,'invokeNativeState10Virtual'),restore=w.dropRestore;
 const delegate=createNativePetState10(new Proxy(w,{get(t,k){return k==='invokeNativeState10Virtual'?undefined:Reflect.get(t,k,t);}}));
 w.dropBranch=[];
 w.invokeNativeState10Virtual=(actor,table,slot,...parts)=>{
  let selected=false;try{const b=h.bytes(actor.execution.field4b64.field5bbb4.field8);selected=String.fromCharCode(...b.subarray(0,b.indexOf(0)))===w.dropName;}catch{}
  const normal=()=>old?old.call(w,actor,table,slot,...parts):delegate.invoke(actor,table,slot,...parts);
  if(selected&&slot===0x414&&parts[0]===actor&&parts[1]===5){const original=normal();w.dropBranch.push({kind:'trait5',original,value:0});return 0;}
  if(selected&&slot===0x8b8)w.dropBranch.push({kind:'action-request',action:parts[0]});
  return normal();
 };
 w.dropRestore=()=>{if(had)w.invokeNativeState10Virtual=old;else delete w.invokeNativeState10Virtual;delete w.dropBranch;restore();};
}"""
state10_source=ROOT/'web/petz/native-pet-state10.js'
served_state10=state10_source.read_bytes()
if args.state10_variant=='pre-ground-guard':
 original=served_state10.decode('utf-8')
 assert original.count('if(!nearGround&&!low(v(a,0x47c)))')==1
 # Isolated server snapshot: restore only the old branch condition, leaving
 # the inert computed nearGround value in place; never rewrite shared source.
 served_state10=original.replace('if(!nearGround&&!low(v(a,0x47c)))','if(!nearBottom&&!low(v(a,0x47c)))').encode('utf-8')
served_path=OUT/'native-pet-state10.served.js';served_path.write_bytes(served_state10)

base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':args.fps,'frameInterpolation':'pose'})
class Handler(base):
 def do_GET(self):
  if self.path.split('?',1)[0]=='/petz/native-pet-state10.js':
   self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(served_state10)));self.end_headers();self.wfile.write(served_state10);return
  return super().do_GET()
 def log_message(self,*args):pass
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
result={};paths=args.pets
pinned_paths=paths+[served_path]+[ROOT/'web'/('shared' if (ROOT/'web'/'shared'/n).is_file() else 'petz')/n for n in ['native-pet-state9.js','native-pet-state10.js','native-alpo-grabbed.js']]
pins={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in pinned_paths}
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   for path in paths:
    name=path.stem;soak.ADOPTED=path.parent;s=None;record={'runtime':args.runtime,'room':args.room,'fps':args.fps,'frameInterpolation':'pose','forceFeetEligible':args.force_feet_eligible,'state10Variant':args.state10_variant,'servedState10Sha256':hashlib.sha256(served_state10).hexdigest()};result[name]=record
    try:
     s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[path.name],lambda x:print(x,flush=True));page=s.page
     assert s.runtime==args.runtime
     if native(page,AREA)!=args.room:travel(page,s.poll,s.tick,'global66ab54',0x3ca4,args.room)
     def ready(until):
      s.rest();admissions=0;last=None
      while time.monotonic()<until:
       last=native(page,STATE,name)
       if last and last['inCurrentArea'] and last['state'] not in [13,15,16]:return last
       if last is None:
        if admissions>=3:break
        slot=native(page,soak.CASE_SLOT)
        if slot:
         page.mouse.move(slot['x'],slot['y']);page.mouse.down();s.wait(2);page.mouse.up()
         s.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=min(10,max(1,until-time.monotonic())))
         row=page.locator('[data-native-popup=true] [data-command-id]').filter(has_text=name)
         assert row.count()==1 and row.is_enabled(), {'admission':name,'matches':row.count()}
         row.click(timeout=10000);admissions+=1;s.rest()
         print(json.dumps({'stage':'readmitted','name':name,'attempt':admissions}),flush=True)
       s.wait(1)
      raise AssertionError({'admissionTimeout':name,'last':last,'admissions':admissions})
     record['initial']=ready(time.monotonic()+45)
     print(json.dumps({'stage':'ready','name':name,'state':record['initial']}),flush=True);native(page,INSTALL)
     if args.force_feet_eligible:native(page,FORCE_FEET)
     for label,fraction in [('upper',args.upper_fraction),('lower',.75)]:
      started=time.monotonic();held=None
      for attempt in range(25):
       current=native(page,STATE,name)
       if current is None or not current['inCurrentArea'] or current['state'] in [13,15,16]:ready(started+45)
       point=native(page,SCRUFF,name)
       if point and not point.get('missing'):
        page.mouse.move(point['x'],point['y']);page.mouse.down(button='right');s.wait(2);held=native(page,STATE,name)
        if held and held['held']:break
        page.mouse.up(button='right')
       if time.monotonic()-started>45:break
       s.wait(3)
      if not held or not held['held']:raise AssertionError({'grab':name,'state':held,'point':point})
      # Match actual held pet centre, compensating for each breed's real scruff grip.
      alignment=[];stable=0
      for correction in range(12):
       held=native(page,STATE,name);x=held['dim'][0]*.62;y=held['floor']+(held['dim'][1]-held['floor'])*fraction
       alignment.append({'held':held,'mouse':point,'target':[x,y]})
       tolerance=max(8,abs(held['scruffDiameter'])/2)
       stationary=len({tuple(p) for p in held['mouseHistory']})==1
       aligned=abs(held['centre'][0]-x)<=tolerance and abs(held['centre'][1]-y)<=tolerance
       stable=stable+1 if aligned and stationary else 0
       if stable>=2:break
       if aligned:
        s.wait(4)
        continue
       px=point['x']+(x-held['centre'][0])*held['page'][2];py=point['y']+(y-held['centre'][1])*held['page'][3]
       page.mouse.move(px,py,steps=12);point={'x':px,'y':py};s.wait(4)
      held=native(page,STATE,name);assert held['held'] and stable>=2, {'held':held,'alignment':alignment};page.screenshot(path=str(OUT/f'{name}-{label}-held.png'));held=native(page,STATE,name);tick=s.tick();native(page,'(R,C,G,name)=>{R.owners.world.dropTrace=[];if(R.owners.world.dropBranch)R.owners.world.dropBranch=[];R.owners.world.dropName=name;}',name);page.mouse.up(button='right');samples=[];until=time.monotonic()+45
      while time.monotonic()<until:
       s.wait(1);row=native(page,STATE,name);row['tick']=s.tick()-tick;samples.append(row)
       if row['state'] not in [9,10] and not row['held']:break
      trace=native(page,'R=>{const w=R.owners.world;w.dropName=null;return w.dropTrace;}')
      record[label]={'updateTrace':trace,'alignment':alignment,'stableSamples':stable,'mouse':point,'held':held,'samples':samples,'ticks':samples[-1]['tick'],'terminal':samples[-1]};page.screenshot(path=str(OUT/f'{name}-{label}-landed.png'));print(json.dumps({'stage':'drop','name':name,'height':label,'held':held,'ticks':samples[-1]['tick'],'terminal':samples[-1]}),flush=True)
      branch=native(page,'R=>R.owners.world.dropBranch??[]')
      record[label]['branch']=branch
      if args.force_feet_eligible:
       expected_action=0x7e if label=='upper' and args.state10_variant=='pre-ground-guard' else 0x7d
       assert any(r.get('kind')=='action-request' and r.get('action')==expected_action for r in branch), {'landingBranch':name,'height':label,'expected':expected_action,'branch':branch}
      dropped=[r for r in trace if r and r['state']==10]
      assert dropped, {'missingDroppedState':name,'height':label,'trace':trace}
      first=dropped[0];diameter=max(1,abs(held['scruffDiameter']))
      expected_anchor_y=held['mouseHistory'][0][1]+int(held['scruffDiameter']/2)
      # The first released scruff remains near the cursor's grip, within one
      # scruff diameter for pose motion; the old bug moved the whole body up.
      assert first['scruff'][1]>=expected_anchor_y-diameter, {'scruffJumpedUp':name,'height':label,'held':held,'first':first,'expectedAnchorY':expected_anchor_y}
      terminal=first_settled(trace)
      record[label]['polledTerminal']=record[label]['terminal']
      record[label]['terminal']=terminal
      assert terminal['state'] not in [9,10] and not terminal['held'], {'didNotSettle':name,'height':label,'terminal':terminal}
      body_height=max(held['rect'][3]-held['rect'][1],terminal['rect'][3]-terminal['rect'][1])
      # Compare the first settled pose, not the later Python poll: autonomous
      # movement can begin immediately after State10. A body-sized allowance
      # accommodates the normal change from hanging to the landing pose.
      displacement=terminal['centre'][1]-held['centre'][1]
      record[label]['landingDisplacement']=displacement
      assert displacement<=body_height*.75, {'fellAwayFromRelease':name,'height':label,'held':held,'terminal':terminal,'poseAllowance':body_height*.75}
      record[label]['checks']={'firstScruffY':first['scruff'][1],'expectedAnchorY':expected_anchor_y,'scruffDiameter':diameter,'landingPoseAllowance':body_height*.75}
      print(json.dumps({'stage':'drop-passed','name':name,'height':label,'firstSettled':terminal['centre'],'displacement':displacement,'scruffError':first['scruff'][1]-expected_anchor_y}),flush=True)
      s.rest()
     native(page,'R=>R.owners.world.dropRestore()')
     close_observed(page,s.poll,lambda x:record.update(closed=x));record['status']='passed'
    except BaseException as e:
     record['error']=repr(e);record['traceback']=traceback.format_exc();print(json.dumps({'stage':'failed','name':name,'error':repr(e)}),flush=True)
     if s:
      try:page.mouse.up(button='right');native(page,'R=>R.owners.world.dropRestore?.()');page.screenshot(path=str(OUT/f'{name}-failure.png'));close_observed(page,s.poll,lambda x:record.update(failureClosed=x))
      except BaseException as ce:record['closeError']=repr(ce)
    finally:
     if s:s.close()
     (OUT/'evidence.json').write_text(json.dumps(result,indent=2))
  finally:browser.close()
finally:
 server.shutdown();server.server_close();(OUT/'pins.json').write_text(json.dumps({'before':pins,'after':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in pins},'unchanged':all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==v for p,v in pins.items())},indent=2))


assert all(v.get('status')=='passed' for v in result.values()), 'See evidence.json for failed pet checks'
assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==v for p,v in pins.items()), 'Source pet changed'
