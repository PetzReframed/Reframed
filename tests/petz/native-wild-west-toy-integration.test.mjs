import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
const rows=[['Longhorn Skull','wwfind',0x3c74,0x3c68,57],['Arrowhead','wwfind',0x3c74,0x3c68,56],['Fossil','wwfind',0x3c74,0x3c68,55],['Rattlesnake Tail','wwfind',0x3c74,0x3c68,58],['Tumbleweedz','tumbleweed',0x3c7c,0x3c70,73],['Desert Tortoise','tortoise',0x3c94,0x3c88,69]];
const staged=rows.every(([name])=>inventory.some(r=>r.container===`Toyz/${name}.toy`));
test('six original candidate constructors retain distinct displaced heads, native flags and real property dispatch',{skip:!staged},()=>{
 for(const[name,kind,size,head,type]of rows){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:()=>8},module=inventory.find(r=>r.container===`Toyz/${name}.toy`),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),module),s=actor.execution,t=nativeFamilyRoomToyTables(module);
  assert.equal(nativeFamilyRoomToyKind(s.field0),kind);assert.equal(nativeFamilyRoomToyKind({...t.root}),null);assert.equal(s.field3430.field0,t.host);assert.equal(s['field'+head.toString(16)].field0,t.head);assert.equal(s['field'+head.toString(16)].field4,s['field'+head.toString(16)]);assert.equal(s.field130.field4+0x130,head);
  assert.equal(heap.bytes(actor)[0x3c64],0xa5,'untouched ToySprite tail padding is retained');
  createNativeFamilyRoomToyInitialization(world).invoke(actor,t.root,0x2e4,1,null);assert.equal(s.field3acc,type);assert.equal(s.field3c60,null);
  if(kind==='wwfind'){assert.equal(s.flag365d,1);assert.equal(s.flag3667,1);}else{assert.equal(s.flag365d,0);assert.equal(s.flag365c,0);if(kind==='tumbleweed')assert.equal(s.flag366a,0);else{assert.equal(s.flag3664,1);assert.equal(s.field3c6c,5);assert.equal(s.field3c68,22);assert.equal(createNativeToyUpdateVirtuals(world)(actor,t.root,0x264),1);}}
  const factory=createNativeFamilyRoomToyFactory(world,heap),aux=factory.getSprite(module,{field308:1},null);assert.equal(factory.castDownload(aux),null,'selector1 is the actual XDownload auxiliary, not another live toy');assert.equal(factory.getSprite(module,{field308:5},null),null);
  assert.throws(()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),{...module,sha256:'bad'}),/verified original/);
 }
});
