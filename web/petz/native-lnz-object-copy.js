import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {copyNativeLoadInfoBytes} from './native-breed-load-info.js';
// LnZObject assignment 4c7450, serialized text 46f470 and owned descriptor rows.
export function createNativeLnzObjectCopy(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native LnZ object copy requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared allocation');
 const dv=(h,p,o,n)=>{const b=h.bytes(p,o,n);return new DataView(b.buffer,b.byteOffset,n);};
 const alloc=n=>call('allocateNativePetConstruction',n),free=p=>call('freeNativePetConstruction',p);
 function destroyRow(h,p,o){const old=h.readPointer(p,o+4);if(!nil(old)){free(old);h.writePointer(p,o+4,null);}}
 function constructRows(h,p,o,count){h.bytes(p,o,count*8).fill(0);for(let i=0;i<count;i++){const at=o+i*8;dv(h,p,at,2).setUint16(0,0xffff,true);const text=alloc(1);h.writePointer(p,at+4,text);h.bytes(text,0,1)[0]=0;}}
 function copyString(h,destination,offset,source){const bytes=h.bytes(source),end=bytes.indexOf(0);if(end<0)fail('terminated source string');const fresh=alloc(end+1),liveEnd=bytes.indexOf(0);if(liveEnd<0)fail('terminated live source string');copyNativeLoadInfoBytes(h.bytes(fresh),bytes,liveEnd+1);const old=h.readPointer(destination,offset);if(!nil(old)){free(old);h.writePointer(destination,offset,null);}h.writePointer(destination,offset,fresh);}
 function resize(vector,capacity){const h=heap(vector),old=vector.field0;vector.field8=capacity;const fresh=alloc((capacity<<3)>>>0),count=vector.field4;vector.field0=fresh;constructRows(h,fresh,0,count);
  let remaining=vector.field4;const next=vector.field0;for(let i=0;remaining>0;i++,remaining--){dv(h,next,i*8,2).setUint16(0,dv(h,old,i*8,2).getUint16(0,true),true);copyString(h,next,i*8+4,h.readPointer(old,i*8+4));}
  remaining=vector.field4;for(let i=0;remaining!==0;i++,remaining--)destroyRow(h,old,i*8);if(!nil(old))free(old);return vector;
 }
 function copyText(destination,source){const sourceStream=source.field8b4,str=world.getNativeLnzLoadingText;if(typeof str!=='function')fail('getNativeLnzLoadingText');const bytes=str.call(world,sourceStream),length=bytes.indexOf(0)+1;if(length===0)fail('terminated serialized text');createNativeLnzSaveReading(world).construct(destination);const stream=destination.field8b4;
  call('writeNativeLnzOutputStream',stream,bytes,length);
  return str.call(world,destination.field8b4);
 }
 function assign(destination,source){copyText(destination.field1e274,source.field1e274);copyText(destination.field3c4e8,source.field3c4e8);const h=heap(destination),d=destination.field5a760,s=source.field5a760;
  for(let row=0;row<18;row++)for(let word=0;word<49;word++){const o=row*196+word*4;dv(h,d,o,4).setUint32(0,dv(h,s,o,4).getUint32(0,true),true);}
  const libraries=createNativeResourceLibrary(world),old=d.fielddc8;if(!nil(old)){libraries.deleteLibrary(old,1);d.fielddc8=null;}const library=s.fielddc8,cloned=nil(library)?null:libraries.clone(library),vector=d.fielddcc;d.fielddc8=cloned;
  const count=s.fielddcc.field4;if(count>vector.field8)resize(vector,Math.max(count,Math.max((vector.field8<<1)|0,1)));
  const previous=vector.field4;if(count>previous)constructRows(h,vector.field0,previous*8,count-previous);else if(count<previous){const backing=vector.field0;for(let i=count;i<previous;i++)destroyRow(h,backing,i*8);}vector.field4=count;
  const input=s.fielddcc.field0,output=vector.field0;for(let i=0;i<count;i++){dv(h,output,i*8,2).setUint16(0,dv(h,input,i*8,2).getUint16(0,true),true);copyString(h,output,i*8+4,h.readPointer(input,i*8+4));}
 }
 return{assign,copyText,resize,constructRows,destroyRow,copyString};
}
