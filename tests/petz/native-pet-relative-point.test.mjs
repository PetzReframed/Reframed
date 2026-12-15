import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function pet(x=10,y=20){return {execution:{field0:{address:0x5b7e28},field140:x-3,field148:x+3,field144:y-4,field14c:y+4,field3b64:null},stateMachine:{field0:{address:0x5b7dc0},field4:0}};}
function special(){const actor=pet(),target=pet();target.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;target.stateMachine.field0=NATIVE_MOUSE_SPRITE_TABLES.state;target.stateMachine.field4=1;
 const area={field0:NATIVE_AREA_TABLES.root},shelf=pet(70,80),head={};head.field4=head;head.field8=head;
 shelf.field130={field4:0};shelf.execution.field3b64=area;shelf.execution.field3c60=null;
 const world={global66ab54:shelf,global66a820:area,global66aacc:pet(90,100),resolveReferenceLinkHead:()=>head,getShell:()=>({field274:0,field30:0})};
 return {actor,target,shelf,head,world};}
test('null and ordinary targets use exact signed midpoint without subtraction',()=>{
 const actor=pet(),target=pet(-30,50),api=createNativePetRelativePoint({global66ab54:null});
 assert.deepEqual(api.getPettingRelativePoint(actor,null),{x:10,y:20});
 assert.deepEqual(api.getPettingRelativePoint(actor,target),{x:-30,y:50});
 actor.execution.field140=2147483647;actor.execution.field148=2147483647;
 assert.equal(api.getPettingRelativePoint(actor,null).x,-1);
});
test('real shelf predicates redirect to global or case and reload shell between tests',()=>{
 const f=special(),api=createNativePetRelativePoint(f.world);
 assert.deepEqual(api.getPettingRelativePoint(f.actor,f.target),{x:90,y:100});
 let reads=0;f.world.getShell=()=>++reads===1?{field274:1,field30:0}:{field274:0,field30:1};
 assert.deepEqual(api.getPettingRelativePoint(f.actor,f.target),{x:70,y:80});assert.equal(reads,2);
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
});
test('native failure in case point destroys linked temporary; normal return retires inline',()=>{
 const f=special();f.world.getShell=()=>({field274:1,field30:1});let saved;
 Object.defineProperty(f.shelf.execution,'field148',{get(){saved=f.head.field4;throw Object.assign(new Error('native'),{nativeCode:9});}});
 assert.throws(()=>createNativePetRelativePoint(f.world).getPettingRelativePoint(f.actor,f.target),e=>e.nativeCode===9);
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);assert.equal(saved.field4,saved);assert.equal(saved.field8,saved);
});
test('foreign owner table requires explicit captured dispatch',()=>{
 const actor=pet();actor.execution.field0={address:123};
 assert.throws(()=>createNativePetRelativePoint({}).getPettingRelativePoint(actor,null),/invokeUnknownNativeRelativePointVirtual/);
});

test('normal case retirement preserves dead temporary storage while unlinking neighbors',()=>{
 const f=special();f.world.getShell=()=>({field274:1,field30:1});let saved;
 Object.defineProperty(f.shelf.execution,'field148',{get(){saved=f.head.field4;return 73;}});
 assert.deepEqual(createNativePetRelativePoint(f.world).getPettingRelativePoint(f.actor,f.target),{x:70,y:80});
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
 assert.equal(saved.field4,f.head);assert.equal(saved.field8,f.head);assert.equal(saved.field0.address,0x5b1524);
});

test('nested point lookups keep each world and live target separate',()=>{
 const a=special(),b=special(),api=createNativePetRelativePoint(a.world);
 b.world.global66aacc=pet(-20,-40);
 a.world.getShell=()=>{
  assert.deepEqual(createNativePetRelativePoint(b.world).getPettingRelativePoint(b.actor,b.target),{x:-20,y:-40});
  assert.deepEqual(createNativePetRelativePoint(a.world).getPettingRelativePoint(a.actor,null),{x:10,y:20});
  return {field274:0};
 };
 assert.deepEqual(api.getPettingRelativePoint(a.actor,a.target),{x:90,y:100});
 a.world.getShell=()=>({field274:1,field30:1});
 assert.deepEqual(createNativePetRelativePoint(a.world).getPettingRelativePoint(a.actor,a.target),{x:70,y:80});
 for(const {head} of [a,b]){
  assert.equal(head.field4,head);
  assert.equal(head.field8,head);
 }
});

test('one dispatcher follows changing actors, target bounds and null targets',()=>{
 const api=createNativePetRelativePoint({global66ab54:null}),actor=pet(),target=pet(-30,50);
 assert.deepEqual(api.getPettingRelativePoint(actor,target),{x:-30,y:50});
 target.execution.field140=70;target.execution.field148=80;
 assert.deepEqual(api.getPettingRelativePoint(actor,target),{x:75,y:50});
 assert.deepEqual(api.getPettingRelativePoint(target,actor),{x:10,y:20});
 assert.deepEqual(api.getPettingRelativePoint(target,null),{x:75,y:50});
});
