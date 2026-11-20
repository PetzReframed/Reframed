import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeRuntimeCatalogScan} from './native-runtime-catalog-scan.js';
import {createNativeRuntimeInitialization} from './native-runtime-initialization.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from './native-breed-load-info.js';
import {sortNativeByteRows} from './native-lnz-section-ordering.js';

// Full AreaFileList4bb1b0..4bb28f, watcher41dab0..41ddf5, and
// SortCatalogs4bbe40..4bbeab. The watcher captures the old catalog count;
// appended rows are never screened as old entries during that refresh.
export function createNativeAreaDirectoryRefresh(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native area directory refresh requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared native storage'),text=x=>typeof x==='string'?x.split('\0')[0]:String.fromCharCode(...x.subarray(0,x.indexOf(0)));
 const get=(raw,o)=>{const b=heap(raw).bytes(raw,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const set=(raw,o,n)=>{const b=heap(raw).bytes(raw,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,n,true);};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw))return raw;const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native area refresh allocation failed'),{nativeCode:e.code});}
 function copyRows(h,destination,source,count,width){const out=h.bytes(destination,0,count*width),input=h.bytes(source,0,count*width),d=new DataView(out.buffer,out.byteOffset,out.byteLength),s=new DataView(input.buffer,input.byteOffset,input.byteLength);for(let i=0;i<count*width;i+=4)d.setUint32(i,s.getUint32(i,true),true);}
 function enumerate(files){
  const h=heap(files);if(get(files,12)<0){const capacity=Math.max(1,get(files,12)<<1,0),old=h.readPointer(files,4);set(files,12,capacity);h.writePointer(files,4,allocate(Math.imul(capacity,0x208)));h.bytes(h.readPointer(files,4),0,get(files,8)*0x208).fill(0);copyRows(h,h.readPointer(files,4),old,get(files,8),0x208);if(!nil(old))call('freeNativePetConstruction',old);}
  const count=get(files,8);if(count<0)h.bytes(h.readPointer(files,4),count*0x208,-count*0x208).fill(0);
  set(files,8,0);return createNativePetSaveFileList(world).enumerate(files,'\\Resource\\Area','*.env',0);
 }
 function sort(){const compare=createNativeRuntimeInitialization(world),qsort=world.qsort;for(const [base,fn]of[[0x66a578,compare.compareArea],[0x66a598,compare.compareBreed],[0x66a348,compare.compareToy]]){const count=world[`global${(base+4).toString(16)}`];if(count===undefined)fail(`global${(base+4).toString(16)}`);if(count>1){const raw=world[`global${base.toString(16)}`];if(qsort!==undefined){if(typeof qsort!=='function')fail('qsort');const result=qsort.call(world,raw,count,0x430,fn);if(result?.then)fail('synchronous qsort');}else sortNativeByteRows(raw,count,0x430,fn,(_b,i)=>nativeLoadInfoRows(raw)[i]);}}}
 function shrink(vector){const h=heap(vector.field0);if(vector.field4>=vector.field8)return;const old=vector.field0;vector.field8=vector.field4;const raw=allocate(Math.imul(vector.field4,0x430)),count=vector.field4;vector.field0=raw;h.bytes(raw,0,count*0x430).fill(0);const info=createNativeBreedLoadInfo(world);for(let i=0;i<count;i++)info.construct(nativeLoadInfoRows(raw)[i],-1,null);copyRows(h,vector.field0,old,vector.field4,0x430);if(!nil(old))call('freeNativePetConstruction',old);}
 function refresh(_owner,directory){
  const h=heap(world.global66a360),bytes=call('getNativeAreaDirectoryRefreshStackBytes',0x42c);if(!(bytes instanceof Uint8Array)||bytes.length!==0x42c)fail('actual0x42c automatic bytes');const frame=h.registerStackStorage(bytes),at=(o,n)=>h.bytes(frame,o,n),files=at(0x214,0x218),v=createNativeHeapRecordViews(h,frame);v.pointers.add(8);const temporary=v.record(8,4),fileApi=createNativePetSaveFileList(world),strings=createNativeOberonAreaLoading(world);let live=false;
  const write=(out,value)=>{if(value.length>=out.length)fail('bounded native sprintf destination');for(let i=0;i<=value.length;i++)out[i]=i===value.length?0:value.charCodeAt(i);};
  const vector={};for(const [key,name]of[['field0','global66a578'],['field4','global66a57c'],['field8','global66a580']])Object.defineProperty(vector,key,{get:()=>world[name],set:x=>{world[name]=x;}});
  try{
   fileApi.construct(files);live=true;const captured=world.global66a57c;fileApi.enumerate(files,directory,'*.env',0);
   for(let i=0;i<captured;i++){const row=nativeLoadInfoRows(world.global66a578)[i];row.field314&=~0x100;}
   for(let i=0;i<fileApi.count(files);i++){
    const name=at(0x110,260),path=at(0xc,260);fileApi.filename(files,i,name);write(path,text(directory)+'\\'+text(name));let fresh=true;
    for(let j=0;j<captured;j++){if(call('stricmp',path,nativeLoadInfoRows(world.global66a578)[j].field202)===0){nativeLoadInfoRows(world.global66a578)[j].field314|=0x100;fresh=false;}}
    // Original loop advances on equality and stops on the first inequality.
    let j=0;for(;j<world.global66a368;){strings.filename(world.global66a360,temporary,j);const compared=call('stricmp',name,h.bytes(temporary.field0));strings.destroyString(temporary);if(compared!==0)break;j++;}
    if(fresh&&j===world.global66a368){if(world.nativeApplicationMessage463790!==undefined)call('nativeApplicationMessage463790',vector,4,path);else createNativeRuntimeCatalogScan(world).load(vector,4,path);}
   }
   for(let i=captured-1;i>=0;i--){const row=nativeLoadInfoRows(world.global66a578)[i];if(row.field314&0x100)row.field314&=~0x100;else{world.global66a57c=(world.global66a57c-1)|0;if(i<world.global66a57c){const count=world.global66a57c-i,base=h.bytes(world.global66a578);base.copyWithin(i*0x430,(i+1)*0x430,(i+1+count)*0x430);}}}
   shrink(vector);sort();enumerate(world.global66a360);live=false;fileApi.destroy(files);h.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)fileApi.destroy(files);h.releaseStackStorage(frame);}throw error;}
 }
 return{enumerate,refresh,sort,shrink};
}
