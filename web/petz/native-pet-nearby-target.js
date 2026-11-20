import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
//Pet958580a90..580c6e: nearby unattached candidate, excluding adjective8==100.
export function createNativePetNearbyTarget(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet nearby target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet nearby target requires synchronous ${n}.`);return r;},rows=createNativeSocialCandidateQuery(world);
 function v(a,s,...args){const t=a.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);if(known(t)){if(s===0x384)return createNativePetSocialObjects(world).query(a,...args);if(s===0x35c)return createNativePetTargetGate(world).invoke(a,t,s,...args);if(s===0x33c)return createNativeSpriteHolderQuery(world).invoke(a,t,s,...args);if(s===0x314||s===0x2b8)return createNativePetGoalPause(world).child(a,t,s,...args);}return call('invokeUnknownNativePetNearbyTargetVirtual',a,t,s,...args);}
 function select(actor,excluded){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet nearby target requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(20)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(8);const locals=views.record(0,8),vector=views.record(8,12);vector.field0=null;vector.field4=vector.field8=0;let live=false;
 const cleanup=()=>{live=false;rows.destroyRows(vector.field0,vector.field4);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
 try{const storage=call('allocateNativePetConstruction',1);if(nil(storage)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native nearby allocation failure.'),{nativeCode:e.code});}heap.bytes(storage).fill(0);vector.field0=storage;live=true;locals.field4=v(actor,0x384,1,0,vector,1,0);locals.field0=(actor.execution.field3e04*2)|0;let accepted=false,answer=null;
 for(let i=0;i<locals.field4;i++){const target=()=>rows.refAt(vector.field0,i).fieldc;if(low(v(actor,0x35c,target())))continue;if(!nil(v(actor,0x33c,target())))continue;const attachment=target().execution.field3b64;if(!nil(attachment)&&!nil(castNativePetUpdateAttachment(actor,attachment,world))&&v(actor,0x314,target())<=locals.field0&&low(v(actor,0x2b8,90)))accepted=true;if(v(target(),0x18c,8)===100){accepted=false;continue;}if(!accepted)continue;if(target()===excluded){accepted=false;continue;}answer=target();break;}
 cleanup();heap.releaseStackStorage(raw);return answer;}catch(e){if(Number.isInteger(e?.nativeCode)){if(live)cleanup();heap.releaseStackStorage(raw);}throw e;}}
 function invoke(actor,t,s,...args){if(known(t)&&s===0x958)return select(actor,...args);return call('invokeUnknownNativePetNearbyTargetVirtual',actor,t,s,...args);}
 return{select,invoke};
}
