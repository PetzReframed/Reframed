import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativeBallzStorage,nativeBallzFrameStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeCartesianRecordStorage} from '../../web/petz/native-cartesian-buffers.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeBallzTextures} from '../../web/petz/native-ballz-textures.js';
import {createNativeBallzColor} from '../../web/petz/native-ballz-color.js';
import {nativeLnzClothingPointerView as pointers} from '../../web/petz/native-lnz-clothing-construction.js';
import {createNativeTextureStorage,createNativeTextureOwnership,NATIVE_TEXTURE_VTABLE,NATIVE_TEXTURE_LINK_VTABLE} from '../../web/petz/native-texture-ownership.js';

import {createNativeBallzAppearance,createNativeBallzAppearanceOverride} from '../../web/petz/native-ballz-appearance.js';
import {createNativePetColorRestore} from '../../web/petz/native-pet-color-restore.js';
import {createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
import {readPetPaint} from '../../web/petz/pet-paint-storage.js';
import {packToyPaint,toyPaintIndex,toyPaintRamp} from '../../web/petz/toy-paint-color.js';

test('custom paint keeps exact per-group colors while saving classic palette shades and preserving unpainted parts',()=>{
 const f=fixture(),{world,heap,node,lnz}=f;
 const pet={execution:{field0:{address:0x5b7e28,module:{}},field4b64:{field5bbb4:{field1c:new Uint8Array(16).fill(1)}}}};
 const api=createNativeBallzColor(pet,world),palette=world.global662cd8=new Uint8Array(1024);
 const rgb=[48,192,134],first=packToyPaint(rgb),second=packToyPaint([51,195,133]);
 palette.set([130,190,50],77*4);
 // An exact match in the system colors is not a valid shade for paint.
 palette.set([134,192,48],245*4);
 assert.equal(toyPaintIndex(world,first),77);assert.equal(toyPaintIndex(world,second),77);
 const tables=world.nativePetPalettes=createNativePetPalettes({world,heap});tables.assign(pet.execution.field0.module,null);
 lnz.fieldf7d4.set([2,2,3,4]);lnz.fielddfd4.set([12,18,32,77]);lnz.field35c8=2;
 lnz.field37d0=1;lnz.field37d4.set([0,1,0,0,0,-1]);
 api.setGroupColor(node,2,first);api.setGroupColor(node,3,second);
 assert.deepEqual(readPetPaint(world,pet),{2:first,3:second});
 const info=createNativeBallzAppearanceOverride(new Uint8Array(0xa44));
 createNativeBallzAppearance(pet,world).capture(node,info);
 assert.deepEqual(info.field208.slice(2,4),[77,77]);assert.equal(info.field4,77);
 assert.deepEqual(info.field244.slice(0,3),[77,79,77]);
 assert.deepEqual([...info.field8.slice(0,4)],[1,1,1,0]);
 tables.around(pet,()=>{
  const {balls,lines,eyelid}=tables.parts;
  assert.equal(eyelid,balls[0]);
  assert.equal(balls[3],undefined);assert.equal(lines[0],balls[0]);assert.equal(balls[1],balls[0]);
  assert.deepEqual([...balls[0].subarray(77*4,78*4)],[134,192,48,0]);
  assert.deepEqual([...balls[2].subarray(77*4,78*4)],[133,195,51,0]);
  assert.deepEqual([...balls[0].subarray(79*4,80*4)],[...toyPaintRamp(first).subarray(16,20)]);
 },node);
 assert.equal(world.global662cd8,palette);assert.deepEqual([...palette.subarray(77*4,78*4)],[130,190,50,0]);
 api.setGroupColor(node,2,0);
 assert.deepEqual(readPetPaint(world,pet),{3:second});
 createNativePetColorRestore(world).resetBallz(node,pet);
 assert.deepEqual(readPetPaint(world,pet),{});
 tables.around(pet,()=>assert.equal(tables.parts,null),node);
 f.close();
});

function fixture(textureCount=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2b:0},world={...heap.hostServices,getShlGlobals:()=>shell},owned=[];
 const alloc=n=>{const p=world.allocateNativePetConstruction(n);owned.push(p);return p;};
 const node=prepareNativeBallzStorage(heap,alloc(0xb220)),lnz=createNativeLnzStorage(heap,alloc(0x1e274));
 node.fieldc=node;node.field184=lnz;node.field10dc=alloc(512*4);node.field10e0=512;node.field10e4=512;
 node.field7aec.fill(-1);lnz.fieldf7d4.fill(-1);lnz.field8=4;lnz.field35c8=-1;lnz.field35c4=7;lnz.field3218=null;
 lnz.field8cc.field0=alloc(textureCount*4);lnz.field8cc.field4=textureCount;lnz.field8cc.field8=textureCount;for(const row of lnz.field8dc)row.field0=-1;
 const ownership=createNativeTextureOwnership(world),api=createNativeBallzColor({},world);
 function texture(flag=0,color=4){const raw=world.allocateNativePetConstruction(0x144),t=createNativeTextureStorage(raw);t.field0=NATIVE_TEXTURE_VTABLE;t.field11c=flag;t.field120=color;t.field124=null;Object.assign(t.field128,{field0:NATIVE_TEXTURE_LINK_VTABLE,fieldc:null});t.field128.field4=t.field128;t.field128.field8=t.field128;return t;}
 function close(){delete world.destroyNativeTexture;for(let i=0;i<512;i++)ownership.clearSlot(pointers(node.field10dc),i);for(let i=0;i<textureCount;i++)ownership.clearSlot(pointers(lnz.field8cc.field0),i);for(const p of owned.reverse())world.freeNativePetConstruction(p);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});}
 return{heap,world,node,lnz,shell,alloc,texture,api,close};
}

test('group paint preserves original shade within the chosen band and updates matching eye color',()=>{
 const f=fixture();f.lnz.fieldf7d4.set([2,2,2,3]);f.lnz.fielddfd4.set([17,149,200,47]);f.lnz.field35c8=2;
 f.api.setGroupColor(f.node,2,4);
 assert.deepEqual([...f.lnz.fieldd7d4.slice(0,4)],[57,59,52,0]);assert.deepEqual([...f.node.field78e9.slice(0,4)],[1,1,1,0]);assert.equal(f.node.field7aec[2],52);assert.equal(f.lnz.field35c0,52);f.close();
});
test('root exclusions protect categories19/20 and clothing while own LnZ supplies original color groups',()=>{
 const f=fixture(),root=createNativeLnzStorage(f.heap,f.alloc(0x1e274)),clothes={field18:new Uint8Array(512)};root.field8=4;root.field3218=clothes;root.field74.set([19,20,2,2]);clothes.field18[2]=1;f.node.fieldc={field184:root};f.lnz.fieldf7d4.fill(1);f.lnz.fielddfd4.fill(14);
 f.api.setGroupBallColor(f.node,9,3);assert.deepEqual([...f.lnz.fieldd7d4.slice(0,4)],[0,0,0,44]);assert.deepEqual([...f.node.field78e9.slice(0,4)],[0,0,0,1]);f.close();
});
test('painting observes both original shell singleton reads and the second protection flag',()=>{
 const f=fixture();let calls=0;f.world.getShlGlobals=()=>++calls===1?{flag2b:0}:{flag2b:1};f.api.setBallColor(f.node,0,52);assert.equal(calls,2);assert.equal(f.node.field78e9[0],0);
 f.world.getShlGlobals=()=>{calls++;return null;};f.api.setBallColor(f.node,0,52);assert.equal(calls,3);assert.equal(f.lnz.fieldd7d4[0],52);f.close();
});
test('untextured balls remain untextured while existing unsuitable textures are replaced by a clone of the default',()=>{
 const f=fixture(),source=f.texture(1,-1),old=f.texture();pointers(f.lnz.field8cc.field0)[0]=source;pointers(f.node.field10dc)[1]=old;
 f.api.setBallColor(f.node,0,42);assert.equal(pointers(f.node.field10dc)[0],null);
 f.api.setBallColor(f.node,1,42);const copy=pointers(f.node.field10dc)[1];assert.notEqual(copy,source);assert.equal(copy.field11c,1);assert.equal(copy.field120,-1);assert.throws(()=>f.heap.bytes(old),/released|retired|freed/);f.close();
});
test('an already recolorable texture keeps its owner when painted',()=>{
 const f=fixture(),original=f.texture(1,-1);pointers(f.node.field10dc)[0]=original;f.api.setBallColor(f.node,0,82);assert.equal(pointers(f.node.field10dc)[0],original);assert.equal(f.node.field78e9[0],1);f.close();
});
test('Restore Original Colors restores painted coat textures immediately, just like reloading the pet',()=>{
 for(const fallback of [false,true]){
  const f=fixture(2),{world,node,lnz,api}=f;
  const originals=pointers(lnz.field8cc.field0);
  originals[0]=f.texture(Number(fallback),-1);
  originals[1]=f.texture(0,15);
  lnz.field8=2;lnz.fieldc=1;
  lnz.fieldf7d4.set([1,2,1]);lnz.fielddfd4.set([15,35,15]);
  for(const i of [0,1,2])lnz.field8dc[i].field0=1;
  const textures=createNativeBallzTextures({},world);
  textures.load(node,false);
  const slots=pointers(node.field10dc),untouched=slots[1];
  const coat=()=>slots.slice(0,3).map(texture=>texture&&[texture.field11c,texture.field120]);
  const original=coat(),restore=createNativePetColorRestore(world);
  for(let i=0;i<2;i++){
   api.setGroupColor(node,1,6);
   assert.equal(slots[0]?.field11c??null,fallback?1:null);
   assert.notDeepEqual(coat(),original);
   restore.resetBallz(node);
   assert.deepEqual(coat(),original);
   assert.equal(slots[1],untouched);
   assert.notEqual(slots[0],originals[1]);assert.notEqual(slots[2],slots[0]);
   assert.deepEqual([...lnz.fieldd7d4.slice(0,3)],[15,35,15]);
  }
  textures.load(node,false);assert.deepEqual(coat(),original);
  f.close();
 }
});

test('negative color restores original shade and an independent original texture owner',()=>{
 const f=fixture(),source=f.texture(0,8),painted=f.texture(1,-1);pointers(f.lnz.field8cc.field0)[0]=source;pointers(f.node.field10dc)[0]=painted;f.node.field78e9[0]=1;f.lnz.fielddfd4[0]=126;f.lnz.field8dc[0].field0=0;
 f.api.setBallColor(f.node,0,-9);const restored=pointers(f.node.field10dc)[0];assert.notEqual(restored,source);assert.equal(restored.field120,8);assert.equal(f.lnz.fieldd7d4[0],126);assert.equal(f.node.field78e9[0],0);f.close();
});
test('group restoration clears overrides and restores the original eye color without rerolling',()=>{
 const f=fixture();f.lnz.fieldf7d4.set([1,1,2,2]);f.lnz.fielddfd4.set([17,23,38,49]);f.lnz.field35c8=1;
 f.api.setGroupColor(f.node,1,6);f.api.setGroupColor(f.node,1,-1);assert.equal(f.node.field7aec[1],-1);assert.equal(f.lnz.field35c0,7);assert.deepEqual([...f.lnz.fieldd7d4.slice(0,2)],[17,23]);assert.deepEqual([...f.node.field78e9.slice(0,2)],[0,0]);f.close();
});
test('group traversal reloads root counts after color callbacks',()=>{
 const f=fixture();f.lnz.field8=1;f.lnz.fieldf7d4.fill(0);f.lnz.fielddfd4.fill(17);f.world.getShlGlobals=()=>{f.lnz.field8=3;return null;};f.api.setGroupColor(f.node,0,2);assert.deepEqual([...f.lnz.fieldd7d4.slice(0,4)],[37,37,37,0]);f.close();
});
test('texture destruction failure preserves the original mutation prefix and owning slot',()=>{
 const f=fixture(),original=f.texture();pointers(f.node.field10dc)[0]=original;f.lnz.fieldf7d4[0]=1;const error=Object.assign(Error('texture'),{nativeCode:7});f.world.destroyNativeTexture=()=>{throw error;};
 assert.throws(()=>f.api.setGroupColor(f.node,1,2),e=>e===error);assert.equal(f.node.field7aec[1],32);assert.equal(pointers(f.node.field10dc)[0],original);assert.equal(f.node.field78e9[0],0);assert.equal(f.lnz.fieldd7d4[0],0);f.close();
});
test('missing group leaves all native storage untouched',()=>{const f=fixture();f.api.setGroupColor(null,-1,7);f.api.setGroupBallColor(f.node,0,7);assert.ok(f.node.field7aec.every(x=>x===-1));f.close();});

function hitFixture(){
 const f=fixture(),frame=nativeBallzFrameStorage(f.alloc(0x550)),coordinates=f.alloc(10),geometry=createNativeCartesianRecordStorage(coordinates);
 Object.defineProperties(coordinates,{points:{value:geometry.points},rotations:{value:geometry.rotations}});frame.field544=coordinates;frame.field144[0]=20;frame.field0=0;frame.field2=0;geometry.points[0][0]=30;geometry.points[0][1]=40;
 f.node.field150=1;f.lnz.field8=1;f.node.field9a20[0]=0;f.lnz.fieldf7d4[0]=2;
 const rows=f.alloc(0x120),d=new DataView(rows.buffer,rows.byteOffset,rows.length);f.lnz.field8dc[0].field8.field0=rows;f.lnz.field8dc[0].field8.field4=2;
 for(let at=0;at<0x120;at+=0x90){d.setFloat64(at+16,-1,true);d.setInt32(at+0x18,50,true);d.setInt32(at+0x1c,-1,true);d.setInt32(at+0x34,-1,true);d.setInt32(at+0x48,at===0?5:7,true);}
 d.setFloat64(0x90,1,true);d.setFloat64(0x90+16,0,true);
 const state={field40:0,field44:0,field48:0,field4c:0,field54:0,field58:0,field5c:0},rect={field0:100,field4:200,field8:200,fieldc:300};
 let poses=0;const frames=[];f.world.getNativeBallzColorPose=()=>{poses++;return frame;};f.world.getNativeBallzColorStackBytes=(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;};
 return{...f,frame,geometry,rows,d,state,rect,frames,poses:()=>poses};
}
test('color hit test reaches an earlier PaintBall after the frontmost row misses',()=>{
 const f=hitFixture();assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:130,field4:240}),5);assert.equal(f.poses(),2);assert.equal(f.frames[0].length,56);
 // This was the original defect: the miss loop kept the last row offset.
 assert.equal(new DataView(f.frames[0].buffer).getInt32(12,true),0);f.close();
});
test('color hit test returns frontmost paint first and falls back to the selected ball group',()=>{
 const f=hitFixture();f.d.setFloat64(0x90,0,true);f.d.setFloat64(0x90+16,-1,true);
 assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:130,field4:240}),7);
 assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:112,field4:240}),2);f.close();
});
test('outside ball contact skips the second pose and all paint mutation',()=>{
 const f=hitFixture(),before=Uint8Array.from(f.rows);assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:110,field4:240}),-1);assert.equal(f.poses(),1);assert.deepEqual(f.rows,before);f.close();
});
test('unpainted ball uses one pose and ignores absent paint backing',()=>{
 const f=hitFixture();f.lnz.field8dc[0].field8.field4=0;f.lnz.field8dc[0].field8.field0=null;assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:130,field4:240}),2);assert.equal(f.poses(),1);f.close();
});
test('typed pose failure unwinds its actual automatic frame',()=>{
 const f=hitFixture(),error=Object.assign(Error('pose'),{nativeCode:3});f.world.getNativeBallzColorPose=()=>{throw error;};assert.throws(()=>f.api.hitColorGroup(f.node,f.rect,f.state,{field0:130,field4:240}),e=>e===error);f.close();
});
test('contact coordinates remain live until the Cartesian pose callback returns',()=>{
 const f=hitFixture(),point={field0:-100,field4:-100};f.world.getNativeBallzColorPose=()=>{f.rect.field0=200;f.rect.field4=300;point.field0=230;point.field4=340;return f.frame;};
 assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,point),5);f.close();
});
test('PaintBall placement tests its returned low byte',()=>{
 const f=hitFixture();f.world.placeNativeBallzColorPaint=()=>256;
 assert.equal(f.api.hitColorGroup(f.node,f.rect,f.state,{field0:130,field4:240}),2);f.close();
});
