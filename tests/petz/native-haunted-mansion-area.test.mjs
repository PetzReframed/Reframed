import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeHauntedMansionConstruction,nativeHauntedMansionTables,NATIVE_HAUNTED_MANSION_MODULE_SHA256,isNativeHauntedMansionAreaTable}from'../../web/petz/native-haunted-mansion-construction.js';
import {createNativeHauntedMansionInitialization,NATIVE_HAUNTED_MANSION_REGIONS}from'../../web/petz/native-haunted-mansion-initialization.js';
import {createNativeHauntedMansionLifecycle,NATIVE_HAUNTED_MANSION_HOURLY_TOYS,NATIVE_HAUNTED_MANSION_MINI_GAME_RECT}from'../../web/petz/native-haunted-mansion-lifecycle.js';
import {nativeHauntedMansionPropTables,createNativeHauntedMansionProps}from'../../web/petz/native-haunted-mansion-props.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
// Haunted Mansion.env Area_HauntedMansion: constructor 10003210, GetSprite 10003e70, SetAdjRegion
// 10003520, RealFillOnce 100039c0, RunUpdate 10003be0; the eight AlpoSprite classes.
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
const draws=list=>{const q=[...list];return()=>{if(!q.length)throw Error('unexpected rand');return q.shift()*4;};};
const clock=(hour,minute)=>b=>{const d=new DataView(b.buffer,b.byteOffset,16);d.setUint16(8,hour,true);d.setUint16(10,minute,true);};
function fixture(random=()=>0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:random,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeHauntedMansionInitializationStackBytes:bytes,getNativeHauntedMansionLifecycleStackBytes:bytes,getNativeHauntedMansionPropsStackBytes:bytes},module={container:'Area/Haunted Mansion.env',sha256:NATIVE_HAUNTED_MANSION_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeHauntedMansionConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),module)};}
test('Haunted Mansion constructs the DownloadArea with its tables, flags and empty sprite slots',()=>{
 const f=fixture(),area=f.construct(),t=nativeHauntedMansionTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldc80.field0,t.head);
 for(const k of['fieldc6c','fieldc70','fieldc74','fieldc78','field21c'])assert.equal(area[k],null,k);
 assert.equal(area.flagc7c,1);assert.equal(area.flagc7d,1);assert.equal(area.flagc7e,1);assert.equal(area.flag9d8,1);assert.equal(area.fieldae0,3);assert.equal(area.flag694,0);
 assert.ok(isNativeHauntedMansionAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&!nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'hauntedMansion');
});
test('Haunted Mansion module identity, its overrides and its eight prop classes',()=>{
 assert.throws(()=>nativeHauntedMansionTables({container:'Area/Haunted Mansion.env',sha256:'0'}),/verified/);
 const f=fixture(),t=nativeHauntedMansionTables(f.module);
 for(const s of[0x0,0x8,0x1c,0x78,0x7c,0x8c,0x90,0xcc,0xf4])assert.ok(nativeSceneAreaOverrides(t.root,s),s.toString(16));
 for(const s of[0x30,0xf0,0xf8,0x138])assert.ok(!nativeSceneAreaOverrides(t.root,s),s.toString(16));
 nativeHauntedMansionPropTables(f.module);
 for(const row of['clock','minute','hour','pendulum','drawer','eyes','bat','bonez']){assert.equal(nativeKitchenPropKind(t[row]),'hm'+row);assert.equal(nativeKitchenPropHostKind(t[row+'Host']),'hm'+row);}
 assert.ok(isNativeKitchenFilmTable(t.film));
});
test('GetSprite selector 0 is the Area; 1..4 the secondary XDownload; five regions into +d0; the MrBonez rectangle',()=>{
 const f=fixture(),t=nativeHauntedMansionTables(f.module),api=createNativeHauntedMansionInitialization(f.world);
 const library={};for(const sel of[1,2,3,4]){const x=api.getSprite(f.module,{field308:sel},library);assert.equal(x.field0,t.secondary);assert.equal(x.field4,library);}
 assert.equal(api.getSprite(f.module,{field308:5},null),null);
 assert.deepEqual(NATIVE_HAUNTED_MANSION_REGIONS,[[0,420,1024,768],[590,380,1024,420],[0,340,440,420],[590,340,775,380],[940,340,1024,380]]);
 assert.deepEqual([...NATIVE_HAUNTED_MANSION_MINI_GAME_RECT],[454,90,565,172]);
 assert.deepEqual(NATIVE_HAUNTED_MANSION_HOURLY_TOYS.map(l=>l.length),[54,53,57]);
});
test('RealFillOnce places the Haunted Box unless explicit, then the mode toys, x drawn first',()=>{
 const f=fixture(),area=f.construct(),placed=[];
 f.world.getShlGlobals=()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:768}});
 f.world.initializeNativeHostToy=(a,name,sel,p)=>{placed.push([String.fromCharCode(...name.subarray(0,name.indexOf(0))),p.field0,p.field4]);return null;};
 // GetHorizonAt (+bc) answers 300, so the box is [50, 568, 974, 718] (top max(768-250, 300) + 50).
 f.world.invokeNativeHauntedMansionLifecycleVirtual=(a,t,slot)=>{assert.equal(slot,0xbc);return 300;};
 const life=createNativeHauntedMansionLifecycle(f.world);
 f.world.nextRandom=draws([10,20,30,40,50,60,70,80]);life.fillOnce(area,2,0);
 assert.deepEqual(placed,[['Haunted Box',60,588],['Scarecrow Ragdoll',80,608],['Spider Snacks Box',100,628],['Paw Night Light',120,648]]);
 placed.length=0;f.world.nextRandom=draws([1,2]);life.fillOnce(area,1,1);assert.deepEqual(placed,[['Paw Night Light',51,570]]);
 placed.length=0;f.world.nextRandom=draws([1,2,3,4]);life.fillOnce(area,0,1);assert.deepEqual(placed.map(p=>p[0]),['Scarecrow Ragdoll','Spider Snacks Box']);
});
test('RunUpdate: the hourly toy at minute 0 by Shell +278, then the bat behind two 10% draws',()=>{
 const f=fixture(),area=f.construct(),filled=[];area.field9d4=null;
 f.world.getShlGlobals=()=>({field278:1});
 f.world.initializeNativeHostToy=(a,name,sel,p)=>{filled.push([String.fromCharCode(...name.subarray(0,name.indexOf(0))),p.field0,p.field4]);return {execution:{}};};
 f.world.getLocalTime=clock(10,0);
 const props=createNativeHauntedMansionProps(f.world);area.fieldc70=props.make(f.module,'hmbat');
 // Dogz list index 31 is the Red Boomerang; the bat's two draws fail (50, 50); no sound while +9d4 is null (two draws).
 f.world.nextRandom=draws([31,50,50,5,5]);
 const life=createNativeHauntedMansionLifecycle(f.world);life.ambience(area);
 assert.deepEqual(filled,[['Red Boomerang',140,550]]);assert.equal(area.flagc7c,0);assert.ok(area.fieldc78);
 // Minute 0 again: the toy is kept and no name is drawn.
 f.world.nextRandom=draws([50,50,50,50]);life.ambience(area);assert.equal(filled.length,1);
 // An unknown Shell mode draws no name; a missing toy (null) leaves +c78 empty for the next tick.
 area.fieldc78=null;f.world.getShlGlobals=()=>({field278:3});f.world.nextRandom=draws([50,50,50,50]);life.ambience(area);assert.equal(area.fieldc78,null);assert.equal(filled.length,1);
});
test('the hourly Yellow Flying Disc entry loads the existing Disk without another random draw',()=>{
 for(const mode of[1,2]){
  const f=fixture(),area=f.construct(),filled=[],list=NATIVE_HAUNTED_MANSION_HOURLY_TOYS[mode],index=list.indexOf('Yellow Flying Disc');let draws=0;
  assert.ok(index>=0);f.world.getShlGlobals=()=>({field278:mode});f.world.getLocalTime=clock(10,0);
  f.world.nextRandom=()=>{assert.equal(++draws,1);return index*4;};
  const toy={execution:{}};f.world.initializeNativeHostToy=(a,name,selector,p)=>{filled.push([a,String.fromCharCode(...name.subarray(0,name.indexOf(0))),selector,p.field0,p.field4]);return toy;};
  const baseline=f.heap.stackDiagnostics();const life=createNativeHauntedMansionLifecycle(f.world);life.hourly(area);
  assert.deepEqual(filled,[[area,'Yellow Flying Disk',0,140,550]]);assert.equal(area.fieldc78,toy);assert.equal(draws,1);assert.deepEqual(f.heap.stackDiagnostics(),baseline);
  life.hourly(area);assert.equal(filled.length,1);assert.equal(draws,1,'an existing hourly toy is retained without a replacement draw');
 }
});

test('Bat Start picks a direction and height and MrBonez SetVisible writes +3c68',()=>{
 const f=fixture(),t=nativeHauntedMansionTables(f.module),props=createNativeHauntedMansionProps(f.world);
 const bonez=props.make(f.module,'hmbonez');assert.equal(bonez.execution.field0,t.bonez);assert.equal(bonez.execution.flag3c68,1);
 props.invoke(bonez,bonez.execution.field0,0x2d8,0);assert.equal(bonez.execution.flag3c68,0);
 const bat=props.make(f.module,'hmbat');assert.equal(bat.execution.flag3c6c,0);assert.equal(bat.execution.field3c68,0);
 const clk=props.make(f.module,'hmclock');for(const k of['field3c60','field3c64','field3c68','field3c6c'])assert.equal(clk.execution[k],null);
 assert.equal(props.invoke(clk,clk.execution.field0,0x188),0xd1);
});
test('Every mansion prop answers +34 with XSprite::GetDrawPoint (48d490): the draw rectangle centre',()=>{
 // AlpoSprite physics (RecoverOffscreen) asks +34 of a hand that lies off a small screen.
 const f=fixture(),props=createNativeHauntedMansionProps(f.world);
 for(const kind of['hmclock','hmminute','hmhour','hmpendulum','hmdrawer','hmeyes','hmbat','hmbonez']){
  const prop=props.make(f.module,kind),s=prop.execution;[s.field140,s.field144,s.field148,s.field14c]=[830,105,841,-144];
  const out={field0:0,field4:0};assert.equal(props.invoke(prop,s.field0,0x34,out),out,kind);assert.deepEqual([out.field0,out.field4],[835,-19],kind);
 }
});
