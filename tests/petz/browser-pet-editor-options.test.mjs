import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserPetEditorOptions,BROWSER_PET_EDITOR_AGES,BROWSER_PET_EDITOR_SEXES} from '../../web/petz/browser-pet-editor-options.js';
import {ADOPTION_NAMES,TEST_PETS} from './test-pets.js';
// Tools > Editor: the game's side of the chooser (browser-pet-editor-options.js) with a double of the template maker
// and of Local Files' pet list. Requests are checked before they queue; refusals and a busy game travel as data.
const BYTES=Uint8Array.of(7,8,9);
const BREEDS=Object.freeze([{index:0,name:TEST_PETS.newCalico.breed,kind:'cat'},{index:5,name:TEST_PETS.newScottie.breed,kind:'dog'}]);
const ROWS=Object.freeze([
 {file:ADOPTION_NAMES.adopted+'.pet',size:100,name:ADOPTION_NAMES.adopted,breed:TEST_PETS.newCalico.breed,kind:'cat',place:'out',id:3001,leave:true},
 {file:ADOPTION_NAMES.secondAdopted+'.pet',size:100,name:ADOPTION_NAMES.secondAdopted,breed:TEST_PETS.newScottie.breed,kind:'dog',place:'case',id:3002,leave:true},
 // A file of the folder that is not this game's pet (no roster row): not offered.
 {file:ADOPTION_NAMES.thirdAdopted+'.pet',size:100,name:ADOPTION_NAMES.thirdAdopted,breed:'',kind:'cat',place:null,id:null,leave:false},
]);
function service({ready=true,busy=false,allowed=true,make=async()=>({name:TEST_PETS.newCalico.breed,bytes:BYTES})}={}){
 const runs=[],listed=[];
 const options=createBrowserPetEditorOptions({runtimeSnapshot:()=>({state:ready?'initialized':'starting',phase:2}),isBusy:()=>busy,allowed:()=>allowed,
  run:async operation=>{runs.push('run');return operation();},tool:{breeds:()=>BREEDS.map(row=>({...row})),make},pets:async()=>{listed.push('list');return ROWS;}});
 return{options,runs,listed};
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

test('a template request is checked before it queues, and the tool gets a copy',async()=>{
 const asked=[],f=service({make:async request=>{asked.push(request);return{name:TEST_PETS.newScottie.breed,bytes:BYTES};}});
 for(const bad of [null,[],{breed:0,sex:'male'},{breed:-1,sex:'male',age:12},{breed:1.5,sex:'male',age:12},{breed:0,sex:'other',age:12},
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
