import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
const heap=()=>createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
function fixture(){
 const memory=heap(),raw=memory.hostServices.allocateNativePetConstruction(9*44),traits=nativePetzInfoTraits(raw);
 for(const t of traits){t.field0={address:0x5a95bc};t.field4=50;t.field1c=0;}
 const actor={execution:{field0:{address:1},field4b64:{field9b0:{field0:raw}},field3e3c:0,field3e40:2,field3e44:50,field3e48:50}};
 actor.execution.field3d44={field0:100,field4:30,field14:actor};
 return {memory,traits,actor};
}
test('nine real shared traits update before personality and countdown; unchanged modes do not call milliseconds',()=>{
 const {traits,actor}=fixture();traits[0].field1c=2;traits[0].field14=55;traits[0].field18=2;traits[0].field24=0;
 const stamps=[170,340];let unix=0;
 const api=createNativePetBiorhythmUpdate({nextMilliseconds:()=>stamps.shift(),nextUnixTime:()=>{unix++;assert.equal(traits[0].field4,51);return 101;}});
 api.handleBiorhythms(actor);
 assert.equal(traits[0].field8,50);assert.equal(traits[0].field24,140);assert.equal(actor.execution.field3e40,1);assert.equal(actor.execution.field3e3c,1);assert.equal(unix,1);
});
test('mode2 retains captured import despite callback replacement and rereads timing fields',()=>{
 const t={field4:6,field1c:2,field14:4,field18:1,field24:0};let calls=0;
 const world={nextMilliseconds(){calls++;world.nextMilliseconds=()=>{throw Error('replacement');};if(calls===2)t.field18=3;return calls*170;}};
 createNativePetBiorhythmUpdate(world).updateTrait(t);
 assert.equal(calls,2);assert.equal(t.field4,5);assert.equal(t.field8,6);assert.equal(t.field24,200);
});
test('square wave captures period before clock mutation; signed compare and history remain native',()=>{
 const t={field4:20,field1c:4,fieldc:1,field10:50,field28:0};
 const api=createNativePetBiorhythmUpdate({nextMilliseconds:()=>{t.fieldc=100;return 17*40;}});
 api.updateTrait(t);assert.equal(t.field4,0);assert.equal(t.field8,20);
 t.fieldc=0;assert.throws(()=>api.updateTrait(t),/DIV divisor/);
});
test('sinusoidal set phase and update act on actual shared trait rows',()=>{
 const {traits}=fixture(),t=traits[0];t.field1c=3;t.fieldc=1;t.field10=50;
 const api=createNativePetBiorhythmUpdate({nextMilliseconds:()=>0});
 api.setTrait(t,100);assert.equal(t.field28,15);api.updateTrait(t);assert.equal(t.field4,100);
 api.setTrait(t,-10);assert.equal(t.field4,0);assert.equal(t.field28,45);api.updateTrait(t);assert.equal(t.field4,0);
});
test('personality strict interval and negative-only relationship recovery use shared DWORD bytes and captured time import',()=>{
 const memory=heap(),raw=memory.hostServices.allocateNativePetConstruction(12),bytes=memory.bytes(raw),d=new DataView(bytes.buffer,bytes.byteOffset,12);[-4,0,9].forEach((n,i)=>d.setInt32(i*4,n,true));
 const manager={field24:raw,field28:3},p={field0:10,field4:20,field14:{execution:{field4b64:{field5bb7c:manager}}}};
 let samples=[30,31,32];const world={nextUnixTime(){world.nextUnixTime=()=>{throw Error('replacement');};return samples.shift();}};
 const api=createNativePetBiorhythmUpdate(world),fn=world.nextUnixTime;
 api.updatePersonality(p);assert.equal(d.getInt32(0,true),-4);world.nextUnixTime=fn;
 api.updatePersonality(p);assert.equal(d.getInt32(0,true),-3);assert.equal(d.getInt32(4,true),0);assert.equal(d.getInt32(8,true),9);assert.equal(p.field0,32);
});
test('outer reloads trait storage after unknown Update and preserves table before age store',()=>{
 const {actor,traits,memory}=fixture(),other=nativePetzInfoTraits(memory.hostServices.allocateNativePetConstruction(396));
 for(const t of other){t.field0={address:0x5a95bc};t.field4=50;t.field1c=0;}other[8].field4=60;
 traits[0].field0={address:123};let seen=0;
 const world={nextUnixTime:()=>101,invokeNativeBiorhythmTraitVirtual(t,table,slot){assert.equal(t,traits[0]);assert.equal(slot,8);actor.execution.field4b64.field9b0.field0=other.backing;seen++;},invokeNativeBiorhythmVirtual(a,table,slot){assert.equal(slot,0x8f0);assert.equal(a.execution.field3e44,60);seen++;}};
 createNativePetBiorhythmUpdate(world).handleBiorhythms(actor);assert.equal(seen,2);
});

test('periodic retained references really unlink on native exception, with 2520 branch precedence',()=>{
 const {actor,memory}=fixture();actor.execution.field3e3c=5039;
 const head={};head.field4=head;head.field8=head;const target={field130:{field4:0},head};
 let storage;const error=Object.assign(new Error('native action'),{nativeCode:7});
 const world={...memory.hostServices,nextUnixTime:()=>101,resolveReferenceLinkHead:()=>head,
 invokeNativeBiorhythmVirtual(a,table,slot,...args){
  if(slot===0x420){const vector=args[0];assert.equal(args[1],-1);memory.hostServices.freeNativePetConstruction(vector.field0);storage=memory.hostServices.allocateNativePetConstruction(16);
   const c=createNativeHeapRecordViews(memory,storage);for(const n of [0,4,8,12])c.pointers.add(n);const r=c.record(0,16);r.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;r.field4=r;r.field8=r;r.fieldc=null;createNativeReferenceLink(world).assign(r,target);
   vector.field0=storage;vector.field4=1;vector.field8=1;return 257;
  }
  assert.equal(slot,0x59c);assert.equal(args[0],target);assert.equal(args[1],0);throw error;
 }};
 assert.throws(()=>createNativePetBiorhythmUpdate(world).handleBiorhythms(actor),e=>e===error);
 assert.equal(head.field4,head);assert.equal(head.field8,head);assert.throws(()=>memory.bytes(storage),/freed/);
});

test('verified installed breed table uses real trait mapping instead of unknown virtual fallback',async t=>{
 const {readFileSync,existsSync}=await import('node:fs');
 const {createNativeBreedStartupValues}=await import('../../web/petz/native-breed-startup-values.js');
 const path=(process.env.PETZ_GAME_DIR??'')+'/Resource/Catz/Alley Cat.cat';
 if(!existsSync(path)){t.skip('Original Alley module unavailable');return;}
 const {actor,traits}=fixture(),values=await createNativeBreedStartupValues({},new Uint8Array(readFileSync(path)),{});
 actor.execution.field0=values.vtable;traits[2].field4=51;actor.execution.field4b64.field5bb84=null;
 const ballz={field9214:50};actor.execution.field3080=ballz;
 createNativePetBiorhythmUpdate({nextUnixTime:()=>101,getPetStartupPersonality:values.getPetStartupPersonality,getRawFrameNode:(owner,node)=>{assert.equal(owner,actor);assert.equal(node,ballz);return node;}}).handleBiorhythms(actor);
 assert.equal(actor.execution.field3e48,51);assert.equal(actor.execution.field3e40,1);assert.equal(ballz.field9214,50);
});
// Port deviation: a fatness up to 200 sizes the body as the original does (101 gives 102, 200 gives 300 with these
// thresholds); one above 200 or below 0 (a pet file can hold any 32-bit value) as the nearest end. The trait and its
// cached copy keep the value. Thresholds 75 and 20 stand for the breed's +410(15,..) answers.
test('a fatness value up to 200 sizes the body as the original, one outside 0..200 as its nearest end, and is left as it is',()=>{
 for(const [value,fat] of [[-1,0],[101,102],[120,140],[200,300],[201,300],[255,300],[100000,300],[0x7fffffff,300],[-0x80000000,0],[0,0],[100,100],[50,50]]){
  const {actor,traits}=fixture();traits[2].field4=value;
  const ballz={field9214:50,fieldc:{field184:{fieldc:0,field8:0}},field184:{field1d270:[]},field9218:[]};actor.execution.field3080=ballz;
  createNativePetBiorhythmUpdate({nextUnixTime:()=>101,invokeNativeBiorhythmVirtual:(owner,table,slot,index,first)=>{assert.equal(slot,0x410);return first===70?75:20;},getRawFrameNode:(owner,node)=>node}).handleBiorhythms(actor);
  assert.equal(ballz.field9214,fat,`fatness ${value}`);assert.equal(traits[2].field4,value);assert.equal(actor.execution.field3e48,value);
 }
});

test('expired countdown uses canonical live goal descriptor getter before periodic request',()=>{
 const {actor}=fixture();actor.execution.field0={address:0x5b88c0};actor.execution.field3e40=0;actor.execution.field3d50={field0:{address:0x5bf1ec},field14:[{field4:68}]};
 let reads=0;const world={nextUnixTime:()=>101,getNativeGoalRegistry:()=>{reads++;return{field4:69,field0:{68:{flag17:1}}};}};
 createNativePetBiorhythmUpdate(world).handleBiorhythms(actor);assert.equal(reads,2);assert.equal(actor.execution.field3e40,0);
});

test('expired biorhythm timer composes real manager request and publishes200 before candidate enumeration',()=>{
 const {actor}=fixture();actor.execution.field0={address:0x5b88c0};actor.execution.field3e40=0;
 const manager={field0:{address:0x5bf1ec},field10:actor,field4:[],field8:0,field14:[{field4:68}]};actor.execution.field3d50=manager;
 let calls=0,nullReads=0;const world={getNativeNullSprite:()=>{nullReads++;return null;},nextUnixTime:()=>101,getNativeGoalRegistry:()=>({field4:69,field0:{68:{flag17:0}}}),enumerateNativeGoalManagerCandidates:(m,...args)=>{calls++;assert.equal(m,manager);assert.deepEqual(args,[1,-1,null,null]);assert.equal(actor.execution.field3e40,200);assert.equal(manager.field8,0);throw Error('next native candidate body');}};
 assert.throws(()=>createNativePetBiorhythmUpdate(world).handleBiorhythms(actor),/next native candidate body/);assert.equal(calls,1);assert.equal(nullReads,2);
});
test('canonical biorhythm chance consumes shifted CRT sample and empty trait mutators retain bytes',()=>{const {actor,traits}=fixture();actor.execution.field0={address:0x5b88c0};const samples=[56,60];let calls=0;const api=createNativePetBiorhythmUpdate({nextRandom:()=>{calls++;return samples.shift();}});assert.equal(api.invoke(actor,actor.execution.field0,0x2b8,15),1);assert.equal(api.invoke(actor,actor.execution.field0,0x2b8,15),0);api.invoke(actor,actor.execution.field0,0x418,actor,0,25);api.invoke(actor,actor.execution.field0,0x41c,actor,2,25);assert.equal(traits[0].field4,50);assert.equal(traits[2].field4,50);assert.equal(calls,2);});
test('canonical72c reads actual shared traits; explicit virtual override precedes all defaults',()=>{const {actor,traits}=fixture();actor.execution.field0={address:0x5b88c0};traits[2].field4=99;const api=createNativePetBiorhythmUpdate({});assert.equal(api.invoke(actor,actor.execution.field0,0x72c,actor,2),99);const table={address:987},seen=[];const override=createNativePetBiorhythmUpdate({invokeNativeBiorhythmVirtual:(...args)=>{seen.push(args);return 42;}});assert.equal(override.invoke(actor,actor.execution.field0,0x410,1,2,3),42);assert.equal(override.invoke(actor,table,0x418,actor,0,25),42);assert.equal(seen.length,2);assert.throws(()=>api.invoke(actor,table,0x418,actor,0,25),/invokeNativeBiorhythmVirtual/);});

test('Trait increase/decrease captures prior value before live setter table and preserves DWORD wrap/clamping',()=>{const table={address:0x5a95bc};for(const [slot,delta,expected]of[[20,70,100],[24,70,0],[20,0x7fffffff,0],[24,-0x80000000,0]]){const t={field0:table,field4:50,field1c:0};createNativePetBiorhythmUpdate({}).traitVirtual(t,table,slot,delta);assert.equal(t.field4,expected);}for(const slot of[20,24]){const changed={},events=[],t={get field4(){events.push('value');return 70;},get field0(){events.push('table');return changed;}};const api=createNativePetBiorhythmUpdate({invokeNativeBiorhythmTraitVirtual(row,captured,method,value){assert.equal(row,t);assert.equal(captured,changed);assert.equal(method,16);assert.equal(value,slot===20?75:65);return 123;}});assert.equal(api.traitVirtual(t,table,slot,5),123);assert.deepEqual(events,['value','table']);}});

test('periodic request keeps countdown and tail publication ordered across suspension and native failure',()=>{for(const fail of[false,true]){const {actor}=fixture();const s=actor.execution;s.field3e40=0;s.flag4a74=7;s.field3d50={field0:{address:0x5bf1ec}};let requests=0;const world={nextUnixTime:()=>101,getNativeNullSprite:()=>null,getShell:()=>({flag2b:0,field274:1}),invokeNativeBiorhythmVirtual:(_a,_t,slot)=>slot===0x908?null:slot===0x72c?50:0,invokeNativeBiorhythmManagerVirtual:()=>{requests++;return(function*(){yield 'save';if(fail)throw {nativeCode:7};})();}};const task=createNativePetBiorhythmUpdate(world).handleBiorhythmsTask(actor);assert.equal(task.next().value,'save');assert.equal(s.field3e40,200);assert.equal(s.field3e3c,1);assert.equal(s.flag4a74,7);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===7);else assert.equal(task.next().done,true);assert.equal(s.flag4a74,fail?7:0);assert.equal(s.field3e3c,1);assert.equal(requests,1);}});

test('expired timer pushes idle event 51 through original PushEvent 4ffd90 on Pet, Cat and Dog tables',async()=>{
 const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');const {NATIVE_AREA_TABLES}=await import('../../web/petz/native-area-construction.js');const {nativePetEventRow}=await import('../../web/petz/native-pet-event-insertion.js');
 for(const address of[0x5b7e28,0x5b88c0,0x5b92d8]){
  const memory=heap(),world={...memory.hostServices,nextUnixTime:()=>101,getNativeNullSprite:()=>null,getShell:()=>({flag2b:0,field274:0}),getNativeGoalRegistry:()=>({field4:69,field0:{68:{flag17:0}}}),invokeNativeBiorhythmManagerVirtual:()=>null};
  const draws=[99,99,0];world.nextRandom=()=>draws.shift()*4;
  const raw=memory.hostServices.allocateNativePetConstruction(9*44),traits=nativePetzInfoTraits(raw);for(const t of traits){t.field0={address:0x5a95bc};t.field4=50;t.field1c=0;}
  const actor=createNativeActorStorage(memory,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
  s.field0={address};s.field4b64={field9b0:{field0:raw},field5bb84:null};s.field3d44={field0:100,field4:30,field14:actor};s.field3e3c=0;s.field3e40=0;s.field3e44=50;s.field3e48=50;s.field3d50={field0:{address:0x5bf1ec},field14:[{field4:68}]};s.field3b64={field0:NATIVE_AREA_TABLES.root};
  const vector=s.field4b48;vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
  const links=memory.hostServices.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(memory,links);for(const n of[0,4,8,12])views.pointers.add(n);const head=views.record(0,16);head.field0={address:0x5a76ac};head.field4=head;head.field8=head;
  const cursor={field130:{field4:0},head};world.resolveReferenceLinkHead=t=>t.head;world.global66a338=cursor;
  createNativePetBiorhythmUpdate(world).handleBiorhythms(actor);
  assert.equal(draws.length,0);assert.equal(vector.field4,1);const row=nativePetEventRow(vector.field0);assert.equal(row.field4,51);assert.equal(row.field18.fieldc,cursor);assert.equal(head.field4,row.field18);assert.equal(s.field3e40,200);
 }
});
