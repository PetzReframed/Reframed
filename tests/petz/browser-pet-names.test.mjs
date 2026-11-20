import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BROWSER_PET_NAME_FILES,createBrowserPetNames,validateBrowserPetNames} from '../../web/petz/browser-pet-names.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
test('every original breed, including Pig and Bunny, has a valid editable name file',async()=>{
 const breeds=NATIVE_BREED_STARTUP_EVIDENCE.map(row=>row.name.replace(/\.(cat|dog)$/,'')).sort();
 assert.deepEqual(Object.keys(BROWSER_PET_NAME_FILES).sort(),breeds);
 for(const breed of breeds){const slug=BROWSER_PET_NAME_FILES[breed];assert.match(slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const value=JSON.parse(await readFile(new URL('../../web/content/pet-names/en/'+slug+'.json',import.meta.url),'utf8'));
  assert.equal(validateBrowserPetNames(value,breed).length,16);
 }
});
test('suggestions use the breed pool, avoid current name and share a fetch',async()=>{
 const paths=[],picker=createBrowserPetNames({random:()=>0,fetchImpl:async(path)=>{paths.push(path);return {ok:true,json:async()=>({breed:'Pig',names:['Wilbur','Clover','Pip']})};}});
 assert.deepEqual(await Promise.all([picker.suggest({breed:'Pig',currentName:' WILBUR '}),picker.suggest({breed:'Pig',currentName:'Clover'})]),['Clover','Wilbur']);
 assert.deepEqual(paths,['/content/pet-names/en/pig.json']);
});
test('unknown or hostile breed labels never become paths',async()=>{
 const picker=createBrowserPetNames({fetchImpl:()=>{throw Error('must not fetch');}});
 for(const breed of ['../Pig','__proto__','constructor','Unknown',null])assert.equal(await picker.suggest({breed}),null);
});
test('bad names are rejected before entering the native fixed ANSI buffer',()=>{
 for(const name of ['', '  Pip', 'Pip ', 'x'.repeat(256),'Pip&Pop','a/b','a\\\\b','x:y','<x>','a\n','Bünny']){
  assert.throws(()=>validateBrowserPetNames({breed:'Pig',names:[name,'Clover']},'Pig'));
 }
 assert.throws(()=>validateBrowserPetNames({breed:'Pig',names:['Pip','pip']},'Pig'));
 assert.throws(()=>validateBrowserPetNames({breed:'Bunny',names:['Pip','Clover']},'Pig'));
 assert.throws(()=>validateBrowserPetNames({breed:'Pig',names:['Pip']},'Pig'));
});
test('a transient fetch failure can be retried without recreating the dialog',async()=>{
 let count=0;const picker=createBrowserPetNames({random:()=>0.999,fetchImpl:async()=>++count===1?{ok:false,status:503}:{ok:true,json:async()=>({breed:'Bunny',names:['Clover','Cotton']})}});
 await assert.rejects(picker.suggest({breed:'Bunny'}),/503/);
 assert.equal(await picker.suggest({breed:'Bunny'}),'Cotton');assert.equal(count,2);
});

