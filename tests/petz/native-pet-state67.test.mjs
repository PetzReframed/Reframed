import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState67} from '../../web/petz/native-pet-state67.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// State67 578240 (suckle): mother links, Ballz456ff0 omission bytes, the
// sprintf-address +308 that always ends the state with4, and the script branches.
function fixture({infant=0,amount=0x66b360,pop=0,mask=0,draws=[],shell30=1,species=1,caseZ=1,trait=40,happiness=99}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const pet=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};a.head={};a.head.field4=a.head;a.head.field8=a.head;const model=heap.hostServices.allocateNativePetConstruction(0x3700);a.execution.field3080={fieldc:{field184:model}};a.model=model;return a;};
 const actor=pet(),mother=pet(),s=actor.execution,manager={field0:{address:0x5bf1ec}};
 constructNativeSpriteReference(s.field4a80);constructNativeSpriteReference(mother.execution.field3b7c);
 s.field4b1c=mother;s.field3d50=manager;s.field3e04=40;s.field3e08=-12;s.field4b30=0;
 const cursor={execution:{field3694:0x1fffe}},label=x=>x===actor?'A':x===mother?'M':x===cursor?'C':Array.isArray(x)?x:typeof x==='object'&&x?'obj':x;
 const world={resolveReferenceLinkHead:t=>t.head,global66a338:cursor,getShell:()=>({field30:shell30}),nextRandom:()=>draws.length?draws.shift():0,
  callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',slot,phase]),
  invokeNativeState67Virtual:(a,t,slot,...args)=>{events.push([a===mother?'mother':'own',slot,...args.map(label)]);
   if(slot===0xe8)return 7;if(slot===0x47c)return infant;if(slot===0x308)return amount;if(slot===0x18c)return species;if(slot===0x330)return caseZ;
   if(slot===0x4a0){args[0].field0=mask;return pop;}if(slot===0x72c)return happiness;if(slot===0x414)return trait;}};
 const omitted=(a,ball)=>heap.bytes(a.model,0x35cc+ball,1)[0];
 createNativeReferenceLink(world).assign(s.field4a80,mother); // as an earlier entry left it
 return{heap,actor,mother,s,events,world,omitted,api:createNativePetState67(world)};
}
test('entry links the mother, hides the infant ball and her ball3, then gazes at the cursor and requests the suckle action',()=>{
 for(const infant of[0,1]){const g=fixture({infant});g.actor.stateMachine.field8=68;g.api.execute(g.actor,1,0);const gm=g.mother.execution;assert.equal(g.s.field4a8c,g.mother);
  assert.deepEqual([gm.field3ca0,gm.field3ca4,gm.field3b8c,g.s.field4b68],[g.actor,3,2,0]);assert.equal(gm.field3b7c.fieldc,g.actor);
  assert.deepEqual([g.omitted(g.actor,7),g.omitted(g.mother,3)],[1,1]);
  assert.deepEqual(g.events.slice(0,4),[['own',0xe8,0x13],['own',0x6c0,'C'],['own',0x47c],['own',0x8b8,infant?0x1af:0x118]]);}
});
test('exit clears the mother links and shows both balls unless State68 is pending',()=>{
 for(const pending of[67,68]){const f=fixture({infant:1});f.api.execute(f.actor,1,0);f.events.length=0;f.actor.stateMachine.field8=pending;f.api.execute(f.actor,0,1);
  const m=f.mother.execution;assert.deepEqual([m.field3ca0,m.field3ca4,m.field3b8c],[null,0,-1]);assert.equal(m.field3b7c.fieldc,null);
  const shown=pending!==68;assert.deepEqual([f.omitted(f.actor,7),f.omitted(f.mother,3)],shown?[0,0]:[1,1]);
  assert.deepEqual(f.events.map(e=>e.slice(0,2)),[...(shown?[['mother',0x2a8],['own',0xe8]]:[]),['own',0x47c],['own',0x3bc]]);}
});
test('native +308 is the sprintf buffer address: a non-infant gets the nursing setup, then every update ends with4',()=>{
 assert.equal(createNativePetState67({}).invoke(fixture().mother,{address:0x5b88c0},0x308,{}),0x66b360);
 const f=fixture();f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.map(e=>e[0]==='end'?e:e.slice(0,3)),[['mother',0x308,'A'],['own',0x47c],['own',0x84,1],['own',0x90,[0x40000061,-2,40,-12,3,0x40000063]],['own',0x8b8,0x119],['own',0x90,[0x40000061,0,0,0,0,0x40000063]],['mother',0x2a8,0],['end',0x5c,4]]);
 assert.equal(f.s.field4b30,0x119);assert.equal(f.actor.fudgers['0x1e0'].field8!==undefined,true);
 const infant=fixture({infant:1});infant.api.execute(infant.actor,0,0);assert.deepEqual(infant.events.map(e=>e.slice(0,2)),[['mother',0x308],['own',0x47c],['end',0x5c]]);
});
test('with a small +308 the script branch counts suckles, nudges the mother every tenth and weans after ten',()=>{
 const f=fixture({amount:10,pop:0,mask:1,draws:[0,0,0]});f.s.field4b30=0x119;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['mother',0x308],['own',0x47c],['own',0x18c],['own',0x330],['own',0x330],['own',0x4a0],['own',0x4d8],['own',0x72c],['own',0x414],['own',0x3bc],['own',0x47c],['own',0x8b8],['own',0x4a0]]);
 assert.equal(f.s.field4b68,1);
 const w=fixture({amount:10,mask:1,draws:[0,0,0]});w.s.field4b30=0x119;w.s.field4b68=10;w.api.execute(w.actor,0,0);assert.deepEqual(w.events.at(-1),['end',0x5c,3]);assert.equal(w.s.field4b68,11);
 const n=fixture({amount:10,mask:1,draws:[396,396]});n.s.field4b30=0x119;n.s.field4b68=3;n.world.nextRandom=()=>396;n.api.execute(n.actor,0,0);assert.ok(n.events.some(e=>e[1]===0x3b8));assert.ok(!n.events.some(e=>e[1]===0x4d8));
});

// State68 5787b0: the cat keeps drinking from the bottle in her mouth.
test('State68 entry restarts the suckle count, links the bottle, hides both balls, plays 0x11a and runs the update',()=>{
 const f=fixture({caseZ:0,pop:1});f.s.field4a8c=f.mother;f.s.field4b68=9;f.api.execute68(f.actor,1,0);const m=f.mother.execution;
 assert.deepEqual([m.field3ca0,m.field3ca4,f.s.field4b68],[f.actor,3,0]);assert.deepEqual([f.omitted(f.actor,7),f.omitted(f.mother,3)],[1,1]);
 assert.deepEqual(f.events,[['own',0x3ac],['own',0xe8,0x13],['mother',0x2a8,0,-1],['own',0x8b8,0x11a],['own',0x330,'M'],['own',0x4a0,'obj']]);
});
test('State68 exit drops the bottle, shows both balls and clears the drinking pet',()=>{
 const f=fixture();f.s.field4a8c=f.mother;f.api.execute68(f.actor,1,0);f.events.length=0;f.api.execute68(f.actor,0,1);const m=f.mother.execution;
 assert.deepEqual([m.field3ca0,m.field3ca4],[null,0]);assert.deepEqual([f.omitted(f.actor,7),f.omitted(f.mother,3)],[0,0]);
 assert.deepEqual(f.events,[['own',0x3a0,-1,0x29a],['own',0xe8,0x13],['mother',0x2a8,5,-1]]);
});
test('State68 ends with4 once the cursor holds the bottle again',()=>{
 const f=fixture({caseZ:1});f.s.field4a8c=f.mother;f.api.execute68(f.actor,0,0);
 assert.deepEqual(f.events,[['own',0x330,'M'],['own',0x84,1,5],['end',0x5c,4]]);
});
test('State68 completed scripts: Pet+4d8 every tenth, the State67 weaning roll, then 0x11a without the infant test',()=>{
 // Not finished: nothing after the pop.
 const idle=fixture({caseZ:0,pop:0,mask:0});idle.s.field4a8c=idle.mother;idle.api.execute68(idle.actor,0,0);assert.deepEqual(idle.events.map(e=>e[1]),[0x330,0x4a0]);
 // First completed script: +4d8, full (99) and trait 40 -> limit 20; draw 0 weans but the count is only 1.
 const f=fixture({caseZ:0,mask:1,draws:[0,80*4]});f.s.field4a8c=f.mother;f.api.execute68(f.actor,0,0);
 assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['own',0x330],['own',0x4a0],['own',0x4d8],['own',0x72c],['own',0x414],['own',0x3b8],['own',0x8b8],['own',0x4a0]]);
 assert.equal(f.s.field4b68,1);assert.deepEqual(f.events.find(e=>e[1]===0x8b8),['own',0x8b8,0x11a]);
 // A weaned cat past ten scripts ends with3; a low second draw picks +3bc.
 const g=fixture({caseZ:0,mask:1,draws:[0]});g.s.field4a8c=g.mother;g.s.field4b68=11;g.api.execute68(g.actor,0,0);assert.deepEqual(g.events.at(-1),['end',0x5c,3]);
 const h=fixture({caseZ:0,mask:1,happiness:50,draws:[19*4]});h.s.field4a8c=h.mother;h.s.field4b68=3;h.api.execute68(h.actor,0,0);assert.ok(h.events.some(e=>e[1]===0x3bc));assert.ok(!h.events.some(e=>e[1]===0x4d8));
});
