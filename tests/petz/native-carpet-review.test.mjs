import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/carpet-candidates/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeSpriteCarpet,nativeCarpetFloatTable}=await import('../../web/petz/native-sprite-carpet.js');
const {createNativeToyGenieLamp}=await import('../../web/petz/native-toy-genie-lamp.js');
const {createNativeApplicationSplashCrt}=await import('../../web/petz/native-application-splash-crt.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(m=>m.container==='Toyz/Blue Carpet.toy');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],sizes=[],shell={flag2c:0,flag2d:1,field30:1};
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{field114:0},getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeCarpetStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},getNativeGenieLampStackBytes:(_a,n)=>new Uint8Array(n)};
 const alloc=world.allocateNativePetConstruction;world.allocateNativePetConstruction=n=>{sizes.push(n);return alloc(n);};
 Object.assign(world,createNativeApplicationSplashCrt(world).hostServices);
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),s=actor.execution,bounds={field0:100,field4:100,field8:200,fieldc:200},tables=nativeFamilyRoomToyTables(module);
 const dispatch=(a,t,slot,...args)=>world.dispatch?world.dispatch(a,t,slot,...args):slot===0x28?bounds:slot===0x20?1:undefined;
 const restore=()=>{s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s.field3c78.field0=tables.head;s.field3c68=nativeCarpetFloatTable(module);};
 const close=()=>{restore();world.getShlGlobals=()=>shell;shell.flag2c=0;s.field3c24=null;s.field3b64=null;createNativeActorDeletion(world).invoke(actor,s.field0,0,1);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().heapAllocations,0);};
 frames.length=0;sizes.length=0;
 return{heap,world,actor,s,bounds,frames,sizes,shell,close,restore,api:createNativeSpriteCarpet(world,dispatch),dispatch};
}
const d=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);

test('default Carpet query allocates its separate native snapshot even for an empty actual Host',()=>{
 const f=fixture();f.s.field3c6c=1;assert.equal(f.api.floatCarpet(f.actor),1);assert.deepEqual(f.sizes,[1,1]);assert.equal(f.s.field3c6c,4);assert.notEqual(d(f.frames[0]).getUint32(0,true),0);f.close();
});

test('Carpet calloc zeroes all requested bytes and reports original zero size on null allocation',()=>{
 const f=fixture();f.s.field3c6c=1;f.world.enumerateNativeCarpetActors=(_scene,out)=>{assert.equal(f.heap.bytes(out.field0).length,1);assert.deepEqual([...f.heap.bytes(out.field0)],[0]);};f.api.floatCarpet(f.actor);
 const error={},diagnostics=[];f.s.field3c6c=1;f.world.allocateNativePetConstruction=n=>{assert.equal(n,1);return null;};f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=(...a)=>diagnostics.push(a);
 assert.throws(()=>f.api.floatCarpet(f.actor),e=>e.nativeCode===1);assert.deepEqual(error,{parameter:'0',code:1});assert.deepEqual(diagnostics,[[0x63ac58,0x640a98,0x16f,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});

test('normal overlap retirement clears found pointer before SetUsed but retains final selected token',()=>{
 const f=fixture(),child=f.world.allocateNativePetConstruction(4);child.execution={field0:{child:true}};
 f.world.enumerateNativeCarpetActors=(_scene,out)=>{f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(4);f.heap.writePointer(out.field0,0,child);out.field4=out.field8=1;};
 let used=0;f.world.dispatch=(_a,_t,slot)=>{if(slot===0x20)return 1;if(slot===0x28)return f.bounds;if(slot===0x274){assert.equal(d(f.frames[0]).getUint32(0,true),0);assert.notEqual(d(f.frames[0]).getUint32(12,true),0);used++;}};
 f.api.affectOverlapping(f.actor,f.bounds);assert.equal(used,1);assert.equal(d(f.frames[0]).getUint32(0,true),0);assert.notEqual(d(f.frames[0]).getUint32(12,true),0);f.world.freeNativePetConstruction(child);f.close();
});

test('typed query failure clears all owned raw vector pointers and preserves borrowed actors',()=>{
 for(const floating of[false,true]){const f=fixture(),error={nativeCode:29};f.s.field3c6c=1;f.world.enumerateNativeCarpetActors=()=>{throw error;};assert.throws(()=>floating?f.api.floatCarpet(f.actor):f.api.affectOverlapping(f.actor,f.bounds),e=>e===error);assert.equal(d(f.frames[0]).getUint32(0,true),0);if(!floating)assert.equal(d(f.frames[0]).getUint32(12,true),0);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();}
});

function film(rows){const bytes=new Uint8Array(rows.length*24),data=d(bytes);rows.forEach(([x,y,w,h],i)=>{data.setInt16(i*24,x,true);data.setInt16(i*24+2,y,true);data.setUint16(i*24+8,h,true);data.setUint16(i*24+10,w,true);});return{fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'Unroll',field14:0,field1c:rows.length,field18:bytes}]}};}
test('Unroll counts the initially captured film while later frame lookups use the replacement film',()=>{
 const f=fixture(),old=film([[0,0,10,10],[0,0,20,20]]),next=film([[0,0,10,10],[-10,-20,30,40],[-90,-90,99,99]]);f.s.field3c24=old;f.s.field3b64={};let replaced=false;
 f.world.compareNativeFilmstripFrameNames=()=>{if(!replaced){replaced=true;f.s.field3c24=next;}return 0;};f.world.castNativeCarpetArea=()=>({field0:{}});let observed;
 f.world.getNativeCarpetSurface=(_a,_t,p)=>{observed=[p.field0,p.field4];return 13;};f.world.selectNativeCarpetGroup=()=>{};f.api.unroll(f.actor);assert.deepEqual(observed,[90,80]);assert.equal(f.s.field3c6c,5);f.close();
});

test('destruction reloads root for saveability after shell callbacks and retains original rolled key semantics',()=>{
 const f=fixture(),replacement={replacement:true};f.s.field3694=65535;f.s.field39a8=0;f.s.flag366a=0;f.s.field3c6c=1;f.heap.bytes(f.actor,0x3696,12).set(new TextEncoder().encode('Blue Carpet\0'));f.shell.flag2c=1;
 f.world.getShlGlobals=()=>{f.s.field0=replacement;return f.shell;};let invoked=0,written,base=0;
 f.world.dispatch=(_a,t,slot)=>{assert.equal(t,replacement);assert.equal(slot,0x178);invoked++;return 1;};f.world.writeNativeCarpetOption=(_o,key,bytes,n,c)=>{written=[new TextDecoder().decode(key).split('\0')[0],d(bytes).getInt32(0,true),n,c];};
 f.api.destroy(f.actor,()=>base++);assert.equal(invoked,1);assert.equal(base,1);assert.deepEqual(written,["Blue Carpet -1's rolled",2,4,3]);f.close();
});

test('Genie float route rejects a cloned secondary interface while accepting the actual canonical one',()=>{
 const f=fixture();f.world.enumerateNativeGenieLampHostList4c0c90=(_scene,out)=>{f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(4);out.field4=out.field8=1;f.heap.writePointer(out.field0,0,f.actor);};
 f.s.field3c6c=1;const iface=f.s.field3c68;f.s.field3c68={...iface};assert.throws(()=>createNativeToyGenieLamp(f.world,f.dispatch).floatCarpets(f.actor),/canonical CFloatCarpet/);
 // A nonnative routing error retains native frames for diagnostics. Use a
 // fresh owner for the successful path; do not silently clear those frames.
 const good=fixture();good.world.enumerateNativeGenieLampHostList4c0c90=(_scene,out)=>{good.world.freeNativePetConstruction(out.field0);out.field0=good.world.allocateNativePetConstruction(4);out.field4=out.field8=1;good.heap.writePointer(out.field0,0,good.actor);};good.s.field3c6c=1;createNativeToyGenieLamp(good.world,good.dispatch).floatCarpets(good.actor);assert.equal(good.s.field3c6c,4);good.close();
});
