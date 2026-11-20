import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetTargetGate} from '../../web/petz/native-pet-target-gate.js';
import {createNativePlanPickUpSprite} from '../../web/petz/native-plan-pick-up-sprite.js';
import {createNativeSpriteHolderQuery} from '../../web/petz/native-sprite-holder-query.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';

export function inspect(R,petId){
 const {world:w,heap:h,manager:m}=R.owners,area=w.global66a820;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b).split('\0')[0];
 const info=a=>({token:h.token(a),id:a.execution.field3694&65535,module:a.execution.field0?.module?.container??'EXE',rva:a.execution.field0?.rva??null,rect:[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]});
 const pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===petId);
 const boxes=all.filter(a=>isNativeEnchantedBoxTable(a.execution.field0)&&a.execution.field3b64===area);
 const s=pet?.execution,g=s?.field3d50.field14[0];
 return {tick:w.getShlGlobals().field368,paused:R.debugOptions.status().paused,scene:text(area.field32a),boxes:boxes.map(info),pet:pet?{...info(pet),inArea:s.field3b64===area,state:s.field3d04,goal:g.field4,plan:g.field40.field4,phase:g.field40.field38,targetToken:g.field14?h.token(g.field14):0,action:s.field302c}:null};
}

export async function selectOnce(R,petId){
 const before=inspect(R,petId);if(!before.paused||before.scene!=='Nursery'||!before.pet?.inArea)throw Error('Paused Nursery with resident selected Pig required');
 if(before.boxes.length!==1)throw Error('Exactly one canonical stock Nursery Box required');
 if(before.boxes[0].module!=='Toyz/Enchanted Box.toy')throw Error('Original stock Enchanted Box required');
 const {world:w,heap:h,manager:m}=R.owners;
 if(w.__selectedBoxInstruction)throw Error('Only one selected instruction allowed');
 const all=m.actors.slice(0,m.actorCount),pet=all.find(a=>a&&h.token(a)===before.pet.token),box=all.find(a=>a&&h.token(a)===before.boxes[0].token);
 if(pet.execution.field0?.module?.container!=='Dogz/Pig.dog')throw Error('Canonical Pig breed required');
 const predicates={reject:createNativePetTargetGate(w).invoke(pet,pet.execution.field0,0x35c,box),unavailable:createNativePlanPickUpSprite(w).ownerVirtual(pet,pet.execution.field0,0x358,box),snag:createNativePlanPickUpSprite(w).ownerVirtual(pet,pet.execution.field0,0x39c)};
 const holder=createNativeSpriteHolderQuery(w).invoke(pet,pet.execution.field0,0x33c,box);
 predicates.holderToken=holder?h.token(holder):0;predicates.alreadyAttached=pet.execution.field330c===box;
 if((Number(predicates.reject)&255)||(Number(predicates.unavailable)&255)||(Number(predicates.snag)&255)||holder||predicates.alreadyAttached)throw Error('Plan64 stock Box preconditions not satisfied: '+JSON.stringify(predicates));
 const registry=getNativeGoalRegistry(w),id=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be3bc);
 if(id===undefined)throw Error('Original BringSpriteToSprite registry entry required');
 if(registry.field0[id].field20!==id)throw Error('Bring descriptor goal ID/index mismatch');
 w.__selectedBoxInstruction={goal:id,petToken:h.token(pet),boxToken:h.token(box),tick:before.tick,insertions:1};
 const links=createNativeReferenceLink(w),notifications=createNativePetGoalNotification(w);
 const args=h.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(h,args);
 for(let i=0;i<32;i+=4)av.pointers.add(i);
 let raw=null,goal=null,argsLive=true;
 try{
  const second=constructNativeSpriteReference(av.record(16,16)),first=constructNativeSpriteReference(av.record(0,16));
  links.assign(second,w.global66a338);links.assign(first,box);
  raw=h.registerStackStorage(new Uint8Array(0x190));goal=notifications.projectGoal(createNativeHeapRecordViews(h,raw),0x4c);
  createNativeGoalTokens(pet,w).constructParameterizedGoal(goal,id,100,first,second,-1,-1,-1);
  h.releaseStackStorage(args);argsLive=false;
  createNativeGoalInsertion(pet,w).addGoal(pet.execution.field3d50,goal);
 }finally{if(argsLive)h.releaseStackStorage(args);if(goal)notifications.destroyGoal(goal);if(raw)h.releaseStackStorage(raw);}
 const after=inspect(R,petId);
 if(after.pet.goal!==id||after.pet.targetToken!==before.boxes[0].token)throw Error('Selected Box goal was not retained as current goal');
 return {before,predicates,after,instruction:w.__selectedBoxInstruction};
}

export function observePickup(world,__pickupOriginal,actor,table,slot,args,branch,traceGlobal=globalThis){
  if(slot!==0x274)return __pickupOriginal(actor,table,slot,...args);
  let row=null;try{const h=nativeRuntimeMemoryFor(actor),s=actor.execution,caller=args[0],cs=caller?.execution;
   row={branch:branch,tick:world.getShlGlobals().field368,slot,module:table?.module?.container??'EXE',rva:table?.rva??null,address:table?.address??null,box:isNativeEnchantedBoxTable(table),targetId:s.field3694&65535,targetToken:h.token(actor),callerId:cs?cs.field3694&65535:null,callerToken:cs?h.token(caller):null,callerState:cs?.field3d04??null,callerAction:cs?.field302c??null,completed:false};
   const trace=traceGlobal.__pigoPickupTrace??=[];if(trace.length<256)trace.push(row);else traceGlobal.__pigoPickupOverflow=true;
  }catch(error){traceGlobal.__pigoPickupTraceError=error.stack??String(error);}
  try{const result=__pickupOriginal(actor,table,slot,...args);if(row)row.completed=true;return result;}
  catch(error){if(row)row.error={message:error.message,stack:error.stack};throw error;}
 }
 