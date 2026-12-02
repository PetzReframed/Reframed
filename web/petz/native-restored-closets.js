import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {registerNativeScenePropTables} from './native-kitchen-prop-tables.js';
import {createNativeClothesCloset,NATIVE_CLOTHES_CLOSET_TABLES} from './native-clothes-closet.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';

// Area_ClothesCloset and Area_ToyCloset::SetAdjRegion. Each XRegion occupies 52 bytes.
const regions={
 'Clothes Closet':{
  3:[[0,0,100,185],[0,185,104,307],[100,0,173,50],[544,0,1024,50],[618,50,1024,105],
     [617,105,816,160],[615,160,798,186],[614,186,769,257],[612,257,712,307],[910,105,1024,155],
     [929,155,1024,237],[948,237,1024,307],[859,105,910,118]],
  5:[[780,360,920,380]],9:[[660,345,661,346]],13:[[701,252,746,310]],
 },
 'Toy Closet':{
  3:[[0,0,70,55],[0,55,78,203],[0,203,82,327],[500,0,925,49],[500,49,901,57],[491,57,890,76],
     [491,76,917,183],[489,183,603,200],[489,200,580,248],[488,248,549,302],[495,302,561,327],
     [714,183,917,196],[730,196,909,222],[730,222,885,248],[767,248,885,281],[767,281,798,328],[822,281,935,328]],
  5:[[900,380,1020,430]],13:[[788,272,833,330]],
 },
};
const rectangle=([field0,field4,field8,fieldc])=>({field0,field4,field8,fieldc});
const tables=new WeakMap();
function closetTables(module){
 if(!tables.has(module)){
  const at=rva=>Object.freeze({module,rva}),value={root:at(0x36d8),member:at(0x36c8),head:at(0x36b8)};
  registerNativeScenePropTables('salonclosetcase',value.root,NATIVE_CLOTHES_CLOSET_TABLES.host);
  tables.set(module,value);
 }
 return tables.get(module);
}

export function createNativeRestoredClosets(world){
 function shellMode(name){
  if(name==='Toy Closet')return 1;
  if(name==='Clothes Closet')return 2;
  throw Error('Unknown restored closet: '+name);
 }
 function configureRegions(area,name){
  shellMode(name);
  const heap=nativeRuntimeMemoryFor(area),storage=area.field668,owner=heap.owner(storage);
  const offset=heap.bytes(storage).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);
  const region=createNativeRegionAdd(world);
  for(const [index,rectangles] of Object.entries(regions[name])){
   const start=offset+Number(index)*52;
   views.pointers.add(start);views.pointers.add(start+12);
   const target=views.record(start,52);
   for(const bounds of rectangles)region.add(target,rectangle(bounds));
  }
 }
 function initialize(area,name){
  shellMode(name);
  const module=area.field0.module,t=closetTables(module),closets=createNativeClothesCloset(world);
  createNativeDownloadAreaInitialization(world).initialize(area);
  if(name==='Toy Closet'){
   const ledges=createNativeAdoptionAreaInitialization(world);
   const ledge=ledges.constructLedge(closets.allocate(48),rectangle([600,300,715,305]),1,1);
   ledges.appendLedge(area,ledge);
  }
  const actor=closets.construct(closets.allocate(0x3d34),1,name),s=actor.execution;
  s.field0=t.root;s.field364c.field0=t.member;s.field3d28.field0=t.head;
  (world.restoredClosets??=new Map()).set(name,actor);
  closets.init(actor,world.mapNativeLoadInfoId(1000),area.fieldaec);
  createNativeSceneMembership(world).moveToArea(world.global66a810,actor,area,-1);
 }
 function destroy(area,name){
  const actor=world.restoredClosets?.get(name);
  if(!actor)return;
  createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);
  world.restoredClosets.delete(name);
 }
 return {initialize,configureRegions,destroy,shellMode};
}
