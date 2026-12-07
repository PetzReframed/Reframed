import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativePetLocomotionCase} from '../../web/petz/native-pet-locomotion-case.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeXmasTree,nativeXmasTreeView} from '../../web/petz/native-xmas-tree.js';
const cases=[['Xmas Ornament Box',0],['Xmas Light Box',0],['Xmas Tree',0],['Xmas Ornament Box',1],['Xmas Light Box',1]];
function fixture(name,selector){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>({flag2c:0,flag2d:0}),global66a810:{field4c:null,field50:0},getNativeFamilyRoomPhaseStackBytes:(_a,n)=>new Uint8Array(n),getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n),getNativeXmasBoxStackBytes:(_a,n)=>new Uint8Array(n),getNativeXmasDecorationStackBytes:(_a,n)=>new Uint8Array(n),global66a85c:null,global66a860:0,global66a338:{},global66a088:{fieldc:null}};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=selector;info.field0=100;info.field314=3;
 const actor=factory.getSprite(inventory.find(x=>x.container===`Toyz/${name}.toy`),info,null);
 world.resolveReferenceLinkHead=(a,offset)=>a.execution['field'+offset.toString(16)];
 return {heap,world,actor,close(){actor.execution.field3c24=null;createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.stackDiagnostics().frames,0);}};
}
for(const name of ['Xmas Ornament Box','Xmas Light Box'])for(const [y,speed] of [[150,50],[160,30]])test(`${name} decoration dropped from the tree reaches inherited physics at speed ${speed}`,()=>{
 const f=fixture(name,1),s=f.actor.execution,tree=nativeXmasTreeView(f.world.allocateNativePetConstruction(0x3d84)),route=createNativeToyUpdateVirtuals(f.world);
 tree.execution.field0={tree:true};
 const registry=f.world.allocateNativePetConstruction(4);f.heap.writePointer(registry,0,f.actor);
 f.world.global66a810={field4c:registry,field50:1};s.field3694=123;
 Object.assign(s,{field140:190,field144:y-10,field148:210,field14c:y+10});
 const stop=Object.assign(Error('physics entry reached'),{nativeCode:9});let entered=0;
 f.world.getNativeAlpoPhysicsStackBytes=(actor,n)=>{assert.equal(actor,f.actor);assert.equal(n,0x1f4);entered++;throw stop;};
 const api=createNativeXmasTree(f.world,(actor,table,slot,...args)=>{
  if(actor===tree){assert.equal(slot,0x28);return{field0:100,field4:20,field8:300,fieldc:300};}
  return route(actor,table,slot,...args);
 });
 try{
  assert.throws(()=>api.dropBelow(tree,123),error=>error===stop);
  assert.equal(entered,1);
  const bytes=f.heap.bytes(f.actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  assert.equal(data.getFloat64(0x3bd0,true),speed);assert.equal(data.getFloat64(0x3bd8,true),Math.PI/2);
  assert.equal(f.heap.stackDiagnostics().frames,0);
  assert.throws(()=>route(f.actor,{...s.field0},0x2c0,1),/invokeUnknownNativeToyUpdateVirtual/);
 }finally{f.world.global66a810={field4c:null,field50:0};f.world.freeNativePetConstruction(registry);f.world.freeNativePetConstruction(tree);if(f.heap.stackDiagnostics().frames===0)f.close();}
});
for(const [name,selector] of cases)test(`real ${name} selector ${selector} receives locomotion SetUsed and owns the pending source reference`,()=>{
 const f=fixture(name,selector),s=f.actor.execution;
 try{s.field3c24=null;s.field3b70=7;s.field3b6c=10000;
 // Canonical factory actor provides the actual intrusive reference head.
 createNativePetLocomotionCase(f.world).invoke(f.actor,s.field0,0x274,f.actor);
 assert.equal(s.field3c38,null);assert.equal(s.field3c4c.fieldc,f.actor);assert.equal(s.field3b6c,7);
 assert.equal(s.field3c4c.fieldc,f.actor);assert.notEqual(s.field3c4c.field4,s.field3c4c);
 createNativeToyUpdateVirtuals(f.world)(f.actor,s.field0,0x220,0,0);assert.equal(s.field3c4c.fieldc,null);
 }finally{f.close();}
});
test('actual pet bump loop reaches Christmas SetUsed after overlap and releases its temporary vector',()=>{
 const f=fixture('Xmas Ornament Box',0),pet={execution:{field0:{address:0x5b7e28},field3dd4:null}},source=f.actor;let rows,used=0;
 const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;pet.field130={field4:0};f.world.resolveReferenceLinkHead=a=>{assert.equal(a,pet);return head;};
 const actual=createNativePetLocomotionCase(f.world);f.world.castNativeAreaHost=h=>h;source.execution.field3b64={field0:{address:77}};
 f.world.invokeNativePetLocomotionCaseVirtual=(a,t,slot,...args)=>{
  if(slot===0x350)return 0;if(slot===0x384){const v=args[2];f.world.freeNativePetConstruction(v.field0);rows=f.world.allocateNativePetConstruction(16);const views=createNativeHeapRecordViews(f.heap,rows);for(const o of[0,4,8,12])views.pointers.add(o);const r=views.record(0,16);r.field0={address:88};r.fieldc=source;v.field0=rows;v.field4=v.field8=1;return 1;}
  if(slot===0x28)return{field0:0,field4:0,field8:100,fieldc:100};if(slot===0x33c)return 0;if(slot===0x18c)return 99;if(slot===0x328)return Object.assign(args[0],{field0:20,field4:20,field8:30,fieldc:30});if(slot===0x260)return 1;if(slot===0x2b8){assert.equal(args[0],80);return 1;}
  if(slot===0x274){assert.equal(a,source);assert.equal(args[0],pet);used++;return createNativePetLocomotionCase({...f.world,invokeNativePetLocomotionCaseVirtual:undefined}).invoke(a,t,slot,...args);}throw Error(`unexpected ${slot}`);
 };f.world.invokeNativeLocomotionReferenceVirtual=()=>{};
 try{actual.run(pet);assert.equal(used,1);assert.equal(source.execution.field3c4c.fieldc,pet);assert.equal(head.field4,source.execution.field3c4c);createNativeToyUpdateVirtuals(f.world)(source,source.execution.field0,0x220,0,0);assert.equal(head.field4,head);assert.throws(()=>f.heap.bytes(rows));}finally{source.execution.field3b64=null;f.close();}
});

for(const [name,selector] of cases)test(`real ${name} selector ${selector} no-UsedA release reaches sound at speed threshold`,()=>{
 const f=fixture(name,selector),s=f.actor.execution;let loads=0;
 f.world.registerNativeExitHandler=()=>{};f.world.getNativeAlpoEventSoundStackBytes=(_a,n)=>new Uint8Array(n);
 createNativeAlpoEventSound(f.world).initialize(f.heap.registerStaticStorage(new Uint8Array(0x194)));
 f.world.loadNativeAlpoGlobalSound=()=>{loads++;return 0;};
 s.field3c24=null;const bytes=f.heap.bytes(f.actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 try{for(const speed of[29,30]){data.setFloat64(0x3bd0,speed,true);createNativePetLocomotionCase(f.world).invoke(f.actor,s.field0,0x274,null);assert.equal(loads,speed===30&&!(name==='Xmas Ornament Box'&&selector===1)?1:0);assert.equal(s.field3c38,null);assert.equal(s.field3c4c.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);}}finally{f.close();}
});

import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAutoRollingBall} from '../../web/petz/native-auto-rolling-ball.js';
test('Auto-Rolling Ball collision uses real Ornament Box through the shared router',()=>{
 const f=fixture('Xmas Ornament Box',0),box=f.actor,s=box.execution;
 const ball=createNativeAdoptionStarterToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3d1c),'autoroll',{container:'Toyz/Auto-Rolling Ball.toy',sha256:'6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516'});
 const bytes=f.heap.bytes(ball),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),calls=[];
 f.world.global66a820={field110:[box],field114:1};f.world.getNativeSpriteHolderQueryStackBytes=n=>new Uint8Array(n);
 f.world.notifyNativeToyEvent4cefd0=(...args)=>calls.push(['notify',...args]);
 s.field3c24=null;Object.assign(s,{field140:20,field144:20,field148:60,field14c:60,field3ae4:10,field3b70:7});
 data.setFloat64(0x3bd0,10,true);data.setFloat64(0x3bd8,0,true);data.setFloat64(0x3ca8,20,true);
 const api=createNativeAutoRollingBall(f.world,(a,t,slot,...args)=>{assert.equal(a,ball);if(slot===0x21c)return null;if(slot===0x28)return{field0:0,field4:0,field8:100,fieldc:100};if(slot===0x34)return Object.assign(args[0],{field0:50,field4:50});if(slot===0x2a8){calls.push(['foley',...args]);return;}throw Error(`unexpected ball slot ${slot}`);});
 try{const before=f.heap.diagnostics().heapAllocations;api.collide(ball);
 assert.equal(s.field3c38,null);assert.equal(s.field3c4c.fieldc,ball,'actual ball becomes pending user');assert.equal(s.field3b6c,7);
 assert.equal(data.getFloat64(0x3bd0,true),7);assert.equal(data.getFloat64(0x3ca8,true),14);assert.deepEqual(calls.at(-1),['foley',1,-1]);
 assert.equal(f.heap.diagnostics().heapAllocations,before,'all collision and holder-query vectors retired');assert.equal(f.heap.stackDiagnostics().frames,0);
 }finally{createNativeToyUpdateVirtuals(f.world)(box,s.field0,0x220,0,0);f.close();f.world.freeNativePetConstruction(ball);}
});
