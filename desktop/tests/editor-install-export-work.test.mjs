import assert from 'node:assert/strict';
import test from 'node:test';
import {unzipSync} from '../../web/vendor/fflate.js';
import {createWorkspace} from '../src/editor-workspace.js';
import {editorInstaller} from '../src/editor-install.js';
import {createWorkFolderClient} from '../src/editor-work-folder.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {TEST_PETS} from '../../tests/petz/test-pets.js';
import {png} from '../../tests/petz/local-files-fixture.mjs';
import {memoryIndexedDB} from '../../tests/petz/local-files-idb-model.mjs';
import {openBrowserLocalFilesStore,setBrowserLocalBreedsActive,setBrowserLocalFilesActive} from '../../web/petz/browser-local-files-store.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';

function clothingModuleFixture(text,{stem='Blue Mittens',key='1',id=15030,flags=3}={}){
 const data=new TextEncoder().encode(text);
 const strings=new Uint8Array(32+(stem.length*2+key.length)*2),sd=new DataView(strings.buffer);
 let at=0;
 for(let i=0;i<16;i++){
  const value=i===8||i===9?stem:i===10?key:'';
  sd.setUint16(at,value.length,true);at+=2;
  for(const ch of value){sd.setUint16(at,ch.charCodeAt(0),true);at+=2;}
 }
 const block63=strings.subarray(0,at);
 const record=new Uint8Array(76),rd=new DataView(record.buffer);
 rd.setInt32(0,1,true);
 record.set(new TextEncoder().encode('Sprite_'+key).subarray(0,31),4);
 rd.setInt32(68,id,true);
 rd.setInt32(72,flags,true);
 const align=(n,a)=>Math.ceil(n/a)*a;
 const rel63=304,rel1003=align(rel63+block63.length,4),relData=align(rel1003+record.length,4);
 const rsrcSize=align(relData+data.length,512),imageSize=0x1000+align(rsrcSize,4096);
 const bytes=new Uint8Array(512+rsrcSize),d=new DataView(bytes.buffer);
 const w=(offset,value)=>d.setUint16(offset,value,true),u=(offset,value)=>d.setUint32(offset,value,true);
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,1);w(84,224);w(86,0x2102);
 w(88,0x10b);u(120,4096);u(124,512);u(144,imageSize);u(148,512);u(180,16);
 u(200,0x1000);u(204,rsrcSize);
 bytes.set(new TextEncoder().encode('.rsrc'),312);
 u(320,rsrcSize);u(324,0x1000);u(328,rsrcSize);u(332,512);u(348,0x40000040);
 w(512+12,1);w(512+14,2);
 u(512+16,0x80000000+256);u(512+20,0x80000000+40);
 u(512+24,6);u(512+28,0x80000000+88);
 u(512+32,10);u(512+36,0x80000000+136);
 const entries=[[1,relData,data.length],[63,rel63,block63.length],[1003,rel1003,record.length]];
 entries.forEach(([nameId,rel,len],i)=>{
  const sub=40+i*48,leaf=184+i*16;
  w(512+sub+14,1);u(512+sub+16,nameId);u(512+sub+20,0x80000000+sub+24);
  w(512+sub+24+14,1);u(512+sub+24+16,1033);u(512+sub+24+20,leaf);
  u(512+leaf,0x1000+rel);u(512+leaf+4,len);
 });
 w(512+256,3);
 for(let i=0;i<3;i++)w(512+258+2*i,'CLZ'.charCodeAt(i));
 bytes.set(block63,512+rel63);
 bytes.set(record,512+rel1003);
 bytes.set(data,512+relData);
 return bytes;
}

function reframedBreedFixture(breedName='Silver Lynx',id=24101){
 return new TextEncoder().encode(JSON.stringify({
  format:'reframed-breed-v1',
  parent:'Calico.cat',
  breedName,
  petName:breedName,
  listedName:breedName,
  id,
  lnz:{CALI:['[Species]','0','[Ballz Info]','35 -1 0 0 0 10 0 -1']}
 }));
}

function reframedClothingFixture(itemName='Reef Sweater',id=22450,textureFile='Weave.bmp'){
 return new TextEncoder().encode(JSON.stringify({
  format:'reframed-item-v1',
  kind:'clothes',
  template:'Clothes/Blue Mittens.clo',
  name:itemName,
  id,
  clz:{'1':['[Flat Clothing]','Shirt',textureFile+' 0 256 256','end','18 35 -1 1 -1 1 0 0','end']}
 }));
}

function petWithEyesFixture(breed='Calico',pet){
 const base=visitor(breed,{pet});
 const {appearance}=inspectPetAppearance(base);
 const lnzBytes=new TextEncoder().encode([
  '[Species]','0',
  '[Eyes]','0 0','1 1',
  '[Ballz Info]',
  '35 -1 0 0 0 10 0 -1',
  '45 -1 0 0 0 6 0 -1',
  ''
 ].join('\r\n'));
 return replacePetLnz(base,['adult','juvenile'].map(stage=>({
  stage,
  before:base.subarray(appearance[stage].offset,appearance[stage].offset+appearance[stage].byteLength),
  after:lnzBytes
 })));
}

function memoryWorkFolderServer(defaultFolder='C:\\Petz\\mcp'){
 let currentFolder=defaultFolder;
 const files=new Map();
 const opened=[];
 const norm=rel=>{
  if(typeof rel!=='string'||!rel.trim())throw Error('Empty relative path.');
  const clean=rel.replaceAll('\\','/').trim();
  if(clean.startsWith('/')||clean.includes(':'))throw Error('Path must be relative.');
  const parts=clean.split('/');
  if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')))throw Error('Forbidden path segment.');
  return parts.join('/');
 };
 const status=()=>({
  workFolder:currentFolder,
  exportFolder:currentFolder+'\\exports',
  defaultWorkFolder:defaultFolder,
  isDefault:currentFolder===defaultFolder
 });
 const request=async(url,init={})=>{
  assert.equal(init.mode,'same-origin');
  assert.equal(init.headers?.['X-Reframed-Editor'],'1');
  const parsed=new URL(url,'http://127.0.0.1:47551');
  const path=parsed.pathname;
  const method=(init.method??'GET').toUpperCase();
  if(path==='/__desktop_editor/work-folder'&&method==='GET'){
   return Response.json(status());
  }
  if(path==='/__desktop_editor/work-folder'&&method==='PUT'){
   const body=JSON.parse(init.body);
   if(body.reset)currentFolder=defaultFolder;
   else if(typeof body.workFolder==='string'&&body.workFolder.trim())currentFolder=body.workFolder.trim();
   else return Response.json({error:'Invalid work folder.'},{status:400});
   return Response.json(status());
  }
  if(path==='/__desktop_editor/work-folder/pick'&&method==='POST'){
   currentFolder='C:\\Petz\\custom-mcp';
   return Response.json({cancelled:false,...status()});
  }
  if(path==='/__desktop_editor/work-folder/open'&&method==='POST'){
   const body=JSON.parse(init.body);
   opened.push(body.target);
   return Response.json({ok:true});
  }
  if(path==='/__desktop_editor/work-files'&&method==='GET'){
   const rows=[...files.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([rel,bytes])=>({
    path:rel,
    name:rel.split('/').pop(),
    size:bytes.length,
    inExports:rel.startsWith('exports/')
   }));
   return Response.json({...status(),files:rows,truncated:false});
  }
  if(path==='/__desktop_editor/work-file'&&method==='GET'){
   let rel;
   try{rel=norm(parsed.searchParams.get('path'));}
   catch(err){return Response.json({error:err.message},{status:400});}
   const found=files.get(rel);
   if(!found)return Response.json({error:'File not found in MCP work folder.'},{status:404});
   return new Response(found.slice(),{status:200,headers:{'Content-Type':'application/octet-stream'}});
  }
  if(path==='/__desktop_editor/work-file'&&method==='PUT'){
   let rel;
   try{rel=norm(parsed.searchParams.get('path'));}
   catch(err){return Response.json({error:err.message},{status:400});}
   const overwrite=parsed.searchParams.get('overwrite')!=='false';
   if(!overwrite&&files.has(rel))return Response.json({error:'File already exists.'},{status:409});
   const copy=new Uint8Array(init.body);
   files.set(rel,copy);
   return Response.json({
    path:rel,
    fullPath:currentFolder+'\\'+rel.replaceAll('/','\\'),
    workFolder:currentFolder,
    exportFolder:currentFolder+'\\exports',
    size:copy.length,
    inExports:rel.startsWith('exports/')
   });
  }
  return Response.json({error:'Unknown endpoint.'},{status:404});
 };
 return {files,opened,request,client:createWorkFolderClient(request)};
}

function createEditorFixture({workFolder=null}={}){
 const garmentText=[
  '[Flat Clothing]','Shirt',
  '\\art\\textures\\fabric.bmp 1',
  'end',
  '18 35 -1 1 -1 1 0 0',
  'end',''
 ].join('\r\n');
 const garmentSource=clothingModuleFixture(garmentText,{stem:'Blue Mittens',key:'1',id:15030});
 const templateId='Clothes/Blue Mittens.clo';
 const templates={
  palette:async()=>new Uint8Array(1024),
  templates:async kind=>kind==='clothes'?[{id:templateId,name:'Blue Mittens.clo'}]:[],
  template:async(kind,id)=>{
   assert.equal(kind,'clothes');
   assert.equal(id,templateId);
   return garmentSource;
  }
 };
 const workspace=createWorkspace({
  templates,
  application:()=>null,
  pen:{clear(){},image:()=>'/w=='},
  trial:{stop(){}},
  change(){},
  workFolder
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 return {workspace,call,templateId,garmentSource};
}

test('installAll installs all required linked assets in dependency order and configures voice and per-pet Hex Options',async()=>{
 const {workspace,call,templateId}=createEditorFixture();
 const palette=await call('create_palette',{name:'Lagoon',changes:[{index:143,color:'#11aacc'}]});
 const coatTex=await call('create_texture',{
  name:'ScaleGap',paletteId:palette.assetId,colors:{a:'#11aacc'},rows:['a.','.a'],transparent:'.'
 });
 const irisTex=await call('create_texture',{
  name:'StarIris',paletteId:palette.assetId,colors:{a:'#11aacc'},rows:['aa','aa']
 });
 const clothTex=await call('create_texture',{
  name:'Weave',colors:{a:35,b:44},rows:['ab','ba']
 });
 const garment=await call('edit_asset',{
  kind:'clothes',
  templateId,
  itemName:'Reef Sweater',
  itemId:22450,
  adjectives:{color:3,material:8},
  textures:[{resource:'1',row:0,textureId:clothTex.assetId,mode:0}],
  changes:[{resource:'1',section:'flat clothing',row:0,field:'texture',value:0}]
 });
 const {assetId:toneId}=await call('create_music',{name:'Chirp',notes:[{pitch:72,beats:0.2}]});
 const voice=await call('create_sound_pack',{
  name:'ReefVoice',species:'cat',actionCount:4,
  clips:[{musicId:toneId,name:'idle.wav'},{musicId:toneId,name:'greet.wav',rows:[1,3]}]
 });

 const petBytes=petWithEyesFixture('Silver Lynx');
 const petFileName=readLocalSavedPet(petBytes).name+'.pet';
 let {assetId:petId}=workspace.importPet(petFileName,petBytes);
 for(const stage of ['adult','juvenile']){
  ({assetId:petId}=await call('pet_edit',{
   assetId:petId,
   appearance:{stage,textures:[{assetId:coatTex.assetId,mode:0},{assetId:irisTex.assetId,mode:1}]},
   changes:[
    {stage,ball:0,field:'texture',value:0},
    {stage,ball:1,field:'texture',value:1}
   ]
  }));
 }
 ({assetId:petId}=await call('pet_set_traits',{
  assetId:petId,paletteId:palette.assetId,soundId:voice.assetId
 }));
 ({assetId:petId}=await call('pet_dress',{
  assetId:petId,clothesId:garment.assetId,slot:'Shirt'
 }));

 const petDraft=workspace.get(petId);
 const breedAsset={
  assetId:'draft-breed',
  kind:'cat',
  name:'Silver Lynx.cat',
  bytes:reframedBreedFixture('Silver Lynx',24101)
 };
 const support=[breedAsset,...workspace.requiredSupportFor(petDraft)].map(item=>
  item.kind==='clothes'?{...item,bytes:reframedClothingFixture('Reef Sweater',22450,'Weave.bmp')}:item
 );
 assert.deepEqual(
  new Set(support.map(item=>item.name)),
  new Set(['Silver Lynx.cat','Lagoon.bmp','ScaleGap.bmp','StarIris.bmp','Weave.bmp','Reef Sweater.clo','ReefVoice.pzsound'])
 );

 const {indexedDB}=memoryIndexedDB();
 const storageMap=new Map();
 const storage={
  getItem:k=>storageMap.get(k)??null,
  setItem:(k,v)=>storageMap.set(k,String(v)),
  removeItem:k=>storageMap.delete(k)
 };
 const operations=[];
 const installedPets=[];
 const soundFolders=[];
 let petSounds={pets:{},breeds:{}};
 const hexByPet=new Map();
 const game={
  async snapshot(){
   return {
    folders:[],
    pets:installedPets.map(row=>({...row})),
    playscenes:[],
    petSounds:{folders:[...soundFolders],pets:{...petSounds.pets},breeds:{...petSounds.breeds}},
    hex:{
     options:{enablePaletteSwaps:false},
     pets:[...hexByPet.entries()].map(([key,options])=>({key,options:{...options}}))
    }
   };
  },
  async sync(entry){
   operations.push({op:'sync',folder:entry.folder,name:entry.name,adjectives:entry.editorAdjectives});
   if(entry.folder==='sounds'&&!soundFolders.includes(entry.name))soundFolders.push(entry.name);
   return {applied:true};
  },
  async pets(action,{name,bytes}){
   assert.equal(action,'import5');
   const key=browserHexPetKey(bytes.subarray(0x320,0x330));
   operations.push({op:'import5',name});
   installedPets.push({file:name,hexPetKey:key});
   return {ok:true,ready:true};
  },
  async setPetSounds(next){
   operations.push({op:'setPetSounds',pets:{...next.pets}});
   petSounds={pets:{...next.pets},breeds:{...next.breeds}};
  },
  async hexApply(file,next,key){
   operations.push({op:'hexApply',file,key,options:{...next}});
   hexByPet.set(key,{...next});
  }
 };
 const files={
  openBrowserLocalFilesStore:opts=>openBrowserLocalFilesStore({...opts,indexedDB}),
  setBrowserLocalFilesActive,
  setBrowserLocalBreedsActive
 };
 const installer=editorInstaller({storage,files,application:()=>({localFiles:game})});
 const result=await installer.installAll([petDraft],support);
 assert.equal(result.message,'Added to Petz (with 7 required assets).');
 assert.equal(result.installed.length,8);

 const syncOps=operations.filter(row=>row.op==='sync');
 const importIndex=operations.findIndex(row=>row.op==='import5');
 assert.equal(syncOps.length,7);
 assert.ok(importIndex===7,'all supporting files must sync before importing the pet');
 const syncFolders=syncOps.map(row=>row.folder);
 assert.deepEqual(syncFolders,['textures','textures','textures','palettes','catz','clothes','sounds']);
 assert.deepEqual(syncOps.find(row=>row.folder==='clothes').adjectives,{color:3,material:8});
 assert.deepEqual(installer.adjectives('Clothes/Reef Sweater.clo'),{color:3,material:8});

 const expectedPetKey=browserHexPetKey(petDraft.bytes.subarray(0x320,0x330));
 assert.equal(petSounds.pets[expectedPetKey],'ReefVoice.pzsound');
 assert.deepEqual(hexByPet.get(expectedPetKey),{
  enableTransparency:true,
  texturedIrises:true,
  enablePaletteSwaps:true
 });

 // Installing a second pet sharing the same already-installed dependencies reuses
 // identical files in File Manager without duplicating or failing on conflicts.
 const secondSource=petWithEyesFixture('Silver Lynx',TEST_PETS.maleCat);
 const secondFileName=readLocalSavedPet(secondSource).name+'.pet';
 let {assetId:secondId}=workspace.importPet(secondFileName,secondSource);
 ({assetId:secondId}=await call('pet_set_traits',{
  assetId:secondId,paletteId:palette.assetId,soundId:voice.assetId
 }));
 ({assetId:secondId}=await call('pet_dress',{
  assetId:secondId,clothesId:garment.assetId,slot:'Shirt'
 }));
 const secondDraft=workspace.get(secondId);
 const secondSupport=[breedAsset,...workspace.requiredSupportFor(secondDraft)].map(item=>
  item.kind==='clothes'?{...item,bytes:reframedClothingFixture('Reef Sweater',22450,'Weave.bmp')}:item
 );
 const secondResult=await installer.installAll([secondDraft],secondSupport);
 assert.match(secondResult.message,/Added to Petz \(with 5 required assets\)\./);
 const store=await files.openBrowserLocalFilesStore({indexedDB});
 try{
  assert.equal((await store.list()).length,7);
 }finally{store.close();}

 // A conflicting file with the same name but different bytes fails pre-validation
 // before modifying storage or importing another pet.
 const alteredPalette=await call('create_palette',{name:'Lagoon',changes:[{index:143,color:'#ff2200'}]});
 const thirdSource=petWithEyesFixture('Silver Lynx',TEST_PETS.secondFemaleCat);
 const thirdFileName=readLocalSavedPet(thirdSource).name+'.pet';
 const {assetId:thirdId}=workspace.importPet(thirdFileName,thirdSource);
 await assert.rejects(
  installer.installAll([workspace.get(thirdId)],[workspace.get(alteredPalette.assetId)]),
  /Lagoon\.bmp is already installed in File Manager with different contents/
 );
 assert.equal(installedPets.length,2);
});

test('requiredSupportFor discovers unlinked open session drafts referenced by a reopened pet or garment',async()=>{
 const {workspace,call,templateId}=createEditorFixture();
 const palette=await call('create_palette',{name:'Coral',changes:[{index:143,color:'#ee6644'}]});
 const coatTex=await call('create_texture',{name:'Speckle',colors:{a:143},rows:['a.','.a'],transparent:'.'});
 const clothTex=await call('create_texture',{name:'Stitch',colors:{a:35},rows:['aa','aa']});
 const garment=await call('edit_asset',{
  kind:'clothes',
  templateId,
  itemName:'Coral Vest',
  itemId:22451,
  textures:[{resource:'1',row:0,textureId:clothTex.assetId,mode:0}],
  changes:[{resource:'1',section:'flat clothing',row:0,field:'texture',value:0}]
 });
 const {assetId:toneId}=await call('create_music',{name:'Bell',notes:[{pitch:76,beats:0.2}]});
 const voice=await call('create_sound_pack',{name:'CoralVoice',species:'cat',clips:[{musicId:toneId,name:'call.wav'}]});

 const petBytes=petWithEyesFixture();
 let {assetId:petId}=workspace.importPet(readLocalSavedPet(petBytes).name+'.pet',petBytes);
 for(const stage of ['adult','juvenile']){
  ({assetId:petId}=await call('pet_edit',{
   assetId:petId,
   appearance:{stage,textures:[{assetId:coatTex.assetId,mode:0}]},
   changes:[{stage,ball:0,field:'texture',value:0}]
  }));
 }
 ({assetId:petId}=await call('pet_set_traits',{assetId:petId,paletteId:palette.assetId,soundId:voice.assetId}));
 ({assetId:petId}=await call('pet_dress',{assetId:petId,clothesId:garment.assetId,slot:'Shirt'}));

 // Export raw files and reopen them without draft-ID link metadata.
 const exportedPet=(await workspace.exportFile(petId)).bytes;
 const exportedGarment=(await workspace.exportFile(garment.assetId)).bytes;
 const reopened=createEditorFixture();
 await reopened.workspace.openFile(palette.name,workspace.get(palette.assetId).bytes,'palettes');
 await reopened.workspace.openFile(coatTex.name,workspace.get(coatTex.assetId).bytes,'textures');
 await reopened.workspace.openFile(clothTex.name,workspace.get(clothTex.assetId).bytes,'textures');
 await reopened.workspace.openFile(voice.name,workspace.get(voice.assetId).bytes,'sounds');
 const reopenedGarment=await reopened.workspace.openFile(garment.name,exportedGarment,'clothes');
 const reopenedPet=await reopened.workspace.openFile(readLocalSavedPet(exportedPet).name+'.pet',exportedPet,'petz');

 assert.equal(reopened.workspace.get(reopenedPet.assetId).paletteDraft,undefined);
 assert.equal(reopened.workspace.get(reopenedPet.assetId).soundDraft,undefined);
 assert.equal(reopened.workspace.get(reopenedPet.assetId).clothingDrafts,undefined);
 assert.equal(reopened.workspace.get(reopenedGarment.assetId).textureDrafts,undefined);

 const discovered=reopened.workspace.requiredSupportFor(reopened.workspace.get(reopenedPet.assetId));
 assert.deepEqual(
  new Set(discovered.map(item=>item.name)),
  new Set(['Coral.bmp','Speckle.bmp','Stitch.bmp','Coral Vest.clo','CoralVoice.pzsound'])
 );
});

test('exportBundle produces valid ZIP archives for single files, file-only exports, linked bundles and colliding BMP names',async()=>{
 const {workspace,call,templateId}=createEditorFixture();
 const palette=await call('create_palette',{name:'Sunset',changes:[{index:143,color:'#dd7733'}]});

 // Single draft without dependencies still exports as a valid .zip archive.
 const singleZip=await workspace.exportBundle(palette.assetId);
 assert.equal(singleZip.name,'Sunset-reframed.zip');
 assert.equal(Buffer.from(singleZip.bytes).readUInt32LE(0),0x04034b50);
 const singleEntries=unzipSync(singleZip.bytes);
 assert.deepEqual(Object.keys(singleEntries),['Sunset.bmp']);

 // Same-named palette and Case skin in a multi-draft Reframed ZIP never collide.
 const skinPng=png(800,600,[40,90,200]);
 const {uploadId:skinUpload}=await call('upload_chunk',{size:skinPng.length,data:Buffer.from(skinPng).toString('base64')});
 const skin=await call('create_skin',{name:'Sunset',uploadId:skinUpload});
 const multiZip=await workspace.exportBundle([palette.assetId,skin.assetId]);
 assert.equal(multiZip.name,'reframed-assets.zip');
 const multiEntries=unzipSync(multiZip.bytes);
 assert.deepEqual(Object.keys(multiEntries).sort(),['Skinz/Sunset.bmp','Sunset.bmp']);

 // Pet with linked texture, palette, garment and voice exports both full and file-only ZIPs.
 const coatTex=await call('create_texture',{name:'Dapple',colors:{a:143},rows:['a.','.a'],transparent:'.'});
 const garment=await call('edit_asset',{
  kind:'clothes',templateId,itemName:'Sunset Coat',itemId:22452,colors:[{from:35,to:78}]
 });
 const {assetId:toneId}=await call('create_music',{name:'Hum',notes:[{pitch:64,beats:0.2}]});
 const voice=await call('create_sound_pack',{name:'SunsetVoice',species:'cat',clips:[{musicId:toneId,name:'hum.wav'}]});

 const petSource=petWithEyesFixture();
 const petStem=readLocalSavedPet(petSource).name;
 const petFile=petStem+'.pet';
 const expectedStem=petStem.replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'');
 let {assetId:petId}=workspace.importPet(petFile,petSource);
 for(const stage of ['adult','juvenile']){
  ({assetId:petId}=await call('pet_edit',{
   assetId:petId,
   appearance:{stage,textures:[{assetId:coatTex.assetId,mode:0}]},
   changes:[{stage,ball:0,field:'texture',value:0}]
  }));
 }
 ({assetId:petId}=await call('pet_set_traits',{assetId:petId,paletteId:palette.assetId,soundId:voice.assetId}));
 ({assetId:petId}=await call('pet_dress',{assetId:petId,clothesId:garment.assetId,slot:'Shirt'}));

 const fullBundle=await workspace.exportBundle(petId,{includeSupport:true});
 assert.equal(fullBundle.name,expectedStem+'-reframed.zip');
 assert.deepEqual(
  Object.keys(unzipSync(fullBundle.bytes)).sort(),
  ['Resource/Textures/Dapple.bmp','Sunset Coat.clo','Sunset.bmp','SunsetVoice.pzsound',petFile].sort()
 );

 const fileOnlyBundle=await workspace.exportBundle(petId,{includeSupport:false});
 assert.equal(fileOnlyBundle.name,expectedStem+'-reframed.zip');
 assert.deepEqual(Object.keys(unzipSync(fileOnlyBundle.bytes)),[petFile]);

 const mcpFileOnly=await call('export_bundle',{assetIds:[petId],includeLinked:false});
 assert.equal(mcpFileOnly.name,expectedStem+'-reframed.zip');
 assert.deepEqual(Object.keys(unzipSync(Buffer.from(mcpFileOnly.data,'base64'))),[petFile]);

 workspace.setTarget('petz5');
 const retailBundle=await workspace.exportBundle(petId,{includeSupport:true});
 assert.equal(retailBundle.name,expectedStem+'-petz5.zip');
 assert.deepEqual(
  Object.keys(unzipSync(retailBundle.bytes)).sort(),
  [
   'Adopted Petz/'+petFile,
   'Art/Textures/Dapple.bmp',
   'Resource/Catz/SunsetVoice/SunsetVoicesnd.txt',
   'Resource/Catz/SunsetVoice/hum.wav',
   'Resource/Clothes/Sunset Coat.clo',
   'Resource/Palettes/Sunset.bmp'
  ].sort()
 );
});

test('MCP work folder tools read inputs, write work files and automatically save exports into exports/',async()=>{
 const host=memoryWorkFolderServer('C:\\Petz\\mcp');
 const {workspace,call,templateId}=createEditorFixture({workFolder:host.client});

 const targetInfo=await call('editor_target');
 assert.equal(targetInfo.workFolder,'C:\\Petz\\mcp');
 assert.equal(targetInfo.exportFolder,'C:\\Petz\\mcp\\exports');
 assert.equal(targetInfo.defaultWorkFolder,'C:\\Petz\\mcp');
 assert.equal(targetInfo.isDefaultWorkFolder,true);

 // Stage a PNG and a pet file inside the work folder and import them via workFile without base64 upload_chunk.
 const swatchPng=png(4,4,[20,160,180]);
 host.files.set('inputs/swatch.png',swatchPng);
 const petBytes=visitor();
 const petStem=readLocalSavedPet(petBytes).name;
 const petFile=petStem+'.pet';
 host.files.set('inputs/'+petFile,petBytes);

 const listedBefore=await call('list_work_files');
 assert.equal(listedBefore.files.length,2);
 assert.equal((await call('list_work_files',{exportsOnly:true})).files.length,0);

 const tex=await call('create_texture',{name:'FromWork',workFile:'inputs/swatch.png'});
 assert.equal(tex.name,'FromWork.bmp');

 const importedPet=await call('import_asset',{kind:'pet',workFile:'inputs/'+petFile});
 assert.equal(importedPet.name,petFile);

 // Export a garment to the work folder via write_work_file and reopen via import_appearance with workFile.
 const garment=await call('edit_asset',{
  kind:'clothes',templateId,itemName:'Work Jacket',itemId:22453,colors:[{from:35,to:78}]
 });
 const written=await call('write_work_file',{path:'staging/Work Jacket.clo',assetId:garment.assetId});
 assert.equal(written.path,'staging/Work Jacket.clo');
 assert.equal(written.inExports,false);
 await assert.rejects(
  call('write_work_file',{path:'staging/Work Jacket.clo',assetId:garment.assetId,overwrite:false}),
  /already exists/
 );
 const reopenedGarment=await call('import_appearance',{workFile:'staging/Work Jacket.clo'});
 assert.equal(reopenedGarment.name,'Work Jacket.clo');

 // stage_work_file reads directly from the work folder into an uploadId.
 const stagedTexUpload=await call('stage_work_file',{path:'inputs/swatch.png'});
 const texFromStaged=await call('create_texture',{name:'FromStage',uploadId:stagedTexUpload.uploadId});
 assert.equal(texFromStaged.name,'FromStage.bmp');

 // export_asset and export_bundle save automatically into exports/ and support includeData: false.
 const assetExport=await call('export_asset',{assetId:tex.assetId,includeData:false});
 assert.equal(assetExport.data,undefined);
 assert.equal(assetExport.exportedPath,'C:\\Petz\\mcp\\exports\\FromWork.bmp');
 assert.equal(assetExport.exportFolder,'C:\\Petz\\mcp\\exports');
 assert.deepEqual(host.files.get('exports/FromWork.bmp'),workspace.get(tex.assetId).bytes);

 const bundleExport=await call('export_bundle',{
  assetIds:[importedPet.assetId,tex.assetId],
  fileName:'custom-pack.zip',
  includeData:false
 });
 assert.equal(bundleExport.data,undefined);
 assert.equal(bundleExport.name,'custom-pack.zip');
 assert.equal(bundleExport.exportedPath,'C:\\Petz\\mcp\\exports\\custom-pack.zip');
 const savedZip=host.files.get('exports/custom-pack.zip');
 assert.ok(savedZip instanceof Uint8Array);
 assert.deepEqual(Object.keys(unzipSync(savedZip)).sort(),['Resource/Textures/FromWork.bmp',petFile].sort());

 const exportsListing=await call('list_work_files',{exportsOnly:true});
 assert.deepEqual(exportsListing.files.map(row=>row.path).sort(),['exports/FromWork.bmp','exports/custom-pack.zip']);

 // Unsafe export filenames and path traversal are rejected.
 await assert.rejects(call('export_bundle',{assetIds:[tex.assetId],fileName:'../escape.zip'}),/safe export filename/);
 await assert.rejects(call('stage_work_file',{path:'../secret.bin'}),/Forbidden|relative/);

 // UI client methods update, pick, open and reset the folder cleanly.
 const picked=await host.client.pick();
 assert.equal(picked.workFolder,'C:\\Petz\\custom-mcp');
 assert.equal((await call('editor_target')).isDefaultWorkFolder,false);
 await host.client.open('exports');
 assert.deepEqual(host.opened,['exports']);
 const reset=await host.client.reset();
 assert.equal(reset.workFolder,'C:\\Petz\\mcp');
 assert.equal(reset.isDefault,true);
});
