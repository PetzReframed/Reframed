import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {drawNativeAlpoSprite} from './native-toy-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
// Rain/Snow use Alpo4ac7e0, ScriptSprite47e770 and47e700 unchanged.
// Port addition (Fast weather, on): a falling particle's AfterDraw runs on its
// bytes when the general bodies' extra steps have nothing to do, which they
// otherwise do through records: region retirement 48d000 whose two pointer
// copies (+18c to +1c0, +190 to +1c4; a particle's are 0 and -1) store what is
// already there and whose vectors are within capacity (no reallocation), then
// AdvanceToNextBallState 47e700 with both reference lists empty (the list
// step changes nothing). The bytes written are the general bodies' bytes.
const BALL_STATE=0x3084,NEXT_BALL_STATE=0x31b8;
const copyWithin=Uint8Array.prototype.copyWithin;
function spanBytes(heap,direct,value){
 if(!value)return null;
 if(direct){
  const s=nativeRuntimeSpan(value);
  if(s!==null&&s.memory===heap&&s.offset===0&&s.length===s.bytes.length)return s.bytes;
 }
 return heap.bytes(value);
}
function fastAfterDraw(heap,actor){
 const span=nativeRuntimeSpan(actor);
 const direct=span!==null&&span.memory===heap&&span.direct()&&span.offset===0&&span.length>=0x3c84&&!(span.bytes.byteOffset&3);
 const b=direct?span.bytes:heap.bytes(actor);if(b.length<0x3c84)return false;
 const d=direct?span.data:nativeByteDataView(b);
 if(d.getInt32(0x1c0,true)!==d.getInt32(0x18c,true)||d.getInt32(0x1c4,true)!==d.getInt32(0x190,true))return false;
 const rects=d.getInt32(0x164,true),areas=d.getInt32(0x170,true);
 if(rects>d.getInt32(0x19c,true)||areas>d.getInt32(0x1a8,true)||rects<0||areas<0)return false;
 const resolve=direct?(span.resolveWord??span.resolvePointer):null;
 const currentList=direct?resolve(d.getUint32(BALL_STATE+0xe4,true)):heap.readPointer(b,BALL_STATE+0xe4);
 const nextList=direct?resolve(d.getUint32(NEXT_BALL_STATE+0xe4,true)):heap.readPointer(b,NEXT_BALL_STATE+0xe4);
 if(currentList?.field4!==0||nextList?.field4!==0)return false;
 const rectSource=rects?(direct?resolve(d.getUint32(0x160,true)):heap.readPointer(b,0x160)):null;
 const rectTarget=rects?(direct?resolve(d.getUint32(0x194,true)):heap.readPointer(b,0x194)):null;
 const areaSource=areas?(direct?resolve(d.getUint32(0x16c,true)):heap.readPointer(b,0x16c)):null;
 const areaTarget=areas?(direct?resolve(d.getUint32(0x1a0,true)):heap.readPointer(b,0x1a0)):null;
 const rectSourceBytes=rects?spanBytes(heap,direct,rectSource):null,rectTargetBytes=rects?spanBytes(heap,direct,rectTarget):null;
 if(rects&&(!rectSourceBytes||!rectTargetBytes||rectSourceBytes.length<rects*16||rectTargetBytes.length<rects*16))return false;
 const areaSourceBytes=areas?spanBytes(heap,direct,areaSource):null,areaTargetBytes=areas?spanBytes(heap,direct,areaTarget):null;
 if(areas&&(!areaSourceBytes||!areaTargetBytes||areaSourceBytes.length<areas*4||areaTargetBytes.length<areas*4))return false;
 // 48d000
 b[0x137]=0;b[0x13c]=0;
 d.setInt32(0x150,d.getInt32(0x140,true),true);d.setInt32(0x158,d.getInt32(0x148,true),true);
 d.setInt32(0x154,d.getInt32(0x144,true),true);d.setInt32(0x15c,d.getInt32(0x14c,true),true);
 if(rects)rectTargetBytes.set(rectSourceBytes.subarray(0,rects*16));d.setInt32(0x198,rects,true);
 if(areas)areaTargetBytes.set(areaSourceBytes.subarray(0,areas*4));d.setInt32(0x1a4,areas,true);
 d.setInt32(0x1ac,d.getInt32(0x178,true),true);d.setInt32(0x1b0,d.getInt32(0x17c,true),true);
 d.setInt32(0x1b8,d.getInt32(0x184,true),true);d.setInt32(0x1b4,d.getInt32(0x180,true),true);
 d.setInt32(0x1bc,d.getInt32(0x188,true),true);
 d.setInt32(0x164,0,true);d.setInt32(0x170,0,true);
 d.setInt32(0x17c,0,true);d.setInt32(0x180,0,true);d.setInt32(0x184,0,true);d.setInt32(0x188,0,true);
 // 47e700(1): +2d48 = the first 57 DWORDs differ, then the next state is copied
 // over the current one but for each state's own list pointer (DWORD 57).
 let equal=true;for(let i=0;i<57;i++)if(d.getInt32(BALL_STATE+i*4,true)!==d.getInt32(NEXT_BALL_STATE+i*4,true)){equal=false;break;}
 b[0x2d48]=equal?0:1;
 if(Object.getPrototypeOf(b)===Uint8Array.prototype&&!Object.hasOwn(b,'copyWithin')&&b.copyWithin===copyWithin&&
    !Object.hasOwn(b,'buffer')&&b.buffer instanceof ArrayBuffer&&!b.buffer.resizable){
  // The list pointer between these spans belongs to the current state.
  b.copyWithin(BALL_STATE,NEXT_BALL_STATE,NEXT_BALL_STATE+57*4);
  b.copyWithin(BALL_STATE+58*4,NEXT_BALL_STATE+58*4,NEXT_BALL_STATE+77*4);
 }else for(let i=0;i<77;i++)if(i!==57)d.setInt32(BALL_STATE+i*4,d.getInt32(NEXT_BALL_STATE+i*4,true),true);
 b[0x2d49]=1;d.setInt32(NEXT_BALL_STATE+4,(d.getInt32(NEXT_BALL_STATE+4,true)+1)|0,true);
 return true;
}
export function createNativeWeatherParticleDrawing(world){
 const unknown=(actor,table,slot,...args)=>{const f=world.invokeUnknownNativeWeatherParticleDrawingVirtual;if(typeof f!=='function')throw Error('Native weather particle drawing requires invokeUnknownNativeWeatherParticleDrawingVirtual.');const result=f(actor,table,slot,...args);if(result?.then)throw Error('Native weather particle drawing requires synchronous virtual.');return result;};
 function invoke(value,table,slot,...args){
  if(!nativeWeatherParticleKind(table))return unknown(value,table,slot,...args);
  const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo');
  if(slot===0x74){
   if(world.wideRoomActive?.()&&!actor.execution.flag3c75)return;
   return drawNativeAlpoSprite(world,actor,...args);
  }
  if(slot===0x50&&world.nativeWeatherDormancy?.enabled&&fastAfterDraw(heap,actor))return;
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return unknown(actor,table,slot,...args);
 }
 return{invoke};
}
