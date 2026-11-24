import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetLnzGeometry } from "../../web/petz/native-pet-lnz-geometry.js";
import { createNativeLnzClothingConstruction } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeLnzClothingAttachment } from "../../web/petz/native-lnz-clothing-attachment.js";

function fixture(age=56) {
  const events=[],root={field1e274:{adult:true},field3c4e8:{juvenile:true}};
  const info={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:age}))},
    field1414:root,field9c0:{adjustments:true},field12d10:110,field12d14:99};
  const actor={execution:{field4b64:info,field3080:{ballz:true},field31cc:-1,field31f4:-1},
    fudgers:{"0xed0":{},"0xe18":{}}};
  const world={averagePetLnz(owner,...args){assert.equal(owner,actor);events.push(["average",...args]);},
    reloadPetBallzGeometry(owner,...args){assert.equal(owner,actor);events.push(["reload",...args]);},
    adjustPetLnzGeometry(owner,...args){assert.equal(owner,actor);events.push(["adjust",...args]);}};
  return {actor,info,root,world,events,api:createNativePetLnzGeometry(actor,world)};
}

// Port deviation: an age up to 200 blends as the original blends it, past the adult shape (120 gives the weight -22,
// 200 gives -113); an age above 200 or below 0 (a pet file can hold any 32-bit value) blends as the nearest end.
// The stored age is left as it is.
test("native age thresholds use12 and100, an age up to 200 blends as the original, one outside 0..200 as its nearest end, and both actual Fudger stores",()=>{
  for(const [age,weight,offset] of [[0,100,-24],[11,100,-2],[12,100,0],[56,50,0],[100,0,0],[101,-1,0],[120,-22,0],[200,-113,0],[201,-113,0],[255,-113,0],[100000,-113,0],[0x7fffffff,-113,0],[-1,100,-24],[-2147483648,100,-24]]) {
    const f=fixture(age);f.api.reload();
    assert.equal(f.info.field9b0.field0[8].field4,age);
    assert.deepEqual(f.events[0],["average",f.root,f.root.field1e274,f.root.field3c4e8,weight]);
    for(const key of ["0xed0","0xe18"])assert.deepEqual(f.actor.fudgers[key],{field8:0,field4:1,field10:offset,field20:offset});
    assert.deepEqual(f.events.slice(1),[["reload",f.actor.execution.field3080,f.root],["adjust",f.actor.execution.field3080,f.info.field9c0]]);
    assert.deepEqual([f.actor.execution.field31cc,f.actor.execution.field31f4],[110,99]);
  }
});

test("unknown age virtual requires a real synchronous service before any geometry write",()=>{
  const f=fixture();f.info.field9b0.field0[8].field0={address:9};
  assert.throws(()=>f.api.reload(),/unknown virtual/);assert.deepEqual(f.events,[]);
  f.world.getPetLnzAgeTrait=(owner,trait)=>{assert.equal(owner,f.actor);assert.equal(trait,f.info.field9b0.field0[8]);return 100;};
  f.api.reload();assert.equal(f.events[0].at(-1),0);
  f.world.getPetLnzAgeTrait=()=>Promise.resolve(12);
  assert.throws(()=>f.api.reload(),/synchronous/);
});

test("average reload and adjustment reread live PetzInfo and Ballz references in native order",()=>{
  const f=fixture(),nextInfo={...f.info,field1414:{nextRoot:true},field9c0:{nextAdjustment:true},field12d10:75,field12d14:85};
  const nextBallz={nextBallz:true},lastBallz={lastBallz:true};
  f.world.averagePetLnz=()=>{f.actor.execution.field4b64=nextInfo;f.actor.execution.field3080=nextBallz;};
  f.world.reloadPetBallzGeometry=(_actor,ballz,root)=>{
    assert.equal(ballz,nextBallz);assert.equal(root,nextInfo.field1414);
    assert.equal(f.actor.fudgers["0xed0"].field4,1);f.actor.execution.field3080=lastBallz;
  };
  f.world.adjustPetLnzGeometry=(_actor,ballz,adjustment)=>{
    assert.equal(ballz,lastBallz);assert.equal(adjustment,nextInfo.field9c0);
    f.actor.execution.field4b64={...nextInfo,field12d10:11,field12d14:22};
  };
  Object.defineProperty(f.actor.execution,"field31cc",{set(value){assert.equal(value,11);f.actor.execution.field4b64.field12d14=33;},configurable:true});
  f.api.reload();assert.equal(f.actor.execution.field31f4,33);
});

test("default appearance requires the actual Ballz root after blend and reload, before scale publication",()=>{
  const f=fixture();delete f.world.adjustPetLnzGeometry;
  assert.equal(f.actor.execution.field3080.fieldc,undefined);
  assert.throws(()=>f.api.reload(),/Native Ballz appearance requires live record/);
  assert.deepEqual(f.events.map(event=>event[0]),["average","reload"]);
  assert.equal(f.actor.fudgers["0xe18"].field4,1);assert.equal(f.actor.execution.field31cc,-1);
});

test("default geometry reloader resolves a stable frame key then requires actual BHD memory for purge",()=>{
  const f=fixture(),ballz=f.actor.execution.field3080;delete f.world.reloadPetBallzGeometry;
  f.world.getPetLnzGeometryNodeKey=(owner,node)=>{assert.equal(owner,f.actor);assert.equal(node,ballz);return "pet-root";};
  f.world.getRawFrameNode=(owner,key)=>{assert.equal(owner,f.actor);assert.equal(key,"pet-root");return ballz;};
  assert.equal(ballz.field164,undefined);
  assert.throws(()=>f.api.reload(),/Native raw memory requires a live receiver record/);
  assert.equal(f.events.length,1);assert.equal(f.actor.execution.field31cc,-1);
});

test("native errors retain all preceding stores and never run later adjustment or publication",()=>{
  const f=fixture(),boom=Object.assign(new Error("geometry"),{nativeCode:7});
  f.world.reloadPetBallzGeometry=()=>{throw boom;};
  assert.throws(()=>f.api.reload(),error=>error===boom);
  assert.equal(f.actor.fudgers["0xed0"].field4,1);
  assert.equal(f.events.length,1);assert.equal(f.actor.execution.field31f4,-1);
});

test("startup defaults restore actual flat clothing around appearance and read raw PetzInfo override bytes",()=>{
  const f=fixture();delete f.world.adjustPetLnzGeometry;
  f.world.allocateNativePetConstruction=size=>new Uint8Array(size);
  const freed=[];f.world.freeNativePetConstruction=value=>freed.push(value);
  f.world.clothesAddBallzChanged=(actor,node)=>{
    assert.equal(actor,f.actor);assert.equal(node,f.actor.execution.field3080);f.events.push(["clothes-changed"]);
  };
  const clothing=createNativeLnzClothingConstruction(f.world);
  const container={field0:new Uint8Array(0x110),field4:1,field8:1,fieldc:new Uint8Array(0),field10:0,field14:0,field18:new Uint8Array(512)};
  const row=clothing.vectorEntry(container,0,"flat",0);clothing.initializeRecord(row,"flat");
  const part=clothing.appendVector(row,0xe0,"part");
  Object.assign(part,{field0:6,field4:20,field8:21,fieldc:22,field10:23,field14:24,field18:5,field1c:-1,field20:-1});
  const lnz=f.root;
  Object.assign(lnz,{field8:20,fieldc:10,field10:10,field18:1,field15110:new Int32Array(512*14),
    fieldffd4:0,fieldffd8:new Int32Array(15).fill(-1),field3218:container,
    field35c0:9,field35c4:5,field8cc:{field0:new Uint8Array(0),field4:0,field8:0},
    field8dc:Array.from({length:512},()=>({field0:-1,field4:1,field8:{field0:null,field4:0,field8:0}})),
    field37cc:0,field37d0:0,field37d4:new Int32Array(5120),field87d4:new Int32Array(5120)});
  for(const name of ["fieldd7d4","fielddfd4","fielde7d4","field1ca70","fieldefd4","field1d270","fieldf7d4"])lnz[name]=new Int32Array(512).fill(100);
  const node=f.actor.execution.field3080;
  Object.assign(node,{field184:lnz,field78e9:new Uint8Array(512),field7aec:new Int32Array(15),
    field10dc:new Uint8Array(0),field10e0:0,field10e4:0});node.fieldc=node;
  const raw=new Uint8Array(0xa44),bytes=new DataView(raw.buffer);
  raw[0]=1;raw[8+7]=1;bytes.setInt32(4,3,true);bytes.setInt32(0x244+7*4,88,true);
  f.info.field9c0=raw;
  createNativeLnzClothingAttachment(f.actor,f.world).attach(container,node,true);
  assert.equal(lnz.fieldd7d4[6],20);
  f.api.reload();
  assert.equal(lnz.fieldd7d4[6],20);assert.equal(lnz.fieldd7d4[7],88);assert.equal(lnz.field35c0,3);
  assert.equal(row.fieldc8,node);assert.equal(container.field18[6],1);assert.equal(node.field78e9[7],1);
  assert.equal(node.field10e0,30);assert.ok(node.field10dc instanceof Uint8Array);
  assert.deepEqual(f.events.map(e=>e[0]),["average","reload","clothes-changed","clothes-changed"]);
  assert.deepEqual([f.actor.execution.field31cc,f.actor.execution.field31f4],[110,99]);
  assert.ok(freed.length>0);
});
