import test from 'node:test';
import assert from 'node:assert/strict';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';
import {visitor} from './rehoming-install-fixture.mjs';
import {createWorkspace} from '../../desktop/src/editor-workspace.js';
import {trialConfiguration} from '../../desktop/src/editor-trial.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createAssetTools,changedResources,inspectAsset,renderAsset} from '../../desktop/src/editor-assets.js';
import {inspectCustomBreedFile,lnzSections,readBreedModule} from '../../web/petz/custom-breed-file.js';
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

test('new cat and dog breed rows keep the original program and every variation branch',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const ids=['Catz/Calico.cat','Dogz/Poodle.dog'];
 const files=gameFiles(...ids.map(id=>'Resource/'+id));
 await loadLocalBreedTools();
 for(const [index,templateId] of ids.entries()){
  const name=templateId.split('/')[1],kind=name.slice(-3),template=files[index],target=index?'petz5':'reframed';
  const source={kind,templateId},staged=new Map();
  const {call}=createAssetTools({
   target,templates:()=>[{id:templateId,name}],template:()=>template,get:id=>staged.get(id),
   stage(asset){const assetId=String(staged.size);staged.set(assetId,asset);return {assetId};}
  });
  const info=await call('inspect_asset',source);
  const {resource,baseCount,total,textureCount,append}=info.appearances[0];
  assert.equal(baseCount,67);
  assert.ok(append.includes('moves')&&append.includes('paint')&&append.includes('projections'),name);
  const appearance={resource,moves:[{ball:2,x:3}],projections:[{anchor:0,target:1,percent:91}],
   paint:[{ball:2,x:1,size:20,color:85}]};
  if(kind==='cat'){
   assert.ok(append.includes('addBalls')&&append.includes('textures'));
   staged.set('fur',{kind:'texture',name:'NewFur.bmp',transparentIndex:253});
   appearance.textures=[{assetId:'fur',mode:0}];
   appearance.addBalls=[{parent:2,z:30,size:10,color:85,texture:textureCount}];
   appearance.paint[0].ball=total;
  }else{
   assert.equal(total,null);
   await assert.rejects(call('edit_asset',{...source,appearance:{resource,paint:[{...appearance.paint[0],ball:baseCount}]}}),/valid ball/);
  }
  const {assetId}=await call('edit_asset',{...source,appearance});
  const output=staged.get(assetId);
  const breed=inspectCustomBreedFile(name,output.bytes);
  assert.equal(breed.parent,name);
  assert.equal(checkLocalFile(kind+'z',name,output.bytes).info.id,breed.id);
  const tables=bytes=>{
   const row=readBreedModule(bytes).resources.find(row=>row.type==='LNZ'&&row.name===resource);
   const data=bytes.subarray(row.offset,row.offset+row.size);
   return {rows:lnzSections(data),branches:new TextDecoder().decode(data).match(/^[ \t]*#[^\r\n]*/gm)};
  };
  const before=tables(template),after=tables(output.bytes);
  assert.deepEqual(after.branches,before.branches);
  assert.equal(after.rows.get('move').at(-1),'2 3 0 0 2');
  assert.equal(after.rows.get('project ball').at(-1),'0 1 91');
  assert.equal(after.rows.get('paint ballz').at(-1),appearance.paint[0].ball+' 20 1 0 0 85 -1 0 -1 -1 -1 1');
  if(kind==='cat'){
   assert.equal(output.textureDrafts.NEWFUR,'fur');
   assert.equal(after.rows.get('texture list')[textureCount],'\\art\\textures\\NewFur.bmp 0 256 256');
   assert.equal(after.rows.get('add ball')[total-baseCount],'2 0 0 30 85 -1 0 0 -1 -1 10 0 0 '+textureCount+' -1');
   const again=await call('inspect_asset',{kind,assetId});
   assert.equal(again.appearances.find(item=>item.resource===resource).total,total+1);
  }
  for(const section of readBreedModule(template).sections.filter(section=>section.flags&0x20000000)){
   const part=bytes=>bytes.subarray(section.offset,section.offset+section.rawSize);
   assert.deepEqual(part(output.bytes),part(template),name);
  }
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
