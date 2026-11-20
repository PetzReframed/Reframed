import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {createNativeToyClassOverrides,isNativeToyClassOverride} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeAdoptionBallUpdate} from '../../web/petz/native-adoption-ball-update.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
function fixture(color='Purple'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),rolls=[],calls=[],world={...heap.hostServices,nextRandom:()=>{assert.ok(rolls.length,'only documented random draws');return rolls.shift();}};
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${color} Feather.toy`),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),'fthr',module),s=actor.execution;
 const film={field10:new Uint8Array(256)};s.field3c24=film;
 const group=name=>{film.field10.fill(0);film.field10.set(new TextEncoder().encode(name));};
 world.selectNativeToyFilmstrip4351a0=(_film,name)=>calls.push(name);world.runNativeToyAlpoUpdate=()=>calls.push('base');
 world.invokeNativeToyClassVirtual=(a,t,slot,...args)=>{if(slot===0x1f8){calls.push('refresh');return;}return createNativeToyClassOverrides(world).virtual(a,t,slot,...args);};
 return{heap,world,actor,s,rolls,calls,group,api:createNativeToyClassOverrides(world)};
}
test('three feathers retain EXE layout, inherited weight and module-specific color, with exact draw order',()=>{
 for(const [color,six] of [['Purple',1],['Red',2],['Blue',5]]){
  const f=fixture(color),raw=f.heap.bytes(f.actor);assert.deepEqual([f.s.field0.rva,f.s.field3430.field0.rva,f.s.field364c.field0.rva],[0x248c,0x2458,0x2448]);
  assert.equal(nativeAdoptionBallHeadOffset(f.s.field0),0x3c68);assert.equal(f.s.field3c68.field0.rva,0x2438);assert.equal(f.s.field366c,4);
  assert.deepEqual([0x3669,0x365d,0x365c,0x365e,0x3660,0x366a,0x3667].map(o=>raw[o]),[1,1,1,1,1,1,1]);assert.equal(raw[0x3c64],0xa5);
  f.rolls.push(40,44,20);createNativeAdoptionBallInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,1,0);
  assert.deepEqual([2,6,7,8,9,10].map(i=>f.s['field'+(0x3ac4+4*i).toString(16)]),[75,six,10,20,30,90]);assert.equal(f.rolls.length,0);
  createNativeAdoptionBallInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,0,0);assert.ok(isNativeToyClassOverride(f.s.field0,0x274));
 }
});
test('used feather draws once through percentChance: 19 succeeds and 20 refuses, including the low byte result',()=>{
 const f=fixture(),v=createNativeToyUpdateVirtuals(f.world);
 f.rolls.push(19*4+3);v(f.actor,f.s.field0,0x274,{});assert.deepEqual(f.calls,['Blown','RestingA']);
 f.calls.length=0;f.rolls.push(20*4);v(f.actor,f.s.field0,0x274,{});assert.deepEqual(f.calls,[]);assert.equal(f.rolls.length,0);
 f.world.invokeNativeToyClassVirtual=()=>256;f.api.virtual(f.actor,f.s.field0,0x274,{});assert.deepEqual(f.calls,[]);
});
test('Host update disables grabbing only during Blown and randomizes only RestingA after the base step',()=>{
 const f=fixture(),host=createNativeAdoptionBallUpdate(f.world),update=()=>host.invoke(f.actor,f.s.field3430.field0,8);
 f.group('Blown');update();assert.equal(f.heap.bytes(f.actor)[0x3667],0);assert.deepEqual(f.calls,['base','refresh']);
 f.calls.length=0;f.group('GrabbedA');update();assert.equal(f.heap.bytes(f.actor)[0x3667],1);assert.deepEqual(f.calls,['base','refresh']);
 for(const n of [0,1,2,1000,1002]){f.calls.length=0;f.group('RestingA');f.rolls.push(n*4+3);update();assert.deepEqual(f.calls,n%1000<2?['base','Blown','RestingA','refresh']:['base','refresh']);}
 f.calls.length=0;f.group('RestingA');f.world.runNativeToyAlpoUpdate=()=>{f.calls.push('base');f.group('Blown');};update();assert.equal(f.heap.bytes(f.actor)[0x3667],0);assert.deepEqual(f.calls,['base','refresh']);assert.equal(f.rolls.length,0);
});

test('feather Host reloads the filmstrip after RNG and after the first queued group',()=>{
 const f=fixture(),second={},third={},seen=[];f.group('RestingA');
 f.world.nextRandom=()=>{f.s.field3c24=second;return 0;};
 f.world.selectNativeToyFilmstrip4351a0=(film,name)=>{seen.push([film,name]);f.s.field3c24=third;};
 f.api.runUpdate(f.actor,'fthr');assert.deepEqual(seen,[[second,'Blown'],[third,'RestingA']]);
});
