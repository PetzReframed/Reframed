import {fixturePetBytes} from './native-fixture-pets.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews} from '../web/native-actor-storage.js';
import {constructNativePetzInfo} from '../web/native-petz-info-construction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../web/native-pet-save-input.js';
import {createNativeLoadInfoReading} from '../web/native-load-info-reading.js';
import {createNativeLnzSaveStreamPlatform} from '../web/native-lnz-save-stream-platform.js';
import {createNativePetzInfoReading} from '../web/native-petz-info-reading.js';
// The five mini-game result pairs (PetzInfo +5bc44, 40 bytes) of a pinned saved test pet, read
// by the native PetzInfo reader from the whole save, and room pets for the mini-game fixtures.
export const MINI_GAME_RESULTS={obstacle:0x5bc44,bonez:0x5bc4c,knight:0x5bc54,prairie:0x5bc5c,scarab:0x5bc64};
const cache=new Map();
export function fixturePetMiniGameResults(name){
 if(cache.has(name))return cache.get(name).slice();
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveInputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66aa28:0xacb0003,global66a598:null,global66a59c:0,nextUnixTime:()=>Math.floor(Date.now()/1000),nextMilliseconds:()=>performance.now()>>>0};
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const stream=createNativePetSaveInput(fixturePetBytes(name)),header=world.allocateNativePetConstruction(0x430);createNativeLoadInfoReading(world).read(header,stream);
 const api=createNativePetzInfoReading(world);if(!api.readPrefix(info,stream))throw Error(name+' prefix');const unborn=api.readHistory(info,stream);api.readGenome(info,stream);
 if(!api.readAttitudes(info,stream,unborn))throw Error(name+' attitudes');api.readRelationships(info,stream);if(!api.readIdentity(info,stream))throw Error(name+' identity');api.readTail(info,stream);if(stream.failed)throw Error(name+' stream');
 const results=heap.bytes(info,0x5bc44,40).slice();cache.set(name,results);return results.slice();}
// An admitted pet record like the fixtures' own: PetzInfo with the saved results, a rectangle
// (centre +34), a ledge (+367c) and an action (+4b30). setResults gives an existing pet a saved pet's results.
export function setResults(heap,info,name){heap.bytes(info,0x5bc44,40).set(fixturePetMiniGameResults(name));}
export function addRoomPet(f,name,[x,y]=[160,700]){const heap=f.heap,world=f.world,pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);setResults(heap,info,name);
 nativeActorRecordViews(heap,pet).pointers.add(0x367c);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field367c:null,field4b30:0});placePet(pet,x,y);return{pet,info,name};}
export const placePet=(pet,x,y)=>Object.assign(pet.execution,{field140:x-30,field144:y-30,field148:x+30,field14c:y+30});
export const freeRoomPet=(f,p)=>{f.world.freeNativePetConstruction(p.info);f.world.freeNativePetConstruction(p.pet);};
// The Area's pets for the scene query (66a820 +110/+114): the listed pets, in order.
export function setRoom(f,pets){if(f.roomRows)f.world.freeNativePetConstruction(f.roomRows);const rows=f.world.allocateNativePetConstruction(Math.max(1,pets.length)*4);pets.forEach((p,i)=>f.heap.writePointer(rows,i*4,p));f.roomRows=rows;f.world.global66a820={field110:rows,field114:pets.length};}
export function restoreRoom(f,single){if(f.roomRows)f.world.freeNativePetConstruction(f.roomRows);f.roomRows=null;f.world.global66a820={field110:single,field114:1};}
export function results(heap,info){const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return Object.fromEntries(Object.entries(MINI_GAME_RESULTS).map(([k,o])=>[k,[d.getInt32(o,true),d.getInt32(o+4,true)]]));}
