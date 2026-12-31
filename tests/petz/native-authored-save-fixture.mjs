import assert from 'node:assert/strict';
import {TEST_PETS} from './test-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativePaletteGlobals} from '../../web/petz/native-palette-state.js';
import {createNativePetNewInfo} from '../../web/petz/native-pet-new-info.js';
import {createNativePetInteractionHistory} from '../../web/petz/native-pet-interaction-history.js';
import {createNativeGenomeStartup} from '../../web/petz/native-genome-startup.js';
import {createNativeAttitudeReading} from '../../web/petz/native-attitude-reading.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativePetSaveBitmap} from '../../web/petz/native-pet-save-bitmap.js';

export function setupNativeSave(bytes,constructInfo=true){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[];
 const world={
  ...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,
  getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a598:null,global66a59c:0,
  getShell(){calls.push('shell');return{field278:2};},
  nextUnixTime(){calls.push('time');return Math.floor(Date.now()/1000);},
  nextMilliseconds:()=>performance.now()>>>0,
 };
 const info=constructInfo?constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world):null;
 const header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(bytes);
 Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const mismatch=new Uint8Array([9]),missing=new Uint8Array([9]),api=createNativePetSaveDeserialization(world);
 return{heap,world,calls,info,header,input,mismatch,missing,api,read:only=>api.read(input,header,info,only,mismatch,missing)};
}

export function installBitmapPlatform(f){
 const surface=createBrowserSurfacePlatform(f.heap),window={},context={
  canvas:{width:160,height:160},
  createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){throw Error('save loading must not publish a frame');},
 };
 surface.bindWindow(window,context);
 surface.setDesktopWindow(window);
 Object.assign(f.world,surface.hostServices,createNativePaletteGlobals());
 const arrow={id:32512},wait={id:32514};
 let cursor=arrow;
 f.world.loadCursorA=(instance,id)=>{assert.equal(instance,null);assert.equal(id,32514);return wait;};
 f.world.setCursor=next=>{assert.ok(next===arrow||next===wait);const old=cursor;cursor=next;return old;};
 return{surface,arrow,cursor:()=>cursor};
}

export function installAuthoredBitmapPlatform(f){
 const platform=installBitmapPlatform(f);
 f.world.global662cd8.set([11,22,33],243*4);
 return platform;
}

export function authoredThumbnail(){
 const headerSize=40,paletteSize=256*4,stride=4;
 const bytes=new Uint8Array(4+headerSize+paletteSize+stride),header=new DataView(bytes.buffer,4);
 new DataView(bytes.buffer).setUint32(0,bytes.length-4,true);
 header.setUint32(0,headerSize,true);
 header.setInt32(4,3,true);
 header.setInt32(8,1,true);
 header.setUint16(12,1,true);
 header.setUint16(14,8,true);
 header.setUint32(20,stride,true);
 bytes.set([3,4,5,0],4+headerSize+1*4);
 bytes.set([51,61,71,0],4+headerSize+253*4);
 bytes.set([253,1,253,0],4+headerSize+paletteSize);
 return bytes;
}

export function retireSaveInfo(f,info,surface,expectedAllocations){
 const h=f.heap;
 createNativePetzInfoDestruction(f.world).invoke(info,info.field0,0,1);
 assert.equal(h.diagnostics().heapAllocations,expectedAllocations,'only caller header and persistent palette allocations remain');
 assert.equal(h.diagnostics().globalAllocations,0);
 assert.equal(surface.diagnostics().ownedBitmaps,0);
 assert.equal(h.stackDiagnostics().frames,0);
}

const authoredSaveTime=1700000000;
export function setupAuthoredSave(bytes){
 const f=setupNativeSave(bytes),{surface}=installAuthoredBitmapPlatform(f);
 f.world.nextUnixTime=()=>authoredSaveTime;
 f.world.nextMilliseconds=()=>0;
 return {...f,retire:()=>retireSaveInfo(f,f.info,surface,1)};
}

// A complete current-format save produced by the port's normal native writer.
export function authoredCurrentSave(pet=TEST_PETS.femaleCat,{breed='Fixture Shorthair',age,appearance,history=[],id=3000,flags=0,owner='',comment='',
 guid=Uint8Array.from({length:16},(_,i)=>i+1),thumbnail=authoredThumbnail(),definitionPath='\\Resource\\Catz\\'+breed+'.cat'}={}){
 const f=setupAuthoredSave(new Uint8Array()),{world,heap,info,header}=f;
 const allocate=world.allocateNativePetConstruction,sex=Number(pet.sex==='female');
 const identity=createNativePetIdentityInfo(world),newInfo=createNativePetNewInfo(null,world);
 info.field48=authoredSaveTime;
 if(appearance)Object.assign(info.field9c0,appearance);
 if(age!==undefined)nativePetzInfoTraits(info.field9b0.field0)[8].field4=age;
 info.flag5bbb0=sex;
 info.field5bb78=newInfo.constructHistory();
 if(history.length){
  const historyWriter=createNativePetInteractionHistory(world),clock=world.nextUnixTime;
  for(const {tag,time,value} of history){
   world.nextUnixTime=()=>time;
   historyWriter.record(info.field5bb78,tag,value,0);
  }
  world.nextUnixTime=clock;
 }
 info.field5bb7c=newInfo.constructRelationships();
 info.field5bb88=createNativeGenomeStartup(null,world).construct(allocate(24));
 const attitudes=createNativeAttitudeReading(world);
 info.field5bb80=attitudes.construct(allocate(16),'sprite');
 info.field5bb84=attitudes.construct(allocate(16),'behavior');
 info.field5bbb4=identity.constructAncestry(allocate(52),sex,1);
 identity.setAncestryName(info.field5bbb4,pet.name);
 identity.setAncestryBreed(info.field5bbb4,breed);
 info.field5bbb4.field1c.set(guid);
 info.field5bbb8=identity.constructText(allocate(12));
 info.field5bbbc=identity.constructComment(allocate(16));
 if(owner){identity.adoptText(info.field5bbb8,owner);identity.setAncestryAdopter(info.field5bbb4,owner);}
 if(comment)identity.adoptText(info.field5bbbc,comment);
 heap.bytes(info,0x5bc44,1)[0]=0x6a;

 const encoder=new TextEncoder(),lnz=createNativeLnzSaveReading(world);
 for(const [owner,text] of [
  [info.field1414.field1e274,'[Default Scales]\r\n101\r\n122\r\n\0'],
  [info.field1414.field3c4e8,'[Default Scales]\r\n61\r\n78\r\n\0'],
 ]){
  const stream=lnz.construct(owner),bytes=encoder.encode(text);
  world.writeNativeLnzOutputStream(stream,bytes,bytes.length);
 }

 const headerBytes=heap.bytes(header);
 const headerView=new DataView(headerBytes.buffer,headerBytes.byteOffset,headerBytes.byteLength);
 headerView.setInt16(0,id,true);
 headerView.setInt32(0x310,Number(pet.species==='dog'),true);
 headerView.setInt32(0x314,flags,true);
 headerBytes.set(encoder.encode(pet.name),2);
 headerBytes.set(encoder.encode(breed),0x102);
 headerBytes.set(encoder.encode(definitionPath),0x202);
 headerBytes.set(info.field5bbb4.field1c,0x320);
 const bitmap=createNativePetSaveBitmap(world),picture=bitmap.construct(allocate(8));
 assert.equal(bitmap.read(picture,createNativePetSaveInput(thumbnail)),true);
 heap.writePointer(info,0x1404,picture);
 const framed=createNativePetSaveFraming(world).frame(header,info);
 assert.equal(framed.success,true);
 f.retire();
 return framed.bytes;
}
