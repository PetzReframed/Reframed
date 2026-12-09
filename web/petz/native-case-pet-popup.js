import {createNativeCaseIconCache} from './native-case-icon-cache.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {nativeAreaIsNursery} from './native-young-pet-rooms.js';
//Case+2d8,4e3420..4e37ab. Builds the original MENUITEMINFOA records and
//queues command9. Platform menu handles are owned by Shell+75c; failure does
//not destroy the newly installed menu. Native EH owns only vector/predicate.
//getNativeCasePetPopupStackBytes(716) supplies the original automatic bytes.
// Browser menus copy the label on insertion. Extend only the trailing text
// buffer to fit two 255-byte fields, the format's literals and the terminator.
export const nativePetPopupLabelCapacity=world=>world.browserFullPetLabels===true?2*255+49+1:256;
export function createNativeCasePetPopup(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case pet popup requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Case pet popup requires synchronous ${n}.`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),shell=()=>call('getShlGlobals');
 const memory=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)throw Error('Native Case pet popup requires shared storage.');return h;};
 const data=p=>{const b=memory(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 const text=p=>p instanceof Uint8Array?p:memory(p).bytes(p),length=p=>{const b=text(p),n=b.indexOf(0);if(n<0)throw Error('Native Case pet popup requires terminated ANSI text.');return n;};
 const infoAt=i=>memory(world.global66aa10).readPointer(world.global66aa10,Math.imul(i,16)+12);
 const descriptor=i=>memory(world.global66aa00).bytes(world.global66aa00,Math.imul(i,0x430),0x430);
 const load=(id,out,n)=>call('loadStringA',shell().field518,id,out,n);
 function name(index){ //4db140, borrowed pointer; the unnamed text is a real static cache.
  const info=infoAt(index),state=memory(info).readPointer(info,0x5bbb4);
  if(memory(state).bytes(state,0x30,1)[0])return descriptor(index).subarray(0x330);
  const cache=world.global66a9a8;if(cache===undefined)throw Error('Native Case pet popup requires global66a9a8 static string storage.');
  if(text(cache)[0]===0)load(0x1c05,cache,50);return cache;
 }
 function copyText(out,source){const n=length(source)+1,from=text(source),to=text(out);if(n>to.length)throw Error('Native Case pet popup text exceeds native destination.');const s=new DataView(from.buffer,from.byteOffset,from.length),d=new DataView(to.buffer,to.byteOffset,to.length);let i=0;for(;i+4<=n;i+=4)d.setUint32(i,s.getUint32(i,true),true);for(;i<n;i++)to[i]=from[i];}
 function format(out,formatBytes,first,second){
  if(world.formatNativeCasePetPopupText!==undefined)return call('formatNativeCasePetPopupText',out,formatBytes,first,second);
  //The installed format uses only %s. Other CRT format semantics remain explicit.
  const f=text(formatBytes),inputs=[first,second];let at=0,arg=0;
  const put=b=>{if(at>=out.length)throw Error('Native Case pet popup formatted text exceeds native destination.');out[at++]=b;};
  for(let i=0;;i++){const b=f[i];if(b===undefined)throw Error('Native Case pet popup requires terminated format.');if(b===0)break;if(b!==37){put(b);continue;}const next=f[++i];if(next===37){put(37);continue;}if(next!==115||arg>=inputs.length)throw Error('Native Case pet popup requires CRT sprintf for this format.');const input=text(inputs[arg++]);for(let j=0;j<length(input);j++)put(input[j]);}put(0);
 }
 function selectIcon(owner,desc){ //4d70a0, captured default; cached icon load stays explicit.
  const row=data(desc),fallback=memory(owner).readPointer(owner,row.getInt32(0x310,true)===0?4:0),flags=row.getUint32(0x314,true);
  if((flags&8)!==0||(flags&1)===0||(flags&16)!==0){const cached=use('getNativeCasePetIconCache4d6950',(owner,row)=>createNativeCaseIconCache(world).get(owner,row),world.global66a920,desc),icon=memory(cached).readPointer(cached,4);if(!nil(icon))return icon;}
  return fallback;
 }
 function show(actor,index){
  const labelCapacity=nativePetPopupLabelCapacity(world),frameSize=0x1cc+labelCapacity;
  const heap=memory(actor),bytes=call('getNativeCasePetPopupStackBytes',frameSize);if(!(bytes instanceof Uint8Array)||bytes.length!==frameSize)throw Error(`Native Case pet popup requires ${frameSize}-byte automatic storage.`);
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),at=o=>o-16,record=(o,n)=>views.record(at(o),n),span=(o,n)=>heap.bytes(raw,at(o),n),d=data(raw);
  const label=span(0x1dc,labelCapacity);
  views.pointers.add(at(0x18));const vector=record(0x18,12);vector.field0=null;vector.field4=0;vector.field8=0;
  let owned=false,active=false;const frames=createNativeWorldFrameOutput(world),predicate=record(0x34,16);
  try{
   const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case popup allocation failed.'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;owned=true;
   const s=actor.execution;s.field3dc0=index;
   const initial=shell(),old=initial.field75c;if(!nil(old))call('destroyMenu',old);
   const menu=call('createPopupMenu');heap.writePointer(raw,at(0x2c),menu);initial.field75c=menu;
   span(0x48,44).fill(0);load(0x1b5f,span(0xa8,50),50);load(0x1b59,span(0x74,50),50);
   frames.constructPredicate(predicate,0);active=true;predicate.field0={address:0x5a76e0};predicate.fieldc=0;
   use('enumerateNativeCasePopupPets4c9720',(registry,out,filter)=>{const projected={get field110(){return registry?.field0===undefined?world.global66a85c:registry.field0;},get field114(){return registry?.field4===undefined?world.global66a860:registry.field4;},flag109:0};return createNativeSceneCandidateQuery(world).enumerate(projected,out,filter,0);},world.global66a85c,vector,predicate);
   frames.destroyPredicate(predicate);active=false;
   d.setInt32(at(0x10),0,true);d.setInt32(at(0x14),0,true);let descriptorOffset=0;
   const currentDescriptor=()=>memory(world.global66aa00).bytes(world.global66aa00,descriptorOffset,0x430);
   const infoOffset=offset=>{const backing=world.global66aa10;return memory(backing).readPointer(backing,offset+12);};
   const nursery=nativeAreaIsNursery(world.global66a820);
   if(world.global66aa04>0)do{
    const info=infoOffset(d.getInt32(at(0x14),true));
    // Port addition: in the Nursery the list holds only the pets that keep a litter (a child slot, +5bc10). Any
    // other pet goes back in the Case on the way in (10002405), so it could not stay.
    if(memory(info).bytes(info,0x5bbb2,1)[0]===0&&!(nursery&&nil(memory(info).readPointer(info,0x5bc10)))){
     let present=false;const count=vector.field4;
     if(count>0){const row=currentDescriptor(),id=new DataView(row.buffer,row.byteOffset).getUint16(0,true),backing=vector.field0;for(let j=0;j<count;j++){const pet=heap.readPointer(backing,j*4);if((pet.execution.field3694&65535)===id){present=true;break;}}}
     copyText(span(0xdc,256),use('getNativeCasePetDisplayName4db140',name,d.getInt32(at(0x10),true)));
     const translated=shell();use('translateNativeCasePetLabel47b0a0',(owner,b)=>translateNativeShellLabel(owner,b,world),translated,span(0xdc,256));
     const desc=currentDescriptor();format(label,span(0x74,50),desc.subarray(2),span(0xdc,256));
     const liveDescriptor=currentDescriptor(),retainedInfoOffset=d.getInt32(at(0x14),true);
     d.setUint32(at(0x48),44,true);d.setUint32(at(0x4c),0x3b,true);d.setUint32(at(0x50),0,true);d.setUint32(at(0x54),present?3:0,true);d.setInt32(at(0x58),new DataView(liveDescriptor.buffer,liveDescriptor.byteOffset).getInt16(0,true),true);d.setUint32(at(0x5c),0,true);
     const bitmapOwner=infoOffset(retainedInfoOffset),bitmap=memory(bitmapOwner).readPointer(bitmapOwner,0x1404);heap.writePointer(raw,at(0x60),nil(bitmap)?null:memory(bitmap).readPointer(bitmap,0));
     const icon=use('selectNativeCasePetIcon4d70a0',selectIcon,world.global66a968,currentDescriptor());heap.writePointer(raw,at(0x64),icon);
     heap.writePointer(raw,at(0x6c),label);d.setUint32(at(0x70),length(label),true);
     const retained=infoOffset(retainedInfoOffset),threshold=use('getNativeCasePetThreshold4db3b0',value=>createNativeWorldAdmission(world).threshold(value),retained);
     const sex=memory(retained).bytes(retained,0x5bbb0,1)[0];d.setUint32(at(0x68),((Number(threshold)&255)?1:0)+(sex?2:0)+4,true);
     call('insertMenuItemA',heap.readPointer(raw,at(0x2c)),d.getInt32(at(0x10),true),1,span(0x48,44));
    }
    const next=(d.getInt32(at(0x10),true)+1)|0,nextInfoOffset=(d.getInt32(at(0x14),true)+16)|0;descriptorOffset=(descriptorOffset+0x430)|0;d.setInt32(at(0x10),next,true);d.setInt32(at(0x14),nextInfoOffset,true);
   }while(d.getInt32(at(0x10),true)<world.global66aa04);
   const button=(world.nativeCaseSlots?world.nativeCaseSlots.position(s,s.field3dc0):s.field3dc0)!==0?16:0;/*port addition: the button showing logical slot +3dc0 (native-case-slots.js)*/d.setInt32(at(0x24),s['field'+(0x3c7c+button).toString(16)],true);d.setInt32(at(0x28),s['field'+(0x3c78+button).toString(16)],true);
   call('clientToScreen',shell().field540,span(0x24,8));const currentMenu=shell().field75c,x=d.getInt32(at(0x24),true),y=d.getInt32(at(0x28),true);
   d.setInt32(at(0x34),9,true);const positionOwner=shell();positionOwner.field504=x;positionOwner.field508=y;shell().flag50c=1;
   heap.writePointer(raw,at(0x38),currentMenu);use('queueNativeCaseNotice406280',(owner,row)=>createNativeApplicationNotice(world).queue(owner,row),world.global6587e0,span(0x34,20));
   const final=vector.field0;owned=false;if(!nil(final))call('freeNativePetConstruction',final);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(predicate);if(owned&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(table===NATIVE_CASE_TABLES.root&&slot===0x2d8)return show(actor,...args);return call('invokeUnknownNativeCasePetPopupVirtual',actor,table,slot,...args);}
 return{show,invoke,selectIcon,displayName:name};
}
