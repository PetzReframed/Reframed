import {createNativeAreaInitialization} from './native-area-initialization.js';
import {createNativeApplicationAreaMessages} from './native-application-area-messages.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeCasePetAdmission} from './native-case-pet-admission.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
//4ce4b0..4ce6bf: full Oberon message prefilter, using the manager's original
// embedded active reference and live scene-reference count/backing.
export function createNativeApplicationCaseMessages(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application case messages require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application case messages require synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 //415900..415975: non-runaway commands need no dialog or file move.
 function allowCommand(command){
  const count=world.global66aa04,rows=count?nativeLoadInfoRows(world.global66aa00):[];let index=0;
  for(;index<count;index++)if((rows[index].field0&65535)===(command&65535))break;
  if(index>=count)return true;
  const heap=nativeRuntimeMemoryFor(world.global66aa10),info=heap.readPointer(world.global66aa10,index*16+12);
  if(!createNativeWorldAdmission(world).threshold(info))return true;
  return call('continueNativeRunawayPetCommand415975',command,index);
 }
 function dispatch(manager,hwnd,message,wParam,lParam,output){
  const heap=nativeRuntimeMemoryFor(output);if(!heap)throw Error('Native application case messages require shared LRESULT storage.');
  const bytes=call('getNativeApplicationCaseMessageStackBytes',48);if(!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native application case messages require actual48-byte stack storage.');
  const stack=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,stack);for(const at of[0,4,8,12])v.pointers.add(at);const reference=v.record(0,16),links=createNativeReferenceLink(world);let held=false;
  const virtual=(receiver,slot,...args)=>{if(world.dispatchNativeApplicationMessageVirtual===undefined){if([0x48,0x4c,0x60].includes(slot)){const converted=args.map(a=>a instanceof Uint8Array?createNativeHeapRecordViews(heap,heap.owner(a)).record(heap.bytes(a).byteOffset-heap.bytes(heap.owner(a)).byteOffset,4):a);return createNativeAreaInitialization(world).invoke(receiver,receiver.field0,slot,...converted);}if(slot===0x88)return createNativeApplicationAreaMessages(world).invoke(receiver,slot,...args);if(slot===0x2dc&&isNativeCaseTable(receiver.execution?.field0))return createNativeCasePetAdmission(world).admit(receiver,...args);}return call('dispatchNativeApplicationMessageVirtual',receiver,slot,...args);},shell=()=>call('getShlGlobals');
  function body(){
   if(message===36){
    call('nativeApplicationDiagnostic',4,0x649938);const s=shell(),rect=heap.bytes(stack,16,16);call('systemParametersInfoA',48,0,rect,0);const d=new DataView(rect.buffer,rect.byteOffset,16),sv=createNativeHeapRecordViews(heap,s),target=sv.record(0x29c,16);for(const at of[0,8,4,12])target[`field${at.toString(16)}`]=d.getInt32(at,true);
    const bytes=heap.bytes(lParam,0,40),m=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(m.getInt32(16,true)<0)m.setInt32(16,0,true);if(m.getInt32(20,true)<0)m.setInt32(20,0,true);
    if(!nil(manager.field4.fieldc)){virtual(manager.field4.fieldc,0x48,heap.bytes(lParam,24,4),heap.bytes(lParam,28,4));virtual(manager.field4.fieldc,0x4c,heap.bytes(lParam,32,4),heap.bytes(lParam,36,4));virtual(manager.field4.fieldc,0x4c,heap.bytes(lParam,8,4),heap.bytes(lParam,12,4));virtual(manager.field4.fieldc,0x60,heap.bytes(lParam,16,4),heap.bytes(lParam,20,4),m.getInt32(8,true),m.getInt32(12,true));}return 1;
   }
   const command=wParam&65535;
   if(message===273&&command>=3000&&command<=3999){
    const adoption=createNativeAreaLookup(world).find(manager,'Adoption Center');
    if(manager.field4.fieldc===adoption)call('insertNativeAdoptionPet4ddfe0',world.global66aacc,command,1,1);
    else if(world.nativeApplicationCaseCommand415900===undefined?allowCommand(command):call('nativeApplicationCaseCommand415900',command)){const ref=createNativePetStartupWorldReferences(world).caseReference(reference);held=true;virtual(ref.fieldc,0x2dc,command,1,1,1);reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(reference.field4!==reference)links.detach(reference);held=false;}return 1;
   }
   for(let i=0;i<manager.field38;i++){const row=nativeOberonSceneReferences(manager.field34)[i],scene=row.fieldc;if(!nil(scene)&&virtual(scene,0x88,hwnd,message,wParam,lParam,output))return 1;}return 0;
  }
  try{const r=body();heap.releaseStackStorage(stack);return r;}catch(error){if(Number.isInteger(error?.nativeCode)){if(held)links.destroy(reference,0);heap.releaseStackStorage(stack);}throw error;}
 }
 return{dispatch,allowCommand,hostServices:{nativeApplicationMessage4ce4b0:dispatch}};
}
