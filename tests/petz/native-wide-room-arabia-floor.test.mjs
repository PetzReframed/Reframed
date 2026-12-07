import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {createNativeArabiaInitialization} from '../../web/petz/native-arabia-initialization.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeAreaSurfaceMap} from '../../web/petz/native-area-surface-map.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeWideRoomRegions} from '../../web/petz/native-wide-room-regions.js';
import {wideRoomSurfaceHorizonSegments} from '../../web/petz/native-wide-room-surface-map.js';

// The heights the wings depend on: the floor starts at row 488 in the first columns, where the
// left wall ends, and at row 448 in the last columns, under the back wall.
const columnHeight=column=>column<3?488:column>123?448:416;
const stone=8,air=13;
// The wall foot of the widescreen picture, in native x. The left wall's foot leaves the old left
// edge at row 488 and drops one row every four columns, to row 600 at the picture's edge. The
// back wall's foot leaves the old right edge at row 447 and reaches row 470 at the picture's edge.
const leftFoot=x=>488-Math.floor((x+1)/4);
const rightFoot=x=>447+(x-1024)*23/447;
// Sixteen columns to a step of four rows on the left, eighty columns on the right.
const leftWing=Array.from({length:28},(_,step)=>[-448+step*16,-432+step*16,600-step*4]);
const rightWing=[[1024,1104,452],[1104,1184,456],[1184,1264,460],[1264,1344,464],[1344,1424,468],[1424,1472,472]];

function fixture(restored=true){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field4fc:3,field2ac:{left:-448,top:0,right:1472,bottom:1080}};
 const world={...heap.hostServices,restoredRoomSet:restored?{Arabia:{}}:{},getScriptCallbackGlobals:()=>shell,getShell:()=>shell,getShlGlobals:()=>shell,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeArabiaInitializationStackBytes:(_area,n)=>new Uint8Array(n)};
 const area=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4),cells=world.allocateNativePetConstruction(96*128);
 data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);data(map).setInt32(0xc,96,true);
 heap.writePointer(map,8,cells);heap.writePointer(map,0x18,columns);
 for(let column=0;column<128;column++){
  data(columns).setInt32(column*4,columnHeight(column),true);
  for(let row=0;row<96;row++)heap.bytes(cells)[row*128+column]=row*8>=columnHeight(column)?stone:air;
 }
 area.fieldc28=map;createNativeArabiaInitialization(world).configureRegions(area);
 const floor=createNativePetRestoredAdmission(world),surface=createNativeAreaSurfaceMap(world),sound=createNativeAlpoEventSound(world);
 return {heap,area,map,columns,api:createNativeWideRoomRegions(world),
  floorAt:x=>floor.floor(area,area.field0,{field0:x,field4:600}),
  lowest:(left,right)=>surface.lowestHorizon(map,left,right),
  material:(x,y)=>sound.areaVirtual(area,area.field0,0xb4,{field0:x,field4:y})};
}

test('the restored Arabia floor ends at the wall foot in both wings and keeps every authored column',()=>{
 const f=fixture(),authored=Uint8Array.from(f.heap.bytes(f.columns));
 for(const x of[-448,-200,-1])assert.equal(f.floorAt(x),488,'without its own floor line the left wing copies the first column');
 for(const x of[1024,1200,1471])assert.equal(f.floorAt(x),448,'without its own floor line the right wing copies the last column');
 assert.equal(f.api.apply(f.area,'p4-arabia'),true);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[...leftWing,...rightWing]);
 for(const [left,right,height]of[...leftWing,...rightWing])for(const x of[left,Math.floor((left+right)/2),right-1]){
  assert.equal(f.floorAt(x),height,`floor at ${x}`);
 }
 // No row of either wall is floor, and the floor starts within a few rows of the wall foot.
 for(let x=-448;x<0;x++){
  const below=f.floorAt(x)-leftFoot(x);
  assert.ok(below>=0&&below<=4,`the floor at ${x} starts ${below} rows below the left wall foot`);
 }
 for(let x=1024;x<1472;x++){
  const below=f.floorAt(x)-rightFoot(x);
  assert.ok(below>=0&&below<=5,`the floor at ${x} starts ${below} rows below the back wall foot`);
 }
 for(let x=0;x<1024;x+=8)assert.equal(f.floorAt(x),columnHeight(x/8),'authored columns keep their floor');
 assert.deepEqual(Uint8Array.from(f.heap.bytes(f.columns)),authored,'the native map is not rewritten');
 // A toy rests on the lowest floor line under its whole width.
 assert.equal(f.lowest(-448,-440),600);assert.equal(f.lowest(-20,20),496);assert.equal(f.lowest(1100,1110),456);
 // The night picture shows the same walls.
 assert.equal(f.api.apply(f.area,'p4-arabian'),true);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[...leftWing,...rightWing]);
 f.api.restore();assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
 for(const x of[-448,-200,-1])assert.equal(f.floorAt(x),488,'Classic restores the copied column');
 assert.equal(f.floorAt(1200),448);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('added Arabia wall between the copied column floor and the wing floor is not stone',()=>{
 const f=fixture();
 assert.equal(f.material(-448,550),stone,'the copied first column is floor from row 488 down');
 f.api.apply(f.area,'p4-arabia');
 for(const [x,y,expected]of[[-448,487,air],[-448,488,air],[-448,550,air],[-448,599,air],[-448,600,stone],[-448,900,stone],
  [-200,537,air],[-200,540,stone],[-1,491,air],[-1,492,stone],
  [1024,447,air],[1024,448,air],[1024,451,air],[1024,452,stone],[1471,471,air],[1471,472,stone]]){
  assert.equal(f.material(x,y),expected,`material at ${x},${y}`);
 }
 // The original room keeps the authored materials.
 for(const [x,y,expected]of[[0,487,air],[0,488,stone],[500,415,air],[500,416,stone],[1023,447,air],[1023,448,stone]]){
  assert.equal(f.material(x,y),expected,`material at ${x},${y}`);
 }
 f.api.restore();
 assert.equal(f.material(-448,550),stone);assert.equal(f.material(1471,460),stone);
});

test('the stock Arabia room keeps the copied edge floor in both wings',()=>{
 const f=fixture(false);
 assert.equal(f.api.apply(f.area,'arabia'),false);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
 assert.equal(f.floorAt(-200),488);assert.equal(f.floorAt(1200),448);
});
