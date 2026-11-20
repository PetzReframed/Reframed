import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeCatnipPlant} from '../../web/petz/native-catnip-plant.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],events=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),nextRandom:()=>0,getNativeCatnipPlantStackBytes:(_a,n)=>{const bytes=new Uint8Array(n).fill(0xa5);frames.push(bytes);return bytes;}};
 const module=inventory.find(m=>m.container==='Toyz/Blue Dog Food Bowl.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),module),s=actor.execution;
 const dispatch=(a,t,slot,...args)=>{events.push({a,t,slot,args});return world.dispatch?.(a,t,slot,...args);};
 const root=s.field0;const close=()=>{s.field0=root;createNativeActorDeletion(world).invoke(actor,root,0,1);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,actor,s,frames,events,dispatch,api:createNativeCatnipPlant(world,dispatch),close};
}

test('Catnip traits retain original call order and captured RNG/root, while restore still sets regrowth and bite size',()=>{
 const f=fixture(),roots=[];let n=0;const original=f.s.field0;f.world.nextRandom=()=>{roots.push(f.s.field0);f.s.field0={changed:++n};f.world.nextRandom=()=>assert.fail('RNG reloaded');return n*4;};
 f.api.properties(f.actor,1);assert.deepEqual(f.events.map(e=>e.args),[[2,5],[6,3],[7,6],[8,76],[9,57],[10,29],[11,79],[12,80],[15,96]]);assert.deepEqual(f.events.slice(3).map(e=>e.t),roots);assert.equal(f.events[0].t,original);
 assert.deepEqual([f.s.field3c68,f.s.flag3c74,f.s.field3c80],[5,1,10]);f.events.length=0;f.s.field3c68=0;f.s.flag3c74=0;f.s.field3c80=0;f.api.properties(f.actor,0);assert.deepEqual([f.s.field3c68,f.s.flag3c74,f.s.field3c80],[5,1,10]);assert.equal(f.events.length,0);f.close();
});

test('Catnip chewing sound uses buffer8 and inherited Foley retains its entire48-byte automatic scope',()=>{
 const f=fixture();f.world.dispatch=(_a,_t,slot,out,id)=>{assert.equal(slot,0x2a4);assert.equal(f.heap.bytes(out).byteOffset-f.heap.bytes(f.heap.owner(out)).byteOffset,8);assert.equal(f.heap.stackDiagnostics().bytes,48);assert.equal(id,2);out.field10=99;};f.api.foley(f.actor,5,7);assert.equal(new DataView(f.frames[0].buffer).getInt32(24,true),99);
 f.world.playNativeCatnipBaseFoley=(a,e,flavor)=>{assert.equal(a,f.actor);assert.deepEqual([e,flavor],[9,7]);assert.equal(f.heap.stackDiagnostics().bytes,48);return 12;};assert.equal(f.api.foley(f.actor,9,7),12);f.close();
});

test('Catnip drop sounds preserve captured Area table, strict speed threshold, NaN behavior and buffer28',()=>{
 for(const[type,speed,plays]of[[3,0,true],[0,10,false],[0,10.01,true],[0,NaN,false]]){
  const f=fixture(),area={field0:{original:true}},captured=area.field0;f.world.global66a820=area;
  f.world.dispatch=(_a,_t,slot,...args)=>{if(slot===0x34){area.field0={changed:true};f.world.global66a820={wrong:true};args[0].field0=5;args[0].field4=6;return args[0];}if(slot===0x27c){assert.notEqual(type,3);return speed;}if(slot===0x2a4){const out=args[0];assert.equal(f.heap.bytes(out).byteOffset-f.heap.bytes(f.heap.owner(out)).byteOffset,28);out.field10=42;}};
  f.world.invokeNativeCatnipAreaVirtual=(a,t,slot,p)=>{assert.equal(a,area);assert.equal(t,captured);assert.equal(slot,0xb8);assert.deepEqual([p.field0,p.field4],[5,6]);return type;};f.api.foley(f.actor,1,-1);assert.equal(f.events.some(e=>e.slot===0x2a4),plays);f.close();
 }
});

test('Catnip typed sound failure releases its automatic frame and preserves the exception',()=>{
 const f=fixture(),error=Object.assign(Error('sound'),{nativeCode:3});f.world.dispatch=()=>{throw error;};assert.throws(()=>f.api.foley(f.actor,5,0),e=>e===error);f.close();
});

test('Catnip eat geometry uses signed folded facing and preserves the unused rectangle word',()=>{
 for(const[angle,x]of[[0,0],[64,-16],[65,-15],[128,0],[-65,15],[-128,0],[-2147483648,536870912]]){
  const f=fixture(),out={};f.world.dispatch=(_a,_t,slot,p)=>{if(slot===0x34){p.field0=200;p.field4=150;return p;}if(slot===0x28)return{field0:100,field4:95,field8:300,fieldc:170};};assert.equal(f.api.eatOffset(f.actor,out,angle),out);assert.deepEqual(out,{field0:x,field4:-50});assert.equal(f.frames[0].length,24);assert.equal(new DataView(f.frames[0].buffer).getUint32(12,true),0xa5a5a5a5);f.close();
 }
});

test('Catnip Away selection captures its root before film lookup and retains the signed frame sum',()=>{
 const f=fixture(),root=f.s.field0,rect={},point={};f.s.field3c70=4;f.s.field3c60={film:true};f.world.findNativeCatnipFrame=(film,name)=>{assert.equal(film,f.s.field3c60);assert.equal(name,'AwayE');f.s.field0={changed:true};return-1;};f.api.awayFrame(f.actor,0x80000001,rect,point);assert.equal(f.events[0].t,root);assert.equal(f.events[0].slot,0x2d0);assert.deepEqual(f.events[0].args,[-2147483648,rect,point]);f.s.field3c60=null;f.close();
});

test('held Catnip leaving Case releases the borrowed reference before sound; unheld removal stops after base',()=>{
 const f=fixture(),caseActor={execution:{field3430:{case:true}}};let base=0,ref;f.world.removeNativeCatnipBase=()=>base++;
 f.s.field3c38=null;f.api.removed(f.actor,caseActor.execution.field3430,'first','second');assert.equal(base,1);assert.equal(f.events.length,0);
 f.s.field3c38=caseActor;f.world.getPetStartupCaseReference=out=>{ref=out;out.fieldc=caseActor;out.field4=out;out.field8=out;return out;};f.api.removed(f.actor,caseActor.execution.field3430,'first','second');assert.equal(base,2);assert.equal(f.events[0].slot,0x2a4);assert.equal(f.events[0].args[1],1);assert.equal(f.frames.at(-1).length,20);f.s.field3c38=null;f.close();
});


test('Catnip Case reference shares the full20-byte sound record and unlinks a nontrivial borrowed ring first',()=>{
 const f=fixture(),caseActor={execution:{field3430:{case:true}}},head={};f.s.field3c38=caseActor;
 f.world.removeNativeCatnipBase=()=>{};
 f.world.getPetStartupCaseReference=out=>{assert.equal(f.heap.bytes(out).length,20);out.field0={reference:true};out.field4=head;out.field8=head;out.fieldc=caseActor;head.field4=out;head.field8=out;return out;};
 f.world.dispatch=(_a,_t,slot,out,id)=>{assert.equal(slot,0x2a4);assert.equal(id,1);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.bytes(out).length,20);assert.equal(out.field10,-1515870811);out.field10=47;};
 f.api.removed(f.actor,caseActor.execution.field3430,1,0);assert.equal(new DataView(f.frames[0].buffer).getInt32(16,true),47);f.s.field3c38=null;f.close();
});
