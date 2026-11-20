// Overnight pass (2026-11-11): the Case row composition of native-case-drawing.js
// (paintRow, port code) seeds its private scratch from the surface and copies
// the decoded rows back by whole row segments while the surface is an intrinsic
// Uint8Array, every size and position an integer, and origin, row and clip
// stable scalar records; every other case keeps the per-pixel loops. Seeded
// cases run the former module (native-case-drawing-overnight-reference.js) and
// the current one on identical fresh fixtures and require the same result or
// failure, the same surface bytes, the same service and accessor log, the same
// actor bytes and the same heap and stack diagnostics.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_CASE_BUTTON_NAMES} from '../../web/petz/native-case-button-frames.js';
import * as NEW from '../../web/petz/native-case-drawing.js';
import * as OLD from './native-case-drawing-overnight-reference.js';

function rng(seed){return()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
// One encoded frame (43a970): a length DWORD that counts itself, then runs.
// Mode 2: skip (bit 7) or literal BGR triples. Mode 3: skip, two blends with
// the destination, or literal triples (top two bits).
function encodeFrame(random,width,height,mode){
 const int=(low,high)=>low+Math.floor(random()*(high-low+1)),payload=[];
 for(let y=0;y<height;y++)for(let left=width;left>0;){
  const count=int(1,Math.min(left,mode===3?63:127));left-=count;
  if(mode===2){if(random()<0.35)payload.push(0x80|count);else{payload.push(count);for(let i=0;i<count*3;i++)payload.push(int(0,255));}}
  else{const operation=int(0,3);payload.push((operation<<6)|count);if(operation!==0)for(let i=0;i<count*3;i++)payload.push(int(0,255));}
 }
 const encoded=new Uint8Array(payload.length+4);new DataView(encoded.buffer).setUint32(0,encoded.length,true);encoded.set(payload,4);return encoded;
}
class SurfaceBytes extends Uint8Array{}
function fixture(module,seed){
 const random=rng(seed),int=(low,high)=>low+Math.floor(random()*(high-low+1)),chance=p=>random()<p,events=[];
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),s=actor.execution,views=createNativeHeapRecordViews(heap,actor);
 const names=['SizeBA',...NATIVE_CASE_BUTTON_NAMES,'ToyzA','AwayA'],rows=names.map((name,i)=>{
  const width=chance(0.08)?int(1,4):int(5,70),height=int(1,26),mode=chance(0.5)?2:3,bytes=new Uint8Array(24*20),d=new DataView(bytes.buffer);
  for(let j=0;j<20;j++){d.setUint16(j*24+8,height,true);d.setUint16(j*24+10,width,true);d.setUint32(j*24+20,mode,true);}
  return{field10:name,field14:i,field1c:20,field18:bytes,field8:encodeFrame(random,width,height,mode)};});
 s.field3c24={fieldc:1,field112:0,field148:{field88:rows.length,field84:rows}};
 const screenWidth=int(60,260),screenHeight=int(40,110),padding=chance(0.5)?0:int(1,7),whole=chance(0.04)?-(screenWidth*3+padding):screenWidth*3+padding,stride=chance(0.04)?whole+0.5:whole;
 // Rows: buttons 0 and 1 give each row's top and bottom, button 3 its left and button 5 its right.
 const rowTop=int(-8,screenHeight-20),rowLeft=int(-12,40),rowRight=rowLeft+int(6,screenWidth);
 for(let i=0;i<10;i++){
  s[`flag${(0x3e30+i).toString(16)}`]=0;s[`field${(0x3d3c+i*4).toString(16)}`]=0;
  const top=i<2?rowTop+i*int(8,30):int(-5,screenHeight),left=i===3?rowLeft:int(-10,screenWidth),right=i===5?rowRight:left+int(4,60);
  Object.assign(views.record(0x3c74+i*16,16),{field0:left,field4:top,field8:right,fieldc:top+int(1,34)});
 }
 for(const i of[0,1])if(chance(0.9))s[`flag${(0x3e30+i).toString(16)}`]=1;
 for(const i of[2,3,4,5,6])if(chance(0.25))s[`flag${(0x3e30+i).toString(16)}`]=1;
 s.flag43a8=0;s.flag3d6e=0;s.flag3d6f=0;s.field3c60=chance(0.85)?int(0,1):2;s.field3e10=0;s.field3dc4=null;
 // The surface's pixel object: mostly an intrinsic Uint8Array (sometimes shorter or longer than
 // the geometry says), else a subclass, a clamped array, a shared buffer or an own buffer property.
 const exact=Math.abs(stride)*screenHeight,size=chance(0.12)?Math.max(0,exact-int(1,Math.abs(stride)*4)):chance(0.1)?exact+int(1,90):exact,kind=chance(0.75)?0:int(1,4);
 const pixels=kind===1?new SurfaceBytes(size):kind===2?new Uint8ClampedArray(size):kind===3?new Uint8Array(new SharedArrayBuffer(size)):new Uint8Array(size);
 for(let i=0;i<size;i++)pixels[i]=int(0,255);
 if(kind===4)Object.defineProperty(pixels,'buffer',{configurable:true,value:pixels.buffer});
 // Rectangles and points: plain integers, a heap record, a record with logged getters, or fractions.
 const logged=(label,value)=>{const out={};for(const [name,v]of Object.entries(value))Object.defineProperty(out,name,{enumerable:true,configurable:true,get(){events.push(`${label}.${name}`);return v;}});return out;};
 const heapRect=value=>{const raw=world.allocateNativePetConstruction(16),record=createNativeHeapRecordViews(heap,raw).record(0,16);Object.assign(record,value);return record;};
 const shaped=(label,value)=>{const pick=random();if(pick<0.6)return value;if(pick<0.8)return heapRect(value);if(pick<0.92)return logged(label,value);const out={...value};out[Object.keys(out)[int(0,Object.keys(out).length-1)]]+=0.5;return out;};
 const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});
 const clip=shaped('clip',chance(0.4)?rect(-1000,-1000,2000,2000):rect(int(-10,screenWidth),int(-10,screenHeight),int(0,screenWidth+20),int(0,screenHeight+20)));
 const bounds=shaped('bounds',chance(0.4)?rect(-1000,-1000,2000,2000):rect(int(-5,30),int(-5,30),int(30,screenWidth+10),int(30,screenHeight+10)));
 const origin={field0:chance(0.5)?0:int(-25,25),field4:chance(0.5)?0:int(-25,25)},originKind=random();
 Object.assign(world,{
  getNativeTextureRectangle:(_s,o)=>Object.assign(o,rect(0,0,screenWidth,screenHeight)),
  getNativeTextureOrigin:(_s,o)=>originKind<0.8?Object.assign(o,origin):originKind<0.92?logged('origin',origin):Object.assign(o,{field0:origin.field0+0.5,field4:origin.field4}),
  getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{events.push('unlock');},getPaletteEntries:()=>{},global6626a8:null,
  getShlGlobals:()=>world,translateNativeCaseLabel47b0a0:(_shell,text)=>events.push(`translate ${Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1')}`),
  measureNativeCaseText4405d0:(_dst,out,_text,_style,textSize)=>{events.push(`measure ${textSize}`);Object.assign(out,{field0:0,field4:0,field8:20,fieldc:10});return out;},
  drawNativeCaseText440040:(_dst,_text,r,fg,bg,style,textSize,width)=>events.push(`text ${[r.field0,r.field4,r.field8,r.fieldc,fg,bg,style,textSize,width]}`)});
 // With the filmstrip service the rows keep the caller's clip; without it the real decoder paints and the grid runs.
 if(chance(0.5))world.drawNativeCaseFilmstrip435540=(_film,frame,_dest,r,_c,color)=>events.push(`film ${[frame,r.field0,r.field4,r.field8,r.fieldc,color]}`);
 const api=module.createNativeCaseDrawing(world);let outcome;
 try{outcome={value:api.draw(actor,clip,bounds,{},0)??null};}catch(error){outcome={error:`${error.constructor.name}: ${error.message}`};}
 return{outcome,events,pixels:Buffer.from(pixels.buffer,pixels.byteOffset,pixels.byteLength).toString('base64'),actor:Buffer.from(heap.bytes(actor)).toString('base64'),heap:JSON.stringify(heap.diagnostics()),stack:JSON.stringify(heap.stackDiagnostics())};
}

test('Case row composition by whole row segments equals the per-pixel reference over seeded Case draws',()=>{
 const seeds=Number(process.env.PETZ_CASE_ROW_SEEDS??1500);let returned=0,failed=0,changed=0;
 for(let seed=1;seed<=seeds;seed++){
  const before=fixture(OLD,seed),after=fixture(NEW,seed);
  assert.deepEqual(after.outcome,before.outcome,`seed ${seed} result`);
  assert.equal(after.pixels,before.pixels,`seed ${seed} surface bytes`);
  assert.deepEqual(after.events,before.events,`seed ${seed} service and accessor log`);
  assert.equal(after.actor,before.actor,`seed ${seed} actor bytes`);
  assert.equal(after.heap,before.heap,`seed ${seed} heap diagnostics`);assert.equal(after.stack,before.stack,`seed ${seed} stack diagnostics`);
  if('error'in before.outcome)failed++;else returned++;
 }
 // The cases are not vacuous: most draws return, and some fail.
 assert.ok(returned>seeds*0.5,`returned ${returned} of ${seeds}`);
 assert.ok(returned+failed===seeds);
});
