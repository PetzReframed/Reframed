import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/xmas-family-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables}=await import('../../web/petz/native-family-room-toy-construction.js');
const {castNativeStartupArea}=await import('../../web/petz/native-pet-startup-world-references.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeSharedWorldRouting}=await import('../../web/petz/native-shared-world-routing.js');
const {createNativeXmasDecoration}=await import('../../web/petz/native-xmas-decoration.js');
const {createNativeXmasBox}=await import('../../web/petz/native-xmas-box.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');

for(const [filename,selector,size,head,root,host,kind,frames]of[
 ['Xmas Tree',0,0x3d84,0x3d78,0x4560,0x452c,'xmastree',[8,0x520]],
 ['Xmas Ornament Box',0,0x3ccc,0x3cc0,0x4fd0,0x4f9c,'xmasbox',[8,4]],
 ['Xmas Light Box',0,0x3cdc,0x3cd0,0x5fec,0x5fb8,'xmasbox',[8,4]],
 ['Xmas Ornament Box',1,0x3c7c,0x3c70,0x4c74,0x4c40,'xmasornament',[8,0x304]],
 ['Xmas Light Box',1,0x3c84,0x3c78,0x5c88,0x5c54,'xmaslight',[8,0x304]],
])test(`${filename} selector${selector}: actual factory, final/middle tables and exact owned teardown`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),seen=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1}),nextRandom:()=>16};
 for(const name of['Tree','Box','Decoration'])world['getNativeXmas'+name+'StackBytes']=(_a,n)=>{seen.push(n);return new Uint8Array(n).fill(0xa5);};
 const module=inventory.find(r=>r.container===`Toyz/${filename}.toy`),factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10112;info.field308=selector;
 const actor=factory.getSprite(module,info,null),s=actor.execution,t=s.field0,tables=nativeFamilyRoomToyTables(module,!!selector);
 assert.equal(heap.bytes(actor).length,size);assert.equal(t.rva,root);assert.equal(s.field3430.field0.rva,host);assert.equal(nativeFamilyRoomToyKind(t),kind);assert.equal(nativeFamilyRoomToyKind({...t}),null);assert.equal(s.field130.field4+0x130,head);assert.equal(s.field3434.field4+0x3434,head);assert.equal(s['field'+head.toString(16)].field0,tables.head);assert.equal(factory.castDownload(actor),actor);
 const routing=createNativeSharedWorldRouting(world,heap);routing.install();assert.equal(world.castNativeHost(actor,s.field3430,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,s.field3430,'Area'),null);assert.equal(castNativeStartupArea(s.field3430,world),null);assert.throws(()=>castNativeStartupArea({field0:{...s.field3430.field0}},world),/unknown Host RTTI/);
 if(tables.base){assert.equal(nativeFamilyRoomToyKind(tables.base.root),kind);assert.notEqual(tables.base.root,t);}
 const pointer=heap.registerStackStorage(new Uint8Array(4));heap.writePointer(pointer,0,actor);assert.equal(heap.readPointer(pointer,0).execution,s);heap.releaseStackStorage(pointer);
 if(kind==='xmastree'){assert.equal(s.field3c6c,0);assert.notEqual(s.field3c68,null);assert.equal(s.flag366a,1);}else if(selector){assert.equal(s.flag366a,0);assert.equal(s.flag3669,1);assert.equal(s.flag3c6c,0);if(kind==='xmaslight')assert.equal(s.field3c74,5);}
 for(let i=2;i<=4;i++){info.field308=i;const aux=factory.getSprite(module,info,null);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);}
 createNativeActorDeletion(world).invoke(actor,t,0,1);world.freeNativePetConstruction(info);assert.deepEqual(seen,frames);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});


test('decoration scene predicates inspect actual clock and decoration actors without toy-only virtual routing',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1}),nextRandom:()=>16};
 for(const name of['Tree','Box','Decoration'])world['getNativeXmas'+name+'StackBytes']=(_a,n)=>new Uint8Array(n);
 world.getNativeClockDestructionStackBytes=(_a,n)=>new Uint8Array(n);
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10112;
 const make=(name,selector)=>{info.field308=selector;return factory.getSprite(inventory.find(r=>r.container===`Toyz/${name}.toy`),info,null);};
 const clock=make('Cuckoo Clock',0),ornament=make('Xmas Ornament Box',1),list=world.allocateNativePetConstruction(8);heap.writePointer(list,0,clock);heap.writePointer(list,4,ornament);world.global66a820={field110:list,field114:2,flag109:0};let released=0;
 world.releaseNativeXmasDecorationBase=(a,x,y)=>{assert.equal(a,ornament);assert.equal(x,'Drop');assert.equal(y,'Rest');released++;};
 createNativeXmasDecoration(world,()=>{throw Error('query must not dispatch a clock through the decoration/toy callback');}).dropped(ornament,'Drop','Rest');
 assert.equal(released,1);assert.equal(heap.stackDiagnostics().frames,0);
 world.freeNativePetConstruction(list);for(const a of[ornament,clock])createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);
});


test('Box default download cast accepts actual selector1 Toy identity and rejects table clones',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1}),nextRandom:()=>16};
 for(const name of['Box','Decoration'])world['getNativeXmas'+name+'StackBytes']=(_a,n)=>new Uint8Array(n);
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10112;
 for(const name of['Xmas Ornament Box','Xmas Light Box']){
  const module=inventory.find(m=>m.container===`Toyz/${name}.toy`);info.field308=0;const box=factory.getSprite(module,info,null);info.field308=1;const child=factory.getSprite(module,info,null),table=child.execution.field0;
  world.loadNativeHostToyDownload=(type,path,selector)=>{assert.equal(type,2);assert.equal(path,`\\Resource\\Toyz\\${name}.toy`);assert.equal(selector,1);return child;};const api=createNativeXmasBox(world);
  assert.equal(api.newDecoration(box),child);child.execution.field0={...table};assert.throws(()=>api.newDecoration(box),/castNativeHostToyDownload/);child.execution.field0=table;
  world.castNativeHostToyDownload=(a,from,to)=>{assert.equal(a,child);assert.equal(from,'XDownload');assert.equal(to,'ToySprite');return null;};assert.equal(api.newDecoration(box),null);delete world.castNativeHostToyDownload;
  for(const a of[child,box])createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);
 }
 world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
