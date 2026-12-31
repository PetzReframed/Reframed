import {dispatchNativeMusicBoxTrackMessage} from './native-music-box.js';
import {adoptionVariants} from './native-adoption-variants.js';
import {NATIVE_ADOPTION_RANDOM_COMMAND,nativeAdoptionEligibleBreedCount,adoptionRandomSpecies,adoptionSpeciesRows,adoptionVariantRow} from './native-adoption-pet-menu.js';
import {createNativeAreaInitialization} from './native-area-initialization.js';
import {createNativeApplicationAreaMessages} from './native-application-area-messages.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeCasePetAdmission} from './native-case-pet-admission.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeRunawayPetCommand} from './native-runaway-pet-command.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
//4ce4b0..4ce6bf: full Oberon message prefilter, using the manager's original
// embedded active reference and live scene-reference count/backing.
// A Case row's LoadPetz (+2dc) runs as a task: its Petz II sex prompt (dialog
// 167) suspends this message, as the runaway check (415900) does.
export function createNativeApplicationCaseMessages(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application case messages require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application case messages require synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const allowCommandTask=command=>createNativeRunawayPetCommand(world).checkTask(command);
 const allowCommand=command=>runNativeSynchronousTask(allowCommandTask(command));
 function* dispatchTask(manager,hwnd,message,wParam,lParam,output){
  const heap=nativeRuntimeMemoryFor(output);if(!heap)throw Error('Native application case messages require shared LRESULT storage.');
  const bytes=call('getNativeApplicationCaseMessageStackBytes',48);if(!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native application case messages require actual48-byte stack storage.');
  const stack=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,stack);for(const at of[0,4,8,12])v.pointers.add(at);const reference=v.record(0,16),links=createNativeReferenceLink(world);let held=false;
  const virtual=(receiver,slot,...args)=>{if(world.dispatchNativeApplicationMessageVirtual===undefined){if([0x48,0x4c,0x60].includes(slot)){const converted=args.map(a=>a instanceof Uint8Array?createNativeHeapRecordViews(heap,heap.owner(a)).record(heap.bytes(a).byteOffset-heap.bytes(heap.owner(a)).byteOffset,4):a);return createNativeAreaInitialization(world).invoke(receiver,receiver.field0,slot,...converted);}if(slot===0x88)return createNativeApplicationAreaMessages(world).invoke(receiver,slot,...args);if(slot===0x2dc&&isNativeCaseTable(receiver.execution?.field0))return createNativeCasePetAdmission(world).admitTask(receiver,...args);}return call('dispatchNativeApplicationMessageVirtual',receiver,slot,...args);},shell=()=>call('getShlGlobals');
  function* body(){
   if(dispatchNativeMusicBoxTrackMessage(world,message,wParam))return 1;
   if(message===36){
    call('nativeApplicationDiagnostic',4,0x649938);const s=shell(),rect=heap.bytes(stack,16,16);call('systemParametersInfoA',48,0,rect,0);const d=new DataView(rect.buffer,rect.byteOffset,16),sv=createNativeHeapRecordViews(heap,s),target=sv.record(0x29c,16);for(const at of[0,8,4,12])target[`field${at.toString(16)}`]=d.getInt32(at,true);
    const bytes=heap.bytes(lParam,0,40),m=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(m.getInt32(16,true)<0)m.setInt32(16,0,true);if(m.getInt32(20,true)<0)m.setInt32(20,0,true);
    if(!nil(manager.field4.fieldc)){virtual(manager.field4.fieldc,0x48,heap.bytes(lParam,24,4),heap.bytes(lParam,28,4));virtual(manager.field4.fieldc,0x4c,heap.bytes(lParam,32,4),heap.bytes(lParam,36,4));virtual(manager.field4.fieldc,0x4c,heap.bytes(lParam,8,4),heap.bytes(lParam,12,4));virtual(manager.field4.fieldc,0x60,heap.bytes(lParam,16,4),heap.bytes(lParam,20,4),m.getInt32(8,true),m.getInt32(12,true));}return 1;
   }
   const command=wParam&65535;
   const variant=message===273&&adoptionVariants.find(v=>v.command===command);
   if(variant){
    const adoption=createNativeAreaLookup(world).find(manager,'Adoption Center');
    if(!nil(adoption)&&manager.field4.fieldc===adoption){
     const row=adoptionVariantRow(world,variant);
     if(row>=0)call('insertNativeAdoptionPet4ddfe0',world.global66aacc,3000+row,1,1,variant);
    }
    return 1;
   }
   const species=message===273&&adoptionRandomSpecies(command);
   if(message===273&&(command===NATIVE_ADOPTION_RANDOM_COMMAND||species)){
    const adoption=createNativeAreaLookup(world).find(manager,'Adoption Center');
    if(!nil(adoption)&&manager.field4.fieldc===adoption){
     const indices=species?adoptionSpeciesRows(world,species):null,count=indices?.length??nativeAdoptionEligibleBreedCount(world);
     if(count>0){
      const random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)throw Error('Native random adoption requires a CRT random value.');
      const pick=Math.floor(random*count/32768),row=indices?indices[pick]:world.nativeContentSwitch?world.nativeContentSwitch.breedOffered(pick,count):pick;
      if(row>=0)call('insertNativeAdoptionPet4ddfe0',world.global66aacc,3000+row,1,1);
     }
    }
    return 1;
   }
   if(message===273&&command>=3000&&command<=3999){
    const adoption=createNativeAreaLookup(world).find(manager,'Adoption Center');
    if(manager.field4.fieldc===adoption){if((world.global66aacc?.execution?.field3d04??0)>=0)call('insertNativeAdoptionPet4ddfe0',world.global66aacc,command,1,1);}
    else{const allowed=yield* resolveNativeTaskResultTask(world.nativeApplicationCaseCommand415900Task!==undefined?call('nativeApplicationCaseCommand415900Task',command):world.nativeApplicationCaseCommand415900===undefined?allowCommandTask(command):call('nativeApplicationCaseCommand415900',command));if(allowed){const ref=createNativePetStartupWorldReferences(world).caseReference(reference);held=true;yield* resolveNativeTaskResultTask(virtual(ref.fieldc,0x2dc,command,1,1,1));reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(reference.field4!==reference)links.detach(reference);held=false;}}return 1;
   }
   for(let i=0;i<manager.field38;i++){const row=nativeOberonSceneReferences(manager.field34)[i],scene=row.fieldc;if(!nil(scene)&&virtual(scene,0x88,hwnd,message,wParam,lParam,output))return 1;}return 0;
  }
  try{const r=yield* body();heap.releaseStackStorage(stack);return r;}catch(error){if(Number.isInteger(error?.nativeCode)){if(held)links.destroy(reference,0);heap.releaseStackStorage(stack);}throw error;}
 }
 const dispatch=(...args)=>runNativeSynchronousTask(dispatchTask(...args));
 return{dispatch,dispatchTask,allowCommand,allowCommandTask,hostServices:{nativeApplicationMessage4ce4b0:dispatch,nativeApplicationMessage4ce4b0Task:dispatchTask}};
}
