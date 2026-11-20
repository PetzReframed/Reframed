import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalBatch3} from '../../web/petz/native-goal-batch-3.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Goal batch 3 executes with recorded owner/manager virtuals and real token references.
function fixture({returns={},random=[],shell={field30:1,field274:0},time=1000}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],draws=[...random];
 const sprite=()=>{const head={};head.field4=head;head.field8=head;const value={field130:{field4:0},head,execution:{field0:{address:0x5b9d00}}};heads.set(value,head);return value;};
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};heads.set(actor,(()=>{const h={};h.field4=h;h.field8=h;return h;})());
 const target=sprite(),second=sprite(),empty=sprite(),current={field34:9};
 const world={...heap.hostServices,global66acf8:empty,global66a820:{field0:{address:0x5b590c}},resolveReferenceLinkHead:t=>heads.get(t)};
 const raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(token);links.assign(token.field8,target);links.assign(token.field18,second);
 const call=(name,...args)=>{if(name==='getNativeCurrentPet')return empty;if(name==='getShell')return shell;if(name==='nextRandom'){events.push(['rand']);return draws.length?draws.shift():0;}if(name==='nextUnixTime')return time;throw Error('unexpected '+name);};
 const ownerVirtual=(owner,table,slot,...args)=>{events.push([owner===actor?'pet':owner===target?'target':'other',slot,...args.map(a=>a===target?'T':a===second?'S':a===actor?'A':a===empty?'E':a)]);const r=returns[slot];return typeof r==='function'?r(...args):r??0;};
 const managerVirtual=(owner,slot,...args)=>{events.push(['m',slot]);if(slot===0xc)return current;if(slot===0x10)return;return;};
 const api=createNativeGoalBatch3(world,{call,cast:x=>x,ownerVirtual,managerVirtual});
 return{heap,world,actor,target,second,empty,token,current,events,api,run:name=>api[name](actor,token)};
}
const sample=n=>n<<2; // (rand>>2)%100 === n

test('acquire family: +35c rejects, +358 swats, held targets pick the goal plan, status3 restarts',()=>{
 const reject=fixture({returns:{0x35c:1}});reject.run('bringSpriteToSprite');assert.equal(reject.token.field34,5);
 const swat=fixture({returns:{0x358:1}});swat.run('bringSpriteToSprite');assert.deepEqual([swat.token.field3c,swat.token.field44],[0,96]);
 const held=fixture();held.actor.execution.field330c=held.target;held.run('bringSpriteToSprite');assert.deepEqual([held.token.field3c,held.token.field44,held.token.flag139],[2,6,1]);
 const pick=fixture({returns:{0x39c:1,0x330:1}});pick.run('bringSpriteToSprite');assert.deepEqual([pick.token.field3c,pick.token.field44],[1,83]);
 const retry=fixture();retry.token.field34=3;retry.token.field3c=1;retry.run('bringSpriteToSprite');assert.deepEqual(retry.events,[['m',0xc],['m',0x14]]);assert.equal(retry.current.field34,0);
 const toss=fixture();toss.token.field28=0;toss.run('tossSpriteWithPet');assert.deepEqual([toss.token.flag138,toss.token.field3c,toss.token.field44,toss.token.field68],[1,2,98,0]);
});
test('lureMouse keeps phase0 and publishes 49; phase>=1 reclassifies; status3 restarts its own token',()=>{
 const f=fixture();f.run('lureMouse');assert.deepEqual([f.token.field44,f.token.field68],[49,0]);
 const g=fixture();g.token.field3c=1;g.actor.execution.field330c=g.target;g.run('lureMouse');assert.deepEqual([g.token.field3c,g.token.field44,g.token.field68],[3,49,1]);
 const h=fixture();h.token.field34=3;h.run('lureMouse');assert.deepEqual([h.token.field3c,h.token.field34],[1,0]);assert.deepEqual(h.events,[['m',0x14]]);
});
test('tugOnSprite classifies the +33c holder and retries only for a cursor-held target',()=>{
 const free=fixture();free.run('tugOnSprite');assert.deepEqual([free.token.field3c,free.token.field28,free.token.field44,free.token.field68],[1,1,64,1]);
 const own=fixture({returns:{0x33c:()=>own.actor}});own.run('tugOnSprite');assert.deepEqual([own.token.field3c,own.token.flag138,own.token.field44],[2,1,106]);
 const cursor={},held=fixture();held.token.field34=4;
 createNativeGoalBatch3({global66a338:cursor},{call:()=>{throw Error('unexpected call');},cast:x=>x,ownerVirtual:(o,t,slot)=>slot===0x33c?cursor:0,managerVirtual:(o,slot)=>slot===0xc?held.current:undefined}).tugOnSprite(held.actor,held.token);
 assert.equal(held.current.field34,0);
});
test('reactToSound clears +139, rolls +410 chance, and status4 marks the current goal',()=>{
 const f=fixture({returns:{0x410:30},random:[sample(0),sample(20)]});f.token.field2c=0;f.token.field28=12;f.token.field30=0;f.run('reactToSound');
 assert.equal(f.token.flag139,0);assert.deepEqual([f.token.field3c,f.token.field44,f.token.field68,f.token.field6c],[1,12,0,0]);assert.ok(f.events.some(e=>e[1]===0x6c0&&e[2]==='T'));
 const g=fixture({returns:{0x410:10},random:[sample(0),sample(50),sample(0)]});g.token.field2c=1;g.run('reactToSound');assert.deepEqual([g.token.field3c,g.token.field44,g.token.field68],[0,71,401]);
 const h=fixture();h.token.field34=4;h.run('reactToSound');assert.equal(h.current.field34,5);
});
test('groom/putToBed/pushWithNose publish their plans and copy targets into real plan references',()=>{
 const g=fixture();g.token.field3c=1;g.run('groomCapturedSprite');assert.deepEqual([g.token.field44,g.token.field68,g.token.field6c],[35,405,1]);assert.equal(g.token.field40.field24,g.second);
 const p=fixture();p.token.field28=7;p.token.field2c=8;p.token.field30=9;p.run('putToBed');assert.deepEqual([p.token.field3c,p.token.field44],[1,10]);
 const bed=fixture({returns:{0x73c:()=>bed.second}});bed.token.field28=7;bed.run('putToBed');assert.deepEqual([bed.token.field3c,bed.token.field44,bed.token.field68],[2,70,7]);assert.equal(bed.token.field40.field14,bed.target);assert.equal(bed.token.field40.field24,bed.second);
 const push=fixture();push.run('pushWithNose');assert.equal(push.token.field44,69);assert.equal(push.token.field40.field14,push.second);assert.equal(push.token.field98,0);
});
test('hoardSprites phase0 takes +940 into both references; status3 phase3 may switch to Plan36',()=>{
 const f=fixture({returns:{0x940:()=>f.second}});f.run('hoardSprites');assert.equal(f.token.field14,f.second);assert.deepEqual([f.token.field3c,f.token.field44],[2,64]);
 const g=fixture({random:[sample(10)]});g.token.field34=3;g.token.field3c=3;g.run('hoardSprites');assert.equal(g.token.field3c,4);
 const h=fixture({random:[sample(95)]});h.token.field34=3;h.token.field3c=4;h.run('hoardSprites');assert.equal(h.token.field34,5);
});
test('eat restarts in place after three tries and waits on the +491c age for unliked food',()=>{
 const f=fixture();f.token.field134=3;f.run('eat');assert.deepEqual([f.token.field44,f.token.field68,f.token.field6c],[53,499,1]);
 const young=fixture({time:1010});young.actor.execution.field491c=1000;young.run('eat');assert.deepEqual([young.token.field3c,young.token.field44],[4,96]);
 const old=fixture({time:1100,returns:{0x4dc:0}});old.actor.execution.field491c=1000;old.run('eat');assert.equal(old.token.field44,86);
 const dog=fixture({returns:{0x4dc:1,0x18c:1}});dog.run('eat');assert.deepEqual([dog.token.field3c,dog.token.field44],[1,64]);
});
test('stealToy and insanity insert parameterized goals into the own manager',()=>{
 const f=fixture();f.token.field34=4;f.token.field38=33;f.run('stealToy');assert.equal(f.token.field34,5);assert.ok(f.events.some(e=>e[0]==='m'&&e[1]===0x10));assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=fixture();g.token.field34=4;g.run('insanity');assert.equal(g.current.field34,5);assert.deepEqual(g.events.filter(e=>e[0]==='m').map(e=>e[1]),[0xc,0x10,0x14]);assert.equal(g.heap.stackDiagnostics().frames,0);
 const h=fixture({random:[sample(50),sample(50)]});h.token.field28=4;h.token.field2c=5;h.run('insanity');assert.equal(h.token.flag139,0);assert.deepEqual([h.token.field44,h.token.field68,h.token.field6c,h.token.field28],[41,4,5,-1]);
});
test('clothed, burySprite, runaway and hostPassThrough branch selection',()=>{
 const c=fixture({returns:{0x7f0:1,0x7f4:0,0x414:(a,i)=>i===9?50:i===6?20:0}});c.run('clothed');assert.deepEqual([c.token.field44,c.token.field68],[53,380]);assert.equal(c.token.field14,c.empty);
 const b=fixture();b.actor.execution.field330c=b.target;b.run('burySprite');assert.deepEqual([b.token.field3c,b.token.field44,b.token.field68],[2,21,1]);
 const r=fixture();r.run('runawayFromSprite');assert.equal(r.token.field14,r.second);assert.equal(r.token.field44,76);
 const h=fixture();h.token.field3c=2;h.run('hostPassThrough');assert.deepEqual([h.token.field44,h.token.field68],[53,398]);assert.equal(h.token.field40.field14,h.second);
});

import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
// trainTricks 54fa20: banners 11/13 come from the 66a240 +3650 records (576 bytes each).
function trickFixture(options){
 const f=fixture(options),s=f.actor.execution,records=f.world.allocateNativePetConstruction(576*14),buffer=f.world.allocateNativePetConstruction(576);
 for(let i=0;i<14;i++)f.heap.bytes(records,i*576,576).fill(i+1);
 f.world.global66a240={execution:{field3650:records}};f.world.global647d28=buffer;
 constructNativeSpriteReference(s.field4b10);createNativeReferenceLink(f.world).assign(s.field4b10,f.target);
 f.token.field28=7;f.token.field2c=8;f.token.field30=101;return{...f,s,banner:()=>f.heap.bytes(buffer,0,576)[0]};
}
test('trainTricks status0 phases select trickPreWait, the trick plan, swat, pick-up and Metascript with banners',()=>{
 const pre=trickFixture();pre.run('trainTricks');
 assert.deepEqual([pre.token.flag138,pre.token.flag139,pre.token.field44,pre.token.field68,pre.token.field134],[1,1,103,0,1]);
 assert.deepEqual([pre.s.field3e24,pre.s.field3e28,pre.s.field3e2c],[0,-1,-1]);
 pre.s.field3e24=5;pre.run('trainTricks');assert.deepEqual([pre.token.field68,pre.token.field134,pre.s.field3e24],[1,2,5]);
 const trick=trickFixture();trick.token.field3c=1;trick.run('trainTricks');
 assert.deepEqual([trick.token.field44,trick.token.field68,trick.token.field6c,trick.token.field70],[101,7,8,0]);assert.equal(trick.s.field4b10.fieldc,null);
 const swat=trickFixture();swat.token.field3c=2;swat.run('trainTricks');assert.deepEqual([swat.token.field44,swat.token.field40.field14],[96,swat.target]);
 const pick=trickFixture();pick.token.field3c=3;pick.token.field68=4;pick.run('trainTricks');assert.deepEqual([pick.token.field44,pick.token.field68,pick.token.field6c],[64,0,0]);
 const again=trickFixture();again.token.field3c=4;again.run('trainTricks');
 assert.deepEqual([again.token.field44,again.token.field68,again.token.field6c,again.token.field70,again.token.field40.field14,again.banner()],[101,7,8,3,again.target,14]);
 const meta=trickFixture();meta.token.field3c=5;meta.token.field134=6;meta.run('trainTricks');
 assert.deepEqual([meta.token.field44,meta.token.field68,meta.token.field6c,meta.token.field70,meta.token.field134,meta.s.field3e2c,meta.banner()],[53,0x1ff,0,0,0,-1,12]);
 const out=trickFixture();out.token.field3c=6;out.token.field44=9;out.run('trainTricks');assert.equal(out.token.field44,9);
});
test('trainTricks status3 checks the +334 pair, steps the phase and restarts the manager goal; status4 finishes',()=>{
 const lost=trickFixture();lost.token.field34=3;lost.run('trainTricks');assert.equal(lost.token.field34,5);assert.deepEqual(lost.events.at(-1),['pet',0x334,'T','S']);
 for(const [phase,next] of [[0,1],[2,1],[3,1],[4,0],[5,0],[7,7]]){const f=trickFixture({returns:{0x334:1}});f.token.field34=3;f.token.field3c=phase;f.run('trainTricks');assert.equal(f.token.field3c,next);assert.deepEqual(f.events.slice(-2),[['m',0xc],['m',0x14]]);assert.equal(f.current.field34,0);}
 const spend=trickFixture({returns:{0x334:1},random:[sample(89)]});spend.s.field4b64={field8:2};spend.token.field34=3;spend.token.field3c=1;spend.token.field70=2;spend.run('trainTricks');assert.deepEqual([spend.token.field3c,spend.s.field4b64.field8],[5,1]);
 const keep=trickFixture({returns:{0x334:1},random:[sample(90)]});keep.s.field4b64={field8:2};keep.token.field34=3;keep.token.field3c=1;keep.token.field70=2;keep.run('trainTricks');assert.deepEqual([keep.token.field3c,keep.s.field4b64.field8],[3,2]);
 const none=trickFixture({returns:{0x334:1}});none.s.field4b64={field8:0};none.token.field34=3;none.token.field3c=1;none.token.field70=3;none.run('trainTricks');assert.equal(none.token.field3c,4);assert.equal(none.events.some(e=>e[0]==='rand'),false);
 const done=trickFixture();done.token.field34=4;done.run('trainTricks');assert.equal(done.token.field34,5);
});
