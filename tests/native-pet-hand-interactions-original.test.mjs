import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction,relationsOf,relationshipBytesOf} from './native-player-interaction-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {createNativePettingContact} from '../web/native-petting-contact.js';
import {createNativePetState9} from '../web/native-pet-state9.js';
import {createNativeDoorSelection} from '../web/native-door-selection.js';
import {createNativePetRelativePoint} from '../web/native-pet-relative-point.js';
import {nativePetEventRow} from '../web/native-pet-event-insertion.js';
import {createNativePetStateLocomotion} from '../web/native-pet-state-locomotion.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';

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
test('original writable Pouncer is picked up by the scruff, carried and dropped through real right-button input',context=>observePlayerInteraction(context,async({world,heap,actor,descriptor,original,info,s,rect,step,settle})=>{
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
 const target={x:first.x+300,y:first.y-120};
 let point=carry('carry',first,target,p=>p.x===target.x&&p.y===target.y);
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
 for(let tick=0;tick<120&&!nearDoor();tick++){const p=createNativePetRelativePoint(world).relativePoint(actor,{},actor);point={x:point.x+clamp(doorCentre.x-p.field0),y:point.y+clamp(doorCentre.y-p.field4)};step(`door${tick}`,point,{right:true});assert.equal(actor.stateMachine.field4,9,'the pet stays held');}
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
test('original writable Pouncer comes to the cursor when called with a real double-click',context=>observePlayerInteraction(context,async({world,heap,actor,descriptor,original,info,s,rect,step,settle,shell})=>{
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
   const r=rect(),p=relative(),x=p.field0+250<right-40?p.field0+250:p.field0-250,spot={x,y:r.bottom-10};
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
// male cat is made hungry through his fullness trait only.
test('original writable Pouncer takes a treat offered by hand from a real treat box',context=>observePlayerInteraction(context,async owners=>{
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
 settle(300);
 const r0=rect(),box=createNativeHostToyInitialization(world).initialize(world.global66a820,Uint8Array.from([...'Beef Treat Box'].map(c=>c.charCodeAt(0)).concat(0)),0,{field0:Math.min(r0.right+200,600),field4:r0.bottom});
 assert.ok(box,'treat box constructed in the Family Room');
 const host=box.execution.field3430,inside=()=>{const out=[];for(let i=0;i<host.field114;i++){const v=heap.readPointer(host.field110,i*4);if(v!==null&&v!==0)out.push(v);}return out;};
 const treat=inside()[0],t=treat.execution;assert.equal(nativeFamilyRoomToyKind(t.field0),'treat');
 const traits=nativePetzInfoTraits(s.field4b64.field9b0.field0);traits[1].field4=5;
 const relationsBefore=relationsOf(heap,info),interactionBefore=info.field30,fullBefore=traits[1].field4;
 const centre=()=>({x:(t.field140+t.field148)>>1,y:(t.field144+t.field14c)>>1});
 const seen=[],dispatch0=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){if(phase===8&&a===actor){const q=s.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);const f=row.field8.fieldc,sd=row.field18.fieldc;seen.push(row.field4+':'+(f===treat?'T':f===world.global66acf8?'E':f===actor?'P':'?')+(sd===world.global66a338?'C':sd===world.global66acf8?'E':sd===actor?'P':'?'));}const d=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x908);seen.push('g'+s.field3d50.field14[0].field4+(d&&d.flag17?'x':''));}return yield* dispatch0.call(this,a,receiver,phase,...rest);};
 // Take the treat out of the box.
 // The box places its treat on its first update.
 step('place',rect(),{});
 Error.stackTraceLimit=60;step('hover',centre(),{});let point=centre();step('take',point,{left:true});{const h=world.global66a088.fieldc,b=box.execution;context.diagnostic('DBG take '+JSON.stringify({box:[b.field140,b.field144,b.field148,b.field14c],treat:[t.field140,t.field144,t.field148,t.field14c],point,isBox:h===box,kind:h?nativeFamilyRoomToyKind(h.execution.field0):null,inside:inside().length,isInside:inside().includes(h)}));}
 assert.equal(world.global66a088.fieldc,treat,'the cursor holds the treat');
 // Offer it in front of the pet's head and hold it there.
 const goals=new Set(),states=new Set();
 const head=()=>{const r=rect(),facing=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x374,actor)>0;return{x:facing?r.right+30:r.left-30,y:r.top+20};};
 for(let tick=0;tick<Number(process.env.PETZ_TREAT_OFFER??120);tick++){
  const want=head();point={x:point.x+Math.max(-16,Math.min(16,want.x-point.x)),y:point.y+Math.max(-16,Math.min(16,want.y-point.y))};
  try{step(`offer${tick}`,point,{left:true});}catch(e){context.diagnostic('DBG stack '+e.stack.split('\n').slice(0,40).join(' | ')+' GOALS '+JSON.stringify(s.field3d50.field14.map(g=>g.field4+'/'+g.field40.field4+'/'+g.field38))+' state '+actor.stateMachine.field4);throw e;}
  for(const g of s.field3d50.field14)if(g.field4>0)goals.add(g.field4);states.add(actor.stateMachine.field4);
  if(world.global66a088.fieldc!==treat)break;
 }
 const offered={goals:[...goals],states:[...states],held:world.global66a088.fieldc===treat,mouth:s.field330c===treat};
 // Release beside the pet if it is still in the hand.
 if(world.global66a088.fieldc===treat)step('release',point,{});
 let ate=-1,mouth=offered.mouth;
 for(let tick=0;tick<Number(process.env.PETZ_TREAT_UPDATES??600)&&ate<0;tick++){
  step(`eat${tick}`,point,{});for(const g of s.field3d50.field14)if(g.field4>0)goals.add(g.field4);states.add(actor.stateMachine.field4);
  if(s.field330c===treat)mouth=true;if(traits[1].field4>fullBefore)ate=tick;
 }
 const relationsAfter=relationsOf(heap,info);world.dispatchWorldSpriteUpdateTask=dispatch0;context.diagnostic('DBG seen '+[...new Set(seen)].join(','));
 context.diagnostic(JSON.stringify({offered,ate,mouth,goals:[...goals],states:[...states],fullness:[fullBefore,traits[1].field4],interaction:info.field30!==interactionBefore,changed:Object.keys(relationsAfter).filter(k=>relationsAfter[k]!==relationsBefore[k]).map(k=>`${k}:${relationsBefore[k]}->${relationsAfter[k]}`)}));
 assert.ok(mouth,'the pet takes the treat in its mouth');
 assert.ok(ate>=0,'eating the treat raises the fullness trait');
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
}));
