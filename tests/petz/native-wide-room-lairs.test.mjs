import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
import {createNativeLairPhases} from '../../web/petz/native-lair-phases.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeMouseTarget} from '../../web/petz/native-mouse-target.js';
import {createNativeWideRoomLairs} from '../../web/petz/native-wide-room-lairs.js';
import {NATIVE_BACK_YARD_LAIRS} from '../../web/petz/native-back-yard-initialization.js';
import {NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {NATIVE_SNOW_SCENE_LAIRS} from '../../web/petz/native-snow-scene-initialization.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';

const rect=actor=>{const s=actor.execution;return[s.field140,s.field144,s.field148,s.field14c];};
const center=actor=>{const r=rect(actor);return[Math.trunc((r[0]+r[2])/2),Math.trunc((r[1]+r[3])/2)];};
const setRect=(actor,[left,top,right,bottom])=>Object.assign(actor.execution,{field140:left,field144:top,field148:right,field14c:bottom});
const flags=actor=>[actor.execution.flag136,actor.execution.flag3b78,...[0x3665,0x3666,0x3667,0x3668,0x3669,0x366a].map(offset=>actor.execution[`flag${offset.toString(16)}`])];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field4fc:3,flag2d:1,flag2b:0,flag3ef:0,field288:0,field28c:0,field290:1920,field294:1080,
  field2ac:{left:-448,top:0,right:1472,bottom:1080}};
 const world={...heap.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  nextRandom:()=>assert.fail('a retained home index must not draw a new random entrance')};
 const lairs=createNativeFamilyRoomLair(world),api=createNativeWideRoomLairs(world);
 function lair(bounds,module=null){const actor=lairs.construct(world.allocateNativePetConstruction(0x3c6c),module);setRect(actor,bounds);return actor;}
 function list(owner,offset,actors){
  const previous=owner[`field${offset.toString(16)}`],storage=world.allocateNativePetConstruction(actors.length*4);
  actors.forEach((actor,index)=>heap.writePointer(storage,index*4,actor));
  owner[`field${offset.toString(16)}`]=storage;owner[`field${(offset+4).toString(16)}`]=actors.length;owner[`field${(offset+8).toString(16)}`]=actors.length;
  if(previous)world.freeNativePetConstruction(previous);
 }
 function area(actors=[]){const area=createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4),1);list(area,0x680,actors);return area;}
 function mouse(bounds=[0,0,20,30]){const actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4));setRect(actor,bounds);return actor;}
 function children(lair,actors){const host=lair.execution.field3430;list(host,0x110,actors);for(const actor of actors)actor.execution.field3b64=host;}
 return{heap,world,shell,api,lair,area,mouse,children,setLairs:(area,actors)=>list(area,0x680,actors)};
}

test('Back Yard and Snow native entrances keep their offscreen margins in the enlarged room',()=>{
 for(const [container,sha256,source]of[
  ['Area/Back Yard.env',NATIVE_BACK_YARD_MODULE_SHA256,NATIVE_BACK_YARD_LAIRS],
  ['Area/Snow Scene.env',NATIVE_SNOW_SCENE_MODULE_SHA256,NATIVE_SNOW_SCENE_LAIRS],
 ]){
  const f=fixture(),module={container,sha256},actors=source.map(bounds=>f.lair(bounds,module)),area=f.area(actors),before=actors.map(flags),baseline=f.heap.diagnostics();
  assert.equal(f.api.apply(area),true);
  assert.deepEqual(actors.map(rect),[[-498,700,-497,701],[1548,275,1549,276]]);
  assert.deepEqual(actors.map(flags),before);
  for(let i=0;i<3;i++){assert.equal(f.api.apply(area),true);assert.deepEqual(actors.map(rect),[[-498,700,-497,701],[1548,275,1549,276]]);}
  assert.deepEqual(f.heap.diagnostics(),baseline);
  f.api.restore();assert.deepEqual(actors.map(rect),source);assert.deepEqual(actors.map(flags),before);
  assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('Kitchen preserves visible holes and moves only its authored offscreen right entrance',()=>{
 const f=fixture(),module={container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256};
 const source=[[237,352,238,353],[1007,352,1008,353],[1100,450,1101,451]],actors=source.map(bounds=>f.lair(bounds,module)),area=f.area(actors);
 const visible=actors.slice(0,2).map(actor=>Uint8Array.from(f.heap.bytes(actor))),before=actors.map(flags);
 f.api.apply(area);assert.deepEqual(actors.map(rect),[source[0],source[1],[1548,450,1549,451]]);
 for(let index=0;index<2;index++)assert.deepEqual(Uint8Array.from(f.heap.bytes(actors[index])),visible[index],'visible holes receive no geometry or flag writes');
 assert.deepEqual(actors.map(flags),before);f.api.restore();assert.deepEqual(actors.map(rect),source);
});

test('fully offscreen edges and corners move while partially visible entrances and top entrances stay exact',()=>{
 const f=fixture(),cases=[
  [[-1,20,0,21],[-449,20,-448,21]],
  [[1024,20,1025,21],[1472,20,1473,21]],
  [[20,768,21,769],[20,1080,21,1081]],
  [[-1,768,0,769],[-449,1080,-448,1081]],
  [[1024,768,1025,769],[1472,1080,1473,1081]],
  [[-1,20,1,21],[-1,20,1,21]],
  [[1023,20,1025,21],[1023,20,1025,21]],
  [[20,767,21,769],[20,767,21,769]],
  [[20,-2,21,0],[20,-2,21,0]],
  [[0,0,1024,768],[0,0,1024,768]],
 ];
 const actors=cases.map(([source])=>f.lair(source)),area=f.area(actors),before=actors.map(flags),baseline=f.heap.diagnostics();
 for(let repeat=0;repeat<4;repeat++){
  f.api.apply(area);assert.deepEqual(actors.map(rect),cases.map(([,expected])=>expected));assert.deepEqual(actors.map(flags),before);
  f.api.restore();f.api.restore();assert.deepEqual(actors.map(rect),cases.map(([source])=>source));assert.deepEqual(f.heap.diagnostics(),baseline);
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('same-area rescans include new entrances and an area switch restores the previous room',()=>{
 const f=fixture(),first=f.lair([-50,700,-49,701]),late=f.lair([1100,275,1101,276]),second=f.lair([100,800,101,801]);
 const area=f.area([first]),other=f.area([second]);
 f.api.apply(area);assert.deepEqual(rect(first),[-498,700,-497,701]);
 f.setLairs(area,[first,late]);const baseline=f.heap.diagnostics();
 f.api.apply(area);assert.deepEqual(rect(first),[-498,700,-497,701]);assert.deepEqual(rect(late),[1548,275,1549,276]);
 f.api.apply(other);assert.deepEqual(rect(first),[-50,700,-49,701]);assert.deepEqual(rect(late),[1100,275,1101,276]);assert.deepEqual(rect(second),[100,1112,101,1113]);
 assert.equal(f.api.apply(null),false);assert.deepEqual(rect(second),[100,800,101,801]);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('restoration ignores retired entrance storage after it leaves the native list',()=>{
 const f=fixture(),retired=f.lair([-50,700,-49,701]),kept=f.lair([1100,275,1101,276]),area=f.area([retired,kept]);
 f.api.apply(area);f.setLairs(area,[kept]);f.world.freeNativePetConstruction(f.heap.owner(retired));const baseline=f.heap.diagnostics();
 assert.doesNotThrow(()=>f.api.restore());assert.deepEqual(rect(kept),[1100,275,1101,276]);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native lair geometry immediately moves a contained MouseSprite and admission uses the relocated center',()=>{
 const f=fixture(),lair=f.lair([1100,450,1101,451]),inside=f.mouse(),arriving=f.mouse([30,40,50,70]),area=f.area([lair]);
 f.children(lair,[inside]);const originalFlags=flags(lair),phases=createNativeLairPhases(f.world);
 f.api.apply(area);assert.deepEqual(center(inside),[1548,450]);assert.deepEqual(rect(inside),[1538,435,1558,465]);
 assert.deepEqual(flags(lair),originalFlags);assert.equal(lair.execution.flag3bcc,0,'forced native geometry consumes the dirty geometry flag');
 f.world.moveNativeLairChildInside=(owner,actor,flag)=>{
  assert.ok(owner===lair);assert.ok(actor===arriving);assert.equal(flag,7);assert.deepEqual(center(actor),[1548,450]);f.children(lair,[inside,arriving]);
 };
 assert.equal(phases.admit(lair,arriving,7),1);assert.deepEqual(center(arriving),[1548,450]);
 f.api.restore();assert.deepEqual(center(inside),[1100,450]);assert.deepEqual(center(arriving),[1100,450]);
 assert.deepEqual(rect(lair),[1100,450,1101,451]);assert.deepEqual(flags(lair),originalFlags);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a roaming mouse keeps its home index and actual utility target while the entrance moves and restores',()=>{
 const f=fixture(),lair=f.lair([1100,275,1101,276]),actor=f.mouse(),area=f.area([lair]);f.world.global66a820=area;
 const utility=createNativePetUtilitySprites(actor,f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),1),target=createNativeMouseTarget(f.world);
 actor.execution.field3dc4=utility;actor.execution.field3d60=0;
 assert.ok(target.target(actor)===utility);assert.deepEqual(center(utility),[1100,275]);
 f.api.apply(area);assert.ok(target.target(actor)===utility);assert.deepEqual(center(utility),[1548,275]);assert.equal(actor.execution.field3d60,0);
 f.api.restore();assert.ok(target.target(actor)===utility);assert.deepEqual(center(utility),[1100,275]);assert.equal(actor.execution.field3d60,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
