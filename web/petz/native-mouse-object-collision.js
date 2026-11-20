import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
// Complete Mouse+4a8,52e200..52e471. Owning candidate rows are retained until
// all collisions complete; normal and native-unwind vector disposal differ.
export function createNativeMouseObjectCollision(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse collision requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse collision requires synchronous ${n}.`);return r;};
 const rows=createNativeSocialCandidateQuery(world),locomotion=createNativePetLocomotionCase(world),social=createNativePetSocialAwareness(world);
 function invoke(a,t,slot,...args){if(world.invokeNativeMouseObjectCollisionVirtual!==undefined)return call('invokeNativeMouseObjectCollisionVirtual',a,t,slot,...args);
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);if(slot===0x328)return social.relativeRectangle(a,...args);if(slot===0x2b8)return createNativePetGoalPause(world).child(a,t,slot,...args);}
  return locomotion.invoke(a,t,slot,...args);
 }
 function run(actor){const s=state(actor),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseObjectCollisionStackBytes',actor,72);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==72)throw Error('Native Mouse collision requires shared actor and72 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(12);const vector=views.record(12,12),rect=views.record(24,16),other=views.record(40,16),delta=views.record(4,8),output=views.record(56,16),counter=views.record(0,4);let ready=false;
  const child=(a,slot,...args)=>invoke(a,state(a).field0,slot,...args),at=i=>rows.refAt(vector.field0,i).fieldc;
  const retire=unwind=>{ready=false;const count=vector.field4,backing=vector.field0;rows.destroyRows(backing,count);const live=vector.field0;if(!nil(live)){call('freeNativePetConstruction',live);if(unwind)vector.field0=null;}};
  const random=(lo,hi)=>(((call('nextRandom')>>2)%((hi-lo+1)|0))+lo)|0;
  try{if(s.flag3d5c){heap.releaseStackStorage(raw);return;}vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.code=1;e.parameter='0';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse collision allocation failed'),{nativeCode:e.code});}heap.bytes(vector.field0).fill(0);ready=true;
   const count=child(actor,0x384,0,0,vector,0,0),source=child(actor,0x28),left=source.field0,top=source.field4,right=source.field8;rect.fieldc=source.fieldc;const inset=s.field3d04===2?15:10;rect.field0=(left+inset)|0;rect.field4=(top+inset)|0;rect.field8=(right-inset)|0;rect.fieldc=(rect.fieldc-inset)|0;
   if(count>0){counter.field0=count;let i=0;do{let target=at(i);if(!nil(target)&&target!==s.field3d7c){const holder=world.findNativeMouseCollisionHolder===undefined?createNativeSpriteHolderQuery(world).find(target):call('findNativeMouseCollisionHolder',target);if(nil(holder)&&child(at(i),0x18c,8)<100){const attachment=state(at(i)).field3b64;if(!nil(attachment)&&!nil(castNativeStartupArea(attachment,world))){const selected=at(i),table=s.field0;invoke(actor,table,0x328,other,selected);
      if(rect.field0<other.field8&&rect.field4<other.fieldc&&rect.field8>other.field0&&rect.fieldc>other.field4){if(!low(child(at(i),0x260))){const heading=s.field31f8;delta.field0=0;delta.field4=0;const distance=random(2,10),angle=(heading+random(-40,40))|0;if(world.translateNativeMouseCollisionPoint===undefined)locomotion.translate(delta,angle,distance);else call('translateNativeMouseCollisionPoint',delta,angle,distance);const moved=at(i),y=delta.field4,x=delta.field0;child(moved,0x298,output,x,y);}
       if(low(child(actor,0x2b8,25)))child(at(i),0x274,actor);
      }
     }} }i++;counter.field0=(counter.field0-1)|0;}while(counter.field0!==0);}
   retire(false);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)retire(true);heap.releaseStackStorage(raw);}throw error;}
 }
 return{run,invoke};
}
