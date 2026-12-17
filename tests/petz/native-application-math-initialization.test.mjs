import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {python} from './game-files.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {NativeRandom} from '../../web/petz/goal-selection.js';import {createNativeApplicationMathGlobals,createNativeApplicationMathInitialization} from '../../web/petz/native-application-math-initialization.js';
test('original timer quotient reseeds shared CRT and publishes centered aliases after all257 entries',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),random=new NativeRandom(1),world={...createNativeApplicationMathGlobals(heap),timeGetTime:()=>0xffffffff,srand:seed=>random.reseed(seed)};createNativeApplicationMathInitialization(world).initialize();assert.equal(random.state,252645135);const cos=new DataView(heap.bytes(world.global669274).buffer),sin=new DataView(heap.bytes(world.global668e70).buffer);assert.deepEqual([0,64,128,192,256].map(i=>cos.getInt32(i*4,true)),[-256,0,256,0,-256]);assert.deepEqual([0,64,128,192,256].map(i=>sin.getInt32(i*4,true)),[0,-256,0,256,0]);assert.equal(new DataView(world.global669690.buffer,world.global669690.byteOffset).getInt32(0,true),256);const previous=world.global6696b0[4];world.global6696b0[4]=77;assert.equal(heap.bytes(world.global668e70)[516],77);world.global6696b0[4]=previous;for(let i=0;i<=256;i++){assert.equal(cos.getInt32(i*4,true),cos.getInt32((256-i)*4,true));assert.equal(sin.getInt32(i*4,true),-sin.getInt32((256-i)*4,true)||0);}});
test('seed callback can replace original table owners before stores and failure leaves aliases unpublished',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...createNativeApplicationMathGlobals(heap),timeGetTime:()=>34};const old=world.global669274;world.srand=seed=>{assert.equal(seed,2);world.global669274=heap.registerStaticStorage(new Uint8Array(1028));};createNativeApplicationMathInitialization(world).initialize();assert.ok(heap.bytes(old).every(x=>x===0));assert.notEqual(world.global669690.buffer,heap.bytes(old).buffer);const error=Object.assign(Error('native'),{nativeCode:1}),other={...createNativeApplicationMathGlobals(heap),timeGetTime:()=>0,srand:()=>{throw error;}};assert.throws(()=>createNativeApplicationMathInitialization(other).initialize(),e=>e===error);assert.equal(other.global669690,null);});

// native_application_math_oracle.py evaluates the installed constants with
// x87 FSIN/FCOS. Hash 257 pairs in angle order, cosine then sine, as signed
// little-endian 32-bit words. The reference is independent of the port.
const expectedDigest='b2ffedeea0850c11e298bb5f65ee32d6f105c45cfef109eb15584b9336786e5f';
function digest(rows){
 const bytes=Buffer.alloc(rows.length*8);
 rows.forEach(([cos,sin],i)=>{bytes.writeInt32LE(cos,i*8);bytes.writeInt32LE(sin,i*8+4);});
 return createHash('sha256').update(bytes).digest('hex');
}
function table(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...createNativeApplicationMathGlobals(heap),timeGetTime:()=>0,srand:()=>{}};
 createNativeApplicationMathInitialization(world).initialize();
 const c=new DataView(heap.bytes(world.global669274).buffer),s=new DataView(heap.bytes(world.global668e70).buffer);
 return Array.from({length:257},(_,i)=>[c.getInt32(i*4,true),s.getInt32(i*4,true)]);
}
test('all 514 table words match the recorded Windows x87 results',()=>{
 assert.equal(digest(table()),expectedDigest);
});
test('installed constants reproduce the recorded results with Windows x87 FSIN/FCOS',{
 skip:process.platform!=='win32'||process.arch!=='x64'?'Requires Windows x64':!process.env.PETZ_GAME_DIR&&'Set PETZ_GAME_DIR to remeasure the reference.'
},()=>{
 const result=spawnSync(python,['tests/petz/native_application_math_oracle.py'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||String(result.error));
 const expected=JSON.parse(result.stdout);
 assert.equal(digest(expected),expectedDigest);
 assert.deepEqual(table(),expected);
});
