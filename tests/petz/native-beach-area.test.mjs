import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeBeachConstruction,nativeBeachTables,NATIVE_BEACH_MODULE_SHA256,isNativeBeachAreaTable}from'../../web/petz/native-beach-construction.js';
import {createNativeBeachInitialization,NATIVE_BEACH_REGIONS}from'../../web/petz/native-beach-initialization.js';
import {createNativeBeachLifecycle}from'../../web/petz/native-beach-lifecycle.js';
import {nativeBeachPropTables}from'../../web/petz/native-beach-props.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeModuleReleasingReferenceTable}from'../../web/petz/native-reference-link.js';
// Beach.env Area_Beach: constructor 10002660, GetSprite 100037c0, SetAdjRegion 10002ba0,
// RealGoToArea 10002cd0, RunUpdate 10002810, RealFillOnce 10002d60.
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
const draws=list=>{const q=[...list];return()=>{if(!q.length)throw Error('unexpected rand');return q.shift()*4;};};
function fixture(random=()=>0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:random,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeBeachInitializationStackBytes:bytes,getNativeBeachLifecycleStackBytes:bytes,getNativeBeachPropsStackBytes:bytes},module={container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),module)};}
test('Beach constructs the DownloadArea with its tables, day/night, its toy link and one gull draw',()=>{
 for(const [n,on] of[[24,1],[25,0]]){const f=fixture(draws([n])),area=f.construct(),t=nativeBeachTables(f.module);
  assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldca8.field0,t.head);
  assert.equal(area.flagc7c,on);assert.equal(area.flag694,1);assert.equal(area.flag6a9,1);assert.equal(area.flag9bc,0);assert.equal(area.flag9bd,1);
  for(const k of['fieldc80','fieldc84','fieldc8c','fieldc90'])assert.equal(area[k],0,k);for(const k of['fieldc9c','fieldca0','fieldca4'])assert.equal(area[k],null,k);
  const link=area.fieldc6c;assert.equal(link.field0,t.toyLink);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(t.toyLink));assert.ok(isNativeModuleReleasingReferenceTable(t.waveLink));
  assert.ok(isNativeBeachAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'beach');}
});
test('Beach module identity, its overrides and its three prop classes',()=>{
 assert.throws(()=>nativeBeachTables({container:'Area/Beach.env',sha256:'0'}),/verified/);
 const f=fixture(),t=nativeBeachTables(f.module);
 for(const s of[0x8,0x1c,0x78,0x8c,0x90,0xcc,0xf0,0xf4])assert.ok(nativeSceneAreaOverrides(t.root,s),s.toString(16));
 for(const s of[0x0,0x30,0x7c,0x138])assert.ok(!nativeSceneAreaOverrides(t.root,s),s.toString(16));
 nativeBeachPropTables(f.module);
 for(const [kind,row] of[['bhcloud','cloud'],['bhplane','plane'],['bhwave','wave']]){assert.equal(nativeKitchenPropKind(t[row]),kind);assert.equal(nativeKitchenPropHostKind(t[row+'Host']),kind);}
 assert.ok(isNativeKitchenFilmTable(t.film));
});
test('GetSprite selector 0 is the Area; 1..4 the secondary XDownload; SetAdjRegion appends five regions',()=>{
 const f=fixture(),t=nativeBeachTables(f.module),api=createNativeBeachInitialization(f.world);
 const library={};for(const sel of[1,2,3,4]){const x=api.getSprite(f.module,{field308:sel},library);assert.equal(x.field0,t.secondary);assert.equal(x.field4,library);}
 assert.equal(api.getSprite(f.module,{field308:5},null),null);
 assert.deepEqual(NATIVE_BEACH_REGIONS.map(r=>r[0]),[0,0xd0,0x138,0x16c,0x1a0]);
 assert.deepEqual(NATIVE_BEACH_REGIONS[2][1],[0,35,1024,41]);
});
test('RealGoToArea schedules the wave, the cloud direction and both timers before Area::RealGoToArea',()=>{
 const f=fixture(draws([0])),area=f.construct();f.world.nextRandom=draws([7,3,150,500]);f.world.getShlGlobals=()=>({field368:1000});
 const life=createNativeBeachLifecycle(f.world);
 // Area::RealGoToArea 4aefd0 (the Family Room lifecycle's entry) needs the full world and stops here.
 assert.throws(()=>life.goTo(area));
 assert.equal(area.fieldc84,1000+20*(5+7));assert.equal(area.flagc88,1);assert.equal(area.fieldc8c,350);assert.equal(area.fieldc90,1100);
});
test('RunUpdate: a cloud starts when its timer runs out, the plane behind its 25% draw, and the twentieth-tick sounds',()=>{
 const f=fixture(draws([0])),area=f.construct(),calls=[];
 f.world.invokeNativeBeachPropVirtual=(a,t,slot,...args)=>{calls.push([a,slot,...args]);};
 const cloud0={execution:{}},cloud1={execution:{}},plane={execution:{}},wave={execution:{}};area.fieldc94=cloud0;area.fieldc98=cloud1;area.fieldc9c=plane;area.fieldca0=wave;
 f.world.getShlGlobals=()=>({field368:21});
 area.fieldc8c=0;area.fieldc90=0;area.flagc88=1;area.flagc7c=0;
 // cloud timer 200+10, cloud index 1, plane timer 1980+5, 25% (24), fast (60: slow? <50 false), rightward (10 < 50).
 f.world.nextRandom=draws([10,1,5,24,60,10,0,0]);
 const life=createNativeBeachLifecycle(f.world);
 // The slow plane's sound 0x105 then needs the sound service, which this fixture lacks.
 assert.throws(()=>life.ambience(area));
 assert.equal(area.fieldc8c,210);assert.equal(area.fieldc90,1985);
 assert.deepEqual(calls.slice(0,2).map(c=>[c[0],c[1],...c.slice(2)]),[[cloud1,0x2dc,1],[plane,0x2dc,0,1]]);
});
