import {createNativeRotatedCircle} from './native-rotated-circle.js';
import {createNativeThickCircle} from './native-thick-circle.js';
import {createNativeThinCircle} from './native-thin-circle.js';
import {createNativeHighlightCircle} from './native-highlight-circle.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeFilledCircle} from './native-filled-circle.js';
import {createNativeClippedCircle} from './native-clipped-circle.js';
import {nativeDrawRecordSpan,spanInt,spanSetInt,spanPointer} from './native-draw-spans.js';

//467500..467763, jump table467764..467778. Mutates the actual XColor fuzz,
//rectangle and rotation before pixel dispatch. Parent clipping bypasses only
//viewport admission, not the original type/material selection. Known surface
//+8 is4098f0 (bare RET); unknown tables require their real release operation.
const PTR_NONE=Object.freeze([]),PTR_0=Object.freeze([0]),PTR_PEN=Object.freeze([0x10,0x3c]);
export function createNativeSurfaceCircle(world){
 let rotatedCircle,highlightCircle,filledCircle;
 const fail=n=>{throw new Error(`Native surface circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const view=(raw,length,pointers=PTR_NONE)=>{const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared storage');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(memory,owner);for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,length);};
 // Surface and pen projections stay local; the ellipse rectangle escapes fresh.
 const plain=(raw,length,pointers)=>{const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared storage');const owner=memory.owner(raw);return nativePlainHeapRecord(memory,owner,memory.bytes(raw).byteOffset-owner.byteOffset,length,pointers);};
 const half=n=>((n-(n>>31))|0)>>1;
 function angle(n){n|=0;if(n< -128)n=(n+((((127-n)|0)>>>8)<<8))|0;if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;return n;}
 // draw over validated spans of the surface (0x1c, pointer +0) and pen
 // (0x40, pointers +10/+3c): the same reads, calls and writes in the same order.
 function drawSpans(surface,pen,S,P){
  const get=o=>spanInt(P,o),put=(o,v)=>spanSetInt(P,o,v);
  let width=(get(0x28)-get(0x20))|0;
  if(width<=1)return false;
  put(0xc,Math.max(0,Math.min(7,get(0xc))));
  width=(get(0x28)-get(0x20))|0;
  if(((width+get(0xc)-1)|0)>127){
   const left=get(0x20),top=get(0x24),right=get(0x28),bottom=get(0x2c),extent=(128-get(0xc))|0;
   put(0x20,0);put(0x24,0);put(0x28,extent);put(0x2c,extent);
   const dx=(half((right+left)|0)-half(extent))|0,dy=(half((bottom+top)|0)-half(extent))|0;
   put(0x20,(get(0x20)+dx)|0);put(0x28,(extent+dx)|0);put(0x24,(get(0x24)+dy)|0);put(0x2c,(get(0x2c)+dy)|0);
  }
  const parent=spanPointer(P,0x3c);
  if(parent===null||parent===0){
   let origin=spanInt(S,0xc);
   if(get(0x20)<(-origin|0)||get(0x28)>((spanInt(S,0x14)-origin)|0))return false;
   origin=spanInt(S,0x10);
   if(get(0x24)<(-origin|0)||get(0x2c)>((spanInt(S,0x18)-origin)|0))return false;
  }
  const type=get(0);
  if(type===1||type===2){
   const rectangle=view(nativeRuntimeMemoryFor(pen).bytes(pen,0x20,16),16);
   call('drawNativeSurfaceEllipse43f8e0',surface,rectangle,type===2?-1:get(4),type===2?244:get(8));
   return true;
  }
  if(type!==0)return false;
  let result=true;
  if(parent!==null&&parent!==0)result=world.drawNativeClippedCircle466920===undefined?createNativeClippedCircle(world).draw(surface,pen):Boolean(Number(call('drawNativeClippedCircle466920',surface,pen))&255);
  else switch(get(0x1c)){
   case -4:put(0x34,angle((128-get(0x34))|0));result=world.drawNativeRotatedCircle4651e0===undefined?(rotatedCircle??=createNativeRotatedCircle(world)).draw(surface,pen):Boolean(Number(call('drawNativeRotatedCircle4651e0',surface,pen))&255);break;
   case -3:if(world.drawNativeHighlightCircle467360===undefined)(highlightCircle??=createNativeHighlightCircle(world)).draw(surface,pen);else call('drawNativeHighlightCircle467360',surface,pen);break;
   case -2:case 0:if(world.drawNativeThinCircle465a70===undefined)createNativeThinCircle(world).draw(surface,pen);else call('drawNativeThinCircle465a70',surface,pen);break;
   case -1:if(world.drawNativeFilledCircle4657c0===undefined)(filledCircle??=createNativeFilledCircle(world)).draw(surface,pen);else call('drawNativeFilledCircle4657c0',surface,pen);break;
   default:if(world.drawNativeThickCircle466000===undefined)createNativeThickCircle(world).draw(surface,pen);else call('drawNativeThickCircle466000',surface,pen);break;
  }
  const table=spanPointer(S,0);
  if(table?.address!==0x5aa34c)call('invokeNativeSurfaceCircleVirtual',surface,table,8);
  return result;
 }
 function draw(surface,pen){
  const S=nativeDrawRecordSpan(surface,0x1c),P=nativeDrawRecordSpan(pen,0x40);
  if(S&&P)return drawSpans(surface,pen,S,P);
  const s=plain(surface,0x1c,PTR_0),p=plain(pen,0x40,PTR_PEN);
  let width=(p.field28-p.field20)|0;
  if(width<=1)return false;
  p.fieldc=Math.max(0,Math.min(7,p.fieldc));
  width=(p.field28-p.field20)|0;
  if(((width+p.fieldc-1)|0)>127){
   const left=p.field20,top=p.field24,right=p.field28,bottom=p.field2c,extent=(128-p.fieldc)|0;
   p.field20=0;p.field24=0;p.field28=extent;p.field2c=extent;
   const dx=(half((right+left)|0)-half(extent))|0,dy=(half((bottom+top)|0)-half(extent))|0;
   p.field20=(p.field20+dx)|0;p.field28=(extent+dx)|0;p.field24=(p.field24+dy)|0;p.field2c=(p.field2c+dy)|0;
  }
  const parent=p.field3c;
  if(parent===null||parent===0){
   let origin=s.fieldc;
   if(p.field20<(-origin|0)||p.field28>((s.field14-origin)|0))return false;
   origin=s.field10;
   if(p.field24<(-origin|0)||p.field2c>((s.field18-origin)|0))return false;
  }
  const type=p.field0;
  if(type===1||type===2){
   const rectangle=view(nativeRuntimeMemoryFor(pen).bytes(pen,0x20,16),16);
   call('drawNativeSurfaceEllipse43f8e0',surface,rectangle,type===2?-1:p.field4,type===2?244:p.field8);
   return true;
  }
  if(type!==0)return false;
  let result=true;
  if(parent!==null&&parent!==0)result=world.drawNativeClippedCircle466920===undefined?createNativeClippedCircle(world).draw(surface,pen):Boolean(Number(call('drawNativeClippedCircle466920',surface,pen))&255);
  else switch(p.field1c){
   case -4:p.field34=angle((128-p.field34)|0);result=world.drawNativeRotatedCircle4651e0===undefined?(rotatedCircle??=createNativeRotatedCircle(world)).draw(surface,pen):Boolean(Number(call('drawNativeRotatedCircle4651e0',surface,pen))&255);break;
   case -3:if(world.drawNativeHighlightCircle467360===undefined)(highlightCircle??=createNativeHighlightCircle(world)).draw(surface,pen);else call('drawNativeHighlightCircle467360',surface,pen);break;
   case -2:case 0:if(world.drawNativeThinCircle465a70===undefined)createNativeThinCircle(world).draw(surface,pen);else call('drawNativeThinCircle465a70',surface,pen);break;
   case -1:if(world.drawNativeFilledCircle4657c0===undefined)(filledCircle??=createNativeFilledCircle(world)).draw(surface,pen);else call('drawNativeFilledCircle4657c0',surface,pen);break;
   default:if(world.drawNativeThickCircle466000===undefined)createNativeThickCircle(world).draw(surface,pen);else call('drawNativeThickCircle466000',surface,pen);break;
  }
  const table=s.field0;
  if(table?.address!==0x5aa34c)call('invokeNativeSurfaceCircleVirtual',surface,table,8);
  return result;
 }
 return {draw,hostServices:{drawNativeSurfaceCircle467500:draw}};
}


