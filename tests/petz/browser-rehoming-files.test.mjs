import test from 'node:test';
import assert from 'node:assert/strict';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import {wav} from './local-files-fixture.mjs';
import {inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';
import {localFileKey,writeBrowserLocalFilesOff} from '../../web/petz/browser-local-files-store.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {BROWSER_PET_SOUND_KEY,prepareBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {collectRehomingFiles} from '../../web/petz/browser-rehoming-files.js';

function pet(adult,juvenile='',breed='Calico'){
 const bytes=authoredCurrentSave(undefined,{breed,comment:'Other.bmp'}),{appearance}=inspectPetAppearance(bytes);
 return replacePetLnz(bytes,Object.entries({adult,juvenile}).map(([stage,text])=>{
  const {offset,byteLength}=appearance[stage];
  return {stage,before:bytes.subarray(offset,offset+byteLength),after:new TextEncoder().encode(text)};
 }));
}
function localFiles(entries){
 const settings=new Map(),reads=[];
 const storage={getItem:key=>settings.get(key),setItem:(key,value)=>settings.set(key,value)};
 const rows=entries.map(([folder,name,bytes=Uint8Array.of(1),size=bytes.length])=>({folder,name,bytes,size,key:localFileKey(folder,name)}));
 const store={list:async()=>rows,read:async key=>{reads.push(key);return rows.find(row=>row.key===key);},close(){this.closed=true;}};
 return {storage,open:async()=>store,store,reads};
}

test('only enabled textures from the two saved definitions are read for a stock breed',async()=>{
 const bytes=pet('[Texture List]\r\n\\Resource\\Textures\\Blue Spots.bmp 1 256,256\r\n; Other.bmp 1\r\nOff.bmp 1\r\n.hidden.bmp 1\r\nend\r\nOther.bmp 1',
  '[Texture List]\nOld/BLUE SPOTS.BMP 1\nStripes.bmp 0\n[Palette]\nOther');
 const local=localFiles([['catz','Other.cat'],['dogz','Calico.dog'],['textures','Blue Spots.bmp'],
  ['textures','Stripes.bmp'],['textures','Off.bmp'],['textures','.hidden.bmp'],['textures','Other.bmp']]);
 writeBrowserLocalFilesOff(local.storage,new Set(['catz\\calico.cat','textures\\off.bmp']));
 const files=await collectRehomingFiles(bytes,local);
 assert.deepEqual(files.map(file=>file.name),['Blue Spots.bmp','Stripes.bmp']);
 assert.deepEqual(local.reads,['textures\\blue spots.bmp','textures\\stripes.bmp']);
 assert.equal(local.store.closed,true);
});

test('a stock filename replacement cannot be offered even when its adoption row is hidden',async()=>{
 const local=localFiles([['catz','CALICO.cat']]);
 writeBrowserLocalFilesOff(local.storage,new Set(['catz\\calico.cat']));
 await assert.rejects(collectRehomingFiles(pet('[Species]\n1'),local),/replacement breed/);
 assert.deepEqual(local.reads,[]);
 assert.equal(local.store.closed,true);
 await assert.rejects(collectRehomingFiles(pet('[Species]\n1','','Hexcat'),localFiles([])),/Missing custom breed/);
});

test('assigned custom voices require the local pack while stock sounds need no attachments',async()=>{
 const bytes=pet('[Sounds]\n\\ptzfiles\\cat\\ca\\casnd.txt'),key=browserHexPetKey(bytes.subarray(0x320,0x330));
 const local=localFiles([]);
 const assign=(pets,breeds)=>local.storage.setItem(BROWSER_PET_SOUND_KEY,JSON.stringify({version:1,pets,breeds}));
 assert.deepEqual(await collectRehomingFiles(bytes,local),[]);
 assign({[key]:'game:Catz/Calico.cat'},{});
 assert.deepEqual(await collectRehomingFiles(bytes,local),[]);
 assign({[key]:'Missing.pzsound'},{'Catz/Calico.cat':'game:Catz/Calico.cat'});
 await assert.rejects(collectRehomingFiles(bytes,local),/Missing assigned pet sound/);
 assign({},{'Catz/Calico.cat':'Missing.pzsound'});
 await assert.rejects(collectRehomingFiles(bytes,local),/Missing assigned pet sound/);
 assert.deepEqual(local.reads,[]);
});

test('a deleted per-pet palette cannot silently fall back to a different colour table',async()=>{
 const bytes=pet('[Palette]\nOriginal'),key=browserHexPetKey(bytes.subarray(0x320,0x330));
 const local=localFiles([['palettes','Original.bmp']]);
 createBrowserHexSettings({storage:local.storage,palettes:()=>['Deleted']}).petApply([{file:key,hexPetKey:key}],key,{defaultPalette:'Deleted'},key);
 await assert.rejects(collectRehomingFiles(bytes,local),/Missing assigned pet palette/);
 assert.deepEqual(local.reads,[]);
});

test('a named sound list matches the species and keeps the original list and recordings together',async()=>{
 const pack=await prepareBrowserPetSoundFolder('Set',[new File(['Sounds root path=ptzfiles\\cat\r\nSet\\call.wav\r\n'],'setsnd.txt'),new File([wav({seconds:0.2})],'call.wav')]);
 const local=localFiles([['sounds',pack.name,pack.bytes],['palettes','Tint.bmp'],['sounds','Other.pzsound']]);
 const files=await collectRehomingFiles(pet('[Palette]\nTint','[Sounds]\nResource/Catz/set/SetSnd.txt'),local);
 assert.deepEqual(files.map(file=>file.name),['Tint.bmp',pack.name]);
 assert.deepEqual(files[1].bytes,pack.bytes);
 assert.deepEqual(await collectRehomingFiles(pet('[Sounds]\n\\ptzfiles\\dog\\set\\setsnd.txt'),local),[]);
});

test('the pet assignments precede breed and LNZ choices and an unavailable palette is omitted',async()=>{
 const bytes=pet('[Palette]\nOriginal'),key=browserHexPetKey(bytes.subarray(0x320,0x330));
 const local=localFiles([['palettes','Original.bmp'],['palettes','Selected.bmp'],['sounds','Breed.pzsound'],['sounds','Selected.pzsound']]);
 const hex=createBrowserHexSettings({storage:local.storage,palettes:()=>['Selected']});
 hex.petApply([{file:key,hexPetKey:key}],key,{defaultPalette:'Selected'},key);
 local.storage.setItem(BROWSER_PET_SOUND_KEY,JSON.stringify({version:1,pets:{[key]:'Selected.pzsound'},breeds:{'Catz/Calico.cat':'Breed.pzsound'}}));
 assert.deepEqual((await collectRehomingFiles(bytes,local)).map(file=>file.name),['Selected.bmp','Selected.pzsound']);
 writeBrowserLocalFilesOff(local.storage,new Set(['palettes\\selected.bmp']));
 assert.deepEqual((await collectRehomingFiles(bytes,local)).map(file=>file.name),['Selected.pzsound']);
});

test('package limits stop before reading an excess file and release the store',async()=>{
 const entries=Array.from({length:65},(_,i)=>['textures',i+'.bmp']);
 const bytes=pet('[Texture List]\n'+entries.map(([,name])=>name+' 1').join('\n'));
 const count=localFiles(entries);
 await assert.rejects(collectRehomingFiles(bytes,count),RangeError);
 assert.equal(count.reads.length,64);
 assert.equal(count.store.closed,true);
 const size=localFiles([['textures','0.bmp'],['textures','1.bmp',undefined,32*1024*1024]]);
 await assert.rejects(collectRehomingFiles(bytes,size),RangeError);
 assert.equal(size.reads.length,1);
 assert.equal(size.store.closed,true);
});
