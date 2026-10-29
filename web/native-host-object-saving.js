import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCaseGeometry,NATIVE_CASE_TOY_PREDICATE} from './native-case-geometry.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';

// Host::Save4c18d0..4c1b8e, AlpoInfo4c0390, assignment4c2490 and
// append4c26c0. Save snapshots selected toys before writing registry/file data.
// Toy virtuals (+178 eligibility,+28 rectangle,+18c properties) are explicit
// dispatch boundaries. Unknown classes must supply their real implementations.
// Stack bytes include the native untouched AlpoInfo alignment word at+20e.
export function createNativeHostObjectSaving(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Host saving requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??(x instanceof Uint8Array?x:fail('byte backing'));
 const text=x=>{const b=bytes(x),end=b.indexOf(0);if(end<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,end));};
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function invoke(actor,slot,...args){return dispatchVirtual(actor,actor.execution.field0,slot,...args);}
 function dispatchVirtual(actor,table,slot,...args){
  const s=actor.execution;
  if(world.invokeNativeHostSaveVirtual===undefined&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeEnchantedBoxTable(table))){ //Enchanted Box imports ordinals 4869/4326/4111 = the same bodies
   if(slot===0x178)return s.flag366a; //420680
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16); //420c10
   if(slot===0x18c)return s[`field${(0x3ac4+args[0]*4).toString(16)}`]; //4206c0
  }
  return call('invokeNativeHostSaveVirtual',actor,table,slot,...args);
 }
 const remove=name=>createNativeCaseOptions(world).removeOption(world.global6658d0,name);
 function allowed(){
  if(nil(call('getShlGlobals')))return false;
  if(!call('getShlGlobals').flag2c)return false;
  if(!nil(call('getShlGlobals'))&&!call('getShlGlobals').field30)return false;
  return !call('getNativeShellGlobalStorage').global668a84.flag10;
 }
 function snapshot(out,actor){
  const s=actor.execution,d=new DataView(out.buffer,out.byteOffset,out.length);
  out.fill(0,0,0x208);
  const copyText=(offset,value)=>{const b=bytes(value),end=b.indexOf(0);if(end<0)fail('terminated actor name');for(let i=0;i<=end;i++){if(offset+i>=out.length)fail('snapshot byte');out[offset+i]=b[i];}};
  copyText(0,s.field3896);copyText(0x104,s.field3696);
  d.setInt32(0x208,s.field399c,true);d.setUint16(0x20c,s.field3694,true);
  const r=invoke(actor,0x28);for(const [off,key] of [[0x210,'field0'],[0x218,'field8'],[0x214,'field4'],[0x21c,'fieldc']])d.setInt32(off,r[key],true);
  for(let i=0;i<37;i++)d.setInt32(0x220+i*4,invoke(actor,0x18c,i),true);
  return out;
 }
 function copyRow(to,from){
  for(let i=0;i<0x208;i++)to[i]=from[i];
  const d=new DataView(to.buffer,to.byteOffset,to.length),s=new DataView(from.buffer,from.byteOffset,from.length);
  d.setInt32(0x208,s.getInt32(0x208,true),true);d.setUint16(0x20c,s.getUint16(0x20c,true),true);
  for(const off of [0x210,0x218,0x214,0x21c,...Array.from({length:37},(_,i)=>0x220+i*4)])d.setInt32(off,s.getInt32(off,true),true);
 }
 function append(vector,heap){
  const needed=(vector.field4+1)|0;
  if(needed>vector.field8){
   const capacity=Math.max((vector.field8<<1),1,needed),old=vector.field0;vector.field8=capacity;
   const p=call('allocateNativePetConstruction',Math.imul(capacity,0x2b4)),count=vector.field4;vector.field0=p;
   heap.bytes(p).fill(0,0,count*0x2b4);
   const actual=vector.field4,dest=vector.field0;
   for(let i=0;i<actual;i++)copyRow(heap.bytes(dest,i*0x2b4,0x2b4),heap.bytes(old,i*0x2b4,0x2b4));
   free(old);
  }
  const count=(vector.field4+1)|0;vector.field4=count;
  const row=heap.bytes(vector.field0,(count-1)*0x2b4,0x2b4);row.fill(0);return row;
 }
 function save(host,persist){
  const heap=nativeRuntimeMemoryFor(host);if(!heap)fail('shared Host storage');
  const raw=heap.registerStackStorage(call('getNativeHostSaveStackBytes',0x3e0)),v=createNativeHeapRecordViews(heap,raw);
  for(const at of [0,12,28,32,36])v.pointers.add(at);
  const selected=v.record(0,12),saved=v.record(12,12),predicate=v.record(28,16),scratch=raw.subarray(0x12c,0x3e0);
  let stage=-1;
  const retire=vector=>{const p=vector.field0;if(!nil(p)){free(p);vector.field0=null;}};
  function name(suffix){return `Host ${text(host.field9)}'s ${suffix}`;}
  try{
   selected.field0=null;selected.field4=0;selected.field8=0;selected.field0=call('allocateNativePetConstruction',0);stage=0;
   saved.field0=null;saved.field4=0;saved.field8=0;saved.field0=call('allocateNativePetConstruction',0);stage=1;
   if(host.flag8&&allowed()){
    if(persist&255){
     createNativeWorldFrameOutput(world).constructPredicate(predicate,0);predicate.field0=NATIVE_CASE_TOY_PREDICATE;predicate.fieldc=0;stage=2;
     const count=createNativeCaseGeometry(world).enumerateToys(host,selected,predicate,0);
     stage=1;createNativeReferenceHeadDestruction(world).destroy(predicate);
     if(count){
      for(let i=0;i<selected.field4;i++){
       const actor=heap.readPointer(selected.field0,i*4);
       if(allowed()&&(invoke(actor,0x178)&255)&&!(actor.execution.field39a8&0x200)){
        snapshot(scratch,heap.readPointer(selected.field0,i*4));copyRow(append(saved,heap),scratch);
       }
      }
      if(saved.field4>0){
       const count=saved.field4,cell=raw.subarray(24,28);new DataView(cell.buffer,cell.byteOffset,4).setInt32(0,count,true);
       const writing=createNativeOptionWriting(world);writing.write(world.global6658d0,name('ListSize'),cell,4,3);
       writing.write(world.global6658d0,name('AlpoInfo'),saved.field0,Math.imul(count,0x2b4),3);
      }
     }
    }
    if(saved.field4===0){remove(name('ListSize'));remove(name('AlpoInfo'));}
   }
   stage=0;retire(saved);stage=-1;retire(selected);heap.releaseStackStorage(raw);
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){
    if(stage===2)createNativeReferenceHeadDestruction(world).destroy(predicate);
    if(stage>=1)retire(saved);if(stage>=0)retire(selected);heap.releaseStackStorage(raw);
   }
   throw error;
  }
 }
 return{save,snapshot,dispatchVirtual,hostServices:{saveNativeAlpoHost4c18d0:save,removeNativeAlpoHostOption477fd0:remove}};
}
