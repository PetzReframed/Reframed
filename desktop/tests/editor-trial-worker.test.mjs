import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundTools} from '../src/editor-sounds.js';
import {buildMusic} from '../src/editor-extras-music.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {makeHexedBreed,paletteBitmap,CHECK_PALETTE} from '../../tests/petz/custom-breed-fixture.mjs';
import {gameFile,gameFilesAvailable} from '../../tests/petz/game-files.mjs';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {prepareDesktopAssetTrial} from '../../web/petz/browser-asset-trial-files.js';
import {prepareNativeCustomBreeds} from '../../web/petz/native-custom-breeds.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';

async function resources(){
 const world={},fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz\\Resource'],currentDirectory:'C:\\Petz'});
 const customBreeds=await prepareNativeCustomBreeds({payload:{breeds:[]}});
 return {world,fs,customBreeds,prepareLocalResource(folder,name,file){
  assert.equal(folder,'palettes');
  customBreeds.setPalette(name,file);
 }};
}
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

test('a toy can enter alone, with only the visual resources checked by the item importer',async()=>{
 const settings=config(),{toy:templateId}=settings.assetTrial;
 settings.assetTrial={toy:templateId};
 const alone=await prepareDesktopAssetTrial(settings);
 assert.equal(alone.pet,undefined);
 assert.equal(alone.toy,templateId);
 const toyFile={name:'Edited.toy',bytes:Uint8Array.of(1,2,3)};
 const row={type:'LNZ',name:'Ball',bytes:Uint8Array.of(4,5,6,7)};
 settings.assetTrial={toyFile};
 const imported=await prepareDesktopAssetTrial(settings,async(name,bytes)=>{
  assert.equal(name,toyFile.name);
  assert.deepEqual(bytes,toyFile.bytes);
  return {info:{kind:'toy',templateId},resources:[row]};
 });
 assert.equal(imported.toy,templateId);
 assert.deepEqual(imported.assetOverrides.get(templateId).get('LNZ:BALL'),row.bytes);
 await assert.rejects(prepareDesktopAssetTrial({...settings,assetOverrides:imported.assetOverrides}),/Invalid trial appearance/);
 await assert.rejects(prepareDesktopAssetTrial(settings,async()=>({info:{kind:'clothes'}})),/toy file/);
 for(const assetTrial of [{},{toyFile,toy:templateId},{toy:templateId,pet:null},
  {toy:templateId,itemPalettes:[{templateId:'Clothes/Antlers.clo',palette:''}]}]){
  await assert.rejects(prepareDesktopAssetTrial({...settings,assetTrial}),/pet|toy/);
 }
});

test('the pen takes a private copy of the pet and only the selected trial inputs',async()=>{
 const settings={...config(),assetOverrides:new Map(),desktopResources:true,localFilesActive:true,
  customBreedsActive:true,modsActive:true,mods:{enabled:true},desktopSaverMode:'showcase'};
 const trial=await prepareDesktopAssetTrial(settings);
 assert.deepEqual(Object.keys(trial).sort(),['assetOverrides','background','breedPaths','mount','pet','toy']);
 assert.deepEqual(trial.breedPaths,[]);
 assert.equal(trial.assetOverrides,settings.assetOverrides);
 assert.equal(trial.toy,settings.assetTrial.toy);
 assert.deepEqual(trial.pet,settings.assetTrial.pet);
 assert.notEqual(trial.pet.bytes.buffer,settings.assetTrial.pet.bytes.buffer);
 const world={localTexturePath:assert.fail};
 const cleanup=await trial.mount({world,prepareLocalResource:assert.fail});
 assert.equal(world.trialTexturePath('other.bmp'),null);
 await cleanup();
 assert.equal(world.trialTexturePath,undefined);
 assert.equal(world.localTexturePath,assert.fail);
});

test('a trial takes transparent or a six-digit color for its private Playpen background',async()=>{
 const settings=config();
 settings.assetTrial.background='transparent';
 assert.equal((await prepareDesktopAssetTrial(settings)).background,'transparent');
 settings.assetTrial.background='#9bC8bc';
 const {background}=await prepareDesktopAssetTrial(settings);
 assert.deepEqual(background,[155,200,188]);
 for(const invalid of ['#9bc8bc00','clear','']){
  settings.assetTrial.background=invalid;
  await assert.rejects(prepareDesktopAssetTrial(settings),/background color/);
 }
});

test('a trial resolves only staged loose textures and leaves the game resolver intact',async()=>{
 const settings=config(),bytes=paletteBitmap(CHECK_PALETTE);
 settings.assetTrial.files=['palettes','textures'].map(folder=>({folder,name:'Coat.bmp',bytes}));
 const trial=await prepareDesktopAssetTrial(settings),context=await resources(),{fs,world,customBreeds}=context;
 const previous=world.localTexturePath=()=>'existing';
 bytes.fill(0);
 const cleanup=await trial.mount(context);
 assert.deepEqual(customBreeds.snapshot().palettes,['Coat']);
 const path=world.trialTexturePath('Resource/Textures/coat.bmp');
 assert.equal(path,'C:\\Petz\\Resource\\Textures\\Coat.bmp');
 assert.equal(world.trialTexturePath(new TextEncoder().encode('coat.BMP\0')),path);
 assert.equal(world.trialTexturePath('other.bmp'),null);
 assert.deepEqual(fs.fileBytes(path),paletteBitmap(CHECK_PALETTE));
 await cleanup();await cleanup();
 assert.equal(world.trialTexturePath,undefined);
 assert.equal(world.localTexturePath,previous);
 assert.equal(world.localTexturePath('other.bmp'),'existing');
 assert.equal(fs.fileExists(path),false);
 assert.deepEqual(customBreeds.snapshot().palettes,[]);
});

test('a failed installation rolls back earlier files and leaves installed resources intact',async()=>{
 const settings=config(),bytes=paletteBitmap(CHECK_PALETTE),name='Coat.bmp';
 const context=await resources(),{fs,world,customBreeds}=context;
 const directory='C:\\Petz\\Resource\\Textures',path=directory+'\\'+name;
 fs.createDirectory(directory);fs.mountFile({path,bytes});
 customBreeds.setPalette(name,{bytes});
 const existing=customBreeds.palette('Coat');
 settings.assetTrial.files=['textures','palettes'].map(folder=>({folder,name,bytes}));
 const matching=await prepareDesktopAssetTrial(settings),cleanup=await matching.mount(context);
 await cleanup();
 const changed=bytes.slice();changed[54]^=1;
 for(const folder of ['textures','palettes']){
  settings.assetTrial.files=[{folder:'textures',name:'Draft.bmp',bytes},{folder,name,bytes:changed}];
  const trial=await prepareDesktopAssetTrial(settings);
  await assert.rejects(trial.mount(context),/installed file/);
  assert.equal(world.trialTexturePath,undefined);
  assert.equal(world.localTexturePath,undefined);
  assert.deepEqual(fs.listFileNames(directory),[name]);
  assert.deepEqual(fs.fileBytes(path),bytes);
  assert.equal(customBreeds.palette('Coat'),existing);
 }
});

test('the live pet uses its trial palette, voice and keyed texture only until the trial ends',async()=>{
 const settings=config(),context=await resources(),{world}=context;
 const normal=world.nativeHexForPet=()=>({texturedIrises:true,enablePaletteSwaps:false});
 const sounds=world.nativePetSounds={resolve:()=>null};
 const bytes=paletteBitmap(CHECK_PALETTE);
 const files=settings.assetTrial.files=[{folder:'palettes',name:'Coat.bmp',bytes},
  {folder:'textures',name:'Pattern.bmp',bytes,transparentIndex:253}];
 const music=buildMusic({notes:[{pitch:69,beats:0.25}]});
 await createSoundTools({get:()=>({bytes:music}),stage:file=>{files.push({...file,folder:'sounds'});return {};}})
  .call('create_sound_pack',{name:'Voice',species:'cat',clips:[{name:'call.wav',musicId:'draft-1'}]});
 const trial=await prepareDesktopAssetTrial(settings);
 const release=await trial.mount(context);
 const guid=settings.assetTrial.pet.bytes.slice(0x320,0x330);
 const actor={execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:guid}}}};
 assert.deepEqual(world.nativeHexForPet(actor),{texturedIrises:true,enablePaletteSwaps:true,petPalette:'Coat',enableTransparency:true});
 assert.deepEqual(world.nativePetSounds.resolve(actor,'',0).bytes,music);
 assert.equal(world.nativePetSounds.resolve(actor,'',1),null);
 await release();
 assert.equal(world.nativeHexForPet,normal);
 assert.equal(world.nativePetSounds,sounds);
});

test('explicit trial flags override inferred transparency and palette swaps for the staged pet only',async()=>{
 const settings=config(),context=await resources(),{world}=context;
 const original=Object.freeze({enableTransparency:true,texturedIrises:false,enablePaletteSwaps:true,unlockPalette:true});
 const normal=world.nativeHexForPet=()=>original;
 const bytes=paletteBitmap(CHECK_PALETTE);
 settings.assetTrial.files=[{folder:'palettes',name:'Coat.bmp',bytes},{folder:'textures',name:'Pattern.bmp',bytes,transparentIndex:253}];
 const flags=settings.assetTrial.hexOptions={enableTransparency:false,texturedIrises:true,enablePaletteSwaps:false};
 const preparing=prepareDesktopAssetTrial(settings);
 flags.enableTransparency=true;
 const trial=await preparing,release=await trial.mount(context);
 const actor=guid=>({execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:guid}}}});
 const guid=settings.assetTrial.pet.bytes.slice(0x320,0x330);
 assert.deepEqual(world.nativeHexForPet(actor(guid)),{enableTransparency:false,texturedIrises:true,enablePaletteSwaps:false,unlockPalette:true});
 const other=guid.slice();other[0]^=1;other[1]=1;
 assert.equal(world.nativeHexForPet(actor(other)),original);
 const toy={execution:{field0:{module:{container:settings.assetTrial.toy}}}};
 assert.equal(world.nativeHexForPet(toy),original);
 await release();
 assert.equal(world.nativeHexForPet,normal);
 assert.deepEqual(context.customBreeds.snapshot().palettes,[]);
});

test('iris and transparency overrides can be tried without support files and never persist',async()=>{
 const settings=config(),context=await resources(),{world}=context;
 world.nativeHexOptions={enablePaletteSwaps:true,texturedIrises:true};
 const hexOptions=settings.assetTrial.hexOptions={enableTransparency:true,texturedIrises:false};
 const trial=await prepareDesktopAssetTrial(settings),release=await trial.mount(context);
 const guid=settings.assetTrial.pet.bytes.slice(0x320,0x330);
 const actor={execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:guid}}}};
 assert.deepEqual(world.nativeHexForPet(actor),{...world.nativeHexOptions,...hexOptions});
 await release();
 assert.equal(world.nativeHexForPet,undefined);
 assert.deepEqual(world.nativeHexOptions,{enablePaletteSwaps:true,texturedIrises:true});
 for(const value of [false,null,[],{texturedIrises:'true'},{enableTransparency:0},{enablePaletteSwaps:1},{unlockPalette:true}]){
  settings.assetTrial.hexOptions=value;
  await assert.rejects(prepareDesktopAssetTrial(settings),/hexOptions/);
 }
});

test('a failed palette binding also undoes the in-memory palette change',async()=>{
 const settings=config(),context=await resources();
 settings.assetTrial.files=[{folder:'palettes',name:'Coat.bmp',bytes:paletteBitmap(CHECK_PALETTE)}];
 const trial=await prepareDesktopAssetTrial(settings);
 await assert.rejects(trial.mount({...context,prepareLocalResource(folder,name,file){
  context.prepareLocalResource(folder,name,file);
  if(file)throw Error('Binding failed');
 }}),/Binding failed/);
 assert.deepEqual(context.customBreeds.snapshot().palettes,[]);
});

test('the pen installs a staged breed after its palette and undoes them in reverse order',{skip:!gameFilesAvailable},async()=>{
 const settings=config(),context=await resources(),events=[];
 const bytes=makeHexedBreed(gameFile('Resource/Catz/Calico.cat'),{parentName:'Calico',name:'Hexcat',id:21001});
 settings.assetTrial.files=[{folder:'catz',name:'Hexcat.cat',bytes},{folder:'palettes',name:'Coat.bmp',bytes:paletteBitmap(CHECK_PALETTE)}];
 const trial=await prepareDesktopAssetTrial(settings);
 assert.deepEqual(trial.breedPaths,['\\resource\\catz\\hexcat.cat']);
 const cleanup=await trial.mount({...context,prepareLocalResource(folder,name,file){
  events.push([folder,name,!!file]);
  if(folder==='catz'&&file)assert.deepEqual(file.bytes,bytes);
 }});
 await cleanup();
 assert.deepEqual(events,[['palettes','Coat.bmp',true],['catz','Hexcat.cat',true],['catz','Hexcat.cat',false],['palettes','Coat.bmp',false]]);
});

test('a trial rejects unsupported, mismatched, unsafe and duplicate file entries',async()=>{
 const settings=config(),file={folder:'textures',name:'Coat.bmp',bytes:paletteBitmap(CHECK_PALETTE)};
 for(const files of [null,[null],[{...file,folder:'skinz'}],[{...file,folder:'catz',name:'Coat.cat'}],
  [{...file,folder:'dogz',name:'Coat.dog'}],[{...file,name:'../Coat.bmp'}],[{...file,bytes:file.bytes.slice(1)}],
  [file,{...file,name:'coat.bmp'}],Array(33).fill(file)]){
  await assert.rejects(prepareDesktopAssetTrial({...settings,assetTrial:{...settings.assetTrial,files}}));
 }
});

test('a trial validates standalone custom garments and rejects stock replacements or unsupported item palettes',async()=>{
 const settings=config();
 const garment={folder:'clothes',name:'Cozy.clo',bytes:Uint8Array.of(1,2,3),adjectives:{color:5,material:9}};
 settings.assetTrial.files=[garment];
 const validPrepare=async(name,bytes)=>{
  assert.equal(name,garment.name);
  assert.deepEqual(bytes,garment.bytes);
  return {info:{kind:'clothes',name,container:'Clothes/'+name,path:'C:\\Petz\\Resource\\Clothes\\'+name,id:21001,originalId:15019,templateId:'Clothes/Black Sweater.clo',replaces:null},resources:[]};
 };
 const trial=await prepareDesktopAssetTrial(settings,validPrepare);
 assert.equal(trial.toy,'Toyz/Tennis Ball.toy');
 await assert.rejects(prepareDesktopAssetTrial(settings,async()=>({info:{kind:'clothes',name:'Black Sweater.clo',replaces:'Black Sweater.clo'},resources:[]})),/standalone clothing/);
 await assert.rejects(prepareDesktopAssetTrial({...settings,assetTrial:{toy:'Toyz/Tennis Ball.toy',files:[garment]}},validPrepare),/textures and item palettes/);
});
