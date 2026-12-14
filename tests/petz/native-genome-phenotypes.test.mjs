import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
import { createNativePhenotypeMixHelpers } from '../../web/petz/native-phenotype-mix-helpers.js';
import { nativeLnzFurAllocationView } from '../../web/petz/native-lnz-fur-storage.js';
import { createNativeGenomePhenotypes, initializeNativeGenomePhenotypeTables, NATIVE_GENOME_PALETTE_CANDIDATES } from '../../web/petz/native-genome-phenotypes.js';
function fixture() {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
  const palette=new Uint8Array(1024); for(let i=0;i<256;i++) palette.set([i,i,i,255],i*4);
  const world={...heap.hostServices,getNativeBitmapDibPalette:()=>palette,nextRandom:()=>0};
  const raw=world.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(heap,raw);
  lnz.field3214=0;lnz.field8a8=3;lnz.fielde7d4[3]=22;lnz.field35c4=35;
  const makeFur=()=>{const raw=world.allocateNativePetConstruction(0xb0),view=nativeLnzFurAllocationView(raw,'fur');view.field0=lnz;view.field4.fill(-1);lnz.field3214=raw;return view;};
  return {heap,world,raw,lnz,palette,makeFur,api:createNativeGenomePhenotypes(world)};
}
test('actual candidate indices, first ties, and initial zero still scan the complete palette list',()=>{
  const f=fixture();assert.equal(f.api.map(12,f.raw),3);assert.equal(f.api.map(13,f.lnz),6);
  f.palette.fill(0);let calls=0;f.world.getNativeBitmapDibPalette=()=>{calls++;return f.palette;};
  assert.equal(f.api.map(12,f.lnz),0);assert.equal(calls,93);
  calls=0;assert.equal(f.api.map(13,f.lnz),0);assert.equal(calls,18);
  assert.equal(NATIVE_GENOME_PALETTE_CANDIDATES[0].length,93);
});
test('Change eyelid genes reads existing carriers and maps new colours through the same reversible table',()=>{
  const f=fixture(),mix=createNativePhenotypeMixHelpers(f.world);
  for(const [index,original,alternate] of [[5,30,115],[11,91,45],[6,35,35]]){
    const carrier=Object.freeze({field34:index,field30:84});
    for(const enabled of [false,true,false]){
      f.world.nativeHexOptions={tweakEyelidColors:enabled};
      const color=enabled?alternate:original;
      assert.equal(mix.getInt(carrier,13),color);
      f.lnz.field35c4=color;
      assert.equal(f.api.map(13,f.lnz),index);
      assert.equal(mix.getInt(carrier,12),91);
    }
  }
});
test('fur mapping uses owner LnZ, initialized inverse mapping, and modifier defaults',()=>{
  const f=fixture();assert.equal(f.api.map(14,f.lnz),0);assert.equal(f.api.map(19,f.lnz),100);assert.equal(f.api.map(20,f.lnz),100);
  const fur=f.makeFur();fur.field4[0]=7;fur.field8c=-42;fur.field90=181;
  for(const [color,result] of [[244,2],[95,6],[115,8],[149,0],[70,0],[9,0]]) {
    f.lnz.fielddfd4[7]=color;assert.equal(f.api.map(14,f.raw),result);
  }
  assert.equal(f.api.map(19,f.raw),-42);assert.equal(f.api.map(20,f.raw),181);
  const tables=f.world.allocateNativePetConstruction(0x78);initializeNativeGenomePhenotypeTables(tables);
  assert.ok(tables.slice(0x74).every(x=>x===0xa5));
  f.world.nativeGenomePhenotypeTables=tables;new DataView(tables.buffer).setInt32(0x28,73,true);
  f.lnz.fielddfd4[7]=9;assert.equal(f.api.map(14,f.raw),73);
});
test('fallback temporary vector writes only actual candidates, draws for14..17, and reloads after free',()=>{
  const f=fixture(),fur=f.makeFur();fur.field4[2]=2;fur.field4[6]=3;f.lnz.fielddfd4[2]=20;f.lnz.fielddfd4[3]=110;
  const free=f.world.freeNativePetConstruction;let captured,draws=0;
  f.world.nextRandom=()=>{draws++;return 4;};
  f.world.freeNativePetConstruction=raw=>{captured=[...new Int32Array(raw.buffer,raw.byteOffset,5)];f.lnz.fielddfd4[3]=120;free(raw);};
  assert.equal(f.api.map(14,f.raw),9);assert.equal(draws,1);assert.deepEqual(captured,[1,3,0xa5a5a5a5|0,0xa5a5a5a5|0,0xa5a5a5a5|0]);
  assert.equal(f.api.map(18,f.raw),1);assert.equal(draws,1);
});
test('fallback without candidates allocates/frees but consumes no RNG; single candidate still draws',()=>{
  const f=fixture(),fur=f.makeFur();let draws=0,freed=0;const free=f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction=raw=>{freed++;free(raw);};f.world.nextRandom=()=>{draws++;return 0;};
  assert.equal(f.api.map(14,f.raw),0);assert.equal(freed,1);assert.equal(draws,0);
  fur.field4[2]=1;f.lnz.fielddfd4[1]=244;assert.equal(f.api.map(14,f.raw),2);assert.equal(draws,1);
});
test('native exception frees completed temporary vector, host contract errors retain failure prefix',()=>{
  for(const native of [false,true]) {
    const f=fixture(),fur=f.makeFur();fur.field4[2]=1;const error=new Error('draw failed');if(native)error.nativeCode=7;
    let freed=0;const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=raw=>{freed++;free(raw);};f.world.nextRandom=()=>{throw error;};
    assert.throws(()=>f.api.map(14,f.raw),e=>e===error);assert.equal(freed,Number(native));
  }
});
test('signed overflow and truncation are native, unhandled indices never dereference LnZ',()=>{
  const f=fixture();f.lnz.field118e8=-5;f.lnz.field118e4=0;assert.equal(f.api.map(23,f.raw),-2);
  f.lnz.field118e8=0x7fffffff;f.lnz.field118e4=1;assert.equal(f.api.map(23,f.raw),-1073741824);
  f.lnz.field118d8=-132;assert.equal(f.api.map(24,f.raw),-132);
  for(const index of [-1,0,11,21,22,25])assert.equal(f.api.map(index,null),0);
});
