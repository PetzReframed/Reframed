import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,nativeItemTemplateResources} from '../../web/petz/native-texture-resources.js';
import {createNativeToyModulePlatform,installNativeItem,detachNativeItem} from '../../web/petz/native-starter-toy-module-platform.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {nativeToySprayEffect} from '../../web/petz/native-breed-load-info.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {createNativeSpriteFood} from '../../web/petz/native-sprite-food.js';
import {createNativeSpriteTreatBox} from '../../web/petz/native-sprite-treat-box.js';
import {createNativeSpriteSpray} from '../../web/petz/native-sprite-spray.js';
import {createNativeYellowCatDancer} from '../../web/petz/native-yellow-cat-dancer.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_LEGACY_TOY_LOAD_INFO} from '../../web/petz/native-legacy-toy-load-info.js';
import {createNativeRuntimeModulePlatform} from '../../web/petz/native-runtime-module-platform.js';
import {createNativeRuntimeCatalogScan} from '../../web/petz/native-runtime-catalog-scan.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';

const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const path=container=>'\\Resource\\'+container.replaceAll('/','\\');
const art=(...bytes)=>({type:'SPR',name:'ART',language:'1033',bytes:Uint8Array.from(bytes)});
const dispensers=new Map([
 ['Toyz/Coal Bag.toy',{id:10089,childId:10090,child:'Coal',create:createNativeCoalBag}],
 ['Toyz/Bone Treat Box.toy',{id:10075,childId:10076,child:'Bone Treat',create:createNativeSpriteTreatBox}],
 ['Toyz/Candy Hearts.toy',{id:10073,childId:10074,child:'Candy Heart',create:createNativeSpriteTreatBox}],
 ['Toyz/Cheese.toy',{id:10030,childId:10176,child:'Cheese Crumb',create:createNativeSpriteFood}],
 ['Toyz/Love Potion Bottle.toy',{id:10117,childId:10118,child:'Love Mist',create:createNativeSpriteSpray}],
 ['Toyz/Water Spray Bottle.toy',{id:10063,childId:10064,child:'Mist',create:createNativeSpriteSpray}],
 ['Toyz/Yellow Cat Dancer.toy',{id:10028,childId:10029,child:'Pom-Pom',create:createNativeYellowCatDancer}]
]);

// Exercise the real catalog, loader and factories with small synthetic
// descriptor and appearance rows. No original installation is needed.
function fixture(templateId='Toyz/Tennis Ball.toy',overrides,trial){
 const toy=templateId.endsWith('.toy'),kind=toy?'toy':'clothes';
 const legacy=NATIVE_LEGACY_TOY_LOAD_INFO.find(row=>row.container===templateId)?.records[0];
 const dispenser=dispensers.get(templateId),family=legacy||dispenser;
 const stock=(family?NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:toy?NATIVE_TOY_RESOURCE_INVENTORY:NATIVE_GARMENT_RESOURCE_INVENTORY).find(row=>row.container===templateId);
 const originalId=legacy?.originalId??dispenser?.id??(toy?10103:15001),name=templateId.split('/')[1],stem=name.slice(0,-4);
 const block=new Uint8Array(32+stem.length*2),strings=new DataView(block.buffer);
 strings.setUint16(18,stem.length,true);
 for(let i=0;i<stem.length;i++)strings.setUint16(20+i*2,stem.charCodeAt(i),true);
 const bytes=new Uint8Array(dispenser?148:76),descriptor=new DataView(bytes.buffer);
 if(legacy)bytes.set(new TextEncoder().encode(legacy.internalName),4);
 descriptor.setInt32(0,dispenser?2:1,true);descriptor.setInt32(68,originalId,true);descriptor.setInt32(72,3,true);
 if(dispenser){
  bytes.set(new TextEncoder().encode(dispenser.child),108);
  descriptor.setInt32(140,dispenser.childId,true);descriptor.setInt32(144,1,true);
 }
 const registry=createNativeResourceModuleRegistry(overrides,trial),resources=[
  {type:'6',name:'63',bytes:block},{type:'10',name:'1003',bytes},art(1)
 ].map(({bytes,...metadata})=>({bytes,metadata:Object.freeze({...metadata,container:templateId,size:bytes.length})}));
 const modules=registerNativeResourceModules(registry,[{module:stock,resources}]);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,...registry.hostServices,global66a348:null,global66a34c:0,global66a350:0,
  getNativeLoadInfoStackBytes:n=>new Uint8Array(n),getShlGlobals:()=>null,getRawMemoryErrorState:()=>({code:0}),
  queueNativeResourceLibraryModule:module=>world.freeLibrary(module),nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const libraries=createNativeResourceLibrary(world);
 world.getRawMemoryLibrary=library=>libraries.clone(library);
 world.getRawMemoryLibraryHandles=library=>libraries.handles(library);
 const factory=(family?createNativeFamilyRoomToyFactory:toy?createNativeStarterToyFactory:createNativeGarmentFactory)(world,heap);
 const platform=createNativeToyModulePlatform({provider:{moduleRegistry:registry,modules},factory,resourceRoot:'.\\Resource'},[stock]);
 Object.assign(world,createNativeRuntimeModulePlatform([platform]).hostServices);
 const original={kind,name,container:templateId,templateId,originalId,id:originalId};
 const alias={...original,name:'Custom '+name,container:templateId.replace(name,'Custom '+name),id:toy?14998:30001};
 const catalog=createNativeDownloadRegistry(world,heap),scanner=createNativeRuntimeCatalogScan(world);
 const read=module=>{
  const handle=world.loadResource(module,world.findResource(module,'ART','SPR'));
  try{return Array.from(world.lockResource(handle));}finally{world.freeResource(handle);}
 };
 return {world,registry,original,alias,stock,catalog,read,loader:createNativeDownloadLoading(world,heap),
  scan:item=>scanner.load(catalog.toyVector,2,path(item.container))};
}

for(const template of ['Toyz/Tennis Ball.toy','Clothes/Red Sweater.clo','Clothes/Antlers.clo']){
 test(template+' uses one complete File Manager replacement until the editor appearance is uncovered',()=>{
  const overrides=new Map([[template,[art(9)]]]);
  const {registry,original,stock,read}=fixture(template,overrides);
  assert.deepEqual(read(stock),[9]);
  installNativeItem(registry,original,[]);
  assert.deepEqual(read(stock),[1]);
  detachNativeItem(registry,original);
  assert.deepEqual(read(stock),[9]);
  overrides.delete(template);
  assert.deepEqual(read(stock),[1]);
 });
 test(template+' can be replaced, restored and re-added while old shelves release their handles',()=>{
  const {world,registry,original,alias,stock,read}=fixture(template);
  const name='.'+path(alias.container);
  installNativeItem(registry,original,[art(2)]);
  installNativeItem(registry,alias,[art(3)]);
  const old=world.loadLibraryA(name);
  const undo=detachNativeItem(registry,alias);
  assert.equal(world.loadLibraryA(name),null);
  assert.throws(()=>installNativeItem(registry,alias,[{...art(4),type:'10'}]),/invalid item/);
  undo();
  assert.equal(world.loadLibraryA(name),old);
  world.freeLibrary(old);
  detachNativeItem(registry,alias);
  installNativeItem(registry,alias,[art(5)]);
  const fresh=world.loadLibraryA(name);
  assert.notEqual(fresh,old);
  assert.deepEqual(read(old),[3]);
  assert.deepEqual(read(fresh),[5]);
  world.freeLibrary(old);
  world.freeLibrary(fresh);
  const restore=detachNativeItem(registry,original);
  assert.deepEqual(read(stock),[1]);
  restore();
  assert.deepEqual(read(stock),[2]);
  detachNativeItem(registry,original);
  installNativeItem(registry,original,[art(6)]);
  assert.deepEqual(read(stock),[6]);
  assert.equal(registry.diagnostics().outstandingLoads,0);
 });
 test(template+' and a custom item keep distinct catalog, actor and appearance identities',()=>{
  const {world,registry,original,alias,stock,catalog,read,loader,scan}=fixture(template);
  assert.equal(installNativeItem(registry,original,[art(2,3)]),null);
  const edit=art(4,5,6);
  assert.equal(installNativeItem(registry,alias,[edit]),alias.container);
  edit.bytes.fill(0);
  const [source]=nativeItemTemplateResources(registry,template);
  assert.deepEqual(source,art(1));
  source.bytes.fill(9);
  assert.deepEqual(nativeItemTemplateResources(registry,template),[art(1)]);
  assert.throws(()=>nativeItemTemplateResources(registry,alias.container),/verified item/);
  scan(original);scan(alias);
  assert.equal(catalog.toyVector.field4,2);
  for(const item of [original,alias]){
   const savedPath=path(item.container),row=catalog.findPath(2,savedPath,0);
   assert.equal(row.field0,item.id);
   assert.equal(text(row.field102),item.name.slice(0,-4));
   const actor=loader.load(2,savedPath,0),s=actor.execution;
   assert.equal(world.castNativeScreensaverDownloadToy(actor),actor);
   assert.equal(s.field0.module,stock);
   assert.equal(s.field3692,item.id);
   assert.equal(text(s.field3896),savedPath);
   assert.equal(s.field4.field10.container,item.container);
   assert.deepEqual(read(s.field4.field10),item===original?[2,3]:[4,5,6]);
  }
  assert.equal(registry.diagnostics().outstandingLoads,0);
 });
}

test('only an imported ray gets an effect, even when a normal spray uses the same path later',()=>{
 const {registry,original,alias,catalog,loader,scan}=fixture('Toyz/Water Spray Bottle.toy');
 scan(original);
 const effect=item=>nativeToySprayEffect(loader.load(2,path(item.container),0));
 assert.equal(catalog.findPath(2,path(alias.container),0),null);
 installNativeItem(registry,{...alias,sprayEffect:'sleep'},[art(2)]);
 scan(alias);
 assert.equal(effect(alias),'sleep');
 assert.equal(effect(original),undefined);
 detachNativeItem(registry,alias);
 installNativeItem(registry,alias,[art(3)]);
 assert.equal(effect(alias),undefined);
});

for(const [template,{childId,child,create}] of dispensers){
 test(template+' dispenses from its own file alongside positive and high-ID clones',()=>{
  const {world,registry,original,alias,stock,catalog,read,loader,scan}=fixture(template);
  const high={...alias,name:'High.toy',container:'Toyz/High.toy',id:65534};
  assert.throws(()=>installNativeItem(registry,{...alias,id:childId},[]),/ID already/);
  installNativeItem(registry,alias,[art(2)]);
  installNativeItem(registry,high,[art(3)]);
  scan(high);scan(original);scan(alias);
  assert.equal(catalog.toyVector.field4,6);
  for(const [item,id,pixel] of [[original,original.id,1],[alias,alias.id,2],[high,-2,3]]){
   const file=path(item.container),parent=loader.load(2,file,0);
   assert.equal(catalog.findPath(2,file,0).field0,id);
   assert.equal(parent.execution.field3692,id);
   const s=create(world).dispense(parent).execution;
   assert.equal(s.field0.module,stock);
   assert.equal(s.field3692,childId);
   assert.equal(s.field39a8&2,0);
   assert.equal(text(s.field3696),child);
   assert.equal(text(s.field3896),file);
   assert.equal(s.field399c,1);
   assert.equal(s.field4.field10,parent.execution.field4.field10);
   assert.deepEqual(read(s.field4.field10),[pixel]);
  }
 });
}

function pattern(blue){
 const bytes=new Uint8Array(52),view=new DataView(bytes.buffer);
 view.setUint32(0,40,true);view.setUint32(4,1,true);view.setUint32(8,1,true);
 view.setUint16(12,1,true);view.setUint16(14,8,true);view.setUint32(32,2,true);
 bytes[44]=blue;bytes[48]=1;
 return {type:'BMP',name:'PATTERN',language:'1033',bytes};
}

test('added garment textures stay with their own copies across a trial, removal and rollback',()=>{
 const trial=new Map(),template='Clothes/Red Sweater.clo';
 const {world,registry,original,alias,stock}=fixture(template,undefined,trial);
 const find=module=>world.findResource(module,'pattern','BMP');
 const read=module=>{
  const handle=world.loadResource(module,find(module));
  try{return world.lockResource(handle)[44];}finally{world.freeResource(handle);}
 };
 const replacement=pattern(17);
 installNativeItem(registry,original,[replacement]);
 replacement.bytes.fill(0);
 assert.equal(read(stock),17);
 assert.deepEqual(nativeItemTemplateResources(registry,template),[art(1)]);
 installNativeItem(registry,alias,[]);
 const inherited=world.loadLibraryA('.'+path(alias.container));
 assert.equal(find(inherited),null);
 world.freeLibrary(inherited);
 detachNativeItem(registry,alias);
 installNativeItem(registry,alias,[pattern(32)]);
 const module=world.loadLibraryA('.'+path(alias.container));
 assert.equal(read(module),32);
 assert.throws(()=>world.loadResource(module,find(stock)),/foreign/);
 trial.set(template,[]);
 assert.equal(find(stock),null);
 assert.equal(read(module),32);
 trial.clear();
 const texture=find(stock),lease=world.loadResource(stock,texture);
 const restore=detachNativeItem(registry,original);
 assert.equal(find(stock),null);
 assert.equal(world.lockResource(lease)[44],17);
 world.freeResource(lease);
 restore();
 assert.equal(find(stock),texture);
 assert.equal(read(stock),17);
 detachNativeItem(registry,alias);
 assert.equal(read(module),32);
 world.freeLibrary(module);
 assert.equal(registry.diagnostics().outstandingLoads,0);
});

test('only valid new clothing bitmaps can extend an item without publishing partial edits',()=>{
 const {registry,original,alias,stock,world,read}=fixture('Clothes/Antlers.clo');
 const row=pattern(42);
 for(const invalid of [[row,{...row,name:'Pattern'}],[{...row,language:'65536'}],[{...row,type:'CLZ'}],[{...row,bytes:Uint8Array.of(1)}]]){
  assert.throws(()=>installNativeItem(registry,original,[art(7),...invalid]));
  assert.throws(()=>installNativeItem(registry,alias,invalid));
 }
 assert.equal(world.findResource(stock,row.name,row.type),null);
 assert.deepEqual(read(stock),[1]);
 installNativeItem(registry,alias,[row]);
 const toy=fixture();
 for(const item of [toy.alias,toy.original])assert.throws(()=>installNativeItem(toy.registry,item,[row]),/invalid item/);
});

test('a custom Dogbed keeps its own ID alongside the original compatibility ID',()=>{
 const {registry,original,alias,catalog,scan}=fixture('Toyz/Dogbed.toy');
 assert.throws(()=>installNativeItem(registry,{...alias,id:14000},[]),/unused item ID/);
 assert.equal(installNativeItem(registry,alias,[]),alias.container);
 scan(original);scan(alias);
 assert.equal(catalog.findPath(2,path(original.container),0).field0,14000);
 assert.equal(catalog.findPath(2,path(alias.container),0).field0,alias.id);
});

test('item registration rejects invalid IDs, collisions and non-appearance rows without changing stock',()=>{
 const {registry,original,alias,stock,read}=fixture();
 for(const id of [0,15000,65535,original.id])assert.throws(()=>installNativeItem(registry,{...alias,id},[]));
 assert.throws(()=>installNativeItem(registry,{...original,id:alias.id},[]));
 assert.throws(()=>installNativeItem(registry,alias,[art(7),{...art(8),type:'10',name:'1003'}]));
 assert.equal(installNativeItem(registry,alias,[art(7)]),alias.container);
 assert.throws(()=>installNativeItem(registry,{...alias,name:'Other.toy',container:'Toyz/Other.toy'},[]),/ID already/);
 assert.throws(()=>installNativeItem(registry,{...alias,id:alias.id+1},[]),/path/);
 assert.deepEqual(read(stock),[1]);
});

test('shared-Rez 3D toys read stock LNZ from Petz 5 Rez.dll and isolate custom, replacement and trial overrides',()=>{
 const trial=new Map(),template='Toyz/Bone.toy';
 const {world,registry,original,alias,stock}=fixture(template,undefined,trial);
 const rez=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Petz 5 Rez.dll');
 const stockLnz=Uint8Array.from(Buffer.from('[Num Ballz]\r\n7\r\n'));
 const customLnz=Uint8Array.from(Buffer.from('[Num Ballz]\r\n7\r\n[Omissions]\r\n1\r\n'));
 const replacedLnz=Uint8Array.from(Buffer.from('[Num Ballz]\r\n7\r\n[Omissions]\r\n2\r\n'));
 const trialLnz=Uint8Array.from(Buffer.from('[Num Ballz]\r\n7\r\n[Omissions]\r\n3\r\n'));
 registerNativeResourceModules(registry,[{module:rez,resources:[
  {metadata:Object.freeze({type:'LNZ',name:'BONE',language:'1033',container:rez.container,size:stockLnz.length}),bytes:stockLnz},
  {metadata:Object.freeze({type:'LNZ',name:'MILK',language:'1033',container:rez.container,size:stockLnz.length}),bytes:stockLnz}
 ]}]);
 const base=nativeItemTemplateResources(registry,template);
 assert.deepEqual(base.map(r=>r.type+':'+r.name),['SPR:ART','LNZ:BONE']);
 assert.deepEqual(base[1].bytes,stockLnz);
 const findLnz=module=>world.findResource(module,'BONE','LNZ');
 const readLnz=module=>{
  const handle=world.loadResource(module,findLnz(module));
  try{return new Uint8Array(world.lockResource(handle));}finally{world.freeResource(handle);}
 };
 assert.equal(findLnz(stock),null);
 // Wrong shared LNZ name, wrong language, or a non-shared toy must be rejected.
 for(const bad of [
  {type:'LNZ',name:'MILK',language:'1033',bytes:customLnz},
  {type:'LNZ',name:'BONE',language:'1031',bytes:customLnz}
 ]){
  assert.throws(()=>installNativeItem(registry,alias,[bad]),/invalid item/);
  assert.throws(()=>installNativeItem(registry,original,[bad]),/invalid item/);
 }
 const other=fixture('Toyz/Tennis Ball.toy');
 assert.throws(()=>installNativeItem(other.registry,other.alias,[{type:'LNZ',name:'BONE',language:'1033',bytes:customLnz}]),/invalid item/);
 // Standalone custom 3D clone carries its own LNZ and embedded BMP without altering stock Bone.toy.
 const toyPattern=pattern(51);
 installNativeItem(registry,alias,[{type:'LNZ',name:'BONE',language:'1033',bytes:customLnz},toyPattern]);
 const cloned=world.loadLibraryA('.'+path(alias.container));
 assert.deepEqual(readLnz(cloned),customLnz);
 assert.ok(world.findResource(cloned,toyPattern.name,'BMP'));
 assert.equal(findLnz(stock),null);
 // Replacement installs on stock Bone.toy, yields to Test Pen trials and restores on detach.
 installNativeItem(registry,original,[{type:'LNZ',name:'BONE',language:'1033',bytes:replacedLnz}]);
 assert.deepEqual(readLnz(stock),replacedLnz);
 assert.deepEqual(readLnz(cloned),customLnz);
 trial.set(template,[]);
 assert.equal(findLnz(stock),null);
 trial.set(template,new Map([['LNZ:BONE',trialLnz]]));
 assert.deepEqual(readLnz(stock),trialLnz);
 trial.clear();
 assert.deepEqual(readLnz(stock),replacedLnz);
 const restore=detachNativeItem(registry,original);
 assert.equal(findLnz(stock),null);
 restore();
 assert.deepEqual(readLnz(stock),replacedLnz);
 detachNativeItem(registry,alias);
 world.freeLibrary(cloned);
 assert.equal(registry.diagnostics().outstandingLoads,0);
});
