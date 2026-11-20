import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState11} from '../../web/petz/native-pet-state11.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),s=actor.execution,events=[];s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec},flag20:1};constructNativeSpriteReference(s.field3f18);constructNativeSpriteReference(s.field3f08);const world={...heap.hostServices,getNativeState11StackBytes:n=>new Uint8Array(n).fill(0xa5),queryNativeState11Candidates:()=>0,invokeNativeState11Virtual:(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x420)return 0;if(slot===0x4a0)return 1;return 0;},pushNativeState11Transition:(a,id)=>events.push(['transition',id]),resolveReferenceLinkHead:a=>a.head};return{heap,alloc,actor,s,world,events,api:createNativePetState11(world)};}
function target(){const head={};head.field4=head;head.field8=head;return{field130:{field4:0},head};}
test('state11 empty entry releases both actual vectors before the first playback callback',()=>{
 const f=fixture(),base=f.world.invokeNativeState11Virtual,before=f.heap.stackDiagnostics();let first,second;
 f.world.queryNativeState11Candidates=(area,vector,predicate,flags)=>{first=vector.field0;assert.equal(predicate.field0.address,0x5a76e0);assert.equal(flags,0);};
 f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x420)second=args[0].field0;if(slot===0x4a0){assert.throws(()=>f.heap.bytes(first),/freed|owned allocation/);assert.throws(()=>f.heap.bytes(second),/freed|owned allocation/);}return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,0);assert.deepEqual(f.events.map(x=>x[0]),[0x420,0x4a0]);assert.equal(f.s.flag4b6c,0);assert.equal(f.heap.stackDiagnostics().frames,before.frames);
});
test('state11 retains first suitable live candidate, still enumerates peers, then gazes and transitions',()=>{
 const f=fixture(),peer=target(),base=f.world.invokeNativeState11Virtual;f.s.field3ef4=target();
 f.world.queryNativeState11Candidates=(area,vector)=>{f.world.freeNativePetConstruction(vector.field0);vector.field0=f.alloc(12);vector.field4=3;vector.field8=3;[f.actor,f.s.field3ef4,peer].forEach((a,i)=>f.heap.writePointer(vector.field0,i*4,a));};
 f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x4e4){assert.equal(args[0],peer);return 1;}if(slot===0x8b4)return 109;return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,0);assert.equal(f.s.field3f24,peer);assert.deepEqual(f.events.map(x=>x[0]),[0x420,0xdc,'transition',0x4a0]);assert.deepEqual(f.events[1],[0xdc,1,peer,0,2500,0]);assert.equal(peer.head.field4,f.s.field3f18);assert.equal(f.heap.stackDiagnostics().frames,0);createNativeReferenceLink(f.world).assign(f.s.field3f18,null);
});
test('state11 turn selection preserves strict angles and captured RNG across callbacks',()=>{
 for(const [angle,rolls,expected]of[[97,[74],[65,68]],[-97,[74],[65,68]],[96,[74],[479]],[97,[75,75],[]]]){
  const f=fixture(),base=f.world.invokeNativeState11Virtual,actions=[];f.s.field3d50.flag20=0;f.s.field4b64={field9b0:{field0:[{field0:{address:0x5a95bc},field4:50}]}};f.world.getShlGlobals=()=>({field2ac:{left:0,right:100},field30:{}});f.world.nextRandom=()=>{assert.ok(rolls.length);return rolls.shift()*4;};
  f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x318){args[0].field0=25;args[0].field4=0;return args[0];}if(slot===0x374)return angle;if(slot===0x8b8){actions.push(args[0]);f.world.nextRandom=()=>assert.fail('RNG replacement');return;}return base(a,t,slot,...args);};
  f.api.execute(f.actor,1,0);assert.deepEqual(actions,expected);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('state11 completion publishes its one-shot flag before helper and captures manager idle',()=>{
 const f=fixture();f.s.field3d50.flag20=0;let completions=0;f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x4a0){f.s.field3d50.flag20=1;args[0].field0=0;return 0;}assert.equal(slot,0x4ec);assert.equal(f.s.flag4b6c,1);assert.deepEqual(args,[0xa5a5a501|0]);completions++;};f.api.execute(f.actor,0,0);assert.equal(completions,1);f.api.execute(f.actor,0,0);assert.equal(completions,1);
});
test('state11 exit preserves retained target and only calls Area exit when it is null',()=>{const f=fixture();f.api.execute(f.actor,0,1);assert.deepEqual(f.events,[[0x600]]);f.events.length=0;const peer=target();createNativeReferenceLink(f.world).assign(f.s.field3f18,peer);f.api.execute(f.actor,0,1);assert.deepEqual(f.events,[]);createNativeReferenceLink(f.world).assign(f.s.field3f18,null);});
test('state11 native query failure frees candidate ownership and automatic storage',()=>{const f=fixture();let allocation;f.world.queryNativeState11Candidates=(a,vector)=>{allocation=vector.field0;throw{nativeCode:9};};assert.throws(()=>f.api.execute(f.actor,1,0),e=>e.nativeCode===9);assert.throws(()=>f.heap.bytes(allocation),/freed|owned allocation/);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('state11 pending target constructs real Goal86 with strict trait threshold then clears it',()=>{
 for(const trait of[39,40]){const f=fixture(),peer=target(),links=createNativeReferenceLink(f.world),base=f.world.invokeNativeState11Virtual;links.assign(f.s.field3f08,peer);f.s.field3d50.flag20=0;f.world.global66acf8=null;let inserted=0,completed=0;
  f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x72c){assert.deepEqual(args,[f.actor,0]);return trait;}if(slot===0x4ec){assert.equal(f.s.field3f14,null);assert.equal(peer.head.field4,peer.head);assert.deepEqual(args,[0xa5a5a501|0]);completed++;return;}return base(a,t,slot,...args);};
  f.world.invokeNativeState11ManagerVirtual=(m,t,slot,token)=>{if(slot===0xc)return{field38:98};assert.equal(slot,0x10);inserted++;assert.deepEqual([token.field4,token.field38,token.field28,token.field2c,token.field30],[86,98,Number(trait<40),0,1]);assert.equal(token.field14,peer);assert.equal(token.field24,null);};
  f.api.execute(f.actor,1,0);assert.equal(inserted,1);assert.equal(completed,1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.some(x=>x[0]===0x4a0),false);
 }
});

test('state11 pending insertion retains vectors and target until success, or unwinds only temporary owners',()=>{for(const fail of[false,true]){const f=fixture(),peer=target(),links=createNativeReferenceLink(f.world),base=f.world.invokeNativeState11Virtual;links.assign(f.s.field3f08,peer);f.s.field3d50.flag20=0;f.world.global66acf8=null;const before=f.heap.diagnostics().heapAllocations;let calls=0,completed=0,token;f.world.invokeNativeState11Virtual=(a,t,slot,...args)=>{if(slot===0x72c)return 39;if(slot===0x4ec){completed++;return;}return base(a,t,slot,...args);};f.world.invokeNativeState11ManagerVirtual=(_m,_t,slot,g)=>{if(slot===0xc)return{field38:98};calls++;token=g;return(function*(){yield 'durable-save';if(fail)throw {nativeCode:19};})();};const task=f.api.executeTask(f.actor,1,0);assert.equal(task.next().value,'durable-save');assert.equal(token.field14,peer);assert.equal(f.s.field3f14,peer);assert.equal(completed,0);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.heap.diagnostics().heapAllocations,before+2);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(calls,1);assert.equal(completed,fail?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.s.field3f14,fail?peer:null);links.assign(f.s.field3f08,null);assert.equal(peer.head.field4,peer.head);}});
