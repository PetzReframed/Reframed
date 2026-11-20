import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePhenotypeAncestors} from './native-phenotype-ancestors.js';
// XPhenotype48a2c0..48a3b5. The first25 scalar DWORDs are uninitialized.
// AncestorList construction owns its count-base unwind; this outer frame owns
// pending malloc storage and the completed embedded strong reference.
export function createNativePhenotypeConstruction(world){
 const contexts=new WeakMap(),roots=new WeakMap(),ancestors=createNativePhenotypeAncestors(world),nil=p=>p===null||p===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native phenotype construction requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native phenotype construction requires synchronous ${name}.`);return result;};
 function view(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native phenotype construction requires shared120-byte receiver.');const bytes=h.bytes(raw,0,120),base=h.owner(raw),offset=bytes.byteOffset-base.byteOffset;let c=contexts.get(base);if(!c){c=createNativeHeapRecordViews(h,base);contexts.set(base,c);}let byOffset=roots.get(base);if(!byOffset){byOffset=new Map();roots.set(base,byOffset);}if(byOffset.has(offset))return byOffset.get(offset);for(const relative of[0x64,0x68,0x6c,0x70])c.pointers.add(offset+relative);const out=c.record(offset,120),ref=c.record(offset+0x64,16);c.embed(out,'field64',ref);byOffset.set(offset,out);return out;}
 function construct(raw){const out=view(raw),ref=out.field64;ancestors.constructReference(ref);let pending=null,stage=0;
  try{out.field74=1;const allocation=call('allocateNativePetConstruction',28);if(!nil(allocation)){pending=ancestors.prepareList(allocation);stage=1;ancestors.constructList(pending);}stage=0;ancestors.assign(ref,pending);return out;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)call('freeNativePetConstruction',pending);ancestors.destroyReference(ref);}throw error;}
 }
 return{construct,view};
}
