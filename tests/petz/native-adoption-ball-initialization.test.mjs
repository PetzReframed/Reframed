import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
function fixture(kind){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${kind==='yarn'?'Yarn Ball':'Rubber Star Ball'}.toy`),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(kind==='yarn'?0x3cdc:0x3c7c),kind,module);return{heap,world,actor,api:createNativeAdoptionBallInitialization(world)};}
test('Yarn preserves unconditional scale store and exact eleven shared random samples',()=>{const f=fixture('yarn'),s=f.actor.execution;f.api.properties(f.actor,s.field0,0,0);assert.equal(s.field138,1);let count=0;f.world.nextRandom=()=>{count++;return 44;};f.api.properties(f.actor,s.field0,1,0);assert.equal(count,11);for(const [index,value]of[[2,1],[6,2],[7,10],[8,35],[9,35],[10,4],[11,45],[19,75],[23,35],[24,90],[25,90],[26,75],[27,35],[35,50]])assert.equal(s[`field${(0x3ac4+index*4).toString(16)}`],value);});
test('Rubber chance table and common branch consume different source RNG counts',()=>{for(const chance of [0,1,2,3,4,5]){const f=fixture('star');let count=0;f.world.nextRandom=()=>++count===10?chance*4:4;f.api.properties(f.actor,f.actor.execution.field0,1,0);assert.equal(count,chance<5?10:11);assert.equal(f.actor.execution.field3aec,chance<5?[1,1,33,33,99][chance]:2);}});
test('property dispatch preserves table captured before random callback mutation',()=>{const f=fixture('star'),original=f.actor.execution.field0,changed={},calls=[];f.world.invokeNativeStarterToyVirtual=(actor,table,slot,index,value)=>calls.push([table,slot,index,value]);f.world.nextRandom=()=>{f.actor.execution.field0=changed;return 0;};f.api.properties(f.actor,original,1,0);assert.equal(calls[3][0],original);assert.equal(calls[4][0],changed);});
test('Ball assets publish and load both actual Filmstrip slots before sounds and Banner',()=>{const f=fixture('yarn'),events=[],name=Buffer.from('Ball_Y1\0');f.world.global663324=[{}];Object.assign(f.world,{getNativeStarterToyAssetsScratch:(_a,n)=>f.heap.registerStackStorage(new Uint8Array(n).fill(0xa5)),loadNativeStarterToyString:(_m,_id,out)=>out.set(name),constructNativePetz5Filmstrip:raw=>{raw.field112=7;return raw;},loadNativePetz5Filmstrip:(strip,path)=>{assert.ok(f.actor.execution.field3c24===strip||f.actor.execution.field3c60===strip);events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString());},loadNativeStarterToySounds:(_a,path)=>events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString()),loadNativeStarterToyBanner:(_a,_m,_t,path)=>events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString())});f.api.assets(f.actor);assert.deepEqual(events,['\\Art\\Sprites\\Toyz\\Ball_Y1\\Ball_Y1.spr','\\Art\\Sprites\\Toyz\\Ball_Y1\\Ball_Y1_Away.spr','\\Art\\Sprites\\Toyz\\Ball_Y1\\Sounds_Ball_Y1.txt','\\Art\\Sprites\\Toyz\\Ball_Y1\\BEvent_Ball_Y1.txt']);assert.equal(f.actor.execution.field3c24.field112,0);assert.equal(f.actor.execution.field3c60.field112,0);});
test('standard Sprite_Ball modules construct as the star layout and write their own +2e4 rows',()=>{
 const expected={
  'Tennis Ball':[[2,1],[6,4],[7,9],[8,20],[9,15],[11,45],[19,50],[23,20],[25,90],[26,90],[27,15],[35,5],[10,4]],
  'Jingle Ball':[[2,1],[6,0],[7,13],[8,15],[9,35],[10,2],[19,35],[25,90],[26,75],[27,45],[33,90]],
  'Soccer Ball':[[2,1],[6,0],[7,9],[8,40],[9,30],[11,45],[19,40],[23,5],[25,90],[26,80],[27,15],[35,50],[10,2]],
  'Rubber Duo Ball':[[2,1],[6,6],[7,9],[8,35],[9,35],[11,45],[19,55],[23,15],[25,90],[26,90],[27,15],[35,50],[10,1]],
  'Red And Yellow Circus Ball':[[2,1],[6,2],[7,8],[8,35],[9,15],[10,4],[11,25],[12,15],[23,35],[25,75],[26,15],[35,50]],
  'Striped Circus Ball':[[2,1],[6,5],[7,8],[8,35],[9,15],[10,4],[11,25],[12,15],[23,35],[25,75],[26,15],[35,50]]
 };
 for(const [name,rows] of Object.entries(expected)){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`);
  const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),'star',module),s=actor.execution,calls=[];
  assert.equal(s.field0.module,module);assert.equal(s.field0.rva,0x249c);
  world.invokeNativeStarterToyVirtual=(_a,_t,slot,index,value)=>calls.push([index,value]);
  createNativeAdoptionBallInitialization(world).properties(actor,s.field0,1,0);assert.deepEqual(calls,rows,name);
 }
});
