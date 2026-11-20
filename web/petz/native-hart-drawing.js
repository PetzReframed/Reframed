import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSurfaceText} from './native-surface-text.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';

// Sprite_Hart+74 4e8e20..4e913e. After the inherited Alpo draw (4ac7e0) and
// once the HartA stack has played to its end (+114: +90 <= +98), it prints
// "%s and %s" (+3c80/+3d80) and "%s" (+3e80). Each line is measured at size 3,
// remeasured at size 2 if wider than the live +28 rectangle, centred on it
// (439320/42ae80/42c510), given its right edge and drawn in colour 0xf5; the
// first line is raised by 60. With +3c7c clear it then blits the named button
// frame (global64ad1c, default ButtA) plus the WORD at +3c74 into +3c60.
// +50/+120 are the shared Alpo bodies 47e770/47e700, as for footprints.
export function createNativeHartDrawing(world){
 const fail=n=>{throw Error(`Native Hart drawing requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const text=createNativeSurfaceText(world),frames=createNativeFilmstripFrames(world),textures=createNativeTextureDrawing(world);
 const half=v=>Math.trunc(v/2)|0,strip=p=>p instanceof Uint8Array?createNativeTextureBitmapStorage(p):p;
 const rect=actor=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);};
 function name(actor,offset){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor,offset,256),end=bytes.indexOf(0);if(end<0)fail('terminated Hart name');return bytes.subarray(0,end);}
 const ansi=(...parts)=>{const total=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(total+1);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
 const AND=Uint8Array.from([32,97,110,100,32]);
 function line(actor,destination,buffer,raise){
  const measured={field0:0,field4:0,field8:0,fieldc:0};let small=false;
  let r=use('measureNativeHartText4405d0',(...a)=>text.measure(...a),destination,measured,buffer,1,3);
  let b=rect(actor);if(((r.field8-r.field0)|0)>((b.field8-b.field0)|0)){r=use('measureNativeHartText4405d0',(...a)=>text.measure(...a),destination,measured,buffer,1,2);small=true;}
  const R={field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc};
  b=rect(actor);const cx=half((R.field0+R.field8)|0),cy=half((R.field4+R.fieldc)|0);
  const dx=(half((b.field0+b.field8)|0)-cx)|0,dy=(half((b.field4+b.fieldc)|0)-cy)|0;
  R.field0=(R.field0+dx)|0;R.field4=(R.field4+dy)|0;R.field8=(R.field8+dx)|0;R.fieldc=(R.fieldc+dy)|0;
  R.field8=rect(actor).field8;
  if(raise){R.field4=(R.field4-60)|0;R.fieldc=(R.fieldc-60)|0;}
  use('drawNativeHartText440040',(...a)=>text.draw(...a),destination,buffer,R,0xf5,-1,1,small?2:3,0);
 }
 function draw(actor,clip,bounds,destination,flags){
  use('drawNativeHartAlpo4ac7e0',(...a)=>createNativeToyDrawing(world).drawAlpo(...a),actor,clip,bounds,destination,flags);
  const s=actor.execution,film=strip(s.field3c24),stack=nativeStackStorage(film.field114);
  if(!(stack.field90>stack.field98)){
   line(actor,destination,ansi(name(actor,0x3c80),AND,name(actor,0x3d80)),true);
   line(actor,destination,ansi(name(actor,0x3e80)),false);
  }
  // +3c74/+3c7c lie past the Alpo projection; the mating show (4e8c95) writes them raw too.
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.bytes(actor),fields=new DataView(raw.buffer,raw.byteOffset,raw.length);
  if(fields.getInt32(0x3c7c,true)===0){
   const configured=world.global64ad1c,found=frames.find(film,configured===undefined?'ButtA':configured),index=found<0?-1:found;
   const frame=((index&~0xffff)|((index+fields.getUint16(0x3c74,true))&0xffff))|0,placed=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(0x3c60,16);
   use('drawNativeHartFilmstrip435540',(f,i,d,r,c,k)=>textures.draw(f,i,d,r,c,k),s.field3c24,frame,destination,placed,placed,0xfd);
  }
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeHartDrawingVirtual!==undefined)return call('invokeNativeHartDrawingVirtual',actor,table,slot,...args);
  if(table!==NATIVE_HART_TABLES.root)return call('invokeUnknownNativeHartDrawingVirtual',actor,table,slot,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x70){const bounds=rect(actor);return draw(actor,bounds,bounds,args[0],args[1]);}
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,table,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return call('invokeUnknownNativeHartDrawingVirtual',actor,table,slot,...args);
 }
 return{draw,invoke};
}
