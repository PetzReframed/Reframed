import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeWildWestFinds,NATIVE_WILD_WEST_FINDS} from '../../web/petz/native-wild-west-finds.js';
import {createNativeWildWestAreaConstruction,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';

function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),container=`Toyz/${name}.toy`,module={container,sha256:NATIVE_WILD_WEST_FINDS[container].sha256};
 const world={...heap.hostServices,global66a0c0:0,getNativeWildWestFindStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeAlpoEventSoundStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo'),s=actor.execution,calls=[];
 s.field0={module};let draws=0;world.nextRandom=()=>++draws*4;
 const invoke=(a,table,slot,...args)=>{assert.equal(a,actor);calls.push({table,slot,args});};
 return{heap,world,actor,s,module,calls,invoke,api:()=>createNativeWildWestFinds(world,invoke),draws:()=>draws};
}
test('find property values and draw counts match each native module; restore calls do not reroll',()=>{
 for(const [name,type,small]of[['Longhorn Skull',57,false],['Arrowhead',56,true],['Fossil',55,false],['Rattlesnake Tail',58,true]]){
  const f=fixture(name);f.api().tail(f.actor);assert.deepEqual([f.s.flag3667,f.s.flag365d],[1,1]);
  f.api().properties(f.actor,0);f.api().properties(f.actor,256);assert.equal(f.calls.length,0);assert.equal(f.draws(),0);
  f.api().properties(f.actor,257);assert.deepEqual(f.calls.map(c=>c.args),[[2,type],[6,0],[7,15],[8,small?16:100],[9,small?17:100],[10,small?31:29],[26,small?19:17]]);assert.equal(f.draws(),small?4:2);
 }
});
test('property setters reload roots, but random setters capture the root before a captured CRT callback',()=>{
 const f=fixture('Arrowhead'),roots=Array.from({length:8},(_,i)=>({i,module:f.module}));f.s.field0=roots[0];let calls=0,draws=0;
 const api=createNativeWildWestFinds(f.world,(a,t,slot,index,value)=>{assert.equal(slot,0x190);f.calls.push({t,index,value});f.s.field0=roots[++calls];});
 f.world.nextRandom=()=>{draws++;f.s.field0={mutated:true};f.world.nextRandom=()=>assert.fail('original rand import is captured once');return draws*4;};
 api.properties(f.actor,1);assert.deepEqual(f.calls.map(c=>c.t),roots.slice(0,7));assert.equal(draws,4);
});
test('Rattlesnake pickup/drop/slide uses seven sounds; surface precedes the fresh root capture',()=>{
 for(const event of[0,1,4]){
  const f=fixture('Rattlesnake Tail'),afterSurface={module:f.module,afterSurface:true},afterRand={module:f.module,afterRand:true};let played;
  const api=createNativeWildWestFinds(f.world,(a,t,slot,...args)=>{if(slot===0x2ac){f.s.field0=afterSurface;return;}assert.equal(slot,0x2a4);played={t,args};assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(args[0].field0,0xa5a5a5a5|0);});
  const initial=f.s.field0;f.world.nextRandom=()=>{f.s.field0=afterRand;return 27;};api.foley(f.actor,event,-1);
  assert.equal(played.t,event===0?initial:afterSurface);assert.deepEqual(played.args.slice(1),[6,0,100,0,0]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('ordinary find Foley and non-rattle events use the actual base sound body without a random draw',()=>{
 for(const name of['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail']){const f=fixture(name);f.world.global66a0c0=1;let frames=0;f.world.getNativeAlpoEventSoundStackBytes=(_a,n)=>{assert.equal(n,640);frames++;return new Uint8Array(n);};f.world.nextRandom=()=>assert.fail('unmapped base event must not draw');f.api().foley(f.actor,7,0);assert.equal(frames,1);assert.equal(f.calls.length,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('sound automatic handle is retired on native failure and retained on a diagnostic boundary',()=>{
 for(const native of[true,false]){const f=fixture('Rattlesnake Tail'),error=Object.assign(Error('sound'),native?{nativeCode:7}:{}),api=createNativeWildWestFinds(f.world,()=>{throw error;});assert.throws(()=>api.foley(f.actor,0,-1),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
test('DLL destructor owns its four-byte actor slot until the real base body returns or unwinds',()=>{
 for(const mode of['success','native','diagnostic']){const f=fixture('Fossil'),error=Object.assign(Error(mode),mode==='native'?{nativeCode:7}:{});let count=0;
  const invoke=()=>f.api().destroy(f.actor,(a,inline)=>{count++;assert.equal(a,f.actor);assert.equal(inline,true);assert.equal(f.heap.stackDiagnostics().frames,1);if(mode!=='success')throw error;});
  if(mode==='success')invoke();else assert.throws(invoke,e=>e===error);assert.equal(count,1);assert.equal(f.heap.stackDiagnostics().frames,mode==='diagnostic'?1:0);
 }
});
test('same path with foreign module bytes is rejected',()=>{const f=fixture('Arrowhead');assert.throws(()=>f.api().properties(f.actor,1,{...f.module,sha256:'0'.repeat(64)}),/verified original/);assert.equal(f.calls.length,0);});

for(const name of['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail'])test(`${name} retirement clears only its exact borrowed Wild West slot before freeing`,()=>{
 const f=fixture(name),{heap,world,actor}=f;
 world.getNativeAreaConstructionScratch=()=>new Uint8Array(52);world.getScriptCallbackGlobals=()=>({field4fc:3});
 const module={container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256},make=()=>createNativeWildWestAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcb0),module);
 const home=make(),replacementRoom=make(),foreign=make();
 const other=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo');
 home.fieldc90=actor;replacementRoom.fieldc90=other;foreign.fieldc90=actor;foreign.field0={...home.field0};
 world.global66a810={field34:[{fieldc:null},{fieldc:home},{fieldc:replacementRoom},{fieldc:foreign}],field38:4};
 // The find may already have left its original Host when it is destroyed.
 actor.execution.field3b64=null;world.nextRandom=()=>assert.fail('retirement must not consume randomness');let calls=0;
 const originalToken=heap.token(actor);
 f.api().destroy(actor,(a,inline)=>{calls++;assert.equal(inline,true);assert.ok(home.fieldc90===null,'borrowed slot must clear before base destruction');assert.equal(replacementRoom.fieldc90,other);world.freeNativePetConstruction(a);});
 assert.equal(calls,1);assert.equal(home.fieldc90,null);assert.equal(replacementRoom.fieldc90,other);
 const raw=heap.bytes(foreign,0xc90,4);assert.equal(new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true),originalToken,'copied noncanonical Area table is not a Wild West owner');
 assert.throws(()=>heap.bytes(actor),/freed/);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
