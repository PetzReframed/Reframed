import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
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
const boundsOffsets=[0x140,0x148,0x144,0x14c];
const regionFields=[[0x1ac,0x178],[0x1b0,0x17c],[0x1b8,0x184],[0x1b4,0x180],[0x1bc,0x188]];
const retiredFields=[0x164,0x170,0x17c,0x180,0x184,0x188];
const copyWithin=Uint8Array.prototype.copyWithin;
function fastAfterDraw(heap,actor){
 const b=heap.bytes(actor);if(b.length<0x3c84)return false;const d=nativeByteDataView(b),I=o=>d.getInt32(o,true);
 if(I(0x1c0)!==I(0x18c)||I(0x1c4)!==I(0x190))return false;
 const rects=I(0x164),areas=I(0x170);if(rects>I(0x19c)||areas>I(0x1a8)||rects<0||areas<0)return false;
 const currentList=heap.readPointer(actor,BALL_STATE+0xe4),nextList=heap.readPointer(actor,NEXT_BALL_STATE+0xe4);
 if(currentList?.field4!==0||nextList?.field4!==0)return false;
 const rectSource=rects?heap.readPointer(actor,0x160):null,rectTarget=rects?heap.readPointer(actor,0x194):null,areaSource=areas?heap.readPointer(actor,0x16c):null,areaTarget=areas?heap.readPointer(actor,0x1a0):null;
 if(rects&&(!rectSource||!rectTarget||heap.bytes(rectSource).length<rects*16||heap.bytes(rectTarget).length<rects*16))return false;
 if(areas&&(!areaSource||!areaTarget||heap.bytes(areaSource).length<areas*4||heap.bytes(areaTarget).length<areas*4))return false;
 // 48d000
 b[0x137]=0;b[0x13c]=0;for(const o of boundsOffsets)d.setInt32(o+0x10,I(o),true);
 if(rects)heap.bytes(rectTarget).set(heap.bytes(rectSource).subarray(0,rects*16));d.setInt32(0x198,rects,true);
 if(areas)heap.bytes(areaTarget).set(heap.bytes(areaSource).subarray(0,areas*4));d.setInt32(0x1a4,areas,true);
 for(const [to,from] of regionFields)d.setInt32(to,I(from),true);
 for(const o of retiredFields)d.setInt32(o,0,true);
 // 47e700(1): +2d48 = the first 57 DWORDs differ, then the next state is copied
 // over the current one but for each state's own list pointer (DWORD 57).
 let equal=true;for(let i=0;i<57;i++)if(I(BALL_STATE+i*4)!==I(NEXT_BALL_STATE+i*4)){equal=false;break;}
 b[0x2d48]=equal?0:1;
 if(Object.getPrototypeOf(b)===Uint8Array.prototype&&!Object.hasOwn(b,'copyWithin')&&b.copyWithin===copyWithin&&
    !Object.hasOwn(b,'buffer')&&b.buffer instanceof ArrayBuffer&&!b.buffer.resizable){
  // The list pointer between these spans belongs to the current state.
  b.copyWithin(BALL_STATE,NEXT_BALL_STATE,NEXT_BALL_STATE+57*4);
  b.copyWithin(BALL_STATE+58*4,NEXT_BALL_STATE+58*4,NEXT_BALL_STATE+77*4);
 }else for(let i=0;i<77;i++)if(i!==57)d.setInt32(BALL_STATE+i*4,I(NEXT_BALL_STATE+i*4),true);
 b[0x2d49]=1;d.setInt32(NEXT_BALL_STATE+4,(I(NEXT_BALL_STATE+4)+1)|0,true);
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
