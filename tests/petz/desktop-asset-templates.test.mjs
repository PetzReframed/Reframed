import test from 'node:test';
import assert from 'node:assert/strict';
import {gameFilesAvailable,gameFiles} from './game-files.mjs';
import {visitor} from './rehoming-install-fixture.mjs';
import {createWorkspace} from '../../desktop/src/editor-workspace.js';
import {appearanceDraft} from '../../desktop/src/editor-transfer.js';
import {createSoundTools} from '../../desktop/src/editor-sounds.js';
import {trialConfiguration} from '../../desktop/src/editor-trial.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createAssetTools,changedResources,inspectAsset,renderAsset} from '../../desktop/src/editor-assets.js';
import {inspectItemFile} from '../../web/petz/browser-item-file.js';
import {inspectCustomBreedFile,lnzSections,readBreedModule} from '../../web/petz/custom-breed-file.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';

test('desktop template edits always produce new standalone files and pass the intended importer',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const examples=[
  ['cat','Catz/Calico.cat',15],['dog','Dogz/Poodle.dog',25],
  ['bunny','Catz/Bunny.cat',15],['pig','Dogz/Pig.dog',75],
  ['toy','Toyz/Fish Bone.toy',19],['toy','Toyz/Tennis Ball.toy',null],
  ['toy','Toyz/Daisy Seeds.toy',null],
  ['clothes','Clothes/Black Sweater.clo',35],['clothes','Clothes/Mohawk.clo',75]
 ];
 const files=gameFiles(...examples.map(([,file])=>'Resource/'+file));
 await loadLocalBreedTools();
 for(const [i,[kind,file,color]] of examples.entries()){
  const name=kind==='bunny'?'Bunny.bunny':kind==='pig'?'Pig.pig':file.split('/')[1];
  const template=files[i],id=file,source={kind,name,bytes:template};
  const from=color??inspectAsset(source).sprites[0].colors[0],to=from===85?86:85;
  let output;
  const {call}=createAssetTools({
   templates:async()=>[{id,name}],template:async()=>template,stage:async asset=>{output=asset;return {id:'draft'};}
  });
  if(['cat','dog','pig','bunny'].includes(kind)){
   const sounds=createSoundTools({template:async()=>template});
   const query={kind,templateId:id};
   const page=await sounds.call('inspect_voice_template',query);
   assert.equal(page.species,['cat','bunny'].includes(kind)?'cat':'dog');
   assert.equal(page.nextRow,64);
   assert.ok(page.actionCount>400);
   const search=await sounds.call('inspect_voice_template',{...query,search:page.actions[0].file.toUpperCase()});
   assert.deepEqual(search.actions[0],page.actions[0]);
  }
  const additional=kind==='cat'?{breedName:'Dapple',breedId:22010}:{};
  await call('edit_asset',{kind,templateId:id,colors:[{from,to}],...additional});
  assert.equal(output.templateId,id);
  assert.notEqual(output.name.toLowerCase(),name.toLowerCase(),name);
  for(const section of readBreedModule(template).sections.filter(section=>section.flags&0x20000000)){
   const part=bytes=>bytes.subarray(section.offset,section.offset+section.rawSize);
   assert.deepEqual(part(output.bytes),part(template),name);
  }
  const context={target:'petz5',templates:()=>[{id,name}],template:()=>template};
  if(['cat','dog','pig','bunny'].includes(kind)){
   const breed=inspectCustomBreedFile(output.name,output.bytes);
   assert.equal(breed.parent,file.split('/')[1]);
   assert.equal(breed.replaces,null,name);
   assert.equal(checkLocalFile(kind+'z',output.name,output.bytes).info.id,breed.id);
   const opened=await appearanceDraft(context,output.name,output.bytes);
   assert.equal(opened.templateId,id);
   const invalid=output.bytes.slice();
   invalid[2]^=1;
   await assert.rejects(appearanceDraft(context,output.name,invalid));
  }else{
   const itemInfo=inspectItemFile(output.name,output.bytes,true);
   assert.equal(itemInfo.templateId,file);
   assert.equal(itemInfo.replaces,null,name);
   const folder=kind==='toy'?'toyz':'clothes';
   assert.equal(checkLocalFile(folder,output.name,output.bytes).info.id,itemInfo.id);
   const resources=changedResources(output,template);
   const expected=kind==='clothes'?'CLZ':color===null?'SPR':'LNZ';
   assert.ok(resources.some(resource=>resource.type===expected),name);
   const opened=await appearanceDraft(context,output.name,output.bytes);
   assert.equal(opened.templateId,id);
   assert.equal(opened.name,output.name);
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
  const breed=inspectCustomBreedFile(output.name,output.bytes);
  assert.equal(breed.parent,name);
  assert.equal(breed.replaces,null);
  assert.equal(checkLocalFile(kind+'z',output.name,output.bytes).info.id,breed.id);
  const tables=bytes=>{
   const row=readBreedModule(bytes).resources.find(row=>row.type==='LNZ'&&row.name===resource);
   const data=bytes.subarray(row.offset,row.offset+row.size);
   return {rows:lnzSections(data),branches:new TextDecoder().decode(data).match(/^[ \t]*#[^\r\n]*/gm)};
  };
  const before=tables(template),after=tables(output.bytes);
  let previous=assetId;
  for(let i=0;i<6;i++){
   const step=await call('edit_asset',{kind,assetId:previous,appearance:{resource,moves:[{ball:2,x:i+4}]}});
   previous=step.assetId;
  }
  const final=staged.get(previous);
  const long=await call('edit_asset',{kind,assetId:previous,breedName:'Midnight Dapple',breedId:22010});
  const renamed=staged.get(long.assetId);
  assert.equal(inspectCustomBreedFile(renamed.name,renamed.bytes).breedName,'Midnight Dapple');
  assert.equal(readBreedModule(renamed.bytes).sections.length,readBreedModule(template).sections.length+1);
  assert.deepEqual(tables(renamed.bytes).rows.get('move'),tables(final.bytes).rows.get('move'));
  const restore={target,templates:()=>[{id:templateId,name}],template:()=>template};
  assert.deepEqual((await appearanceDraft(restore,renamed.name,renamed.bytes)).bytes,renamed.bytes);
  assert.equal(readBreedModule(final.bytes).sections.length,readBreedModule(template).sections.length+1);
  assert.equal(tables(final.bytes).rows.get('move').length,after.rows.get('move').length+6);
  const reopened=await appearanceDraft(restore,final.name,final.bytes);
  const stale=final.bytes.slice();
  const old=readBreedModule(template).resources.find(row=>row.type==='LNZ'&&row.name===resource);
  stale[old.offset]^=1;
  await assert.rejects(appearanceDraft(restore,final.name,stale),/Only supported/);
  assert.deepEqual(reopened.bytes,final.bytes);
  assert.deepEqual(after.branches,before.branches);
  assert.equal(after.rows.get('move').at(-1),'2 3 0 0 2');
  assert.equal(after.rows.get('project ball').at(-1),'0 1 91');
  assert.equal(after.rows.get('paint ballz').at(-1),appearance.paint[0].ball+' 20 1 0 0 85 -1 0 -1 -1 -1 1');
  if(kind==='cat'){
   assert.equal(output.textureDrafts.NEWFUR,'fur');
   staged.set('reopened',reopened);
   const linked=await call('edit_asset',{kind,assetId:'reopened',textures:[{resource,row:textureCount,textureId:'fur',mode:0}]});
   assert.equal(staged.get(linked.assetId).textureDrafts.NEWFUR,'fur');
   assert.deepEqual(staged.get(linked.assetId).bytes,reopened.bytes);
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
 const workspace=createWorkspace({templates,change(){},trial:{async stop(){}}}),original=visitor(),before=original.slice();
 const call=async(tool,args)=>JSON.parse((await workspace.invoke(tool,args)).content[0].text);
 let {assetId}=workspace.importPet(readLocalSavedPet(original).name+'.pet',original);
 for(const [index,[name,slot,from]] of garments.entries()){
  const templateId=ids[index];
  const created=from===undefined?null:await call('edit_asset',{
   kind:'clothes',templateId,colors:[{from,to:85}]
  });
  const expectedFile=created?created.name:name+'.clo';
  const selection=created?{clothesId:created.assetId}:{templateId};
  const options=await call('pet_outfit',{assetId,...selection});
  assert.equal(options.file,expectedFile);
  assert.ok(options.slots.includes(slot),name);
  const dressed=await call('pet_dress',{assetId,...selection,slot});
  assert.equal(dressed.worn.length,index+1);
  assert.equal(dressed.worn.find(row=>row.slot===slot).file,expectedFile);
  assetId=dressed.assetId;
 }
 const pet=workspace.get(assetId),support=workspace.supportFor(pet);
 const trial=await trialConfiguration(pet,null,templates,support);
 assert.deepEqual(trial.assetTrial.files.map(file=>[file.folder,file.name]),[
  ['clothes','Black Sweater Custom.clo'],
  ['clothes','Mohawk Custom.clo']
 ]);
 // Custom standalone garments cannot export to Petz 4, while stock Glasses and Blue Socks can.
 assert.throws(()=>savedPetForPetz4(pet.bytes),/Black Sweater Custom, Mohawk Custom/);
 workspace.setTarget('petz4');
 await assert.rejects(call('validate_asset',{assetId}),/dressed|Petz 4/);
 await assert.rejects(workspace.exportBundle(assetId),/dressed|Petz 4/);
 await assert.rejects(workspace.exportFile(assetId),/dressed|Petz 4/);
 assert.equal((await call('request_install',{assetId})).target,'reframed');
 workspace.setTarget('petz5');
 assert.equal((await call('validate_asset',{assetId})).dependencies.length,2);
 workspace.setTarget('reframed');
 for(const [,slot] of garments.slice(0,2)){
  ({assetId}=await call('pet_dress',{assetId,slot,remove:true}));
 }
 assert.deepEqual(savedPetForPetz4(workspace.get(assetId).bytes).ignored,[]);
 for(const [,slot] of garments.slice(2)){
  ({assetId}=await call('pet_dress',{assetId,slot,remove:true}));
 }
 assert.deepEqual((await call('pet_outfit',{assetId})).worn,[]);
 assert.deepEqual(workspace.supportFor(workspace.get(assetId)),[]);
 assert.deepEqual(workspace.get(assetId).bytes,before);
 assert.deepEqual(original,before);
});

test('large and mixed truecolor toy sprites preview directly and keep the original opacity encoding', {
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const kind='toy',name='Unicorn.toy',templateId='Toyz/'+name;
 const [box,original]=gameFiles('Resource/Toyz/Enchanted Box.toy','Resource/'+templateId);
 assert.ok(box.length>4*1024*1024);
 const large=renderAsset({kind,name:'Enchanted Box.toy',bytes:box},{});
 assert.deepEqual([large.source,large.width,large.height],['sprite',167,181]);
 const preview=renderAsset({kind,name,bytes:original},{});
 assert.deepEqual([preview.source,preview.width,preview.height],['sprite',107,82]);
 assert.deepEqual([...preview.rgba.slice(0,4)],[148,123,59,85]);
 let draft;
 const {call}=createAssetTools({
  templates:()=>[{id:templateId,name}],template:()=>original,palette:()=>new Uint8Array(1024),
  stage:asset=>{draft=asset;return {assetId:'draft-1'};}
 });
 const selection={resource:'CHEW_U1',sequence:'unicornDropBanim',frame:0};
 const input=await call('inspect_toy_sprites',{templateId,...selection});
 assert.equal(input.encoding,2);
 const pixels=Buffer.from(input.pixels,'base64');
 assert.deepEqual([...pixels.subarray(0,4)],[168,140,66,255]);
 pixels.set([12,34,56]);
 const {x,y,width,height}=input;
 await call('edit_toy_sprites',{templateId,frames:[{...selection,x,y,width,height,pixels:pixels.toString('base64')}]});
 const edited=renderAsset(draft,selection);
 assert.deepEqual([...edited.rgba.slice(0,4)],[12,34,56,255]);
 assert.deepEqual(renderAsset(draft,{}).rgba,preview.rgba);
});

test('clothes sprite edits keep the wearable definition and all other module data intact',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 const examples=[
  ['Clothes/Black Sweater.clo','CLOT_SWEATERBLACK','GrabbedA'],
  ['Clothes/Mohawk.clo','CLOT_HATMOHAWK_AWAY','AwayA']
 ];
 const files=gameFiles(...examples.map(([id])=>'Resource/'+id));
 const palette=new Uint8Array(1024);
 for(const [i,[templateId,resource,sequence]] of examples.entries()){
  const kind='clothes',frame=0,original=files[i],before=original.slice();
  let draft;
  const {call}=createAssetTools({
   templates:()=>[{id:templateId,name:templateId.slice(8)}],template:async()=>original,palette:async()=>palette,
   stage:asset=>{draft=asset;return {assetId:'draft-1'};},get:()=>draft
  });
  const list=await call('inspect_toy_sprites',{kind,templateId});
  assert.ok(list.resources.some(row=>row.resource===resource));
  const input=await call('inspect_toy_sprites',{kind,templateId,resource,sequence,frame});
  assert.equal(input.format,'indexAlpha');
  const data=Buffer.from(input.pixels,'base64'),first=data.findIndex((value,j)=>j%2===1&&value===255);
  assert.ok(first>0);
  data[first-1]=data[first-1]===35?36:35;
  palette.set([42,21,7,0],4*data[first-1]);
  const edit={resource,sequence,frame,x:input.x+1,y:input.y,width:input.width,height:input.height,pixels:data.toString('base64')};
  const {assetId}=await call('edit_toy_sprites',{kind,templateId,frames:[edit]});
  const result=await call('inspect_toy_sprites',{kind,assetId,resource,sequence,frame});
  assert.equal(result.pixels,edit.pixels);
  assert.equal(result.x,edit.x);
  const {rgba}=renderAsset(draft,{palette,resource,sequence,frame}),at=2*(first-1);
  assert.deepEqual([...rgba.slice(at,at+4)],[7,21,42,255]);
  const changes=changedResources(draft,original);
  assert.deepEqual(changes.map(row=>[row.type,row.name]),[['SPR',resource]]);
  const itemInfo=inspectItemFile(draft.name,draft.bytes,true);
  assert.equal(itemInfo.templateId,templateId);
  assert.equal(itemInfo.replaces,null);
  const row=readBreedModule(draft.bytes).resources.find(r=>r.type==='SPR'&&r.name===resource);
  assert.deepEqual(draft.bytes.subarray(row.offset,row.offset+row.size),changes[0].bytes);
  assert.deepEqual(original,before);
  await assert.rejects(call('edit_toy_sprites',{kind:'cat',templateId,frames:[edit]}),/toy or clothes/);
  await assert.rejects(call('edit_toy_sprites',{kind,assetId,frames:[{...edit,x:1025}]}));
 }
});

test('filmstrip seed packets create standalone custom toys with preserved child strips',{
 skip:!gameFilesAvailable&&'Requires converted Petz assets and PETZ_TEST_PYTHON.'
},async()=>{
 await loadLocalBreedTools();
 const templateId='Toyz/Sunflower Seeds.toy',name='Sunflower Seeds.toy';
 const [original]=gameFiles('Resource/'+templateId);
 const drafts=new Map();
 const templates={templates:()=>[{id:templateId,name}],template:()=>original};
 const {call}=createAssetTools({
  ...templates,palette:()=>new Uint8Array(1024),
  get:id=>drafts.get(id),
  stage:asset=>{const assetId='draft-'+(drafts.size+1);drafts.set(assetId,asset);return {assetId};}
 });
 const strips=await call('inspect_filmstrip',{templateId});
 const resource=strips.resources[0].resource;
 const frames=(await call('inspect_filmstrip',{templateId,resource})).frames;
 const frame=frames.find(row=>row.width&&row.height).frame;
 const art=await call('inspect_filmstrip',{templateId,resource,frame});
 const color=[...Buffer.from(art.pixels,'base64')].find(c=>c!==253);
 const edited=await call('edit_filmstrip',{templateId,resource,frame,itemName:'Golden Sunflowers',itemId:4888,
  colors:[{from:color,to:color===85?15:85}]});
 assert.equal(edited.name,'Golden Sunflowers.toy');
 assert.equal(edited.itemId,4888);
 const draft=drafts.get(edited.assetId);
 const info=inspectItemFile(draft.name,draft.bytes,true);
 assert.equal(info.templateId,templateId);
 assert.equal(info.replaces,null);
 assert.equal(info.id,4888);
 assert.equal(checkLocalFile('toyz',draft.name,draft.bytes).info.id,4888);
 const reopened=await appearanceDraft({...templates,target:'reframed'},draft.name,draft.bytes);
 assert.equal(reopened.name,draft.name);
 assert.equal(reopened.templateId,templateId);
});
