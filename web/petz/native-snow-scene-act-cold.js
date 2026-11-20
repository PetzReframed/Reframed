import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {nativeSnowSceneBehaviorTables,createNativeSnowSceneBehaviorRegistration,isNativeSnowSceneBehaviorTable} from './native-snow-scene-behavior-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {nativeLnzClothingAllocationView,createNativeLnzClothingConstruction} from './native-lnz-clothing-construction.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';

// Snow Scene.env GoalActCold: Filter41a0..44d2, Execute44e0..45b5.
// The filter consumes no RNG. Execute subtracts biorhythm0 (Energy) and adds
// biorhythm3 (Sickness; original Sliders dialog111). GetAdultAge4db2b0 returns30.
export const isNativeSnowSceneActColdTable=t=>isNativeSnowSceneBehaviorTable(t)&&t===nativeSnowSceneBehaviorTables(t.module).actCold;
export function createNativeSnowSceneActCold(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Snow ActCold requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Snow ActCold requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const pet=owner=>known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x1000baf0,0x1000bb10,1);
 const child=createNativeGoalGiftFilter(world).child,v=(a,slot,...args)=>slot===0x410&&world.invokeNativeGoalCandidateOwnerVirtual===undefined&&known(a.execution.field0)?createNativeTraitMapping(a,world).map(...args):child(a,a.execution.field0,slot,...args); //Pet +410 MapTraitToRange 4b8b40
 const traits=a=>nativePetzInfoTraits(a.execution.field4b64.field9b0.field0),biorhythm=createNativePetBiorhythmUpdate(world);
 const value=(a,index,slot,...args)=>{const t=traits(a)[index];return biorhythm.traitVirtual(t,t.field0,slot,...args);};
 function check(descriptor){if(!isNativeSnowSceneActColdTable(descriptor.field0))throw Error('Native Snow ActCold requires canonical descriptor.');}
 function worn(a){if(world.getNativeSnowActColdWornBallz!==undefined)return call('getNativeSnowActColdWornBallz',a);const c=nativeLnzClothingAllocationView(a.execution.field4b64.field462c),k=createNativeLnzClothingConstruction(world);return c.field4>0?k.vectorEntry(c,0,'flat',0).fieldc8:c.field10>0?k.vectorEntry(c,0xc,'added',0).fieldc8:null;}
 function named(a){const h=nativeRuntimeMemoryFor(a),bytes=h?h.bytes(a,0x3696):a.execution.field3696;let name='';for(const c of bytes){if(!c)break;name+=String.fromCharCode(c);}return name==='ActCold';}
 function filter(descriptor,owner,context,event,priority,first,second){
  check(descriptor);const module=descriptor.field0.module,h=nativeRuntimeMemoryFor(owner),bytes=call('getNativeSnowActColdStackBytes',owner,56);if(!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native Snow ActCold requires56 automatic bytes.');
  const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw),links=createNativeReferenceLink(world);let active=null,data=null;
  const finish=result=>{h.releaseStackStorage(raw);return result;};for(const n of[8,12,16,20])views.pointers.add(n);
  function captured(fn,name){if(typeof fn!=='function')throw Error(`Native Snow ActCold requires ${name}.`);const result=fn.call(world);if(result?.then)throw Error(`Native Snow ActCold requires synchronous ${name}.`);return result;}
  try{
   const a=pet(owner),s=a.execution,allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
   new DataView(raw.buffer,raw.byteOffset,raw.byteLength).setFloat64(0,1,true);
   if((s.field4900&65535)!==65535&&!low(allowAttached))return finish(0);
   if(low(v(a,0x47c))&&!low(allowInfant))return finish(0);
   if(low(v(a,0x480))&&!low(allowChild))return finish(0);
   if(context!==0)return finish(0);
   const shellFunction=world.getShlGlobals,shell=()=>captured(shellFunction,'getShlGlobals');
   if(!nil(shell())&&low(shell().flag2b))return finish(0);
   if(nil(shell().field30)||event!==13||!named(first.fieldc)||!nil(worn(a)))return finish(0);
   const emptyFunction=world.getEmptySprite,empty=()=>emptyFunction===undefined?world.global66acf8:captured(emptyFunction,'getEmptySprite');
   function reset(target){const e=empty(),r=views.record(8,16);r.field8=r;r.field4=r;r.fieldc=null;r.field0=nativeSnowSceneTables(module).hostLink;active=r;links.assign(r,e);links.assign(target,r.fieldc);r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(r.field4!==r)links.detach(r);active=null;}
   reset(first);reset(second);priority.field0=98;
   if(v(a,0x414,a,14)>=75)return finish(0);
   data=views.record(24,32);Object.assign(data,{field0:0x5b68a0,field4:0,field8:75,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0});
   const personality=v(a,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,data,14):call('evaluateNativeSocialGoalTrait530a80',personality,data,14);
   data.field0=0x5b6888;data=null;
   let factor=1;if(value(a,8,12)<30)factor=1.1;else if(value(a,3,12)>60)factor=1+value(a,3,12)*0.005;
   return finish(Math.trunc(score*factor)|0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(data)data.field0=0x5b6888;if(active){active.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(active.field4!==active)links.detach(active);}h.releaseStackStorage(raw);}throw e;}
 }
 function divide(n,d){n=n<<16>>16;d|=0;if(d===0||(n===-2147483648&&d===-1))throw Object.assign(Error('Native Snow ActCold IDIV fault.'),{nativeCode:0xc0000094});return Math.trunc(n/d)|0;}
 function executeGoal(descriptor,owner,token){
  check(descriptor);const module=descriptor.field0.module,a=pet(owner),status=token.field34|0;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  token.flag138=1;token.field44=53;token.field68=459;token.field6c=0;token.field70=0;
  const globals=()=>createNativeSnowSceneBehaviorRegistration(world).globals(module,nativeRuntimeMemoryFor(a));
  const first=v(a,0x410,14,1,50),energy=divide(globals().field8,first),second=v(a,0x410,14,1,50),sickness=divide(globals().fielda,second);
  value(a,0,0x18,energy);value(a,3,0x14,sickness);
 }
 return{filter,executeGoal};
}
