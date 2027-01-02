import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserAssetTrial,prepareTrialPlaypen,trialToy} from '../../web/petz/browser-asset-trial.js';
import {createBrowserPetEditorOptions} from '../../web/petz/browser-pet-editor-options.js';
import {gameFile,gameFilesAvailable} from './game-files.mjs';
import {makeHexedBreed,recolourBallz,paletteBitmap,CHECK_PALETTE} from './custom-breed-fixture.mjs';
import {captureTrialFrame,spawnTrialToy} from '../../web/petz/browser-asset-trial-scene.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from '../../web/petz/native-alpo-construction.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {createNativePlaypenArea} from '../../web/petz/native-playpen-area.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {visitor} from './rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {prepareDesktopAssetTrial} from '../../web/petz/browser-asset-trial-files.js';
import {readSavedPetSections} from '../../web/petz/browser-export-target.js';
import {sealPetCopy} from '../../web/petz/pet-save.js';
import {createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';

function fixture(){
 const bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 const configuration={desktopBuild:true,desktopAssetEditor:true,assetTrial:{pet:{name,bytes}}};
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell=heap.registerStaticStorage(new Uint8Array(0x500)),pixels=heap.registerStaticStorage(new Uint8Array(4));
 heap.bytes(shell,0x3f1,1)[0]=1;
 shell.field370=77;
 shell.field4fc=3;
 const manager={field4:{fieldc:null},field14:{fieldc:null}};
 const world={...heap.hostServices,global66a810:manager,get global66a820(){return manager.field4.fieldc;},
  global668e30:{field4:{field14:1,field18:1,field1c:4,field94:pixels}},
  getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),
  assignWorldSceneReference(ref,area){ref.fieldc=area;},
  initializeNativeSurfacePlatform43d970(tile){
   tile.field14=1;tile.field18=1;tile.field1c=4;tile.field94=heap.registerStaticStorage(new Uint8Array(4));
  },
  getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getReservedAlpoInitializationIds:()=>({entries:[],count:0}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],
  getPettingScene:()=>null,readNativeHostOption(){},writeNativeHostOption:assert.fail};
 const area=createNativePlaypenArea(world).construct(world.allocateNativePetConstruction(0xaf4));
 area.flag8=1;area.field10c=3;
 manager.field4.fieldc=area;manager.field14.fieldc=area;
 const cursor=world.global66a338=createNativePetUtilitySprites(null,world).construct(world.allocateNativePetConstruction(0x3c6c),1);
 createNativeSceneMembership(world).add(area,cursor,-1);
 const events=[],trialOverrides=new Map();
 const context={world,heap,manager,trialOverrides,cancelInput(){assert.notEqual(world.global66a820,area);},
  canStart:()=>true,snapshot:()=>({state:'initialized',phase:2,tick:2,stack:{frames:0}}),
  stage:{openTrial(){
   assert.notEqual(world.global66a820,area);
   assert.equal(world.global66a820.field0,NATIVE_PLAYPEN_AREA_TABLES.root);
   assert.equal(cursor.execution.field3b64,world.global66a820);
   events.push('resize');
   return ()=>events.push('restore');
  }},atRest:operation=>operation(),
  mount:async()=>{events.push('mounted');return ()=>{events.push('unmounted');};},
  openPet:async()=>{throw Error('Draft load failed');}};
 return {configuration,context,shell,events,area};
}

function swatch(name,blue){
 return {folder:'palettes',name:name+'.bmp',bytes:paletteBitmap(Array(256).fill([0,0,blue]))};
}

test('stock toys and worn garments hide installed artwork until the trial closes',async()=>{
 const {configuration,context}=fixture(),{bytes}=configuration.assetTrial.pet;
 const toy=configuration.assetTrial.toy='Toyz/Tennis Ball.toy',garment='Clothes/Antlers.clo';
 const {slots:[start],end}=readSavedPetSections(bytes),hat=start+8*196;
 bytes[hat]=8;
 bytes.set(new TextEncoder().encode('\\Resource\\Clothes\\Antlers.clo'),hat+4);
 bytes.set(new TextEncoder().encode('\\Art\\Sprites\\Toyz\\Antlers\\Antlers.clz'),hat+68);
 sealPetCopy(bytes,end);
 const installed=new Map(),registry=createNativeResourceModuleRegistry(installed,context.trialOverrides);
 const host=registry.hostServices;
 const items=[toy,garment].map(container=>{
  const module={container,size:1,sha256:'template'};
  const metadata={container,type:'BMP',name:'ICON',language:'1033',offset:0,size:1,sha256:'stock'};
  registerNativeResourceModules(registry,[{module,resources:[{metadata,bytes:Uint8Array.of(1)}]}]);
  installed.set(container,[{...metadata,bytes:Uint8Array.of(2)}]);
  return module;
 });
 function read(){
  return items.map(module=>{
   const handle=host.loadResource(module,host.findResource(module,'ICON','BMP'));
   try{return host.lockResource(handle)[0];}finally{host.freeResource(handle);}
  });
 }
 const trial=createBrowserAssetTrial(context);
 await trial.open('#314B63');
 assert.deepEqual(read(),[2,2]);
 let expected=[1,1];
 context.openPet=async()=>{assert.deepEqual(read(),expected);throw Error('Draft load failed');};
 await assert.rejects(trial.run(configuration),/Draft load failed/);
 assert.deepEqual(read(),[2,2]);
 configuration.assetOverrides=new Map([[garment,[{...installed.get(garment)[0],bytes:Uint8Array.of(3)}]]]);
 expected=[1,3];
 await assert.rejects(trial.run(configuration),/Draft load failed/);
 assert.deepEqual(read(),[2,2]);
 await trial.close();
});

test('item-only palettes work on an original worn garment and a toy without installing any palette',async()=>{
 const {configuration,context:{world,heap}}=fixture();
 const {assetTrial}=configuration,{bytes}=assetTrial.pet;
 const {slots:[start],end}=readSavedPetSections(bytes),hat=start+8*196;
 bytes[hat]=8;
 bytes.set(new TextEncoder().encode('\\Resource\\Clothes\\Antlers.clo'),hat+4);
 bytes.set(new TextEncoder().encode('\\Art\\Sprites\\Toyz\\Antlers\\Antlers.clz'),hat+68);
 sealPetCopy(bytes,end);
 assetTrial.toy='Tug Toy.toy';
 assetTrial.petPalette='';
 assetTrial.files=[swatch('Toy',3),swatch('Hat',4)];
 assetTrial.itemPalettes=[{templateId:'Toyz/Tug Toy.toy',palette:'Toy'},{templateId:'Clothes/Antlers.clo',palette:'Hat'}];
 const prepared=prepareDesktopAssetTrial(configuration);
 assetTrial.files[0].bytes.fill(0);
 assetTrial.itemPalettes[0].palette='Hat';
 const trial=await prepared;
 const game=world.global662cd8=new Uint8Array(1024).fill(1);
 const normal=world.nativeHexForPet=()=>({petPalette:'Hat'});
 world.nativeHexOptions={enablePaletteSwaps:false};
 const cleanup=await trial.mount({world,prepareLocalResource:assert.fail,bindPalettes(){
  world.nativePetPalettes=createNativePetPalettes({world,heap});
 }});
 const tables=world.nativePetPalettes;
 const color=path=>tables.aroundFile(path,()=>world.global662cd8[0]);
 assert.equal(color('Toyz/Tug Toy.toy'),3);
 assert.equal(color('Clothes/Antlers.clo'),4);
 assert.equal(color('Clothes/Gray Sweater.clo'),1);
 assert.equal(world.nativeHexForPet,normal);
 await cleanup();
 assert.equal(color('Toyz/Tug Toy.toy'),1);
 assert.equal(world.nativePetPalettes,undefined);
 assert.equal(world.global662cd8,game);
});

test('the trial rolls back the pet palette and item colors on a failed pet load',async()=>{
 const {configuration,context,events}=fixture(),{world,heap}=context;
 const {assetTrial}=configuration;
 assetTrial.toy='Toyz/Tug Toy.toy';
 assetTrial.petPalette='Coat';
 assetTrial.files=[swatch('Coat',3),swatch('Toy',4)];
 assetTrial.itemPalettes=[{templateId:assetTrial.toy,palette:'Toy'}];
 const installed=new Map([['toyz/tug toy.toy','Toy']]);
 world.global662cd8=new Uint8Array(1024).fill(1);
 const tables=world.nativePetPalettes=createNativePetPalettes({world,heap,items:()=>installed,palette:()=>new Uint8Array(1024).fill(9)});
 const color=()=>tables.aroundFile(assetTrial.toy,()=>world.global662cd8[0]);
 context.mount=trial=>trial.mount({world,prepareLocalResource(folder,name,file){events.push([folder,name,!!file]);}});
 context.openPet=async()=>{
  const pet={execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root}};
  assert.equal(world.nativeHexForPet(pet).petPalette,'Coat');
  assert.equal(color(),4);
  throw Error('Draft load failed');
 };
 const trial=createBrowserAssetTrial(context);
 await trial.open('#314B63');
 await assert.rejects(trial.run(configuration),/Draft load failed/);
 assert.equal(world.nativePetPalettes,tables);
 assert.equal(world.nativeHexForPet,undefined);
 assert.equal(color(),9);
 assert.deepEqual(events,['resize',['palettes','Coat.bmp',true],['palettes','Coat.bmp',false]]);
 await trial.close();
});

test('trial palettes require supplied files, the selected toy and garments worn by this pet',async()=>{
 const {configuration}=fixture(),{assetTrial}=configuration;
 assetTrial.toy='Toyz/Tug Toy.toy';
 assetTrial.files=[swatch('Coat',3),swatch('Toy',4)];
 const row={templateId:assetTrial.toy,palette:'Toy'};
 await assert.rejects(prepareDesktopAssetTrial(configuration),/one pet palette/);
 assetTrial.petPalette='Missing';
 await assert.rejects(prepareDesktopAssetTrial(configuration),/pet palette supplied/);
 assetTrial.petPalette='';
 for(const rows of [null,[null],[row,row],[{...row,addballz:'Missing'}],[{...row,palette:null}],
  [{...row,templateId:'Toyz/Tennis Ball.toy'}],[{...row,templateId:'Clothes/Antlers.clo'}],
  [{...row,templateId:'Toyz/../Tug Toy.toy'}],[{...row,unexpected:true}],[{templateId:assetTrial.toy}]]){
  assetTrial.itemPalettes=rows;
  await assert.rejects(prepareDesktopAssetTrial(configuration),/palette|toy|garment/);
 }
});

function draftOptions(trial,context,make){
 return createBrowserPetEditorOptions({
  runtimeSnapshot:context.snapshot,run:context.atRest,makeDraft:trial.makeTemplate,pets:assert.fail,
  preview:{breeds:assert.fail,read:assert.fail},tool:{make,breeds:assert.fail,adopt:assert.fail,replace:assert.fail}
 });
}

test('breed generation needs an empty Test Pen, a single breed and no voice files',async()=>{
 const {context}=fixture(),trial=createBrowserAssetTrial(context),editor=draftOptions(trial,context,assert.fail);
 const file={folder:'catz',name:'Calico.cat',bytes:new Uint8Array(64)};
 const request={age:20,sex:'female',draftFiles:[file]};
 await assert.rejects(editor.template(request),/empty Test Pen/);
 await trial.open('#314B63');
 assert.throws(()=>editor.template({...request,breed:0}),/Unsupported Editor argument/);
 await assert.rejects(editor.template({...request,draftFiles:[]}),/one breed/);
 await assert.rejects(editor.template({...request,draftFiles:[file,{...file,name:'Other.cat'}]}),/one breed/);
 await assert.rejects(editor.template({...request,draftFiles:[file,{...file,folder:'sounds'}]}),/one breed/);
 await assert.rejects(editor.template(request));
 await trial.close();
});

test('a temporary breed and its textures leave the catalog before the original room returns',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const {context,events,area,configuration}=fixture(),{world}=context;
 const parent=gameFile('Resource/Catz/Calico.cat');
 const added={folder:'catz',name:'Hexcat.cat',bytes:makeHexedBreed(parent,{parentName:'Calico',name:'Hexcat',id:21001})};
 const replacement={folder:'catz',name:'Calico.cat',bytes:makeHexedBreed(parent,{lnz:{CA:text=>recolourBallz(text,85)}})};
 const fur={folder:'textures',name:'Fur.bmp',bytes:paletteBitmap(CHECK_PALETTE),transparentIndex:253};
 let mounted=null,texture=false,conflict=false,busy=false;
 context.mount=draft=>draft.mount({
  world,fs:{
   directoryExists:()=>true,fileExists:path=>path.endsWith('\\Calico.cat'),fileMatches:()=>false,
   mountReadOnlyFile(){texture=true;return ()=>{texture=false;};}
  },
  customBreeds:{snapshot:()=>({mounted:conflict?[{fileName:replacement.name}]:[],failed:[]})},
  prepareLocalResource(folder,name,file){assert.equal(folder,'catz');mounted=file?.name??null;events.push([name,!!file]);}
 });
 const atRest=context.atRest;
 context.atRest=async operation=>{
  assert.equal(busy,false);
  busy=true;
  try{return await atRest(operation);}finally{busy=false;}
 };
 const trial=createBrowserAssetTrial(context),{pet}=configuration.assetTrial;
 const started=Promise.withResolvers(),finish=Promise.withResolvers();
 const editor=draftOptions(trial,context,async command=>{
  assert.equal(busy,true);
  assert.deepEqual(command,{age:20,sex:'male',breedPath:'\\Resource\\Catz\\'+mounted});
  assert.equal(texture,true);
  const preview={execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root}};
  assert.equal(world.nativeHexForPet(preview).enableTransparency,true);
  if(mounted===replacement.name)throw Error('Template load failed');
  started.resolve();
  await finish.promise;
  return pet;
 });
 const request=file=>({age:20,sex:'male',draftFiles:[file,fur]});
 const approved=await prepareDesktopAssetTrial({...configuration,assetTrial:{pet,files:[added,fur]}});
 assert.deepEqual(approved.breedPaths,['\\resource\\catz\\'+added.name.toLowerCase()]);
 assert.deepEqual((await prepareDesktopAssetTrial(configuration)).breedPaths,[]);
 await trial.open('#314B63');
 conflict=true;
 await assert.rejects(editor.template(request(replacement)),/cannot replace an installed file/);
 assert.deepEqual(events,['resize']);
 assert.equal(texture,false);
 conflict=false;
 await assert.rejects(editor.template(request(replacement)),/Template load failed/);
 assert.equal(mounted,null);
 assert.equal(texture,false);
 assert.equal(world.localTexturePath,undefined);
 assert.equal(world.nativeHexForPet,undefined);
 const running=editor.template(request(added));
 added.bytes.fill(0);
 await Promise.race([started.promise,running]);
 assert.equal(mounted,added.name);
 await assert.rejects(trial.run(configuration),/already running/);
 const closing=trial.close();
 assert.notEqual(world.global66a820,area);
 finish.resolve();
 assert.deepEqual(await running,{ready:true,made:pet});
 await closing;
 assert.equal(world.global66a820,area);
 assert.equal(texture,false);
 assert.deepEqual(events,['resize',[replacement.name,true],[replacement.name,false],[added.name,true],[added.name,false],'restore']);
});

test('the Test Pen selects the primary actor of portable floor toys and seed packets',()=>{
 const {context:{world}}=fixture();
 world.getNativeHostToyInitializationScratch=(_,n)=>new Uint8Array(n);
 const kinds=new Set();
 for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY){
  const name=trialToy(module.container);
  if(!name)continue;
  assert.equal('Toyz/'+name+'.toy',module.container);
  assert.equal(trialToy(name+'.toy'),name);
  const table=nativeFamilyRoomToyTables(module).root;
  const toy={execution:{field0:table}};
  kinds.add(nativeFamilyRoomToyKind(table));
  world.loadNativeHostToyDownload=(type,path,selector)=>{
   assert.equal(type,2);
   assert.equal(String.fromCharCode(...path.slice(0,path.indexOf(0))),'\\Resource\\Toyz\\'+name+'.toy');
   assert.equal(selector,0);
   return toy;
  };
  world.invokeNativeHostToyVirtual=()=>{};
  world.invokeNativeHostToyParentVirtual=(_,parent,slot,item)=>{
   assert.equal(parent,NATIVE_PLAYPEN_AREA_TABLES.root);
   assert.equal(slot,0x14);
   assert.equal(item,toy);
  };
  assert.equal(spawnTrialToy(world,name,{field0:150,field4:240}),toy);
 }
 assert.deepEqual(kinds,new Set(['brush','pillow','post','shel','tbox','wcan','wwfind']));
 assert.equal(trialToy('Toyz/Tennis Ball.toy'),'Tennis Ball');
});

test('the Test Pen rejects invalid colors and unavailable games before switching rooms',async()=>{
 const {context,configuration,events}=fixture();
 context.canStart=()=>false;
 const trial=createBrowserAssetTrial(context);
 await assert.rejects(trial.run(configuration),/Open the Test Pen/);
 await assert.rejects(trial.open('blue'),/six-digit/);
 await assert.rejects(trial.open('#314B63'),/running room/);
 assert.deepEqual(events,[]);
 assert.equal(trial.active,false);
});

test('opening the Test Pen waits for in-flight idle tasks before checking room readiness',async()=>{
 const {context,events,area}=fixture();
 let saving=true,ready=true;
 const settled=Promise.withResolvers();
 context.canStart=()=>!saving&&ready;
 context.whenIdle=operation=>settled.promise.then(operation);
 const trial=createBrowserAssetTrial(context);
 const opening=trial.open('#314B63');
 await assert.rejects(trial.open('#314B63'),/already open/);
 saving=false;
 settled.resolve();
 await opening;
 assert.equal(trial.active,true);
 assert.notEqual(context.world.global66a820,area);
 await trial.close();
 assert.equal(trial.active,false);
 assert.equal(context.world.global66a820,area);
 assert.deepEqual(events,['resize','restore']);

 const failedIdle=Promise.withResolvers();
 saving=true;
 ready=false;
 context.whenIdle=operation=>failedIdle.promise.then(operation);
 const rejected=trial.open('#314B63');
 saving=false;
 failedIdle.resolve();
 await assert.rejects(rejected,/running room/);
 assert.equal(trial.active,false);
 assert.deepEqual(events,['resize','restore']);
});

test('opening the editor borrows the window once and keeps the empty Test Pen between drafts',async()=>{
 const {context,configuration,shell,events,area}=fixture();
 const {heap,trialOverrides,world}=context;
 const trial=createBrowserAssetTrial(context);
 const original=world.global668e30.field4;
 await trial.open('#314B63');
 await assert.rejects(trial.setPaused(true),/live trial/);
 const pen=world.global66a820;
 assert.notEqual(pen,area);
 assert.equal(trial.active,true);
 assert.equal(trial.ready,false);
 assert.deepEqual([...heap.bytes(world.global668e30.field4.field94)],[99,75,49,0]);
 await assert.rejects(trial.open('#314B63'),/already open/);
 for(const toy of ['../Toyz/Tennis Ball.toy','Petz 5 Rez.dll','Toyz/Hermit Crab.toy',
  'Toyz/../Red Pillow.toy','Toyz/Fake Shell.toy','Toyz/Paint Can.toy','Toyz/Flowers.toy','Toyz/Cuckoo Clock.toy']){
  configuration.assetTrial.toy=toy;
  await assert.rejects(trial.run(configuration),/supports live trials/);
 }
 assert.deepEqual(events,['resize']);
 delete configuration.assetTrial.toy;
 configuration.assetOverrides=new Map([['Toyz/Tennis Ball.toy',[]]]);
 for(let i=0;i<2;i++){
  await assert.rejects(trial.run(configuration),/Draft load failed/);
  await trial.stop();
  assert.equal(world.global66a820,pen);
  assert.equal(world.global66a338.execution.field3b64,pen);
  assert.equal(trialOverrides.size,0);
  assert.equal(trial.active,true);
  assert.equal(trial.ready,false);
 }
 await trial.close();
 await trial.close();
 assert.deepEqual(events,['resize','mounted','unmounted','mounted','unmounted','restore']);
 assert.equal(world.global66a820,area);
 assert.equal(world.global668e30.field4,original);
 assert.equal(context.manager.field14.fieldc,area);
 assert.equal(world.global66a338.execution.field3b64,area);
 assert.equal(trial.active,false);
 assert.equal(shell.field370,77);
 assert.equal(heap.bytes(shell,0x3f1,1)[0],1);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('closing the editor while a draft is loading waits for rollback and restores the room once',async()=>{
 const {context,configuration,events}=fixture();
 const mounted=Promise.withResolvers(),resume=Promise.withResolvers();
 context.mount=async()=>{mounted.resolve();await resume.promise;return ()=>events.push('unmounted');};
 const trial=createBrowserAssetTrial(context);
 await trial.open('#314B63');
 const running=trial.run(configuration);
 await mounted.promise;
 const first=trial.close(),second=trial.close();
 assert.equal(first,second);
 assert.equal(trial.ready,false);
 await assert.rejects(trial.run(configuration),/already running/);
 resume.resolve();
 await assert.rejects(running,/interrupted/);
 await first;
 assert.equal(trial.active,false);
 assert.deepEqual(events,['resize','unmounted','restore']);
});

test('seeds can root across the live Test Pen without changing the ordinary Playpen',async()=>{
 const {context,shell,area}=fixture(),{world}=context;
 const trial=createBrowserAssetTrial(context),seed=createNativeSpriteSeed(world);
 const plantable=(room,x,y,custom=true)=>seed.plantable(room,{field0:x,field4:y},custom);
 await trial.open('#314B63');
 const pen=world.global66a820;
 world.nativeAssetTrial=true;
 shell.field2ac={left:8,top:12,right:1360,bottom:860};
 for(const [x,y] of [[8,12],[1359,12],[8,859],[1359,859],[680,430]]){
  assert.equal(plantable(pen,x,y),1);
  assert.equal(plantable(pen,x,y,false),1);
 }
 for(const [x,y] of [[7,12],[8,11],[1360,12],[8,860]])assert.equal(plantable(pen,x,y),0);
 assert.equal(plantable(area,100,100),0);
 shell.field2ac={left:0,top:0,right:400,bottom:300};
 assert.equal(plantable(pen,0,0),1);
 assert.equal(plantable(pen,399,299),1);
 assert.equal(plantable(pen,680,430),0);
 world.nativeAssetTrial=false;
 await trial.close();
 assert.equal(plantable(world.global66a820,100,100),0);
});

test('the trial centers its pet and keeps later steps and toy moves inside the visible client',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field2ac:{left:0,top:0,right:640,bottom:400}};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,global66ab54:null};
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');
 area.field0=NATIVE_PLAYPEN_AREA_TABLES.root;
 world.global66a820=area;
 const sprite=(table,width,height)=>({execution:{field0:table,field3b64:area,flag3665:1,
  field140:0,field144:0,field148:width,field14c:height}});
 const actor=sprite(NATIVE_PET_CONSTRUCTION_VTABLES.root,128,144);
 const toy=sprite(NATIVE_ALPO_CONSTRUCTION_VTABLES.root,32,32);
 const bounds=({execution:s})=>[s.field140,s.field144,s.field148,s.field14c];
 const data=world.allocateNativePetConstruction(8);
 world.global668e30={field4:{field94:data,field14:1,field18:2,field1c:4}};
 world.getNativeHostToyInitializationScratch=(_,n)=>new Uint8Array(n);
 world.loadNativeHostToyDownload=(type,path,selector)=>{
  assert.equal(type,2);
  assert.equal(String.fromCharCode(...path.slice(0,path.indexOf(0))),'\\Resource\\Toyz\\Daisy Seeds.toy');
  assert.equal(selector,0);
  return toy;
 };
 world.castNativeHostToyDownload=value=>value;
 world.invokeNativeHostToyVirtual=(item,table,slot,...args)=>{
  if(slot===0x38)return createNativeAlpoDrawPoint(item,world).setDrawPoint(...args);
  assert.equal(slot,0x2d8);
 };
 world.invokeNativeHostToyParentVirtual=(host,table,slot,item)=>{
  assert.equal(host,area);
  assert.equal(item,toy);
 };
 assert.equal(prepareTrialPlaypen({world,heap},{actor,toy:'Daisy Seeds'},[12,34,56]),toy);
 assert.deepEqual([...heap.bytes(data)],[56,34,12,0,56,34,12,0]);
 assert.equal(world.global668e30.flag10,1);
 assert.deepEqual(bounds(actor),[256,128,384,272]);
 assert.deepEqual(bounds(toy),[412,251,444,283]);
 assert.equal(prepareTrialPlaypen({world,heap},{toy:'Daisy Seeds'}),toy);
 assert.deepEqual(bounds(toy),[304,184,336,216]);
 const petMove=createNativeAlpoDrawPoint(actor,world);
 petMove.setDrawPoint({},-50,-50);
 assert.deepEqual(bounds(actor),[0,0,128,144]);
 petMove.setDrawRect({field0:645,field4:430,field8:773,fieldc:574});
 assert.deepEqual(bounds(actor),[512,256,640,400]);
 createNativeAlpoDrawPoint(toy,world).setDrawPoint({},750,-30);
 assert.deepEqual(bounds(toy),[608,0,640,32]);
});

test('transparent Test Pen paints an 8-pixel checkerboard tile and captures live RGBA via two-pass compositing',async()=>{
 const {context,shell,area}=fixture(),{world,heap}=context;
 world.initializeNativeSurfacePlatform43d970=tile=>{
  tile.field14=16;tile.field18=16;tile.field1c=48;
  tile.field94=heap.registerStaticStorage(new Uint8Array(16*48));
 };
 const trial=createBrowserAssetTrial(context);
 await trial.open('transparent');
 const tile=world.global668e30.field4,tilePixels=heap.bytes(tile.field94);
 const shade=(x,y)=>[tilePixels[y*48+x*3],tilePixels[y*48+x*3+1],tilePixels[y*48+x*3+2]];
 assert.deepEqual(shade(0,0),[255,255,255]);
 assert.deepEqual(shade(7,7),[255,255,255]);
 assert.deepEqual(shade(8,0),[216,216,216]);
 assert.deepEqual(shade(0,8),[216,216,216]);
 assert.deepEqual(shade(8,8),[255,255,255]);

 // Set up a live offscreen port with a 2-pixel margin around an 8x6 client area.
 shell.field2ac={left:0,top:0,right:8,bottom:6};
 shell.field368=77;
 const surfaceW=12,surfaceH=10,stride=surfaceW*3;
 const portPixels=heap.registerStaticStorage(new Uint8Array(surfaceH*stride));
 const port={field0:{address:0x5aa34c},fieldc:2,field10:2,field14:surfaceW,field18:surfaceH,field1c:stride,field94:portPixels};
 world.global668e30.fieldc=port;
 world.global668e30.flag10=0;
 const penArea=world.global66a820;
 const makeActor=(vtable,l,t,r,b)=>{
  const actor=createNativePetUtilitySprites(null,world).construct(world.allocateNativePetConstruction(0x3c6c),1);
  actor.execution.field0=vtable;
  actor.execution.field140=l;actor.execution.field144=t;actor.execution.field148=r;actor.execution.field14c=b;
  return actor;
 };
 const subject=makeActor(NATIVE_PET_CONSTRUCTION_VTABLES.root,1,1,6,5);
 const tips=world.global66a240=makeActor({address:0x5b7648},0,0,8,6);
 world.global66a338.execution.field140=0;world.global66a338.execution.field144=0;
 world.global66a338.execution.field148=8;world.global66a338.execution.field14c=6;
 const membership=createNativeSceneMembership(world);
 membership.add(penArea,subject,-1);
 membership.add(penArea,tips,-1);
 const setPixel=(x,y,r,g,b)=>{
  const row=surfaceH-1-(port.field10+y),at=row*stride+(port.fieldc+x)*3;
  portPixels[at]=b;portPixels[at+1]=g;portPixels[at+2]=r;
 };
 const blendPixel=(x,y,r,g,b,alpha)=>{
  const row=surfaceH-1-(port.field10+y),at=row*stride+(port.fieldc+x)*3;
  portPixels[at]=Math.round((b*alpha+portPixels[at]*(255-alpha))/255);
  portPixels[at+1]=Math.round((g*alpha+portPixels[at+1]*(255-alpha))/255);
  portPixels[at+2]=Math.round((r*alpha+portPixels[at+2]*(255-alpha))/255);
 };
 world.invokeNativeFramePublicationVirtual=(receiver,_table,slot)=>{
  if(slot!==0x74)return;
  assert.equal(heap.token(receiver),heap.token(subject),'cursor and tips must be excluded');
  setPixel(1,1,0,0,0);       // opaque pure black
  setPixel(2,1,255,255,255); // opaque pure white
  setPixel(3,1,12,34,56);    // opaque color
  blendPixel(4,1,255,0,0,85);// 1/3 alpha red
 };
 const frame=captureTrialFrame(context);
 assert.equal(frame.tick,77);
 assert.equal(frame.width,8);
 assert.equal(frame.height,6);
 const at=(x,y)=>[...frame.rgba.subarray((y*8+x)*4,(y*8+x)*4+4)];
 assert.deepEqual(at(0,0),[0,0,0,0]);
 assert.deepEqual(at(1,1),[0,0,0,255]);
 assert.deepEqual(at(2,1),[255,255,255,255]);
 assert.deepEqual(at(3,1),[12,34,56,255]);
 const semi=at(4,1);
 assert.ok(semi[0]>=252&&semi[1]===0&&semi[2]===0&&Math.abs(semi[3]-85)<=1,String(semi));
 assert.equal(world.global668e30.flag10,1);
 assert.equal(heap.stackDiagnostics().frames,0);
 membership.rebindEquivalentArea(subject,area);
 membership.rebindEquivalentArea(tips,area);
 await trial.close();
});
