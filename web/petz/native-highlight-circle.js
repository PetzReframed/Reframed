import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';

//467360..4674fe: eight palette layers using an automatic, untextured XColor.
//The nested dispatcher may mutate its rectangle; reloads follow those calls.
export function createNativeHighlightCircle(world){
 let surfaceCircle;
 const fail=n=>{throw new Error(`Native highlight circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const divide=(n,magic,shift)=>{const high=Number((BigInt(n|0)*BigInt(magic|0))>>32n),value=high>>shift;return (value+(value>>>31))|0;};
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('actual shared surface');
  const raw=call('getNativeHighlightCircleStackBytes',0x60);if(!(raw instanceof Uint8Array)||raw.length!==0x60)fail('actual96-byte automatic storage');
  const stack=memory.registerStackStorage(raw),views=createNativeHeapRecordViews(memory,stack),local=views.record(0x20,64),data=new DataView(raw.buffer,raw.byteOffset,raw.length);
  try{
   for(const [offset,value] of [[0,0],[4,244],[8,244],[12,0],[16,0],[20,0],[28,-1],[32,0],[36,0],[40,0],[44,0],[48,0],[52,0],[56,0],[60,0]])local[`field${offset.toString(16)}`]=value;
   local.flag18=0;
   const sourceMemory=nativeRuntimeMemoryFor(pen);if(!sourceMemory)fail('actual shared pen');const bytes=sourceMemory.bytes(pen),source=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
   for(const offset of [32,36,40,44])local[`field${offset.toString(16)}`]=source.getInt32(offset,true);
   [27,20,19,17,14,12,10].forEach((value,index)=>data.setInt32(4+index*4,value,true));
   const drawLayer=()=>world.drawNativeSurfaceCircle467500===undefined?(surfaceCircle??=createNativeSurfaceCircle(world)).draw(surface,local):call('drawNativeSurfaceCircle467500',surface,local);
   drawLayer();
   let left=local.field20,top=local.field24,right=local.field28,bottom=local.field2c;
   let amount=divide((right-left)|0,0x99999999,2);left=(left+amount)|0;top=(top+amount)|0;right=(right+amount)|0;bottom=(bottom+amount)|0;
   amount=divide((right-left)|0,0x99999999,1);left=(left-amount)|0;top=(top-amount)|0;right=(right+amount)|0;bottom=(bottom+amount)|0;
   for(let index=0;index<7;index++){
    amount=divide((right-left)|0,0xd5555555,1);left=(left+amount)|0;top=(top+amount)|0;right=(right+amount)|0;bottom=(bottom+amount)|0;
    amount=divide((right-left)|0,0xd5555555,0);left=(left-amount)|0;top=(top-amount)|0;right=(right+amount)|0;bottom=(bottom+amount)|0;
    local.field20=left;local.field24=top;local.field28=right;local.field2c=bottom;local.field4=data.getInt32(4+index*4,true);local.field8=local.field4;
    if(((bottom-top)|0)>1){drawLayer();left=local.field20;top=local.field24;right=local.field28;bottom=local.field2c;}
   }
   memory.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
 }
 return {draw,hostServices:{drawNativeHighlightCircle467360:draw}};
}
