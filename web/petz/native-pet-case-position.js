import { isNativeBreedVtable } from './native-breed-startup-values.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import { nativePetStartupWorldReferencesFor } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';

// Pet +3544b59e0..4b5b53: target position relative to the current case.
// SHA256 000e43d6dda2445675caaba4ad5f8e915a63c99a79a2a4713f3aa25a04b932c3.
// Horizontal edges are inclusive, vertical edges strict. The first target +34
// call is retained even though its returned point is unused. A second +34 is
// reached only by flag-low-byte0 when the first geometric predicate is false.
export function createNativePetCasePosition(world) {
 const fail=n=>{throw new Error(`Native pet case position requires ${n}.`);};
 const known=t=>t===NATIVE_MOUSE_SPRITE_TABLES.root||isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const state=a=>a?.execution??fail('actor execution');
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const integer=v=>{if(!Number.isInteger(v))fail('signed DWORD');return v|0;};
 const low=v=>{if(typeof v!=='boolean'&&!Number.isInteger(v))fail('native low byte');return (Number(v)&255)!==0;};
 let framePoints;
 const points=()=>framePoints??=createNativeFramePointVirtuals(world,false);
 const rectOf=actor=>points().readRect(actor,state(actor).field0);
 const centerOf=actor=>points().invoke(actor,state(actor).field0,0x34);
 function test(actor,target,flag){
  const table=state(actor).field0;
  if(!known(table))return call('invokeUnknownNativePetCasePositionVirtual',actor,table,0x354,target,flag);
  if(target===null||target===0)return false;
  const refs=nativePetStartupWorldReferencesFor(world);
  if(!refs.shelfHere())return false;
  const rect=rectOf(target),left=integer(rect.left),top=integer(rect.top),right=integer(rect.right),bottom=integer(rect.bottom);
  const height=(bottom-top)|0;
  let ref=null,owned=false,bounds;
  try{
   ref=refs.caseReference();owned=true;
   const source=rectOf(ref.fieldc);owned=false; // EH state reset before the DWORD copies.
   bounds={left:integer(source.left),top:integer(source.top),right:integer(source.right),bottom:integer(source.bottom)};
  }catch(error){if(owned&&Number.isInteger(error?.nativeCode))createNativeReferenceLink(world).destroy(ref,0);throw error;}
  const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
  const horizontal=(left>=bounds.left&&left<=bounds.right)||(right>=bounds.left&&right<=bounds.right);
  centerOf(target);
  const vertical=bottom>((bounds.top-Math.trunc(height/2))|0)&&bottom<bounds.bottom;
  const inside=horizontal&&vertical;
  if(low(flag))return inside;
  if(inside)return true;
  const center=Math.trunc(((bounds.bottom+bounds.top)|0)/2);
  return integer(centerOf(target).y)>center;
 }
 return {test};
}
