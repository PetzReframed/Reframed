import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadNativePythonPacket} from './native-family-room-toy-packet.js';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {nativeFamilyRoomBackgroundKind} from '../../web/petz/native-family-room-background.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
const packet=loadNativePythonPacket(`import json,ctypes
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.native_case_resources import native_case_resource_packet
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
from server.petz.native_palette_resources import native_palette_sources
from server.petz.native_font_transport import load_native_font_packet
from server.petz.native_sound_resources import native_sound_resource_packet
from pathlib import Path
from dataclasses import asdict
from server.petz.scp import ScriptLibrary
from server.petz.native_texture_resources import native_startup_resource_packet
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_adoption_resources import native_adoption_resource_packet
a=load_project_assets();packet=dict(sounds=[native_sound_resource_packet(a,k) for k in ["common","dog","cat"]],fonts=load_native_font_packet(Path("build/resources/petz/native-fonts.json")),startup=native_startup_resource_packet(a,'cat-767cdc04a0d124a6'),names=native_state_name_sources(a),commands=[asdict(v) for v in ScriptLibrary(a).specs()],adoption=native_adoption_resource_packet(a),family=native_family_room_resource_packet(a),toys=native_family_room_toy_resource_packet(a),case=native_case_resource_packet(a),caseToys=native_case_toy_resource_packet(a),palette=native_palette_sources(a),colors=[ctypes.windll.user32.GetSysColor(i) for i in range(20)],metrics={i:ctypes.windll.user32.GetSystemMetrics(i) for i in range(100)})`);

// Owner report RF-C0C74AF8 (worker runtime, Family Room): opening the window stopped the
// game at invokeUnknownNativePetEventDispatchVirtual. Sprite_WinF's input (Host +0) pushes
// event 17 (first: the window, second: Empty) to every pet. The pet's event dispatch reads
// the window's adjective 17 and, for event 17, the window's +268 (AlpoSprite::GetLove
// 4b2670, false), which had no route for the scenery tables. The pet here is the startup
// fixture's fresh cat (built from its breed, not a saved .pet), admitted to the Family Room.
test('Family Room: a pet receives the window-open event 17 and runs 300 updates',async t=>{
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),packet.sounds);
 await runNativeFamilyRoomFixture({source:packet,inputs:packet,assert,digest:v=>createHash('sha256').update(v).digest('hex'),mode:1,installAudioPlatform:audio.install,afterEnter:async({world,heap,shell,area,actor,provider,names})=>{
  // Production's shared routing (goal/plan registries, scripts, resources) for the pet's own updates.
  const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);routing.registerExistingActor(actor);routing.registerResourceProvider(names);routing.install();
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));
  world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);installNativeWorldFrameScratch(world);
  for(const name of['GoalManagerRequest','PickUpPlan','StalkAttackPlan','DoorChildren','FamilyRoomWatchFire'])world[`getNative${name}StackBytes`]=n=>new Uint8Array(n).fill(0xa5);
  for(const name of['BrushUpdate','AlpoPhysics','AlpoPhysicsArea','AlpoPhysicsOrder','PetPickupApproach','BounceDock','Pouncing','PickupState','PickupAttachment','ScriptSpriteAttachment'])world[`getNative${name}StackBytes`]=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
  const update=createNativeWorldUpdate(shell,world);
  // The startup cat finishes its Door entrance first.
  for(let i=0;i<40;i++)update.update();
  const window=area.fieldc70;assert.equal(nativeFamilyRoomBackgroundKind(window.execution.field0),'foreground');assert.equal(actor.execution.field3b64,area);
  // Open the window with a real left click inside its rectangle.
  const r=window.execution,point={x:(r.field140+r.field148)>>1,y:(r.field144+r.field14c)>>1},wasOpen=r.flag3c60;
  const events=[];const dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
   if(a===actor&&phase===8){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field8.fieldc===window)events.push(row.field4);}}
   return yield* dispatch.call(this,a,receiver,phase,...rest);};
  const press=down=>{shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2db=shell.flag2da;shell.flag2da=down?1:0;shell.field2f8=point.x;shell.field2fc=point.y;update.update();};
  press(true);press(false);
  assert.equal(r.flag3c60,wasOpen?0:1,'the click toggles the window');
  for(let i=0;i<300;i++)update.update();
  t.diagnostic(JSON.stringify({wasOpen,events,goals:actor.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>g.field4)}));
  assert.ok(events.includes(wasOpen?18:17),'the pet dispatches the window event');
 }});
});
