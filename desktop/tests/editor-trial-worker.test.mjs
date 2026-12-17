import test from 'node:test';
import assert from 'node:assert/strict';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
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
