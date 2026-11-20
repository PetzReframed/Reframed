import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeHauntedMansionLifecycle,NATIVE_HAUNTED_MANSION_HOURLY_TOYS} from '../../web/petz/native-haunted-mansion-lifecycle.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';

// Controlled native lifecycle: select one original caseable hourly gift, return
// it through real Case Host +14 and let ordinary updates retire it. Advancing
// only the local minute must not make the mansion read a destroyed gift.
for(const queued of[false,true])test(`Haunted hourly gift returned to the Case is safe at minute one ${queued?'while deletion is queued':'after retirement'}`,context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step}=owners;
 world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;
 const options=createNativeApplicationScalarOptions(world);
 world.readNativeHostOption??=(_a,key,cell,size,type,readOnly)=>{assert.equal(size,4);assert.equal(type,3);cell.field0=options.read(world.global6658d0,key,cell.field0,readOnly);};
 world.writeNativeHostOption??=(_a,key,cell,size,type)=>{assert.equal(size,4);assert.equal(type,3);options.write(world.global6658d0,key,cell.field0);};
 world.postMessageA??=()=>1;
 const missing=[];world.reportNativeDownloadNotFound=(_address,path)=>missing.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));
 const scene=await installOriginalScene(owners,'hauntedMansion',{toys:['Red Boomerang','Scarecrow Ragdoll','Spider Snacks Box','Paw Night Light']});
 let minute=30;const clock=world.getLocalTime;
 world.getLocalTime=function(bytes,...rest){const result=clock.call(this,bytes,...rest);new DataView(bytes.buffer,bytes.byteOffset,16).setUint16(10,minute,true);return result;};
 const shell=world.getShlGlobals(),oldMode=shell.field278;
 try{
  scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`enter${n}`,{x:900,y:100},false);
  assert.ok(world.global66a810.field4.fieldc===scene.room,'entered the real Haunted Mansion');
  const manager=world.global66a810,actors=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
  const caseActor=actors().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root);assert.ok(caseActor,'live Case');
  const life=createNativeHauntedMansionLifecycle(world),index=NATIVE_HAUNTED_MANSION_HOURLY_TOYS[1].indexOf('Red Boomerang');
  shell.field278=1;minute=0;const random=world.nextRandom;let draws=0;
  world.nextRandom=function(){world.nextRandom=random;draws++;return index*4;};
  try{life.hourly(scene.room);}finally{world.nextRandom=random;}
  assert.equal(draws,1,'only the hourly selection is supplied; toy property draws use native RNG');
  const gift=scene.room.fieldc78;assert.ok(gift);assert.equal(gift.execution.field0.module.container,'Toyz/Red Boomerang.toy');
  const id=gift.execution.field3694&65535;
  const noReplacement=()=>{minute=0;const next=world.nextRandom;world.nextRandom=()=>assert.fail('Case return must not permit an extra minute-zero gift draw');try{life.hourly(scene.room);}finally{world.nextRandom=next;}minute=30;};
  minute=30;assert.equal(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,gift,0),1,'Case accepts the hourly toy');
  if(queued){noReplacement();minute=1;life.hourly(scene.room);assert.equal(scene.room.fieldc78,null,'queued deletion is not repeated by minute-one cleanup');minute=30;}
  for(let n=0;n<10&&actors().includes(gift);n++)step(`retire${n}`,{x:900,y:100},false);
  assert.ok(!actors().includes(gift),'normal queued retirement destroyed the gift actor');
  if(!queued)noReplacement();
  minute=1;life.hourly(scene.room);
  assert.equal(scene.room.fieldc78,null,'minute one has no live hourly gift to inspect');
  context.diagnostic(JSON.stringify({gift:'Red Boomerang',id,queued,retired:true,minuteOneSafe:true,missingFirstFill:missing}));
 }finally{shell.field278=oldMode;world.getLocalTime=clock;}
}));
