import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeEnchantedBoxGoalFilter} from '../../web/petz/native-enchanted-box-goal-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {nativeEnchantedBoxTables} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inv} from '../../web/petz/native-enchanted-box-resource-inventory.js';
// MusicBox goal filter (Enchanted Box.toy 2610..2a39) with hooked Pet virtuals.
function fixture({ready=1,infant=0,gate=0,targetReady=1,blocked=0,kind=0x11,second=null,history=[],priority=4,draws=[396],attitude=90}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),calls=[];
 const make=table=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0=table;a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;};
 const box=nativeEnchantedBoxTables({container:inv[0].container,sha256:inv[0].sha256}).root,pet=make({address:0x5b88c0}),toy=make(box),empty=make({address:0x5bbe20}),cursor=make({address:0x5bbe20});
 toy.execution.field3ac4=0;toy.execution.field3acc=kind;pet.execution.field4900=-1;pet.execution.field3d50={field168:history,field16c:history.length};
 const world={...heap.hostServices,global66acf8:empty,global66a338:cursor,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>({field30:1}),nextUnixTime:()=>1000,nextRandom:()=>draws.shift()??0,
  evaluateNativeSocialGoalRelationship530b00:(p,data,peer)=>{calls.push(['attitude',data.field4,data.field8,peer.fieldc===toy]);return attitude;},
  invokeNativeMusicBoxGoalFilterVirtual:(a,t,slot,...args)=>{calls.push([slot]);return {0x47c:infant,0x480:0,0x7e8:ready,0x35c:gate,0x7f0:targetReady,0x7f4:blocked,0x2ec:{}}[slot];}};
 const links=createNativeReferenceLink(world),ref=target=>{const r=constructNativeSpriteReference({});if(target)links.assign(r,target);return r;};
 const first=ref(toy),secondRef=ref(second==='cursor'?cursor:second==='other'?make({address:0x5b92d8}):null),out={field0:0};
 const descriptor={flag19:0,flag1a:0,flag1b:0,field20:77};
 return{api:createNativeEnchantedBoxGoalFilter(world),descriptor,pet,toy,empty,cursor,first,second:secondRef,out,calls,priority,run(){return this.api.filter(descriptor,pet,0,priority,out,first,secondRef);}};
}
test('scores 1000 + attitude/3 with DataValue(100,100) and assigns an empty second target to Empty',()=>{
 const f=fixture();assert.equal(f.run(),1030);assert.equal(f.out.field0,0x62);assert.equal(f.second.fieldc,f.empty);assert.ok(f.calls.some(c=>c[0]==='attitude'&&c[1]===100&&c[2]===100&&c[3]));
});
test('rejects non-music-box targets, failing readiness, gated targets and infants',()=>{
 assert.equal(fixture({kind:3}).run(),0);assert.equal(fixture({ready:0}).run(),0);assert.equal(fixture({gate:1}).run(),0);assert.equal(fixture({targetReady:0}).run(),0);assert.equal(fixture({blocked:1}).run(),0);assert.equal(fixture({infant:1}).run(),0);
});
test('second target other than Empty or cursor rejects; cursor skips history unless priority19',()=>{
 assert.equal(fixture({second:'other'}).run(),0);
 const recent=[{field4:77,field8:990}];
 assert.equal(fixture({second:'cursor',history:recent,draws:[0]}).run(),1030);
 assert.equal(fixture({second:'cursor',history:recent,priority:0x13,draws:[0]}).run(),0);
});
test('recent history refuses on a 95% roll; priorities outside the set give 0x19',()=>{
 const recent=[{field4:77,field8:990}];
 assert.equal(fixture({history:recent,draws:[0]}).run(),0);
 const f=fixture({history:recent,draws:[(95<<2)],priority:9});assert.equal(f.run(),1030);assert.equal(f.out.field0,0x19);
 assert.equal(fixture({history:[{field4:77,field8:900}],draws:[0]}).run(),1030);
});
