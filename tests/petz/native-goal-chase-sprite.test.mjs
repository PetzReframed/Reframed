import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// GoalChaseSprite53a420..53a571 (table5be330): Plan15, both target references, +68 target type.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owner={execution:{field0:{address:0x5b88c0}}},targets=()=>{const head={};head.field4=head;head.field8=head;return{field130:{field4:0},head};},target=targets(),empty=targets(),calls=[],world={...heap.hostServices,global66acf8:empty,resolveReferenceLinkHead:t=>t.head,getNativeGoalRegistry:()=>({field0:Array.from({length:15},(_,i)=>i===14?{field0:{address:0x5be330}}:null),field4:15}),callNativePetGoalOwnerVirtual:(o,slot,...args)=>{if(slot===0x454)return args[0];calls.push([slot,...args.map(x=>x===target?'T':x===empty?'E':x)]);return world.answers?.[slot]??0;},callNativePetManagerVirtual:(m,slot,...args)=>{calls.push(['m',slot]);return slot===0xc?world.current:undefined;}},raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);owner.execution.field3d50={field0:{address:0x1}};createNativeGoalTokens(owner,world).constructGoal(token);links.assign(token.field18,target);const api=createNativePetGoalDispatch(world);return{heap,world,owner,target,empty,token,links,calls,run:()=>api.dispatchGoal(owner,14,token)};}
test('status0 publishes Plan15, copies the target into both references and stores the +26c type byte',()=>{
 const f=fixture();f.world.answers={0x26c:0x101};f.run();assert.equal(f.token.field44,15);assert.equal(f.token.flag139,1);assert.equal(f.token.field40.field14,f.target);assert.equal(f.token.field14,f.target);assert.equal(f.token.field68,1);
 assert.deepEqual(f.calls.filter(c=>c[0]===0x26c),[[0x26c,'T']]);createNativePetGoalNotification(f.world).destroyGoal(f.token);assert.equal(f.target.head.field4,f.target.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('an Empty goal target keeps both references and still reads +26c of the existing goal reference',()=>{
 const f=fixture();f.links.assign(f.token.field18,f.empty);f.run();assert.equal(f.token.field44,15);assert.notEqual(f.token.field14,f.empty);assert.equal(f.token.field68,0);
});
test('status3 finishes with5; status4 finishes on +358/+364 or after three retries, otherwise clears +3c and reruns the manager',()=>{
 const f=fixture();f.token.field34=3;f.run();assert.equal(f.token.field34,5);
 for(const slot of[0x358,0x364]){const g=fixture();g.token.field34=4;g.world.answers={[slot]:1};g.run();assert.equal(g.token.field34,5);}
 const h=fixture(),current={field34:9};h.world.current=current;h.token.field34=4;h.token.field3c=2;h.run();assert.equal(h.token.field134,1);assert.equal(current.field34,0);assert.equal(h.token.field3c,0);assert.deepEqual(h.calls.filter(c=>c[0]==='m'),[['m',0xc],['m',0x14]]);
 const k=fixture();k.token.field34=4;k.token.field134=3;k.run();assert.equal(k.token.field34,5);assert.equal(k.token.field134,4);
 const n=fixture();n.token.field34=2;n.token.field44=99;n.run();assert.equal(n.token.field34,2);assert.equal(n.token.field44,99);
});
