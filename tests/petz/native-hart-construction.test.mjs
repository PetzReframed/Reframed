import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHartConstruction,NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeHartStackBytes:(_actor,n)=>new Uint8Array(n).fill(0xa5)};
 const api=createNativeHartConstruction(world),raw=world.allocateNativePetConstruction(0x3f8c),actor=api.construct(raw);
 return {heap,world,api,raw,actor,s:actor.execution};
}
test('Hart constructs its full Alpo and displaced reference head while preserving unwritten tail',()=>{
 const {s,heap,raw}=fixture();
 assert.equal(s.field0,NATIVE_HART_TABLES.root);assert.equal(s.field3430.field0,NATIVE_HART_TABLES.host);assert.equal(s.field364c.field0,NATIVE_HART_TABLES.member);
 assert.equal(s.field3f80.field4,s.field3f80);assert.equal(s.field3f80.field8,s.field3f80);assert.equal(s.field3f80.field0,NATIVE_HART_TABLES.head);
 assert.equal(s.field130.field4+0x130,0x3f80);assert.equal(s.field3434.field4+0x3434,0x3f80);
 assert.ok(raw.subarray(0x3c60,0x3c79).every(x=>x===0));assert.ok(raw.subarray(0x3c79,0x3f80).every(x=>x===0xa5));
 assert.equal(heap.bytes(s.field3ba0).length,128);assert.deepEqual([s.flag3665,s.flag3667,s.flag3668,s.flag3669,s.flag366a],[0,0,0,0,0]);
});
test('InitHart captures tables before callbacks and preserves Filmstrip Stack while setting frame WORD only',()=>{
 const f=fixture(),original=f.s.field0,replaced={address:1},events=[],strip={field112:12,field114:{field90:7,field98:4}};
 let automatic;
 Object.assign(f.world,{
  getNativeHartStackBytes(_a,n){automatic=new Uint8Array(n).fill(0xa5);return automatic;},
  mapNativeLoadInfoId(id){f.s.field0=replaced;return id+1;},
  invokeNativeHartVirtual(a,t,slot,...args){
   events.push(slot);
   if(slot===0x1f4){assert.equal(t,original);assert.equal(args[0].field0,1001);assert.equal(args[1],4);assert.deepEqual([...args[0].backing.subarray(0x306,0x308)],[165,165]);}
   else if(slot===0x190){assert.equal(t,replaced);assert.equal(f.s.field3b6c,30000);assert.equal(f.s.flag3b78,1);assert.deepEqual(args,[[6,2],[7,22],[8,100],[9,100],[10,100]][events.length-2]);}
   else if(slot===0x2c){assert.equal(t,replaced);assert.deepEqual([args[0].field0,args[0].field4,args[0].field8,args[0].fieldc],[1,2,3,4]);}
   else {assert.equal(slot,0x1ac);assert.equal(t,original);assert.equal(args[0],0);}
  },
  constructNativeHartFilmstrip(raw,library){assert.ok(f.heap.bytes(raw).every(x=>x===0));assert.equal(library,f.s.field4);return strip;},
  loadNativeHartFilmstrip(value,path){assert.equal(f.s.field3c24,value);assert.equal(path,'\\Art\\Sprites\\Hart\\Hart.spr');},
  getNativeHartNamedRectangle(value,out,name){assert.equal(value,strip);assert.equal(strip.field112,0);assert.equal(name,'HartA');assert.deepEqual(strip.field114,{field90:7,field98:4});f.s.field0=original;Object.assign(out,{field0:1,field4:2,field8:3,fieldc:4});return out;},
  registerNativeHart(a){assert.equal(a,f.actor);events.push('register');},
 });
 f.api.initialize(f.actor,1000);
 assert.deepEqual(events,[0x1f4,0x190,0x190,0x190,0x190,0x190,0x2c,'register',0x1ac]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.throws(()=>f.heap.bytes(automatic),/freed/);
});
test('Hart geometry uses returned rectangles, reloads film after draw callback and wraps translated bounds',()=>{
 const f=fixture(),first={field112:9},second={},events=[];f.s.field3c24=first;f.s.flag3bcc=1;
 Object.assign(f.world,{
  invokeNativeHartVirtual(a,t,slot,...args){events.push(slot);if(slot===0x238)return f.s.flag3bcc;if(slot===0x23c){f.s.flag3bcc=args[0];return;}assert.equal(slot,0x28);f.s.field3c24=second;return {field0:2147483647,field4:20};},
  getNativeHartFrameRectangle(strip,out,index){assert.equal(strip,first);assert.equal(index,9);assert.equal(f.s.flag3bcc,0);Object.assign(out,{field0:99,field4:99});return {field0:-1,field4:4};},
  getNativeHartNamedRectangle(strip,out,name){assert.equal(strip,second);assert.equal(name,'ButtA');Object.assign(out,{field0:2,field4:3,field8:8,fieldc:9});return out;},
 });
 f.api.updateGeometry(f.actor,0);assert.deepEqual(events,[0x238,0x23c,0x28]);assert.deepEqual([f.s.field3c60,f.s.field3c64,f.s.field3c68,f.s.field3c6c],[-2147483646,19,-2147483640,25]);
 f.world.getNativeHartFrameRectangle=()=>assert.fail('inactive geometry must not query Filmstrip');f.api.updateGeometry(f.actor,256);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Hart initializer frees only native constructor failures and retains a published Filmstrip after load failure',()=>{
 for(const failure of ['native','contract','load']){
  const f=fixture(),allocate=f.world.allocateNativePetConstruction,freed=[];let allocated;
  Object.assign(f.world,{mapNativeLoadInfoId:x=>x,invokeNativeHartVirtual(){},allocateNativePetConstruction(n){allocated=allocate(n);return allocated;},freeNativePetConstruction(raw){freed.push(raw);},constructNativeHartFilmstrip(){if(failure!=='load')throw failure==='native'?{nativeCode:9}:Error('contract');return {field112:5};},loadNativeHartFilmstrip(){throw {nativeCode:10};}});
  assert.throws(()=>f.api.initialize(f.actor,1000));assert.deepEqual(freed,failure==='native'?[allocated]:[]);assert.equal(f.s.field3c24===0,failure!=='load');assert.deepEqual(f.heap.stackDiagnostics(),failure==='contract'?{frames:1,bytes:0x444}:{frames:0,bytes:0});
 }
});
test('Hart geometry captures table before returned RECT reads and name before live Filmstrip reload',()=>{
 const f=fixture(),original=f.s.field0,changed={address:0x1234},replacement={field112:3};let nameReads=0;
 f.s.field3c24={field112:0};f.s.flag3bcc=1;
 Object.defineProperty(f.world,'global64ad1c',{get(){nameReads++;f.s.field3c24=replacement;return 'other';}});
 Object.assign(f.world,{
  invokeNativeHartVirtual(a,t,slot,...args){
   assert.equal(f.heap.stackDiagnostics().frames,1);
   if(slot===0x238)return 1;if(slot===0x23c){f.s.flag3bcc=args[0];return;}
   assert.equal(slot,0x28);assert.equal(t,original);assert.equal(f.s.field0,changed);return {field0:20,field4:30};
  },
  getNativeHartFrameRectangle(){return {get field0(){f.s.field0=changed;return 2;},field4:3};},
  getNativeHartNamedRectangle(strip,out,name){assert.equal(strip,replacement);assert.equal(name,'other');Object.assign(out,{field0:1,field4:2,field8:3,fieldc:4});return out;},
 });
 f.api.updateGeometry(f.actor,0);assert.equal(nameReads,1);assert.deepEqual([f.s.field3c60,f.s.field3c64,f.s.field3c68,f.s.field3c6c],[19,29,21,31]);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.invokeNativeHartVirtual=()=>{throw Error('unsupported');};assert.throws(()=>f.api.updateGeometry(f.actor,0),/unsupported/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:16});
});
test('Hart startup publishes before mapping ID; native constructor unwind retires head and outer owner',()=>{
 const f=fixture(),events=[],freed=[],old=f.world.freeNativePetConstruction;let attempted;
 Object.assign(f.world,{constructNativeHartAlpo(a){attempted=a;throw {nativeCode:7};},freeNativePetConstruction(raw){freed.push(raw);old(raw);}});
 assert.throws(()=>f.api.createGlobal(),e=>e.nativeCode===7);assert.equal(freed.length,1);assert.equal(f.world.global66ac48,undefined);
 // Constructor head cleanup also applies without the outer allocation owner.
 const raw=f.world.allocateNativePetConstruction(0x3f8c);assert.throws(()=>f.api.construct(raw),e=>e.nativeCode===7);assert.equal(attempted.execution.field3f80.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);
 delete f.world.constructNativeHartAlpo;
 Object.assign(f.world,{mapNativeLoadInfoId(id){assert.ok(f.world.global66ac48);events.push(id);return id+1;},invokeNativeHartVirtual(){},constructNativeHartFilmstrip:()=>({field112:5}),loadNativeHartFilmstrip(){},getNativeHartNamedRectangle:(_strip,out)=>out,registerNativeHart(){}});
 const actor=f.api.createGlobal();assert.equal(actor,f.world.global66ac48);assert.deepEqual(events,[1000,1001]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Hart head unwind dispatches a foreign reference unlink without assuming its release body',()=>{
 const f=fixture(),unknown={address:0x1234};let reached,head;
 f.world.constructNativeHartAlpo=actor=>{
  head=actor.execution.field3f80;reached={field0:unknown,field4:head,field8:head,fieldc:actor};head.field4=reached;head.field8=reached;throw {nativeCode:7};
 };
 f.world.unlinkReferenceLink=(reference,table)=>{assert.equal(reference,reached);assert.equal(table,unknown);assert.equal(head.field0.address,0x5a76d0);createNativeReferenceLink(f.world).detach(reference);};
 assert.throws(()=>f.api.construct(f.world.allocateNativePetConstruction(0x3f8c)),e=>e.nativeCode===7);
 assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(head.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.ok(reached.fieldc);
});
