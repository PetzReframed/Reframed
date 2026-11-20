import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// Goal batch2 executes (bodies pinned in test_native_goal_batch_2.py). Owner and
// manager virtuals are recorded through hooks; references are real links.
function fixture(table,{returns={},random=[],field330c=null}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],draws=[...random];
 const sprite=name=>{const head={};head.field4=head;head.field8=head;return{name,field130:{field4:0},head};};
 const target=sprite('target'),peer=sprite('peer'),empty=sprite('empty'),cursor=sprite('cursor'),current={field4:0,field28:0,field34:7};
 const owner={execution:{field0:{address:0x5b88c0},field330c,field3e04:41,field3d50:{field0:{address:0x5bf1ec},field14:[current]},field4b64:{field9b0:{}}}};
 target.execution={field3d50:{field0:{address:0x5bf1ec},field14:[current]}};
 const world={...heap.hostServices,global66acf8:empty,global66a338:cursor,resolveReferenceLinkHead:t=>t.head,getShell:()=>({field30:returns.shell30??1}),
  nextRandom:()=>{assert.ok(draws.length,'unexpected RNG draw');return draws.shift();},getPetUpdateBrainValue:()=>returns.age??0,
  getNativeGoalRegistry:()=>({field0:Array.from({length:8},(_,i)=>i===7?{field0:{address:table}}:null),field4:8}),
  callNativePetGoalOwnerVirtual:(a,slot,...args)=>{const role=a===owner?'own':a===peer?'peer':'other',value=returns[slot];calls.push([role,slot,...args.map(x=>x===target?'T':x===peer?'P':x===owner?'O':x)]);return typeof value==='function'?value(role):value??0;},
  callNativePetManagerVirtual:(m,slot,...args)=>{calls.push(['manager',slot]);return slot===0xc?m.field14[0]:undefined;}};
 const raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(owner,world).constructGoal(token);links.assign(token.field8,target);links.assign(token.field18,peer);
 Object.assign(token,{field28:11,field2c:22,field3c:0,field134:0,field44:-1,field68:-9,field6c:-9,field70:-9,flag138:9,flag139:9});
 const api=createNativePetGoalDispatch(world);
 return{token,current,calls,draws,target,peer,empty,cursor,owner,run:(status=0)=>{token.field34=status;return api.dispatchGoal(owner,7,token);}};
}
const view=f=>[f.token.flag139,f.token.flag138,f.token.field44,f.token.field68,f.token.field6c,f.token.field34];
test('comfortPet: exactly one side of the +920 pairing publishes Plan19 with +68; both or neither finish with5',()=>{
 for(const [mine,theirs,result]of[[1,0,[1,1,19,1,-9,0]],[0,1,[1,1,19,0,-9,0]],[1,1,[1,1,19,-9,-9,5]],[0,0,[1,1,19,-9,-9,5]]]){
  const f=fixture(0x5be2cc,{returns:{0x920:role=>role==='own'?mine:theirs}});f.peer.execution={field0:{address:0x5b92d8}};f.run();
  assert.deepEqual(view(f),result);assert.deepEqual(f.calls.map(c=>[c[0],c[1],c[2]]),[['own',0x920,'P'],['peer',0x920,'O']]);
 }
});
test('mothering, motheringGroom and actNeglected publish their plans with real plan references',()=>{
 const m=fixture(0x5be664,{random:[60<<2]});m.run();assert.deepEqual(view(m),[0,1,54,-2,432,0]);assert.equal(m.token.field40.field14===m.peer||m.token.field40.field24===m.peer,true);
 const n=fixture(0x5be664,{random:[49<<2]});n.run();assert.equal(n.token.field68,0);
 const g=fixture(0x5be678);g.run();assert.deepEqual(view(g),[0,1,54,-2,433,0]);
 const a=fixture(0x5be448);a.run();assert.deepEqual(view(a),[0,1,0,-9,-9,0]);assert.equal(a.token.field40.field14,a.cursor);
});
test('jumpThroughHoop needs +330; nipAtPet approaches then publishes Plan60',()=>{
 const blocked=fixture(0x5be59c);blocked.run();assert.equal(blocked.token.field34,5);
 const open=fixture(0x5be59c,{returns:{0x330:1}});open.run();assert.deepEqual(view(open),[0,9,43,-9,-9,0]);assert.equal(open.token.field40.field14,open.target);
 const nip=fixture(0x5be6dc);nip.run();assert.deepEqual(nip.calls.filter(c=>c[0]==='own'),[['own',0x3a0,-1,666],['own',0x808,nip.token,20,27,60]]);
 const second=fixture(0x5be6dc);second.token.field3c=1;second.run();assert.deepEqual(view(second),[1,9,60,11,-9,0]);
 const retry=fixture(0x5be6dc);retry.run(3);assert.deepEqual([retry.current.field34,retry.token.field3c,retry.calls.at(-1)],[0,1,['manager',0x14]]);
});
test('sinkDrink, rideOnSprite and playFetch choose their plans and retries',()=>{
 const sink=fixture(0x5be880);sink.run();assert.deepEqual(view(sink),[0,1,5,0,-9,0]);assert.equal(sink.token.field40.field14,sink.empty);
 const ride=fixture(0x5be7e0);ride.run();assert.equal(ride.token.field44,72);const riding=fixture(0x5be7e0);riding.token.field134=1;riding.run();assert.equal(riding.token.field44,96);
 const again=fixture(0x5be7e0,{random:[10<<2]});again.run(4);assert.deepEqual([again.token.field134,again.current.field34],[1,0]);
 const fetch=fixture(0x5be740,{returns:{0x358:1}});fetch.run();assert.deepEqual([fetch.token.field3c,fetch.token.field44],[0,96]);
 const far=fixture(0x5be740);far.run();assert.deepEqual([far.token.field3c,far.token.field44],[1,65]);
});
test('bringToyInShame, spraySprite and switchSprite branch on the held sprite +330c',()=>{
 const held=fixture(0x5be3a8,{field330c:null});held.owner.execution.field330c=held.target;held.run();assert.equal(held.token.field44,7);
 const toy=fixture(0x5be3a8);toy.run();assert.deepEqual(view(toy),[0,1,64,0,0,0]);
 const spray=fixture(0x5be920,{returns:{0x39c:1,0x330:1,shell30:0}});spray.run();assert.equal(spray.token.field44,64);
 const spray83=fixture(0x5be920,{returns:{0x39c:1,0x330:1}});spray83.run();assert.equal(spray83.token.field44,83);
 const sw=fixture(0x5be998,{returns:{0x35c:1}});sw.run();assert.deepEqual([sw.current.field34,sw.token.field34],[5,0]);
 const sw97=fixture(0x5be998);sw97.owner.execution.field330c=sw97.target;sw97.run();assert.equal(sw97.token.field44,97);
});
test('reactToYesNo, propUsed, goToSprite, watchObject, mountSprite and newbornWriggle',()=>{
 const yes=fixture(0x5be7cc);yes.run();assert.deepEqual(view(yes),[0,9,53,403,-9,0]);
 const no=fixture(0x5be7cc,{random:[7<<2]});no.token.field28=0;no.run();assert.deepEqual(view(no),[0,9,88,510,0,0]);assert.deepEqual(no.calls[0],['own',0x3a0,17,666]);
 const prop=fixture(0x5be77c);prop.run();assert.deepEqual(view(prop),[1,9,34,1,20,0]);prop.run(4);assert.equal(prop.current.field34,5);
 const go=fixture(0x5be45c);go.token.field28=-1;go.run();assert.deepEqual([go.token.field6c,go.token.field70],[20,1]);
 const watch=fixture(0x5bea10);watch.run();assert.deepEqual([watch.token.field44,watch.token.field6c,watch.token.field70],[34,82,1]);
 const look=fixture(0x5bea10);look.token.field3c=1;look.run();assert.deepEqual([look.token.field44,look.token.field68,look.calls[0]],[53,462,['own',0x6c0,'T']]);
 const mount=fixture(0x5be68c,{returns:{0x26c:1}}),peerGoal={field4:60,field28:11};mount.peer.execution={field3d50:{field0:{address:0x5bf1ec},field14:[peerGoal]}};mount.run();
 assert.deepEqual([mount.token.field44,mount.token.field28,mount.token.field68,mount.token.field14,mount.token.field40.field14],[55,0,0,mount.peer,mount.peer]); //+8 now names the peer, whose goal60 toggles +28
 const unborn=fixture(0x5be6c8,{returns:{age:0}});unborn.run();assert.deepEqual(view(unborn),[0,1,53,429,0,0]);assert.deepEqual(unborn.calls[0],['own',0x3bc]);
 const grown=fixture(0x5be6c8,{returns:{age:3},random:[6<<2]});grown.run();assert.equal(grown.token.field68,429); //roll6 >= 2*age
 const young=fixture(0x5be6c8,{returns:{age:3},random:[5<<2,24<<2]});young.run();assert.deepEqual([young.token.field44,young.token.field68],[59,-9]);
 const wriggle=fixture(0x5be6c8,{returns:{age:3},random:[5<<2,25<<2]});wriggle.run();assert.deepEqual([wriggle.token.field44,wriggle.token.field68],[53,42]);
});
