import {createNativeActorStorage,nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
// The five mini-game result pairs (PetzInfo +5bc44, 40 bytes: wins and games played of the obstacle course,
// Mr Bonez, Mr Knight, Prairie Dog and Scarab Crunch) each test pet starts with, and room pets for the
// mini-game fixtures, by the test pet's role (tests/petz/test-pets.js). No saved pet file is read: three pets have
// never played, and the second female cat (a Calico) starts with earlier results, so that credit is also checked on
// counts that are not zero.
export const MINI_GAME_RESULTS={obstacle:0x5bc44,bonez:0x5bc4c,knight:0x5bc54,prairie:0x5bc5c,scarab:0x5bc64};
const STARTING_RESULTS={maleCat:[0,0,0,0,0,0,0,0,0,0],femaleCat:[0,0,0,0,0,0,0,0,0,0],maleDog:[0,0,0,0,0,0,0,0,0,0],secondFemaleCat:[0,3,9,12,19,35,0,4,21,21]};
export function fixturePetMiniGameResults(role){if(!STARTING_RESULTS[role])throw Error(role+' has no starting results');return new Uint8Array(Int32Array.from(STARTING_RESULTS[role]).buffer);}
// An admitted pet record like the fixtures' own: PetzInfo with the saved results, a rectangle
// (centre +34), a ledge (+367c) and an action (+4b30). setResults gives an existing pet a test pet's starting results.
export function setResults(heap,info,role){heap.bytes(info,0x5bc44,40).set(fixturePetMiniGameResults(role));}
export function addRoomPet(f,role,[x,y]=[160,700]){const heap=f.heap,world=f.world,pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);setResults(heap,info,role);
 nativeActorRecordViews(heap,pet).pointers.add(0x367c);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field367c:null,field4b30:0});placePet(pet,x,y);return{pet,info,role};}
export const placePet=(pet,x,y)=>Object.assign(pet.execution,{field140:x-30,field144:y-30,field148:x+30,field14c:y+30});
export const freeRoomPet=(f,p)=>{f.world.freeNativePetConstruction(p.info);f.world.freeNativePetConstruction(p.pet);};
// The Area's pets for the scene query (66a820 +110/+114): the listed pets, in order.
export function setRoom(f,pets){if(f.roomRows)f.world.freeNativePetConstruction(f.roomRows);const rows=f.world.allocateNativePetConstruction(Math.max(1,pets.length)*4);pets.forEach((p,i)=>f.heap.writePointer(rows,i*4,p));f.roomRows=rows;f.world.global66a820={field110:rows,field114:pets.length};}
export function restoreRoom(f,single){if(f.roomRows)f.world.freeNativePetConstruction(f.roomRows);f.roomRows=null;f.world.global66a820={field110:single,field114:1};}
export function results(heap,info){const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return Object.fromEntries(Object.entries(MINI_GAME_RESULTS).map(([k,o])=>[k,[d.getInt32(o,true),d.getInt32(o+4,true)]]));}
