import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativePetSocialAwareness } from './native-pet-social-awareness.js';
import { nativePetStartupWorldReferencesFor } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink } from './native-reference-link.js';

// These point queries use only the world's dispatch functions. Receiver,
// target, execution fields and temporary Case links stay local to each call.
const pointDispatch = new WeakMap();
function dispatchFor(world) {
 if (world == null || (typeof world !== 'object' && typeof world !== 'function')) return createNativePetSocialAwareness(world).invoke;
 let invoke = pointDispatch.get(world);
 if (!invoke) {
  invoke = createNativePetSocialAwareness(world).invoke;
  pointDispatch.set(world, invoke);
 }
 return invoke;
}

// Pet/Cat/Dog +318:4b5130..4b525d, SHA256
// f9654caeb304aee31cf8ea365e9918b24733ff54057f7eda144b36dee12956d4.
// This selects the appropriate live +34 point; it does not subtract coordinates.
// Ordinary completion retires the temporary inline, while native EH destroys it.
export function createNativePetRelativePoint(world) {
 const fail=n=>{throw new Error(`Native pet relative point requires ${n}.`);};
 const state=a=>a?.execution??fail('actor execution');
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=p=>{if(p===undefined)fail('explicit pointer or null');return p===null||p===0;};
 const low=v=>(Number(v)&255)!==0;
 function virtual(a,slot,...args){return dispatchFor(world)(a,state(a).field0,slot,...args);}
 function relativePoint(actor,output,target){
  const table=state(actor).field0;
  if(!known(table)&&table!==NATIVE_MOUSE_SPRITE_TABLES.root)return call('invokeUnknownNativeRelativePointVirtual',actor,table,0x318,output,target);
  if(nil(target)){virtual(actor,0x34,output);return output;}
  if(!low(virtual(actor,0x348,target))||!low(virtual(actor,0x34c))){virtual(target,0x34,output);return output;}
  let ref=null;
  try {
   let selected;
   if(!nil(call('getShell').field274)&&!nil(call('getShell').field30)){
    ref=nativePetStartupWorldReferencesFor(world).caseReference();selected=ref.fieldc;
   }else {if(world.global66aacc===undefined)fail('global66aacc');selected=world.global66aacc;}
   const point=virtual(selected,0x34,{});
   output.field0=point.field0;output.field4=point.field4;
   if(ref){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
   return output;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&ref)createNativeReferenceLink(world).destroy(ref,0);throw error;}
 }
 function getPettingRelativePoint(actor,target){const out={};relativePoint(actor,out,target);return {x:out.field0,y:out.field4};}
 return {relativePoint,getPettingRelativePoint,hostServices:{getPettingRelativePoint}};
}
