import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeBannerUpdate} from '../../web/petz/native-banner-update.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],shell={field2ac:{left:10,top:20,right:310,bottom:220},field274:2},cursor={};
 const world={...heap.hostServices,global647d28:new Uint8Array(576),global66a820:{field32a:new TextEncoder().encode('Family Room\0')},getShlGlobals:()=>shell,getCursorSprite:()=>cursor,getNativeBannerUpdateStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const actor=createNativeBannerSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3ec4));actor.execution.field3e68=-1;
 const api=createNativeBannerUpdate(world,(host,phase)=>{assert.equal(host,actor.execution.field3430);events.push(['children',phase]);});
 const bounds=(l,t,r,b)=>{const s=actor.execution;[s.field140,s.field144,s.field148,s.field14c]=[l,t,r,b];};
 function text(width,height){
  actor.execution.field3e68=0;const surface=world.allocateNativePetConstruction(0xa4);surface.fill(0);world.global663500=surface;
  let font;Object.assign(world,{global6626b8:{},getNativeSurfaceTextStackBytes:n=>new Uint8Array(n),createFontA:size=>({size}),selectObject:(_dc,value)=>{const old=font;font=value;return old;},getTextExtentPoint32A:(_dc,_text,_n,out)=>{events.push(['measure',font.size]);out.field0=width(font.size);out.field4=height(font.size);},deleteObject:()=>{}});
  return heap.bytes(actor,0x3c60,576);
 }
 return{heap,world,actor,shell,events,api,bounds,text};
}
test('Banner update traverses actual base children and sets bottom strip, depth and dirty flags',()=>{
 const f=fixture(),s=f.actor.execution;f.bounds(0,0,1,1);f.api.run(f.actor);
 assert.deepEqual(f.events,[['children',8]]);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[10,185,310,220]);assert.equal(s.field3b6c,30000);assert.equal(s.flag3b78,1);assert.equal(s.flag137,1);assert.equal(s.flag13c,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 s.flag137=0;s.flag13c=0;f.api.run(f.actor);assert.equal(s.flag137,0);assert.equal(s.flag13c,0,'unchanged bounds skip fitting and dirty');
 f.world.global66a820.field32a=new TextEncoder().encode('Fullscreen\0');f.api.run(f.actor);assert.deepEqual([s.field144,s.field14c],[153,188]);
 f.world.global66a820.field32a=new TextEncoder().encode('fullscreen\0');f.api.run(f.actor);assert.deepEqual([s.field144,s.field14c],[185,220]);
});
test('text fitting grows to last fitting size and preserves original equality thresholds',()=>{
 const f=fixture();f.bounds(0,0,108,111);f.actor.execution.field3eb0=12;const row=f.text(size=>size*5,()=>10);
 assert.equal(f.api.fitText(f.actor,row),20);assert.deepEqual(f.events.filter(e=>e[0]==='measure').map(e=>e[1]),[12,13,14,15,16,17,18,19,20,21]);
 f.events.length=0;f.actor.execution.field3eb0=20;assert.equal(f.api.fitText(f.actor,row),20);assert.deepEqual(f.events,[['measure',20]],'initial exact fit does not grow');
});
test('text fitting shrink requires strict fit, keeps minimum12 and reserves mode-specific width',()=>{
 const f=fixture();f.bounds(0,0,108,111);const row=f.text(size=>size*5,()=>10);f.actor.execution.field3eb0=24;
 assert.equal(f.api.fitText(f.actor,row),19);assert.deepEqual(f.events.map(e=>e[1]),[24,23,22,21,20,19]);
 f.events.length=0;f.shell.field274=1;f.actor.execution.field3eb0=24;assert.equal(f.api.fitText(f.actor,row),12);assert.deepEqual(f.events.map(e=>e[1]),[24,23,22,21,20,19,18,17,16,15,14,13,12]);
 f.bounds(0,0,9,12);f.events.length=0;assert.equal(f.api.fitText(f.actor,row),12);assert.deepEqual(f.events,[['measure',12]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('nontext fitting skips measurement and measurement failures retain exact native scratch prefix',()=>{
 const f=fixture(),row=f.heap.bytes(f.actor,0x3c60,576);assert.equal(f.api.fitText(f.actor,row),24);assert.equal(f.heap.stackDiagnostics().frames,0);
 for(const native of [false,true]){const g=fixture(),r=g.text(()=>1,()=>1),error=Object.assign(Error('measure'),native?{nativeCode:5}:{});g.world.getTextExtentPoint32A=()=>{throw error;};assert.throws(()=>g.api.fitText(g.actor,r),e=>e===error);assert.equal(g.heap.stackDiagnostics().frames,native?0:2);}
});
