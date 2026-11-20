import {readFileSync,existsSync} from 'node:fs';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativeCasePetAdmission} from '../../web/petz/native-case-pet-admission.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],shell={flag2c:0,flag2d:1,field2c8:null,field278:0,field368:123};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,
  global66a860:0,global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},
  resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeCasePetAdmissionStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n);world.global66a85c=alloc(4);
 const actor=createNativeCaseConstruction(world).construct(alloc(0x43bc));actor.execution.field3dc0=1;
 const pet=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(pet,world).construct(1);
 const old=pet.execution.field4b64,info=constructNativePetzInfo(alloc(0x5bc88),world);
 world.global66aa00=alloc(0x430);world.global66aa10=alloc(16);world.global66aa04=1;heap.writePointer(world.global66aa10,12,info);
 const row=nativeLoadInfoRows(world.global66aa00)[0];row.field0=3000;row.field310=0;row.field308=7;
 world.loadNativeCasePetDownload=(path,selector)=>{events.push(['load',path,selector]);return pet;};
 world.invokeNativeCasePetAdmissionVirtual=(receiver,table,slot,...args)=>{
  events.push([slot,receiver,...args]);
  if(slot===0x4c)assert.equal(receiver.execution.field3dc0,-1);
  else if(slot===0){createNativePetDestruction(world).deletePet(receiver,args[0]);}
  else if(slot!==0x468&&slot!==0x8c8)throw Error('unexpected virtual');
 };
 const api=createNativeCasePetAdmission(world),admit=(startup=0,errors=0)=>api.admit(actor,3000,startup,errors,0);
 return{heap,world,events,shell,alloc,actor,pet,old,info,row,api,admit};
}

test('writable admission retains chosen suitcase slot and binds the actual roster info without preview flag',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations;
 assert.equal(f.admit(),true);assert.equal(f.actor.execution.field3dc0,-1);
 assert.equal(f.actor.execution.field3da8.fieldc,f.pet);assert.equal(f.actor.execution.field3d98.fieldc,null);assert.equal(f.actor.execution.field3dbc,0);
 assert.equal(f.pet.execution.field4b64,f.info);assert.equal(f.info.field1408.field4,f.pet.execution.field4b58);assert.equal(f.info.field1408.field8,f.pet.execution.field4b58);
 assert.equal(f.pet.execution.field39a8&0x200,0);assert.throws(()=>f.heap.bytes(f.old),/freed/);
 assert.deepEqual(f.events.map(x=>x[0]),[0x4c,'load',0x468]);assert.deepEqual(f.events[2].slice(2),[f.row,1]);
 assert.equal(f.shell.field370,400);assert.equal(f.shell.field36c,123);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(f.heap.diagnostics().heapAllocations<before);
});

test('startup uses low byte and performs the original action only after initialization',()=>{
 for(const startup of[1,256]){const f=fixture();assert.equal(f.admit(startup),true);assert.equal(f.events[2][3],startup===1?0:1);assert.deepEqual(f.events.slice(3).map(x=>x.slice(2)),startup===1?[[613,1,2]]:[]);}
});

test('duplicate live WORD id resets selection before random draw or any child work',()=>{
 const f=fixture();f.world.global66a860=1;f.heap.writePointer(f.world.global66a85c,0,f.pet);f.pet.execution.field3694=3000;f.world.nextRandom=()=>{throw Error('unexpected RNG');};
 assert.equal(f.api.admit(f.actor,3000+65536,0,0,0),false);assert.equal(f.actor.execution.field3dc0,-1);assert.equal(f.events.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('species mismatch and signed descriptor ids reject before loading',()=>{
 const f=fixture();f.row.field310=1;const notices=[];f.world.showNativeCasePetAdmissionSpeciesNotice401430=x=>notices.push(x);
 assert.equal(f.admit(0,1),false);assert.deepEqual(notices,[1]);assert.deepEqual(f.events.map(x=>x[0]),[0x4c]);
 f.row.field310=0;f.row.field0=-1;f.actor.execution.field3dc0=1;assert.equal(f.api.admit(f.actor,65535,0,0,0),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('null download still publishes the selected roster index and reports missing data',()=>{
 const f=fixture();f.world.loadNativeCasePetDownload=()=>null;let seen;f.world.reportNativeCasePetAdmissionMissing4e3c94=(...args)=>{seen=args;};
 assert.equal(f.admit(0,1),false);assert.equal(f.actor.execution.field3dbc,0);assert.equal(f.actor.execution.field3da8.fieldc,null);assert.equal(seen[1],0);assert.equal(seen[2].length,0x504);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native initialization errors delete the admitted actor, handle only 6/70, and release automatic storage',()=>{
 for(const code of[6,70,9]){const f=fixture(),dispatch=f.world.invokeNativeCasePetAdmissionVirtual,error=Object.assign(Error('initialization'),{nativeCode:code});
  f.world.invokeNativeCasePetAdmissionVirtual=(a,t,s,...args)=>{if(s===0x468)throw error;return dispatch(a,t,s,...args);};
  let reported;f.world.reportNativeCasePetAdmissionFailure4e3bd5=(...args)=>{reported=args;};
  if(code===9)assert.throws(()=>f.admit(0,1),e=>e===error);else{assert.equal(f.admit(0,1),false);assert.equal(reported[1],code);assert.equal(reported[2],0);}
  assert.equal(f.actor.execution.field3da8.fieldc,null);assert.throws(()=>f.heap.bytes(f.pet),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('action failure is outside initialization cleanup while host failure preserves reached owner state',()=>{
 for(const action of[true,false]){const f=fixture(),dispatch=f.world.invokeNativeCasePetAdmissionVirtual,error=Object.assign(Error('failure'),action?{nativeCode:6}:{});
  f.world.invokeNativeCasePetAdmissionVirtual=(a,t,s,...args)=>{if(s===(action?0x8c8:0x468))throw error;return dispatch(a,t,s,...args);};
  assert.throws(()=>f.admit(1),e=>e===error);assert.equal(f.actor.execution.field3da8.fieldc,f.pet);assert.equal(f.pet.execution.field4b64,f.info);assert.equal(f.heap.stackDiagnostics().frames,action?0:1);
 }
});

// LoadPetz 4e397d: DialogBoxParamA(Shell +518, 167, Shell +540, ImportConfirmDlgProc 4c5980, &record) is a
// modal step: the admission suspends at its dialog intent, with its automatic frame, and resumes with the result.
test('sex prompt suspends at dialog 167 with actual automatic bytes and publishes the retained info before loading',()=>{
 for(const answer of[7,6]){const f=fixture(),app={field34:4};f.row.field314=0x1c01;const name=f.alloc(0x34);name.fill(0xa5);f.info.field5bbb4=name;
  f.world.getNativeShellGlobalStorage=()=>({global668a88:app});f.shell.field540={window:1};f.shell.field518={module:1};
  const load=f.world.loadNativeCasePetDownload;f.world.loadNativeCasePetDownload=(...args)=>{assert.equal(f.row.field314,0x1001);assert.equal(f.info.flag5bbb0,Number(answer===7));assert.equal(name[0x31],Number(answer===7));assert.equal(name[0x30],0xa5);return load(...args);};
  const sex=f.info.flag5bbb0,task=f.api.admitTask(f.actor,3000,0,0,0),step=task.next(),intent=step.value;
  assert.equal(step.done,false);assert.deepEqual([intent.kind,intent.module,intent.id,intent.parent,intent.procedure],['dialog',f.shell.field518,0xa7,f.shell.field540,NATIVE_IMPORT_CONFIRM_DIALOG]);
  assert.equal(app.field34,5);assert.equal(f.heap.readPointer(intent.param,0),f.row.field2);assert.deepEqual([...f.heap.bytes(intent.param,4,4)],[0,0xa5,0xa5,0xa5]);
  // Nothing after DialogBoxParamA has run while the dialog is open.
  assert.deepEqual(f.events.map(x=>x[0]),[0x4c]);assert.equal(f.row.field314,0x1c01);assert.equal(f.info.flag5bbb0,sex);assert.equal(name[0x31],0xa5);assert.equal(f.heap.stackDiagnostics().frames,1);
  const done=task.next(answer);assert.deepEqual([done.done,done.value],[true,true]);assert.deepEqual(f.events.map(x=>x[0]),[0x4c,'load',0x468]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('the synchronous admission fails explicitly at the sex prompt and a native failure in the dialog releases the frame',()=>{
 const setup=()=>{const f=fixture();f.row.field314=0x401;f.world.getNativeShellGlobalStorage=()=>({global668a88:{field34:0}});return f;};
 {const f=setup();assert.throws(()=>f.admit(),/asynchronous platform intent/);}
 {const f=setup(),task=f.api.admitTask(f.actor,3000,0,0,0),error=Object.assign(Error('dialog'),{nativeCode:1});task.next();assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.row.field314,0x401);assert.deepEqual(f.events.map(x=>x[0]),[0x4c]);}
});

test('dirty callback may change active slot without changing the captured destination',()=>{
 const f=fixture(),dispatch=f.world.invokeNativeCasePetAdmissionVirtual;f.world.invokeNativeCasePetAdmissionVirtual=(a,t,s,...args)=>{const result=dispatch(a,t,s,...args);if(s===0x4c)a.execution.field3dc0=0;return result;};
 assert.equal(f.admit(),true);assert.equal(f.actor.execution.field3da8.fieldc,f.pet);assert.equal(f.actor.execution.field3d98.fieldc,null);assert.equal(f.actor.execution.field3dc0,0);
});

test('timer reads old-shell timestamp after acquiring the destination shell',()=>{
 const f=fixture(),source={...f.shell},destination={...f.shell};let calls=0;
 f.world.getShlGlobals=()=>{calls++;if(calls===2)return source;if(calls===3){source.field368=876;return destination;}return f.shell;};
 assert.equal(f.admit(),true);assert.equal(destination.field36c,876);assert.equal(source.field36c,undefined);
});

test('Scottie actual default admission destructor preserves initialization exception and releases ownership',async context=>{const path=(process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Resource/Dogz/Scottie.dog';if(!existsSync(path)){context.skip('Original Scottie module required');return;}const f=fixture(),breed=await createNativeBreedStartupValues({},new Uint8Array(readFileSync(path)),f.world),error=Object.assign(Error('initialization'),{nativeCode:31});f.pet.execution.field0=breed.vtable;delete f.world.invokeNativeCasePetAdmissionVirtual;f.world.initializeNativeBreedNormal=()=>{throw error;};assert.throws(()=>f.admit(),e=>e===error);assert.equal(f.actor.execution.field3da8.fieldc,null);assert.throws(()=>f.heap.bytes(f.pet),/freed/);assert.throws(()=>f.heap.bytes(f.info),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);});

import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
async function realFailedBreed(name){
 const f=fixture();createNativePetDestruction(f.world).deletePet(f.pet,1);
 const factory=await createNativeBreedConstruction({},readFileSync(process.env.PETZ_GAME_DIR+'/Resource/'+(name.endsWith('.cat')?'Catz/':'Dogz/')+name),f.heap,f.world),pet=factory.construct();
 f.world.loadNativeCasePetDownload=()=>pet;delete f.world.invokeNativeCasePetAdmissionVirtual;
 const films=[];if(['Pig.dog','Bunny.cat'].includes(name)){pet.execution.field4bd8=111;const first=name==='Pig.dog'?0x4bf4:0x4bdc;for(let i=0;i<4;i++){const film=createNativeTextureBitmap(f.world).construct(f.alloc(0x150),null);pet.execution['field'+(first+i*4).toString(16)]=film;films.push(f.heap.owner(film));}}
 return {...f,pet,films};
}
test('real special and ordinary Case failed admission keeps original exception and frees concrete owners',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 for(const name of ['Pig.dog','Bunny.cat','Sheepdog.dog','Scottie.dog','B+W Shorthair.cat']){
  const f=await realFailedBreed(name),error=Object.assign(Error('original init failure'),{nativeCode:31});f.world.initializeNativeBreedNormal=()=>{throw error;};
  assert.throws(()=>f.admit(),e=>e===error);assert.equal(f.actor.execution.field3da8.fieldc,null);assert.throws(()=>f.heap.bytes(f.pet),/freed/);for(const film of f.films)assert.throws(()=>f.heap.bytes(film),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Case failed Pig cleanup suspends durable write before preserving the original native error',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const f=await realFailedBreed('Pig.dog'),s=f.pet.execution,error=Object.assign(Error('init after writable prefix'),{nativeCode:31});Object.assign(f.shell,{flag2c:1,flag2d:1,field30:1});
 f.world.initializeNativeBreedNormal=()=>{Object.assign(s,{flag3b68:1,flag366a:1,field4902:-1,field4900:-1,field39a8:0,flag1c8:1});s.field4b64.flag5bbb2=0;throw error;};
 f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.getNativeResourceLibraryModuleQueue=()=>({field4:0});f.world.performNativePetDestructionAction4d3620=()=>{};f.world.saveNativePet57f840=()=>{};let saves=0;const intent={kind:'write'};f.world.saveNativePet57f770=function*(){saves++;assert.equal(yield intent,true);return true;};
 const task=f.api.admitTask(f.actor,3000,0,0,0);assert.equal(task.next().value,intent);assert.doesNotThrow(()=>f.heap.bytes(f.pet));assert.throws(()=>task.next(true),e=>e===error);assert.equal(saves,1);assert.equal(f.actor.execution.field3da8.fieldc,null);assert.throws(()=>f.heap.bytes(f.pet),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native cleanup failure through suspended write supersedes the original admission error and unwinds the frame',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const f=await realFailedBreed('Pig.dog'),s=f.pet.execution,initial=Object.assign(Error('initial'),{nativeCode:31}),cleanup=Object.assign(Error('cleanup'),{nativeCode:42});Object.assign(f.shell,{flag2c:1,flag2d:1,field30:1});
 f.world.initializeNativeBreedNormal=()=>{Object.assign(s,{flag3b68:1,flag366a:1,field4902:-1,field4900:-1,field39a8:0,flag1c8:1});s.field4b64.flag5bbb2=0;throw initial;};
 f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.getNativeResourceLibraryModuleQueue=()=>({field4:0});f.world.performNativePetDestructionAction4d3620=()=>{};f.world.saveNativePet57f840=()=>{};let writes=0;f.world.saveNativePet57f770=function*(){writes++;yield{kind:'write'};assert.fail('failed write must not resume successfully');};
 const task=f.api.admitTask(f.actor,3000,0,0,0);assert.equal(task.next().value.kind,'write');assert.throws(()=>task.throw(cleanup),e=>e===cleanup);assert.equal(writes,1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.doesNotThrow(()=>f.heap.bytes(f.pet));
});
test('unrecognized base table still requires its explicit admission virtual instead of broadening deletion',()=>{
 const f=fixture(),error=Object.assign(Error('initial'),{nativeCode:31});delete f.world.invokeNativeCasePetAdmissionVirtual;f.pet.execution.field0={address:0x5b7e28};f.world.initializeNativeBreedNormal=()=>{throw error;};assert.throws(()=>f.admit(),/invokeUnknownNativeCasePetAdmissionVirtual/);
});

test('a pet whose breed file is not installed is named with that file in the original error message (4e3c8d)',()=>{
 for(const [flags,code] of [[1,0x2d],[0,0x2e]]){
  const f=fixture(),put=(bytes,text)=>{for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);bytes[text.length]=0;},text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
  f.world.loadNativeCasePetDownload=()=>null;put(f.row.field2,'Hexa');put(f.row.field202,'\\Resource\\Catz\\Hexcat.cat');f.row.field314=flags;
  Object.assign(f.shell,{flag2b:0,field518:{},field550:0,field38:Uint8Array.from('C:\\Petz\0',c=>c.charCodeAt(0))});
  initializeNativeErrorMessageGlobals(f.world,f.heap);
  const strings={0x159a:'Petz',0x159b:'Sorry: ',[0x15df+code]:'breed %s of %s'};
  Object.assign(f.world,{getNativeRuntimeMemory:()=>f.heap,getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeApplicationGlobals:()=>null,
   loadStringA:(module,id,buffer)=>{assert.equal(module,f.shell.field518);put(buffer,strings[id]);return strings[id].length;}});
  // Silent while the game starts (no errors asked for), as the original.
  assert.equal(f.admit(1,0),false);assert.equal(f.heap.stackDiagnostics().frames,0);
  f.actor.execution.field3dc0=1;
  const task=f.api.admitTask(f.actor,3000,0,1,0),step=task.next();
  assert.equal(step.done,false);assert.equal(step.value.kind,'message-box');assert.equal(text(step.value.title),'Petz');
  assert.equal(text(step.value.message),'Sorry: breed C:\\Petz\\Resource\\Catz\\Hexcat.cat of Hexa');assert.equal(f.world.global6696c0,code);
  assert.deepEqual(task.next(1),{value:false,done:true});
  assert.equal(f.actor.execution.field3da8.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.shell.field550,0);
 }
});
