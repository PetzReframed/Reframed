import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRelationshipManager} from './native-relationship-manager.js';
import {createNativeRelationshipIdentityRows} from './native-relationship-identity-rows.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
// Personality52fac0..52fb4b and RelationshipManager531d40..53206f.
export function createNativePersonalityPeerDeparture(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native peer departure requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native peer departure requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,rows=createNativeRelationshipManager(world),identities=createNativeRelationshipIdentityRows(world);
 const heap=x=>{const h=nativeRuntimeMemoryFor(x);if(!h)throw Error('Native peer departure requires shared storage.');return h;},bytes=x=>heap(x).bytes(x),word=(x,n)=>{const b=bytes(x);return new DataView(b.buffer,b.byteOffset,b.byteLength).getInt32(n,true);},put=(x,n,v)=>{const b=bytes(x);new DataView(b.buffer,b.byteOffset,b.byteLength).setInt32(n,v,true);},short=(x,n)=>{const b=bytes(x);return new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16(n,true);},pointer=(x,n)=>heap(x).readPointer(x,n);
 function scratch(owner,n){const h=heap(owner),b=call('getNativePersonalityPeerDepartureStackBytes',n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native peer departure requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function rewrite(personality,reference){const {h,raw,views}=scratch(personality,20);try{const target=reference.fieldc;if(!nil(target)){for(let n=0;n<16;n+=4)put(raw,n,word(target,0x39b4+n));const table=target.execution.field0,id=world.invokeNativePeerDepartureTargetVirtual===undefined?createNativeGoalTargetTypes(world).invoke(target,table,0x188):call('invokeNativePeerDepartureTargetVirtual',target,table,0x188);new DataView(bytes(raw).buffer,bytes(raw).byteOffset,20).setUint16(16,id,true);const actor=pointer(personality,20),manager=actor.execution.field4b64.field5bb7c;rewriteManager(manager,views.record(0,20,{words:[16]}));}h.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}}
 function rewriteManager(manager,identity){
  const {h,raw,views}=scratch(manager,104),status=views.record(100,4),empty=views.record(44,20,{words:[16]}),managerViews=createNativeHeapRecordViews(h,manager);managerViews.pointers.add(12);const vector=rows.vector(managerViews.record(0,72),12);
  // The temporary row is physically at local+64, not at the frame prefix.
  views.pointers.add(68);const temp=views.record(64,36,{words:[32]});let temporaryOwned=false;
  h.writePointer(raw,100,identity);
  try{
   if(word(manager,16)<=0){h.releaseStackStorage(raw);return;}
   const equal=world.uuidEqual;if(typeof equal!=='function')throw Error('Native peer departure requires uuidEqual.');let sourceIndex=0,sourceOffset=0,found=false;
   while(sourceIndex<word(manager,16)){
    const base=pointer(manager,12),candidate=h.bytes(base,sourceOffset+16,20),result=equal.call(world,h.bytes(identity,0,16),candidate.subarray(0,16),status);if(result?.then)throw Error('Native peer departure requires synchronous uuidEqual.');
    if(result!==0&&short(candidate,16)===short(identity,16)){found=true;break;}sourceIndex=(sourceIndex+1)|0;sourceOffset=(sourceOffset+36)|0;
   }
   if(!found){h.releaseStackStorage(raw);return;}
   empty.field10=-1;for(const n of[0,4,8,12])empty['field'+n.toString(16)]=0;
   const count=word(manager,16);let destinationIndex=-1;
   for(let i=0;i<count;i++){const base=pointer(manager,12),candidate=createNativeHeapRecordViews(h,base).record(i*36+16,20,{words:[16]});if(Number(identities.equalIdentifier(candidate,empty))&255){destinationIndex=i;break;}}
   if(destinationIndex<0){destinationIndex=word(manager,16);identities.construct(temp);temporaryOwned=true;identities.copyIdentifier(createNativeHeapRecordViews(h,raw).record(80,20,{words:[16]}),empty);temp.field0=0x5bf46c;const next=identities.append(vector);identities.assign(next,temp);temporaryOwned=false;temp.field0=0x5bf46c;identities.destroy(temp);}
   sourceOffset=Math.imul(sourceIndex,36);let base=pointer(manager,12),sourcePosition=0;
   while(sourcePosition<word(base,sourceOffset+8)){
    const sourceList=pointer(base,sourceOffset+4),sourceValue=word(sourceList,sourcePosition*4),categoryCount=word(manager,28);
    const categoryOf=value=>{if(categoryCount<=0)return-1;const categories=pointer(manager,24);for(let i=0;i<categoryCount;i++){const length=word(categories,i*20+8);if(length>0){const list=pointer(categories,i*20+4);for(let j=0;j<length;j++)if(word(list,j*4)===value)return i;}}return-1;};
    const category=categoryOf(sourceValue),destination=rows.row(base,destinationIndex,36),destinationCount=destination.field8;let match=0;
    if(destinationCount>0){const list=destination.field4;for(;match<destinationCount;match++)if(categoryOf(word(list,match*4))===category)break;}
    if(match<destinationCount){
     // Original531fa1..531fae adds index identifiers and overwrites the
     // anonymous row at categoryIndex, corrupting unrelated associations.
     // Correct only this merge: retain its index and combine bounded values.
     // DeleteSpriteKey never writes timestamps; keep that policy unchanged.
     const destinationValue=word(destination.field4,match*4),values=pointer(manager,36),total=(word(values,destinationValue*4)+word(values,sourceValue*4))|0;put(values,destinationValue*4,Math.max(-100,Math.min(100,total)));
    }
    else identities.appendIndex(destination,sourceValue);
    sourcePosition=(sourcePosition+1)|0;base=pointer(manager,12);
   }
   const retired=rows.row(pointer(manager,12),sourceIndex,36),table=retired.field0;if(table===0x5bf46c)identities.destroy(retired);else call('invokeNativePeerDepartureRowVirtual',retired,table,0,0);
   const remaining=(word(manager,16)-1)|0;put(manager,16,remaining);
   if(sourceIndex<remaining){const storage=pointer(manager,12),length=(Math.imul(remaining,36)-sourceOffset)|0,destination=sourceOffset,source=Math.imul((sourceIndex+1)|0,36);bytes(storage).copyWithin(destination,source,source+length);}
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(temporaryOwned)identities.destroy(temp);h.releaseStackStorage(raw);}throw error;}
 }
 return{rewrite,rewriteManager};
}
