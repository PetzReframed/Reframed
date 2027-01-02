import {nativePigBunnyBreed} from './native-pigs-bunnies.js';
import {nativeBehaviorSpecies} from './native-behavior-options.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeHartMating} from './native-hart-mating.js';
import {randomSample} from './goal-selection.js';
// StateMate529c90..52a000. No synchronous executor: Mate57f1b0 may suspend.
export function createNativePetStateMate(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native mate state requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native mate state requires synchronous ${name}.`);return value;},low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),half=n=>((n-(n>>31))|0)>>1;
 const mating=createNativePetMating(world),hart=createNativeHartMating(world);
 function invoke(a,t,slot,...args){if(world.invokeNativeMateStateVirtual!==undefined)return call('invokeNativeMateStateVirtual',a,t,slot,...args);if(slot===0x18)return mating.child(a,t,slot,...args);if(slot===0x38)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(a,...args);return createNativePetStateBounceDock(world).invoke(a,t,slot,...args);}
 function samePointer(a,b){if(a===b)return true;const h=nativeRuntimeMemoryFor(a);if(!h||h!==nativeRuntimeMemoryFor(b))return false;const x=h.bytes(a),y=h.bytes(b);return x.buffer===y.buffer&&x.byteOffset===y.byteOffset;}
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMateStateStackBytes',actor,812);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==812)throw Error('Native mate state requires812 automatic/argument bytes.');
  const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),d=new DataView(raw.buffer,raw.byteOffset,raw.length),s=actor.execution,p0=v.record(0,8),sound=v.record(8,20),p8=v.record(8,8);h.writePointer(raw,800,input);d.setInt32(804,Number(enter)|0,true);d.setInt32(808,Number(exit)|0,true);
  const child=(slot,...a)=>invoke(actor,s.field0,slot,...a),getHart=()=>hart.get(),random=()=>-10+(randomSample(()=>call('nextRandom'))>>2)%21;
  function text(value){if(typeof value==='string')return Uint8Array.from([...value.split('\0')[0]].map(c=>c.charCodeAt(0)).concat(0));return nativeRuntimeMemoryFor(value)?.bytes(value)??value;}
  function copy(offset,value,beforeCopy){const source=text(value),count=source.indexOf(0)+1;if(count===0)throw Error('Native mate state requires terminated ANSI name.');const captured=beforeCopy?.(),target=h.bytes(raw,offset,count),words=count>>>2;for(let i=0;i<words;i++){const n=i*4;new DataView(target.buffer,target.byteOffset+n,4).setUint32(0,new DataView(source.buffer,source.byteOffset+n,4).getUint32(0,true),true);}for(let n=words*4;n<count;n++)target[n]=source[n];return captured;}
  function subtract(info){const trait=nativePetzInfoTraits(info.field9b0.field0)[0],table=trait.field0;if(world.invokeNativeMateStateTraitVirtual!==undefined)return call('invokeNativeMateStateTraitVirtual',trait,table,0x18,20);return createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0x18,20);}
  const pointScalar=(object,offset)=>object instanceof Uint8Array?scalar(object,offset):object['field'+offset.toString(16)];
  function scalar(object,offset){const heap=nativeRuntimeMemoryFor(object);if(heap){const b=heap.bytes(object,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return object['field'+offset.toString(16)];}
  try{
   if(raw[804]){const action=s.field4b30;s.field3e20=0;s.flag4b6c=0;s.field4b68=0;if(action!==0)child(0x8b8,action);
    if(s.field4b90!==0){const target=s.field4b2c;if(low(yield* mating.mate(actor,target))){
     const info=s.field4b64,peer=s.field4b2c;subtract(info);subtract(peer.execution.field4b64);
     const cursor=world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');invoke(cursor,cursor.execution.field0,0x2a4,sound,3,0,100,0,0);
     copy(284,s.field4b64.field5bbb4.field8);const speciesTable=copy(540,s.field4b2c.execution.field4b64.field5bbb4.field8,()=>s.field0);
     // Port addition (Affinity Goals' litters of two kinds, native-affinity-rules.js): the label names the young of the
     // pet that carries them, which is the partner when the partner is the pregnant one. Pets of one kind keep the
     // original's call on this pet.
     const carrier=!nil(peer.execution.field4b64.field5bb90)&&nativeBehaviorSpecies(actor)!==nativeBehaviorSpecies(peer)?peer:actor; //the pregnancy is asked first, so a pair whose partner does not carry reads nothing more than the original
     const species=carrier===actor?invoke(actor,speciesTable,0x18):invoke(carrier,carrier.execution.field0,0x18),special=nativePigBunnyBreed(world,carrier),carrierSpecies=nativeBehaviorSpecies(carrier),table=copy(28,carrierSpecies==='horsez'?'foal':special==='Pig.dog'?'piglet':special==='Bunny.cat'?'baby bunny':low(species)?'puppy':'kitten',()=>s.field0) /*port switch: the port's own words (native-pigs-bunnies.js)*/,first=invoke(actor,table,0x318,p0,actor),x=pointScalar(first,0),peerTable=peer.execution.field0,y=pointScalar(first,4);p0.field4=y;
     const second=invoke(peer,peerTable,0x318,p8,peer),sumX=(pointScalar(second,0)+x)|0,secondY=pointScalar(second,4),firstY=p0.field4;s.field4b70=half(sumX);s.field4b74=half((secondY+firstY)|0);
     const dx=random(),ownX=s.field4b70;peer.execution.field4b70=(dx+ownX)|0;const dy=random(),ownY=s.field4b74;peer.execution.field4b74=(dy+ownY)|0;
     const shell=call(world.getShlGlobals===undefined?'getShell':'getShlGlobals'),left=scalar(shell,0x2ac);p8.field0=left;const top=scalar(shell,0x2b0),right=scalar(shell,0x2b4);v.record(16,4).field0=right;const currentY=s.field4b74,bottom=scalar(shell,0x2b8);if(((currentY+150)|0)>bottom)s.field4b74=half((bottom+top)|0);
     const sex=s.field4b64.flag5bbb0,carrierFirst=sex||low(peer.execution.field4b64.flag5bbb0)===low(sex) /*Port addition (Affinity Goals): for a pair of one sex the pet that carries the litter, the caller, is named first*/,a=h.bytes(raw,carrierFirst?284:540,256),b=h.bytes(raw,carrierFirst?540:284,256),label=h.bytes(raw,28,256),point=createNativeHeapRecordViews(h,h.owner(actor)).record(h.bytes(actor).byteOffset-h.bytes(h.owner(actor)).byteOffset+0x4b70,8),targetHart=getHart();
     if(world.showNativeMateStateHart===undefined)hart.show(targetHart,point,a,b,label);else call('showNativeMateStateHart',targetHart,point,a,b,label);
    }}
   }
   if(raw[808]){const table=s.field0;s.flag4918=1;invoke(actor,table,0x84,2,5);child(0x8b8,4);h.releaseStackStorage(raw);return;}
   if(s.field3e20===10){s.flag4918=0;s.field4b2c.execution.flag4918=0;const y=s.field4b74,x=s.field4b70,table=s.field0;invoke(actor,table,0x38,p8,x,y);}
   if(s.field4b90!==0&&!nil(getHart())){const area=world.global66a820,host=getHart().execution.field3b64,mapped=nil(host)?null:castNativeStartupArea(host,world);if(!samePointer(area,mapped)){const manager=s.field3d50,table=manager.field0;if(world.invokeNativeMateStateManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeMateStateManagerVirtual',actor,manager,table,0x5c,3));else yield* createNativePlanPickUpSprite(world).managerVirtualTask(actor,manager,table,0x5c,3);}}
   s.field3e20=(s.field3e20+1)|0;h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{executeTask,invoke};
}
