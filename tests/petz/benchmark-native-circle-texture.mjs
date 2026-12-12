import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeCircleTexture} from '../../web/petz/native-circle-texture.js';
import {texturePlacement} from '../../web/shared/texture-placement.js';
function fixture(width=32,height=64){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeCircleTextureStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),view=(raw,length,pointers=[])=>{const v=createNativeHeapRecordViews(heap,raw);for(const offset of pointers)v.pointers.add(offset);return v.record(0,length);};
 const s=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));s.field1c=300;
 const pixels=alloc(65536),texture=view(alloc(0x138),0x138,[0,0x134]),source=view(alloc(0x184),0x184),pen=view(alloc(64),64,[0x10,0x30]),angles=view(alloc(8),8),out=view(alloc(4),4),table={address:123};
 const period=size=>256%size===0&&256/size>=2?size*Math.trunc(256/size/2):128;
 source.field17c=period(width);source.field180=period(height);texture.field134=source;texture.field0=table;pen.field10=texture;pen.field30=angles;
 const calls=[];world.invokeNativeTextureSurfaceVirtual=(receiver,captured,slot,rect)=>{assert.equal(receiver,texture);assert.equal(captured,table);calls.push(slot);if(slot===4)return pixels;if(slot===0x10)return 256;if(slot===0xc){Object.assign(rect,{field0:0,field4:0,field8:256,fieldc:256});return rect;}assert.fail(`unexpected slot ${slot}`);};
 return {heap,world,alloc,view,s,pixels,texture,source,pen,angles,out,calls,api:createNativeCircleTexture(world)};
}
// Run after saving the unmodified module with its imports rewritten relative to local/.
// node tests/petz/benchmark-native-circle-texture.mjs [baseline-module-url]
const before=(await import(process.argv[2]??'../../local/native-circle-texture-before-cache.mjs')).createNativeCircleTexture;
const factories={before,after:createNativeCircleTexture}, fixtures={before:fixture(),after:fixture()}, rounds=[];
function run(name,count){const f=fixtures[name],factory=factories[name];let checksum=0;f.calls.length=0;const start=performance.now();
 for(let i=0;i<count;i++){f.pen.fieldc=i%8;f.angles.field0=i%2?300:-500;f.angles.field4=i%3?-257:380;const result=factory(f.world).prepare(f.s,f.pen,15+i%100,f.out);checksum=(checksum+(result.byteOffset-f.pixels.byteOffset)+f.angles.field0+f.angles.field4+f.out.field0)|0;}
 const ms=performance.now()-start;let trace=0;for(const slot of f.calls)trace=(Math.imul(trace,31)+slot)|0;assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});return{ms,checksum,trace,calls:f.calls.length};}
run('before',200);run('after',200);
for(let r=0;r<6;r++){const result={};for(const name of r%2?['after','before']:['before','after'])result[name]=run(name,1000);for(const key of['checksum','trace','calls'])assert.equal(result.after[key],result.before[key]);rounds.push(result);}
console.log(JSON.stringify({iterationsPerRound:1000,rounds},null,2));
