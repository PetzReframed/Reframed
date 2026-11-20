import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/carpet-candidates/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeSpriteCarpet,nativeCarpetFloatTable}=await import('../../web/petz/native-sprite-carpet.js');
const {createNativeToyGenieLamp}=await import('../../web/petz/native-toy-genie-lamp.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {createNativeApplicationSplashCrt}=await import('../../web/petz/native-application-splash-crt.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const modules=inventory.filter(r=>['Toyz/Blue Carpet.toy','Toyz/Green Carpet.toy'].includes(r.container));
function fixture(module){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),buffers=[],shell={flag2c:0,flag2d:1,field30:1};
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getNativeCarpetStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);buffers.push(b);return b;},getNativeGenieLampStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}})};
 Object.assign(world,createNativeApplicationSplashCrt(world).hostServices);
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=1000;
 const actor=factory.getSprite(module,info,null);
 const close=()=>{shell.flag2c=0;shell.flag2d=1;createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,factory,info,actor,s:actor.execution,buffers,shell,close};
}
test('both carpets construct their exact native owner, secondary interface and auxiliary selectors',()=>{
 for(const module of modules){const f=fixture(module),s=f.s;assert.equal(f.heap.bytes(f.actor).length,0x3c84);assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c78.field0.rva],[0x2494,0x2460,0x2450,0x2438]);assert.equal(s.field3c68,nativeCarpetFloatTable(module));assert.deepEqual([s.field3c6c,s.field3c70,s.flag3669,s.flag3667,s.flag365d,s.flag365c,s.field366c],[5,0,1,1,1,0,4]);assert.deepEqual(f.buffers.map(b=>b.length),[4,8]);
  const token=new DataView(f.buffers[1].buffer).getUint32(4,true);assert.equal(f.heap.resolvePointer(token).execution,s);
  for(let i=1;i<=4;i++){f.info.field308=i;const aux=f.factory.getSprite(module,f.info,null);assert.equal(aux.field0.rva,0x242c);assert.equal(f.heap.bytes(aux).length,8);f.world.freeNativePetConstruction(aux);}f.info.field308=5;assert.equal(f.factory.getSprite(module,f.info,null),null);f.close();
 }
});

test('new carpets use their artwork color while preserving descriptor order and the two native random draws',()=>{
 for(const module of modules){const f=fixture(module),writes=[],rolls=[4,8];
  f.world.readNativeCarpetOption=(_store,_key,data)=>data.fill(0);
  f.world.nextRandom=()=>{assert.ok(rolls.length,'only the original two draws');return rolls.shift();};
  const api=createNativeSpriteCarpet(f.world,(_a,_t,slot,index,value)=>{assert.equal(slot,0x190);writes.push([index,value]);f.s['field'+(0x3ac4+index*4).toString(16)]=value;});
  api.properties(f.actor,1,null);
  assert.deepEqual(writes,[[2,68],[6,module.container==='Toyz/Green Carpet.toy'?3:5],[24,50],[8,100],[9,51],[10,92]]);
  assert.equal(rolls.length,0);assert.equal(f.s.field3c6c,5);f.close();
 }
});

test('carpet restoration preserves all saved descriptors and still restores the original rolled option',()=>{
 for(const module of modules)for(const color of[-1,0,3,5,10]){const f=fixture(module),saved=Array.from({length:37},(_,i)=>i===6?color:i*3+11);
  for(let i=0;i<37;i++)f.s['field'+(0x3ac4+i*4).toString(16)]=saved[i];
  let reads=0;f.world.readNativeCarpetOption=(_store,_key,data)=>{reads++;new DataView(data.buffer,data.byteOffset,4).setInt32(0,2,true);};
  f.world.nextRandom=()=>assert.fail('restore must not draw random values');
  createNativeSpriteCarpet(f.world,()=>assert.fail('restore must not write descriptors')).properties(f.actor,0,null);
  assert.equal(reads,1);assert.equal(f.s.field3c6c,1);assert.equal(f.s.field3b6c,-50000);
  assert.deepEqual(Array.from({length:37},(_,i)=>f.s['field'+(0x3ac4+i*4).toString(16)]),saved);f.close();
 }
});
test('carpet save uses original signed identity and four-byte rolled state; reset removes the option',()=>{
 for(const[state,saved]of[[5,1],[0,2],[1,2],[2,2],[4,2]]){const f=fixture(modules[0]);f.s.field3694=65535;f.heap.bytes(f.actor,0x3696,12).set(new TextEncoder().encode('Blue Carpet\0'));f.s.field3c6c=state;f.shell.flag2c=1;f.s.field39a8=0;let written,base=0;
  f.world.writeNativeCarpetOption=(_store,key,bytes,n,c)=>{assert.equal(f.heap.stackDiagnostics().bytes,260);written=[new TextDecoder().decode(key).split('\0')[0],new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true),n,c];};
  const root=f.s.field0,host=f.s.field3430.field0,member=f.s.field364c.field0,head=f.s.field3c78.field0,iface=f.s.field3c68,restore=()=>{f.s.field0=root;f.s.field3430.field0=host;f.s.field364c.field0=member;f.s.field3c78.field0=head;f.s.field3c68=iface;};
  createNativeSpriteCarpet(f.world).destroy(f.actor,()=>base++);assert.deepEqual(written,["Blue Carpet -1's rolled",saved,4,3]);assert.equal(base,1);restore();f.shell.flag2d=0;let removed;f.world.removeNativeCarpetOption=(_store,key)=>{removed=new TextDecoder().decode(key).split('\0')[0];};createNativeSpriteCarpet(f.world).destroy(f.actor,()=>base++);assert.equal(removed,written[0]);restore();f.close();
 }
});
test('real Genie Lamp float dispatch uses canonical carpet interface and leaves foreign toy classes alone',()=>{
 const f=fixture(modules[0]),other=f.world.allocateNativePetConstruction(4);f.s.field3c6c=1;let queried=0;
 f.world.enumerateNativeGenieLampHostList4c0c90=(_scene,vector)=>{f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(4);f.heap.writePointer(vector.field0,0,f.actor);vector.field4=1;vector.field8=1;};
 f.world.enumerateNativeCarpetActors=()=>queried++;
 createNativeToyGenieLamp(f.world,(a,_t,slot)=>{assert.equal(slot,0x28);return{field0:0,field4:0,field8:100,fieldc:100};}).floatCarpets(f.actor);assert.equal(f.s.field3c6c,4);assert.equal(queried,1);f.world.freeNativePetConstruction(other);f.close();
});
test('canonical carpet root routes fixed hold point and its own drop before generic Toy release',()=>{
 const f=fixture(modules[1]),invoke=createNativeToyUpdateVirtuals(f.world),out={};invoke(f.actor,f.s.field0,0x204,out);assert.deepEqual(out,{field0:151,field4:93});let group;f.world.selectNativeCarpetGroup=(_film,name)=>group=name;invoke(f.actor,f.s.field0,0x19c,'ignored','ignored');assert.equal(group,'DroppedA');assert.equal(f.s.field3c6c,0);assert.equal(f.s.flag3667,0);f.close();
});
