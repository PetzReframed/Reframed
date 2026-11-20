import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeLegacyMenorah,NATIVE_LEGACY_MENORAH as D} from '../../web/petz/native-legacy-menorah.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeMenorahStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module={container:D.container,sha256:D.sha256},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(D.size),'alpo'),s=actor.execution,calls=[];
 s.field0={module};world.nextRandom=()=>4;
 const film=()=>({field112:-1,field114:{field90:0,field98:0,words:new Array(16).fill(0x55)},field148:{field88:1,field84:[{field14:0,field1c:4}]}});
 s.field3c24=film();const dispatch=(a,t,slot,...args)=>{calls.push({t,slot,args});return slot===0x21c?null:undefined;};
 return{heap,world,module,actor,s,calls,film,api:createNativeLegacyMenorah(world,dispatch)};
}
function drain(task){const r=task.next();assert.equal(r.done,true);return r.value;}
test('legacy layout remains explicit while compatible tail and all twelve adjective writes match source',()=>{
 const f=fixture();assert.equal(D.sourceSize,0x3b64);assert.equal(D.size,0x3c74);assert.equal(D.sourceHead,0x3b58);assert.equal(D.head,0x3c68);
 f.api.tail(f.actor);assert.deepEqual([f.s.flag365c,f.s.flag365d,f.s.flag365e,f.s.flag3660,f.s.field366c],[1,1,1,1,5]);
 f.api.properties(f.actor,0);f.api.properties(f.actor,256);assert.equal(f.calls.length,0);
 let n=0;f.world.nextRandom=()=>++n*4;f.api.properties(f.actor,257);
 assert.deepEqual(f.calls.map(x=>x.args),[[2,1],[6,8],[7,13],[8,100],[9,41],[10,32],[11,48],[19,59],[23,15],[25,96],[26,32],[27,23]]);assert.equal(n,8);assert.ok(f.calls.every(x=>x.slot===0x190));
});
test('properties capture rand once and each table before its draw, with live fixed setter reloads',()=>{
 const f=fixture(),roots=Array.from({length:13},(_,i)=>({module:f.module,i}));f.s.field0=roots[0];let setters=0,draws=0;
 const api=createNativeLegacyMenorah(f.world,(_a,t,slot)=>{assert.equal(slot,0x190);assert.equal(t,roots[setters]);f.s.field0=roots[++setters];});
 f.world.nextRandom=()=>{draws++;f.s.field0={foreign:true};f.world.nextRandom=()=>assert.fail('captured rand must survive replacement');return 4;};api.properties(f.actor,1);assert.equal(draws,8);assert.equal(setters,12);
 assert.throws(()=>api.properties(f.actor,1,{container:D.container,sha256:'wrong'}),/verified original/);
});
test('Host resumes inherited update before inspecting live film and always refreshes a live root',()=>{
 const f=fixture(),replacement=f.film(),afterBase={afterBase:1},afterHeld={afterHeld:1},afterPush={afterPush:1};let lookups=0,pushed;
 const api=createNativeLegacyMenorah(f.world,(_a,t,slot)=>{if(slot===0x21c){assert.equal(t,afterBase);f.s.field0=afterHeld;f.s.field3c24=replacement;return{};}assert.equal(slot,0x1f8);assert.equal(t,afterPush);});
 f.world.findNativeMenorahGroup=function(film,name){assert.equal(this,f.world);assert.equal(film,replacement);assert.equal(name,'GrabbedA');lookups++;this.findNativeMenorahGroup=()=>assert.fail('captured lookup');if(lookups===2){f.s.field3c24=f.film();this.pushNativeMenorahGroup=(film,index)=>{pushed=[film,index];f.s.field0=afterPush;};}return lookups===1?2:3;};
 const task=api.runUpdateTask(f.actor,function*(){yield{kind:'test-boundary'};f.s.field0=afterBase;f.s.field3c24=f.film();});assert.deepEqual(task.next(),{done:false,value:{kind:'test-boundary'}});assert.equal(lookups,0);assert.equal(task.next().done,true);assert.equal(lookups,2);assert.deepEqual(pushed,[replacement,3]);
});
test('nonempty queues skip held/name work, and missing groups refresh without a second lookup',()=>{
 for(const busy of[true,false]){const f=fixture();let lookups=0;f.s.field3c24.field114.field90=busy?1:0;f.world.findNativeMenorahGroup=(_film,name)=>{assert.equal(name,'RestingA');lookups++;return 65535;};drain(f.api.runUpdateTask(f.actor,()=>{}));assert.equal(lookups,busy?0:1);assert.deepEqual(f.calls.map(x=>x.slot),busy?[0x1f8]:[0x21c,0x1f8]);}
});
test('numeric append preserves unread words and appends the second lookup frame through group end',()=>{
 const f=fixture(),film=f.s.field3c24;film.field114.words.splice(0,3,7,8,9);film.field114.field90=3;film.field114.field98=2;f.api.appendGroup(film,2);assert.deepEqual(film.field114.words.slice(0,3),[9,2,3]);assert.equal(film.field114.field98,0);assert.equal(film.field114.field90,3);assert.equal(film.field112,2);assert.equal(film.field114.words[3],0x55);
});
test('destructor saved owner survives native unwind and retains diagnostic failure frames',()=>{
 for(const mode of['normal','native','diagnostic']){const f=fixture(),error=Object.assign(Error(mode),mode==='native'?{nativeCode:1}:{});const run=()=>f.api.destroy(f.actor,(actor,inline)=>{assert.equal(actor,f.actor);assert.equal(inline,true);assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:4});if(mode!=='normal')throw error;});if(mode==='normal')run();else assert.throws(run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,mode==='diagnostic'?1:0);}
});
