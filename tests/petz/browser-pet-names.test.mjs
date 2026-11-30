import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BROWSER_PET_NAME_FALLBACKS,BROWSER_PET_NAME_FILES,createBrowserPetNames,validateBrowserPetNames,BROWSER_KID_NAMES_FILE,createBrowserKidNames,validateBrowserKidNames} from '../../web/petz/browser-pet-names.js';
import {TEST_PETS,ADOPTION_NAMES,LEGACY_NAMES} from './test-pets.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeAdoptionDialogs,nativeAdoptionNameAllows} from '../../web/petz/native-adoption-dialogs.js';
import {NATIVE_ADOPTED_PET_NAME_MAX} from '../../web/petz/native-pet-save-path.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
// A breed's list as the game serves it, and a fetch that serves those files and notes the paths it was asked for.
const pool=breed=>readFile(new URL('../../web/content/pet-names/en/'+BROWSER_PET_NAME_FILES[breed]+'.json',import.meta.url),'utf8').then(JSON.parse);
const served=paths=>async path=>{paths.push(path);return {ok:true,json:async()=>JSON.parse(await readFile(new URL('../../web'+path,import.meta.url),'utf8'))};};
const address=breed=>'/content/pet-names/en/'+BROWSER_PET_NAME_FILES[breed]+'.json';
// Tools > Breed's list of the kids' names as the game serves it.
const kidList=()=>readFile(new URL('../../web'+BROWSER_KID_NAMES_FILE,import.meta.url),'utf8').then(JSON.parse);
// The player's pets as the naming dialog's OK check (40e940) sees them: rows of the roster (66aa00), each made by the
// port's LoadInfo constructor (4c8f70) with the name given, in a world where a refusal shows no message box. taken()
// reads the names back from the rows as the dice does, and accepts(name) is the check's verdict on a typed name.
function roster(names){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),rows=heap.hostServices.allocateNativePetConstruction(Math.max(names.length,1)*0x430);
 const loadInfo=createNativeBreedLoadInfo({});names.forEach((name,i)=>loadInfo.construct(heap.bytes(rows,i*0x430,0x430),-1,name));
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getShlGlobals:()=>null,global66aa00:rows,global66aa04:names.length};
 initializeNativeErrorMessageGlobals(world,heap);const dialog=createNativeAdoptionDialogs(world);
 return{
  taken:()=>nativeLoadInfoRows(rows).slice(0,names.length).map(row=>String.fromCharCode(...row.field2.subarray(0,row.field2.indexOf(0)))),
  // A refusal is the check's message 0x1d (the name is a pet's).
  accepts:name=>{world.global6696c0=0;const step=dialog.valid(-1,Uint8Array.from(name+'\0',c=>c.charCodeAt(0))).next();assert.ok(step.done,name);assert.equal(world.global6696c0,step.value?0:0x1d,name);return step.value;},
 };
}
test('every original breed, including Pig and Bunny, has an editable file of 100 valid names',async()=>{
 const breeds=NATIVE_BREED_STARTUP_EVIDENCE.map(row=>row.name.replace(/\.(cat|dog)$/,'')).sort();
 assert.deepEqual(Object.keys(BROWSER_PET_NAME_FILES).sort(),breeds);
 for(const breed of breeds){const slug=BROWSER_PET_NAME_FILES[breed];assert.match(slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const value=JSON.parse(await readFile(new URL('../../web/content/pet-names/en/'+slug+'.json',import.meta.url),'utf8'));
  assert.equal(validateBrowserPetNames(value,breed).length,100);
 }
});
test('no breed lists a name twice, in any letter case',async()=>{
 for(const breed of Object.keys(BROWSER_PET_NAME_FILES)){
  const {names}=await pool(breed);
  assert.equal(new Set(names.map(name=>name.toLowerCase())).size,names.length,breed);
 }
});
test('every name passes the naming dialog: its edit filter (40ea10), the save path length and its OK check (40e940)',async()=>{
 const dialog=createNativeAdoptionDialogs({global66aa04:0}); //no pet adopted yet, so the OK check finds no name taken
 for(const breed of Object.keys(BROWSER_PET_NAME_FILES))for(const name of (await pool(breed)).names){
  assert.ok([...name].every(c=>nativeAdoptionNameAllows(c.charCodeAt(0))),name);
  assert.ok(name.length<=NATIVE_ADOPTED_PET_NAME_MAX,name);
  assert.deepEqual(dialog.valid(-1,Uint8Array.from(name+'\0',c=>c.charCodeAt(0))).next(),{value:true,done:true},name);
 }
});
test('suggestions use the breed pool, avoid current name and share a fetch',async()=>{
 const paths=[],picker=createBrowserPetNames({random:()=>0,fetchImpl:async(path)=>{paths.push(path);return {ok:true,json:async()=>({breed:'Pig',names:['Wilbur','Clover','Pip']})};}});
 assert.deepEqual(await Promise.all([picker.suggest({breed:'Pig',currentName:' WILBUR '}),picker.suggest({breed:'Pig',currentName:'Clover'})]),['Clover','Wilbur']);
 assert.deepEqual(paths,['/content/pet-names/en/pig.json']);
});
test('a draw never returns the name already in the field while other names remain, and can return each of them',async()=>{
 for(const breed of Object.keys(BROWSER_PET_NAME_FILES)){
  const {names}=await pool(breed);let sample=0;
  const picker=createBrowserPetNames({random:()=>sample,fetchImpl:served([])});
  // The field's name as typed, and in other letter case with spaces around it, which the draw ignores.
  for(const current of [names[0],' '+names.at(-1).toUpperCase()+' ']){
   const drawn=new Set();
   for(let k=0;k<names.length-1;k++){
    sample=(k+0.5)/(names.length-1);const name=await picker.suggest({breed,currentName:current});
    assert.ok(names.includes(name),breed);assert.notEqual(name.toLowerCase(),current.trim().toLowerCase(),breed);drawn.add(name);
   }
   assert.equal(drawn.size,names.length-1,breed);
  }
 }
});
test('a roll never offers a name of the player\'s pets while a name of the list is free',async()=>{
 // The pets have every name of the list but the last three, each in letter case of its own.
 const {names}=await pool('Mutt'),free=names.slice(-3);
 const pets=roster(names.slice(0,-3).map((name,i)=>[name,name.toUpperCase(),name.toLowerCase()][i%3]));
 for(const name of names)assert.equal(pets.accepts(name),free.includes(name),name);
 let sample=0;const picker=createBrowserPetNames({random:()=>sample,fetchImpl:served([])}),drawn=new Set();
 for(let k=0;k<free.length;k++){
  sample=(k+0.5)/free.length;const name=await picker.suggest({breed:'Mutt',taken:pets.taken()});
  assert.ok(free.includes(name),name);drawn.add(name);
 }
 assert.equal(drawn.size,free.length);
 // The name in the field is skipped as well, so two free names are left.
 for(let k=0;k<2;k++){sample=(k+0.5)/2;assert.ok(free.slice(1).includes(await picker.suggest({breed:'Mutt',taken:pets.taken(),currentName:free[0]})));}
});
test('with every name of the list taken by a pet, a roll skips only the name in the field',async()=>{
 const {names}=await pool('Alley Cat'),pets=roster(names);
 assert.ok(names.every(name=>!pets.accepts(name)));
 let sample=0;const picker=createBrowserPetNames({random:()=>sample,fetchImpl:served([])}),drawn=new Set();
 for(let k=0;k<names.length-1;k++){
  sample=(k+0.5)/(names.length-1);const name=await picker.suggest({breed:'Alley Cat',taken:pets.taken(),currentName:names[0]});
  assert.notEqual(name,names[0]);drawn.add(name);
 }
 assert.equal(drawn.size,names.length-1);
});
test('a roll skips exactly the names the OK check (40e940) refuses',async()=>{
 // A pet named like a name of the list: as it is, in capitals, in small letters, with a space after or before it, or
 // with an accented first letter. The check folds A-Z alone to lower case and cuts no space from a pet's name, so the
 // first three are taken and the others are free.
 const {names}=await pool('Pug'),other=names.at(-1);
 const ways=[name=>name,name=>name.toUpperCase(),name=>name.toLowerCase(),name=>name+' ',name=>' '+name,name=>'\xc9'+name.slice(1)];
 for(const [i,way] of ways.entries()){
  const name=names[i],pets=roster([way(name)]);
  const picker=createBrowserPetNames({random:()=>0,fetchImpl:async()=>({ok:true,json:async()=>({breed:'Pug',names:[name,other]})})});
  const skipped=await picker.suggest({breed:'Pug',taken:pets.taken()})!==name;
  assert.equal(skipped,!pets.accepts(name),name);
  assert.equal(skipped,i<3,name);
 }
});
test('a mixed, custom or unknown breed borrows its animal\'s list, and a stock breed keeps its own',async()=>{
 // The breeds of no pedigree for a cat and a dog, and the pig's and the bunny's own lists.
 assert.deepEqual(BROWSER_PET_NAME_FALLBACKS,{cat:'Alley Cat',dog:'Mutt',pig:'Pig',bunny:'Bunny'});
 const paths=[],picker=createBrowserPetNames({random:()=>0.5,fetchImpl:served(paths)});
 // 'Mixed Breed' is the game's label of a pet whose parents are of two breeds (string 0x1c05, GetBreedText 4db140).
 for(const [breed,animal] of [['Mixed Breed','cat'],['Mixed Breed','dog'],['Unknown','pig'],['Unknown','bunny']]){
  const {names}=await pool(BROWSER_PET_NAME_FALLBACKS[animal]);
  assert.ok(names.includes(await picker.suggest({breed,animal})),breed+' '+animal);
 }
 assert.deepEqual(paths,Object.values(BROWSER_PET_NAME_FALLBACKS).map(address));
 const {names}=await pool('Pig');
 assert.ok(names.includes(await picker.suggest({breed:'Pig',animal:'cat'})));
});
test('unknown or hostile breed labels never become paths',async()=>{
 const picker=createBrowserPetNames({fetchImpl:()=>{throw Error('must not fetch');}});
 for(const breed of ['../Pig','__proto__','constructor','Unknown',null])assert.equal(await picker.suggest({breed}),null);
 for(const animal of [undefined,null,'__proto__','constructor','horse','Cat'])assert.equal(await picker.suggest({breed:'Unknown',animal}),null);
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

// Tools > Breed names each kid from one list for pets of every kind (browser-breed-tool.js); the names below are the
// list's own, never typed.
test('the Breed tool\'s list holds 5000 names, each one word of 2 to 12 letters with a capital first, none twice in any letter case, in alphabetical order',async()=>{
 const names=await kidList();
 assert.equal(names.length,5000);assert.equal(validateBrowserKidNames(names).length,5000);
 for(const name of names)assert.match(name,/^[A-Z][A-Za-z]{1,11}$/,name);
 assert.equal(new Set(names.map(name=>name.toLowerCase())).size,names.length);
 assert.deepEqual([...names].sort((a,b)=>a.toLowerCase()<b.toLowerCase()?-1:1),names);
});
test('every name of the Breed tool\'s list passes the naming dialog: its edit filter (40ea10), the save path length and its OK check (40e940)',async()=>{
 const dialog=createNativeAdoptionDialogs({global66aa04:0}); //no pet adopted yet, so the OK check finds no name taken
 for(const name of await kidList()){
  assert.ok([...name].every(c=>nativeAdoptionNameAllows(c.charCodeAt(0))),name);
  assert.ok(name.length<=NATIVE_ADOPTED_PET_NAME_MAX,name);
  assert.deepEqual(dialog.valid(-1,Uint8Array.from(name+'\0',c=>c.charCodeAt(0))).next(),{value:true,done:true},name);
 }
});
test('the Breed tool\'s list has none of the test pets\' names, so a kid made by a test never takes one',async()=>{
 const roles=new Set([...Object.values(TEST_PETS).map(pet=>pet.name),...Object.values(ADOPTION_NAMES),...Object.values(LEGACY_NAMES)].map(name=>name.toLowerCase()));
 assert.deepEqual((await kidList()).filter(name=>roles.has(name.toLowerCase())),[]);
});
test('a kid\'s name is one that no pet of the player\'s has, as the OK check (40e940) compares, and that no other kid of the press got; with every name taken there is none',async()=>{
 // The pets have the first four names of the list: as it is, in capitals, in small letters, and with a space after it,
 // which the check does not cut from a pet's name. Another kid of the press got the fifth. So the fourth and the
 // sixth are free.
 const names=(await kidList()).slice(0,6),pets=roster([names[0],names[1].toUpperCase(),names[2].toLowerCase(),names[3]+' ']),others=[names[4]],free=[names[3],names[5]];
 assert.deepEqual(names.map(name=>pets.accepts(name)),[false,false,false,true,true,true]);
 let sample=0;const kids=createBrowserKidNames({random:()=>sample,fetchImpl:()=>{throw Error('must not fetch');}}),drawn=new Set();
 for(const at of [0,0.3,0.6,0.9]){sample=at;const name=kids.draw(names,[...pets.taken(),...others]);assert.ok(free.includes(name),name);drawn.add(name);}
 assert.deepEqual([...drawn].sort(),[...free].sort(),'either free name');
 assert.equal(kids.draw(names,[...pets.taken(),...others,...free]),null,'every name taken: the tool keeps the factory\'s name');
});
test('every free name of the list can be drawn, each by one draw of the window\'s randomness',async()=>{
 const names=(await kidList()).slice(0,200),taken=names.filter((_,i)=>i%2===0),free=new Set(names.filter((_,i)=>i%2===1));
 let sample=0,draws=0;const kids=createBrowserKidNames({random:()=>{draws++;return sample;},fetchImpl:()=>{throw Error('must not fetch');}}),drawn=new Set();
 for(let k=0;k<free.size;k++){sample=(k+0.5)/free.size;const name=kids.draw(names,taken);assert.ok(free.has(name),name);drawn.add(name);}
 assert.deepEqual([drawn.size,draws],[free.size,free.size]);
 // A sample outside zero to one is refused, as the dice refuses it.
 for(const bad of [-0.1,1,NaN]){sample=bad;assert.throws(()=>kids.draw(names,taken),RangeError,String(bad));}
});
test('the Breed tool\'s list is fetched once a session, when first needed; a list that cannot be loaded or is not valid gives none and is asked for again',async()=>{
 const paths=[],kids=createBrowserKidNames({fetchImpl:served(paths)}),names=await kidList();
 assert.deepEqual(paths,[],'nothing is fetched before the list is needed');
 const [first,second]=await Promise.all([kids.load(),kids.load()]);
 assert.equal(first,second);assert.deepEqual(first,names);assert.ok(Object.isFrozen(first));
 assert.equal(await kids.load(),first);assert.deepEqual(paths,[BROWSER_KID_NAMES_FILE]);
 for(const answer of [{ok:false,status:503},{ok:true,json:async()=>{throw SyntaxError('Unexpected end of JSON input');}},{ok:true,json:async()=>({names})},{ok:true,json:async()=>[...names.slice(0,2),names[0].toUpperCase()]},{ok:true,json:async()=>[]}]){
  let count=0;const failing=createBrowserKidNames({fetchImpl:async()=>{count++;return answer;}});
  assert.equal(await failing.load(),null);assert.equal(await failing.load(),null);assert.equal(count,2,'asked for again');
 }
});
test('a kids\' list of anything but one-word names of letters, at most 64, once in any letter case, is refused',async()=>{
 const [one,two]=await kidList();
 for(const bad of [one+' '+two,one+'&'+two,one+'/'+two,one+'2',one+'\xe9','',one.repeat(1+Math.ceil(64/one.length)),7,null])assert.throws(()=>validateBrowserKidNames([one,bad]),TypeError,String(bad));
 assert.throws(()=>validateBrowserKidNames([one,two,one.toUpperCase()]),TypeError,'twice in another letter case');
 for(const bad of [[],{names:[one,two]},one,null])assert.throws(()=>validateBrowserKidNames(bad),TypeError);
 assert.deepEqual(validateBrowserKidNames([one,two]),[one,two]);
});

