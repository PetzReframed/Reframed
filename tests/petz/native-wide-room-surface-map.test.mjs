import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSurfaceMapAllocation} from '../../web/petz/native-surface-map-allocation.js';
import {createNativeAreaSurfaceMap,surfaceMapHorizonAt} from '../../web/petz/native-area-surface-map.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {setWideRoomSurfaceHorizons,clearWideRoomSurfaceHorizons,wideRoomSurfaceHorizonSegments,wideRoomSurfaceHorizonAt} from '../../web/petz/native-wide-room-surface-map.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field2ac:{left:-448,top:0,right:1472,bottom:1080},field2bc:448,field2c0:0};
 const world={...heap.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,nextUnixTime:()=>0,nextRandom:()=>assert.fail('floor queries must not consume RNG')};
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 const heights=Array.from({length:128},(_,i)=>i===0?400:i===127?360:300),input=world.allocateNativePetConstruction(512);
 heights.forEach((height,i)=>data(input).setInt32(i*4,height,true));
 const raw=world.allocateNativePetConstruction(32),map=createNativeSurfaceMapAllocation(world).construct(raw,96,128,8,null,input,null);
 world.freeNativePetConstruction(input);
 const area={field0:NATIVE_DOWNLOAD_AREA_TABLES.root,fieldc28:map,field114:0},api=createNativeAreaSurfaceMap(world),admission=createNativePetRestoredAdmission(world);
 const floor=x=>admission.floor(area,area.field0,{field0:x,field4:600});
 const snapshot=()=>[raw,map.field8,map.field18,map.field1c].map(block=>Uint8Array.from(heap.bytes(block)));
 return{heap,shell,world,data,heights,raw,map,area,api,floor,snapshot};
}

const kitchen=[[-448,-176,280],[-176,0,400],[1024,1184,360],[1184,1472,274]];

test('wide floor profiles share native map aliases and preserve every original column and material byte',()=>{
 const f=fixture(),before=f.snapshot(),baseline=f.heap.diagnostics();
 const pixels=f.heap.bytes(f.map.field8);pixels[0]=1;pixels[127]=3;pixels[95*128]=5;pixels[96*128-1]=8;
 const points=[[-200,0],[1200,0],[-200,1000],[1200,1000]],bounce=()=>points.map(([x,y])=>f.api.bounceAt(f.map,{field0:x,field4:y},200));
 const originalBounce=bounce(),native=f.snapshot();
 setWideRoomSurfaceHorizons(f.raw,kitchen);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),kitchen);
 for(const [x,expected]of[[-900,280],[-448,280],[-177,280],[-176,400],[-1,400],[0,400],[7,400],[8,300],[1015,300],[1016,360],[1023,360],[1024,360],[1183,360],[1184,274],[1471,274],[1900,274]])assert.equal(f.floor(x),expected,`floor at ${x}`);
 for(let x=0;x<1024;x++)assert.equal(f.floor(x),f.heights[Math.trunc(x/8)],`original column at ${x}`);
 assert.deepEqual(bounce(),originalBounce);assert.deepEqual(f.snapshot(),native);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.notDeepEqual(before,native,'the fixture contains distinct native surface materials');
 clearWideRoomSurfaceHorizons(f.map);assert.equal(f.floor(-200),400);assert.equal(f.floor(1200),360);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.raw),[]);
 f.api.destroy(f.map,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('explicit floor corrections can cross joins without changing native storage and retire with the map',()=>{
 const f=fixture(),other=createNativeSurfaceMapAllocation(f.world).construct(f.world.allocateNativePetConstruction(32),1,128,8);
 const before=f.snapshot();
 setWideRoomSurfaceHorizons(f.map,[[-448,40,280],[1000,1472,274]]);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.raw),[[-448,40,280],[1000,1472,274]]);
 assert.equal(wideRoomSurfaceHorizonAt(f.raw,0),280);assert.equal(wideRoomSurfaceHorizonAt(f.map,1023),274);
 for(const [x,height]of[[0,280],[39,280],[40,300],[999,300],[1000,274],[1023,274]])assert.equal(f.floor(x),height);
 assert.equal(f.api.lowestHorizon(f.map,-200,50),300);assert.equal(f.api.lowestHorizon(f.map,1000,1471),274);
 assert.equal(f.api.averageHorizon(f.map),Math.floor((488*280+960*300+472*274)/1920));
 assert.deepEqual(f.snapshot(),before);assert.equal(surfaceMapHorizonAt(other,-200),0);
 assert.throws(()=>setWideRoomSurfaceHorizons(f.map,[[-448,-100,200],[-200,0,300]]),/must not overlap/);
 assert.equal(f.floor(-200),280,'an invalid replacement leaves the active profile intact');
 f.api.destroy(f.map,0);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.raw),[]);
 f.world.freeNativePetConstruction(f.raw);f.api.destroy(other,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('span and average queries use added heights, preserve Classic cache and include gap and zero boundaries',()=>{
 const f=fixture(),classic=Math.floor(f.heights.reduce((sum,y)=>sum+y,0)/128);
 assert.equal(f.api.averageHorizon(f.map),classic);const cached=f.map.field4;
 setWideRoomSurfaceHorizons(f.map,kitchen);
 for(const [left,right,expected]of[[-448,-177,280],[-448,-176,400],[-200,0,400],[-1,7,400],[8,1015,300],[1000,1183,360],[1184,1471,274],[-900,1900,400],[800,100,-1],[7,0,400]])assert.equal(f.api.lowestHorizon(f.map,left,right),expected,`${left}..${right}`);
 const nativeTotal=f.heights.reduce((sum,y)=>sum+y*8,0);
 assert.equal(f.api.averageHorizon(f.map),Math.floor((nativeTotal+272*280+176*400+160*360+288*274)/1920));
 assert.equal(f.map.field4,cached,'wide queries do not overwrite the cached Classic average');
 // Missing side bands use the nearest original column, including the space
 // between the end of a left band and native column zero.
 setWideRoomSurfaceHorizons(f.raw,[[-448,-176,280],[1184,1400,274]]);
 for(const [left,right,expected]of[[-200,-177,280],[-200,-176,400],[-200,0,400],[-1,0,400],[0,-1,400],[1180,1184,360],[1400,1471,360],[-100,-200,400]])assert.equal(f.api.lowestHorizon(f.map,left,right),expected,`partial ${left}..${right}`);
 assert.equal(f.api.averageHorizon(f.map),Math.floor((nativeTotal+272*280+176*400+232*360+216*274)/1920));
 assert.equal(f.map.field4,cached);clearWideRoomSurfaceHorizons(f.map);
 assert.equal(f.api.averageHorizon(f.map),classic);assert.equal(f.api.lowestHorizon(f.map,-448,0),400);
 f.api.destroy(f.map,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('debug horizon publishes the same stepped floor profile used by native point queries without native writes',()=>{
 const f=fixture(),renderer=f.world.allocateNativePetConstruction(16),front=f.world.allocateNativePetConstruction(0xa0),source={};
 f.heap.writePointer(renderer,12,front);f.heap.writePointer(front,0x9c,source);f.data(front).setInt32(12,576,true);f.data(front).setInt32(16,128,true);
 Object.assign(f.world,{global668e30:renderer,global66a820:f.area});
 const client={appendChild(){},ownerDocument:{createElement(){return{dataset:{},style:{},setAttribute(){},remove(){}};}}};
 const canvas={width:1920,height:1080},records=[],debug=createBrowserDebugGeometry(f.world,{client:()=>client,canvas:()=>canvas,overlay:value=>records.push(value)});
 const display=()=>debug.display(canvas,{source,x:0,y:0,sourceX:128,sourceY:128});
 setWideRoomSurfaceHorizons(f.map,kitchen);const before=f.snapshot(),baseline=f.heap.diagnostics();display();debug.set(true);
 const points=records.at(-1).geometry.polygons.find(row=>row.label==='Floor horizon').points;
 for(const [x,left,right]of[[272,280,400],[456,400,300],[1464,300,360],[1632,360,274]]){
  const at=points.findIndex(point=>point[0]===x);assert.ok(at>=0);
  assert.deepEqual(points.slice(at,at+2),[[x,left],[x,right]]);
  assert.equal(f.floor(x-449),left);assert.equal(f.floor(x-448),right);
 }
 assert.deepEqual(points[0],[0,280]);assert.deepEqual(points.at(-1),[1920,274]);
 assert.deepEqual(f.snapshot(),before);assert.deepEqual(f.heap.diagnostics(),baseline);
 setWideRoomSurfaceHorizons(f.map,[[-448,128,280],[1024,1472,274]]);display();
 const corrected=records.at(-1).geometry.polygons.find(row=>row.label==='Floor horizon').points;
 const transition=corrected.findIndex(point=>point[0]===576);
 assert.deepEqual(corrected.slice(transition,transition+2),[[576,280],[576,300]]);
 assert.equal(f.floor(127),280);assert.equal(f.floor(128),300);assert.deepEqual(f.snapshot(),before);
 clearWideRoomSurfaceHorizons(f.raw);display();
 const classic=records.at(-1).geometry.polygons.find(row=>row.label==='Floor horizon').points;
 assert.deepEqual(classic[0],[0,400]);assert.deepEqual(classic.at(-1),[1920,360]);
 debug.dispose();f.world.freeNativePetConstruction(front);f.world.freeNativePetConstruction(renderer);f.api.destroy(f.map,1);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
