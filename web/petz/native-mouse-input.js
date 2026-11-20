import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
// Mouse Host0,4cb680..4cb841. Calls Host input, not Alpo input, then
// screens the live cursor/holder and original bounds before starting grab state6.
export function createNativeMouseInput(world,updateScenePhase){
 const nil=p=>p===null||p===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse input requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse input requires synchronous ${n}.`);return r;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeMouseInputVirtual!==undefined)return call('invokeNativeMouseInputVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x21c)return actor.execution.field3c38;
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
  }
  return call('invokeUnknownNativeMouseInputVirtual',actor,table,slot,...args);
 }
 function run(actor){
  const s=actor.execution,child=(slot,...args)=>invoke(actor,s.field0,slot,...args),shell=()=>call('getShlGlobals'),global=n=>{const value=world[n];if(value===undefined)throw Error(`Native Mouse input requires ${n}.`);return value;};
  if(typeof updateScenePhase!=='function')throw Error('Native Mouse input requires child Host input.');
  const result=updateScenePhase(s.field3430,0);if(result?.then)throw Error('Native Mouse input requires synchronous Host input.');
  if(!nil(child(0x21c))||!nil(global('global66a088').fieldc)||!nil(global('global66a098').fieldc))return;
  const mouse=shell(),rect=child(0x28),x=mouse.field2f8;if(x<rect.field0||x>=rect.field8)return;const y=mouse.field2fc;if(y<rect.field4||y>=rect.fieldc)return;
  const links=createNativeReferenceLink(world),attachment=s.field3b64;if(!nil(attachment)&&!nil(castNativeStartupArea(attachment,world)))links.assign(global('global66a098'),actor);
  if(!((shell().flag2da&&!shell().flag2db)||(shell().flag2d0&&!shell().flag2d1)))return;
  if(s.field3d04===1||!nil(s.field3320))return;
  const table=s.field0;invoke(actor,table,0x220,global('global66a338'),0);links.assign(s.field3d90,global('global66a338'));
  child(0x84,2,5);createNativeMouseStateActivation(world).change(actor,6);
 }
 return{run,invoke};
}
