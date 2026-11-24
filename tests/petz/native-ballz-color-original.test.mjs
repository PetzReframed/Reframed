import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {runSavedDogWorldOriginal} from './native-saved-dog-world-original-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeBallzColor} from '../../web/petz/native-ballz-color.js';
import {createNativeBallzAppearance} from '../../web/petz/native-ballz-appearance.js';
import {createNativeCartesianPoseCache,createNativeCartesianPoseState} from '../../web/petz/native-cartesian-pose-cache.js';
import {createNativeHeapFrameGeometry} from '../../web/petz/native-heap-frame-geometry.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetPicture} from '../../web/petz/native-pet-picture.js';
import {createNativePetColorRestore} from '../../web/petz/native-pet-color-restore.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';

// Real original resources, live Cartesian picking, texture ownership, portrait,
// and framed PET readback. Direct helper calls do not establish Brush gameplay.
// Each world's pet is the test pet of that role (the runner's and the dog world's own), whose name the painted copy's file takes.
for(const [label,{name},run]of [['male cat',BUILT_PETS.maleCat,runSavedPetWorldOriginal],['male dog',BUILT_PETS.maleDog,runSavedDogWorldOriginal]]){
 test(`original ${label} paint color hit, portrait, PET readback and restoration`,context=>run(true,context,{tickCount:55,afterLiveTicks:async({world,heap,actor,info,petRegistry,area,descriptor,filesystem})=>{
  world.getNativeRuntimeMemory=()=>heap;
  for(const key of ['PetColorRestore','PetPicture','SurfaceDibExport'])world['getNative'+key+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
  for(const key of ['BallzColor','BallzBitmap'])world['getNative'+key+'StackBytes']=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  assert.equal(actor.execution.field3b64,area);
  const node=actor.execution.field3080,lnz=node.field184,root=node.fieldc.field184,count=root.field8+root.fieldc;
  const stateBytes=heap.bytes(actor,0x31b8,0x134),state=createNativeCartesianPoseState(new Uint32Array(stateBytes.buffer,stateBytes.byteOffset,77));
  const geometry=createNativeHeapFrameGeometry(world).hostServices,scoped=new Proxy(world,{get(o,k){const v=o[k]??geometry[k];return typeof v==='function'?v.bind(world):v;}});
  const frame=createNativeCartesianPoseCache(actor,scoped).get(node,state),rect=createNativeHeapRecordViews(heap,actor).record(0x140,16),api=createNativeBallzColor(actor,world),stack=heap.stackDiagnostics();
  let selected=-1;
  const eligible=i=>root.field74[i]!==19&&root.field74[i]!==20&&(!root.field3218||!root.field3218.field18[i]);
  for(let i=0;i<count;i++){
   if(lnz.field35cc[i]||frame.field144[i]<=0)continue;
   const point={field0:frame.field544.points[i][0]+rect.field0-frame.field0,field4:frame.field544.points[i][1]+rect.field4-frame.field2};
   const group=api.hitColorGroup(node,rect,state,point);
   if(group>=0&&Array.from({length:count},(_,j)=>j).some(j=>eligible(j)&&lnz.fieldf7d4[j]===group)){selected=group;break;}
  }
  assert.ok(selected>=0,'actual original Cartesian pose has a paintable color group');
  assert.equal(api.hitColorGroup(node,rect,state,{field0:rect.field0-1000,field4:rect.field4-1000}),-1);
  assert.deepEqual(heap.stackDiagnostics(),stack);
  const oldColors=[...lnz.fieldd7d4],color=6;
  api.setGroupColor(node,selected,color);
  const changed=[];
  for(let i=0;i<count;i++)if(lnz.fieldf7d4[i]===selected&&eligible(i)){
   const original=lnz.fielddfd4[i],shade=original>=10&&original<150?(original-10)%10:2;
   assert.equal(lnz.fieldd7d4[i],color*10+10+shade);assert.equal(node.field78e9[i],1);
   if(lnz.fieldd7d4[i]!==oldColors[i])changed.push(i);
  }
  assert.ok(changed.length>0);assert.equal(node.field7aec[selected],72);
  const colors=[...lnz.fieldd7d4],flags=[...node.field78e9],groups=[...node.field7aec],eye=lnz.field35c0;
  createNativePetPicture(world).capture(actor);
  const portrait=heap.readPointer(info,0x1404),dib=heap.readPointer(portrait,4),pixels=world.globalLock(dib).slice();world.globalUnlock(dib);
  assert.ok(new Set(pixels.subarray(40)).size>16);
  createNativePetSaveSynchronization(world).synchronize(actor,1);
  const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
  const path=`C:\\Petz5\\Adopted Petz\\Painted${name}.pet`,now=world.nextUnixTime();filesystem.mountFile({path,bytes:framed.bytes,stat:{mtime:now,ctime:now}});
  const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(path,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
  const savedAppearance=heap.bytes(fresh,0x9c0,0xa44).slice();assert.deepEqual(savedAppearance,heap.bytes(info,0x9c0,0xa44));
  const savedDib=heap.readPointer(heap.readPointer(fresh,0x1404),4);assert.deepEqual(world.globalLock(savedDib),pixels);world.globalUnlock(savedDib);
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);
  const index=petRegistry.descriptorRows().findIndex(row=>(row.field0&65535)===(actor.execution.field3694&65535));assert.ok(index>=0);
  createNativePetColorRestore(world).restore(index);assert.ok(node.field78e9.every(x=>x===0));assert.ok(node.field7aec.every(x=>x===-1));assert.deepEqual([...lnz.fieldd7d4],[...lnz.fielddfd4]);
  createNativeBallzAppearance(actor,world).adjust(node,savedAppearance);
  assert.deepEqual([...lnz.fieldd7d4],colors);assert.deepEqual([...node.field78e9],flags);assert.deepEqual([...node.field7aec],groups);assert.equal(lnz.field35c0,eye);
  createNativePetPicture(world).capture(actor);const restoredDib=heap.readPointer(heap.readPointer(info,0x1404),4),redrawn=world.globalLock(restoredDib);
  // Saved portrait bytes above must be exact. Separate renders differ even
  // before save/restore; this check covers a usable portrait after reapplying
  // the exact saved colors, flags and groups, not render determinism.
  assert.deepEqual(redrawn.subarray(0,40),pixels.subarray(0,40));assert.ok(new Set(redrawn.subarray(40)).size>16);world.globalUnlock(restoredDib);
  assert.deepEqual(heap.stackDiagnostics(),stack);
  context.diagnostic(`${label}: original group ${selected}, ${changed.length} changed balls; actual hit/portrait/PET readback/appearance reload pass`);
 }}));
}
