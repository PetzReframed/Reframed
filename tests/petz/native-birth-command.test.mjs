import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeBirthCommand} from '../../web/petz/native-birth-command.js';
import {NATIVE_BIRTH_DIALOG,initializeNativeBirthDialogGlobals} from '../../web/petz/native-birth-dialog.js';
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
 return{heap,world,registry,infos,events,shell,options,identity,retire,name,api:createNativeBirthCommand(world)};
}
test('birth modal holds original frame and fonts; ignored cancel result still applies four live slots and retires all owners',()=>{
 const f=fixture(),task=f.api.runTask(7),step=task.next();assert.equal(step.value.procedure,NATIVE_BIRTH_DIALOG);assert.equal(step.value.id,188);assert.equal(step.value.param,7);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.deepEqual(f.events,['fonts',['sound',18]]);assert.equal(f.heap.stackDiagnostics().bytes,32);assert.equal(f.name(0),'Old0');
 f.options.field17c=1;f.options.field184=0;assert.deepEqual(task.next(0),{done:true,value:undefined});assert.equal(f.name(0),'Third');assert.equal(f.name(1),'First');assert.equal(text(f.identity.getText(f.infos[0].field5bbb8)),'Keeper');assert.equal(f.shell.field550,0);assert.equal(f.world.global659534,null);assert.equal(f.events.at(-1),'destroyFonts');f.retire();
});
test('native modal failure destroys font guard and automatic storage without inventing modal-counter rollback',()=>{
 const f=fixture(),task=f.api.runTask(0);task.next();const error=Object.assign(Error('dialog'),{nativeCode:5});assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.shell.field550,1);assert.equal(f.name(0),'Old0');assert.equal(f.world.global659534,null);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});
test('host modal diagnostic preserves reached ownership for inspection',()=>{const f=fixture(),task=f.api.runTask(0);task.next();const error=Error('provider');assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.heap.stackDiagnostics().bytes,32);assert.equal(f.shell.field550,1);assert.ok(f.world.global659534);assert.deepEqual(f.events,['fonts',['sound',18]]);});
test('already modal guard does not allocate fonts or mutate identity',()=>{const f=fixture();f.shell.field550=2;assert.equal(f.api.run(0),undefined);assert.deepEqual(f.events,[]);assert.equal(f.name(0),'Old0');f.retire();});
test('native query failure follows identity stores and destroys predicate, vector, font guard, frame',()=>{
 const f=fixture();f.world.global66a85c=[{execution:{field0:{address:123}}}];f.world.global66a860=1;const error=Object.assign(Error('candidate'),{nativeCode:3});f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw error;};const task=f.api.runTask(0);task.next();assert.throws(()=>task.next(-1),e=>e===error);assert.equal(f.name(0),'First');assert.equal(f.shell.field550,0);assert.equal(f.world.global659534,null);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});
test('queued birth retains copied notices and resumes following command once without losing a new enqueue',()=>{
 const f=fixture(),appRaw=f.heap.registerStaticStorage(new Uint8Array(48)),v=createNativeHeapRecordViews(f.heap,appRaw);v.pointers.add(0x20);const app=v.record(0,48),storage=f.world.allocateNativePetConstruction(40),d=new DataView(storage.buffer,storage.byteOffset,40);storage.fill(0);d.setInt32(0,10,true);d.setInt32(8,13,true);d.setInt32(20,5,true);app.field20=storage;app.field24=app.field28=2;f.options.flag30=0;f.options.field24=null;f.options.flag29=0;
 const count=f.heap.diagnostics().heapAllocations,continuation=createNativeApplicationCommands(f.world).processNativeApplicationCommands402fb0(app),task=claimNativeTaskContinuation(continuation);assert.equal(task.next().value.param,13);assert.equal(app.field24,0);assert.equal(f.options.flag29,0);assert.equal(f.heap.diagnostics().heapAllocations,count+1);app.field24=1;
 assert.equal(task.next(1).done,true);assert.equal(f.options.flag29,1);assert.equal(app.field24,1);assert.equal(f.heap.diagnostics().heapAllocations,count+6,'two names, two adopter strings and two text owners are newly owned');f.world.freeNativePetConstruction(storage);f.retire();
});
test('tagged WndProc returns synchronously and preserves both automatic frames until dialog completion',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(0x48)),app=createNativeHeapRecordViews(f.heap,raw).record(0,0x48);app.flag11=1;let continuation;
 f.world.getNativeApplicationMessageStackBytes=n=>new Uint8Array(n).fill(0xa5);f.world.queueNativeApplicationTask=value=>{continuation=value;return true;};
 assert.equal(createNativeApplicationMessages(f.world).dispatch(app,{},2147,0x84a50000,17),0);assert.equal(f.heap.stackDiagnostics().bytes,0x8c+32);const task=claimNativeTaskContinuation(continuation);assert.equal(task.next().value.param,17);assert.equal(task.next(1).done,true);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});

test('birth reloads registry base after each live child-index getter',()=>{
 const f=fixture(),original=f.world.global66aa10,alternate=f.heap.registerStaticStorage(new Uint8Array(32));f.heap.writePointer(alternate,12,f.infos[1]);f.heap.writePointer(alternate,28,f.infos[0]);f.options.field184=-1;let reads=0;
 Object.defineProperty(f.options,'field17c',{get(){if(++reads===2)f.world.global66aa10=alternate;return 0;}});
 const task=f.api.runTask(0);task.next();assert.equal(task.next(1).done,true);assert.equal(text(f.heap.bytes(f.infos[1].field5bbb4.field8)),'First');assert.equal(f.infos[0].field5bbb4.field8,null);f.world.global66aa10=original;f.retire();
});

test('birth predicate destructor owns its base unwind and is not entered twice on native failure',()=>{
 const f=fixture(),raw=new Uint8Array(32),writes=[];f.world.getNativeBirthCommandStackBytes=()=>raw;const write=f.heap.writePointer;f.heap.writePointer=(owner,offset,value)=>{if(owner===raw&&offset===16)writes.push(value.address);return write(owner,offset,value);};
 f.world.global66a85c=[{execution:{field0:{address:123}}}];f.world.global66a860=1;let linked=false;
 f.world.invokeNativeSceneCandidateActorVirtual=()=>{if(!linked){linked=true;const v=createNativeHeapRecordViews(f.heap,raw);for(const at of[16,20,24,28])v.pointers.add(at);const p=v.record(16,16),child={field0:{address:123},field4:p,field8:p};p.field4=child;p.field8=child;writes.length=0;}return 0;};
 f.world.invokeNativeWorldScenePredicate=()=>{throw Object.assign(Error('predicate child'),{nativeCode:7});};
 const task=f.api.runTask(0);task.next();assert.throws(()=>task.next(1),e=>e.nativeCode===7);assert.deepEqual(writes,[0x5a76d0,0x5a76ac]);assert.equal(f.world.global659534,null);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});
