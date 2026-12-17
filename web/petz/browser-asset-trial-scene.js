import {nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {createNativePlaypenArea} from './native-playpen-area.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {drainTrialScene} from './browser-asset-trial-cleanup.js';

// Construct just the native Playpen body. Normal initialization would add it
// to Go To, load toys from storage and bring the Case and resident pets along.
// A private Area never enters the room list, travel history or saved hosts.
export function openTrialScene(context){
 const {world,heap,manager,stage}=context;
 const home=manager.field4.fieldc,pending=manager.field14.fieldc;
 const shell=world.getShlGlobals(),tip=heap.bytes(shell,0x3f1,1)[0],admission=shell.field370,mode=shell.field274;
 const retiring=world.retiringDormantRoom;
 const search=world.nativeCaseSearch?.text();
 const renderer=world.global668e30,backdrop=renderer.field4,brightness=renderer.fieldb8;
 const membership=createNativeSceneMembership(world),cursor=world.global66a338;
 const raw=world.allocateNativePetConstruction(0xaf4);
 if(!raw)throw Error('Could not allocate the Test Pen.');
 heap.bytes(raw).fill(0);
 let area,tile,restoreStage,moved=false;
 try{area=createNativePlaypenArea(world).construct(raw);}
 catch(error){world.freeNativePetConstruction(raw);throw error;}
 const name=Uint8Array.from('Test Pen\0',c=>c.charCodeAt(0));
 area.field32a.set(name);
 area.field9.set(name);
 area.flag8=1;
 area.field10c=3;
 area.field6a4=0;
 // The solid tile is already visible. Skip the normal room's fade from black.
 area.field9c4=0;
 area.flag9c9=0;
 area.field9cc=0x3f800000;
 function restore(){
  restoreStage?.();
  world.assignWorldSceneReference(manager.field4,home);
  world.assignWorldSceneReference(manager.field14,pending);
  renderer.fieldb8=brightness;
  shell.field370=admission;
  shell.field274=mode;
  heap.bytes(shell,0x3f1,1)[0]=tip;
  renderer.field4=backdrop;
  renderer.flag10=1;
  if(tile)createNativeSurfaceDestruction(world).invoke(tile,tile.field0,0,1);
  const head=area.fieldae8;
  try{createNativeAreaHeadDeletion(world).invoke(area,head,head.field0,8,1);}
  finally{world.retiringDormantRoom=retiring;}
  if(search)world.nativeCaseSearch.setText(search);
  membership.collectOrdinals(manager);
 }
 try{
  const surface=world.allocateNativePetConstruction(0xac);
  if(!surface)throw Error('Could not allocate the Test Pen background.');
  heap.bytes(surface).fill(0);
  const surfaces=createNativeWorldRendererSurfaces(world);
  tile=surfaces.constructSurface(surface);
  surfaces.initializeSurface(tile,{field0:0,field4:0,field8:640,fieldc:400},24,0,1,0);
  world.retiringDormantRoom=true;
  world.nativeCaseSearch?.close();
  world.nativeCaseMenuToggle?.close();
  world.nativeCameraOptions?.endUpdate();
  heap.bytes(shell,0x3f1,1)[0]=0;
  shell.field370=0x7fffffff;
  shell.field274=2;
  world.assignWorldSceneReference(manager.field14,null);
  world.assignWorldSceneReference(manager.field4,area);
  membership.rebindEquivalentArea(cursor,area);
  moved=true;
  renderer.field4=tile;
  renderer.fieldb8=0x3f800000;
  renderer.flag10=1;
  restoreStage=stage.openTrial();
  membership.collectOrdinals(manager);
  return {area,async close(){
   membership.rebindEquivalentArea(cursor,home);
   try{await drainTrialScene(context,area);}
   finally{restore();}
  }};
 }catch(error){
  if(moved)membership.rebindEquivalentArea(cursor,home);
  restore();
  throw error;
 }
}

// The caller resolves a supported starter toy before entering the Playpen.
export function spawnTrialToy({world},path){
 if(!path)return null;
 const spawner=createNativeToySpawn(world),toy=spawner.spawn(path);
 if(!toy)throw Error('Could not load the selected toy in the Playpen.');
 spawner.toyVirtual(toy,toy.execution.field0,0x2d8,1,0);
 createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);
 return toy;
}

// Edibles may already be gone. The trial pet's close drains scene changes.
export function removeTrialToy({world,heap},toy){
 if(toy&&nativeRuntimeOptionalOwner(heap,toy)&&!toy.execution.flag1c8){
  createNativeActorRemoval(world).invoke(toy,toy.execution.field0,0x6c,1);
 }
}
