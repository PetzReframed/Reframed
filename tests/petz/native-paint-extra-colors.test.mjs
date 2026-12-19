import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteLoading} from '../../web/petz/native-sprite-loading.js';
import {createNativePaintCan} from '../../web/petz/native-paint-can.js';
import {createNativePaintBrush} from '../../web/petz/native-paint-brush.js';
import {createNativePaintLifecycle,nativePaintActorView,NATIVE_PAINT_BASE_TABLES} from '../../web/petz/native-paint-lifecycle.js';
import {createNativePaintContact} from '../../web/petz/native-paint-contact.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import {nativeToySpriteTint} from '../../web/petz/native-filmstrip-color-remap.js';

function fixture(saved=new Map()){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owned=[],sprites=[];
 const shell={flag2c:1,flag2d:1,field30:1,flag2b:0};
 const platform=createBrowserOptionPlatform({namespace:'extra-paint-colors',storage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)}});
 const world={...heap.hostServices,...platform.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativePaintCanStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintBrushStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativeSpriteColorRemapStackBytes:n=>new Uint8Array(n)};
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const allocate=n=>{const raw=world.allocateNativePetConstruction(n);owned.push(raw);return raw;},loading=createNativeSpriteLoading(world);
 function film(){
  const raw=allocate(40),sprite=loading.construct(raw);sprites.push(sprite);sprite.field0=8;
  world.freeNativePetConstruction(sprite.field18);sprite.field18=world.allocateNativePetConstruction(24);
  const rows=heap.bytes(sprite.field18);new DataView(rows.buffer,rows.byteOffset,rows.length).setUint32(20,1,true);sprite.field1c=1;
  const bytes=Uint8Array.from([12,0,0,0,4,79,80,89,90,0x82,1,85]);
  sprite.field8=world.allocateNativePetConstruction(bytes.length);heap.bytes(sprite.field8).set(bytes);sprite.field4=bytes.length;
  return{fieldc:1,field148:{field84:[sprite],field88:1},sprite};
 }
 function actor(kind){
  const a=nativePaintActorView(allocate(kind==='can'?0x3c8c:0x3c7c),kind),s=a.execution;
  s.field0=NATIVE_PAINT_BASE_TABLES[kind].root;s.field130=NATIVE_PAINT_BASE_TABLES[kind].vb;
  s.field3c24=film();s.field3c60=film();s.field3c38=null;s.flag3438=0;s.flag366a=1;
  s.field3694=12;heap.bytes(a,0x3696,256).set(new TextEncoder().encode(kind==='can'?'Paint Can\0':'Paint Brush\0'));
  return a;
 }
 const can=actor('can'),brush=actor('brush'),dirty=[];
 function dispatch(a,_table,slot,...args){
  if(slot===0x2f0)return canApi.setColor(a,...args);
  if(slot===0x2ec)return brushApi.setColor(a,...args);
  if(slot===0x18c){assert.equal(a,brush);assert.deepEqual(args,[2]);return 19;}
  if(slot===0x4c){dirty.push(a);return;}
  if(slot===0x178)return a.execution.flag366a;
  return world.contactDispatch?.(a,slot,...args)??assert.fail('Unexpected paint slot '+slot.toString(16));
 }
 const canApi=createNativePaintCan(world,dispatch),brushApi=createNativePaintBrush(world,dispatch);
 world.enumerateNativePaintCanChildren=(_host,vector)=>{world.freeNativePetConstruction(vector.field0);vector.field0=world.allocateNativePetConstruction(4);vector.field4=vector.field8=1;heap.writePointer(vector.field0,0,brush);return 1;};
 const pixels=a=>[a.execution.field3c24,a.execution.field3c60].map(f=>[...heap.bytes(f.sprite.field8)]);
 return{heap,world,platform,allocate,can,brush,canApi,brushApi,dispatch,pixels,dirty,saved,close(){for(const sprite of sprites)loading.destroy(sprite);for(const raw of owned.reverse())world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(platform.diagnostics().openKeys,0);}};
}

test('all eighteen Can colors reach both Can films and the contained Brush without accumulating remaps',()=>{
 const f=fixture();f.can.execution.flag3438=1;
 for(const color of [...Array(18).keys(),7,17,0]){
  f.canApi.setColor(f.can,color);
  assert.equal(f.can.execution.field3c7c,color);assert.equal(f.brush.execution.field3c6c,color);
  const base=10+color*10,expected=[12,0,0,0,4,79,base,base+9,90,0x82,1,base+5];
  for(const actor of [f.can,f.brush])for(const pixels of f.pixels(actor))assert.deepEqual(pixels,expected);
 }
 assert.equal(f.dirty.length,42);f.close();
});

test('new Can and Brush colors persist through native options and restore using the saved identity',()=>{
 const saved=new Map(),first=fixture(saved);
 first.canApi.setColor(first.can,17);first.brushApi.setColor(first.brush,17);
 const lifecycle=createNativePaintLifecycle(first.world,first.dispatch);
 for(const [actor,kind]of [[first.can,'can'],[first.brush,'brush']])lifecycle.destroy(actor,kind,()=>{});
 first.close();
 const restored=fixture(saved),reader=createNativePaintLifecycle(restored.world,restored.dispatch);
 for(const [actor,kind,name]of [[restored.can,'can','Paint Can'],[restored.brush,'brush','Paint Brush']]){
  actor.execution.field3694=14;
  withNativeSavedToyReadIdentity(actor,{name,id:12},()=>reader.properties(actor,kind));
  assert.equal(actor.execution[kind==='can'?'field3c7c':'field3c6c'],17);
  for(const pixels of restored.pixels(actor))assert.deepEqual([pixels[6],pixels[7],pixels[11]],[180,189,185]);
 }
 restored.close();
});

test('custom paint reaches a contained Brush and reloads both active and away films from native options',()=>{
 const saved=new Map(),first=fixture(saved),color=0x12bc6d9;
 first.can.execution.flag3438=1;first.canApi.setColor(first.can,color);
 assert.equal(first.brush.execution.field3c6c,color);
 const lifecycle=createNativePaintLifecycle(first.world,first.dispatch);
 lifecycle.destroy(first.can,'can',()=>{});lifecycle.destroy(first.brush,'brush',()=>{});first.close();
 const f=fixture(saved),reader=createNativePaintLifecycle(f.world,f.dispatch);
 for(const kind of ['can','brush']){
  const actor=f[kind],s=actor.execution;
  reader.properties(actor,kind);
  assert.equal(kind==='can'?s.field3c7c:s.field3c6c,color);
  for(const film of [s.field3c24,s.field3c60]){
   const {shades,ramp}=nativeToySpriteTint(film.sprite.field8);
   assert.deepEqual([...shades],[0,0,0,0,0,0,1,10,0,0,0,6]);
   assert.deepEqual([...ramp.slice(8,11)],[217,198,43]);
  }
  f[kind+'Api'].setColor(actor,7);
  for(const film of [s.field3c24,s.field3c60])assert.equal(nativeToySpriteTint(film.sprite.field8),undefined);
 }
 f.close();
});

test('Can and Brush contact apply the highest new color to actual Ballz storage with original per-ball shades',()=>{
 for(const kind of ['can','brush']){
  const f=fixture(),actor=f[kind],target=nativePaintActorView(f.allocate(0x3c8c),'can');target.execution.field0={target:true};
  const node=prepareNativeBallzStorage(f.heap,f.allocate(0xb220)),lnz=createNativeLnzStorage(f.heap,f.allocate(0x1e274));
  node.fieldc=node;node.field184=lnz;node.field10dc=f.allocate(512*4);node.field10e0=512;node.field10e4=512;node.field7aec.fill(-1);
  lnz.field8=4;lnz.field3218=null;lnz.field35c8=2;lnz.field8cc.field0=null;lnz.field8cc.field4=0;lnz.field8cc.field8=0;
  lnz.fieldf7d4.fill(-1);lnz.fieldf7d4.set([2,2,2,3]);lnz.fielddfd4.set([17,149,200,47]);
  target.execution.field3080=node;
  f.world.getNativePaintCursor=()=>({execution:{field3cbc:0}});
  f.world.queryNativePaintCharacters=(_scene,vector)=>{f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(4);vector.field4=vector.field8=1;f.heap.writePointer(vector.field0,0,target);};
  f.world.getNativePaintCaseReference=record=>{record.field4=record;record.field8=record;record.fieldc=null;return record;};
  f.world.hitNativePaintColorGroup=()=>2;
  f.world.findNativePaintGroup=()=>0;f.world.countNativePaintGroup=()=>4;
  f.world.contactDispatch=(_actor,slot,...args)=>{
   if(slot===0x34){args[0].field0=kind==='brush'?38:20;args[0].field4=kind==='brush'?40:30;return args[0];}
   if(slot===0x28)return{field0:0,field4:0,field8:50,fieldc:60};
   if(slot===0x1b8||slot===0x1c||slot===0x790||slot===0x474||slot===0x2a8)return 0;
   if(slot===0x10)return 1;
   assert.fail('Unexpected contact slot '+slot.toString(16));
  };
  f[kind+'Api'].setColor(actor,17);createNativePaintContact(f.world,f.dispatch).paint(actor,kind);
  assert.deepEqual([...lnz.fieldd7d4.slice(0,4)],[187,189,182,0]);
  assert.deepEqual([...node.field78e9.slice(0,4)],[1,1,1,0]);assert.equal(node.field7aec[2],182);assert.equal(lnz.field35c0,182);
  f.close();
 }
});
