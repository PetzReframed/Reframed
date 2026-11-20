import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalEatFilter} from '../../web/petz/native-goal-eat-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {nativePetTokenArray} from '../../web/petz/native-pet-manager-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field4900=-1;a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const owner=make(),food=make(),other=make(),cursor=make();
 const ref=()=>{const v=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])v.pointers.add(n);return constructNativeSpriteReference(v.record(0,16));};
 const first=ref(),second=ref(),state={hunger:9,energy:30,special:false,held:false,reachable:true,known:true};
 const world={getShell:()=>({field30:1}),global66acf8:null,global66a338:cursor,getNativeGoalEatFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),
  invokeNativeGoalCandidateOwnerVirtual(a,t,s,...args){events.push([a,s,...args]);if(s===0x47c||s===0x480||s===0x35c||s===0x7f4)return 0;if(s===0x72c)return args[1]===1?state.hunger:state.energy;if(s===0x4e0)return food;if(s===0x18c)return args[0]===12?80:args[0]===7&&state.special?14:0;if(s===0x7f0)return 1;if(s===0x33c)return state.held?cursor:null;if(s===0x798)return state.known;if(s===0x4dc)return state.reachable;if(s===0x2ec)return owner;throw Error(`unexpected ${s.toString(16)}`);},
  evaluateNativeSocialGoalRelationship530b00(p,value,target){assert.equal(p,owner);assert.equal(value.field4,100);assert.equal(value.field8,100);assert.equal(target.fieldc,food);events.push('relationship');return 99;},
 };
 const links=createNativeReferenceLink(world),out={field0:-7},v28={field0:12},descriptor={flag19:0,flag1a:0,flag1b:0};owner.execution.field3d50={field0:{address:0x5bf1ec},field14:[{field4:8}]};
 return{heap,world,owner,food,other,heads,first,second,state,events,out,v28,links,run:(mode=1,priority=3)=>createNativeGoalEatFilter(world).filter(descriptor,owner,mode,priority,out,first,second,v28,{},{} )};
}
test('automatic food selection retains real owning reference and urgent hunger gives priority99 weight500',()=>{
 const f=fixture();assert.equal(f.run(),500);assert.equal(f.out.field0,99);assert.equal(f.first.fieldc,f.food);assert.equal(f.second.fieldc,null);assert.equal(f.heads.get(f.food).field4,f.first);assert.equal(f.first.field4,f.heads.get(f.food));assert.equal(f.v28.field0,12);assert.ok(!f.events.includes('relationship'));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('supplied food affinity contributes one third before urgent multiplier; temporary references retire',()=>{
 const f=fixture();f.links.assign(f.first,f.food);f.links.assign(f.second,f.other);assert.equal(f.run(),830);assert.equal(f.second.fieldc,f.other);assert.equal(f.heads.get(f.food).field4,f.first);assert.equal(f.first.field4,f.heads.get(f.food));assert.equal(f.events.filter(x=>x==='relationship').length,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('hunger, energy, special food and held-food boundaries choose source priority tiers',()=>{
 for(const [hunger,energy,special,held,priority,weight]of[[9,11,false,false,99,500],[10,11,false,false,75,50],[9,10,false,false,75,50],[9,11,true,false,75,50],[94,30,false,true,98,500],[95,30,false,true,-7,0]]){
  const f=fixture();Object.assign(f.state,{hunger,energy,special,held,known:false});assert.equal(f.run(),weight);assert.equal(f.out.field0,priority);
 }
 const f=fixture();Object.assign(f.state,{hunger:19,known:false,reachable:false});assert.equal(f.run(),50);assert.equal(f.out.field0,75);f.state.hunger=20;f.out.field0=-7;assert.equal(f.run(),0);assert.equal(f.out.field0,-7);
});
test('known food permits only exact priority switch cases and preserves current eating goal',()=>{
 for(const priority of[2,3,4,5,6,18,19,20,21,22]){const f=fixture();f.state.hunger=50;f.owner.execution.field3d50.field14[0]={field4:7,field8:{fieldc:f.food}};const allowed=[3,5,6,19,21].includes(priority);assert.equal(f.run(1,priority),allowed?50:0);assert.equal(f.out.field0,allowed?75:-7);}
});
test('raw canonical GoalManager storage preserves the current eating target through its embedded reference',()=>{
 const f=fixture(),raw=f.heap.hostServices.allocateNativePetConstruction(10*0x140),goals=nativePetTokenArray(raw,'goal');
 goals[0].field4=7;constructNativeSpriteReference(goals[0].field8);f.links.assign(goals[0].field8,f.food);f.owner.execution.field3d50.field14=raw;f.state.hunger=50;
 assert.equal(f.run(),50);assert.equal(f.out.field0,75);assert.equal(goals[0].field8.fieldc,f.food);
});
test('secondary and first target reads follow the null singleton getter in native order',()=>{
 const f=fixture();f.links.assign(f.second,f.other);delete f.world.global66acf8;let calls=0;
 f.world.getNativeNullSprite=()=>{calls++;if(calls===1)f.links.assign(f.second,null);return null;};
 assert.equal(f.run(),500);assert.equal(calls,2);assert.equal(f.second.fieldc,null);
 const g=fixture();g.links.assign(g.second,g.other);delete g.world.global66acf8;let reads=0;
 g.world.getNativeNullSprite=()=>{if(++reads===2)g.links.assign(g.first,null);return null;};
 assert.equal(g.run(),0);assert.equal(reads,2);assert.equal(g.out.field0,-7);assert.equal(g.first.fieldc,null);assert.equal(g.second.fieldc,g.other);
});
test('mode2 rejects after age gates and before food search, retaining borrowed references',()=>{
 const f=fixture();f.links.assign(f.first,f.food);assert.equal(f.run(2),0);assert.deepEqual(f.events.map(x=>x[1]),[0x47c,0x480]);assert.equal(f.first.fieldc,f.food);assert.equal(f.out.field0,-7);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native scoring failure unwinds temporary owning references and leaves caller references intact',()=>{
 const f=fixture();f.links.assign(f.first,f.food);f.world.evaluateNativeSocialGoalRelationship530b00=()=>{throw Object.assign(Error('native scoring'),{nativeCode:2});};assert.throws(()=>f.run(),/native scoring/);assert.equal(f.first.fieldc,f.food);assert.equal(f.heads.get(f.food).field4,f.first);assert.equal(f.first.field4,f.heads.get(f.food));assert.equal(f.out.field0,-7);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('pet +4dc reaches MeetFoodFinickinessRequirement (4fea20) without a captured owner hook',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),pet=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};
 const frames=[],world={getNativePetFoodPreferenceStackBytes:n=>{frames.push(n);return new Uint8Array(n);},invokeUnknownNativeGoalCandidateOwnerVirtual:()=>{throw Error('unrouted');}};
 assert.equal(createNativeGoalEatFilter(world).child(pet,0x4dc,null),false);assert.deepEqual(frames,[160]);assert.equal(heap.stackDiagnostics().frames,0);
});
