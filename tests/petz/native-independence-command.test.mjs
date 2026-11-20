import {createNativeIndependenceCommand} from '../../web/petz/native-independence-command.js';
import {NATIVE_INDEPENDENCE_DIALOG} from '../../web/petz/native-independence-dialog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {initializeNativeBirthDialogGlobals} from '../../web/petz/native-birth-dialog.js';
import {initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {createNativeApplicationCommands} from '../../web/petz/native-application-commands.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],shell={field550:0,field518:{},field540:{},field240:ansi('Keeper')},options={field34:0,field17c:0,field180:-1,field184:1,field188:-1};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>options,nextUnixTime:()=>1000,nextRandom:()=>0,getNativeNullSprite:()=>null,getNativeBirthCommandStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a338:{},global66a85c:[],global66a860:0,
 nativeAdoptionDialogGdi:{createFonts:()=>{events.push('fonts');return{};},destroyFonts:()=>events.push('destroyFonts')},playNativeAdoptionDialogSound:(_cursor,event)=>events.push(['sound',event])};
 initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeBirthDialogGlobals(world,heap);
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 const infos=[];for(let i=0;i<2;i++){const row=registry.appendDescriptor();row.field0=3000+i;row.field2.set(ansi('Old'+i));const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);info.field5bbb4=createNativePetIdentityInfo(world).constructAncestry(world.allocateNativePetConstruction(0x34));info.field5bbb8=createNativePetIdentityInfo(world).constructText(world.allocateNativePetConstruction(12));infos.push(info);registry.assignInfo(registry.appendInfo(),info);}
 world.global658e10.set(ansi('First'));world.global658bec.set(ansi('Third'));
 const identity=createNativePetIdentityInfo(world),retire=()=>{registry.destroyInfos();registry.destroyDescriptors();for(const p of infos)createNativePetzInfoDestruction(world).invoke(p,p.field0,0,1);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 const name=i=>text(heap.bytes(world.global66aa00,i*0x430+2,256));
 Object.assign(world,{global6597e4:{field0:'old',flag14:0,flag15:0},stricmp:(a,b)=>text(a).toLowerCase().localeCompare(text(b).toLowerCase()),getNativeIndependenceCommandStackBytes:n=>new Uint8Array(n).fill(0xa5),resetEvent:h=>events.push(['reset',h]),setEvent:h=>events.push(['ack',h])});return{heap,world,registry,infos,events,shell,options,identity,retire,name,api:createNativeIndependenceCommand(world)};
}

test('independence dialog and durable save hold frame and acknowledge only the live watcher after completion',()=>{
 const f=fixture();f.world.saveNativeAdoptedPet4d9d20=function*(row,info,sync){assert.equal(row.field0,3000);assert.equal(info,f.infos[0]);assert.equal(sync,1);return yield {kind:'write',bytes:Uint8Array.of(7)};};const task=f.api.runTask(0),dialog=task.next();assert.equal(dialog.value.procedure,NATIVE_INDEPENDENCE_DIALOG);assert.equal(dialog.value.id,186);assert.equal(f.shell.field550,1);assert.equal(f.heap.stackDiagnostics().bytes,28);
 assert.equal(task.next(2).value.kind,'write');assert.equal(f.shell.field550,0);assert.equal(f.world.global6597e4.flag14,1);assert.deepEqual(f.events,[['reset','old']]);const newer={field0:'new',flag14:1};f.world.global6597e4=newer;assert.equal(task.next(false).done,true);assert.deepEqual(f.events,[['reset','old'],['ack','new']]);assert.equal(newer.flag14,0);assert.equal(newer.flag15,1);f.retire();
});
test('duplicate names select187 and rename after ignored cancel result before saving',()=>{
 const f=fixture();f.heap.bytes(f.world.global66aa00,0x430+2,256).set(ansi('old0'));f.world.saveNativeAdoptedPet4d9d20=function*(){assert.equal(f.name(0),'Changed');return false;};const task=f.api.runTask(0),step=task.next();assert.equal(step.value.id,187);assert.equal(step.value.param,65536);f.world.global658e10.set(ansi('Changed'));assert.equal(task.next(2).done,true);assert.equal(text(f.heap.bytes(f.infos[0].field5bbb4.field8)),'Changed');f.retire();
});
test('native save error retires only automatic frame and keeps watcher blocked; host error preserves reached frame',()=>{
 for(const native of[true,false]){const f=fixture();f.world.saveNativeAdoptedPet4d9d20=function*(){yield {kind:'write'};};const task=f.api.runTask(0);task.next();task.next(1);const error=Object.assign(Error('commit'),native?{nativeCode:5}:{});assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.world.global6597e4.flag14,1);assert.deepEqual(f.events,[['reset','old']]);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);if(native)f.retire();}
});
test('modal and upper-index guards do not show dialogs or write files',()=>{for(const kind of['modal','index']){const f=fixture();if(kind==='modal')f.shell.field550=1;assert.equal(f.api.run(kind==='index'?2:0),undefined);assert.deepEqual(f.events,[]);f.retire();}});
test('native query failure follows save acknowledgement and retires its own vector and frame',()=>{
 const f=fixture();f.world.saveNativeAdoptedPet4d9d20=function*(){return true;};f.world.global66a85c=[{execution:{field0:{address:123}}}];f.world.global66a860=1;f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw Object.assign(Error('query'),{nativeCode:7});};const task=f.api.runTask(0);task.next();assert.throws(()=>task.next(1),e=>e.nativeCode===7);assert.deepEqual(f.events,[['reset','old'],['ack','old']]);f.retire();
});
test('tagged independence retains WndProc and command frames across modal then durable save',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(0x48)),app=createNativeHeapRecordViews(f.heap,raw).record(0,0x48);app.flag11=1;let continuation;f.world.getNativeApplicationMessageStackBytes=n=>new Uint8Array(n);f.world.queueNativeApplicationTask=value=>{continuation=value;return true;};f.world.saveNativeAdoptedPet4d9d20=function*(){yield{kind:'write'};};
 assert.equal(createNativeApplicationMessages(f.world).dispatch(app,{},2148,0x84a50000,0),0);const task=claimNativeTaskContinuation(continuation);assert.equal(task.next().value.id,186);assert.equal(task.next(1).value.kind,'write');assert.equal(f.heap.stackDiagnostics().bytes,0x8c+28);assert.equal(task.next(true).done,true);f.retire();
});
test('queued independence preserves snapshot and new notices through durable continuation',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(48)),views=createNativeHeapRecordViews(f.heap,raw);views.pointers.add(32);const app=views.record(0,48),storage=f.world.allocateNativePetConstruction(20);storage.fill(0);new DataView(storage.buffer,storage.byteOffset).setInt32(0,11,true);app.field20=storage;app.field24=app.field28=1;f.world.saveNativeAdoptedPet4d9d20=function*(){yield{kind:'write'};};const base=f.heap.diagnostics().heapAllocations,task=claimNativeTaskContinuation(createNativeApplicationCommands(f.world).processNativeApplicationCommands402fb0(app));assert.equal(task.next().value.id,186);assert.equal(task.next(1).value.kind,'write');assert.equal(f.heap.diagnostics().heapAllocations,base+1);app.field24=1;assert.equal(task.next(true).done,true);assert.equal(app.field24,1);assert.equal(f.heap.diagnostics().heapAllocations,base);f.world.freeNativePetConstruction(storage);f.retire();
});
