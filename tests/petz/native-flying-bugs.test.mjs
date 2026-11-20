import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {createNativeToyClassOverrides} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeAdoptionBallUpdate} from '../../web/petz/native-adoption-ball-update.js';
import {createNativeSpriteFlyingBug} from '../../web/petz/native-sprite-flying-bug.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
const names=['FlyLeft','FlyRight','LeftToFront','RightToFront','FrontToRight','FrontToLeft','Takeoff','Land','FlyFront'];
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function fixture(name='Beetle'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),rolls=[],events=[],world={...heap.hostServices,nextRandom:()=>{assert.ok(rolls.length,'only original RNG draws');return rolls.shift()*4;},global66a820:{field0:{}},getShlGlobals:()=>({field2ac:{field0:0,field4:0,field8:640,fieldc:480}})};
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),'fbug',module),s=actor.execution;
 const film={field114:{field90:10,field98:0},field148:{field88:names.length,field84:names.map((n,i)=>({field10:ansi(n),field14:i*10,field1c:10}))}};s.field3c24=film;
 let box={field0:100,field4:100,field8:110,fieldc:110};world.selectNativeToyFilmstrip4351a0=(f,n)=>events.push(['group',n,f]);world.invokeNativeFlyingBugAreaVirtual=()=>50;
 const virtual=(a,t,slot,...args)=>{if(slot===0x28)return box;if(slot===0x2c){box={field0:args[0].field0,field4:args[0].field4,field8:args[0].field8,fieldc:args[0].fieldc};events.push(['move',box]);return;}
 if(slot===0x2ec){events.push(['cue',...args]);return api.invoke(a,t,slot,...args);}if(slot===0x1f8||slot===0x6c){events.push([slot,...args]);return;}if(slot===0x2a4){events.push(['sound',t,...args.slice(1)]);return;}return createNativeToyClassOverrides(world).virtual(a,t,slot,...args);};
 world.invokeNativeToyClassVirtual=virtual;world.runNativeToyAlpoUpdate=()=>events.push(['base']);const api=createNativeSpriteFlyingBug(world,virtual);
 const setRect=values=>{box={field0:values[0],field4:values[1],field8:values[2],fieldc:values[3]};};
 return{heap,world,actor,s,film,rolls,events,api,setRect,rect:()=>Object.values(box),data:new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset,heap.bytes(actor).length)};
}
test('all four modules preserve exact constructor bytes and identical first-time adjectives',()=>{
 for(const name of['Mosquito','Beetle','Blue Butterfly','Red Butterfly']){const f=fixture(name);assert.equal(nativeAdoptionBallHeadOffset(f.s.field0),0x3c88);assert.equal(f.s.field3c88.field0.rva,0x2438);assert.equal(f.s.field130.rva,0x2784);assert.equal(f.s.field366c,4);
  for(const o of[0x365c,0x365d,0x365e,0x3660,0x3667,0x3669,0x366a,0x3c84])assert.equal(f.data.getUint8(o),0);assert.equal(f.data.getUint8(0x3c85),165);
  assert.deepEqual([0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78,0x3c7c,0x3c80].map(o=>f.data.getInt32(o,true)),[0,0,0,0,0,0,0]);
  f.rolls.push(10);createNativeAdoptionBallInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,1,0);assert.deepEqual([2,6,8,34].map(i=>f.s['field'+(0x3ac4+i*4).toString(16)]),[64,1,100,100]);assert.equal(f.rolls.length,0);createNativeAdoptionBallInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,256,0);
 }
});
test('movement covers ten native states, truncating signed transitions and preserving draw order',()=>{
 const deltas={1:[-8,2],2:[8,3],3:[5,3],4:[-5,3],5:[3,3],6:[-3,3],7:[0,3],8:[1,2],9:[0,0],10:[0,0]};
 for(const[state,expected]of Object.entries(deltas)){const f=fixture();Object.assign(f.s,{field3c68:+state,field3c6c:30,field3c70:0,field3c74:7,field3c78:2,field3c7c:10,field3c80:3});if(+state!==9)f.rolls.push(2,3);f.api.move(f.actor);assert.deepEqual(f.rect(),[100+expected[0],100+expected[1],110+expected[0],110+expected[1]],state);assert.equal(f.s.field3c70,1);assert.equal(f.s.field3c80,4);assert.equal(f.rolls.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('period expiry consumes exactly three additional draws after the old drift determines motion',()=>{
 const f=fixture();Object.assign(f.s,{field3c68:1,field3c6c:5,field3c70:4,field3c74:4,field3c78:2});f.rolls.push(2,1,29,7,6);f.api.move(f.actor);assert.deepEqual(f.rect(),[96,102,106,112]);assert.deepEqual([f.s.field3c6c,f.s.field3c70,f.s.field3c74,f.s.field3c78],[34,0,10,3]);assert.equal(f.rolls.length,0);
});
test('directional and front transition thresholds choose original groups and cue timing',()=>{
 for(const[state,n,group,next,cue]of[[1,69,'FlyLeft',1],[6,70,'LeftToFront',4],[2,69,'FlyRight',2],[5,70,'RightToFront',3],[3,9,'FrontToRight',5,1],[4,10,'FrontToRight',5],[7,19,'FrontToRight',5],[10,20,'FrontToLeft',6,1],[7,34,'FrontToLeft',6,1],[7,35,'FrontToLeft',6],[7,39,'FrontToLeft',6],[7,40,'Land',8],[7,69,'Land',8],[7,70,'FlyFront',7]]){
  const f=fixture();f.s.field3c68=state;f.data.setUint8(0x3c84,1);f.rolls.push(n);f.api.choose(f.actor);assert.equal(f.s.field3c68,next);assert.equal(f.s.field3c7c,10);assert.equal(f.s.field3c80,0);assert.equal(f.data.getUint8(0x3c84),0);assert.deepEqual(f.events.filter(e=>e[0]==='group').map(e=>e[1]),[group]);assert.deepEqual(f.events.filter(e=>e[0]==='cue').map(e=>e[1]),cue===undefined?[]:[cue]);
 }
 const f=fixture();f.s.field3c68=7;f.world.invokeNativeFlyingBugAreaVirtual=(_a,_t,slot,p)=>{assert.equal(slot,0xbc);assert.deepEqual([p.field0,p.field4],[105,105]);return 100;};f.rolls.push(40);f.api.choose(f.actor);assert.equal(f.s.field3c68,7);
});
test('landed bug waits unless used or the three-percent takeoff roll fires',()=>{
 for(const[state,used,n,next]of[[8,0,3,9],[9,0,99,9],[8,0,2,10],[9,1,99,10]]){const f=fixture();f.s.field3c68=state;if(used)f.api.invoke(f.actor,f.s.field0,0x274,{});f.rolls.push(n);f.api.choose(f.actor);assert.equal(f.s.field3c68,next);assert.equal(f.data.getUint8(0x3c84),0);assert.deepEqual(f.events.filter(e=>e[0]==='cue').map(e=>e[1]),next===10?[0]:[]);}
});
test('boundary reverses only an inside-to-outside crossing and preserves current animation counters',()=>{
 const f=fixture();f.setRect([-20,100,-10,110]);f.data.setUint8(0x3c85,1);Object.assign(f.s,{field3c68:4,field3c7c:17,field3c80:12});f.rolls.push(3);f.api.boundary(f.actor);assert.equal(f.s.field3c68,2);assert.equal(f.s.field3c7c,17);assert.equal(f.s.field3c80,12);assert.equal(f.data.getUint8(0x3c85),0);assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['group','FlyRight'],['cue',2]]);
 f.events.length=0;f.rolls.push(70);f.api.boundary(f.actor);assert.equal(f.s.field3c68,3);assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['group','RightToFront']]);
});
test('boundary retires vertical exits without a random draw and horizontal exits below three percent',()=>{
 for(const[box,roll]of[[[100,-30,110,-20],null],[[100,481,110,491],null],[[-20,100,-10,110],2]]){const f=fixture();f.setRect(box);f.data.setUint8(0x3c85,1);if(roll!==null)f.rolls.push(roll);f.api.boundary(f.actor);assert.deepEqual(f.events,[[0x6c,1]]);assert.equal(f.rolls.length,0);}
});
test('Host initialization advances Alpo, chooses inward direction, seeds drift, moves and refreshes',()=>{
 const f=fixture();f.rolls.push(0,0,3,1,2);createNativeAdoptionBallUpdate(f.world).invoke(f.actor,f.s.field3430.field0,8);assert.equal(f.s.field3c68,2);assert.equal(f.data.getUint8(0x3c85),1);assert.deepEqual(f.events.map(e=>e[0]),['base','group','cue','move',0x1f8]);assert.deepEqual(f.rect(),[103,100,113,110]);assert.equal(f.rolls.length,0);
});
test('Mosquito sound consumes one draw and preserves captured root across the draw; other modules are silent',()=>{
 const f=fixture('Mosquito'),table=f.s.field0;f.world.nextRandom=()=>{f.s.field0={module:table.module};return 23;};f.api.sound(f.actor);assert.deepEqual(f.events,[['sound',table,5,0,100,0,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);for(const name of['Beetle','Blue Butterfly','Red Butterfly']){const g=fixture(name);g.api.sound(g.actor);assert.deepEqual(g.events,[]);}
});
test('group lookup captures the film for count but pushes to the live replacement film',()=>{
 const f=fixture(),replacement={};f.s.field3c68=1;f.rolls.push(0);Object.defineProperty(f.film.field148.field84[0],'field1c',{get(){f.s.field3c24=replacement;return 10;}});f.api.choose(f.actor);assert.equal(f.s.field3c7c,10);assert.equal(f.events[0][2],replacement);
});

test('movement captures rand for all drift draws while a later movement captures the replacement',()=>{
 const f=fixture();Object.assign(f.s,{field3c68:1,field3c6c:1,field3c70:0,field3c74:4,field3c78:0});let oldCalls=0,newCalls=0;
 f.world.nextRandom=()=>{oldCalls++;f.world.nextRandom=()=>{newCalls++;return 0;};return 0;};f.api.move(f.actor);assert.equal(oldCalls,5);assert.equal(newCalls,0);f.api.move(f.actor);assert.equal(newCalls,2);
});

test('Host captures drift RNG after its cue, then movement acquires the newly installed callback',()=>{
 const f=fixture();let before=0,drift=0,motion=0;f.world.nextRandom=()=>{before++;return 0;};
 const original=f.world.invokeNativeToyClassVirtual;f.world.invokeNativeToyClassVirtual=(a,t,slot,...args)=>{if(slot===0x2ec){f.world.nextRandom=()=>{drift++;f.world.nextRandom=()=>{motion++;return 0;};return 0;};return;}return original(a,t,slot,...args);};
 createNativeAdoptionBallUpdate(f.world).invoke(f.actor,f.s.field3430.field0,8);assert.deepEqual([before,drift,motion],[0,3,2]);
});

test('captured module selects the sound body while Mosquito captures the live root for playback',()=>{
 const f=fixture('Mosquito'),mosquito=f.s.field0,beetle=fixture().s.field0;f.s.field0=beetle;f.rolls.push(2);f.api.invoke(f.actor,mosquito,0x2ec,0);assert.equal(f.events[0][1],beetle);assert.equal(f.events[0][2],2);f.events.length=0;f.s.field0=mosquito;f.api.invoke(f.actor,beetle,0x2ec,0);assert.deepEqual(f.events,[]);assert.equal(f.rolls.length,0);
});
