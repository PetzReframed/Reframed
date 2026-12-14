import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldAdmission} from '../../web/petz/native-world-admission.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2b:1,field348:42,field34a:0},world={...heap.hostServices,getShell:()=>shell,global66aa04:2};
 const actor=id=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field3694=id;a.execution.field4b64={flag5bbb2:0};return a;};
 const first=actor(42),second=actor(43);world.global66a820={field110:[first,second],field114:2};
 const output={field0:world.allocateNativePetConstruction(1),field4:0,field8:0};
 return {heap,shell,world,first,second,output,api:createNativeWorldAdmission(world)};
}
test('admission collects recursive live pets, filters actual PetzInfo byte and consumes matched startup WORD',()=>{
 const f=fixture();f.second.execution.field4b64.flag5bbb2=1;const blocked={field0:0},index={field0:0},before=f.heap.diagnostics().heapAllocations;
 f.api.collect(f.output,blocked,index);
 assert.equal(f.output.field4,1);assert.equal(f.heap.pointerWords(f.output.field0)[0],f.first);
 assert.equal(blocked.field0,1);assert.equal(index.field0,-1);assert.equal(f.shell.field348,0);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.equal(f.api.available(f.output),1);
});
test('admission gate requires actual registry count and short circuits it at two existing pets',()=>{
 const f=fixture();delete f.world.global66aa04;assert.throws(()=>f.api.available(f.output),/global66aa04/);
 f.output.field4=2;f.output.field0=f.world.allocateNativePetConstruction(8);f.heap.pointerWords(f.output.field0)[0]=f.first;
 assert.equal(f.api.available(f.output),0);
 f.output.field4=0;f.world.global66aa04=0;assert.equal(f.api.available(f.output),0);
});
test('non-adoption gate selects first empty real slot before entrance flag veto',()=>{
 const f=fixture();Object.assign(f.shell,{flag2b:0,flag554:0,field550:0,field274:0});
 const raw=f.world.allocateNativePetConstruction(0x3d10),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setUint32(0x3cf0,123,true);data.setInt32(0x3d04,-1,true);f.world.global66aacc=raw;
 assert.equal(f.api.available(f.output),1);assert.equal(data.getInt32(0x3d04,true),1);
 f.output.field0=f.world.allocateNativePetConstruction(4);f.output.field4=1;f.heap.pointerWords(f.output.field0)[0]=f.first;f.first.execution.flag3e0c=1;
 data.setInt32(0x3d04,-1,true);assert.equal(f.api.available(f.output),0);assert.equal(data.getInt32(0x3d04,true),1);
});

function infoFixture(f){
 const info=prepareNativePetzInfoStorage(f.heap,f.world.allocateNativePetConstruction(0x5bc88));
 info.field9b0.field0=f.world.allocateNativePetConstruction(9*0x2c);
 const trait=nativePetzInfoTraits(info.field9b0.field0)[7];trait.field0={address:0x5a95bc};trait.field1c=1;trait.field4=0;info.field28=50;
 return {info,trait};
}
test('threshold preserves conditional timestamp and reloads trait after threshold read callback',()=>{
 const f=fixture(),{info,trait}=infoFixture(f),bytes=f.heap.bytes(info),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let times=0;
 f.world.getSystemTime=out=>{times++;out[0]=23;};trait.field4=50;
 assert.equal(f.api.threshold(info),1);assert.equal(times,1);assert.equal(f.api.threshold(info),1);assert.equal(times,1);
 info.flag5bbb2=1;info.field28=-3;assert.equal(f.api.threshold(info),0);assert.equal(trait.field4,0);
 d.setInt32(0x5bc6c,2,true);trait.field4=80;assert.equal(f.api.threshold(info),0);assert.equal(trait.field4,80);
});
test('registry filter consumes startup WORD even when matching descriptor is already present and appends actual DWORD indices',()=>{
 const f=fixture(),infos=[infoFixture(f),infoFixture(f),infoFixture(f)];
 f.world.global66aa00=f.world.allocateNativePetConstruction(3*0x430);f.world.global66aa10=f.world.allocateNativePetConstruction(3*16);f.world.global66aa04=3;
 const bytes=f.heap.bytes(f.world.global66aa00),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(let i=0;i<3;i++){d.setUint16(i*0x430,42+i,true);f.heap.writePointer(f.world.global66aa10,i*16+12,infos[i].info);}
 f.first.execution.field3e16=42;f.output.field0=f.world.allocateNativePetConstruction(4);f.output.field4=1;f.heap.pointerWords(f.output.field0)[0]=f.first;
 infos[2].info.flag5bbb2=1;
 const output={field0:f.world.allocateNativePetConstruction(1),field4:0,field8:0},selected={field0:-1},startup={field0:0};
 f.api.filter(output,selected,startup,f.output);
 assert.equal(selected.field0,0);assert.equal(startup.field0,0);assert.equal(f.shell.field348,0);
 assert.equal(output.field4,1);const rows=f.heap.bytes(output.field0);assert.equal(new DataView(rows.buffer,rows.byteOffset,rows.length).getInt32(0,true),1);
});

test('selection source prefix skips descriptor selection for actual empty adopted roster and frees both buffers',()=>{
 const f=fixture();f.world.global66aa04=0;const before=f.heap.diagnostics().heapAllocations;
 f.api.selection(f.shell,{startupIndex:-1});
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('admission random choice uses exactly one gate draw and only then a selection draw',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(8),d=new DataView(raw.buffer,raw.byteOffset,raw.length);d.setInt32(0,7,true);d.setInt32(4,9,true);
 const candidates={field0:raw,field4:2,field8:2},selected={field0:-1},pets={field4:1};let draws=[];
 f.world.nextRandom=()=>draws.shift();draws=[200];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,-1);assert.equal(draws.length,0);
 draws=[196,4];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,9);assert.equal(draws.length,0);
 Object.assign(f.shell,{flag2b:0,field274:0});f.world.global66a59c=3;pets.field4=0;draws=[0];f.api.choose(candidates,selected,pets);assert.equal(selected.field0,0);assert.equal(draws.length,0);
});
test('preference threshold measures whole days and avoids tie RNG when trait already exceeds best',()=>{
 const f=fixture(),{info,trait}=infoFixture(f);f.world.global66aa10=f.world.allocateNativePetConstruction(16);f.heap.writePointer(f.world.global66aa10,12,info);
 info.field44=0;info.field1c=40;trait.field4=70;const raw=f.world.allocateNativePetConstruction(4),output={field0:raw,field4:1,field8:1},selected={field0:-1},best={field0:-1};
 let now=86399,random=0;f.world.nextUnixTime=arg=>{assert.equal(arg,null);return now;};f.world.nextRandom=()=>{random++;return 200;};
 f.api.prefer(output,selected,best);assert.equal(selected.field0,-1);now=86400;f.api.prefer(output,selected,best);assert.equal(selected.field0,0);assert.equal(best.field0,70);assert.equal(random,0);
 f.api.prefer(output,selected,best);assert.equal(random,1);
});

// Explicit synthetic registry component coverage; these rows are not loaded .pet saves.
function populatedFixture(){
 const f=fixture();Object.assign(f.shell,{field274:1,field348:0,flag11:1});
 f.world.global66a820={field110:[],field114:0};
 f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.world.global66a860=0;
 f.world.global66aa00=f.world.allocateNativePetConstruction(2*0x430);f.world.global66aa10=f.world.allocateNativePetConstruction(32);
 const data=new DataView(f.world.global66aa00.buffer,f.world.global66aa00.byteOffset,f.world.global66aa00.length);
 const infos=[infoFixture(f).info,infoFixture(f).info];
 for(let i=0;i<2;i++){data.setUint16(i*0x430,42+i,true);f.heap.writePointer(f.world.global66aa10,i*16+12,infos[i]);}
 return {...f,infos};
}

test('populated selection filters real descriptor indices, chooses with two CRT draws and frees both vectors',()=>{
 const f=populatedFixture(),draws=[0,4],before=f.heap.diagnostics().heapAllocations;
 f.world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};
 f.infos[0].flag5bbb2=1;
 f.api.selection(f.shell,{startupIndex:-1});
 assert.equal(draws.length,0);assert.equal(f.heap.diagnostics().heapAllocations,before);
 assert.equal(f.infos[1].flag5bbb2,0);
});

test('populated startup descriptor wins without RNG and consumes only its actual WORD',()=>{
 const f=populatedFixture(),before=f.heap.diagnostics().heapAllocations;f.shell.field348=43;
 f.world.nextRandom=()=>{throw Error('Unexpected random selection');};
 const context={startupIndex:0};f.api.selection(f.shell,context);
 assert.equal(f.shell.field348,0);assert.equal(context.startupIndex,0);
 assert.equal(f.heap.diagnostics().heapAllocations,before);
});

test('populated native failure unwinds candidate then actor vectors; host boundary retains reached owners',()=>{
 for(const native of [true,false]){
  const f=populatedFixture(),before=f.heap.diagnostics().heapAllocations,freed=[];
  f.world.nextRandom=()=>0;f.world.global66a860=1;const actor={execution:{field0:{address:123},flag1c8:0}};f.heap.pointerWords(f.world.global66a85c)[0]=actor;
  const error=Object.assign(Error('predicate boundary'),native?{nativeCode:9}:{});
  f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw error;};
  const release=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=raw=>{freed.push(f.heap.bytes(raw).length);release(raw);};
  assert.throws(()=>f.api.selection(f.shell,{startupIndex:-1}),e=>e===error);
  assert.equal(f.heap.diagnostics().heapAllocations,before+(native?0:2));
  if(native)assert.deepEqual(freed.slice(-2),[8,32]);
 }
});

test('already-loaded unavailable PetzInfo suppresses realization using live registry backing',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const f=populatedFixture();f.world.global66a860=1;f.first.execution.field4b64=f.infos[0];f.first.execution.flag1c8=1;f.heap.pointerWords(f.world.global66a85c)[0]=f.first;
 assert.equal(createNativeWorldAdmissionRealization(f.world).unavailableLoaded(0),true);
 f.first.execution.flag1c8=0;assert.equal(createNativeWorldAdmissionRealization(f.world).unavailableLoaded(0),false);
});

test('realization snapshot preserves borrowed actor pointers and source unavailable filtering',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const {nativeLoadInfoRows}=await import('../../web/petz/native-breed-load-info.js');
 const f=populatedFixture();f.world.global66a85c=f.world.allocateNativePetConstruction(8);f.world.global66a860=2;
 f.heap.pointerWords(f.world.global66a85c)[0]=f.first;f.heap.pointerWords(f.world.global66a85c)[1]=f.second;
 f.first.execution.field3e16=43;f.second.execution.field3e16=43;f.second.execution.flag1c8=1;
 f.world.getNativeWorldAdmissionStackBytes=n=>new Uint8Array(n).fill(0xa5);f.world.getScriptCallbackGlobals=()=>f.shell;f.world.getReservedAlpoInitializationIds=()=>({entries:nativeLoadInfoRows(f.world.global66aa00),count:2});
 const output={field0:f.world.allocateNativePetConstruction(1),field4:0,field8:0};
 assert.equal(createNativeWorldAdmissionRealization(f.world).snapshot(1,output),1);
 assert.equal(f.heap.pointerWords(output.field0)[0],f.first);assert.equal(output.field8,2);
});

test('non-adoption realization forwards signed breed identifier and startup flag to actual insertion boundary',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const f=populatedFixture(),target={};Object.assign(f.shell,{flag2b:0,field274:0});f.world.global66aacc=target;
 f.world.getNativeApplicationGlobals=()=>({flag10:0});const calls=[];f.world.insertNativeAdoptionPet4ddfe0=(...args)=>calls.push(args);
 createNativeWorldAdmissionRealization(f.world).admit(40000,{field0:0});
 assert.deepEqual(calls,[[target,-22536,true,0]]);
});

test('new actor realization uses actual download library, rebinds PetzInfo ring, and initializes before flag publication',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const {nativeLoadInfoRows}=await import('../../web/petz/native-breed-load-info.js');
 const f=populatedFixture();f.shell.flag11=0;
 const row=nativeLoadInfoRows(f.world.global66aa00)[0];row.field202.set(Buffer.from('\\Resource\\Catz\\Fixture.cat\0'));row.field308=0;row.field310=0;
 Object.assign(f.world,{global66a598:f.world.global66aa00,global66a59c:2,global66a5a0:2,getShlGlobals:()=>null,getNativeWorldAdmissionStackBytes:n=>new Uint8Array(n).fill(0xa5)});
 const module={},entry={},events=[];f.world.loadLibraryA=()=>module;f.world.getProcAddress=()=>entry;
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,r=s.field4b58;
 s.field0={address:0x5b88c0};r.field0={address:0x5a79ec};r.field4=r;r.field8=r;r.fieldc=null;
 const head=f.infos[0].field1408;head.field4=head;head.field8=head;
 f.world.invokeNativeDownloadExport=(m,e,input,library)=>{assert.equal(m,module);assert.equal(e,entry);assert.equal(f.heap.token(input),f.heap.token(row));s.field4=library;events.push('export');return actor;};
 f.world.invokeNativeWorldAdmissionVirtual=(owner,table,slot,...args)=>{assert.equal(owner,actor);assert.equal(slot,0x468);assert.equal(f.heap.token(args[0]),f.heap.token(row));assert.equal(args[1],1);assert.equal(s.field4b64,f.infos[0]);assert.equal(head.field4,r);assert.equal(head.field8,r);assert.equal(s.field39a8,0);events.push('initialize');};
 createNativeWorldAdmissionRealization(f.world).admit(0,{field0:-1});
 assert.deepEqual(events,['export','initialize']);assert.equal(s.field39a8,0x200);assert.equal(s.field4.field10,module);
 assert.equal(r.field4,head);assert.equal(r.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a failed breed load retires the constructed pet and releases its roster reference during admission',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const {nativeLoadInfoRows}=await import('../../web/petz/native-breed-load-info.js');
 const {createNativePetConstruction}=await import('../../web/petz/native-pet-construction.js');
 const {NATIVE_BREED_STARTUP_EVIDENCE}=await import('../../web/petz/native-breed-startup-values.js');
 const {authoredChildBinding}=await import('./admitted-breed-fixture.mjs');
 const breed=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Calico.cat');
 const {vtable}=await authoredChildBinding(breed);
 const f=populatedFixture();Object.assign(f.shell,{flag11:0,flag2c:0,flag2d:1,field2c8:null,field38:new Uint8Array(1)});
 nativeLoadInfoRows(f.world.global66aa00)[0].field202.set(Buffer.from(breed.name+'\0'));
 Object.assign(f.world,{global66a598:f.world.global66aa00,global66a59c:2,global66a5a0:2,getNativeWorldAdmissionStackBytes:n=>new Uint8Array(n),global6696c0:7,global6696c4:0,getProcAddress:()=>({}),
  nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>f.shell,updateInitGasGuage(){},global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},resolveReferenceLinkHead:(p,n)=>p.execution['field'+n.toString(16)]});
 const {constructNativePetzInfo}=await import('../../web/petz/native-petz-info-construction.js');
 const info=constructNativePetzInfo(f.world.allocateNativePetConstruction(0x5bc88),f.world);
 f.heap.writePointer(f.world.global66aa10,12,info);
 const head=info.field1408,link={field4:head,field8:head,fieldc:info};head.field4=link;head.field8=link;
 const before=f.heap.diagnostics().heapAllocations;
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
 createNativePetConstruction(actor,f.world).construct(1);actor.execution.field0=vtable;
 const queued=[],module={};
 f.world.loadLibraryA=()=>module;
 f.world.queueNativeResourceLibraryModule=handle=>queued.push(handle);
 f.world.invokeNativeDownloadExport=(_module,_entry,_row,library)=>{actor.execution.field4=library;return actor;};
 f.world.initializeNativeBreedNormal=()=>{throw Object.assign(Error('native init'),{nativeCode:7});};
 createNativeWorldAdmissionRealization(f.world).admit(0,{field0:-1});
 assert.equal(f.world.global6696c0,0);assert.equal(f.world.global6696c4,7);
 assert.deepEqual(queued,[module]);assert.equal(head.field4,link);assert.equal(head.field8,link);assert.equal(link.field4,head);assert.equal(link.field8,head);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('selected native actor initialization failure dispatches actor deletion and transfers native error globals',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const {nativeLoadInfoRows}=await import('../../web/petz/native-breed-load-info.js');
 const {createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
 const f=populatedFixture();f.shell.flag11=0;const row=nativeLoadInfoRows(f.world.global66aa00)[0];row.field202.set(Buffer.from('Fixture.cat\0'));
 Object.assign(f.world,{global66a598:f.world.global66aa00,global66a59c:2,global66a5a0:2,getShlGlobals:()=>null,getNativeWorldAdmissionStackBytes:n=>new Uint8Array(n).fill(0xa5),global6696c0:7,global6696c4:0,loadLibraryA:()=>({}),getProcAddress:()=>({})});
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,r=s.field4b58;s.field0={address:0x5b88c0};r.field0={address:0x5a79ec};r.field4=r;r.field8=r;r.fieldc=null;
 const head=f.infos[0].field1408;head.field4=head;head.field8=head;f.world.invokeNativeDownloadExport=()=>actor;
 const calls=[];f.world.invokeNativeWorldAdmissionVirtual=(owner,table,slot,...args)=>{calls.push(slot);if(slot===0x468)throw Object.assign(Error('native init'),{nativeCode:7});assert.equal(slot,0);assert.deepEqual(args,[1]);createNativeReferenceLink(f.world).detach(r);};
 createNativeWorldAdmissionRealization(f.world).admit(0,{field0:-1});
 assert.deepEqual(calls,[0x468,0]);assert.equal(f.world.global6696c0,0);assert.equal(f.world.global6696c4,7);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(s.field39a8,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('admission snapshot captures inversion before actor callback and reloads predicate index afterward',async()=>{
 const {createNativeWorldAdmissionRealization}=await import('../../web/petz/native-world-admission-realization.js');
 const f=populatedFixture(),a={execution:{field0:{address:123}}};f.world.global66a860=1;f.heap.pointerWords(f.world.global66a85c)[0]=a;
 let scratch;f.world.getNativeWorldAdmissionStackBytes=n=>(scratch=new Uint8Array(n).fill(0xa5));
 const calls=[];f.world.invokeNativeSceneCandidateActorVirtual=(actor,table,slot)=>{calls.push(slot);if(slot===0x68){new DataView(scratch.buffer).setInt32(12,2,true);return 0;}return 1;};
 f.world.invokeNativeWorldAdmissionVirtual=(actor,table,slot,...args)=>{calls.push(slot);assert.deepEqual(args,[1]);const d=new DataView(scratch.buffer);d.setInt32(12,0,true);d.setInt32(16,7,true);return 0;};
 const output={field0:f.world.allocateNativePetConstruction(1),field4:0,field8:0};
 assert.equal(createNativeWorldAdmissionRealization(f.world).snapshot(0,output),1);assert.equal(f.heap.pointerWords(output.field0)[0],a);
 assert.deepEqual(calls,[0x68,0x10,0x8fc]);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('Adoption mode with admission flag keeps saved candidates empty even when the adopted roster is populated',()=>{
 const f=populatedFixture(),before=f.heap.diagnostics().heapAllocations;f.shell.field274=0;f.shell.flag2b=1;f.shell.flag11=0;
 f.world.nextRandom=()=>assert.fail('native empty candidate branch consumes no selection RNG');f.world.invokeNativeWorldAdmissionVirtual=()=>assert.fail('no saved actor realization in this branch');
 f.api.selection(f.shell,{startupIndex:-1});assert.equal(f.heap.diagnostics().heapAllocations,before);
});
