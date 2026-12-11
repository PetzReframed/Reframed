import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBannerSpriteConstruction,NATIVE_BANNER_SPRITE_TABLES as T} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeBannerPhases} from '../../web/petz/native-banner-phases.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],shell={flag2d:1,field30:1,field278:1,field274:2},world={...heap.hostServices,getShlGlobals:()=>shell,global66a810:{field50:0},global647d28:heap.registerStaticStorage(new Uint8Array(576)),nextUnixTime:()=>{events.push('time');return 123;},nextRandom:()=>{events.push('random');return 0;}};const actor=createNativeBannerSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3ec4));world.allocatePetUpdateRectHistory=world.allocateNativePetConstruction;world.freePetUpdateRectHistory=world.freeNativePetConstruction;world.getPettingSpriteRect=()=>({left:1,top:2,right:101,bottom:42});const api=createNativeBannerPhases(world,(_host,phase)=>events.push(['base',phase]));const descriptor=()=>{const raw=world.allocateNativePetConstruction(576),v=createNativeHeapRecordViews(heap,raw).record(0,576);v.field208=2;v.field20c=0;v.field210=0;v.field214=0;v.field234=1;v.field238=10;return{raw,v};};return{heap,world,actor,s:actor.execution,shell,events,api,descriptor};}
test('Banner eligibility preserves time calls and shell/mode rejection branches',()=>{const f=fixture(),d=f.descriptor();assert.equal(f.api.eligible(f.actor,d.raw),true);assert.equal(f.events.length,3);for(const [field,value] of [['field208',-1],['field20c',-1],['field20c',2],['field210',-1],['field210',2],['field214',-1],['field214',2],['field214',3]]){const x=f.descriptor();x.v[field]=value;f.events.length=0;assert.equal(f.api.eligible(f.actor,x.raw),false);assert.deepEqual(f.events,['time','time']);}d.v.field214=1;assert.equal(f.api.eligible(f.actor,d.raw),true);});
test('Bitmap banner countdown decrements once and advances blink to4 only',()=>{const f=fixture();f.s.field3e68=1;f.s.field3ea8=5;f.s.field3e98=5;f.s.field3eac=3;f.api.history(f.actor);assert.equal(f.s.field3ea8,4);assert.equal(f.s.field3eac,4);assert.equal(f.s.field3ba4,1);assert.deepEqual(f.events,[['base',4]]);f.api.history(f.actor);assert.equal(f.s.field3ea8,3);assert.equal(f.s.field3eac,4);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Banner cycle shuffles actual loaded records with shared RNG and selects next eligible row',()=>{const f=fixture(),rows=f.world.allocateNativePetConstruction(1152),a=f.descriptor(),b=f.descriptor();a.v.field0=11;b.v.field0=22;rows.set(a.raw);rows.set(b.raw,576);f.world.global66a1f8=f.heap.registerStaticStorage(new Uint8Array(12));const v=createNativeHeapRecordViews(f.heap,f.world.global66a1f8);v.pointers.add(0);const list=v.record(0,12);list.field0=rows;list.field4=2;list.field8=2;f.api.history(f.actor);assert.equal(f.s.field3ea4,1);assert.equal(f.s.field3ea8,10);assert.equal(f.s.field3eac,0);assert.equal(new DataView(f.heap.bytes(f.actor,0x3c60,4).buffer,f.heap.bytes(f.actor,0x3c60,4).byteOffset).getInt32(0,true),22);assert.equal(f.events.filter(x=>x==='random').length,5);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('a text hint gets reading time without shortening longer entries, and a pending event can interrupt',()=>{
 for(const authored of [100,240]){
  const {world,actor,api,s,descriptor}=fixture(),tip=descriptor();
  tip.raw[0]=65;tip.v.field208=0;tip.v.field238=authored;
  world.global647d28=tip.raw;
  const alloc=world.allocateNativePetConstruction;world.global663500=alloc(0xa4);world.global663500.fill(0);
  Object.assign(world,{getNativeBannerUpdateStackBytes:(_actor,n)=>new Uint8Array(n),
   getNativeSurfaceTextStackBytes:n=>new Uint8Array(n),global6626b8:{},createFontA:()=>({}),
   selectObject:()=>({}),deleteObject:()=>{},getTextExtentPoint32A:(_dc,_text,_n,size)=>{size.field0=16;size.field4=12;}});
  s.field148=800;s.field14c=35;
  api.history(actor);
  assert.equal(s.field3ea8,Math.max(160,authored)-1);
  assert.equal(s.field3eac,0);
  const event=descriptor();world.global647d28=event.raw;
  while(s.field3ea8>=authored-28){
   api.history(actor);assert.equal(s.field3e68,0);assert.equal(s.field3eac,0);
  }
  api.history(actor);assert.equal(s.field3e68,2);assert.equal(s.field3ea8,9);
 }
});
test('Banner bitmap module miss clears selection after retiring old bitmap',()=>{const f=fixture(),d=f.descriptor(),old={field0:{address:99}};f.s.field3c24=old;f.world.destroyNativeBitmap=(value,flag)=>{assert.equal(value,old);assert.equal(flag,1);f.events.push('destroy');};f.world.loadNativeBannerModule=(_shell,path,mode,a,b)=>{assert.deepEqual([mode,a,b],[1,-1,-1]);assert.equal(path.byteLength,316);f.events.push('module');return null;};assert.equal(f.api.loadBitmap(f.actor,d.raw),null);assert.equal(d.v.field208,-1);assert.deepEqual(f.events,['destroy','module']);});
test('Banner bitmap catches only native load errors and preserves native previous error code',()=>{for(const native of [false,true]){const f=fixture(),d=f.descriptor(),error=Object.assign(Error('module'),native?{nativeCode:9}:{}),state={code:9};f.world.getRawMemoryErrorState=()=>state;f.world.loadNativeBannerModule=()=>{throw error;};if(native){assert.equal(f.api.loadBitmap(f.actor,d.raw),0);assert.deepEqual(state,{code:0,previousCode:9});}else{assert.throws(()=>f.api.loadBitmap(f.actor,d.raw),e=>e===error);assert.equal(state.code,9);}assert.equal(d.v.field208,-1);}});
test('Banner cycle empty-vector divide fault preserves completed native history stores',()=>{const f=fixture();f.world.global66a1f8=f.heap.registerStaticStorage(new Uint8Array(12));assert.throws(()=>f.api.history(f.actor),e=>e.nativeCode===0xc0000094);assert.equal(f.s.field3ba4,1);assert.equal(f.s.flag3666,1);assert.equal(f.events.filter(x=>x==='random').length,0);});
test('Banner canonical input phase traverses actual children and rejects cloned Host',()=>{const f=fixture();f.api.invoke(f.actor,T.host,0);assert.deepEqual(f.events,[['base',0]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.invoke(f.actor,{...T.host},0),/canonical Host/);});
