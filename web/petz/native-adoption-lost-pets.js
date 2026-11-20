import {createNativeAdoptionPostRebuild} from './native-adoption-post-rebuild.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
const tables=new WeakMap();
export function nativeAdoptionLostPetReferenceTable(module){if(!tables.has(module))tables.set(module,Object.freeze({module,rva:0x6120}));return tables.get(module);}
// ENV2150..2438: refresh at most four runaway PetzInfo owners. Month lengths,
// UTC dates on both sides (GetSystemTime here and in 4db3b0) and the seven-day
// test deliberately follow original.
export function createNativeAdoptionLostPets(world){
 const fail=n=>{throw Error(`Native adoption lost pets requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const links=createNativeReferenceLink(world),frames=createNativeFilmstripFrames(world),rows=new WeakMap();
 function row(raw,index){const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared reference backing');if(!rows.has(raw)){const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-owner.byteOffset;rows.set(raw,{heap,owner,offset,views:createNativeHeapRecordViews(heap,owner)});}const r=rows.get(raw),at=r.offset+index*16;for(const d of [0,4,8,12])r.views.pointers.add(at+d);const view=r.views.record(at,16),canonical=heap.resolvePointer(heap.token(view));if(canonical!==view)for(const d of [0,4,8,12])Object.defineProperty(canonical,`field${d.toString(16)}`,{configurable:true,get:()=>heap.readPointer(r.owner,at+d),set:v=>heap.writePointer(r.owner,at+d,v)});return canonical;}
 function retire(ref,table){if(ref.field0!==table)return call('invokeNativeLostPetReferenceVirtual',ref,ref.field0,8,0);ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);}
 function assign(ref,target){if(ref.fieldc===target)return;links.detach(ref);ref.fieldc=target;if(!nil(target)){const h=nativeRuntimeMemoryFor(target);if(!h)fail('shared PetzInfo owner');links.link(ref,target.field1408??createNativeHeapRecordViews(h,h.owner(target)).record(h.bytes(target).byteOffset-h.owner(target).byteOffset+0x1408,12));}}
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native lost-pet vector allocation failed'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function construct(raw,start,count,table){nativeRuntimeMemoryFor(raw).bytes(raw,start*16,count*16).fill(0);for(let i=0;i<count;i++){const r=row(raw,start+i);r.field8=r;r.field4=r;r.fieldc=null;r.field0=table;}}
 function append(s,readTarget,table){const needed=(s.field3c64+1)|0;if(needed>s.field3c68){const old=s.field3c60,capacity=Math.max(needed,1,Math.imul(s.field3c68,2));s.field3c68=capacity;s.field3c60=allocate(capacity*16);construct(s.field3c60,0,s.field3c64,table);const count=s.field3c64,dest=s.field3c60;for(let i=0;i<count;i++)assign(row(dest,i),row(old,i).fieldc);const retired=s.field3c64;for(let i=0;i<retired;i++)retire(row(old,i),table);if(!nil(old))call('freeNativePetConstruction',old);}
  const index=s.field3c64,raw=s.field3c60;s.field3c64=(index+1)|0;construct(raw,index,1,table);assign(row(raw,index),readTarget());
 }
 function virtual(actor,slot,value){const table=actor.execution.field0;if(nativeAdoptionBackgroundKind(table)){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(value);if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(value);}return call('invokeUnknownNativeAdoptionBackgroundUpdateVirtual',actor,table,slot,value);}
 function refresh(actor){
  const s=actor.execution,module=s.field0.module,heap=nativeRuntimeMemoryFor(actor);if(!heap||nativeAdoptionBackgroundKind(s.field0)!=='background')fail('canonical background actor');
  const table=nativeAdoptionLostPetReferenceTable(module);
  const bytes=call('getNativeBackgroundLostPetsStackBytes',actor,48);if(!(bytes instanceof Uint8Array)||bytes.length!==48)fail('actual48-byte automatic storage');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const locals=views.record(0,32),bounds=views.record(16,16),rect=views.record(32,16),data=new DataView(raw.buffer,raw.byteOffset,48);
  // No native EH surrounds this method: faults retain automatic storage.
  locals.fieldc=s.field3c64;locals.field0=actor;
  const old=s.field3c60,count=s.field3c64>>>0;for(let i=0;i<count;i++)retire(row(old,i),table);s.field3c64=0;locals.field8=0;
  if(!Number.isInteger(world.global66aa14)||world.global66aa10===undefined)fail('initialized adopted PetzInfo registry');
  for(let index=0;index<world.global66aa14;index++){
   if((s.field3c64>>>0)>=4)break;
   const info=heap.readPointer(world.global66aa10,index*16+12);
   const runaway=world.isNativeBackgroundPetRunaway===undefined?createNativeWorldAdmission(world).threshold(info):call('isNativeBackgroundPetRunaway',info);if(!(Number(runaway)&255))continue;
   const dated=heap.readPointer(world.global66aa10,index*16+12),stamp=heap.bytes(dated,0x5bc70,16),date=new DataView(stamp.buffer,stamp.byteOffset,16);
   call('getSystemTime',heap.bytes(raw,32,16));const month=date.getUint16(2,true);
   if(month>=1&&month<=12)locals.field4=[31,28,31,30,31,30,31,31,30,31,30,31][month-1];
   const registry=world.global66aa10,live=heap.readPointer(registry,index*16+12),state=new DataView(heap.bytes(live).buffer,heap.bytes(live).byteOffset).getInt32(0x5bc6c,true),day=date.getUint16(6,true),nowDay=data.getUint16(38,true),nowMonth=data.getUint16(34,true);
   const eligible=state===0?(nowDay>day||nowMonth>month):state===1?(nowDay>=day+7||(nowMonth>month&&((nowDay-day+locals.field4)|0)>=7)):false;
   if(eligible)append(s,()=>heap.readPointer(registry,index*16+12),table);
   locals.field8=index+1;
  }
  if(locals.fieldc!==s.field3c64){
   if(s.flag3c70&&!nil(s.field3c6c))(world.rebuildNativeBackgroundPost1870===undefined?createNativeAdoptionPostRebuild(world).rebuild(s.field3c6c):call('rebuildNativeBackgroundPost1870',s.field3c6c));
   bounds.field0=0;bounds.field4=0;bounds.field8=0;bounds.fieldc=0;locals.field8=0;
   for(let i=0;i<(s.field3c64>>>0);i++){
    if(world.getNativeBackgroundFrameBounds===undefined)frames.rectangle(s.field3c24,rect,i);else call('getNativeBackgroundFrameBounds',s.field3c24,rect,i);
    if(rect.field0||rect.field8||rect.field4||rect.fieldc){if(!bounds.field0&&!bounds.field8&&!bounds.field4&&!bounds.fieldc){bounds.field0=rect.field0;bounds.field8=rect.field8;bounds.field4=rect.field4;bounds.fieldc=rect.fieldc;}else{bounds.field0=Math.min(bounds.field0,rect.field0);bounds.field4=Math.min(bounds.field4,rect.field4);bounds.field8=Math.max(bounds.field8,rect.field8);bounds.fieldc=Math.max(bounds.fieldc,rect.fieldc);}}
    locals.field8=i+1;
   }
   virtual(actor,0x2c,bounds);virtual(actor,0x4c,1);
  }
  heap.releaseStackStorage(raw);
 }
 return{refresh};
}
