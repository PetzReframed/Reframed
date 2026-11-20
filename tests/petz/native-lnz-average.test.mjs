import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzAverage } from "../../web/petz/native-lnz-average.js";
import { createNativePetLnzGeometry } from "../../web/petz/native-pet-lnz-geometry.js";
import { createNativeCartesianPoseState } from "../../web/petz/native-cartesian-pose-cache.js";
import { createNativeLnzPaintStorage } from "../../web/petz/native-lnz-lines-paint.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";

const scalarFields=[0x118d8,0x118dc,0x118e0,0x118e4,0x118e8,0x118ec,0x118f4,0x118fc,0x11900,0x118f0,0x118f8].map(n=>`field${n.toString(16)}`);
function lnz() {
  return Object.assign(Object.fromEntries(scalarFields.map(name=>[name,0])),{
    field8:10,fieldc:0,field10:0,field15108:0,field1510c:0,field3210:null,
    field8b0:{field0:new TextEncoder().encode("fixture\0")},
    field8dc:Array.from({length:512},()=>({field8:{field0:[],field4:0,field8:0}})),
    field11904:new Int32Array(512),field12104:new Int32Array(512),
    field12904:0,field12908:new Int32Array(512*5),field15110:new Int32Array(448*14),
    field1b268:0,field1b26c:0,field1b270:new Int32Array(512*3),
    field1ca70:new Int32Array(512),field1d270:new Int32Array(512),field1da70:new Int32Array(512),
  });
}
function fixture() {
  const warnings=[],copies=[];
  // The owned473100 copier has its own tests. This explicit override isolates
  // numeric bodies; the runtime default remains the real owned copier.
  const world={copyNativeLnz(to,from,flag){copies.push([to,from,flag]);},
    reportNativeLnzAverageWarning(...args){warnings.push(args);}};
  return {world,warnings,copies,api:createNativeLnzAverage(world),out:lnz(),adult:lnz(),juvenile:lnz()};
}
function paint(vector,rows) {
  vector.field0=rows.map(values=>{
    const backing=new Uint8Array(0x90).fill(0x5a),v=new DataView(backing.buffer);
    for(let axis=0;axis<3;axis++)v.setFloat64(axis*8,values[axis],true);
    v.setInt32(0x18,values[3],true);v.setInt32(0x58,values[4],true);
    return {backing};
  });
  vector.field4=rows.length;vector.field8=rows.length;
}
const view=row=>new DataView(row.backing.buffer,row.backing.byteOffset,row.backing.byteLength);

test("outer average runs owned copy first then every canonical scalar/table blend without replacing backing",()=>{
  const f=fixture(),a=f.adult,b=f.juvenile,out=f.out;
  for(const name of scalarFields){a[name]=110;b[name]=87;}
  a.field11904.fill(-10);b.field11904.fill(1);
  a.field12104.fill(100);b.field12104.fill(120);
  a.field1ca70.fill(50);b.field1ca70.fill(70);
  a.field1d270.fill(-3);b.field1d270.fill(4);
  a.field1da70.fill(90);b.field1da70.fill(70);
  const backing=out.field11904;
  f.api.average(out,a,b,50);
  assert.deepEqual(f.copies,[[out,a,0]]);
  assert.ok(scalarFields.every(name=>out[name]===99));
  assert.equal(out.field11904,backing);assert.ok(backing.every(value=>value===-5));
  assert.equal(out.field12104[511],110);
  assert.deepEqual([out.field1ca70[0],out.field1d270[511],out.field1da70[0]],[60,0,80]);
  assert.deepEqual(f.warnings,[]);
});

test("integer averaging wraps the signed subtraction and product before truncating toward zero",()=>{
  const f=fixture();
  f.adult.field118d8=2147483647;f.juvenile.field118d8=-2147483648;
  f.adult.field118dc=0;f.juvenile.field118dc=2147483647;
  f.adult.field118e0=-7;f.juvenile.field118e0=-12;
  f.api.average(f.out,f.adult,f.juvenile,100);
  assert.deepEqual([f.out.field118d8,f.out.field118dc,f.out.field118e0],[-2147483648,-1,-12]);
  f.api.average(f.out,f.adult,f.juvenile,50);
  assert.equal(f.out.field118e0,-9);
});

test("paint averages matching-count rows backwards, normalizes direction and preserves all other fields",()=>{
  const f=fixture(),a=f.adult.field8dc[511].field8,b=f.juvenile.field8dc[511].field8,out=f.out.field8dc[511].field8;
  paint(a,[[1,0,0,80,2],[0,1,0,40,4]]);paint(b,[[0,1,0,20,6],[0,0,1,60,8]]);paint(out,[[3,4,5,0,0],[3,4,5,0,0]]);
  const untouched=out.field0[0].backing.slice(0x20,0x58);
  f.api.averagePaint(f.out,f.adult.field8dc,f.juvenile.field8dc,50);
  const row=view(out.field0[0]);
  assert.deepEqual([row.getInt32(0x18,true),row.getInt32(0x58,true),row.getInt32(0x1c,true)],[50,4,-1]);
  assert.equal(row.getFloat64(0,true),1/Math.sqrt(2));assert.equal(row.getFloat64(8,true),1/Math.sqrt(2));
  assert.equal(row.getFloat64(16,true),0);
  assert.deepEqual(out.field0[0].backing.subarray(0x20,0x58),untouched);
  assert.equal(out.field0[0].backing[0x8f],0x5a);
});

test("paint count mismatch reports native message and ball index without mutating its adult copy",()=>{
  const f=fixture();
  paint(f.adult.field8dc[2].field8,[[1,0,0,80,2]]);
  paint(f.out.field8dc[2].field8,[[1,0,0,80,2]]);
  const before=f.out.field8dc[2].field8.field0[0].backing.slice();
  f.api.averagePaint(f.out,f.adult.field8dc,f.juvenile.field8dc,50);
  assert.deepEqual(f.warnings,[[0x40,0x64114c,2]]);
  assert.deepEqual(f.out.field8dc[2].field8.field0[0].backing,before);
});

test("zero opposing paint direction preserves native NaNs rather than choosing a fallback axis",()=>{
  const f=fixture();
  paint(f.adult.field8dc[0].field8,[[1,0,0,10,0]]);
  paint(f.juvenile.field8dc[0].field8,[[-1,0,0,10,0]]);
  paint(f.out.field8dc[0].field8,[[1,0,0,10,0]]);
  f.api.averagePaint(f.out,f.adult.field8dc,f.juvenile.field8dc,50);
  const v=view(f.out.field8dc[0].field8.field0[0]);
  assert.ok([0,8,16].every(offset=>Number.isNaN(v.getFloat64(offset,true))));
});

test("moves match first ball-relative pair, preserve adult order and append juvenile-only rows even at zero weight",()=>{
  const f=fixture(),a=Int32Array.from([1,10,20,30,2, 3,40,50,60,4, 1,70,80,90,7]),
    b=Int32Array.from([1,30,40,50,2, 1,100,200,300,2, 5,1,2,3,6]);
  f.out.field12908.fill(123);
  f.api.averageMoves(f.out,a,3,b,3,50);
  assert.equal(f.out.field12904,4);
  assert.deepEqual([...f.out.field12908.subarray(0,20)],[1,20,30,40,2,3,40,50,60,4,1,70,80,90,7,5,1,2,3,6]);
  assert.ok(f.out.field12908.subarray(20).every(value=>value===0));
  f.api.averageMoves(f.out,a,3,b,3,0);
  assert.deepEqual([...f.out.field12908.subarray(15,20)],[5,1,2,3,6]);
});

test("move publication precedes an unmatched-row backing failure and no artificial512-output clamp is added",()=>{
  const f=fixture();f.out.field12908=new Int32Array(512*5);
  const a=new Int32Array(513*5);for(let i=0;i<513;i++)a[i*5]=i;
  assert.throws(()=>f.api.averageMoves(f.out,a,513,[],0,100),/allocated native DWORD slot/);
  assert.equal(f.out.field12904,513);
  assert.equal(f.out.field12908[511*5],511);
});

test("added records retain adult flags/counts and blend only XYZ, word6 and word9",()=>{
  const f=fixture();f.adult.fieldc=f.juvenile.fieldc=1;f.adult.field10=f.juvenile.field10=1;
  f.adult.field15108=2;f.adult.field1510c=17;
  f.adult.field15110.set(Array.from({length:14},(_,i)=>i+10));
  f.juvenile.field15110.set(Array.from({length:14},(_,i)=>i+30));
  f.api.averageAdded(f.out,f.adult,f.juvenile,25);
  assert.deepEqual([...f.out.field15110.subarray(0,14)],[10,16,17,18,14,15,21,17,18,24,20,21,22,23]);
  assert.deepEqual([f.out.field15108,f.out.field1510c,f.out.fieldc,f.out.field10],[2,17,1,1]);
  f.juvenile.field10=0;f.api.averageAdded(f.out,f.adult,f.juvenile,25);
  assert.deepEqual([...f.out.field15110.subarray(0,14)],[...f.adult.field15110.subarray(0,14)]);
  assert.deepEqual(f.warnings,[[0x40,0x641180,f.adult.field8b0,f.juvenile.field8b0]]);
});

test("projects blend same-slot endpoints, fade mismatches and one-sided rows toward100, filter invalid rows",()=>{
  const f=fixture();f.out.field8=10;f.out.fieldc=2;
  const a=Int32Array.from([1,2,20,3,4,30,20,0,40]),b=Int32Array.from([1,2,80,5,6,90,20,0,50,10,11,60]);
  f.api.averageProjects(f.out,a,3,b,4,50);
  assert.deepEqual([...f.out.field1b270.subarray(0,9)],[1,2,50,3,4,65,10,11,80]);
  assert.deepEqual([f.out.field1b26c,f.out.field1b268],[3,1]);
  assert.deepEqual(f.warnings,[[0x40,0x641210,1,3,4,5,6],[0x40,0x6411c4,2]]);
  f.api.averageProjects(f.out,Int32Array.from([-1,2,40]),1,[],0,25);
  assert.deepEqual([...f.out.field1b270.subarray(0,3)],[-1,2,55]);
  assert.equal(f.out.field1b268,0);
});

test("project warning sees already-stored fade and can mutate the live row before validity check",()=>{
  const f=fixture();f.world.reportNativeLnzAverageWarning=()=>{assert.equal(f.out.field1b270[2],60);f.out.field1b270[2]=77;};
  f.api.averageProjects(f.out,[1,2,20],1,[3,4,80],1,50);
  assert.equal(f.out.field1b270[2],77);
});

test("adjustment activity follows destination byte only and preserves padding and inactive bytes",()=>{
  const f=fixture(),out={backing:new Uint8Array(432).fill(0x5a)},a={backing:new Uint8Array(432)},b={backing:new Uint8Array(432)};
  for(let i=0;i<18;i++)out.backing[i*24]=0;
  out.backing[24]=7;
  const left=view(a),right=view(b),output=view(out);
  for(const offset of [28,32,36]){left.setInt32(offset,10,true);right.setInt32(offset,30,true);}
  left.setFloat64(40,1,true);right.setFloat64(40,2,true);
  f.api.averageAdjustments(out,a,b,25);
  assert.deepEqual([...out.backing.subarray(24,28)],[7,0x5a,0x5a,0x5a]);
  assert.deepEqual([28,32,36].map(offset=>output.getInt32(offset,true)),[15,15,15]);
  assert.equal(output.getFloat64(40,true),1.25);assert.equal(out.backing[4],0x5a);
});

test("x87 interpolation retains exponent range until its final qword store",()=>{
  const f=fixture(),out={backing:new Uint8Array(432)},a={backing:new Uint8Array(432)},b={backing:new Uint8Array(432)};
  out.backing[0]=1;view(a).setFloat64(16,-Number.MAX_VALUE,true);view(b).setFloat64(16,Number.MAX_VALUE,true);
  f.api.averageAdjustments(out,a,b,50);
  assert.ok(Number.isFinite(view(out).getFloat64(16,true)));
  view(a).setFloat64(16,0,true);view(b).setFloat64(16,Number.MIN_VALUE,true);
  f.api.averageAdjustments(out,a,b,100);
  assert.equal(view(out).getFloat64(16,true),Number.MIN_VALUE);
});

test("full averaging normalizes x87 rounding carry at the minimum-normal boundary for both signs",()=>{
  const minimumNormal=2**-1022,below=minimumNormal-Number.MIN_VALUE,above=minimumNormal+Number.MIN_VALUE;
  for(const sign of [1,-1])for(const [adult,juvenile,weight,expected] of [
    // The exact final sum lies just below minimum-normal. Rounding to53
    // significand bits carries to2^53 at exponent-1075 before the qword store.
    [minimumNormal,below,1,minimumNormal],
    [minimumNormal,below,50,minimumNormal],
    [minimumNormal,below,99,below],
    [above,minimumNormal,1,above],
  ]){
    const f=fixture();
    for(const owner of [f.out,f.adult,f.juvenile])owner.field3210={backing:new Uint8Array(432)};
    f.out.field3210.backing[0]=1;
    view(f.adult.field3210).setFloat64(16,sign*adult,true);
    view(f.juvenile.field3210).setFloat64(16,sign*juvenile,true);
    f.api.average(f.out,f.adult,f.juvenile,weight);
    assert.equal(view(f.out.field3210).getFloat64(16,true),sign*expected);
    assert.deepEqual(f.copies,[[f.out,f.adult,0]]);
  }
});

test("copy and warning failures preserve their actual prefix with no blend rollback",()=>{
  const f=fixture(),boom=new Error("copy");f.world.copyNativeLnz=to=>{to.field118d8=73;throw boom;};
  assert.throws(()=>f.api.average(f.out,f.adult,f.juvenile,50),error=>error===boom);
  assert.equal(f.out.field118d8,73);
  const g=fixture();g.adult.field118d8=20;g.juvenile.field118d8=40;
  paint(g.adult.field8dc[511].field8,[[1,0,0,10,0]]);delete g.world.reportNativeLnzAverageWarning;
  assert.throws(()=>g.api.average(g.out,g.adult,g.juvenile,50),/reportNativeLnzAverageWarning/);
  assert.equal(g.out.field118d8,30);assert.equal(g.out.field12904,0);
});

function ownedFixture() {
  const retained=new Map(), live=new Set(), frees=[], copies=[];let token=0;
  function link() {const result={field0:NATIVE_REFERENCE_LINK_VTABLE,fieldc:null};result.field4=result;result.field8=result;return result;}
  const world={
    getNativeLnzCopyBacking(receiver,offset,length){copies.push([receiver,offset,length]);return receiver.backing.subarray(offset,offset+length);},
    getBallStateRetained:id=>retained.get(id),
    allocateNativePetConstruction(size){const allocation=new Uint8Array(size).fill(0xa5);live.add(allocation);return allocation;},
    freeNativePetConstruction(allocation){assert.ok(live.delete(allocation));frees.push(allocation);},
    reportNativeLnzAverageWarning(){throw new Error("unexpected original average warning");},
  };
  function receiver(fill) {
    const result=lnz(), backing=new Uint8Array(0x1e274).fill(fill), v=new DataView(backing.buffer);result.backing=backing;
    for(const [offset,count] of [[0x74,512],[0x11904,512],[0x12104,512],[0x12908,512*5],
      [0x15110,445*14],[0x1b270,512*3],[0x1ca70,512],[0x1d270,512],[0x1da70,512]])
      result[`field${offset.toString(16)}`]=new Int32Array(backing.buffer,offset,count);
    for(const field of [...scalarFields,"field12904","field1510c","field1b26c"]) {
      const offset=parseInt(field.slice(5),16);
      Object.defineProperty(result,field,{get:()=>v.getInt32(offset,true),set:value=>v.setInt32(offset,value,true),configurable:true});
    }
    for(const offset of [0x15108,0x1b268]) {
      const field=`field${offset.toString(16)}`;
      Object.defineProperty(result,field,{get:()=>v.getUint8(offset),set:value=>v.setUint8(offset,value),configurable:true});
    }
    for(let offset=8;offset<=0x70;offset+=4)result[`field${offset.toString(16)}`]=0;
    for(let offset=0x874;offset<0x89c;offset+=4)result[`field${offset.toString(16)}`]=-1;
    for(let offset=0x8a0;offset<=0x8ac;offset+=4)result[`field${offset.toString(16)}`]=-1;
    Object.assign(result,{field4:1,field8:10,field89c:0,field89d:0,field89e:0,field8b4:null,field8b8:null,field8bc:link(),
      field8cc:{field0:null,field4:0,field8:0},field8d8:0,field3214:null,field3218:null,
      field8b0:{field0:new Uint8Array(260),field104:41,field170:{field0:[],field4:0},field17c:{field0:[],field4:0}},
      field30dc:createNativeCartesianPoseState(new Uint32Array(77)),field12904:0,field15108:0,field1510c:0,field1b26c:0});
    result.field8b0.field0.set(new TextEncoder().encode("actual-adult.lnz\0"));
    for(const ball of result.field8dc){ball.field0=-1;ball.field4=1;}
    result.field30dc.fielde4=++token;retained.set(token,{field0:null,field4:0,field8:0,fieldc:link()});
    return result;
  }
  const out=receiver(0x77),adult=receiver(0x22),juvenile=receiver(0x33);
  for(const field of scalarFields){adult[field]=110;juvenile[field]=87;}
  for(const field of ["field11904","field12104","field1ca70","field1d270","field1da70"]){adult[field].fill(20);juvenile[field].fill(40);}
  for(const [receiver,direction,size] of [[out,[1,0,0],0],[adult,[1,0,0],80],[juvenile,[0,1,0],20]]) {
    const allocation=createNativeLnzPaintStorage(new Uint8Array(0x90).fill(0x5a)),data=view(allocation[0]);
    direction.forEach((value,axis)=>data.setFloat64(axis*8,value,true));data.setInt32(0x18,size,true);data.setInt32(0x58,2,true);
    receiver.field8dc[0].field8={field0:allocation,field4:1,field8:1};
  }
  adult.field3210={backing:new Uint8Array(432)},juvenile.field3210={backing:new Uint8Array(432)};
  adult.field3210.backing[24]=1;
  view(adult.field3210).setFloat64(40,1,true);view(juvenile.field3210).setFloat64(40,2,true);
  return {out,adult,juvenile,world,copies,live,frees};
}

test("actual473100 copy and473500 blend share native bytes and replace owned adjustment allocation",()=>{
  const f=ownedFixture(),poseToken=f.out.field30dc.fielde4;
  const api=createNativeLnzAverage(f.world);api.average(f.out,f.adult,f.juvenile,50);
  assert.equal(f.out.backing[0x321c],0x22);
  assert.equal(f.out.backing[0x118d4],0x77);
  assert.equal(new DataView(f.out.backing.buffer).getInt32(0x118fc,true),99);
  assert.equal(f.out.field11904[511],30);assert.equal(f.out.field30dc.fielde4,poseToken);
  assert.equal(f.out.field8b0.field104,41);assert.equal(f.out.field8b0.field17c.field14,-1);
  assert.equal(view(f.out.field8dc[0].field8.field0[0]).getInt32(0x18,true),50);
  assert.equal(view(f.out.field3210).getFloat64(40,true),1.5);
  assert.notEqual(f.out.field3210,f.adult.field3210);assert.equal(f.live.size,1);
  const old=f.out.field3210.backing;api.average(f.out,f.adult,f.juvenile,0);
  assert.ok(f.frees.includes(old));assert.equal(f.live.size,1);
  assert.equal(view(f.out.field3210).getFloat64(40,true),1);
});

test("pet geometry default reaches actual adult copy and age blend before the explicit Ballz world boundary",()=>{
  const f=ownedFixture(),boundary=new Error("actual Ballz provider boundary");
  f.out.field1e274=f.adult;f.out.field3c4e8=f.juvenile;
  const actor={execution:{field4b64:{field1414:f.out,field9b0:{field0:Array(8).concat({field0:{address:0x5a95bc},field4:56})}},field3080:{}},
    fudgers:{"0xed0":{},"0xe18":{}}};
  f.world.getPetLnzGeometryNodeKey=(owner,node)=>{assert.equal(owner,actor);assert.equal(node,actor.execution.field3080);throw boundary;};
  assert.throws(()=>createNativePetLnzGeometry(actor,f.world).reload(),error=>error===boundary);
  assert.equal(f.out.field118fc,99);assert.equal(view(f.out.field3210).getFloat64(40,true),1.5);
  assert.equal(actor.fudgers["0xed0"].field20,0);assert.equal(actor.fudgers["0xe18"].field4,1);
  assert.equal(f.copies.length,2);assert.equal(f.live.size,1);
});
