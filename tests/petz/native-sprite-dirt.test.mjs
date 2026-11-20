import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteDirt,isNativeDirtTable} from '../../web/petz/native-sprite-dirt.js';
import {nativeStarterToyKind,nativeStarterToyHostKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';

// Sprite_Dirt499ef0/499fc0/499fb0 and DownloadArea::GetDirtHere4b0810.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeSpriteDirt(world);
 const make=()=>api.construct(world.allocateNativePetConstruction(0x3cb4),1);return{heap,world,api,make};}
const text=bytes=>Buffer.from(bytes.subarray(0,bytes.indexOf(0))).toString('latin1');
test('construction publishes the dirt tables over EdibleSprite and clears only +3665/+3667/+366a',()=>{
 const f=fixture(),dirt=f.make(),s=dirt.execution;
 assert.equal(s.field0.address,0x5aeec0);assert.equal(s.field3430.field0.address,0x5aee8c);assert.equal(s.field364c.field0.address,0x5aee7c);assert.equal(s.field3ca8.field0.address,0x5aee6c);
 assert.equal(isNativeDirtTable(s.field0),true);assert.equal(nativeStarterToyKind(s.field0),'dirt');assert.equal(nativeStarterToyHostKind(s.field3430.field0),'dirt');
 assert.deepEqual([s.field130.address,s.field130.field0,s.field130.field4,s.field3434.address,s.field3434.field0,s.field3434.field4],[0x5af200,-0x130,0x3b78,0x5af1f8,-4,0x874]);
 assert.deepEqual([s.flag3665,s.flag3667,s.flag366a],[0,0,0]);assert.equal(s.field3ca8.field4,s.field3ca8);
 assert.throws(()=>f.api.construct(f.world.allocateNativePetConstruction(0x3c8c),1),/0x3cb4/);
});
test('dirt answers type0xcb, keeps the inherited +2b0 RET16 and the EdibleSprite +324/+328/+330 bodies',()=>{
 const f=fixture(),dirt=f.make();f.world.nextRandom=()=>4*20;
 assert.equal(f.api.virtual(dirt,0x188),0xcb);assert.equal(f.api.virtual(dirt,0x2b0,1,2,3,4),undefined);
 assert.equal(f.api.virtual(dirt,0x324),0);assert.equal(f.api.virtual(dirt,0x328,0),0);assert.equal(f.api.virtual(dirt,0x32c,0),0);assert.equal(f.api.virtual(dirt,0x330,0),20%17-8);
});
test('Init 499fc0 builds LoadInfo Dirt2000, Init(info,6), parks, runs Edible Init3D with the surface name and writes six adjectives',()=>{
 const f=fixture(),dirt=f.make(),s=dirt.execution,events=[];
 f.world.mapNativeLoadInfoId=id=>{events.push(['loadinfo',id]);return 2042;};
 f.world.invokeNativeStarterToyVirtual=(a,t,slot,...args)=>{assert.equal(a,dirt);
  if(slot===0x1f4){assert.equal(args[0].field0,2042);events.push(['1f4',args[1]]);return;}
  if(slot===0x318){events.push(['318',typeof args[0]==='string'?args[0]:text(args[0]),args[1],args[2]]);return;}
  if(slot===0x190){events.push(['190',args[0],args[1]]);return;}
  throw Error('unexpected slot '+slot.toString(16));};
 f.world.registerNativeDirt4cdca0=a=>events.push(['register',a===dirt,s.field3b6c,s.flag3b78]);
 const name=new Uint8Array(8);name.set([...'Grass'].map(c=>c.charCodeAt(0)));
 f.api.virtual(dirt,0x334,2099,{field0:30,field4:40},name);
 assert.deepEqual(events,[['loadinfo',2000],['1f4',6],['318','Grass',0x3cb4,'Dirt'],['190',2,13],['190',6,9],['190',7,15],['190',8,60],['190',9,60],['190',10,100],['register',true,-40000,1]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('GetDirtHere names surfaces2/11 Grass/Sand, anything else Dirt, initializes with a2000-range id and moves into the area',()=>{
 const f=fixture(),area=f.heap.hostServices.allocateNativePetConstruction(16),events=[];area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;f.world.global66a810={manager:1};let surface;
 f.world.invokeNativeDirtAreaVirtual=(a,t,slot,point)=>{assert.equal(slot,0xb4);assert.equal(point.field0,40);return surface;};
 f.world.allocateNativeDirtId4ac930=n=>{events.push(['id',n]);return 2017;};
 f.world.invokeNativeDirtSpriteVirtual=(dirt,t,slot,id,point,name)=>{assert.equal(slot,0x334);events.push(['init',isNativeDirtTable(t),id,point.field0,text(name)]);};
 f.world.addNativeDirt4cdf00=(manager,dirt,scene,index)=>events.push(['add',manager===f.world.global66a810,scene===area,index]);
 for(const [value,name] of [[2,'Grass'],[11,'Sand'],[1,'Dirt'],[7,'Dirt']]){events.length=0;surface=value;const dirt=f.api.getDirtHere(area,{field0:40,field4:50});
  assert.ok(isNativeDirtTable(dirt.execution.field0));assert.deepEqual(events,[['id',2000],['init',true,2017,40,name],['add',true,true,-1]]);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a failed 0x3cb4 allocation returns null without initializing or moving anything',()=>{
 const f=fixture(),area={field0:NATIVE_DOWNLOAD_AREA_TABLES.root},events=[];f.world.global66a810=f.heap.hostServices.allocateNativePetConstruction(16);
 f.world.invokeNativeDirtAreaVirtual=()=>1;const allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>n===0x3cb4?null:allocate(n);
 f.world.invokeNativeDirtSpriteVirtual=()=>events.push('init');f.world.addNativeDirt4cdf00=()=>events.push('add');
 assert.equal(f.api.getDirtHere(area,{field0:0,field4:0}),null);assert.deepEqual(events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('deleting dirt (49d1e0) takes the edible destructor and returns the heap to its baseline',async()=>{
 const {createNativeAdoptionToyDestruction}=await import('../../web/petz/native-adoption-toy-destruction.js');
 const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});const before=f.heap.diagnostics(),dirt=f.make();
 createNativeAdoptionToyDestruction(f.world).deleteActor(dirt,1);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Host +8 RunUpdate49a0a0 clears the +384/+214/+2cc aim-bypass bytes before PopScript, not the edible update',()=>{
 const f=fixture(),dirt=f.make(),s=dirt.execution,seen=[];s.flag384=1;s.flag214=1;s.flag2cc=1;
 f.world.popNativeDirtScript=a=>{seen.push([a===dirt,s.flag384,s.flag214,s.flag2cc]);return 7;};
 f.world.runNativeEdibleAlpoUpdate=()=>{throw Error('dirt must not run the edible update');};
 assert.equal(f.api.runUpdate(dirt),7);assert.deepEqual(seen,[[true,0,0,0]]);
});
