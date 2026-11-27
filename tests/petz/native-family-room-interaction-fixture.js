import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {exerciseNativeFamilyPetCarry} from './native-family-pet-carry-fixture.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
// Original EXE initialized static Banner647d28, overwritten by native pickup.
const INITIAL_BANNER='AAD/////////////AQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
export async function runNativeFamilyRoomInteractionFixture({audio,throwDrag=false,throwOnly=false,postThrowTicks=0,petCarry=false,petCarryInitiated=false,petCarryTake=false,woodBrush=false,...options}){const {assert}=options;let interaction;const result=await runNativeFamilyRoomFixture({...options,installAudioPlatform:audio.install,afterEnter:async({world,heap,shell,area,actor,provider,names,surface})=>{
  if(petCarryTake){const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);routing.registerExistingActor(actor);routing.registerResourceProvider(names);routing.install();}
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));
  world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);installNativeWorldFrameScratch(world);world.getNativeGoalManagerRequestStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePickUpPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeStalkAttackPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeDoorChildrenStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBrushUpdateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
  world.getNativeFamilyRoomWatchFireStackBytes=n=>new Uint8Array(n).fill(0xa5);
  for(const name of ['AlpoPhysics','AlpoPhysicsArea','AlpoPhysicsOrder','PetPickupApproach','BounceDock','Pouncing','PickupState','PickupAttachment'])world[`getNative${name}StackBytes`]=(_a,n)=>new Uint8Array(n).fill(0xa5);
  createNativeWorldUpdate(shell,world).update();assert.ok(world.lastFamilyFrame.some(x=>x));
  world.global647d28=heap.registerStaticStorage(Uint8Array.from(atob(INITIAL_BANNER),c=>c.charCodeAt(0)));assert.equal(await options.digest(world.global647d28),'831c8f4322be9ab8b2e3c3f2d0f92c30c0bb2334d25ce45d2b585253889a8b10');
  const toy=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='pillow'),s=toy.execution;
  if(petCarry){interaction=exerciseNativeFamilyPetCarry({world,heap,shell,actor,toy,area,assert,mode:options.mode,initiated:petCarryInitiated,userTake:petCarryTake,woodBrush,surface});interaction.audioPlays=audio.played;assert.ok(audio.played>0);assert.ok(audio.details.uploads.every(x=>x.nonzero));return;}
  assert.equal(s.field3b64,area);assert.equal(area.field10c,3);assert.equal(s.flag3667,1);
  shell.field2f8=(s.field140+s.field148)>>1;shell.field2fc=(s.field144+s.field14c)>>1;shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2da=1;shell.flag2db=0;
  const stackBefore=heap.stackDiagnostics().frames,playedBefore=audio.played;world.dispatchWorldSpriteUpdate(toy,s.field3430,0,s.field3430.field0);
  assert.equal(s.field3c38,world.global66a338);assert.equal(world.global66a088.fieldc,toy);assert.equal(world.global669f40.field1c,86);assert.equal(world.global66a0c0,1);assert.equal(audio.played,playedBefore+1);assert.deepEqual([...world.global647d28],[...heap.bytes(s.field3650).subarray(0,576)]);
  const pickupQueue=actor.execution.field4b48,pickupRows=Array.from({length:pickupQueue.field4},(_,i)=>nativePetEventRow(pickupQueue.field0,i)),pickupEvent=pickupRows.find(r=>r.field4===2&&r.field8.fieldc===toy);assert.ok(pickupEvent);assert.equal(pickupEvent.field18.fieldc,world.global66a338);
  if(throwDrag){
   shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.field2f8+=12;shell.field2fc-=8;
   createNativeWorldUpdate(shell,world).update();
   const first=[s.field140,s.field144,s.field148,s.field14c];assert.equal(s.field3c38,world.global66a338);
   shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.field2f8+=10;shell.field2fc-=6;
   createNativeWorldUpdate(shell,world).update();
   assert.equal(s.field3c38,world.global66a338);assert.ok(s.field140!==first[0]||s.field144!==first[1]);

  }
  // First held update initializes the original relative cursor anchor; the next
  // lift clears the floor even when the UsedA pillow frame is taller.
  const heldLift=[];
  if(postThrowTicks){heldLift.push([s.field140,s.field144,s.field148,s.field14c]);shell.field300=shell.field2f8;shell.field304=shell.field2fc;createNativeWorldUpdate(shell,world).update();shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.field2fc-=320;createNativeWorldUpdate(shell,world).update();heldLift.push([s.field140,s.field144,s.field148,s.field14c]);assert.ok(heldLift[1][1]<heldLift[0][1]);assert.equal(s.field3c38,world.global66a338);}
  if(throwDrag||throwOnly){shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.field2f8+=40;shell.field2fc+=30;}
  let releaseRows=null,releasedSpeed=null;
  shell.flag2da=0;
  if(postThrowTicks){
   const original=world.dispatchWorldSpriteUpdateTask;
   world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,table){const value=yield* original.call(this,a,receiver,phase,table);if(a===toy&&phase===0&&releaseRows===null){const q=actor.execution.field4b48;releaseRows=Array.from({length:q.field4},(_,i)=>{const r=nativePetEventRow(q.field0,i);return{field4:r.field4,field8:{fieldc:r.field8.fieldc},field18:{fieldc:r.field18.fieldc}};});const b=heap.bytes(toy);releasedSpeed=new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);}return value;};
   createNativeWorldUpdate(shell,world).update();world.dispatchWorldSpriteUpdateTask=original;
  }else world.dispatchWorldSpriteUpdate(toy,s.field3430,0,s.field3430.field0);
  assert.equal(s.field3c38,null);assert.equal(world.global66a088.fieldc,null);assert.equal(s.field3b64,area);assert.equal(audio.outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,stackBefore);const events=actor.execution.field4b48,rows=releaseRows??Array.from({length:events.field4},(_,i)=>nativePetEventRow(events.field0,i));for(const id of((throwDrag||postThrowTicks)?[5]:[2,throwOnly?5:3])){const row=rows.find(r=>r.field4===id&&r.field8.fieldc===toy);assert.ok(row);assert.equal(row.field18.fieldc,world.global66a338);}assert.ok(audio.played>=playedBefore+((throwDrag||throwOnly)?1:2));assert.ok(audio.details.uploads.every(x=>x.nonzero));

 if(throwDrag||throwOnly){const bytes=heap.bytes(toy),speed=new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getFloat64(0x3bd0,true);assert.equal(releasedSpeed??speed,50);assert.ok(!rows.some(r=>r.field4===3&&r.field8.fieldc===toy));}
 const flight=[];
 if(postThrowTicks){const bytes=heap.bytes(toy),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),start=[s.field140,s.field144];shell.field300=shell.field2f8;shell.field304=shell.field2fc;
  for(let tick=0;tick<postThrowTicks;tick++){createNativeWorldUpdate(shell,world).update();flight.push({x:s.field140,y:s.field144,state:s.field3c10,speed:data.getFloat64(0x3bd0,true)});assert.equal(s.field3c38,null);assert.equal(world.global66a088.fieldc,null);}
  const queue=actor.execution.field4b48;assert.ok(!Array.from({length:queue.field4},(_,i)=>nativePetEventRow(queue.field0,i)).some(r=>r.field4===5&&r.field8.fieldc===toy));assert.ok(flight.some(p=>p.x!==start[0]||p.y!==start[1]));assert.ok(flight.some(p=>p.speed!==50));assert.equal(heap.stackDiagnostics().frames,stackBefore);
 }
 interaction={flight,heldLift,pickups:1,releases:1,heldMoves:throwDrag?2:0,events:[2,(throwDrag||throwOnly)?5:3],audioPlays:audio.played-playedBefore};
 }});return{...result,interaction};}
