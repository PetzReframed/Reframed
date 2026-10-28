import {installOriginalNurseryFixture}from'./native-nursery-fixture.js';
import {installNativeWorldFrameScratch}from'./native-world-frame-fixture.js';
import {createNativeWorldRendererSurfaces}from'../web/native-world-renderer-surfaces.js';
import {createNativeScreenSurface}from'../web/native-screen-surface.js';
import {createNativeLineScanlines}from'../web/native-line-scanlines.js';
import {createNativeBallzDrawing}from'../web/native-ballz-drawing.js';
import {createNativeSharedWorldRouting}from'../web/native-shared-world-routing.js';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext}from'./native-adoption-audio-fixture.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync}from'node:child_process';import {createHash}from'node:crypto';
import {runNativeFamilyRoomFixture}from'./native-family-room-startup-fixture.js';
import {createNativeWorldUpdate}from'../web/native-world-update.js';
// Selected scene entry from the actual initialized original Family Room.
// All Nursery resource loading, initialization and transitions use real defaults.
test('original Nursery selected scene entry, twenty ordinary updates and return',async context=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from tests.native_saved_pet_world_inputs import payload
from petz.import_assets import load_project_assets
from petz.native_nursery_resources import native_nursery_resource_packet
from petz.native_enchanted_box_resources import native_enchanted_box_resource_packet, native_enchanted_box_file_sources
p=payload();p['nursery']=native_nursery_resource_packet(load_project_assets());p['box']=native_enchanted_box_resource_packet(load_project_assets());p['boxFiles']=native_enchanted_box_file_sources(load_project_assets());print(json.dumps(p))`],{encoding:'utf8',maxBuffer:256*1024*1024});assert.equal(result.status,0,result.stderr);const source=JSON.parse(result.stdout),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 await runNativeFamilyRoomFixture({source,inputs:source,assert,digest:b=>createHash('sha256').update(b).digest('hex'),mode:1,createDisplayContext:publish=>({canvas:{width:640,height:480},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:image=>publish(image)}),installAudioPlatform:audio.install,afterEnter:async({world,heap,provider,libraries,shell,area,actor,names})=>{
  const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);routing.registerExistingActor(actor);routing.registerResourceProvider(names);routing.install();
  const {room,nursery,box}=await installOriginalNurseryFixture({world,heap,provider,libraries,shell,source,assert});
  context.diagnostic('Original Nursery initialized with '+room.field114+' actual children and two ledges.');
  world.assignWorldSceneReference(world.global66a810.field14,room);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,room);
  assert.ok(room.fieldc6c?.execution);assert.ok(room.fieldc70?.execution);assert.equal(room.fieldc6c.execution.field3b64,room);assert.equal(room.fieldc70.execution.field3b64,room);
  context.diagnostic('Actual selected Nursery scene transition completed with Window and Mobile admitted.');
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);installNativeWorldFrameScratch(world);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);
  const updates=createNativeWorldUpdate(shell,world),stackBaseline=heap.stackDiagnostics(),initialWorldTick=shell.field368;let completed=0;try{for(;completed<20;completed++){const step=updates.updateTask().next();assert.equal(step.done,true,'bounded Nursery update yielded native intent '+String(step.value?.kind??step.value?.type??step.value));assert.equal(world.global66a810.field4.fieldc,room);assert.deepEqual(heap.stackDiagnostics(),stackBaseline);}}catch(error){context.diagnostic('Nursery ordinary updates completed before boundary: '+completed);throw error;}assert.equal(shell.field368,(initialWorldTick+20)|0,'all twenty iterations executed actual world updates');context.diagnostic('Completed '+completed+' ordinary Nursery world updates with balanced automatic frames.');
  world.assignWorldSceneReference(world.global66a810.field14,area);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.diagnostics().outstandingLoads,0);assert.equal(room.fieldc6c,null);assert.equal(room.fieldc70,null);assert.equal(box.diagnostics().outstandingLoads,0);
  context.diagnostic('Returned through native Family Room transition; both temporary Nursery props retired and resource loads released.');
 }});
});
