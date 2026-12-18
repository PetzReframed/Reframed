import test from 'node:test';
import assert from 'node:assert/strict';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';
import {visitor} from './rehoming-install-fixture.mjs';
import {createWorkspace} from '../../desktop/src/editor-workspace.js';
import {trialConfiguration} from '../../desktop/src/editor-trial.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createAssetTools,changedResources,inspectAsset,renderAsset} from '../../desktop/src/editor-assets.js';
import {inspectCustomBreedFile,readBreedModule} from '../../web/petz/custom-breed-file.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';

test('desktop template edits retain the stock program and pass the intended importer',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const examples=[
  ['cat','Catz/Calico.cat',15],['dog','Dogz/Poodle.dog',25],
  ['bunny','Catz/Bunny.cat',15],['pig','Dogz/Pig.dog',75],
  ['toy','Toyz/Fish Bone.toy',19],['toy','Toyz/Tennis Ball.toy',null],
  ['clothes','Clothes/Black Sweater.clo',35],['clothes','Clothes/Mohawk.clo',75]
 ];
 const files=gameFiles(...examples.map(([,file])=>'Resource/'+file));
 await loadLocalBreedTools();
 for(const [i,[kind,file,color]] of examples.entries()){
  const name=kind==='bunny'?'Bunny.bunny':kind==='pig'?'Pig.pig':file.split('/')[1];
  const template=files[i],id='base',source={kind,name,bytes:template};
  const from=color??inspectAsset(source).sprites[0].colors[0],to=from===85?86:85;
  let output;
  const {call}=createAssetTools({
   templates:async()=>[{id,name}],template:async()=>template,stage:async asset=>{output=asset;return {id:'draft'};}
  });
  const additional=kind==='cat'?{breedName:'Dapple',breedId:22010}:{};
  await call('edit_asset',{kind,templateId:id,colors:[{from,to}],...additional});
  assert.equal(output.templateId,id);
  for(const section of readBreedModule(template).sections.filter(section=>section.flags&0x20000000)){
   const part=bytes=>bytes.subarray(section.offset,section.offset+section.rawSize);
   assert.deepEqual(part(output.bytes),part(template),name);
  }
  if(kind==='cat'||kind==='dog'){
   const breed=inspectCustomBreedFile(output.name,output.bytes);
   assert.equal(breed.parent,name);
   assert.equal(breed.replaces,kind==='cat'?null:name);
   assert.equal(checkLocalFile(kind+'z',output.name,output.bytes).info.id,breed.id);
  }else{
   const resources=changedResources(output,template);
   const expected=kind==='clothes'?'CLZ':color===null?'SPR':'LNZ';
   assert.ok(resources.some(resource=>resource.type===expected),name);
  }
  const frame=renderAsset(output,{palette:new Uint8Array(1024)});
  assert.equal(frame.rgba.length,frame.width*frame.height*4,name);
  assert.ok(frame.rgba.some((byte,index)=>index%4===3&&byte===255),name);
 }
});

test('a pet can wear edited flat and added clothing, glasses and one sock, then return to its original save',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const garments=[
  ['Black Sweater','Shirt',35],['Mohawk','Hat',75],['Glasses','Glasses'],['Blue Socks','Sock_FrontL']
 ];
 const ids=garments.map(([name])=>'Clothes/'+name+'.clo');
 const files=gameFiles(...ids.map(id=>'Resource/'+id));
 const templates={
  templates:()=>ids.map(id=>({id,name:id.slice(8)})),
  template:async(kind,id)=>{assert.equal(kind,'clothes');return files[ids.indexOf(id)].slice();}
 };
 const workspace=createWorkspace({templates,change(){}}),original=visitor(),before=original.slice();
 const call=async(tool,args)=>JSON.parse((await workspace.invoke(tool,args)).content[0].text);
 let {assetId}=workspace.importPet(readLocalSavedPet(original).name+'.pet',original);
 for(const [index,[name,slot,from]] of garments.entries()){
  const templateId=ids[index];
  const selection=from===undefined?{templateId}:{clothesId:(await call('edit_asset',{
   kind:'clothes',templateId,colors:[{from,to:85}]
  })).assetId};
  const options=await call('pet_outfit',{assetId,...selection});
  assert.equal(options.file,name+'.clo');
  assert.ok(options.slots.includes(slot),name);
  const dressed=await call('pet_dress',{assetId,...selection,slot});
  assert.equal(dressed.worn.length,index+1);
  assert.equal(dressed.worn.find(row=>row.slot===slot).file,name+'.clo');
  assetId=dressed.assetId;
 }
 const pet=workspace.get(assetId),support=workspace.supportFor(pet);
 const trial=await trialConfiguration(pet,null,templates,support);
 assert.deepEqual([...trial.assetOverrides.keys()],ids.slice(0,2));
 // These four garments share the file, CLZ and slot identities checked by the older export format.
 assert.deepEqual(savedPetForPetz4(pet.bytes).ignored,[]);
 for(const [,slot] of garments){
  ({assetId}=await call('pet_dress',{assetId,slot,remove:true}));
 }
 assert.deepEqual((await call('pet_outfit',{assetId})).worn,[]);
 assert.deepEqual(workspace.supportFor(workspace.get(assetId)),[]);
 assert.deepEqual(workspace.get(assetId).bytes,before);
 assert.deepEqual(original,before);
});
