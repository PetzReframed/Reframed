import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
test('saved input owns every original byte and preserves unread suffix independently of caller mutations',()=>{
 const source=Uint8Array.of(1,2,3,4),s=createNativePetSaveInput(source);source.fill(9);const out=new Uint8Array(2);s.read(out,2);
 assert.deepEqual([...out],[1,2]);assert.deepEqual([...s.copyRemaining()],[3,4]);const copy=s.copyOriginal();copy.fill(0);assert.deepEqual([...s.copyOriginal()],[1,2,3,4]);assert.equal(s.position,2);assert.equal(s.failed,false);
});
test('short stream read publishes partial bytes, preserves destination tail and leaves subsequent read untouched',()=>{
 const s=createNativePetSaveInput(Uint8Array.of(1,2)),out=new Uint8Array(4).fill(0xa5);s.read(out,4);assert.deepEqual([...out],[1,2,0xa5,0xa5]);assert.equal(s.failed,true);assert.equal(s.lastCount,2);assert.equal(s.position,2);out.fill(8);s.read(out,1);assert.deepEqual([...out],[8,8,8,8]);assert.equal(s.lastCount,0);
});
test('legacy get(streambuf,delimiter) consumes through failed output writes and leaves delimiter unread',()=>{const s=createNativePetSaveInput(Uint8Array.of(1,2,3,0,4)),seen=[];s.getInto(byte=>{seen.push(byte);return false;},0);assert.deepEqual(seen,[1,2,3]);assert.equal(s.position,3);assert.equal(s.lastCount,3);assert.equal(s.failed,true);assert.deepEqual([...s.copyRemaining()],[0,4]);});

// The saved-offspring recovery (native-petz-info-tail-reading.js) looks at the next record's marker without reading it.
test('peek copies the next bytes and leaves position, failure and the last count as they were',()=>{
 const s=createNativePetSaveInput(Uint8Array.of(1,2,3,4)),first=new Uint8Array(2);s.read(first,1);
 const out=new Uint8Array(4).fill(0xa5);assert.equal(s.peek(out,2),2);assert.deepEqual([...out],[2,3,0xa5,0xa5]);assert.equal(s.position,1);assert.equal(s.lastCount,1);assert.equal(s.failed,false);
 assert.equal(s.peek(out,4),3,'a short peek copies what there is');assert.deepEqual([...out],[2,3,4,0xa5]);assert.equal(s.failed,false);
 const again=new Uint8Array(3);s.read(again,3);assert.deepEqual([...again],[2,3,4]);
 s.read(again,1);assert.equal(s.failed,true);out.fill(0);assert.equal(s.peek(out,1),0,'a failed stream copies nothing');assert.deepEqual([...out],[0,0,0,0]);
 assert.throws(()=>s.peek(out,5),/bounded destination/);
 assert.deepEqual(Object.keys(nativePetSaveInputHostServices).sort(),['peekNativePetSaveStream','readNativePetSaveStream']);const t=createNativePetSaveInput(Uint8Array.of(7,8));assert.equal(nativePetSaveInputHostServices.peekNativePetSaveStream(t,out,2),2);assert.equal(t.position,0);
});
test('foreign subarray input and every exposed copy stay isolated',()=>{
 const backing=Uint8Array.of(9,1,2,0,3,9),source=backing.subarray(1,5),input=createNativePetSaveInput(source);
 backing.fill(8);input.copyRemaining().fill(7);input.copyOriginal().fill(6);
 assert.equal(input.get(),1);const seen=[];input.getInto(value=>{seen.push(value);return true;},0);
 assert.deepEqual(seen,[2]);assert.equal(input.get(),0);assert.equal(input.get(),3);
 assert.deepEqual([...input.copyOriginal()],[1,2,0,3]);assert.equal(input.get(),-1);assert.equal(input.failed,true);
});
