import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoUpdatePhases} from '../../web/petz/native-alpo-update-phases.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.hostServices.allocateNativePetConstruction(0x4be4),actor=createNativeActorStorage(heap,raw,'pet'),s=actor.execution;
 s.field0={address:0x5b5510};s.field3c38=null;s.field3c58=null;s.flag3667=0;
 for(const offset of [0x3c3c,0x3c4c])constructNativeSpriteReference(s[`field${offset.toString(16)}`]);
 const events=[],world={...heap.hostServices},api=createNativeAlpoUpdatePhases(actor,world,(host,slot)=>{assert.equal(host,s.field3430);events.push(['base',slot]);});
 return {heap,actor,s,events,world,api};
}
test('generic input performs actual child phase and clears owning history before disabled interaction exit',()=>{
 const f=fixture(),before=f.heap.diagnostics();f.api.runInputPhase();
 assert.deepEqual(f.events,[['base',0]]);assert.equal(f.s.field3c3c.fieldc,null);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('pending holder is transferred then detached through real intrusive heap records',()=>{
 const f=fixture(),target={field130:{field4:0}},head={};head.field4=head;head.field8=head;
 f.world.resolveReferenceLinkHead=()=>head;f.s.field3c58=target;
 f.api.runInputPhase();assert.equal(f.s.field3c3c.fieldc,target);assert.equal(f.s.field3c4c.fieldc,null);
 assert.equal(head.field4,f.s.field3c3c);assert.equal(head.field8,f.s.field3c3c);
});
test('disabled hover gates still execute both live button virtuals, with callback-mutated attachment',()=>{
 const f=fixture(),scene={field10c:3};f.s.flag3667=1;f.s.field3b64=null;
 f.world.global66a338={};f.world.invokeNativeAlpoInputVirtual=(owner,table,slot,...args)=>{
  assert.equal(owner,f.actor);f.events.push([slot,...args]);
  if(slot===0x21c)return {};
  if(slot===0x1d0){f.s.field3b64=scene;return 1;}
  if(slot===0x198){scene.field10c=2;return;}
  if(slot===0x1d4)return 1;
  assert.fail(`Unexpected ${slot.toString(16)}`);
 };
 f.api.runInputPhase();assert.deepEqual(f.events,[['base',0],[0x21c],[0x1d0],[0x198,0],[0x1d4]]);
});
test('native exceptions free the original empty vector and stack; contract failures retain the reached prefix',()=>{
 for(const native of [false,true]){
  const f=fixture(),before=f.heap.diagnostics().heapAllocations;f.s.flag3667=1;
  f.world.invokeNativeAlpoInputVirtual=()=>{throw Object.assign(Error('child'),native?{nativeCode:9}:{});};
  assert.throws(()=>f.api.runInputPhase(),/child/);
  assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.heap.diagnostics().heapAllocations,before+(native?0:1));
 }
});


test('cursor release clamps real double speed and captures Host table before reloading cursor',()=>{
 const f=fixture(),cursor={field130:{field4:0}},head={};head.field4=head;head.field8=head;
 f.world.resolveReferenceLinkHead=()=>head;f.s.field3c38=cursor;f.s.flag3667=1;
 f.world.global66a338=cursor;f.world.global663238={};
 f.world.getShlGlobals=()=>({flag2da:0,field2f8:13,field2fc:28,field300:3,field304:8});
 f.world.setNativeAlpoInputCursor=(manager,id)=>{assert.equal(manager,f.world.global663238);assert.equal(id,0);};
 const target={execution:{field0:{},field3430:{field0:{}}}},hostTable=target.execution.field3430.field0;
 const bytes=f.heap.bytes(f.actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 f.world.invokeNativeAlpoInputVirtual=(owner,table,slot,...args)=>{
  if(slot===0x21c)return cursor;
  if(slot===0x220){assert.deepEqual(args,[null,0]);return;}
  if(slot===0x298){assert.deepEqual(args.slice(1),[10,20]);data.setFloat64(0x3bd0,0.25,true);return;}
  if(slot===0x1bc){assert.equal(owner,target);return 0;}
  if(slot===0x1a4)return 2;
  if(slot===0x1d0||slot===0x1d4)return 0;
  assert.fail(`Unexpected ${slot.toString(16)}`);
 };
 f.world.enumerateNativeAlpoInputDropTargets=(scene,vector,predicate,flags,excluded)=>{
  assert.equal(data.getFloat64(0x3bd0,true),0);assert.equal(predicate.fieldc,0);assert.equal(flags,4);assert.equal(excluded,0);
  f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(4);
  f.heap.writePointer(vector.field0,0,target);vector.field4=1;vector.field8=1;
 };
 f.world.invokeNativeAlpoInputHostVirtual=(host,table,slot,...args)=>{
  assert.equal(host,target.execution.field3430);assert.equal(table,hostTable);assert.equal(slot,0x14);assert.deepEqual(args,[f.actor,cursor]);
 };
 f.api.runInputPhase();assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('hover reads actual byte-backed RECT edges and reloads the owner table after press callback',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(16),rect=createNativeHeapRecordViews(f.heap,raw).record(0,16);
 Object.assign(rect,{field0:10,field4:20,field8:40,fieldc:50});f.s.flag3667=1;f.s.field3b64=null;
 const mouse={field2f8:15,field2fc:25,flag2d0:1,flag2d1:0},newTable={address:0x123456};
 f.world.getShlGlobals=()=>mouse;f.world.global66a088={fieldc:null};f.world.global66a098={fieldc:null};f.world.global66a338={};
 const events=[];f.world.invokeNativeAlpoInputVirtual=(owner,table,slot)=>{
  events.push(slot);
  if(slot===0x21c)return null;
  if(slot===0x28)return rect;
  if(slot===0x194){f.s.field0=newTable;mouse.field2f8=100;return;}
  if(slot===0x228){assert.equal(table,newTable);return rect;}
  if(slot===0x1d0||slot===0x1d4)return 0;
  assert.fail(`Unexpected ${slot.toString(16)}`);
 };
 f.api.runInputPhase();assert.deepEqual(events,[0x21c,0x28,0x194,0x228,0x1d0,0x1d4]);
});


test('cursor release defaults to real empty scene drop query and frees owned snapshots',()=>{
 const f=fixture(),cursor={field130:{field4:0}},head={};head.field4=head;head.field8=head;f.world.resolveReferenceLinkHead=()=>head;f.s.field3c38=cursor;f.s.flag3667=1;f.s.field3b64={field114:0,field10c:3};
 f.world.global66a338=cursor;f.world.global663238={};f.world.getShlGlobals=()=>({flag2da:0,field2f8:1,field2fc:2,field300:1,field304:2});f.world.setNativeAlpoInputCursor=()=>{};
 const b=f.heap.bytes(f.actor),d=new DataView(b.buffer,b.byteOffset,b.length);f.world.invokeNativeAlpoInputVirtual=(_a,_t,slot)=>{if(slot===0x21c)return cursor;if(slot===0x220)return;if(slot===0x298){d.setFloat64(0x3bd0,0,true);return;}if(slot===0x1d0||slot===0x1d4)return 0;assert.fail(slot.toString(16));};
 const before=f.heap.diagnostics();f.api.runInputPhase();assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
