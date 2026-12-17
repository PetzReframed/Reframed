import test from 'node:test';
import assert from 'node:assert/strict';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';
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
