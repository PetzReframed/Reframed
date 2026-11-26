import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {createNativeTraitMapping} from '../../web/petz/native-trait-mapping.js';
import {nativeGenomeValueAt} from '../../web/petz/native-genome-startup.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativePlanTrickPreWait} from '../../web/petz/native-plan-trick-pre-wait.js';
import {NATIVE_STARTUP_TRICK_TABLES} from '../../web/petz/native-pet-trick-selection.js';

const DOG={primaryPet:BUILT_PETS.maleDog};
const TRICK_PLANS=[99,100,101,102,104,105];
// +898 (57a2f0) tables by session: dogs (Pet +3ac8 = 1) use the normal or advanced set, cats the other set.
const SPECIES_TABLES={dog:[[0x652000,0x652028],[0x652050,0x652090],[0x652170,0x6521c0],[0x6521e8,0x652228],[0x652268,0x6522a8]],cat:[[0x6522e8],[0x652300],[0x652368],[0x6523a8],[0x6523e8]]};

// Trick training driven only by the Shell's mouse fields:
// - The player takes the treat out of a real Beef Treat Box. Its pickup sends Event 2
//   (treat, cursor); the pet's Pet+7d4 (EventTreat 5035a0) sees Dogginess (trait 16) = 100
//   and adds goal 102 (trainTricks) at priority 99 with (treat, cursor).
// - The treat is held still in front of the pet, below the Area floor line: above it the
//   pet's walk to the cursor waits in StateWaitBelowHorizon (State 8, 527af0) instead.
//   Plan 103 trickPreWait approaches the cursor and waits in phase 9. A shaken cursor
//   (4baa96) opens a session from the cursor's side; phase 9 captures it and phase 16 asks
//   Pet+894 for a row of the PetzInfo+50 trick table, which the goal then performs.
// - Penalty: at a later attempt of the same goal a new shake makes phase 9 call LearnTrick
//   (Pet+89c, 57a4a0) with 0: weight - 20, and an emptied row is replaced by +898 at 10.
// - Reward by drop: the treat released beside the pet sends Event 3, and HandleEvents
//   (500050..5000c1) calls LearnTrick(1) while goal 102 runs for that treat.
// - Reward by hand: at the next attempt the treat is brought to the pet's mouth (ball 10).
//   Phase 9 sees it within 10 and enters State 38 (phase 40), which eats it from the hand;
//   phase 44 then calls LearnTrick(1).
// - The learned table is saved and reloaded through the native save path.
function lesson({species,penalty=false,reward,boxName='Beef Treat Box'}){return async owners=>{
 const {context,world,heap,actor,descriptor,original,info,s,rect,step,settle,shell,provider,libraries,source}=owners;
 installNativeReproductionFixturePlatform(context,owners);
 // A lesson uses one pet. Retire the startup fixture's Alley cat through the
 // native deletion/save path, which also clears the saved pet's peer references.
 const petRegistry=world.global66a810,peers=heap.pointerWords(petRegistry.field4c).slice(0,petRegistry.field50).filter(a=>a&&a!==actor&&isNativeBreedVtable(a.execution.field0));
 assert.equal(peers.length,1,'one startup pet besides the pupil');
 const retire=createNativePetDestruction(world).deletePetTask(peers[0],1);let retiring=retire.next(),writes=0;
 while(!retiring.done){assert.ok(++writes<=12);assert.equal(retiring.value.kind,'write');const time=world.nextUnixTime();owners.filesystem.mountFile({path:'C:\\Petz5'+retiring.value.relativePath,bytes:retiring.value.bytes,stat:{mtime:time,ctime:time}});retiring=retire.next(true);}
 assert.throws(()=>heap.bytes(peers[0]),'startup pet has been freed');

 world.getNativeHostToyInitializationScratch??=(_host,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),registry=createNativeDownloadRegistry(world,heap);
 const root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:root+'\\Resource'});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
 {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>factory.castDownload(value,...rest)??(prior?prior.call(world,value,...rest):null);}
 if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
 for(const module of toys.modules.filter(m=>m.container===`Toyz/${boxName}.toy`)){const path='\\Resource\\'+module.container.replaceAll('/','\\');factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 settle(300);
 // EventTreat's gate: GetTraitValue2(self, 16), Dogginess, must be exactly 100. A dog's is; the cat built for the
 // lesson gets its personality base (+5bb84, trait 16) set to 100, as the cheat's Set trait does.
 if(species==='cat')nativeGenomeValueAt(heap.readPointer(info.field5bb84,4),32,16).field4=100;
 assert.equal(createNativeTraitMapping(actor,world).value(16,actor),100,'Dogginess is 100');
 const listening=()=>{const d=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x908);return d===null||d===0||d.flag17===0;};
 const idlePoint={x:shell.field2f8,y:shell.field2fc};
 step('ready',idlePoint,{});
 for(let wait=0;wait<900&&!listening();wait++)step(`listen${wait}`,idlePoint,{});
 assert.ok(listening(),'the pupil accepts events before treat pickup');
 // Place the box only after the pupil is ready. Keep its drawn contents clear
 // of both the current pet and the Case; the old fixed x depended on a peer greeting.
 const pupil=rect(),caseRight=world.global66ab54.execution.field148,edge=shell.field2ac.right;
 const boxX=Math.max(caseRight+20,pupil.right+120<edge?pupil.right+20:pupil.left-120);
 const placeArea=world.global66a820,boxFloor=createNativePetRestoredAdmission(world).floor(placeArea,placeArea.field0,{field0:boxX,field4:0}),boxY=Math.min(shell.field2ac.bottom-60,boxFloor+60);
 assert.ok(boxX>caseRight&&boxX<edge-30&&boxY>boxFloor&&boxY<shell.field2ac.bottom,'the initial box draw point is visible and below the floor line');
 const box=createNativeHostToyInitialization(world).initialize(world.global66a820,Uint8Array.from([...boxName].map(c=>c.charCodeAt(0)).concat(0)),0,{field0:boxX,field4:boxY});
 const host=box.execution.field3430,treat=heap.readPointer(host.field110,0),t=treat.execution;assert.equal(nativeFamilyRoomToyKind(t.field0),'treat');
 // The box can move under native physics after placement. Its child grab
 // rectangle is the 25-pixel opening (+228), not the rendered treat centre.
 const toyVirtual=createNativeToyUpdateVirtuals(world),opening=()=>{const r=toyVirtual(treat,t.field0,0x228);return[r.field0,r.field4,r.field8,r.fieldc];};
 const geometry=()=>[box.execution.field140,box.execution.field144,box.execution.field148,box.execution.field14c,...opening()].join(',');
 let stable=0,lastGeometry=geometry(),settled=0;
 for(;settled<180&&(stable<3||!listening());settled++){step(`boxSettle${settled}`,idlePoint,{});const next=geometry();stable=next===lastGeometry?stable+1:0;lastGeometry=next;}
 assert.ok(stable>=3&&listening(),'the box opening settles while the pupil accepts input');
 const [grabLeft,grabTop,grabRight,grabBottom]=opening();let point={x:(grabLeft+grabRight)>>1,y:(grabTop+grabBottom)>>1};const current=rect();
 context.diagnostic(JSON.stringify({placement:{boxX,boxY,boxFloor,settled,caseRight,pet:current,treatPoint:point,opening:opening()}}));
 assert.ok(point.x>caseRight&&point.x<edge&&point.y>0&&point.y<shell.field2ac.bottom,'the treat is inside the exposed play area');
 assert.ok(point.x<current.left||point.x>current.right||point.y<current.top||point.y>current.bottom,'the treat pickup point is clear of the pet');
 const describe=a=>{if(a===null||a===0)return null;const e=a.execution;return{token:heap.token(a),kind:nativeFamilyRoomToyKind(e.field0)||(isNativeBreedVtable(e.field0)?'pet':a===world.global66ab54?'case':'other'),table:e.field0.address,module:e.field0.module?.container,rect:[e.field140,e.field144,e.field148,e.field14c]};};
 const grabBytes=heap.bytes(treat,0x3bb0,16),grabView=new DataView(grabBytes.buffer,grabBytes.byteOffset,16),grab=()=>[0,4,8,12].map(o=>grabView.getInt32(o,true));
 const hits=[],dispatch=world.dispatchWorldSpriteUpdateTask;let inputStage='hover';
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){const before=[world.global66a098.fieldc,world.global66a088.fieldc];const result=yield*dispatch.call(this,a,receiver,phase,...rest);const after=[world.global66a098.fieldc,world.global66a088.fieldc];if(before.some((v,i)=>v!==after[i]))hits.push({stage:inputStage,phase,actor:describe(a),hover:describe(after[0]),held:describe(after[1])});return result;};
 try{step('hover',point,{});inputStage='take';step('take',point,{left:true});}
 finally{world.dispatchWorldSpriteUpdateTask=dispatch;context.diagnostic(JSON.stringify({pickup:{point,shell:[shell.field2f8,shell.field2fc],client:shell.field2ac,pet:describe(actor),case:describe(world.global66ab54),box:describe(box),treat:describe(treat),treatGrab:grab(),boxInner:[box.execution.field3c68,box.execution.field3c6c,box.execution.field3c70,box.execution.field3c74],held:describe(world.global66a088.fieldc),hits}}));}

 const cursor=world.global66a338;assert.ok(world.global66a088.fieldc===treat,'the cursor holds the treat');
 const goal=()=>s.field3d50.field14[0];
 assert.equal(goal().field4,102,'the treat pickup gives the pet goal 102 (trainTricks)');
 assert.equal(goal().field38,99);assert.ok(goal().field14===treat,'goal targets the held treat');assert.ok(goal().field24===cursor,'goal targets the cursor');
 // PetzInfo+50: 120 rows {plan, action, alternate, parameter, weight}; row = (kind*5+gesture)*3+index.
 const table=()=>{const b=heap.bytes(info,0x50,0x960),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:120},(_,r)=>[0,4,8,12,16].map(o=>d.getInt32(r*20+o,true)));};
 const rowOf=()=>(s.field3e24*5+s.field3e28)*3+s.field3e2c;
 const before=table(),log=[];
 const state=()=>{const g=goal();return{goal:g.field4,step:g.field3c,plan:g.field40?.field4,phase:g.field40?.field38,attempt:g.field134,session:cursor.execution.field3cc0,row:[s.field3e24,s.field3e28,s.field3e2c],pose:actor.stateMachine.field4};};
 // Carry the treat in one steady line to a spot in front of the pet's head, below the floor line
 // (Area +bc), and hold it still; only deliberate moves change the cursor's direction (4baa00).
 const r0=rect(),facing=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x374,actor)>0,x=Math.max(caseRight+60,Math.min(edge-60,facing?r0.right+60:r0.left-60)),area=world.global66a820;
 const floor=createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:x,field4:r0.top}),spot={x,y:Math.max(floor+15,Math.min(shell.field2ac.bottom-60,r0.top+10))};
 assert.ok(Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&spot.x>caseRight&&spot.x<edge&&spot.y>floor&&spot.y<shell.field2ac.bottom,'the teaching cursor is visible, clear of the Case and below the floor line');
 while(point.x!==spot.x||point.y!==spot.y){point={x:point.x+Math.max(-16,Math.min(16,spot.x-point.x)),y:point.y+Math.max(-16,Math.min(16,spot.y-point.y))};step('carry',point,{left:true});}
 // trickPreWait's own owner dispatch gives the mouth (ball 10, +e8/+f8) and the treat's +318 point.
 const pre=createNativePlanTrickPreWait(world),o=(slot,...a)=>pre.ownerVirtual(actor,s.field0,slot,...a);
 const mouthGap=()=>{const m=o(0xf8,{},o(0xe8,10)),p=o(0x318,{},treat);return{x:m.field0-p.field0,y:m.field4-p.field4};};
 let shakes=0,stage='first',first=null,punished=null,rewarded=null,feeding=null,ateFromHand=false;const performed=[];
 const waiting=c=>c.goal===102&&c.plan===103&&c.phase===9&&c.session===-1;
 // Goal step 1 only probes the trick with plan +30=0; step 4 executes it.
 const performing=c=>c.goal===102&&c.row[2]!==-1&&c.step===4;
 for(let tick=0;tick<Number(process.env.PETZ_TRICK_UPDATES??2500)&&!rewarded;tick++){
  const c=state(),row=c.row[2]!==-1?rowOf():-1,entry=row>=0?table()[row]:null;
  if(tick%250===0)console.log('native lesson progress '+JSON.stringify({species,boxName,tick,...c}));
  if(performing(c)&&TRICK_PLANS.includes(c.plan))performed.push({plan:c.plan,action:goal().field28,row});
  if(stage==='first'&&performing(c)){first={row,entry,session:c.row[1]};stage=penalty?'penalty':'reward';log.push(`first trick row ${row} at ${tick}`);}
  if((stage==='penalty'||stage==='reward'&&reward==='hand'&&!feeding)&&c.row[2]===-1){stage='first';log.push(`lesson restarted at ${tick}`);}
  // An attempt that drops its trick row while the treat is on its way to the mouth would
  // eat it with no row to reward (as the saved dog the test read before did): the treat goes
  // back to the spot and the lesson starts again.
  if(stage==='reward'&&reward==='hand'&&feeding&&!ateFromHand&&c.row[2]===-1){feeding=null;stage='first';log.push(`feeding restarted at ${tick}`);}
  if(stage==='reward'&&reward==='drop'&&performing(c)){
   // A trick is being performed: release the treat beside the pet (a slow drop, Event 3).
   step(`still${tick}`,point,{left:true});step(`release${tick}`,point,{});
   const banner=heap.bytes(world.global66a240.execution.field3650,14*576,576),shown=heap.bytes(world.global647d28,0,576);
   rewarded={row,weight:entry[4],after:table()[row][4],banner:Buffer.from(banner).equals(Buffer.from(shown)),held:world.global66a088.fieldc};break;
  }
  if(stage==='reward'&&reward==='hand'&&(feeding||c.goal===102&&c.plan===103&&c.phase>=8&&c.phase<=10&&c.attempt>=2&&row>=0)){
   // Bring the treat to the pet's mouth in small steps, only while it is farther than 6.
   // The treat is freed once eaten from the hand (State 38); its +318 is read only while held.
   feeding??={row,weight:entry[4]};const gap=world.global66a088.fieldc===treat?mouthGap():{x:0,y:0};
   if(Math.hypot(gap.x,gap.y)>=6&&world.global66a088.fieldc===treat)point={x:point.x+Math.max(-12,Math.min(12,gap.x)),y:point.y+Math.max(-12,Math.min(12,gap.y))};
   step(`feed${tick}`,point,{left:world.global66a088.fieldc===treat});
   if(state().pose===38)ateFromHand=true;
   const weight=table()[feeding.row][4];
   if(weight!==feeding.weight){const banner=heap.bytes(world.global66a240.execution.field3650,14*576,576),shown=heap.bytes(world.global647d28,0,576);rewarded={row:feeding.row,weight:feeding.weight,after:weight,held:world.global66a088.fieldc,banner:Buffer.from(banner).equals(Buffer.from(shown))};break;}
   continue;
  }
  // Shake while the pet waits for a trick; in the penalty stage only at a later attempt of the same goal.
  const shake=waiting(c)&&(stage!=='penalty'||c.attempt>=2);
  let motion=shake?{x:point.x+(shakes%2?30:-30),y:point.y}:{x:point.x+Math.max(-12,Math.min(12,spot.x-point.x)),y:point.y+Math.max(-12,Math.min(12,spot.y-point.y))},label=shake?'shake':'hold';
  // Phase 9 eats from the hand within 10 pixels of ball 10, before reading
  // gestures. Keep a 30-pixel shake margin until the intentional feeding branch.
  if(c.goal===102&&c.plan===103&&c.phase>=8&&c.phase<=10){
   const gap=mouthGap(),distance=p=>Math.hypot(gap.x-(p.x-shell.field2f8),gap.y-(p.y-shell.field2fc));
   if(distance(motion)<40){
    // 80 pixels away first; 160 when the Case keeps every 80-pixel choice above the floor line.
    const choices=d=>[[d,0],[-d,0],[0,-d],[0,d]].map(([dx,dy])=>({x:Math.max(caseRight+40,Math.min(edge-40,point.x+dx)),y:Math.min(shell.field2ac.bottom-30,point.y+dy)}));
    const safe=[80,160].map(d=>choices(d).filter(p=>p.y>createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:p.x,field4:p.y})+15&&distance({x:p.x-30,y:p.y})>=40&&distance({x:p.x+30,y:p.y})>=40).sort((a,b)=>distance(b)-distance(a))[0]).find(Boolean);
    assert.ok(safe,'a visible hand position clears the mouth and shake endpoints');
    motion=point=safe;spot.x=safe.x;spot.y=safe.y;label='keepClear';log.push(`keep clear at ${tick}, ${stage}, phase ${c.phase}`);
   }
  }
  if(label==='shake')shakes++;else point=motion;
  step(`${label}${tick}`,motion,{left:true});
  assert.ok(world.global66a088.fieldc===treat,'the treat stays in the hand until the reward: '+JSON.stringify(state()));
  // The penalty lands when a later attempt (plan +28 > 0) leaves phase 9 or 10 with a session or timeout.
  const n=state();
  if(stage==='penalty'&&c.plan===103&&(c.phase===9||c.phase===10)&&c.attempt>=2&&(n.plan!==103||n.phase>=12&&n.phase<40)){punished={row,before:entry,after:table()[row]};stage='reward';log.push(`penalty at ${tick}`);}
 }
 context.diagnostic(JSON.stringify({log,first,punished,rewarded,ateFromHand,refreshers:info.field8,performed:performed.filter((p,i,a)=>i===0||JSON.stringify(p)!==JSON.stringify(a[i-1]))}));
 // The first trick: a row of the species' +898 tables for its session, performed by its plan and action.
 assert.ok(first,'a shaken cursor makes the pet perform a trick');
 const rows=SPECIES_TABLES[species][first.session].flatMap(address=>NATIVE_STARTUP_TRICK_TABLES.get(address)).map(r=>[r.field0,r.field4,r.field8,r.fieldc]);
 assert.ok(rows.some(r=>JSON.stringify(r)===JSON.stringify(first.entry.slice(0,4))),`the ${species} trick comes from the ${species} tables`);
 assert.ok(performed.some(p=>p.plan===first.entry[0]&&(p.action===first.entry[1]||p.action===first.entry[2])),'the goal performs the chosen row\'s plan and action');
 if(penalty){
  // The penalty: weight - 20; a row that reaches 0 is replaced by +898 at weight 10.
  assert.ok(punished,'a new shake after an unrewarded trick reaches the penalty');
  const expected=punished.before[4]-20;
  if(expected>0)assert.deepEqual(punished.after,[...punished.before.slice(0,4),expected]);else assert.equal(punished.after[4],10,'an emptied row is replaced at weight 10');
 }
 // The reward: weight + 30 (capped at 100) and banner record 14.
 assert.ok(rewarded,'a trick is rewarded');
 assert.equal(rewarded.held,null,'the treat leaves the hand');
 assert.equal(rewarded.after,Math.min(100,rewarded.weight+30),'the reward adds 30 to the performed row');
 assert.ok(rewarded.banner,'the reward shows banner record 14');
 if(reward==='hand')assert.ok(ateFromHand,'the pet eats the treat from the hand in State 38');
 assert.notDeepEqual(table(),before,'the learned trick table changed');
 // Persistent state: PetzInfo+50..+9b0 survives native synchronization, framing and a fresh reload.
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 // The loaded toy modules make teardown save the pet once more; the write is checked, not committed.
 return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${(species==='dog'?BUILT_PETS.maleDog:BUILT_PETS.maleCat).name}.pet`);}};
};}

test('original writable male dog learns a trick from a real treat, a shaken cursor and a dropped reward, and keeps it across save and reload',context=>observePlayerInteraction(context,lesson({species:'dog',penalty:true,reward:'drop'}),DOG));

test('original writable male dog is rewarded for a trick by eating the treat from the hand',context=>observePlayerInteraction(context,lesson({species:'dog',reward:'hand'}),DOG));

test('original writable male cat learns a cat trick from a real treat and a dropped reward',context=>observePlayerInteraction(context,lesson({species:'cat',reward:'drop'})));

test('original writable male dog learns from Healthy Treats and saves the rewarded trick',context=>observePlayerInteraction(context,lesson({species:'dog',reward:'drop',boxName:'Healthy Treat Box'}),DOG));
