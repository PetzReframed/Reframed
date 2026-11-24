import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction,relationsOf,relationshipBytesOf,putOtherPetsAway} from './native-player-interaction-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetState9} from '../../web/petz/native-pet-state9.js';
import {createNativeDoorSelection} from '../../web/petz/native-door-selection.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFramePointVirtuals} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}

// Carrying: the player right-presses the pet's scruff (the square around model
// ball 2 that the pet input phase 4d2860 tests), carries it with the right
// button held and releases it. Only the Shell's mouse fields change. The first
// drop is in the open room: StateDropped (State 10) falls (0x84), lands (0x85)
// and hands the pet back to its goals. The second drop is by the Door, which
// StateDropped answers with State 13, the way out through the Door.
test('original writable male cat is picked up by the scruff, carried and dropped through real right-button input',context=>observePlayerInteraction(context,async({world,heap,actor,descriptor,original,info,s,rect,step,settle})=>{
 const cursor=world.global66a338,before=relationsOf(heap,info),beforeBytes=relationshipBytesOf(world,info);
 const scruff=createNativePettingContact(actor,world).getModelBall(2),nearDoor=()=>createNativePetState9(world).nearDoor(actor)!==0;
 function grab(label){
  for(let tick=0;tick<40;tick++){
   settle(300);const point=pointOver(world,actor,rect,[scruff]);
   if(point===null){step(`${label}wait${tick}`,rect(),{});continue;}
   step(`${label}${tick}`,point,{right:true});
   if(actor.stateMachine.field4===9)return point;
   step(`${label}up${tick}`,point,{});
  }
  return null;
 }
 // Carry with the right button held, moving at most 12 pixels per update, until `done`.
 function carry(label,from,want,done){
  let point=from,ticks=0;
  for(;ticks<120&&!done(point);ticks++){point={x:point.x+Math.max(-12,Math.min(12,want.x-point.x)),y:point.y+Math.max(-12,Math.min(12,want.y-point.y))};step(`${label}${ticks}`,point,{right:true});assert.equal(actor.stateMachine.field4,9,'the pet stays held');assert.equal(s.field3c38,cursor,'the cursor holds the pet');}
  return point;
 }
 // 1. Into the open room, well above the floor, then release.
 const first=grab('grab');assert.ok(first,'a right press on the scruff enters held State 9');
 assert.equal(s.field3c38,cursor,'the cursor holds the pet');
 // StateDropped falls (0x84) only when the pet's +34 point is more than half its +28 height above
 // the Area floor (+bc) there, so the carry goes 300 into the room and 120 up, then on up until it is.
 const frame=createNativeFramePointVirtuals(world),area=world.global66a820,floorAt=p=>createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:p.x,field4:p.y});
 const high=()=>{const r=frame.invoke(actor,s.field0,0x28),c=frame.invoke(actor,s.field0,0x34);return floorAt(c)-c.y>Math.trunc((r.bottom-r.top)/2)+10;};
 const target={x:first.x+300,y:first.y-120};
 let point=carry('carry',first,target,p=>p.x===target.x&&p.y===target.y);
 point=carry('lift',point,{x:point.x,y:20},()=>high());
 assert.ok(high(),'carried well above the floor');
 assert.ok(!nearDoor(),'carried away from the Door');
 step('drop',point,{});
 const fall=[];for(let tick=0;tick<200&&[9,10].includes(actor.stateMachine.field4);tick++){fall.push(`${actor.stateMachine.field4}/${s.field4b30}`);step(`fall${tick}`,point,{});}
 context.diagnostic(JSON.stringify({first,target,fall:[...new Set(fall)]}));
 assert.ok(fall.includes('10/132'),'StateDropped falls with action 0x84');
 assert.ok(fall.includes('10/133'),'StateDropped lands with action 0x85');
 assert.ok(![9,10,13].includes(actor.stateMachine.field4),'the dropped pet lands and carries on');
 assert.equal(s.field3c38,null,'releasing the right button clears the holder');
 // 2. Back by the Door: StateDropped sends the pet out through it (State 13).
 const second=grab('regrab');assert.ok(second,'the pet is picked up again');
 // Steer the held pet's own +318 point (the one Pet +3e4 4b78c0 measures) to the Door's centre.
 const d=createNativeDoorSelection(world).select().execution,doorCentre={x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1};
 point=second;
 const clamp=n=>Math.max(-12,Math.min(12,n));
 // Within 20 of the centre, not just inside the 75 radius, so the held swing on the release update keeps it there.
 const offCentre=()=>{const p=createNativePetRelativePoint(world).relativePoint(actor,{},actor);return Math.abs(doorCentre.x-p.field0)+Math.abs(doorCentre.y-p.field4);};
 for(let tick=0;tick<120&&!(nearDoor()&&offCentre()<20);tick++){const p=createNativePetRelativePoint(world).relativePoint(actor,{},actor);point={x:point.x+clamp(doorCentre.x-p.field0),y:point.y+clamp(doorCentre.y-p.field4)};step(`door${tick}`,point,{right:true});assert.equal(actor.stateMachine.field4,9,'the pet stays held');}
 for(let tick=0;tick<6;tick++)step(`doorHold${tick}`,point,{right:true});
 const door=nearDoor();
 assert.ok(door,'carried to the Door');
 step('doorDrop',point,{});
 assert.equal(actor.stateMachine.field4,13,'a pet dropped by the Door enters State 13');
 const after=relationsOf(heap,info);
 context.diagnostic(JSON.stringify({before,after}));
 // Carrying itself teaches nothing: no association changes.
 assert.deepEqual(after,before,'carrying leaves the relationship table unchanged');
 assert.deepEqual(relationshipBytesOf(world,info),beforeBytes);
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
}));

// Calling: with an empty hand the player left double-clicks an empty spot
// (Petz 5 Help, "Calling Your Petz with the Cursor"). The application turns
// WM_LBUTTONDBLCLK into Shell +2ee; the cursor's update (4ba770) then plays a
// call sound (4a8c90, sound 3 or 4), queues the come-here cursor command 15 and
// tells every pet Event 0x2f (4cefd0). The pet's event dispatch skips cursor
// reactions while its current goal's descriptor has +17 set (Pet +908), so the
// test calls once the running goal allows it. The cursor reaction (501460)
// records the interaction (+7ec) and adds goal 28 toward the cursor.
test('original writable male cat comes to the cursor when called with a real double-click',context=>observePlayerInteraction(context,async({world,heap,actor,descriptor,original,info,s,rect,step,settle,shell})=>{
 const cursor=world.global66a338,relative=()=>createNativePetRelativePoint(world).relativePoint(actor,{},actor);
 const listening=()=>{const d=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x908);return d===null||d===0||d.flag17===0;};
 const calls=[],dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(phase===8&&a===actor){const q=s.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field4===0x2f)calls.push({first:row.field8.fieldc,second:row.field18.fieldc});}}
  return yield* dispatch.call(this,a,receiver,phase,...rest);};
 try{
  const view=shell.field2ac,left=typeof view==='object'?view.left:view,right=typeof view==='object'?view.right:shell.field2b4;
  let result=null,attempts=0;const ignored=[];
  for(;attempts<6&&result===null;attempts++){
   settle(300);let wait=0;while(!listening()&&wait<600)step(`listen${attempts}.${wait++}`,rect(),{});
   if(!listening())continue;
   // On the floor: the cursor reaction (501460) gives a cat that passes its timid roll goal 5
   // (BeOnLedge) instead of goal 28 when the cursor's point is above the Area floor (+bc).
   const r=rect(),p=relative(),x=p.field0+250<right-40?p.field0+250:p.field0-250,area=world.global66a820;
   const floor=createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:x,field4:r.bottom-10}),spot={x,y:Math.max(r.bottom-10,floor+20)};
   assert.ok(x>left&&x<right,'the call spot is in view');
   const interactionBefore=info.field30,start=Math.hypot(p.field0-spot.x,p.field4-spot.y),before=calls.length;
   // Down, up, then the double-click message (Application +2e set, +2c cleared), then up.
   step(`hover${attempts}`,spot,{});step(`press${attempts}`,spot,{left:true});step(`release${attempts}`,spot,{});
   step(`double${attempts}`,spot,{double:true});step(`up${attempts}`,spot,{});
   const goals=new Set();let arrivedAt=-1,closest=start;
   for(let tick=0;tick<Number(process.env.PETZ_CALL_UPDATES??400)&&arrivedAt<0;tick++){
    step(`come${attempts}.${tick}`,spot,{});
    for(const g of s.field3d50.field14)if(g.field4>0)goals.add(g.field4);
    const q=relative(),d=Math.hypot(q.field0-spot.x,q.field4-spot.y);closest=Math.min(closest,d);if(goals.has(28)&&d<60)arrivedAt=tick;
   }
   const outcome={spot,start,closest,arrivedAt,events:calls.slice(before),goals:[...goals],interaction:info.field30!==interactionBefore};
   if(goals.has(28))result=outcome;else ignored.push({...outcome,events:outcome.events.length});
  }
  context.diagnostic(JSON.stringify({attempts,ignored,result:result&&{...result,events:result.events.length}}));
  assert.ok(result,'a call is answered with goal 28');
  assert.ok(result.events.some(c=>c.first===world.global66acf8&&c.second===cursor),'the double-click tells the pet Event 0x2f (Empty, cursor)');
  assert.ok(result.interaction,'the call records a user interaction (+7ec)');
  assert.ok(result.arrivedAt>=0,'the called pet comes to the cursor');
  assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 }finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
}));

// Giving a treat by hand (Petz 5 Help, "Treatz Time"): the player left-presses
// the treat sticking out of a real Beef Treat Box, drags it to the pet with the
// button held, holds it there, and releases it beside the pet. The box is
// placed through Host::InitFillToyz as in the treat box observation; the test
// male cat is made hungry through his fullness trait only. The startup
// fixture's young cat is put out through the Door first: with her in the room,
// a goal toward her that the partner rule allows (wrestlePet, goal 106) can
// take over from the eat goal while he stalks the dropped treat, and he did not
// come back to the treat.
test('original writable male cat takes a treat offered by hand from a real treat box',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,descriptor,original,info,s,rect,step,settle,shell,provider,libraries,source}=owners;
 installNativeReproductionFixturePlatform(context,owners);
 world.getNativeHostToyInitializationScratch??=(_host,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),registry=createNativeDownloadRegistry(world,heap);
 const root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:root+'\\Resource'});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
 {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>factory.castDownload(value,...rest)??(prior?prior.call(world,value,...rest):null);}
 if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
 for(const module of toys.modules.filter(m=>m.container==='Toyz/Beef Treat Box.toy')){const path='\\Resource\\'+module.container.replaceAll('/','\\');factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 settle(300);const away=putOtherPetsAway(owners);settle(300);
 // The box stands right of the open Case, which would take a press on the treat, and inside the view.
 const r0=rect(),box=createNativeHostToyInitialization(world).initialize(world.global66a820,Uint8Array.from([...'Beef Treat Box'].map(c=>c.charCodeAt(0)).concat(0)),0,{field0:Math.max(world.global66ab54.execution.field148+40,Math.min(r0.right+200,600)),field4:Math.min(r0.bottom,shell.field2ac.bottom-60)});
 assert.ok(box,'treat box constructed in the Family Room');
 const host=box.execution.field3430,inside=()=>{const out=[];for(let i=0;i<host.field114;i++){const v=heap.readPointer(host.field110,i*4);if(v!==null&&v!==0)out.push(v);}return out;};
 const treat=inside()[0],t=treat.execution;assert.equal(nativeFamilyRoomToyKind(t.field0),'treat');
 const traits=nativePetzInfoTraits(s.field4b64.field9b0.field0);traits[1].field4=5;
 const relationsBefore=relationsOf(heap,info),interactionBefore=info.field30,fullBefore=traits[1].field4;
 const centre=()=>({x:(t.field140+t.field148)>>1,y:(t.field144+t.field14c)>>1});
 // The box places its treat on its first update. As with calling, the pet's
 // event dispatch skips reactions while its goal descriptor has +17 set (Pet +908).
 const listening=()=>{const d=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x908);return d===null||d===0||d.flag17===0;};
 step('place',rect(),{});
 for(let wait=0;wait<900&&!listening();wait++)step(`listen${wait}`,rect(),{});
 assert.ok(listening(),'the pet runs a goal that listens to the player');
 // Take the treat out of the box at its current centre.
 step('hover',centre(),{});let point=centre();step('take',point,{left:true});
 assert.equal(world.global66a088.fieldc,treat,'the cursor holds the treat');
 // Offer it in front of the pet's head and hold it there.
 const goals=new Set(),states=new Set();
 const head=()=>{const r=rect(),facing=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x374,actor)>0;return{x:facing?r.right+30:r.left-30,y:r.top+20};};
 for(let tick=0;tick<Number(process.env.PETZ_TREAT_OFFER??120);tick++){
  const want=head();point={x:point.x+Math.max(-16,Math.min(16,want.x-point.x)),y:point.y+Math.max(-16,Math.min(16,want.y-point.y))};
  step(`offer${tick}`,point,{left:true});
  for(const g of s.field3d50.field14)if(g.field4>0)goals.add(g.field4);states.add(actor.stateMachine.field4);
  if(world.global66a088.fieldc!==treat)break;
 }
 const offered={goals:[...goals],states:[...states],held:world.global66a088.fieldc===treat,mouth:s.field330c===treat};
 // Release beside the pet if it is still in the hand.
 if(world.global66a088.fieldc===treat)step('release',point,{});
 let ate=-1,mouth=offered.mouth;
 for(let tick=0;tick<Number(process.env.PETZ_TREAT_UPDATES??1500)&&ate<0;tick++){
  step(`eat${tick}`,point,{});for(const g of s.field3d50.field14)if(g.field4>0)goals.add(g.field4);states.add(actor.stateMachine.field4);
  if(s.field330c===treat)mouth=true;if(traits[1].field4>fullBefore)ate=tick;
 }
 const relationsAfter=relationsOf(heap,info);
 context.diagnostic(JSON.stringify({away,offered,ate,mouth,goals:[...goals],states:[...states],fullness:[fullBefore,traits[1].field4],interaction:info.field30!==interactionBefore,changed:Object.keys(relationsAfter).filter(k=>relationsAfter[k]!==relationsBefore[k]).map(k=>`${k}:${relationsBefore[k]}->${relationsAfter[k]}`)}));
 // Event 2 (treat, cursor) reaches the pet's event dispatch, which records the interaction (+7ec);
 // the pet then picks the held treat as the target of its eat goal (23).
 assert.ok(offered.goals.includes(23),'the offered treat becomes the target of the eat goal');
 assert.ok(info.field30!==interactionBefore,'the offer records a user interaction (+7ec)');
 assert.ok(mouth,'the pet takes the treat in its mouth');
 assert.ok(ate>=0,'eating the treat raises the fullness trait');
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 // The loaded toy modules make teardown save the pet once more; the write is checked, not committed.
 return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`);}};
}));
