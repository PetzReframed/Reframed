import test from 'node:test';
import {itemAdjectiveRows} from '../../web/petz/browser-item-file.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction,nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};const module={container:'Toyz/Bone.toy',sha256:'559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53'},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'bone',module);return{heap,world,actor,module,api:createNativeAdoptionStarterToyInitialization(world)};}
test('DoInitDownload reloads original WORD after aliased copy and copied ID overwrite',()=>{
 const f=fixture(),s=f.actor.execution,info=f.heap.bytes(f.actor,0x3694,0x430);info.fill(0);info[0]=42;
 f.api.download(f.actor,info,null);assert.equal(s.field3694,-1);assert.equal(s.field3692,-1);
});
test('InitToy orders actual argument forwarding, resource callbacks, registration and live table reloads',()=>{
 const f=fixture(),events=[],table={};f.world.invokeNativeStarterToyVirtual=(a,t,slot,...args)=>{events.push(slot);if(slot===0x1f4){assert.equal(args[1],6);a.execution.field0=table;}else assert.equal(t,table);};
 f.world.registerNativeStarterToy=()=>events.push('register');f.api.initialize(f.actor,1,0);
 assert.deepEqual(events,[0x1f4,0x2e0,0x2e4,'register',0x2e8,0x1ac]);assert.equal(f.actor.execution.field3b6c,0);assert.equal(f.actor.execution.flag3b78,1);
});
test('editor game adjectives follow the stock draws before registration and leave restores alone',()=>{
 for(const first of [0,1]){
  const f=fixture(),events=[];
  f.world.editorItemAdjectives=module=>{
   assert.equal(module,f.module);
   return itemAdjectiveRows(module.container,{color:5,material:9});
  };
  f.world.invokeNativeStarterToyVirtual=(actor,table,slot,...args)=>{
   if(slot===0x2e4)events.push('stock');
   if(slot===0x190)events.push(args);
  };
  f.world.registerNativeStarterToy=()=>events.push('register');
  f.api.initialize(f.actor,first,0);
  assert.deepEqual(events,first?['stock',[6,5],[7,9],'register']:['stock','register']);
 }
});
test('editor game adjectives resolve the custom loaded item module from field4 when present',()=>{
 const f=fixture(),events=[];
 const customModule={container:'Toyz/Custom Bone.toy',importedItem:true};
 f.actor.execution.field4={field0:0x5a896c,field10:customModule,field14:null,field18:null};
 f.world.editorItemAdjectives=module=>{
  assert.equal(module,customModule);
  return itemAdjectiveRows(module.container,{color:3,material:11});
 };
 f.world.invokeNativeStarterToyVirtual=(actor,table,slot,...args)=>{
  if(slot===0x190)events.push(args);
 };
 f.world.registerNativeStarterToy=()=>{};
 f.api.initialize(f.actor,1,0);
 assert.deepEqual(events,[[6,3],[7,11]]);
});
test('Edible assets publish Filmstrip before loading, then sounds and banner using same native path scratch',()=>{
 const f=fixture(),events=[];f.world.global663324=[{}];
 f.world.getNativeStarterToyAssetsScratch=()=>f.heap.registerStackStorage(new Uint8Array(0x204).fill(0xcc));
 f.world.loadNativeStarterToyString=(_m,_i,out)=>{out.set([66,111,110,101,0]);return 4;};
 f.world.constructNativePetz5Filmstrip=raw=>createNativeHeapRecordViews(f.heap,raw).record(0,0x150,{words:[0x112]});
 const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
 f.world.loadNativePetz5Filmstrip=(strip,path)=>{assert.equal(f.actor.execution.field3c60,strip);events.push(text(path));};
 f.world.loadNativeStarterToySounds=(_a,path)=>events.push(text(path));f.world.loadNativeStarterToyBanner=(_a,_m,_t,path)=>events.push(text(path));
 f.api.assets(f.actor);assert.deepEqual(events,['\\Art\\Sprites\\Toyz\\Bone\\Bone_Away.spr','\\Art\\Sprites\\Toyz\\Bone\\Sounds_Bone.txt','\\Art\\Sprites\\Toyz\\Bone\\BEvent_Bone.txt']);assert.equal(f.actor.execution.field3c60.field112,0);
});
test('module properties register first and capture each property receiver table before random callbacks',()=>{
 const f=fixture(),table=f.actor.execution.field0,changed={},calls=[];let count=0;
 f.world.getNativeStarterToyModuleStatic=(m,rva,n)=>{assert.equal(m,f.module);assert.equal(rva,0x3064);assert.equal(n,5);return {};};
 f.world.invokeNativeStarterToyVirtual=(_a,t,slot,...args)=>calls.push([t,slot,...args]);
 f.world.nextRandom=()=>{count++;f.actor.execution.field0=changed;return 40;};
 f.api.properties(f.actor,table,1,0);assert.equal(calls[0][1],0x318);assert.equal(count,7);assert.equal(calls[4][0],table);assert.equal(calls[5][0],changed);
 assert.deepEqual(calls.slice(1).map(row=>row.slice(2)),[[2,4],[6,0],[7,11],[8,50],[9,65],[10,40],[11,80],[12,25],[19,100],[20,85],[26,55]]);
});
test('Bone rotation getters consume only the native RNG draws and immediate rotation writes real Fudgers',()=>{
 const f=fixture(),table=f.actor.execution.field0,draws=[64,0,64,4,0];let count=0;
 f.world.nextRandom=()=>draws[count++];
 assert.equal(f.api.invoke(f.actor,table,0x330,1),8);
 assert.equal(f.api.invoke(f.actor,table,0x32c,1),0);assert.equal(count,1);
 assert.equal(f.api.invoke(f.actor,table,0x32c,0),-120);
 assert.equal(f.api.invoke(f.actor,table,0x328,0),-8);assert.equal(count,5);
 f.api.invoke(f.actor,table,0x110,12,129,-128,1);
 const raw=f.heap.bytes(f.actor),view=new DataView(raw.buffer,raw.byteOffset,raw.length);
 assert.equal(view.getInt32(0x360,true),12);assert.equal(view.getInt32(0x2a8,true),-128);
 f.api.invoke(f.actor,table,0x110,7,8,9,0);
 assert.equal(view.getInt32(0x358,true),2);assert.equal(raw[0x384],0);assert.equal(view.getInt32(0x360,true),7);
});

test('toy asset automatic bytes unwind native errors but retain host diagnostic frames',()=>{for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('resource'),native?{nativeCode:9}:{});f.world.global663324=[{}];f.world.getNativeStarterToyAssetsScratch=(_a,n)=>new Uint8Array(n);f.world.loadNativeStarterToyString=()=>{throw error;};assert.throws(()=>f.api.assets(f.actor),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
function stickFixture(container='Toyz/Stick.toy'){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};const sha256={'Toyz/Stick.toy':'d44b774b51614f1fef1ff407763bfacab946bd396078ff840de262e7dd31ab94','Toyz/Driftwood.toy':'5bb3c9f4ffc4621516e6bfc6d4ce291973bbf68b53af608474063ccbc460ea0a'}[container],module={container,sha256},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'stick',module);return{heap,world,actor,module,api:createNativeAdoptionStarterToyInitialization(world)};}
test('Sprite_Stic4a3c90 publishes Stick tables, mouth ball0 and +3c6c 6; Driftwood shares the RVAs',()=>{
 for(const container of ['Toyz/Stick.toy','Toyz/Driftwood.toy']){
  const f=stickFixture(container),s=f.actor.execution;
  assert.equal(nativeStarterToyKind(s.field0),'stick');assert.deepEqual([s.field0.module,s.field0.rva],[f.module,0x24e4]);
  assert.deepEqual([s.field3430.field0.rva,s.field364c.field0.rva,s.field3ca8.field0.rva],[0x24b0,0x24a0,0x2490]);
  assert.deepEqual([s.field3c68,s.field3c6c,s.flag365c,s.flag3660,s.field130.rva,s.field3434.rva],[0,6,1,1,0x2824,0x281c]);
 }
 assert.throws(()=>stickFixture('Toyz/Bone.toy'),/verified canonical toy module/);
});
test('Stick module properties10001110 write its rows and end with adjective22 30',()=>{
 const f=stickFixture(),table=f.actor.execution.field0,calls=[];let count=0;
 f.world.getNativeStarterToyModuleStatic=()=>({});f.world.invokeNativeStarterToyVirtual=(_a,t,slot,...args)=>calls.push([slot,...args]);
 f.world.nextRandom=()=>{count++;return 40;};
 f.api.properties(f.actor,table,1,0);assert.equal(count,7);assert.equal(calls[0][0],0x318);
 assert.deepEqual(calls.slice(1).map(row=>row.slice(1)),[[2,29],[6,9],[7,12],[8,65],[9,65],[10,40],[11,100],[19,100],[20,85],[26,85],[34,65],[22,30]]);
});
test('Stick rotation getters: +324 -96, +328/+32c draw rand%17-8 when the flag is set',()=>{
 const f=stickFixture(),table=f.actor.execution.field0,draws=[64,0,64,4];let count=0;
 f.world.nextRandom=()=>draws[count++];
 assert.equal(f.api.invoke(f.actor,table,0x324),-96);
 assert.equal(f.api.invoke(f.actor,table,0x32c,1),8);assert.equal(count,1);
 assert.equal(f.api.invoke(f.actor,table,0x328,0),-120);assert.equal(count,3);
 assert.equal(f.api.invoke(f.actor,table,0x330,1),-7);
});
test('Sprite_Tugs4a5a00 rewrites the Edible tail; Tug +2e4 draws adjective10 as rand%5+28',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const module={container:'Toyz/Tug Toy.toy',sha256:'22b741b5c8320091ce926f4a217ee8bbd649a6b958f7b5fbc4cc09b5182affc0'},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'tug',module),s=actor.execution;
 assert.equal(nativeStarterToyKind(s.field0),'tug');assert.deepEqual([s.field0.rva,s.field130.rva],[0x24dc,0x281c]);
 assert.deepEqual([s.field3c68,s.field3c6c,heap.bytes(actor)[0x3c70],s.field3c74,s.field3c78,s.field3c8c,s.field3c90,s.flag2d38],[13,16,1,100,-64,64,0,1]);
 const api=createNativeAdoptionStarterToyInitialization(world),calls=[];let count=0;
 world.getNativeStarterToyModuleStatic=()=>({});world.invokeNativeStarterToyVirtual=(_a,_t,slot,...args)=>calls.push([slot,...args]);world.nextRandom=()=>{count++;return 40;};
 api.properties(actor,s.field0,1,0);assert.equal(count,7);
 assert.deepEqual(calls.slice(1).map(row=>row.slice(1)),[[2,35],[6,2],[7,9],[8,65],[9,65],[10,28],[11,100],[19,85],[20,100],[26,65]]);
 delete world.invokeNativeStarterToyVirtual;count=0;assert.equal(api.invoke(actor,s.field0,0x32c,0),0);assert.equal(api.invoke(actor,s.field0,0x324),0);assert.equal(count,0);
});
