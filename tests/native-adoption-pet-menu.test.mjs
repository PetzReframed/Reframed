import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {constructNativeAdoptionSprite} from '../web/native-adoption-sprite-construction.js';
import {createNativeAdoptionPetMenu} from '../web/native-adoption-pet-menu.js';
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function setup(mode,names){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const actor=constructNativeAdoptionSprite(heap,world.allocateNativePetConstruction(0x3d2c),world),s=actor.execution,events=[],menus=[];
 const rows=heap.hostServices.allocateNativePetConstruction(names.length*0x430);names.forEach((n,i)=>{const b=heap.bytes(rows,i*0x430+0x330,n.length+1);for(let j=0;j<n.length;j++)b[j]=n.charCodeAt(j);b[n.length]=0;new DataView(heap.bytes(rows).buffer,heap.bytes(rows).byteOffset).setUint16(i*0x430,3000+i,true);});
 const thumbs=heap.hostServices.allocateNativePetConstruction(names.length*4);names.forEach((_n,i)=>heap.writePointer(thumbs,i*4,{bitmap:i}));s.field3d18=thumbs;
 const v=createNativeHeapRecordViews(heap,actor);for(let i=0;i<4;i++)Object.assign(v.record(0x3c60+i*16,16),{field0:10+i,field4:20+i*40,field8:130+i,fieldc:50+i*40});
 const shell={field75c:{old:true},field278:mode,field540:{hwnd:1},field504:0,field508:0,flag50c:0},watchers=[{field0:'e0',flag14:0},{field0:'e1',flag14:0}];
 Object.assign(world,{getShlGlobals:()=>shell,global66a598:rows,global66a59c:names.length,global66a968:{icons:true},global6587e0:{queue:true},global6597f0:watchers[0],global6597f4:watchers[1],
  getNativeAdoptionPetMenuStackBytes:n=>new Uint8Array(n).fill(0xa5),destroyMenu:m=>events.push(['destroy',m]),createPopupMenu:()=>{const m={menu:menus.length};menus.push(m);events.push(['create']);return m;},
  resetEvent:e=>events.push(['reset',e]),translateNativeAdoptionMenuLabel47b0a0:(o,t)=>{assert.equal(o,shell);events.push(['translate',ansi(t)]);},
  selectNativeAdoptionMenuIcon4d70a0:(o,desc)=>{assert.equal(o,world.global66a968);events.push(['icon',new DataView(desc.buffer,desc.byteOffset).getUint16(0,true)]);return{icon:true};},
  insertMenuItemA:(m,index,byPosition,mii)=>{const d=new DataView(mii.buffer,mii.byteOffset,44);events.push(['insert',index,byPosition,d.getUint32(0,true),d.getUint32(4,true),d.getUint32(16,true),heap.readPointer(mii,24).bitmap,ansi(heap.readPointer(mii,36)),d.getUint32(40,true),d.getUint32(32,true)]);assert.equal(m,menus.at(-1));},
  clientToScreen:(h,p)=>{const d=new DataView(p.buffer,p.byteOffset,8);events.push(['screen',d.getInt32(0,true),d.getInt32(4,true)]);d.setInt32(0,d.getInt32(0,true)+100,true);d.setInt32(4,d.getInt32(4,true)+200,true);return 1;},
  queueNativeAreaNotice:(o,row)=>{assert.equal(o,world.global6587e0);events.push(['notice',new DataView(row.buffer,row.byteOffset,20).getInt32(0,true),heap.readPointer(row,4)]);}});
 return{heap,world,actor,s,events,shell,watchers,menus,api:createNativeAdoptionPetMenu(world)};
}
test('Pick A Pet lists all but the trailing special breeds and queues command 9 at the slot button corner',()=>{
 const f=setup(2,['Alley Cat','Tabby','Pig','Bunny']);f.api.request(f.actor,1);
 assert.equal(f.s.field3d04,1);assert.deepEqual(f.events.slice(0,4),[['destroy',{old:true}],['create'],['reset','e0'],['reset','e1']]);
 assert.deepEqual(f.watchers.map(w=>w.flag14),[1,1]);assert.equal(f.shell.field75c,f.menus[0]);
 const inserts=f.events.filter(e=>e[0]==='insert');assert.deepEqual(inserts.map(e=>e[7]),['Alley Cat','Tabby']);
 assert.deepEqual(inserts[1],['insert',1,1,0x2c,0x1b,0xbb9,1,'Tabby',5,0]);
 assert.deepEqual(f.events.filter(e=>e[0]==='icon').map(e=>e[1]),[3000,3001]);
 assert.deepEqual(f.events.find(e=>e[0]==='screen'),['screen',131,60]);
 assert.deepEqual([f.shell.field504,f.shell.field508,f.shell.flag50c],[231,260,1]);
 assert.deepEqual(f.events.at(-1),['notice',9,f.menus[0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('single-species installs skip only the last breed and slot zero anchors on the first button',()=>{
 const f=setup(0,['Alley Cat','Tabby','Bunny']);f.api.request(f.actor,0);
 assert.deepEqual(f.events.filter(e=>e[0]==='insert').map(e=>e[7]),['Alley Cat','Tabby']);
 assert.deepEqual(f.events.find(e=>e[0]==='screen'),['screen',130,20]);
});
