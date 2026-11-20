import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';

// Complete EXE41b990..41baf6. The temporary vector borrows actors; only its
// backing is owned. Normal inline retirement retains its pointer word, while
// FuncInfo5d8188 /594cf0 ->482160 clears it after a successful unwind free.
export function createNativeCarpetSceneQuery(world){
 const nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native carpet scene query requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native carpet scene query requires synchronous ${name}.`);return r;};
 function frame(owner,n,body){const heap=nativeRuntimeMemoryFor(owner),bytes=call('getNativeCarpetStackBytes',owner,n);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native carpet scene query requires exact native automatic storage.');const raw=heap.registerStackStorage(bytes);try{const result=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native carpet scene query allocation failed.'),{nativeCode:error.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // Inline first reservation and later4efa00 use the same live count reloads.
 function reserve(heap,out,capacity){const old=out.field0;out.field8=capacity;const fresh=allocate(Math.imul(capacity,4)),initial=out.field4;out.field0=fresh;for(let i=0;i<initial;i++)heap.writePointer(fresh,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)heap.writePointer(destination,i*4,heap.readPointer(old,i*4));free(old);}
 function growth(owner,out,needed){return frame(owner,8,(_h,_r,v)=>{const first=v.record(0,4),second=v.record(4,4);first.field0=1;second.field0=out.field8<<1;return Math.max(needed,first.field0,second.field0);});}
 function query(scene,out,predicate,flags=0){const heap=nativeRuntimeMemoryFor(out);if(!heap)throw Error('Native carpet scene query requires an actual pointer-vector owner.');const owner=heap.owner(out);
  return frame(owner,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),saved=views.record(0,4);temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(0);let owned=true;
   try{
    flags|=0;if(flags&16){flags^=16;out.field4=0;}saved.field0=out.field4;
    createNativeSceneCandidateQuery(world).enumerate(scene,temporary,predicate,flags);
    if(temporary.field4!==0){const count=out.field4,capacity=Math.max((count*2)|0,(temporary.field4+count)|0);if(capacity>out.field8)reserve(h,out,capacity);
     for(let i=0;i<temporary.field4;i++){const needed=(out.field4+1)|0,source=temporary.field0,capacity=out.field8,actor=h.readPointer(source,i*4);if(needed>capacity)reserve(h,out,growth(owner,out,needed));const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,actor);}
    }
    const result=(out.field4-saved.field0)|0;owned=false;free(temporary.field0);return result;
   }catch(e){if(owned&&Number.isInteger(e?.nativeCode)){free(temporary.field0);temporary.field0=null;}throw e;}
  });
 }
 return{query};
}
