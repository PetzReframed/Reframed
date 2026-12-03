import test from "node:test";
import assert from "node:assert/strict";
import { nativeLnzAddedDefinition as added, nativeLnzProjectionDefinition as projection, nativeLnzMoveDefinition as move } from "../../web/petz/native-lnz-added-storage.js";
import { createNativeAddedBallInitialization } from "../../web/petz/native-added-ball-initialization.js";
import { createNativeDynamicBallSizes } from "../../web/petz/native-dynamic-ball-sizes.js";
import { createNativeFramePose } from "../../web/petz/native-frame-pose.js";

test("one buffer keeps distinct row identities for each layout and large indices do not alias", () => {
  const backing = Int32Array.from({length: 28}, (_, i) => i);
  const a = added(backing, 1), p = projection(backing, 1), m = move(backing, 1);
  assert.deepEqual([a.field0, p.field0, m.field0], [14, 3, 5]);
  assert.equal(added(backing, 1), a);
  assert.equal(projection(backing, 1), p);
  assert.equal(move(backing, 1), m);
  backing[3] = -7;
  assert.equal(p.field0, -7);
  const sparse = projection(backing, 2 ** 32 + 1);
  assert.notEqual(sparse, p);
  assert.throws(() => sparse.field0, /DWORD0/);
});

test("added row and XYZ accessors alias fourteen-DWORD source without initialization",()=>{
  const backing=Int32Array.from({length:28},(_,i)=>i-14),before=backing.slice(),row=added(backing,1);
  assert.equal(row,added(backing,1));assert.deepEqual(backing,before);assert.deepEqual(row.field4,[1,2,3]);assert.equal(row.field34,13);
  row.field4[1]=-123;assert.equal(backing[16],-123);backing[14]=99;assert.equal(row.field0,99);row.field24=77;assert.equal(backing[23],77);
});
test("partial backing fails at the reached field and retains successful writes",()=>{
  const backing=new Int32Array(2),row=added(backing,0);row.field0=5;row.field4[0]=6;
  assert.throws(()=>row.field4[1],/DWORD2/);assert.throws(()=>{row.field34=9;},/DWORD13/);assert.deepEqual([...backing],[5,6]);
});
test("record-array callers preserve exact identities and projection views share canonical triples",()=>{
  const existing={field0:1};assert.equal(added([existing],0),existing);
  const backing=Int32Array.of(1,2,50),row=projection(backing,0);row.field8=-25;assert.equal(backing[2],-25);backing[1]=3;assert.equal(row.field4,3);
});
test("dynamic sizing reads the live final word and retains earlier radii on a short definition",()=>{
  const storage=new Int32Array(27),updated=new Int32Array(28);
  storage[13]=0;updated[27]=1;
  const params={field15108:1,field15110:storage,field8a0:-1,field8a4:-1};
  const node={field150:1,field10c0:2,field188:[0,10,3],field184:params};
  const sizes=createNativeDynamicBallSizes({}, {getRawFrameNode:()=>node}),state={field3c:256};
  const run=radii=>sizes.apply(0,state,{sizeChangeCount:0},radii);
  const radii=Int16Array.of(5,0,0);
  assert.throws(()=>run(radii),/field15110\[1\] DWORD13/);
  assert.deepEqual([...radii],[5,15,0]);
  let reads=0;
  Object.defineProperty(params,"field15110",{get(){return ++reads===1?storage:updated;}});
  run(radii);
  assert.equal(reads,2);
  assert.deepEqual([...radii],[5,15,18]);
});
test("flat parser definitions drive initialization and dynamic size references without a copied model",()=>{
  const defs=Int32Array.of(0,10,20,30,248,244,1,0,2,40,0,0,-1,-1);
  const lnz={fieldc:1,field8:1,field1510c:1,field15110:defs,field74:Int32Array.of(0,0),field1d270:Int32Array.of(3,4),field11904:new Int32Array(2),field12104:new Int32Array(2),field323c:1,field8a0:-1,field8a4:-1,field15108:1};
  const node={field184:lnz,field150:1,field988:new Int32Array(16),field7b38:[new Int32Array(3)],field188:Int32Array.of(20,0),field9cc:new Int32Array(1),field9a20:new Int32Array(512),field10c4:0,field10c8:0,field9214:50,field9218:new Int32Array(2)};node.fieldc=node;
  const world={getRawFrameNode:()=>node};createNativeAddedBallInitialization({},world).initialize("node");
  assert.deepEqual([...node.field7b38[0]],[10,20,30]);assert.equal(node.field188[1],40);assert.equal(node.field10c0,1);assert.deepEqual([...node.field9218],[3,4]);
  defs[13]=0;const radii=Int16Array.of(5,0);createNativeDynamicBallSizes({},world).apply("node",{field3c:256},{sizeChangeCount:0},radii);assert.deepEqual([...radii],[5,45]);
  defs[1]=99;createNativeAddedBallInitialization({},world).initialize("node");assert.equal(node.field7b38[0][0],99);
});
test("pose reads flat added parents and flat projection triples on each call",()=>{
  const defs=new Int32Array(14),projections=Int32Array.of(0,1,50),lnz={field15110:defs,field1b268:1,field1b26c:1,field1b270:projections,field74:Int32Array.of(0,0)};
  const node={field184:lnz,field150:1,field10c0:1,field9cc:[1],field7b38:[[10,0,0]]};
  const frame={field544:{points:[[20,30,40],[0,0,0]],rotations:[[0,0,0],[0,0,0]],trailingBytes:[7,0]}};
  const api=createNativeFramePose({}, {getRawFrameNode:()=>node}),state={field50:1};
  api.apply("node",state,frame,{},2);assert.deepEqual(frame.field544.points[1],[25,30,40]);assert.equal(frame.field544.trailingBytes[1],7);
  projections[2]=100;api.apply("node",state,frame,{},2);assert.deepEqual(frame.field544.points[1],[30,30,40]);
});
