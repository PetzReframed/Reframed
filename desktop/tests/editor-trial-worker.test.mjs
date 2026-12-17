import test from 'node:test';
import assert from 'node:assert/strict';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {paletteBitmap,CHECK_PALETTE} from '../../tests/petz/custom-breed-fixture.mjs';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserLocalFilesRuntime} from '../../web/petz/browser-local-files-runtime.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';

// Load the worker entry without starting a browser, native game or database.
async function worker(){
 const previous=globalThis.self;
 try{
  globalThis.self={addEventListener(){}};
  return await import('../../web/petz/browser-native-application-worker.js');
 }finally{
  if(previous===undefined)delete globalThis.self;
  else globalThis.self=previous;
 }
}
const {prepareDesktopAssetTrial}=await worker();
function config(){
 const bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 return {desktopBuild:true,desktopAssetEditor:true,assetTrial:{pet:{name,bytes},toy:'Toyz/Tennis Ball.toy'}};
}

test('a trial requires both desktop flags and a matching staged pet file',async()=>{
 const settings=config();
 for(const flag of ['desktopBuild','desktopAssetEditor']){
  await assert.rejects(prepareDesktopAssetTrial({...settings,[flag]:false}),/staged desktop pet/);
 }
 await assert.rejects(prepareDesktopAssetTrial({...settings,assetTrial:null}),/staged desktop pet/);
 settings.assetTrial.pet.name='../'+settings.assetTrial.pet.name;
 await assert.rejects(prepareDesktopAssetTrial(settings),/filename/);
 settings.assetTrial.pet.bytes.fill(0);
 await assert.rejects(prepareDesktopAssetTrial(settings),/pet file/i);
});

test('each pen has private settings and writes only to a copy of its staged pet',async()=>{
 const settings={...config(),assetOverrides:new Map(),desktopResources:true,localFilesActive:true,
  customBreedsActive:true,modsActive:true,mods:{enabled:true},desktopSaverMode:'showcase'};
 const {uiConfiguration,optionStorage,petStorage}=await prepareDesktopAssetTrial(settings);
 for(const key of ['desktopResources','localFilesActive','customBreedsActive','modsActive','mods','desktopSaverMode']){
  assert.equal(Object.hasOwn(uiConfiguration,key),false);
 }
 assert.equal(uiConfiguration.assetOverrides,settings.assetOverrides);
 assert.equal(uiConfiguration.assetTrial.toy,settings.assetTrial.toy);
 assert.equal(uiConfiguration.assetBackground,false);
 assert.equal(uiConfiguration.skipPregame,true);
 const {name,bytes}=settings.assetTrial.pet;
 const [mounted]=petStorage.mountFiles();
 assert.equal(mounted.path,'C:\\Petz\\Adopted Petz\\'+name);
 assert.deepEqual(mounted.bytes,bytes);
 assert.notEqual(mounted.bytes.buffer,bytes.buffer);
 optionStorage.setItem('sound','off');
 petStorage.commit({name,bytes:Uint8Array.of(42),stat:mounted.stat});
 assert.deepEqual(petStorage.mountFiles()[0].bytes,Uint8Array.of(42));
 const fresh=await prepareDesktopAssetTrial(settings);
 assert.equal(fresh.optionStorage.length,0);
 assert.equal(fresh.optionStorage.getItem('sound'),null);
 assert.deepEqual(fresh.petStorage.mountFiles().map(f=>f.bytes),[bytes]);
});

test('a trial takes only a six-digit color for its private Playpen background',async()=>{
 const settings=config();
 settings.assetTrial.background='#9bC8bc';
 const {uiConfiguration}=await prepareDesktopAssetTrial(settings);
 assert.deepEqual(uiConfiguration.assetTrial.background,[155,200,188]);
 settings.assetTrial.background='#9bc8bc00';
 await assert.rejects(prepareDesktopAssetTrial(settings),/background color/);
});

test('a trial mounts its own palette and loose texture through the game readers',async()=>{
 const settings=config(),bytes=paletteBitmap(CHECK_PALETTE);
 settings.assetTrial.files=['palettes','textures'].map(folder=>({folder,name:'Coat.bmp',bytes}));
 const {trialFiles}=await prepareDesktopAssetTrial(settings);
 bytes.fill(0);
 const catalog=await trialFiles.catalog({breeds:[]});
 assert.deepEqual(catalog.snapshot().failed,[]);
 assert.equal(catalog.snapshot().palettes.length,1);
 const world={},filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz\\Resource'],currentDirectory:'C:\\Petz'});
 const runtime=createBrowserLocalFilesRuntime({filesystem,world,open:trialFiles.open});
 await trialFiles.mount(catalog,()=>runtime);
 const path=world.localTexturePath('coat.bmp');
 assert.equal(path,'C:\\Petz\\Resource\\Textures\\Coat.bmp');
 assert.deepEqual(filesystem.fileBytes(path),paletteBitmap(CHECK_PALETTE));
 const fresh=await prepareDesktopAssetTrial(config());
 assert.equal(await fresh.trialFiles.catalog({breeds:[]}),null);
 await fresh.trialFiles.mount(null,assert.fail);
 await assert.rejects(trialFiles.mount(catalog,()=>({sync:async()=>({applied:false})})),/Could not mount/);
 await assert.rejects(trialFiles.mount({snapshot:()=>({failed:[{fileName:'Coat.bmp',code:'load'}]})},assert.fail),/Could not load/);
});

test('a trial rejects unsupported, mismatched, unsafe and duplicate file entries',async()=>{
 const settings=config(),file={folder:'textures',name:'Coat.bmp',bytes:paletteBitmap(CHECK_PALETTE)};
 for(const files of [null,[null],[{...file,folder:'skinz'}],[{...file,folder:'catz',name:'Coat.cat'}],
  [{...file,folder:'dogz',name:'Coat.dog'}],[{...file,name:'../Coat.bmp'}],[{...file,bytes:file.bytes.slice(1)}],
  [file,{...file,name:'coat.bmp'}],Array(33).fill(file)]){
  await assert.rejects(prepareDesktopAssetTrial({...settings,assetTrial:{...settings.assetTrial,files}}));
 }
});
