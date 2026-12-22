import test from 'node:test';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeHexedBreed} from './custom-breed-fixture.mjs';
import {petAppearance} from '../../tools/petz/pet_picture/render.mjs';
import {inspectPetAppearance,inspectPetBehavior,PET_STATE_BYTES,sealPetCopy} from '../../web/petz/pet-save.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {openBundleBreeds} from '../../tools/petz/pet_picture/bundle.mjs';
import {collectRehomingFiles} from '../../web/petz/browser-rehoming-files.js';
import assert from 'node:assert/strict';
import {prepareRehomingInstall} from '../../web/petz/browser-rehoming-install.js';
import {localFileKey} from '../../web/petz/browser-local-files-store.js';
import {fixture,visitor} from './rehoming-install-fixture.mjs';

const bundleDir=join(process.env.PETZ_ASSETS_DIR||fileURLToPath(new URL('../../build/resources/petz/',import.meta.url)),'native-application');

test('saved dye groups can be read without a painted ball in either classic layout',()=>{
 const bytes=visitor(),info=inspectPetBehavior(bytes),view=new DataView(bytes.buffer,bytes.byteOffset);
 const start=PET_STATE_BYTES+4,mask=start+6+4,groups=mask+512+4;
 bytes.set([1,0],start);
 bytes.fill(0,mask,mask+512);
 for(let index=0;index<15;index++)view.setInt32(groups+4*index,index===3?8:-1,true);
 sealPetCopy(bytes,info.payloadOffset+info.payloadBytes);
 for(const save of [bytes,savedPetForPetz4(bytes).bytes]){
  const {appearance}=inspectPetAppearance(save,{allowPetz4:true,savedColors:true});
  assert.equal(appearance.ballColors.size,0);
  assert.equal(appearance.groupColors[3],8);
  assert.equal(appearance.groupColors[14],-1);
  assert.equal(inspectPetAppearance(save,{allowPetz4:true}).appearance.groupColors,undefined);
 }
});

test('Petz 4 and 5 pictures use the same body size without changing either save',()=>{
 const bytes=visitor(),info=inspectPetBehavior(bytes),view=new DataView(bytes.buffer,bytes.byteOffset);
 const trait=info.behavior.traits.find(row=>row.name==='Metabolism');
 const need=info.biorhythms.find(row=>row.name==='Fatness');
 const offset=PET_STATE_BYTES-4*(info.biorhythms.length-need.index);
 view.setInt32(trait.offset,50,true);
 for(const [fatness,modifier,bodyFatness] of [[10,0,25],[62,0,50],[90,0,80],[90,70,72]]){
  view.setInt32(trait.offset+15,modifier,true);
  view.setInt32(offset,fatness,true);
  sealPetCopy(bytes,info.payloadOffset+info.payloadBytes);
  const original=bytes.slice(),classic=savedPetForPetz4(bytes).bytes,before=classic.slice();
  const appearance=petAppearance(classic);
  assert.equal(appearance.fatness,fatness);
  assert.equal(appearance.bodyFatness,bodyFatness);
  assert.deepEqual(appearance,petAppearance(bytes));
  assert.deepEqual(classic,before);
  assert.deepEqual(bytes,original);
  classic[PET_STATE_BYTES-1]^=1;
  assert.throws(()=>petAppearance(classic));
 }
});

test('a saved coat can use common bitmaps outside the first breed’s texture list',
 {skip:!existsSync(join(bundleDir,'manifest.json'))&&'Requires the built native application bundle'},async()=>{
 const {reader,breedFor}=await openBundleBreeds(bundleDir);
 const breed=await breedFor({species:'dog',breedName:'Dalmatian'});
 const resources=['CALI5','REDRIB','UNKNOWN'].map(name=>({type:'BMP',name}));
 const [pattern,ribbon,missing]=reader.read(breed.id,{resources}).resources;
 for(const row of [pattern,ribbon]){
  assert.ok(row.bytes[2] instanceof Uint8Array,row.name);
  assert.equal(String.fromCharCode(...row.bytes[2].slice(0,2)),'BM');
 }
 assert.deepEqual(missing.bytes,[null,null,null]);
});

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
