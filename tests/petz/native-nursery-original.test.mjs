import {installOriginalNurseryFixture}from'./native-nursery-fixture.js';
import {installNativeWorldFrameScratch}from'./native-world-frame-fixture.js';
import {createNativeWorldRendererSurfaces}from'../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface}from'../../web/petz/native-screen-surface.js';
import {createNativeLineScanlines}from'../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing}from'../../web/petz/native-ballz-drawing.js';
import {createNativeSharedWorldRouting}from'../../web/petz/native-shared-world-routing.js';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext}from'./native-adoption-audio-fixture.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync}from'node:child_process';import {createHash}from'node:crypto';
import {runNativeFamilyRoomFixture}from'./native-family-room-startup-fixture.js';
import {createNativeWorldUpdate}from'../../web/petz/native-world-update.js';
// Selected scene entry from the actual initialized original Family Room.
// All Nursery resource loading, initialization and transitions use real defaults.
test('original Nursery inventory, twenty ordinary updates and two visits preserve room ownership',async context=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from tests.petz.native_saved_pet_world_inputs import payload
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet, native_enchanted_box_file_sources
p=payload();p['nursery']=native_nursery_resource_packet(load_project_assets());p['box']=native_enchanted_box_resource_packet(load_project_assets());p['boxFiles']=native_enchanted_box_file_sources(load_project_assets());print(json.dumps(p))`],{encoding:'utf8',maxBuffer:256*1024*1024});assert.equal(result.status,0,result.stderr);const source=JSON.parse(result.stdout),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 await runNativeFamilyRoomFixture({source,inputs:source,assert,digest:b=>createHash('sha256').update(b).digest('hex'),mode:1,createDisplayContext:publish=>({canvas:{width:640,height:480},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:image=>publish(image)}),installAudioPlatform:audio.install,afterEnter:async({world,heap,provider,libraries,shell,area,actor,names})=>{
  const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);routing.registerExistingActor(actor);routing.registerResourceProvider(names);routing.install();
  const {room,nursery,box}=await installOriginalNurseryFixture({world,heap,provider,libraries,shell,source,assert});
  context.diagnostic('Original Nursery initialized with '+room.field114+' actual children and two ledges.');
  world.assignWorldSceneReference(world.global66a810.field14,room);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,room);
  assert.ok(room.fieldc6c?.execution);assert.ok(room.fieldc70?.execution);assert.equal(room.fieldc6c.execution.field3b64,room);assert.equal(room.fieldc70.execution.field3b64,room);
  const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),contents=()=>{const m=world.global66a810;return heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===room);};
  const inventory=()=>{const children=contents(),props=children.filter(a=>a.execution.field0?.module?.container==='Area/Nursery.env'),toys=children.filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/'));assert.deepEqual(props.map(a=>text(a.execution.field3696)).sort(),['Mobile','Window']);assert.deepEqual(toys.map(a=>a.execution.field0.module.container),['Toyz/Enchanted Box.toy']);assert.equal(new Set(children).size,children.length,'no duplicate room registry actors');const slots=heap.pointerWords(room.field110).slice(0,room.field114);for(const child of[...props,...toys])assert.equal(slots.filter(a=>a===child).length,1,'each room object appears once in its actual Host vector');assert.equal(room.field684,0,'Nursery has no Lair spawn hosts');return{props,toy:toys[0]};};
  const firstInventory=inventory();
  const ledges=Array.from({length:room.field65c},(_,i)=>{const p=heap.readPointer(room.field658,i*4),b=heap.bytes(p,12,16),d=new DataView(b.buffer,b.byteOffset,16);return Array.from({length:4},(_,j)=>d.getInt32(j*4,true));});assert.deepEqual(ledges,[[710,299,840,304],[150,348,375,353]]);
  context.diagnostic('Actual Nursery inventory: Window, Mobile, one Enchanted Box, two original ledges and no Lairs.');
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);installNativeWorldFrameScratch(world);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);
  const updates=createNativeWorldUpdate(shell,world),stackBaseline=heap.stackDiagnostics(),initialWorldTick=shell.field368;let completed=0;try{for(;completed<20;completed++){const step=updates.updateTask().next();assert.equal(step.done,true,'bounded Nursery update yielded native intent '+String(step.value?.kind??step.value?.type??step.value));assert.equal(world.global66a810.field4.fieldc,room);assert.deepEqual(heap.stackDiagnostics(),stackBaseline);}}catch(error){context.diagnostic('Nursery ordinary updates completed before boundary: '+completed);throw error;}assert.equal(shell.field368,(initialWorldTick+20)|0,'all twenty iterations executed actual world updates');context.diagnostic('Completed '+completed+' ordinary Nursery world updates with balanced automatic frames.');
  world.assignWorldSceneReference(world.global66a810.field14,area);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.diagnostics().outstandingLoads,0);assert.equal(room.fieldc6c,null);assert.equal(room.fieldc70,null);assert.equal(box.diagnostics().outstandingLoads,0);
  for(const prop of firstInventory.props)assert.throws(()=>prop.execution.field0,/has not been freed/,'exit frees each temporary prop allocation');
  world.assignWorldSceneReference(world.global66a810.field14,room);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,room);
  const secondInventory=inventory();assert.ok(secondInventory.props.every(p=>!firstInventory.props.includes(p)),'re-entry constructs fresh temporary owners');assert.equal(secondInventory.toy,firstInventory.toy,'ordinary re-entry preserves the first-fill Enchanted Box');assert.deepEqual(heap.stackDiagnostics(),stackBaseline);
  world.assignWorldSceneReference(world.global66a810.field14,area);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(room.fieldc6c,null);assert.equal(room.fieldc70,null);
  assert.equal(nursery.diagnostics().outstandingLoads,0);assert.equal(box.diagnostics().outstandingLoads,0);
  context.diagnostic('Two native Nursery visits preserve one Enchanted Box and replace then retire both temporary props.');
 }});
});
