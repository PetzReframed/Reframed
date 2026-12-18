import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserPetEditorOptions,BROWSER_PET_EDITOR_AGES,BROWSER_PET_EDITOR_SEXES} from '../../web/petz/browser-pet-editor-options.js';
import {createBrowserPetEditorTool,createBrowserPetEditorPreview,penBreedProviders} from '../../web/petz/browser-pet-editor-tool.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {ADOPTION_NAMES,TEST_PETS} from './test-pets.js';
// Tools > Editor: the game's side of the chooser (browser-pet-editor-options.js) with a double of the template maker,
// of Local Files' pet list and of the preview's resource reader. Requests are checked before they queue; refusals and
// a busy game travel as data.
const BYTES=Uint8Array.of(7,8,9);
const BREEDS=Object.freeze([{index:0,name:TEST_PETS.newCalico.breed,kind:'cat'},{index:5,name:TEST_PETS.newScottie.breed,kind:'dog'}]);
const PREVIEW_BREEDS=Object.freeze([{id:'cat-0123456789abcdef',name:TEST_PETS.newCalico.breed,species:'cat',container:`Catz/${TEST_PETS.newCalico.breed}.cat`}]);
const ROWS=Object.freeze([
 {file:ADOPTION_NAMES.adopted+'.pet',size:100,name:ADOPTION_NAMES.adopted,breed:TEST_PETS.newCalico.breed,kind:'cat',place:'out',id:3001,leave:true},
 {file:ADOPTION_NAMES.secondAdopted+'.pet',size:100,name:ADOPTION_NAMES.secondAdopted,breed:TEST_PETS.newScottie.breed,kind:'dog',place:'case',id:3002,leave:true},
 // A file of the folder that is not this game's pet (no roster row): not offered.
 {file:ADOPTION_NAMES.thirdAdopted+'.pet',size:100,name:ADOPTION_NAMES.thirdAdopted,breed:'',kind:'cat',place:null,id:null,leave:false},
]);
function service({ready=true,busy=false,allowed=true,make=async()=>({name:TEST_PETS.newCalico.breed,bytes:BYTES}),adopt=async request=>({name:request.name}),replace=async request=>({bytes:request.bytes})}={}){
 const runs=[],listed=[],reads=[];
 const preview={breeds:()=>PREVIEW_BREEDS.map(row=>({...row})),read:(id,request)=>{reads.push([id,request]);
  return id!==PREVIEW_BREEDS[0].id?null:{breed:{...PREVIEW_BREEDS[0]},module:request.module?BYTES.slice():null,
   resources:request.resources.map(({type,name})=>({type,name,bytes:[null,BYTES.slice(),null]}))};}};
 const options=createBrowserPetEditorOptions({runtimeSnapshot:()=>({state:ready?'initialized':'starting',phase:2}),isBusy:()=>busy,allowed:()=>allowed,
  run:async operation=>{runs.push('run');return operation();},tool:{breeds:()=>BREEDS.map(row=>({...row})),make,adopt,replace},pets:async()=>{listed.push('list');return ROWS;},preview});
 return{options,runs,listed,reads};
}

test('the snapshot lists the breeds and the roster\'s pets with their file names; a game that is not running lists nothing',async()=>{
 const f=service();
 assert.deepEqual(await f.options.snapshot(),{ready:true,breeds:BREEDS,pets:ROWS.slice(0,2).map(({file,name,breed,kind,place})=>({file,name,breed,kind,place}))});
 assert.deepEqual(f.runs,['run'],'the breeds are read at the exclusive boundary');assert.deepEqual(f.listed,['list']);
 const starting=service({ready:false});
 assert.deepEqual(await starting.options.snapshot(),{ready:false,breeds:[],pets:[]});assert.deepEqual(starting.listed,[]);
 const busy=service({busy:true});
 assert.deepEqual(await busy.options.snapshot(),{ready:false,busy:true,breeds:[],pets:[]});assert.deepEqual(busy.runs,[]);
});

test('the Test Pen excludes installed breeds even through saved indices and direct preview requests',async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const catalog=heap.registerStaticStorage(new Uint8Array(4*0x430));
 const files=['Catz/Calico.cat','Catz/Hexcat.cat','Catz/Bunny.cat','Dogz/Pig.dog'];
 const paths=['Catz\\Calico.cat','Catz\\Hexcat.cat','Bunnyz\\Bunny.bunny','Pigz\\Pig.pig'].map(path=>'\\Resource\\'+path);
 const providers=files.map((container,index)=>({provider:{breedId:String(index),modules:[{container}]}}));
 providers[1].custom={pack:true};
 const overrides=new Map([[files[3],[]]]);
 let active=false,loaded=false;
 const staged=new Map();
 const penBreeds=()=>active?penBreedProviders(providers,overrides,staged):null;
 const rows=nativeLoadInfoRows(catalog);
 for(const [index,row] of rows.entries())row.field202.set(new TextEncoder().encode(paths[index]));
 const world={global66a598:catalog,global66a59c:4,nativePigsBunnies:true,getShlGlobals:()=>({field278:2}),
  getUniqueNativeAdoptionPetId:()=>3001,initializeNativeSavedGuid46cfa0(){},
  loadNativeAdoptionInsertionPet(){loaded=true;return null;}};
 const tool=createBrowserPetEditorTool(world,{drive:assert.fail,penBreeds});
 const preview=createBrowserPetEditorPreview({breeds:providers,registry:{hostServices:{findResource:assert.fail}},penBreeds});
 const indices=()=>tool.breeds().map(b=>b.index);
 assert.deepEqual(indices(),[0,1,2,3]);
 active=true;
 assert.deepEqual(indices(),[0,2]);
 assert.deepEqual(preview.breeds().map(b=>b.id),['0','2']);
 // A staged pig appearance takes precedence only during its own trial.
 staged.set(files[3],[]);
 assert.deepEqual(indices(),[0,2,3]);
 staged.clear();
 // Replace the stock file without changing the label, path or catalog index.
 providers[0].custom={};
 assert.deepEqual(indices(),[2]);
 for(const breed of [0,1,3]){
  await assert.rejects(tool.make({breed,sex:'female',age:12}),error=>error.petEditorCode==='breed');
  assert.equal(preview.read(String(breed),{module:true}),null);
 }
 assert.equal(loaded,false);
 active=false;
 assert.deepEqual(indices(),[0,1,2,3]);
 assert.equal(preview.breeds().length,4);
});

test('draft generation resolves the current enabled catalog path even when labels collide',async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const catalog=heap.registerStaticStorage(new Uint8Array(2*0x430));
 const rows=nativeLoadInfoRows(catalog),paths=['\\Resource\\Catz\\Calico.cat','\\Resource\\Catz\\Hexcat.cat'];
 for(const [index,row] of rows.entries()){
  row.field330.set(new TextEncoder().encode(TEST_PETS.newCalico.breed));
  row.field202.set(new TextEncoder().encode(paths[index]));
 }
 let loaded;
 const world={global66a598:catalog,global66a59c:2,nativePigsBunnies:true,getShlGlobals:()=>({field278:2}),
  getUniqueNativeAdoptionPetId:()=>3001,initializeNativeSavedGuid46cfa0(){},
  loadNativeAdoptionInsertionPet(_,path){loaded=new TextDecoder().decode(path.subarray(0,path.indexOf(0)));return null;}};
 const tool=createBrowserPetEditorTool(world,{drive:assert.fail,penBreeds:()=>[]});
 assert.deepEqual(tool.breeds(),[]);
 const request={breedPath:paths[1].toLowerCase(),age:12,sex:'female'};
 await assert.rejects(tool.make(request),error=>error.petEditorCode==='breed');
 assert.equal(loaded,paths[1]);
 loaded=null;
 world.nativeContentSwitch={breedOff:index=>index===1};
 await assert.rejects(tool.make(request),error=>error.petEditorCode==='breed');
 assert.equal(loaded,null);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('a template request is checked before it queues, and the tool gets a copy',async()=>{
 const asked=[],f=service({make:async request=>{asked.push(request);return{name:TEST_PETS.newScottie.breed,bytes:BYTES};}});
 for(const bad of [null,[],{breed:0,sex:'male'},{draftFiles:[],age:12,sex:'male'},{breed:0,draftFiles:[],age:12,sex:'male'},{breed:-1,sex:'male',age:12},{breed:1.5,sex:'male',age:12},{breed:0,sex:'other',age:12},
  {breed:0,sex:'male',age:BROWSER_PET_EDITOR_AGES[0]-1},{breed:0,sex:'male',age:BROWSER_PET_EDITOR_AGES[1]+1},{breed:0,sex:'male',age:12,name:ADOPTION_NAMES.adopted}])
  assert.throws(()=>f.options.template(bad),TypeError,JSON.stringify(bad));
 assert.deepEqual(f.runs,[],'nothing queued');
 const request={breed:5,sex:'female',age:BROWSER_PET_EDITOR_AGES[1]},answer=f.options.template(request);request.age=1;
 assert.deepEqual(await answer,{ready:true,made:{name:TEST_PETS.newScottie.breed,bytes:BYTES}});
 assert.deepEqual(asked,[{breed:5,sex:'female',age:BROWSER_PET_EDITOR_AGES[1]}]);
 assert.deepEqual(BROWSER_PET_EDITOR_AGES,[12,100]);assert.deepEqual(BROWSER_PET_EDITOR_SEXES,['male','female']);
});

test('the tool\'s refusals arrive as codes; a game that is not running or busy is said as such; other errors are thrown',async()=>{
 const refusing=service({make:async()=>{throw Object.assign(Error('Editor: breed'),{petEditorCode:'breed',petEditorArgs:{}});}});
 assert.deepEqual(await refusing.options.template({breed:0,sex:'male',age:12}),{ready:true,refused:{code:'breed',args:{}}});
 assert.deepEqual(await service({ready:false}).options.template({breed:0,sex:'male',age:12}),{ready:false,refused:{code:'start',args:{}}});
 assert.deepEqual(await service({busy:true}).options.template({breed:0,sex:'male',age:12}),{ready:false,busy:true});
 await assert.rejects(service({make:async()=>{throw Error('native failure');}}).options.template({breed:0,sex:'male',age:12}),/native failure/);
 await assert.rejects(service({allowed:false}).options.snapshot(),/disabled/);
 assert.throws(()=>createBrowserPetEditorOptions({}),TypeError);
});

test('the preview lists the game\'s breeds and reads its resources at once, without the exclusive boundary; requests are checked and copied',()=>{
 const f=service(),id=PREVIEW_BREEDS[0].id;
 assert.deepEqual(f.options.preview(),{ready:true,breeds:PREVIEW_BREEDS});
 const request={breed:id,module:true,resources:[{type:'BHD',name:'CAT'},{type:'BMP',name:'HAIR4'}]},answer=f.options.preview(request);
 assert.equal(answer.ready,true);assert.deepEqual(answer.breed,PREVIEW_BREEDS[0]);assert.deepEqual([...answer.module],[...BYTES]);
 assert.deepEqual(answer.resources.map(({type,name,bytes})=>[type,name,bytes.map(value=>value&&[...value])]),[['BHD','CAT',[null,[7,8,9],null]],['BMP','HAIR4',[null,[7,8,9],null]]]);
 assert.deepEqual(f.reads,[[id,{breed:id,module:true,resources:[{type:'BHD',name:'CAT'},{type:'BMP',name:'HAIR4'}]}]]);
 assert.notEqual(f.reads[0][1].resources[0],request.resources[0],'the reader gets a copy of the request');
 assert.deepEqual(f.runs,[],'a read copies bytes and does not queue');
 assert.deepEqual(f.options.preview({breed:'dog-0000000000000000'}),{ready:true,refused:{code:'breed',args:{}}},'a breed the game does not hold');
 for(const bad of [null,[],{},{breed:''},{breed:id,module:'yes'},{breed:id,resources:{}},{breed:id,resources:[{type:'WAV',name:'X'}]},
  {breed:id,resources:[{type:'BMP',name:'a\\b'}]},{breed:id,resources:[{type:'BMP',name:''}]},{breed:id,path:'x'}])
  assert.throws(()=>f.options.preview(bad),TypeError,JSON.stringify(bad));
 assert.throws(()=>service({allowed:false}).options.preview(),/disabled/);
});

// Put back into the game: the copy's bytes (and a template's name) are checked and copied before the request queues;
// the tool's answer travels under its own key, a refusal as data, any other error thrown.
test('Put back requests are checked and copied before they queue, and answer adopted, replaced or refused',async()=>{
 const asked=[],f=service({adopt:async request=>{asked.push(['adopt',request]);return{name:request.name};},replace:async request=>{asked.push(['replace',request]);return{bytes:request.bytes};}});
 for(const bad of [null,[],{},{bytes:[1,2]},{bytes:new Uint8Array(0)},{name:ADOPTION_NAMES.adopted},{name:7,bytes:BYTES},{name:'x'.repeat(1025),bytes:BYTES},{name:ADOPTION_NAMES.adopted,bytes:BYTES,file:'x'}])
  assert.throws(()=>f.options.adopt(bad),TypeError,JSON.stringify(bad));
 for(const bad of [null,{},{bytes:'x'},{bytes:BYTES,name:ADOPTION_NAMES.adopted}])assert.throws(()=>f.options.replace(bad),TypeError,JSON.stringify(bad));
 assert.deepEqual(f.runs,[],'nothing queued');
 const bytes=BYTES.slice(),adopted=f.options.adopt({name:ADOPTION_NAMES.adopted,bytes});bytes[0]=0;
 assert.deepEqual(await adopted,{ready:true,adopted:{name:ADOPTION_NAMES.adopted}});
 assert.deepEqual([...asked[0][1].bytes],[...BYTES],'the tool gets a copy made before the request queued');
 const replaced=await f.options.replace({bytes:BYTES});
 assert.deepEqual(replaced.ready,true);assert.deepEqual([...replaced.replaced.bytes],[...BYTES]);assert.notEqual(replaced.replaced.bytes,BYTES);
 assert.deepEqual(f.runs,['run','run'],'each runs at the exclusive boundary');
 const refusing=service({adopt:async()=>{throw Object.assign(Error('Editor: nameTaken'),{petEditorCode:'nameTaken',petEditorArgs:{name:ADOPTION_NAMES.adopted}});},replace:async()=>{throw Object.assign(Error('Editor: load'),{petEditorCode:'load',petEditorArgs:{}});}});
 assert.deepEqual(await refusing.options.adopt({name:ADOPTION_NAMES.adopted,bytes:BYTES}),{ready:true,refused:{code:'nameTaken',args:{name:ADOPTION_NAMES.adopted}}});
 assert.deepEqual(await refusing.options.replace({bytes:BYTES}),{ready:true,refused:{code:'load',args:{}}});
 assert.deepEqual(await service({ready:false}).options.replace({bytes:BYTES}),{ready:false,refused:{code:'start',args:{}}});
 assert.deepEqual(await service({busy:true}).options.adopt({name:ADOPTION_NAMES.adopted,bytes:BYTES}),{ready:false,busy:true});
 await assert.rejects(service({replace:async()=>{throw Error('native failure');}}).options.replace({bytes:BYTES}),/native failure/);
 assert.throws(()=>createBrowserPetEditorOptions({runtimeSnapshot:()=>null,run:async()=>{},pets:async()=>[],tool:{breeds:()=>[],make:async()=>null},preview:{breeds:()=>[],read:()=>null}}),TypeError,'the tool must bring its write-back');
});

// The tool's refusals travel as codes (browser-pet-editor-tool.js): a template's are sentences of the chooser
// (petEditor.refused.template.*, browser-pet-editor-panel.js), a put-back's of the editor window
// (petEditor.putBack.refused.*, editor/pet-editor.js); both say them with the page's catalog, a name as given.
test('every refusal of the Editor tool names its sentence in the catalog, and the windows say it with the page\'s catalog',()=>{
 const source=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8'),catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8')),tool=source('browser-pet-editor-tool.js');
 const codes=text=>[...new Set([...text.matchAll(/refuse\('([A-Za-z]+)'/g)].map(m=>m[1]))].sort(),putBack=tool.indexOf('// Put back into the game');
 assert.deepEqual(codes(tool.slice(tool.indexOf('async function make('),putBack)),['breed','save','storage']);
 assert.deepEqual(codes(tool.slice(putBack)),['family','gone','import','load','nameCharacters','nameEmpty','nameLong','nameReserved','nameTaken','picture','storage','write']);
 // start: the game is not running (browser-pet-editor-options.js); busy and closed: the page's (browser-pet-editor-session.js).
 for(const code of ['breed','save','storage','start'])assert.equal(typeof catalog['petEditor.refused.template.'+code],'string',code);
 for(const code of [...codes(tool.slice(putBack)),'start','busy','closed'])assert.equal(typeof catalog['petEditor.putBack.refused.'+code],'string',code);
 assert.ok(source('browser-pet-editor-panel.js').includes("say(t('petEditor.refused.'+answer.refused.code,answer.refused.args??{}))"));
 assert.ok(source('editor/pet-editor.js').includes('showError(t(`petEditor.putBack.refused.${answer.refused.code}`, answer.refused.args ?? {}))'));
 const name=ADOPTION_NAMES.adopted+' <b>{name}</b>',injected=createBrowserI18n({messages:{'petEditor.putBack.refused.nameTaken':'{name} is taken.'}});
 assert.equal(injected.t('petEditor.putBack.refused.nameTaken',{name}),`${name} is taken.`);
 assert.equal(createBrowserI18n().t('petEditor.putBack.refused.nameTaken',{name}),`There is already a pet named ${name}. Choose another name.`);
 assert.equal(injected.t('petEditor.putBack.refused.nameLong',{max:234}),'Choose a pet name with at most 234 characters.','English for a refusal it leaves out');
});
