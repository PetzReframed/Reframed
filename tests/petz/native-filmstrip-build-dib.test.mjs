import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripBuildDib} from '../../web/petz/native-filmstrip-build-dib.js';

test('Filmstrip DIB checks the live row view and leaves completed rows in place on a short source',()=>{
 const rows=[[1,2,3,4,5,6,7,8,9],[11,12,13,14,15,16,17,18,19]];
 const input=dib(3,2,rows),original=input.buffer,changed=input.slice();
 changed.fill(90,52);
 let reads=0;
 Object.defineProperty(input,'buffer',{get(){return ++reads<3?original:changed.buffer;}});
 const api=createNativeFilmstripBuildDib({globalLock:h=>h,allocateNativePetConstruction:n=>new Uint8Array(n)});
 const record={fieldc:null};
 assert.equal(api.load(record,input),true);assert.equal(reads,3);
 // Dwords read through the new DataView and the byte tail still reads the typed array itself.
 assert.deepEqual([...record.fieldc],[...rows[0],...Array(8).fill(90),19]);
 const partial={fieldc:null};
 assert.throws(()=>api.load(partial,new Uint8Array(original,0,56)),/original byte span/);
 assert.deepEqual([...partial.fieldc],[...rows[0],...Array(9).fill(0)]);
 assert.equal(partial.field20,0);
});

test('padded Filmstrip DIB rows reuse the locked source and packed destination views',()=>{
 const rows=Array.from({length:18},(_,y)=>Array.from({length:9},(_,x)=>10*y+x));
 const input=dib(3,rows.length,rows),source=new Uint8Array(input.length+6).subarray(3,3+input.length);
 source.set(input);
 const backing=new Uint8Array(rows.length*9+4).fill(248),target=backing.subarray(2,-2);
 const api=createNativeFilmstripBuildDib({globalLock:h=>h,allocateNativePetConstruction:n=>{assert.equal(n,target.length);return target;}});
 const record={fieldc:null},Original=globalThis.DataView;let views=0;
 try{
  globalThis.DataView=new Proxy(Original,{construct(type,args,ctor){
   if(args[0]===source.buffer||args[0]===backing.buffer)views++;
   return Reflect.construct(type,args,ctor);
  }});
  assert.equal(api.load(record,source),true);
 }finally{globalThis.DataView=Original;}
 assert.equal(record.fieldc,target);assert.deepEqual([...backing],[248,248,...rows.flat(),248,248]);
 assert.equal(views,2,'one header/source view and one destination view for the entire locked DIB');
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},strip=createNativeFilmstripLoading(world).construct(world.allocateNativePetConstruction(0x150),null),locks=[];world.globalLock=h=>{locks.push(h);return h;};return{heap,world,strip,locks,api:createNativeFilmstripBuildDib(world)};}
function dib(width,height,rows){const stride=(width*3+3)&~3,raw=new Uint8Array(40+stride*Math.abs(height)),v=new DataView(raw.buffer);v.setUint32(0,40,true);v.setInt32(4,width,true);v.setInt32(8,height,true);v.setUint16(14,24,true);rows.forEach((r,i)=>raw.set(r,40+i*stride));return raw;}
test('BuildFromDib copies padded original rows, reverses requested rows and retains global lock',()=>{const f=fixture(),input=dib(1,2,[[1,2,3],[4,5,6]]);assert.equal(f.api.build(f.strip,input,1),true);assert.deepEqual([...f.heap.bytes(f.strip.field11c.fieldc)],[4,5,6,1,2,3]);assert.equal(f.strip.fieldc,2);assert.equal(f.strip.field11c.field20,1);assert.deepEqual(f.locks,[input]);input.fill(0);assert.deepEqual([...f.heap.bytes(f.strip.field11c.fieldc)],[4,5,6,1,2,3]);});
test('null DIB resets previous pixels and bookkeeping without allocating or locking',()=>{const f=fixture();f.api.build(f.strip,dib(4,-1,[Array.from({length:12},(_,i)=>i)]),0);const old=f.strip.field11c.fieldc;assert.equal(f.api.build(f.strip,null,1),false);assert.equal(f.strip.fieldc,0);assert.equal(f.strip.field11c.fieldc,null);assert.throws(()=>f.heap.bytes(old));assert.equal(f.locks.length,1);});
test('shared sprite deletion finishes before the replacement DIB is locked',()=>{const f=fixture(),one=f.world.allocateNativePetConstruction(4),two=f.world.allocateNativePetConstruction(4),shared={field0:1,field84:[one,two],field88:2},order=[];f.strip.field148=shared;f.world.destroyNativeBitmapSpriteData=p=>{order.push(p);if(p===one)shared.field88=1;};const lock=f.world.globalLock;f.world.globalLock=h=>{assert.deepEqual(order,[one]);assert.equal(shared.field88,0);assert.equal(f.strip.field148,null);return lock(h);};f.api.build(f.strip,dib(1,1,[[1,2,3]]),0);assert.throws(()=>f.heap.bytes(one));assert.equal(f.heap.bytes(two).length,4);});
