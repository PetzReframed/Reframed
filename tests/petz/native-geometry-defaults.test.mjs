import test from "node:test";
import assert from "node:assert/strict";
import { createNativeGeometryRebuild } from "../../web/petz/native-geometry-rebuild.js";
import { createNativeCartesianPoseFrame } from "../../web/petz/native-cartesian-pose-cache.js";
import { nativeLnzClothingPointerView, createNativeLnzClothingConstruction } from "../../web/petz/native-lnz-clothing-construction.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "../../web/petz/native-raw-memory.js";

test("geometry defaults compose BHD purge, counted link, sizes, modifiers, flat added definitions, textures and invalidation",()=>{
  const actor={},events=[],head={},master={},header={},data=new DataView(new ArrayBuffer(0x49a));
  data.setInt16(0x26,20,true);data.setUint32(0x496,123,true);
  const cached={field0:NATIVE_RAW_MEMORY_VTABLE,field18:{bytes:new Uint8Array(2)},fieldc:0,field8:2};
  const reference={field0:{address:0x5aa4ac},fieldc:null};reference.field4=reference;reference.field8=reference;
  const defs=Int32Array.of(0,1,2,3,248,244,1,0,2,12,0,0,-1,-1);
  const lnz={field8:-1,fieldc:1,field8bc:reference,field3218:null,field74:Int32Array.of(8,0),field118ec:150,field118f0:0,field118f4:100,field118f8:0,
    field15110:defs,field1510c:1,field1d270:Int32Array.of(2,3),field11904:new Int32Array(2),field12104:new Int32Array(2),field8dc:[{field0:-1},{field0:-1}],field8cc:{field0:null,field4:0,field8:0}};
  const frames=Array.from({length:4},()=>{const f=createNativeCartesianPoseFrame(new Uint8Array(0x144));f.field130=1;return f;});
  const node={field4:"node",field184:null,field164:header,field150:1,field15c:1,field168:head,field174:0,field188:new Int32Array(512),field988:new Int32Array(16),field7b38:[new Int32Array(3)],field9cc:new Int32Array(1),field9a20:new Int32Array(512),field10c4:0,field10c8:0,field9214:50,field9218:new Int32Array(512),field10dc:null,field10e0:0,field10e4:0,field10cc:frames,field7b28:0,field7b2c:1};
  node.fieldc=node;head.field4=head;head.field8=head;
  let lookups=0;
  const world={getRawFrameNode(a,key){assert.equal(a,actor);assert.equal(key,"node");assert.equal(++lookups,1,"captured receiver used across all defaults");return node;},
    lockNativeBallzHeader:()=>data,unlockNativeBallzHeader:()=>events.push("unlock"),
    resolveRawMemoryPointer:token=>{assert.equal(token,123);return cached;},globalFree:()=>events.push("freeBDT"),
    loadBallzHeader(){events.push("header");},getGlobalBallGroupMaster:()=>master,
    allocateNativePetConstruction:size=>new Uint8Array(size),freeNativePetConstruction(pointer){events.push(["free",pointer]);}};
  const clothing=createNativeLnzClothingConstruction(world), container={field0:null,field4:0,field8:0,fieldc:null,field10:0,field14:0,field18:new Uint8Array(512)};
  lnz.field3218=container;
  const row=clothing.appendVector(container,0,"flat"),part=clothing.appendVector(row,0xe0,"part");
  Object.assign(part,{field0:0,field4:42,field8:43,fieldc:44,field10:45,field14:46,field18:7,field1c:-1,field20:-1});
  Object.assign(lnz,{field18:1,field10:10,field37cc:0,field37d0:0,field37d4:new Int32Array(5120),field87d4:new Int32Array(5120)});
  for(const field of ["fieldd7d4","fielddfd4","fielde7d4","field1ca70","fieldefd4","fieldf7d4"])lnz[field]=new Int32Array(512);
  lnz.field8dc[0].field8={field0:null,field4:0,field8:0};
  events.length=0;
  createNativeGeometryRebuild(actor,world).reload("node",lnz);
  assert.deepEqual(events.slice(0,4),["freeBDT","unlock","header","unlock"]);assert.equal(data.getUint32(0x496,true),123);
  assert.equal(reference.fieldc,node);assert.equal(node.field174,1);assert.equal(head.field4,reference);assert.equal(lnz.field8,1);assert.equal(node.field180,master);
  assert.deepEqual([...node.field188.subarray(0,2)],[30,12]);assert.deepEqual([...node.field7b38[0]],[1,2,3]);assert.deepEqual([...node.field9218.subarray(0,2)],[2,3]);
  assert.equal(node.field10c0,1);assert.equal(node.field10e0,2);assert.deepEqual(nativeLnzClothingPointerView(node.field10dc),[null,null]);
  assert.ok(frames.every(frame=>frame.field130===0&&frame.field10===-1));
  assert.equal(row.fieldc8,node);assert.equal(row.fieldcc,0);assert.equal(lnz.fieldd7d4[0],42);
  assert.equal(lnz.field1d270[0],9);assert.equal(container.field18[0],1);
  assert.equal(clothing.vectorEntry(row,0xec,"part",0).field18,2);
  assert.equal(events.at(-1)[0],"free");assert.equal(events.at(-1)[1].byteLength,4);
});
