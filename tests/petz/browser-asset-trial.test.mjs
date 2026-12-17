import assert from 'node:assert/strict';
import test from 'node:test';
import {admitTrialPet,prepareTrialPlaypen,setupAssetTrial} from '../../web/petz/browser-asset-trial.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from '../../web/petz/native-alpo-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_PLAYPEN_AREA_TABLES,NATIVE_PLAYPEN_COMMAND} from '../../web/petz/native-playpen-area-tables.js';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import {TEST_PETS} from './test-pets.js';

function fixture(){
 const pet=TEST_PETS.femaleCat,bytes=authoredCurrentSave(pet);
 const configuration={desktopBuild:true,desktopAssetEditor:true,assetTrial:{pet:{name:pet.name+'.pet',bytes}}};
 const playpen={field0:NATIVE_PLAYPEN_AREA_TABLES.root},shell={field540:{}};
 const row={field0:3051,field320:bytes.slice(0x320,0x330)};
 const door={execution:{field3c60:1}};
 const box={field0:NATIVE_CASE_TABLES.root,field3dc4:door,field3d98:{fieldc:null},field3da8:{fieldc:null}};
 const world={global66a820:{},global66aa04:1,global66ab54:{execution:box},
  getShlGlobals:()=>shell,getNativePetRegistry:()=>({descriptorRows:()=>[row]})};
 const commands=[];
 const messages={hostServices:{postMessageA(hwnd,message,id,param){
  assert.equal(hwnd,shell.field540);
  assert.equal(message,0x111);
  assert.equal(param,0);
  commands.push(id);
  if(id===NATIVE_PLAYPEN_COMMAND)world.global66a820=playpen;
  else{
   assert.equal(world.global66a820,playpen);
   assert.equal(box.field3dc0,0);
   assert.equal(id,row.field0);
   box.field3d98.fieldc={execution:{field3694:id,field3b58:{fieldc:playpen},field3d04:13}};
  }
  return true;
 }}};
 let tick=0;
 const application={owners:{world,manager:{field14:{get fieldc(){return world.global66a820;}}},messages},snapshot(){
  const pet=box.field3d98.fieldc?.execution;
  if(pet&&tick>=3){
   pet.field3d04=0;
   pet.flag32a0=tick<4;
   if(tick>=5)door.execution.field3c60=0;
  }
  return {state:'initialized',phase:2,tick:++tick,stack:{frames:0}};
 }};
 return {application,configuration,world,commands,row,box};
}

test('the Playpen setup is inert outside an isolated desktop asset trial',async()=>{
 for(const configuration of [{desktopBuild:true,desktopAssetEditor:true},
  {desktopBuild:false,desktopAssetEditor:true,assetTrial:{}},{desktopBuild:true,assetTrial:{}}]){
  await setupAssetTrial(null,configuration);
 }
});

test('the trial centers its pet and keeps later steps and toy moves inside the visible client',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field2ac:{left:0,top:0,right:640,bottom:400}};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,global66ab54:null};
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');
 area.field0=NATIVE_PLAYPEN_AREA_TABLES.root;
 world.global66a820=area;
 const sprite=(table,width,height)=>({execution:{field0:table,field3b64:area,flag3665:1,
  field140:0,field144:0,field148:width,field14c:height}});
 const actor=sprite(NATIVE_PET_CONSTRUCTION_VTABLES.root,128,144);
 const toy=sprite(NATIVE_ALPO_CONSTRUCTION_VTABLES.root,32,32);
 const bounds=({execution:s})=>[s.field140,s.field144,s.field148,s.field14c];
 const data=world.allocateNativePetConstruction(8);
 world.global668e30={field4:{field94:data,field14:1,field18:2,field1c:4}};
 prepareTrialPlaypen({world,heap},{actor,toy},[12,34,56]);
 assert.deepEqual([...heap.bytes(data)],[56,34,12,0,56,34,12,0]);
 assert.equal(world.global668e30.flag10,1);
 assert.deepEqual(bounds(actor),[256,128,384,272]);
 assert.deepEqual(bounds(toy),[412,251,444,283]);
 const petMove=createNativeAlpoDrawPoint(actor,world);
 petMove.setDrawPoint({},-50,-50);
 assert.deepEqual(bounds(actor),[0,0,128,144]);
 petMove.setDrawRect({field0:645,field4:430,field8:773,fieldc:574});
 assert.deepEqual(bounds(actor),[512,256,640,400]);
 createNativeAlpoDrawPoint(toy,world).setDrawPoint({},750,-30);
 assert.deepEqual(bounds(toy),[608,0,640,32]);
});

test('trial travels, admits the staged pet by its current Case command and waits for the door',async()=>{
 const {application,configuration,commands,row,box}=fixture();
 const {actor}=await admitTrialPet(application,configuration);
 assert.equal(actor,box.field3d98.fieldc);
 assert.equal(actor.execution.flag32a0,false);
 assert.equal(box.field3dc4.execution.field3c60,0);
 assert.deepEqual(commands,[NATIVE_PLAYPEN_COMMAND,row.field0]);
 assert.equal(box.field3d98.fieldc.execution.field3d04,0);
});

test('trial refuses a different registered pet even if it is the only row',async()=>{
 const {application,configuration,commands,row}=fixture();
 row.field320[0]^=1;
 await assert.rejects(setupAssetTrial(application,configuration),/not registered/);
 assert.deepEqual(commands,[NATIVE_PLAYPEN_COMMAND]);
});

test('trial rejects arbitrary paths and toys that cannot return to the Case before travelling',async()=>{
 const {application,configuration,commands}=fixture();
 for(const toy of ['../Toyz/Tennis Ball.toy','Petz 5 Rez.dll','Toyz/Hermit Crab.toy']){
  configuration.assetTrial.toy=toy;
  await assert.rejects(setupAssetTrial(application,configuration),/supported starter toy/);
 }
 assert.deepEqual(commands,[]);
});

test('trial loads the starter toy after admission and reports a missing module',async()=>{
 const {application,configuration,world,commands,row,box}=fixture();
 configuration.assetTrial.toy='Toyz/Tennis Ball.toy';
 const loads=[];
 world.loadNativeHostToyDownload=(...args)=>{
  assert.equal(box.field3d98.fieldc.execution.field3d04,0);
  loads.push(args);
  return null;
 };
 await assert.rejects(setupAssetTrial(application,configuration),/Could not load the selected toy/);
 assert.deepEqual(commands,[NATIVE_PLAYPEN_COMMAND,row.field0]);
 assert.deepEqual(loads,[[2,'\\Resource\\Toyz\\Tennis Ball.toy',0]]);
});
