import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBackgroundConstruction,nativeAdoptionBackgroundKind} from '../../web/petz/native-adoption-background-construction.js';
const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
for(const kind of ['background','post'])test(`${kind} constructs actual Alpo, displaced links, zero-length vector and retained padding`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeAdoptionBackgroundConstruction(world),raw=world.allocateNativePetConstruction(0x3c84),actor=api.construct(raw,module,kind),s=actor.execution;
 assert.equal(nativeAdoptionBackgroundKind(s.field0),kind);assert.equal(s.field0.address,undefined);assert.equal(s.field0.module,module);assert.equal(s.field0.rva,kind==='post'?0x5638:0x59a8);assert.equal(heap.bytes(s.field3c60).length,1);assert.equal(heap.bytes(s.field3c60)[0],0);assert.equal(s.field3c64,0);assert.equal(s.field3c68,0);
 assert.equal(s.field3c78.field4,s.field3c78);assert.equal(s.field3c78.field8,s.field3c78);assert.equal(s.field130.field4+0x130,0x3c78);assert.equal(s.field3434.field4+0x3434,0x3c78);
 assert.equal(s.flag366a,1);for(const offset of [0x3665,0x3667,0x3668,0x3669])assert.equal(raw[offset],0);
 if(kind==='background'){assert.equal(s.field3c6c,null);assert.equal(s.flag3c70,0);assert.equal(s.flag3c71,0);assert.deepEqual([...raw.subarray(0x3c72,0x3c78)],new Array(6).fill(0xa5));}else assert.deepEqual([...raw.subarray(0x3c6c,0x3c78)],new Array(12).fill(0xa5));
 const next=api.construct(world.allocateNativePetConstruction(0x3c84),{...module},kind);assert.notEqual(next.execution.field0,s.field0);assert.equal(nativeAdoptionBackgroundKind({...s.field0}),null);
});

import {createNativeAdoptionBackgroundInitialization} from '../../web/petz/native-adoption-background-initialization.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
test('both initializers preserve published owners, create nested post and reload live draw dispatch',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},construct=createNativeAdoptionBackgroundConstruction(world),actor=construct.construct(world.allocateNativePetConstruction(0x3c84),module),calls=[];
 world.getNativeBackgroundLoadInfoStackBytes=()=>new Uint8Array(0x430).fill(0xa5);world.mapNativeLoadInfoId=id=>id+1;
 world.invokeNativeAdoptionBackgroundVirtual=(a,table,slot,...args)=>{calls.push([a,table,slot,...args]);if(slot===0x1f4){assert.equal(args[0].field0,1002);assert.equal(args[1],4);}};
 world.constructNativeBackgroundFilmstrip=()=>{const rows=new Uint8Array(24),view=new DataView(rows.buffer);view.setInt16(0,7,true);view.setInt16(2,9,true);view.setUint16(8,11,true);view.setUint16(10,13,true);const stack=nativeStackStorage(world.allocateNativePetConstruction(0xa4));stack.words=world.allocateNativePetConstruction(16);stack.field90=0;stack.field98=0;return {field0:null,field8:null,fieldc:1,field114:stack,field112:-1,field118:1,field148:{field84:[{field10:'A',field14:0,field1c:1,field18:rows}],field88:1}};};
 const paths=[];world.loadNativeBackgroundFilmstrip=(strip,path)=>paths.push(path);world.registerNativeBackground=a=>calls.push(['register',a]);world.moveNativeBackgroundToCurrent=a=>calls.push(['move',a]);
 createNativeAdoptionBackgroundInitialization(world).initialize(actor,null);
 const child=actor.execution.field3c6c;assert.equal(nativeAdoptionBackgroundKind(child.execution.field0),'post');assert.equal(child.execution.field3c74,actor);assert.equal(actor.execution.field3b6c,-50000);assert.equal(child.execution.field3b6c,20000);assert.equal(child.execution.field3c6c,192);assert.equal(child.execution.field3c70,144);assert.equal(child.execution.field4,null);
 assert.deepEqual(paths,['\\Art\\Sprites\\Area\\AdoptionCenter\\SmallPost.spr','\\Art\\Sprites\\Area\\AdoptionCenter\\LargePost.spr']);
 assert.equal(calls.filter(x=>x[2]===0x1f4).length,2);assert.equal(calls.filter(x=>x[2]===0x2c).length,2);assert.equal(calls.filter(x=>x[2]===0x1f8).length,2);
});

import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
test('canonical ENV Area parent is not an Alpo and dirty bounds remain in child region',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:0}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n)};constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const area=createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),module),actor=createNativeAdoptionBackgroundConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module);actor.execution.field3b64=area;
 createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,{field0:10,field4:20,field8:30,fieldc:40},1);assert.equal(actor.execution.flag137,1);assert.equal(actor.execution.field164,1);
 const bytes=heap.bytes(actor.execution.field160),d=new DataView(bytes.buffer,bytes.byteOffset);assert.deepEqual([0,4,8,12].map(n=>d.getInt32(n,true)),[10,20,30,40]);
});
test('original ENV clipping extends the base Area top by1000 before clamping actor bounds',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:0,field2ac:{left:0,top:0,right:640,bottom:480}}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),global66ab54:null};constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const area=createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),module),actor=createNativeAdoptionBackgroundConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),s=actor.execution;world.global66a820=area;s.field3b64=area;s.flag3665=1;s.field140=0;s.field144=-1500;s.field148=10;s.field14c=-1490;
 createNativeAlpoDrawPoint(actor,world).clip();assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[0,-1200,10,-1190]);
});
