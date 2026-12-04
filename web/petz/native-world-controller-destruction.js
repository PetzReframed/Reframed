import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {invokeNativeDesktopArea} from './native-desktop-area.js';
import {invokeNativeScreenSaverArea} from './native-screen-saver-area.js';
import {invokeNativePlaypenArea} from './native-playpen-area.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {createNativeEditorAreaLifecycle} from './native-editor-area-lifecycle.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeAreaVectorRetirement} from './native-area-vector-retirement.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_WORLD_CONTROLLER_TABLE,NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE,createNativeWorldControllerConstruction} from './native-world-controller-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {clearNativeBehaviorRegistries} from './native-behavior-registry.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {nativeOberonSceneReferences,NATIVE_OBERON_REFERENCE_VTABLE} from './native-oberon-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAdoptionAreaLifecycle} from './native-adoption-area-lifecycle.js';
import {createNativeOptionWriting} from './native-option-writing.js';

// Complete4f2120..4f2185 deleting controller,4cd360..4cd42a world retirement,
// and4d7ad0..4d7b02 PetzInfo retirement. CRT global vectors remain separate.
export function createNativeWorldControllerDestruction(world){
 const fail=n=>{throw Error(`Native world controller destruction requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n];
 function retireInfos(){
  if(global('global66aa14')<=0)return;
  for(let i=0;;i++){
   const vector=global('global66aa10'),h=nativeRuntimeMemoryFor(vector);if(!h)fail('actual PetzInfo vector');const info=h.readPointer(vector,i*16+12);
   if(!nil(info)){const table=info.field0;if(world.invokeNativeControllerInfoDestructor===undefined)createNativePetzInfoDestruction(world).invoke(info,table,0,1);else call('invokeNativeControllerInfoDestructor',info,table,0,1);}
   const count=global('global66aa14');if(i+1>=count)break;
  }
 }
 function retireWorld(manager){
  const h=nativeRuntimeMemoryFor(manager);if(!h)fail('actual Oberon manager');const bytes=call('getNativeWorldControllerRetirementStackBytes',256);if(!(bytes instanceof Uint8Array)||bytes.length!==256)fail('256 automatic bytes');const raw=h.registerStackStorage(bytes);
  const active=h.readPointer(manager,0x10);
  if(!nil(active)){
   const table=active.field0;
   if(world.invokeNativeControllerAreaVirtual!==undefined)call('invokeNativeControllerAreaVirtual',active,table,0x74);
   else if(table?.address===0x5b7b10&&world.desktopSceneAvailable)invokeNativeDesktopArea(world,active,0x74);
   else if(table?.address===0x5b5d84)invokeNativeScreenSaverArea(world,active,0x74);
   else if(isNativePlaypenAreaTable(table))invokeNativePlaypenArea(world,active,0x74);
   else if(isNativeEditorAreaTable(table))createNativeEditorAreaLifecycle(world).invoke(active,table,0x74);
   else if(isNativeSceneAreaTable(table))createNativeSceneAreaVirtuals(world).invoke(active,table,0x74);
   else if(isNativeNurseryAreaTable(table))createNativeNurseryLifecycle(world).invoke(active,table,0x74);
   else if(isNativeFamilyRoomAreaTable(table))createNativeFamilyRoomLifecycle(world).invoke(active,table,0x74);
   else if(isNativeAdoptionAreaTable(table))createNativeAdoptionAreaLifecycle(world).invoke(active,table,0x74);
   else fail('canonical active Area exit');
   const live=h.readPointer(manager,0x10),source=h.bytes(live,0x32a),length=source.indexOf(0);if(length<0||length>=256)fail('bounded terminated Area name');bytes.set(source.subarray(0,length+1));
   const name=String.fromCharCode(...bytes.subarray(0,length));
   if(name!=='Screen Saver'){
    if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(global('global6658d0'),"Oberon's Area",bytes,length+1,1);
    else call('writeNativeShellOption477ab0',global('global6658d0'),"Oberon's Area",bytes,length+1,1);
   }
  }
  const count=manager.field38,storage=manager.field34;
  if(world.deleteNativeWorldAreaVector4cf1f0===undefined)createNativeAreaVectorRetirement(world).destroy(storage,count);else call('deleteNativeWorldAreaVector4cf1f0',storage,count);
  const retired=manager.field38,rows=retired?nativeOberonSceneReferences(manager.field34):[],links=createNativeReferenceLink(world);
  for(let i=0;i<retired;i++){const row=rows[i],table=row.field0;if(table===NATIVE_OBERON_REFERENCE_VTABLE)links.destroy(row,0);else call('destroyRetainedReference',row,0);}
  manager.field38=0;
  // Active Hosts persist while all their dependencies are still live.
  world.destroyDormantRoomAreas?.();
  h.releaseStackStorage(raw);
 }
 function deleteController(controller,flags){
  const h=nativeRuntimeMemoryFor(controller);if(!h||h.bytes(controller).length!==4||h.readPointer(controller,0)!==NATIVE_WORLD_CONTROLLER_TABLE)fail('canonical four-byte controller');
  h.writePointer(controller,0,NATIVE_WORLD_CONTROLLER_TABLE);
  if(world.retireNativeControllerWorld4cd360===undefined)retireWorld(global('global66a810'));else call('retireNativeControllerWorld4cd360',global('global66a810'));
  const count=global('global66a7c4'),storage=global('global66a7c0'),rows=createNativeWorldControllerConstruction(world),links=createNativeReferenceLink(world);
  for(let i=0;i<count;i++){const row=rows.refAt(storage,i),table=row.field0;if(table===NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE)links.destroy(row,0);else call('invokeNativeWorldControllerReferenceVirtual',row,table,8,0);}
  world.global66a7c4=0;
  if(world.clearNativeControllerBehavior50bdf0===undefined)clearNativeBehaviorRegistries(world);else call('clearNativeControllerBehavior50bdf0');
  if(world.retireNativeControllerInfos4d7ad0===undefined)retireInfos();else call('retireNativeControllerInfos4d7ad0');
  if(flags&1)call('freeNativePetConstruction',controller);return controller;
 }
 return{deleteController,retireWorld,retireInfos};
}
