import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState9} from '../../web/petz/native-pet-state9.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// State9 507f90..508e82 (held by the player or carried by a pet), with every
// Pet virtual hooked so the native call order is observable.
function fixture({held=false,returns={},draws=[],shell:shellFields={}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;};
 const actor=make(),holder=make(),cursor=make(),s=actor.execution,events=[],queue=[...draws];
 cursor.execution.field3694=77;holder.execution.field3694=55;holder.execution.field3310=9;
 for(const offset of[0x3b7c,0x3358,0x3368])constructNativeSpriteReference(s['field'+offset.toString(16)]);
 s.field3d50={field0:{address:0x5bf1ec},field14:[{}]};s.field4900=-1;s.field3ef4=null;s.field330c=null;s.field3d08=4;s.field4b68=0;s.field3e80=0;s.field4b8c=0;
 if(held)s.field3ee4=holder;
 const shell={field2c8:null,field2cc:{id:'device'},field30:1,flag2d0:1,field2f8:300,field2fc:200,...shellFields};
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>shell,global66a338:cursor,global663238:{id:'input'},global66a810:{id:'scene'},
  nextRandom:()=>{const value=queue.length?queue.shift():0;return value<<2;},
  resetNativeAlpoInputCursor:(...a)=>events.push(['resetCursor',...a.slice(1)]),setNativeAlpoInputCursor:(...a)=>events.push(['setCursor',...a.slice(1)]),
  setNativeState9DeviceRate:(c,r)=>events.push(['rate',r]),commandNativeState9Device7:()=>events.push(['command7']),getNativeState9BallDiameter:()=>20,
  invokeNativeState9ManagerVirtual:(a,m,t,slot,...args)=>events.push(['manager',slot,...args]),
  invokeNativeState9Virtual:(a,t,slot,...args)=>{const who=a===actor?'own':a===holder?'holder':'other';events.push([who,slot,...args.map(x=>x===actor?'A':x===holder?'H':x===cursor?'C':typeof x==='object'&&x!==null?'o':x)]);
   if(slot===0x4a0){args[0].field0=returns.status??0;return returns.pending??0;}
   if(slot===0xf8){args[0].field0=returns.point?.[0]??100;args[0].field4=returns.point?.[1]??50;return args[0];}
   if(slot===0x328){Object.assign(args[0],{field0:10,field4:20,field8:30,fieldc:40});return args[0];}
   if(slot===0x318){args[0].field0=0;args[0].field4=0;return args[0];}
   const r=returns[slot];return typeof r==='function'?r(a,...args):r??0;}};
 return{heap,actor,holder,cursor,s,shell,events,world,api:createNativePetState9(world)};
}
const slots=(f,who='own')=>f.events.filter(e=>e[0]===who).map(e=>e[1]);
test('cursor grab entry turns goals off, publishes the held pet, sets the 0.8 device rate and queues the cursor id',()=>{
 const f=fixture({returns:{0xe8:2}});f.s.field3b8c=5;f.s.flag4b6c=1;
 f.api.execute(f.actor,1,0);
 assert.equal(f.shell.field2c8,f.actor);//Entry falls through into the same update, whose first drift sets +4b6c again.
 assert.deepEqual([f.s.field3b8c,f.s.flag4b6c,f.s.flag4b89,f.s.flag3ea0,f.s.flag214],[-1,1,1,1,0]);
 const first=f.events.findIndex(e=>e[0]==='manager');assert.deepEqual(f.events[first],['manager',0x2c,0]);
 assert.deepEqual(f.events.filter(e=>['resetCursor','setCursor','rate'].includes(e[0])),[['resetCursor',0,0],['setCursor',1],['rate',Math.fround(.8)]]);
 assert.deepEqual(f.events.find(e=>e[1]===0x8b8),['own',0x8b8,0x73]);
 assert.deepEqual(f.events.find(e=>e[1]===0x90),['own',0x90,0x40000010,77,0x40000063]);
});
test('a pet carried by another pet skips the device and queues the holder id; infants pick 0x75 or 0x77 by the held ball',()=>{
 for(const [ball,action] of[[9,0x77],[3,0x75]]){const f=fixture({held:true,returns:{0xe8:ball,0x47c:1}});f.api.execute(f.actor,1,0);
  assert.equal(f.s.flag4b89,0);assert.equal(f.events.some(e=>e[0]==='rate'),false);
  assert.deepEqual(f.events.find(e=>e[1]===0x8b8),['own',0x8b8,action]);assert.deepEqual(f.events.find(e=>e[1]===0x90),['own',0x90,0x40000010,55,0x40000063]);}
});
test('exit restores the cursor, rate 1.0 and command7, then resets fudgers unless the next state is10',()=>{
 for(const next of[4,10]){const f=fixture();f.s.field3d08=next;f.api.execute(f.actor,0,1);
  assert.deepEqual(f.events.filter(e=>['setCursor','rate','command7'].includes(e[0])),[['setCursor',0],['rate',1],['command7']]);
  assert.equal(f.s.flag214,next===10?0:1);assert.deepEqual(f.events.at(-1),['own',0x220,0,0]);}
});
test('released by the cursor (no button) stops before the held update',()=>{
 const f=fixture({shell:{flag2d0:0}});assert.throws(()=>f.api.execute(f.actor,0,0));assert.deepEqual(slots(f).slice(-2),[0x84,0xbc]);
});
test('free-hanging updates drift +1e0 once by rand2, then keep ball2 under the cursor',()=>{
 const f=fixture({draws:[10,1],returns:{0xe8:2,point:[100,50]}});f.api.execute(f.actor,0,0);
 assert.equal(f.s.flag4b6c,1);assert.deepEqual([f.actor.fudgers['0x1e0'].field8,f.actor.fudgers['0x1e0'].field74],[3,-2]);
 const rect=f.events.find(e=>e[1]===0x2c&&e[0]==='own');assert.ok(rect);
 assert.deepEqual(f.events.filter(e=>e[1]===0x2c).length,1);
});
test('completed scripts: no Shell+30 picks 0x256; held pets pick 0x75 or 0xa7 and clear the counter; the count advances',()=>{
 const f=fixture({returns:{status:1},shell:{field30:0}});f.s.field4b68=2;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.filter(e=>e[1]===0x8b8),[['own',0x8b8,0x256]]);assert.equal(f.s.field4b68,3);
 const g=fixture({held:true,returns:{status:1,0x47c:1,0xe8:3}});g.s.field4b8c=4;g.api.execute(g.actor,0,0);
 assert.deepEqual(g.events.filter(e=>e[1]===0x8b8).at(-1),['own',0x8b8,0xa7]);assert.equal(g.s.field4b8c,0);
});
test('Pet+75c is +414(self,3)==100 and Pet+3e4 is within 75 of the selected Door centre',()=>{
 const f=fixture({returns:{0x414:(a,who,index)=>index===3?100:0}});assert.equal(f.api.fullOfEnergy(f.actor),1);
 const g=fixture({returns:{0x414:()=>99}});assert.equal(g.api.fullOfEnergy(g.actor),0);
 for(const [door,near] of[[{execution:{field3c68:0,field3c6c:0,field3c70:100,field3c74:100}},1],[{execution:{field3c68:100,field3c6c:100,field3c70:150,field3c74:160}},0],[null,0]]){
  const h=fixture();h.world.selectNativeDoor4b79f0=()=>door;assert.equal(h.api.nearDoor(h.actor),near);}
});
test('completed free-hanging scripts walk the native counter: quiet picks 0x74, half-full +3e80 adds +3d0 then 0x7c',()=>{
 for(const [level,expected] of[[0,[[0x8b8,0x74]]],[60,[[0x3d0],[0x8b8,0x7c]]]]){
  const f=fixture({returns:{status:1}});f.s.field3e80=level;f.api.execute(f.actor,0,0);
  const after=f.events.findIndex(e=>e[1]===0x4a0);assert.deepEqual(f.events.slice(after+1).filter(e=>e[0]==='own'&&[0x8b8,0x3d0].includes(e[1])).map(e=>e.slice(1)),expected);
  assert.deepEqual([f.s.field4b8c,f.s.field4b68,f.s.flag4911],[1,1,0]);}
});
test('a flagged completed script adds a cursor emotion through the emotion manager, alerts and ends with 0x7b',()=>{
 const f=fixture({returns:{status:1}});f.s.flag4911=1;f.s.field3e80=40;f.s.field3d54={field0:{address:0x5be078}};
 let added=null;f.world.invokeNativeState9ManagerVirtual=(a,m,t,slot,token)=>{if(slot===0x14)added=[token.field4,token.field2c,token.field8.fieldc===f.cursor,token.field18.fieldc===f.cursor];};
 f.api.execute(f.actor,0,0);
 assert.deepEqual(added,[4,90,true,true]);
 const tail=f.events.filter(e=>e[0]==='own'&&[0x820,0x3c8,0x8b8].includes(e[1])).map(e=>e[1]);assert.deepEqual(tail.slice(-3),[0x820,0x3c8,0x8b8]);
 assert.deepEqual([f.s.field3e80,f.s.field4b8c,f.s.flag4911],[0,0,0]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// 508534..: a held mother (+4900 GetDependentID) not carrying her newborn looks
// it up in the shared pet list 66a85c/66a860 (native pointer storage); more than
// twice her width away she plays +820(0x15) and 0x79.
test('a held mother far from her newborn finds it in the native pet list and plays 0x79',()=>{
 const f=fixture({returns:{status:1}}),newborn=f.holder;
 const registry=f.heap.hostServices.allocateNativePetConstruction(8);f.heap.writePointer(registry,0,newborn);f.heap.writePointer(registry,4,f.actor);
 f.world.global66a85c=registry;f.world.global66a860=2;f.s.field4900=55;f.s.field3e04=40;
 const base=f.world.invokeNativeState9Virtual;f.world.invokeNativeState9Virtual=(a,t,slot,...args)=>{if(slot===0x318){const out=args[0];out.field0=args[1]===newborn?600:0;out.field4=0;return out;}return base(a,t,slot,...args);};
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.filter(e=>e[0]==='own'&&(e[1]===0x820||e[1]===0x8b8)).map(e=>e.slice(1)),[[0x820,0x15],[0x8b8,0x79]]);
});


test('cursor release preserves the scruff-held rectangle before State10; forced and carried drops keep their geometry',()=>{
 for(const [held,forced,expectedTop] of [[false,false,360],[false,true,260],[true,true,260]]){
  const f=fixture({held,shell:{flag2d0:0,field2f8:630,field2fc:360}});
  Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});
  // Alpo's generic grabbed update has just centered this 100x200 rectangle
  // on the cursor. Its scruff is 10px below the top, with diameter20.
  Object.assign(f.s,{field140:580,field144:260,field148:680,field14c:460});
  f.heap.bytes(f.actor,0x490c,1)[0]=Number(forced);
  const rectangle=()=>[f.s.field140,f.s.field144,f.s.field148,f.s.field14c];
  const base=f.world.invokeNativeState9Virtual;let moves=0,randoms=0,transition;
  f.world.nextRandom=()=>{randoms++;return 0;};
  f.world.invokeNativeState9Virtual=(a,t,slot,...args)=>{
   if(slot===0xe8)return args[0]===2?54:args[0];
   if(slot===0xf8){assert.equal(args[1],54);Object.assign(args[0],{field0:f.s.field140+50,field4:f.s.field144+10});return args[0];}
   if(slot===0x328){Object.assign(args[0],Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,rectangle()[i]])));return args[0];}
   if(slot===0x2c){moves++;Object.assign(f.s,{field140:args[0].field0,field144:args[0].field4,field148:args[0].field8,field14c:args[0].fieldc});return;}
   return base(a,t,slot,...args);
  };
  f.world.petStateMachineNewState=(_actor,state)=>{transition={state,rect:rectangle()};};
  f.api.execute(f.actor,0,0);
  assert.deepEqual(transition,{state:10,rect:[580,expectedTop,680,expectedTop+200]});
  assert.equal(moves,Number(!held&&!forced));assert.equal(randoms,0);
  assert.deepEqual([f.shell.field2f8,f.shell.field2fc,f.shell.flag2d0],[630,360,0]);
  assert.equal(f.events.some(e=>['rate','setCursor','command7'].includes(e[0])),false);
  assert.equal(slots(f).includes(0x4a0),false);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
