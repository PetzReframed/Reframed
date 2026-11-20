import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzCopy } from "../../web/petz/native-lnz-copy.js";
import { createNativeCartesianPoseState } from "../../web/petz/native-cartesian-pose-cache.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeLnzLinesPaint, createNativeLnzPaintStorage } from "../../web/petz/native-lnz-lines-paint.js";
import { createNativeLnzTextures } from "../../web/petz/native-lnz-textures.js";
import { createNativeLnzFurLifecycle } from "../../web/petz/native-lnz-fur-lifecycle.js";
import { nativeLnzFurAllocationView } from "../../web/petz/native-lnz-fur-storage.js";
import { createNativeLnzClothingConstruction, createNativeLnzClothingStorage, nativeLnzClothingPointerView } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE, NATIVE_TEXTURE_LINK_VTABLE, createNativeTextureOwnership } from "../../web/petz/native-texture-ownership.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";

function link(resource = null) {
  const result = {field0:NATIVE_REFERENCE_LINK_VTABLE,fieldc:resource};
  result.field4=result; result.field8=result; return result;
}
function fixture() {
  const events=[], lists=new Map(), live=new Set(); let token=0;
  const world={
    getNativeLnzCopyBacking(lnz,offset,length) { events.push(["backing",lnz,offset,length]);return lnz.raw; },
    getBallStateRetained(id) { assert.ok(lists.has(id)); return lists.get(id); },
    allocateNativePetConstruction(size) { const p=new Uint8Array(size).fill(0xa5);live.add(p);events.push(["allocate",size,p]);return p; },
    freeNativePetConstruction(p) { assert.ok(live.delete(p),"original owned allocation freed once");events.push(["free",p]); },
  };
  function lnz(fill) {
    const result={raw:new Uint8Array(0x1b054).fill(fill),field4:fill,field74:new Int32Array(512).fill(fill),
      field89c:fill,field89d:fill,field89e:fill,field8b4:null,field8b8:null,field8bc:link(),
      field3210:null,field3214:null,field3218:null,field8cc:{field0:null,field4:0,field8:0},field8d8:fill,
      field8dc:Array.from({length:512},()=>({field0:-1,field4:1,field8:{field0:null,field4:0,field8:0}})),
      field8b0:{field0:new Uint8Array(260),field104:fill,field170:{field0:[],field4:0},field17c:{field0:[],field4:0}},
      field30dc:createNativeCartesianPoseState(new Uint32Array(77).fill(fill))};
    for(let off=8;off<=0x70;off+=4)result[`field${off.toString(16)}`]=fill;
    for(let off=0x874;off<0x89c;off+=4)result[`field${off.toString(16)}`]=fill;
    for(let off=0x8a0;off<=0x8ac;off+=4)result[`field${off.toString(16)}`]=fill;
    result.field8b0.field0.set(new TextEncoder().encode(`name${fill}\0`));
    result.field30dc.fielde4=++token;lists.set(token,{field0:null,field4:0,field8:0,fieldc:link()});
    return result;
  }
  return {world,events,live,lists,lnz,api:createNativeLnzCopy(world)};
}
test("adult copy retains receiver/pose owner, replaces all selected bytes and clears section contents",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),token=out.field30dc.fielde4,section=out.field8b0;
  assert.equal(f.api.copy(out,source,0),out);
  assert.ok(out.raw.subarray(0,0xe6b8).every(b=>b===3));assert.ok(out.raw.subarray(0xe6b8).every(b=>b===9));
  assert.equal(out.field30dc.fielde4,token);assert.equal(out.field30dc.field120,3);
  assert.equal(out.field8b0,section);assert.equal(new TextDecoder().decode(section.field0.subarray(0,6)),"name3\0");
  assert.equal(section.field17c.field14,-1);assert.equal(out.field8d8,3);assert.equal(out.field74[511],3);
});
test("only the low flag byte enables the full raw range",()=>{
  for(const [flag,full] of [[256,false],[257,true],[-256,false],[-1,true]]){
    const f=fixture(),out=f.lnz(9),source=f.lnz(3);f.api.copy(out,source,flag);
    assert.equal(out.raw.at(-1),full?3:9);
  }
});
test("REP DWORD overlap propagates source words and never uses memmove",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),storage=new Uint8Array(0x1b058);
  for(let i=0;i<storage.length;i++)storage[i]=i%251;
  source.raw=storage.subarray(0,0x1b054);out.raw=storage.subarray(4);
  f.api.copy(out,source,0);assert.deepEqual([...out.raw.subarray(4,12)],[0,1,2,3,0,1,2,3]);
});
test("short native allocation preserves copied prefix and stops before owned replacement",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3);out.raw=new Uint8Array(9).fill(9);
  const old={};out.field8b8=old;
  assert.throws(()=>f.api.copy(out,source,0),RangeError);
  assert.deepEqual([...out.raw],[3,3,3,3,3,3,3,3,9]);assert.equal(out.field8b8,old);assert.equal(out.field8,3);
});
test("stream cleanup reloads the destination stream after freeze before deleting",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),first={},second={},buffer={},events=[];out.field8b4=first;
  f.world.getNativeLnzOutputStreamBuffer=s=>{assert.equal(s,first);return buffer;};
  f.world.freezeNativeLnzOutputStreamBuffer=(s,flag)=>{assert.equal(s,buffer);assert.equal(flag,0);events.push("freeze");out.field8b4=second;};
  f.world.deleteNativeLnzOutputStream=(s,flag)=>{assert.equal(s,second);assert.equal(flag,1);events.push("delete");};
  f.api.copy(out,source,0);assert.deepEqual(events,["freeze","delete"]);assert.equal(out.field8b4,0);
});
test("adjustment copies padding and subsequent replacement frees its original raw owner",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3);source.field3210={backing:new Uint8Array(0x1b0).fill(0x57)};
  f.api.copy(out,source,0);assert.deepEqual(out.field3210.backing,source.field3210.backing);assert.notEqual(out.field3210,source.field3210);
  const old=out.field3210.backing;f.api.copy(out,source,0);assert.ok(!f.live.has(old));assert.equal(f.live.size,1);
});
test("self assignment destroys its owned adjustment and does not resurrect it",()=>{
  const f=fixture(),out=f.lnz(9);out.field3210=f.world.allocateNativePetConstruction(0x1b0);
  f.api.copy(out,out,0);assert.equal(out.field3210,null);assert.equal(f.live.size,0);
});
test("new counted Ballz link adopts source identity and increments the actual resource",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),resource={field174:0,field168:link()};
  out.field8bc.field0={address:0x5aa4ac};source.field8bc.fieldc=resource;
  f.api.copy(out,source,0);assert.equal(out.field8bc.fieldc,resource);assert.equal(resource.field174,1);assert.equal(resource.field168.field4,out.field8bc);
  const other={};source.field8bc.fieldc=other;f.api.copy(out,source,0);assert.equal(out.field8bc.fieldc,resource);assert.equal(resource.field174,1);
});
test("paint assignment runs backwards and preserves padding in reused records",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3);
  const target=createNativeLnzPaintStorage(new Uint8Array(0x90).fill(0xaa));
  const input=createNativeLnzPaintStorage(new Uint8Array(0x90).fill(0x33));
  out.field8dc[511].field8={field0:target,field4:1,field8:1};source.field8dc[511].field8={field0:input,field4:1,field8:1};
  // A later invalid parent must fail AFTER row511 has been assigned.
  source.field8dc[510].field0=undefined;
  const api=createNativeLnzLinesPaint({},{});assert.throws(()=>api.copyRows(out,source),/DWORD/);
  assert.equal(target.backing[0x44],0x33);assert.equal(target.backing[0x45],0xaa);assert.equal(target.backing[0x8c],0xaa);assert.equal(target.backing[0x88],0x33);
});
test("texture shrink clears removed slots before count publication",()=>{
  const out={field8cc:{field0:[null,null],field4:2,field8:2}},source={field8cc:{field0:null,field4:0,field8:0},field8d8:17};
  createNativeLnzTextures({}).copy(out,source);assert.equal(out.field8cc.field4,0);assert.equal(out.field8d8,17);
});
test("fur inline copy binds destination and preserves native factor duplication with deep ownership",()=>{
  const f=fixture(),source=nativeLnzFurAllocationView(new Uint8Array(0xb0),"fur");
  source.field8c=42;source.field90=91;source.fieldac=1;source.field4.fill(-1);source.field2c.fill(5);
  for(const name of ["field68","field74","field80","field94","fielda0"])Object.assign(source[name],{field0:null,field4:0,field8:0});
  const raw=f.world.allocateNativePetConstruction(0xb0),receiver={},api=createNativeLnzFurLifecycle(f.world),copy=api.copyConstruct(raw,source,receiver);
  assert.equal(copy.field0,receiver);assert.equal(copy.field90,42);assert.equal(copy.backing[0xaf],0xa5);assert.equal(f.live.size,6);
  api.delete(copy,1);assert.equal(f.live.size,0);
});

function clothingSource(f) {
  const source = createNativeLnzClothingStorage(new Uint8Array(0x218)), section = {};
  const api = createNativeLnzClothingConstruction(f.world, {
    select(_section, name) { section.name = name; section.index = 0; return true; },
    nextLine() { return section.index++ === 0 ? new Uint8Array([49,0]) : null; },
    loadRow(row) {
      const flat = section.name === "[Flat Clothing]";
      row.field4 = flat ? 1 : 8;
      if (flat) {
        const part = api.appendVector(row, 0xe0, "part"); part.field0 = 6;
        api.appendVector(part, 0x24, "paint").field18 = 82;
      } else api.appendVector(row, 0x100, "addBall").field0 = -24;
      return true;
    },
  });
  api.construct(source, section, 1);
  return {source,api};
}

test("whole assignment deeply copies real clothing vectors using raw malloc and frees original roots on replacement",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),clothes=clothingSource(f);
  source.field3218=clothes.source;
  const baseline=new Set(f.live);
  f.api.copy(out,source,0);
  const first=out.field3218,firstRaw=first.backing;
  assert.ok(f.live.has(firstRaw));assert.notEqual(first,source.field3218);
  const flat=clothes.api.vectorEntry(first,0,"flat",0),part=clothes.api.vectorEntry(flat,0xe0,"part",0);
  assert.equal(clothes.api.vectorEntry(part,0x24,"paint",0).field18,82);
  const added=clothes.api.vectorEntry(first,0xc,"added",0);
  assert.equal(clothes.api.vectorEntry(added,0x100,"addBall",0).field0,-24);
  f.api.copy(out,source,0);assert.ok(!f.live.has(firstRaw));
  createNativeLnzClothingConstruction(f.world).destroy(out.field3218,1);
  assert.deepEqual(f.live,baseline);
  clothes.api.destroy(clothes.source,0);assert.equal(f.live.size,0);
});

test("root clothing copy frees completed nested ownership and raw root only on native failure",()=>{
  for(const native of [true,false]){
    const f=fixture(),out=f.lnz(9),source=f.lnz(3),clothes=clothingSource(f);
    source.field3218=clothes.source;const baseline=new Set(f.live),failure=new Error("virtual binding reset");
    if(native)failure.nativeCode=7;
    f.world.resetNativeLnzClothingBinding=()=>{throw failure;};
    assert.throws(()=>f.api.copy(out,source,0),error=>error===failure);
    assert.equal(out.field3218,null);assert.equal(out.field3210,null);
    if(native)assert.deepEqual(f.live,baseline);
    else assert.ok(f.live.size>baseline.size,"ordinary contract failure preserves the constructed prefix");
  }
});

test("raw paint growth publishes and frees original malloc pointers without requiring typed heap dispatch",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),old=f.world.allocateNativePetConstruction(0x90);
  out.field8dc[511].field8={field0:old,field4:1,field8:1};
  const input=new Uint8Array(0x120).fill(0x35);
  source.field8dc[511].field8={field0:input,field4:2,field8:2};
  f.api.copy(out,source,0);
  const copied=out.field8dc[511].field8.field0;
  assert.ok(copied instanceof Uint8Array);assert.ok(!f.live.has(old));
  assert.equal(copied[0x44],0x35);assert.equal(copied[0x45],0);
  assert.equal(copied[0x90+0x44],0x35);assert.equal(copied[0x90+0x45],0);
});

test("paint growth captures the initialization count before the pointer publication callback",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),vector=out.field8dc[511].field8;
  let pointer=createNativeLnzPaintStorage(new Uint8Array(0x90));
  Object.assign(vector,{field4:1,field8:1});
  Object.defineProperty(vector,"field0",{get:()=>pointer,set:value=>{pointer=value;vector.field4=0;}});
  source.field8dc[511].field8={field0:createNativeLnzPaintStorage(new Uint8Array(0x120)),field4:2,field8:2};
  let initializedBeforeFree;
  f.world.allocateNativePetConstruction=size=>createNativeLnzPaintStorage(new Uint8Array(size).fill(0xa5));
  f.world.freeNativePetConstruction=()=>{initializedBeforeFree=pointer.backing[0];};
  createNativeLnzLinesPaint(f.world,{}).copyRows(out,source);
  assert.equal(initializedBeforeFree,0);
});

test("whole copy uses live pointer slots over raw texture-vector allocations",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3);
  source.field8cc={field0:[null,null],field4:2,field8:2};
  f.api.copy(out,source,0);
  assert.ok(out.field8cc.field0 instanceof Uint8Array);assert.equal(out.field8cc.field4,2);
  assert.ok(f.live.has(out.field8cc.field0));
});

test("texture shrink retains the original removed tail across destructor mutation of the vector pointer",()=>{
  const first={},second={},replacement=[null,{}],old=[first,second];
  const out={field8cc:{field0:old,field4:2,field8:2}},source={field8cc:{field0:null,field4:0,field8:0},field8d8:4},seen=[];
  createNativeLnzTextures({destroyNativeTexture(value){seen.push(value);out.field8cc.field0=replacement;}}).copy(out,source);
  assert.deepEqual(seen,[first,second]);assert.deepEqual(old,[null,null]);assert.ok(replacement[1]);
});

test("copied real textures in raw pointer storage survive repeated copy and canonical native reset",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>{
    if(size!==0x144)return allocate(size);
    const texture=createNativeTextureStorage(new Uint8Array(size).fill(0x37));f.live.add(texture);return texture;
  };
  const texture=f.world.allocateNativePetConstruction(0x144);
  texture.field0=NATIVE_TEXTURE_VTABLE;texture.field124=null;
  Object.assign(texture.field128,{field0:NATIVE_TEXTURE_LINK_VTABLE,field4:texture.field128,field8:texture.field128,fieldc:null});
  source.field8cc={field0:[texture],field4:1,field8:1};
  f.api.copy(out,source,0);
  const pointer=out.field8cc.field0,first=nativeLnzClothingPointerView(pointer)[0];
  assert.notEqual(first,texture);assert.equal(first.field8,texture.field8);
  f.api.copy(out,source,0);assert.ok(!f.live.has(first));
  const second=nativeLnzClothingPointerView(pointer)[0];assert.ok(f.live.has(second));
  createNativeLnzConstruction(f.world).reset(out);
  assert.equal(out.field8cc.field0,pointer);assert.equal(out.field8cc.field4,0);
  assert.equal(nativeLnzClothingPointerView(pointer)[0],null);assert.ok(!f.live.has(second));
  createNativeTextureOwnership(f.world).destroy(texture,1);f.world.freeNativePetConstruction(pointer);
  assert.equal(f.live.size,0);
});

test("paint forward DWORD overlap propagates through native copied fields while leaving padding",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),raw=new Uint8Array(0x94);
  for(let i=0;i<raw.length;i++)raw[i]=i;
  source.field8dc[511].field8={field0:raw.subarray(0,0x90),field4:1,field8:1};
  out.field8dc[511].field8={field0:raw.subarray(4),field4:1,field8:1};
  createNativeLnzLinesPaint({},{}).copyRows(out,source);
  assert.deepEqual([...raw.subarray(4,16)],[0,1,2,3,0,1,2,3,0,1,2,3]);
  assert.deepEqual([...raw.subarray(4+0x45,4+0x48)],[0x49,0x4a,0x4b]);
});

test("fur root unwind frees only completed member allocations before its unpublished original root",()=>{
  for(const native of [true,false]){
    const f=fixture(),out=f.lnz(9),source=f.lnz(3),fur=nativeLnzFurAllocationView(new Uint8Array(0xb0),"fur");
    for(const name of ["field68","field74","field80","field94","fielda0"])Object.assign(fur[name],{field0:null,field4:0,field8:0});
    source.field3214=fur;const allocate=f.world.allocateNativePetConstruction,error=new Error("third fur vector allocation");
    if(native)error.nativeCode=5;
    let calls=0;
    f.world.allocateNativePetConstruction=size=>{if(++calls===4)throw error;return allocate(size);};
    assert.throws(()=>f.api.copy(out,source,0),value=>value===error);
    assert.equal(out.field3214,null);
    if(native){assert.equal(f.live.size,0);assert.deepEqual(f.events.filter(e=>e[0]==="free").map(e=>e[1].length),[0,0,0xb0]);}
    else assert.equal(f.live.size,3);
  }
});

test("pose copy captures destination references before publishing count and reloads source references afterwards",()=>{
  const f=fixture(),out=f.lnz(9),source=f.lnz(3),target=f.lists.get(out.field30dc.fielde4),input=f.lists.get(source.field30dc.fielde4);
  const original=[link()],replacement=[link()],before={},after={},seen=[];
  Object.assign(target,{field0:original,field8:1});Object.assign(input,{field0:[link(before)],field4:1,field8:1});
  let count=1;
  Object.defineProperty(target,"field4",{get:()=>count,set:value=>{count=value;target.field0=replacement;input.field0=[link(after)];}});
  f.world.assignBallStateReference=(record,resource)=>seen.push([record,resource]);
  f.api.copyPose(out.field30dc,source.field30dc);
  assert.deepEqual(seen,[[original[0],after]]);
});
