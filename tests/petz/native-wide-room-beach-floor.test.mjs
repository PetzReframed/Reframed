import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBeachConstruction,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeBeachInitialization} from '../../web/petz/native-beach-initialization.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeAreaSurfaceMap} from '../../web/petz/native-area-surface-map.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeWideRoomRegions} from '../../web/petz/native-wide-room-regions.js';
import {wideRoomSurfaceHorizonSegments} from '../../web/petz/native-wide-room-surface-map.js';

// The heights the wings depend on: the 28 columns under the umbrella start at the pole's foot,
// the dune behind the open sand is higher, and the last columns give the right edge its height.
const columnHeight=column=>column<28?264:column<119?152:208;
const sand=11,sky=14;
// Outwards from the old left edge: nine 8-pixel steps up from the umbrella's floor, the dune
// crest, then the lower crest at the picture's edge.
const leftWing=[[-448,-360,192],[-360,-72,184],[-72,-64,192],[-64,-56,200],[-56,-48,208],
 [-48,-40,216],[-40,-32,224],[-32,-24,232],[-24,-16,240],[-16,-8,248],[-8,0,256]];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field4fc:3,field2ac:{left:-448,top:0,right:1472,bottom:1080}};
 const world={...heap.hostServices,restoredRoomSet:{Beach:{}},getScriptCallbackGlobals:()=>shell,getShell:()=>shell,getShlGlobals:()=>shell,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeBeachInitializationStackBytes:(_area,n)=>new Uint8Array(n),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),
  getNativeAlpoPhysicsAreaStackBytes:(_area,n)=>new Uint8Array(n),nextRandom:()=>0};
 const area=createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256});
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4),cells=world.allocateNativePetConstruction(96*128);
 data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);data(map).setInt32(0xc,96,true);
 heap.writePointer(map,8,cells);heap.writePointer(map,0x18,columns);
 for(let column=0;column<128;column++){
  data(columns).setInt32(column*4,columnHeight(column),true);
  for(let row=0;row<96;row++)heap.bytes(cells)[row*128+column]=row*8>=columnHeight(column)?sand:sky;
 }
 area.fieldc28=map;createNativeBeachInitialization(world).configureRegions(area);
 const floor=createNativePetRestoredAdmission(world),surface=createNativeAreaSurfaceMap(world),sound=createNativeAlpoEventSound(world);
 return {heap,area,map,columns,api:createNativeWideRoomRegions(world),
  floorAt:x=>floor.floor(area,area.field0,{field0:x,field4:600}),
  lowest:(left,right)=>surface.lowestHorizon(map,left,right),
  material:(x,y)=>sound.areaVirtual(area,area.field0,0xb4,{field0:x,field4:y})};
}

test('the restored Beach floor reaches the dune crest in the left wing and keeps every authored column',()=>{
 const f=fixture(),authored=Uint8Array.from(f.heap.bytes(f.columns));
 for(const x of[-448,-200,-1])assert.equal(f.floorAt(x),264,'without its own floor line a wing copies the umbrella column');
 assert.equal(f.api.apply(f.area,'p4-beach'),true);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),leftWing);
 for(const [left,right,height]of leftWing)for(const x of[left,Math.floor((left+right)/2),right-1]){
  assert.equal(f.floorAt(x),height,`floor at ${x}`);
 }
 for(let x=0;x<1024;x+=8)assert.equal(f.floorAt(x),columnHeight(x/8),'authored columns keep their floor');
 for(const x of[1024,1200,1471])assert.equal(f.floorAt(x),208,'the right wing copies the last authored column');
 assert.deepEqual(Uint8Array.from(f.heap.bytes(f.columns)),authored,'the native map is not rewritten');
 // A toy rests on the lowest floor line under its whole width.
 assert.equal(f.lowest(-120,-90),184);assert.equal(f.lowest(-70,-50),208);assert.equal(f.lowest(-20,20),264);
 assert.equal(f.lowest(-448,-361),192);assert.equal(f.lowest(1100,1200),208);
 // Night and overcast pictures show the same sand.
 for(const key of['p4-beachn','p4-beachr']){
  assert.equal(f.api.apply(f.area,key),true);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),leftWing);
 }
 f.api.restore();assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
 for(const x of[-448,-200,-1])assert.equal(f.floorAt(x),264,'Classic restores the copied column');
 assert.equal(f.lowest(-120,-90),264);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('added Beach sand above the umbrella column floor is sand for footsteps and footprints',()=>{
 const f=fixture();
 assert.equal(f.material(-200,200),sky,'the copied column is sky above the pole foot');
 assert.equal(f.material(-200,264),sand);
 f.api.apply(f.area,'p4-beach');
 for(const [x,y,expected]of[[-200,183,sky],[-200,184,sand],[-200,263,sand],[-200,264,sand],[-200,600,sand],
  [-4,255,sky],[-4,256,sand],[-400,191,sky],[-400,192,sand]]){
  assert.equal(f.material(x,y),expected,`material at ${x},${y}`);
 }
 // The original room and the right wing keep the authored materials.
 for(const [x,y,expected]of[[100,200,sky],[100,263,sky],[100,264,sand],[500,151,sky],[500,152,sand],[1200,207,sky],[1200,208,sand]]){
  assert.equal(f.material(x,y),expected,`material at ${x},${y}`);
 }
 f.api.restore();
 assert.equal(f.material(-200,200),sky);assert.equal(f.material(-200,264),sand);
});

test('the stock Beach keeps the copied edge floor in both wings',()=>{
 const f=fixture();
 assert.equal(f.api.apply(f.area,'beach'),false);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
 assert.equal(f.floorAt(-200),264);assert.equal(f.floorAt(1200),208);
});
