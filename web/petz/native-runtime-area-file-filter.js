import {NATIVE_RUNTIME_AREA_FILE_LIST_TABLE} from './native-runtime-catalog-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
export const NATIVE_RUNTIME_AREA_SIGNATURE='Playscene Editor (c) 2002 Ubi Soft Inc.';
// UserAreaFindFiles::Accept4bb290..4bb45a. Accept means exclude from DLL
// catalog discovery: these files carry the saved Playscene Editor header.
export function createNativeRuntimeAreaFileFilter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runtime area file filter requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runtime area file filter requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const text=x=>{if(typeof x==='string')return x.split('\0')[0];const end=x.indexOf(0);if(end<0)throw Error('Native area file filter requires terminated ANSI bytes.');return String.fromCharCode(...x.subarray(0,end));};
 function accept(files,prefix,filename){const heap=nativeRuntimeMemoryFor(files);if(!heap)throw Error('Native area file filter requires shared FileList.');const locals=heap.registerStackStorage(new Uint8Array(12)),pathSlot=heap.bytes(locals,0,4),nameSlot=heap.bytes(locals,4,4),word=heap.bytes(locals,8,4);let pathLive=false,inputLive=false,nameLive=false,input;
  const allocate=n=>{const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){heap.bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native area string allocation failed'),{nativeCode:e.code});};
  const copy=(out,s)=>{const value=text(s);if(value.length+1>out.length)throw Error('Native area string write exceeds allocation.');for(let i=0;i<value.length;i++)out[i]=value.charCodeAt(i);out[value.length]=0;};
  const retire=slot=>{const raw=heap.readPointer(slot,0);if(!nil(raw)){call('freeNativePetConstruction',raw);heap.writePointer(slot,0,null);}};
  const append=source=>{const old=heap.readPointer(pathSlot,0),next=allocate(text(heap.bytes(old)).length+text(source).length+1);copy(heap.bytes(next),heap.bytes(heap.readPointer(pathSlot,0)));const at=text(heap.bytes(next)).length;copy(heap.bytes(next).subarray(at),source);retire(pathSlot);heap.writePointer(pathSlot,0,next);};
  try{const base=call('getShlGlobals').field38,first=allocate(text(base).length+1);copy(heap.bytes(first),base);heap.writePointer(pathSlot,0,first);pathLive=true;append(heap.bytes(files,0x10,260));append(prefix);append('\\');append(filename);
   const protection=call('getNativePetSaveFileOpenProtection');input=call('constructNativePetSaveFileInput',heap.bytes(heap.readPointer(pathSlot,0)),0x81,protection,1);inputLive=true;
   const empty=allocate(1);heap.writePointer(nameSlot,0,empty);heap.bytes(empty)[0]=0;nameLive=true;new DataView(word.buffer,word.byteOffset,4).setInt32(0,-1,true);call('readNativePetSaveStream',input,word,4);let result=false;
   if(new DataView(word.buffer,word.byteOffset,4).getUint32(0,true)===0x05000000){createNativeLnzAggregateReading(world).readString(nameSlot,input);const expected=world.global648660===undefined?NATIVE_RUNTIME_AREA_SIGNATURE:world.global648660;result=text(heap.bytes(heap.readPointer(nameSlot,0)))===text(expected);}
   nameLive=false;retire(nameSlot);inputLive=false;call('closeNativePetSaveFileInput',input);call('destroyNativePetSaveFileInput',input);pathLive=false;retire(pathSlot);heap.releaseStackStorage(locals);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(nameLive)retire(nameSlot);if(inputLive)call('destroyNativePetSaveFileInput',input);if(pathLive)retire(pathSlot);heap.releaseStackStorage(locals);}throw error;}
 }
 function invoke(files,table,slot,...args){if(table!==NATIVE_RUNTIME_AREA_FILE_LIST_TABLE) return call('invokeUnknownNativeRuntimeAreaFileVirtual',files,table,slot,...args);if(slot===0)return true;if(slot===4)return accept(files,...args);return call('invokeUnknownNativeRuntimeAreaFileVirtual',files,table,slot,...args);}
 return{accept,invoke};
}
