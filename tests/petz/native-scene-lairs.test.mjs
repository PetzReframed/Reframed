import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeSceneLairs} from '../../web/petz/native-scene-lairs.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field4fc:3,flag2d:0,field2ac:{left:0,top:0,right:1024,bottom:768}},registered=[];
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeLairStackBytes:(_a,n)=>new Uint8Array(n),getNativeRegionAddStackBytes:n=>new Uint8Array(n),mapNativeLoadInfoId:id=>id,
  global66a810:{field4:{fieldc:null}},global66a85c:[],global66a860:0,nextRandom:()=>0,resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],registerNativeLair:a=>registered.push(a),initializeNativeLairHost:()=>{},
  invokeNativeLairVirtual(actor,_table,slot,...args){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(args[0]);assert.ok([0x1f4,0x190].includes(slot));},
 };
 const area=createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4),1);
 return{heap,world,shell,registered,area,api:createNativeSceneLairs(world)};
}

test('new room entrances are native lairs owned by both Area storage and its child list',()=>{
 const f=fixture();f.api.ensure(f.area);
 assert.equal(f.area.field684,3);assert.equal(f.area.field688,3);assert.equal(f.area.field114,3);
 for(let i=0;i<3;i++){
  const actor=f.heap.readPointer(f.area.field680,i*4);
  assert.equal(actor,f.registered[i]);assert.ok(isNativeLairTable(actor.execution.field0));
  assert.equal(actor.execution.field3b64,f.area);assert.equal(f.heap.readPointer(f.area.field110,i*4),actor);
  assert.ok(actor.execution.field3c24===null||actor.execution.field3c24===0,'invisible entrance has no filmstrip');
  assert.ok(actor.execution.field148<0||actor.execution.field140>1024);
 }
 const vector=f.area.field680;f.api.ensure(f.area);
 assert.equal(f.registered.length,3);assert.equal(f.area.field680,vector);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('new entrances follow resized room edges without replacing existing native lairs',()=>{
 const f=fixture();f.api.ensure(f.area);const actors=f.registered.slice();
 f.shell.field2ac={left:-448,top:0,right:1472,bottom:1080};f.api.ensure(f.area,false);
 for(const actor of actors)assert.ok(actor.execution.field148< -448||actor.execution.field140>1472);
 assert.equal(f.registered.length,3);
 const other=createNativeSceneLairs(f.world);other.ensure(f.area);assert.equal(f.registered.length,3);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('enabling a room after entry distributes the real shared mouse into its new hidden lair',()=>{
 const f=fixture(),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4));
 f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,mouse);f.world.global66a860=1;
 f.api.ensure(f.area);
 const lair=f.heap.readPointer(f.area.field680,0),host=lair.execution.field3430;
 assert.equal(mouse.execution.field3b64,host);assert.equal(host.field114,1);assert.equal(f.heap.readPointer(host.field110,0),mouse);
 const before=mouse.execution.field140;f.shell.field2ac.left=-448;f.api.ensure(f.area,false);
 assert.equal(mouse.execution.field140,before-448);assert.equal(f.heap.stackDiagnostics().frames,0);
});
