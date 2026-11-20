import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalCatnap} from '../../web/petz/native-goal-catnap.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';

// Goal12 CatNap 538cf0..539d93 with hooked Pet/manager virtuals and real
// predicates, candidate vectors, scene/Case traversal and sprite references.
function fixture({status=0,phase=1,brain=0,rolls=[],select=[],peer=0,shelf=0,holderType=0,refuse=0,sceneChildren=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],manager=[];
 const world={...heap.hostServices,getNativeCatNapGoalStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),getShlGlobals:()=>({field30:1}),getPetUpdateBrainValue:(a,b,offset)=>{events.push(['brain',offset]);return brain;},nextRandom:()=>{const r=rolls.shift();assert.notEqual(r,undefined,'unexpected rand');return r<<2;}};
 const make=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(),target=make(),sel=make(),other=make(),s=actor.execution;s.field4b64={field9b0:{}};s.field4900=peer?7:0xffff;
 const caseActor={field130:{field4:0},execution:{field3430:{field10c:0,field110:[],field114:0,flag109:0}}};{const head={};head.field4=head;head.field8=head;heads.set(caseActor,head);}
 world.global66ab54=caseActor;world.global66a820={field10c:0,field110:sceneChildren,field114:sceneChildren.length,flag109:0};
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);
 goal.field34=status;goal.field3c=phase;goal.field44=99;goal.field68=77;goal.field6c=66;goal.field70=55;s.field3d50={field0:{address:0x5bf1ec}};
 world.invokeNativeCatnapGoalManagerVirtual=(a,m,t,slot)=>{manager.push(slot);return slot===0xc?goal:undefined;};
 world.invokeNativeCatnapGoalVirtual=(a,t,slot,...args)=>{const label=x=>x===sel?'sel':x===other?'other':x===actor?'actor':x;
  if(slot===0x8e0){const vector=args[0],count=vector.field4,first=count?heap.readPointer(vector.field0,0):null;events.push([0x8e0,count,label(first)]);const r=select.shift();return r==='first'?first:r==='sel'?sel:r==='other'?other:null;}
  events.push([slot,...args.map(label)]);
  if(slot===0x340)return 'holder';if(slot===0x270)return holderType;if(slot===0x350)return shelf;if(slot===0x4b0)return refuse;if(slot===0x33c)return refuse;};
 return{heap,heads,world,events,manager,actor,target,sel,other,goal,s,api:createNativeGoalCatnap(world)};
}
const run=f=>{const before=f.heap.diagnostics();f.api.execute(f.actor,f.goal);assert.deepEqual(f.heap.diagnostics(),before,'vector and predicates retire');assert.equal(f.heap.stackDiagnostics().frames,0);};
const slots=f=>f.events.filter(e=>e[0]!=='brain').map(e=>e[0]);
const linked=(f,ref,target)=>{assert.equal(ref.fieldc,target);assert.notEqual(ref.field4,ref,'linked into the target ring');};

test('status4 ends through the manager goal; status3 follows the 539d94 phase table',()=>{
 const f=fixture({status:4});run(f);assert.deepEqual(f.manager,[0xc]);assert.equal(f.goal.field34,5);assert.equal(f.goal.flag139,0);
 for(const [phase,next] of [[0,1],[1,3],[2,1],[3,6],[4,3],[5,6],[7,6],[8,1],[9,10],[-1,0]]){const g=fixture({status:3,phase});run(g);assert.equal(g.goal.field3c,next,`phase${phase}`);assert.deepEqual(g.manager,[0xc,0x14]);assert.equal(g.goal.field34,0);}
 const h=fixture({status:3,phase:6});run(h);assert.deepEqual(h.manager,[0xc]);assert.equal(h.goal.field34,5);assert.equal(h.goal.field3c,6);
});
test('phase1 below the 30 biorhythm takes the pick-me-up branch to phase7 and its plan40 setup',()=>{
 const f=fixture({brain:30,rolls:[89],select:['sel']});run(f);
 assert.deepEqual(f.events,[[0x340,'actor'],[0x270,'holder'],['brain',0x160],[0x8e0,0,null],[0x4b0,'sel']]);
 assert.equal(f.goal.field3c,7);assert.deepEqual([f.goal.field44,f.goal.field68,f.goal.field6c,f.goal.field70,f.goal.flagac,f.goal.flag138],[40,0,0,0,0,1]);
 linked(f,f.goal.field8,f.sel);linked(f,f.goal.field40.field8,f.sel);
});
test('phase1 Case branch needs a shelf, a 45 percent roll and an accepting peer before phase8',()=>{
 const f=fixture({brain:0,peer:1,shelf:1,rolls:[0,44],select:['sel','sel']});run(f);
 assert.deepEqual(slots(f),[0x340,0x270,0x8e0,0x350,0x8e0,0x4b0]);assert.equal(f.goal.field3c,8);assert.equal(f.goal.field44,96);linked(f,f.goal.field8,f.sel);
 const g=fixture({brain:0,shelf:1,rolls:[90,45,9],select:['sel','sel','other','sel']});run(g);
 assert.deepEqual(slots(g),[0x340,0x270,0x8e0,0x350,0x8e0,0x8e0,0x8e0,0x33c]);assert.equal(g.goal.field3c,1);assert.equal(g.goal.field44,64);linked(g,g.goal.field8,g.sel);
});
test('phase1 above the biorhythm searches 2:7 then 2:18 only when empty or the 10 percent roll succeeds',()=>{
 const f=fixture({brain:31,rolls:[10],select:['other']});run(f);assert.deepEqual(slots(f),[0x340,0x270,0x8e0,0x33c]);assert.equal(f.goal.field44,64);linked(f,f.goal.field40.field8,f.other);
 const g=fixture({brain:31,select:[null,null,null,null,null,null]});g.world.nextRandom=()=>assert.fail('empty selection draws no RNG');run(g);assert.deepEqual(slots(g),[0x340,0x270,0x8e0,0x8e0,0x350,0x8e0,0x8e0,0x8e0,0x350,0x8e0]);assert.equal(g.goal.field3c,5);
 const h=fixture({brain:31,rolls:[0],select:['other','sel'],refuse:1});run(h);assert.deepEqual(slots(h),[0x340,0x270,0x8e0,0x8e0,0x33c]);assert.equal(h.goal.field3c,1);assert.equal(h.goal.field44,-1);assert.equal(h.goal.field8.fieldc,null);
});
test('phase2 clears the count, searches the Case twice, then the nest predicate and phase5 plan8 fallback',()=>{
 const f=fixture({phase:2,shelf:0,select:[null,null,null,null]});f.goal.field14=f.target;run(f);
 assert.deepEqual(slots(f),[0x340,0x270,0x350,0x8e0,0x8e0,0x8e0,0x350,0x8e0]);assert.equal(f.goal.field3c,5);
 assert.deepEqual([f.goal.field44,f.goal.field68,f.goal.field6c,f.goal.field70],[13,8,0,1]);linked(f,f.goal.field40.field8,f.target);
});
test('phase3 enumerates the actual scene through 0==6, 23>=75 and 8>=75 before the selector',()=>{
 const toy={field130:{field4:0},execution:{field0:{address:0x5b88c0},flag1c8:0,field3430:{flag8:0}}},queried=[];
 const f=fixture({phase:3,sceneChildren:[toy],select:['first']});const thresholds={0:6,23:75,8:75},head={};head.field4=head;head.field8=head;f.heads.set(toy,head);
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,adjective)=>{assert.equal(a,toy);assert.equal(slot,0x18c);queried.push(adjective);return thresholds[adjective];};run(f);
 assert.deepEqual(queried,[0,23,8]);assert.deepEqual(f.events.find(e=>e[0]===0x8e0),[0x8e0,1,toy]);
 assert.equal(f.goal.field3c,3);assert.equal(f.goal.field44,13);assert.equal(f.goal.field68,0);assert.equal(f.goal.field8.fieldc,toy);
});
test('final phases 0 and 6 publish their plans; phase0 clears the goal target',()=>{
 const f=fixture({phase:0});run(f);assert.deepEqual(slots(f),[0x340,0x270,0x3a0]);assert.deepEqual(f.events.at(-1),[0x3a0,-1,666]);
 assert.deepEqual([f.goal.field44,f.goal.field68,f.goal.field6c,f.goal.field70],[13,36,443,0]);assert.equal(f.goal.field8.fieldc,null);
 const g=fixture({phase:6,holderType:1});run(g);assert.deepEqual(slots(g),[0x340,0x270,0x3a0]);assert.deepEqual([g.goal.field44,g.goal.field68,g.goal.field6c,g.goal.field70],[53,455,0,0]);
});
