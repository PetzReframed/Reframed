import {createNativePictureSelectionCommand} from './native-picture-selection-command.js';
import {createNativeIndependenceCommand} from './native-independence-command.js';
import {createNativeBirthCommand} from './native-birth-command.js';
import {createNativeHappyPetCertificateCommand} from './native-happy-pet-certificate.js';
import {createNativeApplicationPopup} from './native-application-popup.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeAdoptionAdoptNow} from './native-adoption-adopt-now.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {runNativeTask} from './native-runtime-continuation.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativePetzProfile} from './native-petz-profile.js';
import {createNativeLostPetReadoption} from './native-lost-pet-readoption.js';
//402fb0..40328d,733bytes; c227d9076459e0720cc1e509c6cad44b3b130078918ff43c15c985a7d81edc05.
// Copy20-byte commands via4063f0/4064c0, clear ONLY live source count, execute
// snapshot in order, then free snapshot. Reentrant enqueues survive this pass.
// Native ErrorType unwinds active local references and snapshot; host failures
// retain the reached prefix. Never clears newly queued commands on failure.
// invokeNativeApplicationCommand(address,...args) is an explicit boundary for
// unrecovered action bodies, not a successful placeholder. Case13 transfers a
// by-value sprite reference to415da0, which owns its destruction after the call
// begins. The record passed to405b70 is a live20-byte pointer into the snapshot.
const pendingCloseBatches=new WeakMap(),closeContinuations=new WeakSet();
export const isNativeApplicationCloseContinuation=value=>closeContinuations.has(value);
const commandReferenceTable=Object.freeze({address:0x5a76bc});
export function createNativeApplicationCommands(world){
 const fail=n=>{throw new Error(`Native application commands require ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const invoke=(address,...args)=>address===0x405b70&&world.invokeNativeApplicationCommand===undefined?createNativeApplicationPopup(world).show(...args):call('invokeNativeApplicationCommand',address,...args);
 const options=()=>call('getPetLifecycleGlobals'),shell=()=>call('getShlGlobals');
 const nil=v=>v===null||v===0;
 const scalar=(v,key)=>{const n=v?.[key];if(!Number.isInteger(n))fail(key);return n|0;};
 const global=name=>{if(!(name in world))fail(name);return world[name];};
 const links=createNativeReferenceLink(world);
 function optionCommand(){
  if(nil(options()))return;
  if(scalar(options(),'flag30'))return;
  if(!nil(options().field24)&&scalar(options(),'flag28')){
   const current=shell(),foreground=call('getForegroundWindow');
   if(current.field540===foreground){
    call('setForegroundWindow',options().field24);
    const answer=call('sendMessageA',options().field24,0x400,0,0)>>>0;
    if((answer>>>16)===0x534b)call('postMessageA',options().field24,0x111,answer&65535,0);
    return;
   }
  }
  options().flag29=1;
 }
 // 41b170 (request 15) and 41b1d0 (request 16): Shell +550 held around DoMessageBox2
 // 4791e0 -> 40a430: GetPetzString(Shell +758) into 512 bytes, then MessageBoxA on
 // Shell +544 with no caption (Windows shows "Error") and MB_ICONEXCLAMATION, or the
 // " " caption (63b064) and MB_OK. Application +2c/+2d are cleared first.
 function* areaNotice(app,blank,flags){
  const heap=nativeRuntimeMemoryFor(app),raw=heap.registerStackStorage(new Uint8Array(512));
  try{{const s=shell();s.field550=(s.field550+1)|0;}app.flag2c=0;app.flag2d=0;
   createNativeLoadStringA(world).loadStringA(shell().field518,shell().field758,raw,512);
   const title=Uint8Array.from([...(blank?' ':'Error'),'\0'].map(c=>c.charCodeAt(0)));
   yield Object.freeze({kind:'message-box',parent:shell().field544,message:raw.slice(0,raw.indexOf(0)+1),title,flags});
   {const s=shell();s.field550=(s.field550-1)|0;}
  }finally{heap.releaseStackStorage(raw);}
 }
 function* execute(app){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)fail('shared heap application receiver');
  const count=scalar(app,'field24'),capacity=scalar(app,'field24');
  const snapshot=call('allocateNativePetConstruction',Math.imul(capacity,20));
  // Constructor initialization is outside the caller's EH-owned lifetime.
  if(count!==0){const bytes=heap.bytes(snapshot),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);for(let i=0;i<Math.imul(count,20);i+=4)d.setInt32(i,0,true);for(let i=0;i<count;i++)d.setInt32(i*20,-1,true);}
  if(count>0){const source=heap.bytes(app.field20),dest=heap.bytes(snapshot),s=new DataView(source.buffer,source.byteOffset,source.length),d=new DataView(dest.buffer,dest.byteOffset,dest.length);for(let i=0;i<count*20;i+=4)d.setUint32(i,s.getUint32(i,true),true);}
  let stage=0,local=null;
  try{
   app.field24=0;
   for(let index=0;index<count;index++){
    const offset=index*20,bytes=heap.bytes(snapshot),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),kind=data.getUint32(offset,true);
    const argument=at=>heap.readPointer(snapshot,offset+at)??0;
    if(kind>18)continue;
    switch(kind){
     case 0:invoke(0x40a080,0);break;
     case 1:case 2:case 3:invoke(0x405950,app,0x1eab+kind);break;
     case 4:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeAdoptionAdoptNow(world).adopt(global('global66aacc'));else invoke(0x4de7a0,global('global66aacc'));break;
     case 5:optionCommand();break;
     case 6:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeWarningMessage(world).engineError();else invoke(0x4011e0);break;
     case 7:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeWarningMessage(world).engineWarning(0);else invoke(0x401a80,0);break;
     case 8:case 9:invoke(0x405b70,app,bytes.subarray(offset,offset+20));break;
     case 10:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeBirthCommand(world).runTask(argument(8));else invoke(0x4129f0,argument(8));break;
     case 11:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeIndependenceCommand(world).runTask(argument(8));else invoke(0x411770,argument(8));break;
     case 12:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeHappyPetCertificateCommand(world).runTask(argument(8));else invoke(0x40a750,argument(8));break;
     case 13:{
      const resource=argument(12);local={field0:commandReferenceTable,fieldc:null};local.field4=local;local.field8=local;stage=1;
      if(!nil(resource)){local.fieldc=resource;const offset=(scalar(resource.field130,'field4')+0x130)|0;const head=call('resolveReferenceLinkHead',resource,offset);links.link(local,head);}
      stage=0;if(world.invokeNativeApplicationCommand===undefined)yield* createNativePictureSelectionCommand(world).runTask(local);else invoke(0x415da0,local);local=null;break;
     }
     case 14:
      if(world.invokeNativeApplicationCommand===undefined)yield* createNativePetzProfile(world).runTask(argument(8));else invoke(0x415650,argument(8));local=createNativePetStartupWorldReferences(world).caseReference();stage=2;
      if(world.invokeNativeApplicationCommand===undefined)createNativePetzProfile(world).refreshCaseNames(local.fieldc);else invoke(0x4e5050,local.fieldc);stage=0;links.destroy(local,0);local=null;break;
     case 15:if(world.invokeNativeApplicationCommand===undefined)yield* areaNotice(app,0,0x30);else invoke(0x41b170);break;
     case 16:if(world.invokeNativeApplicationCommand===undefined)yield* areaNotice(app,1,0);else invoke(0x41b1d0);break;
     case 17:if(world.invokeNativeApplicationCommand===undefined)yield* createNativeLostPetReadoption(world).reAdopt(argument(16));else invoke(0x40a220,argument(16));break;
     case 18:{const window=argument(8),application=global('global6587c0');if(world.invokeNativeApplicationCommand===undefined&&typeof world.queueNativeApplicationClose==='function')yield {application,window};else invoke(0x405240,application,window);break;}
    }
   }
   stage=-1;if(!nil(snapshot))call('freeNativePetConstruction',snapshot);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1||stage===2)links.destroy(local,0);if(stage>=0&&!nil(snapshot))call('freeNativePetConstruction',snapshot);}throw error;}
 }
 // Modal commands, durable saves and Exit retain the native heap snapshot until the
 // remaining command iteration finishes or receives the original failure.
 function processNativeApplicationCommands402fb0(app){
  if(pendingCloseBatches.has(app))fail('completed pending Exit command continuation');
  const execution=execute(app);let complete=false;
  function* continueTask(first){let step=first;while(!step.done){if(typeof step.value?.kind!=='string')fail('no Exit request after a suspended native task command');let input,failed=false;try{input=yield step.value;}catch(error){failed=true;input=error;}step=failed?execution.throw(input):execution.next(input);}complete=true;}
  function advance(method='next',error){
   let step;try{step=execution[method](error);}catch(failure){pendingCloseBatches.delete(app);throw failure;}
   if(step.done){complete=true;pendingCloseBatches.delete(app);return;}
   // Adopt Now's dialogs and durable writes suspend this batch as a native task.
   if(typeof step.value?.kind==='string'){pendingCloseBatches.delete(app);return runNativeTask(continueTask(step));}
   let pending=true;
   const continuation=Object.freeze({...step.value,get pending(){return pending;},get batchComplete(){return complete;},resume(){if(!pending)fail('one continuation resume');pending=false;return advance();},fail(error){if(!pending)fail('one continuation failure');pending=false;return advance('throw',error);}});
   closeContinuations.add(continuation);pendingCloseBatches.set(app,continuation);return continuation;
  }
  return advance();
 }
 return {processNativeApplicationCommands402fb0,hostServices:{processNativeApplicationCommands402fb0}};
}
