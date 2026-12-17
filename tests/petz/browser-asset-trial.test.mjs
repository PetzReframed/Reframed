import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserAssetTrial,prepareTrialPlaypen} from '../../web/petz/browser-asset-trial.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from '../../web/petz/native-alpo-construction.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {createNativePlaypenArea} from '../../web/petz/native-playpen-area.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {visitor} from './rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';

function fixture(){
 const bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 const configuration={desktopBuild:true,desktopAssetEditor:true,assetTrial:{pet:{name,bytes}}};
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell=heap.registerStaticStorage(new Uint8Array(0x500)),pixels=heap.registerStaticStorage(new Uint8Array(4));
 heap.bytes(shell,0x3f1,1)[0]=1;
 shell.field370=77;
 shell.field4fc=3;
 const manager={field4:{fieldc:null},field14:{fieldc:null}};
 const world={...heap.hostServices,global66a810:manager,get global66a820(){return manager.field4.fieldc;},
  global668e30:{field4:{field14:1,field18:1,field1c:4,field94:pixels}},
  getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),
  assignWorldSceneReference(ref,area){ref.fieldc=area;},initializeNativeSurfacePlatform43d970(){},
  getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getReservedAlpoInitializationIds:()=>({entries:[],count:0}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],
  getPettingScene:()=>null,readNativeHostOption(){},writeNativeHostOption:assert.fail};
 const area=createNativePlaypenArea(world).construct(world.allocateNativePetConstruction(0xaf4));
 area.flag8=1;area.field10c=3;
 manager.field4.fieldc=area;manager.field14.fieldc=area;
 const cursor=world.global66a338=createNativePetUtilitySprites(null,world).construct(world.allocateNativePetConstruction(0x3c6c),1);
 createNativeSceneMembership(world).add(area,cursor,-1);
 const events=[],trialOverrides=new Map();
 const context={world,heap,manager,trialOverrides,cancelInput(){assert.notEqual(world.global66a820,area);},
  canStart:()=>true,snapshot:()=>({state:'initialized',phase:2,tick:2,stack:{frames:0}}),
  stage:{openTrial(){
   assert.notEqual(world.global66a820,area);
   assert.equal(world.global66a820.field0,NATIVE_PLAYPEN_AREA_TABLES.root);
   assert.equal(cursor.execution.field3b64,world.global66a820);
   events.push('resize');
   return ()=>events.push('restore');
  }},atRest:operation=>operation(),
  mount:async()=>{events.push('mounted');return ()=>{events.push('unmounted');};},
  openPet:async()=>{throw Error('Draft load failed');}};
 return {configuration,context,shell,events,area};
}

test('the trial refuses invalid toys and unavailable games before changing the room',async()=>{
 const {context,configuration,events}=fixture();
 const trial=createBrowserAssetTrial(context);
 for(const toy of ['../Toyz/Tennis Ball.toy','Petz 5 Rez.dll','Toyz/Hermit Crab.toy']){
  configuration.assetTrial.toy=toy;
  await assert.rejects(trial.run(configuration),/supported starter toy/);
 }
 delete configuration.assetTrial.toy;
 context.canStart=()=>false;
 await assert.rejects(createBrowserAssetTrial(context).run(configuration),/running room/);
 assert.deepEqual(events,[]);
 assert.equal(trial.active,false);
});

test('a failed draft restores the running Playpen, UI and temporary resources',async()=>{
 const {context,configuration,shell,events,area}=fixture();
 const {heap,trialOverrides}=context;
 configuration.assetOverrides=new Map([['Toyz/Tennis Ball.toy',[]]]);
 const trial=createBrowserAssetTrial(context);
 await assert.rejects(trial.run(configuration),/Draft load failed/);
 await trial.stop();
 assert.deepEqual(events,['resize','mounted','restore','unmounted']);
 assert.equal(context.world.global66a820,area);
 assert.equal(context.manager.field14.fieldc,area);
 assert.equal(context.world.global66a338.execution.field3b64,area);
 assert.equal(trialOverrides.size,0);
 assert.equal(trial.active,false);
 assert.equal(shell.field370,77);
 assert.equal(heap.bytes(shell,0x3f1,1)[0],1);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('ending a pending trial waits for rollback and cannot publish a frame',async()=>{
 const {context,configuration,events}=fixture();
 const mounted=Promise.withResolvers(),resume=Promise.withResolvers();
 context.mount=async()=>{mounted.resolve();await resume.promise;return ()=>events.push('unmounted');};
 const trial=createBrowserAssetTrial(context);
 const running=trial.run(configuration);
 await mounted.promise;
 const first=trial.stop(),second=trial.stop();
 assert.equal(first,second);
 assert.equal(trial.ready,false);
 await assert.rejects(trial.run(configuration),/already running/);
 resume.resolve();
 await assert.rejects(running,/interrupted/);
 await first;
 assert.equal(trial.active,false);
 assert.deepEqual(events,['resize','restore','unmounted']);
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
