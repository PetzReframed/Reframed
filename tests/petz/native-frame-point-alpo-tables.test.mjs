// Every AlpoSprite table answers the frame point slots (the case covered: a pet on a Family
// Room ledge whose script looks at the Window, Sprite_WinF rva 6d80, asked its +34).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeFamilyRoomBackground,nativeFamilyRoomBackgroundTables} from '../../web/petz/native-family-room-background.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativeFramePointVirtuals} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativeFrameUpdate} from '../../web/petz/native-frame-update.js';
import {isNativeAlpoSpriteTable} from '../../web/petz/native-alpo-sprite-tables.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';

const GAME=process.env.PETZ_GAME_DIR,skip=!GAME;
const original=container=>{const bytes=readFileSync(join(GAME,'Resource',...container.split('/')));return Object.freeze({container,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});};
// The inventory, read back from the module source (the Python audit pins it to the RTTI).
const source=readFileSync(new URL('../../web/petz/native-alpo-sprite-tables.js',import.meta.url),'utf8');
const EXE=[...source.match(/const EXE=new Set\(\[([^\]]*)\]\)/)[1].matchAll(/0x[0-9a-f]+/g)].map(m=>Number(m[0]));
const MODULES=[...source.matchAll(/^"([^"]+)":\['([0-9a-f]{64})',([^\]]*)\],$/gm)].map(m=>({container:m[1],sha256:m[2],rvas:m[3].split(',').map(Number)}));

function world(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...heap.hostServices};
 createNativeSharedWorldRouting(w,heap).install();
 return {heap,world:w};
}

test('the inventory holds the 612 AlpoSprite tables',()=>{
 assert.equal(EXE.length,116);assert.equal(MODULES.length,392);
 assert.equal(MODULES.reduce((n,m)=>n+m.rvas.length,0),496);
});

test('a pet whose script looks at the original Family Room Window pops its script (RF-7A38D582)',{skip},async()=>{
 const {heap,world:w}=world(),module=original('Area/Family Room.env');
 const window=createNativeFamilyRoomBackground(w).construct(w.allocateNativePetConstruction(0x3c74),module,'foreground');
 assert.equal(window.execution.field0,nativeFamilyRoomBackgroundTables(module,'foreground').root);
 assert.equal(window.execution.field0.rva,0x6d80); // Sprite_WinF
 Object.assign(window.execution,{field140:400,field144:120,field148:521,field14c:251});
 const breed=await createNativeBreedStartupValues({},readFileSync(join(GAME,'Resource','Catz','Calico.cat')),w);
 const pet=createNativeActorStorage(heap,w.allocateNativePetConstruction(0x4be4),'pet'),s=pet.execution;
 s.field0=breed.vtable;Object.assign(s,{field140:100,field144:200,field148:180,field14c:300});
 // The script's look-at target is the Window (+3384), not an eye-only gaze (+3034 clear).
 s.field3384=window;s.field3374=0;s.flag3034=0;s.field3364=0;s.field2d54=0;s.field3e18=-1;
 s.field3080={field150:0,fieldc:{field184:{field87c:3}}};s.field32ec=null;Object.assign(s,{field303c:10,field3044:0,field32dc:0,flag3048:0});
 pet.fudgers['0x408'].field14=-80;pet.fudgers['0x408'].field18=80;
 for(const offset of ['0xb38','0xa80'])pet.fudgers[offset]={...pet.fudgers[offset],field8:0,field4:0,field20:0};
 pet.stackReset={activeStack:0,stacks:[{field90:2,field98:1}]};
 const gaze=[],heads=[],c4=w.frameUpdatePointC4;
 w.frameUpdatePointC4=(a,point,side)=>{heads.push([a,{...point},side]);return c4.call(w,a,point,side);};
 Object.assign(w,{getPetFrameUpdateTick:()=>416,getFrameUpdateDrawRect:a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c}),
  saveStackPlaybackReference(){},stepStackCommands:()=>({kind:'empty',frame:null,continuation:0x484a86}),updateFrameUpdateFrame(){},getFrameUpdateAlignment:()=>0,
  moveStackPlaybackRect(){},constrainFrameUpdateRect(){},contactFrameUpdate(){},publishFrameUpdateRect(){},
  getGazeDrawRect:a=>createNativeFramePointVirtuals(w).invoke(a,a.execution.field0,0x28),
  getGazeBallOffset:(a,resources,base,rect,ball)=>{gaze.push(ball);return {x:0,y:0};}});
 const output={};
 assert.equal(createNativeFrameUpdate(pet,w).popPetScript(output),false);
 assert.equal(output.value,0);
 // The +c4 head target ran on the Window's +34 point; the pet lies below it (side -1).
 assert.deepEqual(heads,[[pet,{x:460,y:185},-1]]);assert.deepEqual(gaze,[3]);
 assert.deepEqual([s.field1d0,s.field1d4],[140,250]);
 // The pet's +54/+58 compare its bottom 300 with the Window's live +28 bottom 251.
 assert.equal(w.frameUpdateCompare54(pet,window),1);assert.equal(w.frameUpdateCompare58(pet,window),0);
 assert.deepEqual(w.getFrameUpdateHoldPoint(pet,window),{x:460,y:185});
});

test('the four original Family Room scenery classes answer every frame point slot',{skip},()=>{
 const {heap,world:w}=world(),module=original('Area/Family Room.env'),api=createNativeFramePointVirtuals({});
 for(const[kind,size,rva]of[['background',0x3c9c,0x6a14],['foreground',0x3c74,0x6d80],['weather',0x3c94,0x66a0],['fire',0x3c6c,0x70c4]]){
  const actor=createNativeFamilyRoomBackground(w).construct(w.allocateNativePetConstruction(size),module,kind),s=actor.execution;
  assert.equal(s.field0.rva,rva,kind);assert.equal(isNativeAlpoSpriteTable(s.field0),true,kind);
  Object.assign(s,{field140:-5,field144:10,field148:4,field14c:31});
  assert.deepEqual(api.invoke(actor,s.field0,0x34),{x:0,y:20},kind);
  assert.deepEqual({...api.invoke(actor,s.field0,0x28)},{left:-5,top:10,right:4,bottom:31},kind);
 }
 void heap;
});

test('every AlpoSprite table answers +28 +34 +54 +58 from the live rectangle',()=>{
 const api=createNativeFramePointVirtuals({invokeUnknownNativeFramePointVirtual:()=>assert.fail('unrouted AlpoSprite table')});
 const other={execution:{field0:{address:0x5b7e28},field140:0,field144:0,field148:0,field14c:50}};
 const tables=[...EXE.map(address=>Object.freeze({address})),...MODULES.flatMap(m=>{const module=Object.freeze({container:m.container,sha256:m.sha256});return m.rvas.map(rva=>Object.freeze({module,rva}));})];
 assert.equal(tables.length,612);
 for(const table of tables){
  const actor={execution:{field0:table,field140:10,field144:20,field148:31,field14c:41}};
  assert.deepEqual(api.invoke(actor,table,0x34),{x:20,y:30});
  assert.equal(api.invoke(actor,table,0x28).bottom,41);
  assert.equal(api.invoke(actor,table,0x58,other),1);assert.equal(api.invoke(actor,table,0x54,other),0);
 }
});

test('tables outside the inventory still require the owner virtual',()=>{
 const m=MODULES.find(m=>m.container==='Area/Family Room.env'),module=Object.freeze({container:m.container,sha256:m.sha256});
 const forged=Object.freeze({container:m.container,sha256:'0'.repeat(64)});
 for(const table of[Object.freeze({module,rva:0x6d4c}) /*Sprite_WinF Host table*/,Object.freeze({module:forged,rva:0x6d80}),Object.freeze({address:0x5b70f0}) /*Mouse Host*/,Object.freeze({module:{container:'Toyz/None.toy',sha256:m.sha256},rva:0x6d80})]){
  assert.equal(isNativeAlpoSpriteTable(table),false);
  assert.throws(()=>createNativeFramePointVirtuals({}).invoke({execution:{field0:table}},table,0x34),/invokeUnknownNativeFramePointVirtual/);
 }
 for(const value of[null,undefined,0,0x6d80,'table'])assert.equal(isNativeAlpoSpriteTable(value),false);
});

test('canonical EXE scenery tables are inventory tables',()=>{
 for(const table of[NATIVE_CASE_TABLES.root,NATIVE_WEATHER_PARTICLE_TABLES.snow.root,NATIVE_WEATHER_PARTICLE_TABLES.rain.root,NATIVE_WEATHER_PARTICLE_TABLES.base.root])assert.equal(isNativeAlpoSpriteTable(table),true);
});
