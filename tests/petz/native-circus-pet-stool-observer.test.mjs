import test from 'node:test';import assert from 'node:assert/strict';
import {wrapUpdate} from './native-circus-pet-stool-fixture.mjs';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
function actual(read=()=>({ok:true})){
 const actor={execution:{field0:{address:0x5b88c0}}},machine={field4:7},descriptor={field0:{address:99}},events=[];
 const world={getNativeActionRegistry(){events.push('registry');return {field0:{7:descriptor}};},*executeNativeStateVirtualTask(d,a,enter,exit){assert.equal(d,descriptor);assert.equal(a,actor);events.push(['call',enter,exit]);try{const reply=yield {kind:'save'};events.push(['reply',reply]);return 42;}finally{events.push('finally');}}};
 const dispatch=createNativePetStateDispatch(world),probe={rows:[],error:null,overflow:false,read};
 function* original(a,r,phase,...flags){assert.equal(this,world);assert.equal(phase,8);return yield* dispatch.dispatchTask(a,r,...flags);}
 return {actor,machine,world,events,probe,invoke:wrapUpdate(probe,a=>a===actor,original)};
}
test('exact wrapper preserves real native state descriptor/flags/yield/resume/return',()=>{
 const f=actual(),it=f.invoke.call(f.world,f.actor,f.machine,8,1,0);assert.deepEqual(it.next(),{done:false,value:{kind:'save'}});assert.equal(f.probe.rows.length,0);f.machine.field4=99;
 assert.deepEqual(it.next('accepted'),{done:true,value:42});assert.deepEqual(f.events,['registry',['call',1,0],['reply','accepted'],'finally']);assert.deepEqual(f.probe.rows,[{ok:true}]);
});
test('real native state throw and return during yield retain original finally without observation',()=>{
 for(const method of ['throw','return']){const f=actual(),it=f.invoke.call(f.world,f.actor,f.machine,8,0,1);it.next();const error=Error('native');
  if(method==='throw')assert.throws(()=>it.throw(error),e=>e===error);else assert.deepEqual(it.return(73),{done:true,value:73});
  assert.deepEqual(f.events,['registry',['call',0,1],'finally']);assert.equal(f.probe.rows.length,0);
 }
});
test('observer read failure and overflow preserve actual state completion and original result',()=>{
 for(const cap of [false,true]){const f=actual(()=>{throw Error('metadata');});if(cap)f.probe.rows=Array(3000).fill(null);const it=f.invoke.call(f.world,f.actor,f.machine,8,0,0);it.next();assert.deepEqual(it.next(4),{done:true,value:42});
  assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='call').length,1);if(cap)assert.equal(f.probe.overflow,true);else assert.match(f.probe.error,/metadata/);
 }
});
test('unselected actor and other phase delegate exactly once with receiver/tail unchanged',()=>{
 for(const [phase,selected]of [[9,true],[8,false]]){
 const actor={},receiver={},owner={},probe={rows:[],read(){throw Error('unexpected observer');}},args=[actor,receiver,phase,1,2];let count=0;
 const f=wrapUpdate(probe,()=>selected,function*(...seen){assert.equal(this,owner);assert.deepEqual(seen,args);count++;yield 'platform';return 9;});const it=f.apply(owner,args);assert.equal(it.next().value,'platform');assert.deepEqual(it.next(),{done:true,value:9});assert.equal(count,1);assert.equal(probe.rows.length,0);
 }
});
