import {nativePetEventRow} from '../web/native-pet-event-insertion.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeScreenSurface} from '../web/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {createNativeLineScanlines} from '../web/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../web/native-ballz-drawing.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
// Original EXE initialized static Banner647d28, overwritten by native pickup.
const INITIAL_BANNER='AAD/////////////AQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
export async function runNativeFamilyRoomInteractionFixture({audio,...options}){const {assert}=options;let interaction;const result=await runNativeFamilyRoomFixture({...options,installAudioPlatform:audio.install,afterEnter:async({world,heap,shell,area,actor})=>{
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));
  world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);installNativeWorldFrameScratch(world);world.getNativeDoorChildrenStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBrushUpdateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
  createNativeWorldUpdate(shell,world).update();assert.ok(world.lastFamilyFrame.some(x=>x));
  world.global647d28=heap.registerStaticStorage(Uint8Array.from(atob(INITIAL_BANNER),c=>c.charCodeAt(0)));assert.equal(await options.digest(world.global647d28),'831c8f4322be9ab8b2e3c3f2d0f92c30c0bb2334d25ce45d2b585253889a8b10');
  const toy=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='pillow'),s=toy.execution;
  assert.equal(s.field3b64,area);assert.equal(area.field10c,3);assert.equal(s.flag3667,1);
  shell.field2f8=(s.field140+s.field148)>>1;shell.field2fc=(s.field144+s.field14c)>>1;shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2da=1;shell.flag2db=0;
  const stackBefore=heap.stackDiagnostics().frames,playedBefore=audio.played;world.dispatchWorldSpriteUpdate(toy,s.field3430,0,s.field3430.field0);
  assert.equal(s.field3c38,world.global66a338);assert.equal(world.global66a088.fieldc,toy);assert.equal(world.global669f40.field1c,86);assert.equal(world.global66a0c0,1);assert.equal(audio.played,playedBefore+1);assert.deepEqual([...world.global647d28],[...heap.bytes(s.field3650).subarray(0,576)]);
  shell.flag2da=0;world.dispatchWorldSpriteUpdate(toy,s.field3430,0,s.field3430.field0);
  assert.equal(s.field3c38,null);assert.equal(world.global66a088.fieldc,null);assert.equal(s.field3b64,area);assert.equal(audio.outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,stackBefore);const events=actor.execution.field4b48,rows=Array.from({length:events.field4},(_,i)=>nativePetEventRow(events.field0,i));for(const id of[2,3]){const row=rows.find(r=>r.field4===id&&r.field8.fieldc===toy);assert.ok(row);assert.equal(row.field18.fieldc,world.global66a338);}assert.ok(audio.played>playedBefore+1);assert.ok(audio.details.uploads.every(x=>x.nonzero));

 interaction={pickups:1,releases:1,events:[2,3],audioPlays:audio.played-playedBefore};
 }});return{...result,interaction};}
