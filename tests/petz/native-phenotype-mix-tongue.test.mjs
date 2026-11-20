import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativePhenotypeMixTongue} from '../../web/petz/native-phenotype-mix-tongue.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';

function fixture() {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const lnz = () => createNativeLnzStorage(heap, heap.hostServices.allocateNativePetConstruction(0x1e274));
  const receiver = lnz(), source = lnz(), frames = [], calls = [];
  const world = {getNativePhenotypeMixTongueStackBytes: n => {assert.equal(n, 12); const bytes = new Uint8Array(n).fill(0xcd); frames.push(bytes); return bytes;}};
  const invoke = (r, table, slot, out, index, s) => {calls.push({r, table, slot, index, source:s}); out.field0 = 100 + index; out.flag4 = 7;};
  receiver.field0 = {address:0x5aa99c};
  return {heap, lnz, receiver, source, frames, calls, world, invoke};
}

test('tongue inheritance takes last color and first texture index, updating added rows and only matching line endpoints', () => {
  const f=fixture(), {receiver:r,source:s}=f;
  s.field8=4;s.field74.set([16,2,16,16]);s.fielddfd4.set([9,10,33,45]);s.field37cc=4;
  r.field8=2;r.fieldc=2;r.field74.set([16,2,16,16]);r.field37cc=0;
  r.fieldd7d4.fill(8);r.fieldf7d4.fill(55);r.field15110.fill(88);
  r.field37d4.set([0,2,0,0,0,8,10,11,-1,0, 2,3,0,0,0,8,244,12,1,0, 1,3,0,0,0,8,20,21,1,0, 0,3,0,0,0,8,13,244,1,0]);
  createNativePhenotypeMixTongue(f.world,f.invoke).mix(r,s);
  assert.deepEqual([...r.fieldd7d4.slice(0,4)],[45,8,45,45]);
  assert.deepEqual([...r.fieldf7d4.slice(0,4)],[-1,55,-1,-1]);
  assert.deepEqual(f.calls.map(c=>[c.slot,c.index,c.source===s]),[[0x4c,0,true],[0x4c,0,true],[0x4c,0,true]]);
  for(let row=0;row<2;row++)assert.deepEqual([r.field15110[row*14+4],r.field15110[row*14+7],r.field15110[row*14+12]], [45,-1,100]);
  assert.equal(r.field15110[3],88);
  assert.deepEqual([...r.field37d4.slice(5,9)],[-1,-1,-1,-1]);
  assert.deepEqual([...r.field37d4.slice(15,19)],[-1,244,45,1]);
  assert.deepEqual([...r.field37d4.slice(25,29)],[8,20,21,1]);
  assert.deepEqual([...r.field37d4.slice(35,39)],[-1,45,244,1]);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('no source tongue retains minus-one texture selection and falls back to color one', () => {
  for(const count of [0,2]){const f=fixture(),r=f.receiver,s=f.source;s.field8=count;r.field8=1;r.field74[0]=16;
    createNativePhenotypeMixTongue(f.world,f.invoke).mix(r,s);
    assert.equal(r.fieldd7d4[0],1);assert.equal(f.calls[0].index,-1);assert.equal(f.heap.stackDiagnostics().frames,0);}
});

test('negative last tongue color uses fallback while retaining the first matching index', () => {
  const f=fixture(),r=f.receiver,s=f.source;s.field8=3;s.field74.set([2,16,16]);s.fielddfd4.set([0,44,-1]);r.field8=1;r.field74[0]=16;
  createNativePhenotypeMixTongue(f.world,f.invoke).mix(r,s);
  assert.equal(r.fieldd7d4[0],1);assert.equal(f.calls[0].index,1);
});

test('texture callback mutations reload destination bounds, source argument and color locals', () => {
  const f=fixture(),r=f.receiver,s=f.source,next=f.lnz(),changedTable={address:17};
  s.field8=1;s.field74[0]=16;s.fielddfd4[0]=23;
  r.field8=1;r.field74.set([16,16]);next.field37cc=1;r.field37d4.set([0,1,0,0,0,9,10,11,1,0]);
  const calls=[];
  const invoke=(a,t,slot,out,index,source)=>{calls.push([t,source,index]);out.field0=21;
    if(calls.length===1){r.fieldc=1;r.field0=changedTable;const frame=f.frames[0];f.heap.writePointer(frame,8,next);new DataView(frame.buffer).setInt32(0,77,true);}};
  createNativePhenotypeMixTongue(f.world,invoke).mix(r,s);
  assert.deepEqual(calls.map(c=>[c[0].address,c[1]===s,c[2]]),[[0x5aa99c,true,0],[17,false,0]]);
  assert.deepEqual([...r.fieldd7d4.slice(0,2)],[77,77]);assert.equal(r.field37d4[6],77);
});

test('actual texture lookup cascade preserves flag-byte neighbors and requires its native frame provider', () => {
  const f=fixture(),r=f.receiver,s=f.source;s.field8=1;s.field74[0]=16;s.fielddfd4[0]=12;s.field8dc[0].flag4=9;r.field8=1;r.field74[0]=16;
  f.heap.bytes(r,0x8e1,3).fill(0xa5);
  s.field8dc[0].field0=-1;f.world.getNativePhenotypeTextureLookupStackBytes=n=>new Uint8Array(n);
  createNativePhenotypeMixHelpers(f.world).invoke(r,r.field0,0x80,s);
  assert.equal(r.field8dc[0].field0,-1);assert.equal(r.field8dc[0].flag4,9);
  assert.deepEqual([...f.heap.bytes(r,0x8e1,3)],[0xa5,0xa5,0xa5]);
  delete f.world.getNativePhenotypeTextureLookupStackBytes;
  assert.throws(()=>createNativePhenotypeMixHelpers(f.world).invoke(r,r.field0,0x80,s),/getNativePhenotypeTextureLookupStackBytes/);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:12});
});

test('native exceptions unwind automatic storage without rolling back earlier tongue writes', () => {
  const f=fixture(),r=f.receiver,s=f.source,error=Object.assign(new Error('native'),{nativeCode:7});s.field8=1;s.field74[0]=16;s.fielddfd4[0]=34;r.field8=2;r.field74.set([16,16]);
  let count=0;
  assert.throws(()=>createNativePhenotypeMixTongue(f.world,(...args)=>{if(++count===2)throw error;f.invoke(...args);}).mix(r,s),e=>e===error);
  assert.equal(r.fieldd7d4[0],34);assert.equal(r.fieldd7d4[1],0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('source counts precede local initialization and texture index precedes live table capture', () => {
  const f=fixture(),r=f.receiver,s=f.source,events=[];
  Object.defineProperty(s,'fieldc',{get(){events.push('extra');const d=new DataView(f.frames[0].buffer);assert.equal(d.getInt32(0,true),-842150451);d.setInt32(0,88,true);return 0;}});
  Object.defineProperty(s,'field8',{get(){events.push('base');assert.equal(new DataView(f.frames[0].buffer).getInt32(0,true),88);return 1;}});
  s.field74[0]=16;s.fielddfd4[0]=35;r.field8=1;r.field74[0]=16;
  Object.defineProperty(r,'field0',{get(){new DataView(f.frames[0].buffer).setInt32(4,91,true);return {address:0x5aa99c};}});
  createNativePhenotypeMixTongue(f.world,f.invoke).mix(r,s);
  assert.deepEqual(events,['extra','base']);assert.equal(f.calls[0].index,0);assert.equal(r.fieldd7d4[0],35);
});

test('line mode is captured before outline publication', () => {
  const f=fixture(),r=f.receiver,s=f.source;s.field37cc=1;r.field74.set([16,16]);
  const row=[0,1,0,0,0,8,10,11,-1,0];
  r.field37d4=new Proxy(row,{set(target,key,value){if(key==='5')target[8]=1;target[key]=value;return true;}});
  createNativePhenotypeMixTongue(f.world,f.invoke).mix(r,s);
  assert.deepEqual(row.slice(5,9),[-1,-1,-1,1]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
