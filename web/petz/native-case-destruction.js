import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
//4e0f10 scalar wrapper,4e0f60..4e1178 body, EH5dfac8/5dfae8.
// The two inline Host heads use the existing4058d0 helper for exactly the
// base-link unwind represented by extra states10->7 and11->6.
export function createNativeCaseDestruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Case destruction requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native Case destruction requires synchronous ${name}.`);return value;};
 const links=createNativeReferenceLink(world),heads=createNativeReferenceHeadDestruction(world),alpo=createNativeAlpoDestruction(world);
 function destroy(actor,table=actor.execution.field0){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
  if(table!==NATIVE_CASE_TABLES.root||!heap||heap.bytes(actor).length!==0x43bc)throw Error('Native Case destruction requires canonical actual Case.');
  const bytes=call('getNativeCaseDestructionStackBytes',actor,16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native Case destruction requires16 automatic bytes.');
  const stack=heap.registerStackStorage(bytes),point=heap.bytes(stack,8,8),data=new DataView(point.buffer,point.byteOffset,8);
  const free=offset=>{const p=heap.readPointer(actor,offset);if(!nil(p)){call('freeNativePetConstruction',p);heap.writePointer(actor,offset,null);}};
  const host=h=>{alpo.destroyHost(null,h,()=>h['field'+(h.field4.field4+4).toString(16)]);heads.destroy(h.field21c);};
  const references=()=>{if(world.nativeCaseSlots)world.nativeCaseSlots.destroy(actor); //port addition: the extra slot references (PETZ_MAX_PETS, native-case-slots.js)
   let i=1;const refs=[s.field3d98,s.field3da8];try{for(;i>=0;i--)links.destroy(refs[i],0);}catch(error){if(Number.isInteger(error?.nativeCode))for(i--;i>=0;i--)links.destroy(refs[i],0);throw error;}};
  // Original refresh4e4f06 owns these Filmstrips via42c660; final4e1103
  // only freed their pointer array. Retire its captured elements before the
  // backing to correct that original leak. Failed elements stay published.
  const thumbnails=()=>{const count=s.field3dd8,entries=heap.readPointer(actor,0x3dd4),bitmaps=createNativeTextureBitmap(world);
   for(let i=0;i<count;i++){const strip=heap.readPointer(entries,i*4);if(!nil(strip)){bitmaps.destroy(strip,1);heap.writePointer(entries,i*4,null);}}
   free(0x3dd4);
  };
  const steps=[()=>alpo.destroy(actor),references,()=>free(0x3dc8),thumbnails,...[0x3e0c,0x3e18,0x3e24].map(offset=>()=>free(offset)),()=>host(s.field3f4c),()=>host(s.field4174),()=>free(0x439c)];
  let state=-1;
  try{
   const vb=s.field130;s.field0=NATIVE_CASE_TABLES.root;s.field3430.field0=NATIVE_CASE_TABLES.host;s.field364c.field0=NATIVE_CASE_TABLES.member;s['field'+(vb.field4+0x130).toString(16)].field0=NATIVE_CASE_TABLES.head;
   const y=(s.field14c+s.field144)|0,left=s.field140,x=(s.field148+left)|0;data.setInt32(0,(x-(x>>31))>>1,true);data.setInt32(4,(y-(y>>31))>>1,true);
   state=9;const options=createNativeOptionWriting(world);
   options.write(world.global6658d0,'Case Size',heap.bytes(actor,0x3c60,4),4,3);
   options.write(world.global6658d0,'Case Spot',point,8,3);
   options.write(world.global6658d0,'Case SkinName',heap.bytes(actor,0x3e48,260),260,3);
   for(let i=9;i>=0;i--){state=i-1;steps[i]();}
  }catch(error){if(Number.isInteger(error?.nativeCode)){while(state>=0){const current=state--;steps[current]();}heap.releaseStackStorage(stack);}throw error;}
  heap.releaseStackStorage(stack);return actor;
 }
 function invoke(actor,table,slot,flags){if(slot!==0)throw Error('Native Case destruction requires scalar slot0.');destroy(actor,table);heads.destroy(actor.execution.field43b0);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,invoke};
}
