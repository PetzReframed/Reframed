import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {NATIVE_PETZ_INFO_VTABLES as T} from './native-petz-info-construction.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeTextureOwnership,NATIVE_TEXTURE_VTABLE} from './native-texture-ownership.js';
//4d7d20 deleting wrapper;4d7d40 complete destructor and59b240..59b2df unwind.
// Nonnull platform bitmap handles require deleteObject/globalFree. Foreign
// owned tables require invokeUnknownNativePetzInfoDestructor; failures never
// replace complete member teardown with freeing the outer allocation.
export function createNativePetzInfoDestruction(world){
 const fail=n=>{throw Error(`Native PetzInfo destruction requires ${n}.`);},nil=x=>x===null||x===0,address=t=>t?.address??t,native=e=>Number.isInteger(e?.nativeCode);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},free=p=>call('freeNativePetConstruction',p),links=createNativeReferenceLink(world);
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared PetzInfo'),ptr=(x,o)=>heap(x).readPointer(x,o),setptr=(x,o,v)=>heap(x).writePointer(x,o,v);
 function text(raw,flags){
  const h=heap(raw);new DataView(h.bytes(raw,0,4).buffer,h.bytes(raw,0,4).byteOffset,4).setUint32(0,0x5b6430,true);
  const owned=ptr(raw,4);if(!nil(owned)){free(owned);setptr(raw,4,null);}new DataView(h.bytes(raw,8,4).buffer,h.bytes(raw,8,4).byteOffset,4).setInt32(0,0,true);if(flags&1)free(raw);return raw;
 }
 function ownedVirtual(value,slot,flags){
  const table=value.field0??new DataView(heap(value).bytes(value,0,4).buffer,heap(value).bytes(value,0,4).byteOffset,4).getUint32(0,true);
  if(slot===0&&[0x5b6430,0x5b6440].includes(address(table)))return text(value,flags);
  return call('deleteNativePetzInfoOwnedVirtual',value,slot,flags);
 }
 const ownedWorld=Object.create(world);ownedWorld.deleteNativePetzInfoOwnedVirtual=ownedVirtual;
 function releaseVector(vector){const ignored=vector.field4,raw=vector.field0;void ignored;if(!nil(raw)){free(raw);vector.field0=null;}}
 function destroyTraits(info){
  info.field0=T.base;const count=info.field9b0.field4,raw=info.field9b0.field0,rows=nativePetzInfoTraits(raw);
  for(let i=0;i<(count>>>0);i++){const row=rows[i],table=row.field0;if(address(table)===0x5a95bc)row.field0=T.trait;else call('invokeUnknownNativePetzInfoDestructor',row,table,0,0);}
  const live=info.field9b0.field0;if(!nil(live)){free(live);info.field9b0.field0=null;}
 }
 function bitmap(info){
  const raw=ptr(info,0x1404);if(nil(raw))return;
  const first=ptr(raw,0);if(!nil(first)){call('deleteObject',first);setptr(raw,0,null);}
  const second=ptr(raw,4);if(!nil(second)){call('globalFree',second);setptr(raw,4,null);}
  free(raw);setptr(info,0x1404,null);
 }
 function intermediate(info){info.field0=T.intermediate;try{bitmap(info);}catch(error){if(native(error))destroyTraits(info);throw error;}destroyTraits(info);}
 function unlinkInfo(r){links.detach(r);const table=r.field0;if(address(table)!==0x5a79ec)call('invokeUnknownNativePetzInfoDestructor',r,table,0xc);r.fieldc=null;}
 function head(info){
  const h=info.field1408;h.field0=T.headBase;
  try{while(h.field4!==h){const r=h.field4,t=r.field0;if(address(t)===0x5a79ec)unlinkInfo(r);else call('invokeUnknownNativePetzInfoDestructor',r,t,0);}}
  catch(error){if(native(error))links.destroy(h,0);throw error;}
  links.destroy(h,0);
 }
 function references(info){
  let i=3;try{for(;i>=0;i--)links.destroy(info['field'+(0x5bc04+i*16).toString(16)],0);}
  catch(error){if(native(error))for(i--;i>=0;i--)links.destroy(info['field'+(0x5bc04+i*16).toString(16)],0);throw error;}
 }
 function destroy(info){
  info.field0=T.root;info.field1408.field0=T.head;let state=7;
  const lnz=()=>createNativeLnzDestruction(world).destroyAggregate(info.field1414);
  function unwind(){
   if(state===9){destroyTraits(info);return;}
   if(state===8){links.destroy(info.field1408,0);intermediate(info);return;}
   if(state>=7)references(info);
   if(state>=6)releaseVector(info.field5bbf4);
   if(state>=5)releaseVector(info.field5bbe8);
   if(state>=4)releaseVector(info.field5bbdc);
   if(state>=3)releaseVector(info.field5bbc0);
   if(state>=2)lnz();
   if(state>=1)head(info);
   if(state>=0)intermediate(info);
  }
  try{
   createNativePetzInfoOwnedDestruction(null,ownedWorld).destroyOwnedRecords(info);
   const count=info.field5bbc0.field4,raw=info.field5bbc0.field0;
   for(let i=0;i<(count>>>0);i++){const value=ptr(raw,i*4);if(!nil(value)){if(value.field0===NATIVE_TEXTURE_VTABLE)createNativeTextureOwnership(world).destroy(value,1);else invoke(value,value.field0,0,1);setptr(raw,i*4,null);}}
   for(let i=0;i<4;i++){const r=info['field'+(0x5bc04+i*16).toString(16)],child=r.fieldc;if(!nil(child)){invoke(child,child.field0,0,1);if(!nil(r.fieldc)){links.detach(r);r.fieldc=null;}}}
   // Original bug4d7eb3: the genome guard was already cleared4d7dfc,
   // and5bbb0 contains sex/status bytes, not an offspring owner. Retire the
   // four actual LnZ slots; retain each slot until destructor and free succeed.
   for(let offset=0x5bba0;offset<0x5bbb0;offset+=4){const child=ptr(info,offset);if(!nil(child)){const h=heap(child),base=h.owner(child),at=h.bytes(child).byteOffset-h.bytes(base).byteOffset,c=createNativeHeapRecordViews(h,base),aggregate=createNativeLnzStorage(h,base,at,0x5a764,c);c.embed(aggregate,'field1e274',createNativeLnzStorage(h,base,at+0x1e274,0x1e274,c));c.embed(aggregate,'field3c4e8',createNativeLnzStorage(h,base,at+0x3c4e8,0x1e274,c));c.pointers.add(at+0x5a760);createNativeLnzDestruction(world).destroyAggregate(aggregate);free(child);setptr(info,offset,null);}}
   const extra=info.field5bc84;if(!nil(extra)){free(extra);info.field5bc84=null;}
   state=6;references(info);state=5;releaseVector(info.field5bbf4);state=4;releaseVector(info.field5bbe8);state=3;releaseVector(info.field5bbdc);state=2;releaseVector(info.field5bbc0);state=1;lnz();
   info.field1408.field0=T.headBase;state=8;
   // Inline head body: outer state8 supplies its base-link unwind.
   while(info.field1408.field4!==info.field1408){const r=info.field1408.field4,t=r.field0;if(address(t)===0x5a79ec)unlinkInfo(r);else call('invokeUnknownNativePetzInfoDestructor',r,t,0);}
   links.destroy(info.field1408,0);info.field0=T.intermediate;state=9;bitmap(info);state=-1;destroyTraits(info);
  }catch(error){if(native(error))unwind();throw error;}
 }
 function invoke(info,table,slot,flags){if(slot===0&&address(table)===0x5b9d90){destroy(info);if(flags&1)free(info);return info;}return call('invokeUnknownNativePetzInfoDestructor',info,table,slot,flags);}
 return{destroy,invoke,destroyTraits,hostServices:{invokeNativeWorldAdmissionInfoVirtual:invoke}};
}
