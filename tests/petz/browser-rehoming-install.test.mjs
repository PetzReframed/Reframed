import test from 'node:test';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeHexedBreed} from './custom-breed-fixture.mjs';
import {openBundleBreeds} from '../../tools/petz/pet_picture/bundle.mjs';
import {collectRehomingFiles} from '../../web/petz/browser-rehoming-files.js';
import assert from 'node:assert/strict';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {wav} from './local-files-fixture.mjs';
import {prepareRehomingInstall} from '../../web/petz/browser-rehoming-install.js';
import {applyRehomingAppearance} from '../../web/petz/browser-local-files-live.js';
import {BROWSER_LOCAL_FILES_ACTIVE_KEY,localFileKey,openBrowserLocalFilesStore,writeBrowserLocalFilesOff} from '../../web/petz/browser-local-files-store.js';
import {prepareBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';

function visitor(breed='Calico'){
 const thumbnail=new Uint8Array(4+40+108*80*3),d=new DataView(thumbnail.buffer);
 d.setUint32(0,thumbnail.length-4,true);d.setUint32(4,40,true);
 d.setInt32(8,108,true);d.setInt32(12,80,true);d.setUint16(16,1,true);d.setUint16(18,24,true);
 return authoredCurrentSave(undefined,{breed,thumbnail});
}
const voice=(hertz=440)=>prepareBrowserPetSoundFolder('Voice',[new File([wav({seconds:0.1,hertz})],'call.wav')]);
function fixture(limits){
 const {indexedDB,data}=memoryIndexedDB(),open=()=>openBrowserLocalFilesStore({indexedDB,limits});
 const values=new Map(),mounted=[],assignments=[],hidden=[];
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const localFiles={
  snapshot:async()=>({folders:[],hidden,mounted}),
  sync:async({folder,name})=>{mounted.push(data.files.get(localFileKey(folder,name)));return {applied:true};},
  rehomeAppearance:async request=>assignments.push(request),
 };
 return {storage,open,localFiles,data,assignments,mounted,hidden};
}

const bundleDir=join(process.env.PETZ_ASSETS_DIR||fileURLToPath(new URL('../../build/resources/petz/',import.meta.url)),'native-application');

test('a new breed travels from one File Manager to an empty one with its saved pet',
 {skip:!existsSync(join(bundleDir,'manifest.json'))&&'Requires the built native application bundle'},async()=>{
 const breed='Hexcat',name=breed+'.cat',pet=visitor(breed);
 const bundle=await openBundleBreeds(bundleDir),parent=await bundle.breedFor({species:'cat',breedName:'Calico'});
 const bytes=makeHexedBreed(bundle.reader.read(parent.id,{module:true}).module,{parentName:'Calico',name:breed,id:21001});
 const source=fixture(),recipient=fixture();
 const store=await source.open();
 try{await store.put({folder:'catz',name,bytes,stat:{ctime:1,mtime:1}});}finally{store.close();}
 const files=await collectRehomingFiles(pet,source);
 assert.deepEqual(files.map(f=>[f.folder,f.name]),[['catz',name]]);
 const install=await prepareRehomingInstall(pet,files,recipient);
 assert.equal(recipient.data.files.size,0);
 await install();
 assert.equal(recipient.mounted.length,1);
 const installed=await recipient.open();
 try{assert.deepEqual((await installed.read(localFileKey('catz',name))).bytes,bytes);}finally{installed.close();}
});

test('confirmation installs the checked sound bank once and assigns only the visiting identity',async()=>{
 const f=fixture(),bytes=visitor(),file=await voice(),copy=file.bytes.slice();
 await assert.rejects(prepareRehomingInstall(bytes,[{...file,sha256:'0'.repeat(64)}],f),{code:'files-changed'});
 const install=await prepareRehomingInstall(bytes,[file],f);
 assert.equal(f.data.files.size,0);
 assert.equal(f.assignments.length,0);
 file.bytes.fill(0);
 await install();
 assert.equal(f.storage.getItem(BROWSER_LOCAL_FILES_ACTIVE_KEY),'1');
 assert.deepEqual(f.assignments,[{key:browserHexPetKey(bytes.subarray(0x320,0x330)),sound:file.name,palette:undefined}]);
 const store=await f.open();
 try{assert.deepEqual((await store.read(f.mounted[0].key)).bytes,copy);}finally{store.close();}
 await (await prepareRehomingInstall(bytes,[await voice()],f))();
 assert.equal(f.mounted.length,1);
 await assert.rejects(prepareRehomingInstall(bytes,[await voice(880)],f),{code:'exists'});
 assert.equal(f.data.files.size,1);
});

test('a bank renamed in File Manager still occupies its original native sound list',async()=>{
 const f=fixture(),pet=visitor();
 const listed=species=>prepareBrowserPetSoundFolder('Voice',[
  new File([wav({seconds:0.1})],'call.wav'),
  new File(['Sounds root path=Resource\\'+species+'\ncall.wav\n'],'VoiceSnd.txt'),
 ]);
 const incoming=await listed('Catz'),install=await prepareRehomingInstall(pet,[incoming],f);
 const store=await f.open();
 try{await store.put({...incoming,name:'Renamed.pzsound',stat:{ctime:1,mtime:1}});}finally{store.close();}
 await assert.rejects(install(),{code:'exists'});
 assert.equal(f.data.files.size,1);
 assert.equal(f.mounted.length,0);
 await prepareRehomingInstall(pet,[await listed('Dogz')],f);
});

test('a competing insert rejects the entire installation while backup restore keeps existing names',async()=>{
 const f=fixture(),file=await voice(),other=await voice(880),stat={ctime:1,mtime:1};
 const store=await f.open();
 try{
  const restore=store.restoreFiles;
  const open=async()=>({...store,close(){},async restoreFiles(entries,options){
   await store.put({...other,stat});
   return restore(entries,options);
  }});
  const install=await prepareRehomingInstall(visitor(),[file],{...f,open});
  await assert.rejects(install(),{code:'exists'});
  assert.equal(f.mounted.length,0);
  assert.equal(f.storage.getItem(BROWSER_LOCAL_FILES_ACTIVE_KEY),undefined);
  const [row]=await store.list(),name='Extra.pzsound';
  const batch=[{...row,name,key:localFileKey(row.folder,name),bytes:other.bytes},{...row,bytes:other.bytes}];
  await assert.rejects(restore(batch,{exclusive:true}),{code:'exists'});
  assert.equal(f.data.files.size,1);
  assert.equal(f.data.bytes.size,1);
  assert.deepEqual(await restore(batch),{imported:1,duplicates:1,kept:0,total:2});
 }finally{store.close();}
});

test('invalid or unrelated attachments, duplicates and over-limit packages leave the store alone',async()=>{
 const f=fixture(),bytes=visitor(),file=await voice();
 for(const files of [[file,file],[file,{...file,name:'Other.pzsound'}],[{...file,bytes:Uint8Array.of(1)}],
  [{...file,folder:'dogz',name:'Other.dog'}],[{...file,folder:'textures',name:'Other.bmp'}],
  [{...file,folder:'songz'}],Array(65).fill(file)]){
  await assert.rejects(prepareRehomingInstall(bytes,files,f));
 }
 await assert.rejects(prepareRehomingInstall(bytes,[file],fixture({files:1,totalBytes:1})),{code:'too-large'});
 assert.equal(f.data.files.size,0);
});

test('only named loose textures qualify and the aggregate byte limit precedes decoding',async()=>{
 const bytes=visitor(),f=fixture(),{offset,byteLength}=inspectPetAppearance(bytes).appearance.adult;
 const names=Array.from({length:33},(_,i)=>i+'.bmp');
 const after=new TextEncoder().encode('[Texture List]\n'+names.map(name=>name+' 1').join('\n'));
 const pet=replacePetLnz(bytes,[{stage:'adult',before:bytes.subarray(offset,offset+byteLength),after}]);
 const block=new Uint8Array(1024*1024);
 await assert.rejects(prepareRehomingInstall(pet,names.map(name=>({folder:'textures',name,bytes:block})),f),{code:'folder-quota'});
 const texture={folder:'textures',name:names[0],bytes:new Uint8Array(58)},d=new DataView(texture.bytes.buffer);
 texture.bytes.set([66,77]);d.setUint32(10,54,true);d.setUint32(14,40,true);
 d.setInt32(18,1,true);d.setInt32(22,1,true);d.setUint16(26,1,true);d.setUint16(28,24,true);
 const install=await prepareRehomingInstall(pet,[texture],f);
 writeBrowserLocalFilesOff(f.storage,new Set([localFileKey(texture.folder,texture.name)]));
 await assert.rejects(install(),{code:'disabled'});
 assert.equal(f.data.files.size,0);
});

test('the confirmation rechecks disabled files and reports a failed live mount',async()=>{
 const f=fixture(),bytes=visitor(),file=await voice();
 const install=await prepareRehomingInstall(bytes,[file],f);
 f.hidden.push(file);
 await assert.rejects(install(),{code:'disabled'});
 assert.equal(f.data.files.size,0);
 f.hidden.pop();
 f.localFiles.sync=async()=>({applied:false});
 await assert.rejects(install(),{code:'mount'});
 assert.equal(f.assignments.length,0);
 const bmp=new Uint8Array(1078),d=new DataView(bmp.buffer);
 bmp.set([66,77]);d.setUint32(10,1078,true);d.setUint32(14,40,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 writeBrowserLocalFilesOff(f.storage,new Set(['palettes\\tint.bmp']));
 await assert.rejects(prepareRehomingInstall(bytes,[{folder:'palettes',name:'Tint.bmp',bytes:bmp}],f),{code:'disabled'});
});

test('visitor settings preserve resident pets, earlier choices and other settings',()=>{
 const {storage}=fixture(),hex=createBrowserHexSettings({storage,palettes:()=>['Tint','Other']});
 const key=browserHexPetKey(visitor().subarray(0x320,0x330)),rows=[{file:key,hexPetKey:key}];
 const sounds={pets:{},breeds:{},folders:['Voice.pzsound','Other.pzsound']};
 const files={petSounds:()=>sounds,setPetSounds:value=>Object.assign(sounds,value)};
 const request={key,palette:'Tint',sound:'Voice.pzsound'};
 hex.petApply(rows,key,{texturedIrises:true},key);
 applyRehomingAppearance(request,files,hex,rows);
 assert.deepEqual(sounds.pets,{});
 assert.deepEqual(hex.petSnapshot(rows).pets[0].options,{texturedIrises:true});
 applyRehomingAppearance(request,files,hex,[]);
 applyRehomingAppearance({key,palette:'Other',sound:'Other.pzsound'},files,hex,[]);
 assert.deepEqual(sounds.pets,{[key]:request.sound});
 assert.deepEqual(hex.petSnapshot(rows).pets[0].options,{texturedIrises:true,defaultPalette:request.palette});
});
