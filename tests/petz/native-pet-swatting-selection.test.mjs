import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetSwattingSelection} from '../../web/petz/native-pet-swatting-selection.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativePetSwattingSelectionStackBytes:(_a,n)=>new Uint8Array(n)},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b7e28};return{heap,world,actor,api:createNativePetSwattingSelection(world)};}
test('height selection preserves strict cutoffs, all eight results and alignment output aliases',()=>{
 const f=fixture(),target=f.world.allocateNativePetConstruction(4);f.actor.execution.field3e04=100;
 for(const [height,x,mode,want]of[[81,0,0,8],[80,0,0,7],[46,0,0,7],[45,0,0,6],[31,0,0,6],[30,1,1,4],[30,-41,1,5],[30,-40,1,3],[30,1,0,3],[20,0,0,2],[-20,0,0,1],[-19,0,0,2]]){
  f.world.invokeNativePetSwattingSelectionVirtual=(a,t,slot,...args)=>{assert.equal(slot,0x3d4);assert.equal(args[0],7);assert.equal(args[2],target);assert.equal(args[4].field0,f.heap.token(target)|0);Object.assign(args[5],{field0:x,field4:-height});args[4].field0=mode;};
  assert.equal(f.api.invoke(f.actor,f.actor.execution.field0,0x618,target,7),want);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('distance selects live paw, rounds signed wrapped squared distance, and honors half-open target bounds',()=>{
 const f=fixture();let point=[0,0],target=[3,4],rect=[10,10,20,20],paw=0;f.actor.execution.field4b1c=f.actor;
 f.world.invokeNativePetSwattingSelectionVirtual=(a,t,slot,...args)=>{if(slot===0xe8)return args[0];if(slot===0xf8){paw=args[1];Object.assign(args[0],{field0:point[0],field4:point[1]});return;}if(slot===0x318){Object.assign(args[0],{field0:target[0],field4:target[1]});return;}if(slot===0x328){Object.assign(args[0],Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,rect[i]])));return args[0];}if(slot===0x350)return 0;throw Error(String(slot));};
 assert.equal(f.api.invoke(f.actor,null,0x614),5);assert.equal(paw,6);f.actor.execution.field4940=1;target=[2,2];assert.equal(f.api.invoke(f.actor,null,0x614),3);assert.equal(paw,7);
 point=[10,10];assert.equal(f.api.invoke(f.actor,null,0x614),0);point=[20,10];assert.notEqual(f.api.invoke(f.actor,null,0x614),0);point=[0,0];target=[50000,0];assert.equal(f.api.invoke(f.actor,null,0x614),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Case overlap returns1000 and releases both intrusive references, including native failure',()=>{
 for(const fail of [false,true]){const f=fixture(),head={field0:{address:0x5a76d0}},selected={field130:{field4:0},execution:{field0:{address:44}}};head.field4=head;head.field8=head;f.world.global66ab54=selected;f.world.resolveReferenceLinkHead=()=>head;
 f.world.invokeNativePetSwattingSelectionVirtual=(a,t,slot,...args)=>{if(slot===0xe8)return args[0];if(slot===0xf8||slot===0x318){Object.assign(args[0],{field0:5,field4:5});return;}if(slot===0x328)return{field0:20,field4:20,field8:30,fieldc:30};if(slot===0x350)return 1;if(slot===0x1b8){assert.notEqual(head.field4,head);return 1;}if(slot===0x28){assert.notEqual(head.field4,head);if(fail)throw{nativeCode:4};return{field0:0,field4:0,field8:10,fieldc:10};}throw Error(String(slot));};
 if(fail)assert.throws(()=>f.api.invoke(f.actor,null,0x614),e=>e.nativeCode===4);else assert.equal(f.api.invoke(f.actor,null,0x614),1000);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
