import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//4d66e0/4d6700 construct four owning strings;4d67a0/4d67c0 retire them.
export function createNativeShellLabelLifetime(world){
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode),call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Shell labels require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Shell labels require synchronous ${name}.`);return r;};
 function retire(raw,at){const heap=nativeRuntimeMemoryFor(raw),p=heap.readPointer(raw,at);if(!nil(p)){call('freeNativePetConstruction',p);heap.writePointer(raw,at,null);}}
 function unwind(raw,offsets,error){for(const at of offsets){try{retire(raw,at);}catch(next){if(native(next))throw Error('Native Shell labels require CRT termination after second native destructor exception.');throw next;}}throw error;}
 function pair(raw,at){try{retire(raw,at+4);}catch(error){if(native(error))unwind(raw,[at],error);throw error;}retire(raw,at);}
 function construct(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native Shell labels require shared16-byte owner.');let done=0;try{for(;done<4;done++){const p=call('allocateNativePetConstruction',1);heap.writePointer(raw,done*4,p);heap.bytes(p,0,1)[0]=0;}return raw;}catch(error){if(native(error))unwind(raw,Array.from({length:done},(_,i)=>(done-1-i)*4),error);throw error;}}
 function destroy(raw){try{pair(raw,8);}catch(error){if(native(error)){try{pair(raw,0);}catch(next){if(native(next))throw Error('Native Shell labels require CRT termination after second native destructor exception.');throw next;}}throw error;}pair(raw,0);}
 function exit(raw){const guard=world.global66a980;if(!Number.isInteger(guard))throw Error('Native Shell labels require loader byte66a980.');if(guard&2)return;world.global66a980=guard|2;destroy(raw);}
 function initialize(raw){world.global66a948=raw;construct(raw);call('registerNativeExitHandler',()=>exit(raw));return raw;}
 return{construct,destroy,exit,initialize};
}
export function initializeNativeShellLabelLifetime(world,heap){if(Object.hasOwn(world,'global66a980'))throw Error('Native Shell labels require unclaimed CRT guard.');const guard=heap.registerStaticStorage(new Uint8Array(1));Object.defineProperty(world,'global66a980',{enumerable:true,get:()=>guard[0],set:value=>{guard[0]=value;}});return createNativeShellLabelLifetime(world).initialize(heap.registerStaticStorage(new Uint8Array(16)));}
