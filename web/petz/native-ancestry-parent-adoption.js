import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
// AdoptMother4ef0b0..4ef135 and AdoptFather4ef140..4ef1c7.
// Incoming parent ownership transfers after the old subtree is destroyed.
export function createNativeAncestryParentAdoption(world){
 const nil=x=>x===null||x===0,views=new WeakMap();
 function view(p){const h=nativeRuntimeMemoryFor(p);if(!h)throw Error('Native ancestry adoption requires shared52-byte ancestry.');let v=views.get(p);if(!v){v=createNativeHeapRecordViews(h,h.bytes(p,0,52));for(const o of[0,4,8,12,16])v.pointers.add(o);views.set(p,v);}return v.record(0,52);}
 function adopt(destination,parent,offset){const d=view(destination),key=offset===0?'field0':'field4',otherKey=offset===0?'field4':'field0',old=d[key];
  if(!nil(old)){createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(old);world.freeNativePetConstruction(old);d[key]=null;}
  const other=d[otherKey];d[key]=parent;let generation;
  if(nil(other))generation=view(parent).field2c;
  else if(offset===0){const b=view(other).field2c,a=view(parent).field2c;generation=(a>>>0)>(b>>>0)?a:b;}
  else{const b=view(parent).field2c,a=view(other).field2c;generation=(a>>>0)>(b>>>0)?a:b;}
  d.field2c=generation;d.field2c=(generation+1)|0;
 }
 return{adoptMother:(destination,parent)=>adopt(destination,parent,0),adoptFather:(destination,parent)=>adopt(destination,parent,4)};
}
