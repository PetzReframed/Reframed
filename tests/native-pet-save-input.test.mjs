import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetSaveInput} from '../web/native-pet-save-input.js';
test('saved input owns every original byte and preserves unread suffix independently of caller mutations',()=>{
 const source=Uint8Array.of(1,2,3,4),s=createNativePetSaveInput(source);source.fill(9);const out=new Uint8Array(2);s.read(out,2);
 assert.deepEqual([...out],[1,2]);assert.deepEqual([...s.copyRemaining()],[3,4]);const copy=s.copyOriginal();copy.fill(0);assert.deepEqual([...s.copyOriginal()],[1,2,3,4]);assert.equal(s.position,2);assert.equal(s.failed,false);
});
test('short stream read publishes partial bytes, preserves destination tail and leaves subsequent read untouched',()=>{
 const s=createNativePetSaveInput(Uint8Array.of(1,2)),out=new Uint8Array(4).fill(0xa5);s.read(out,4);assert.deepEqual([...out],[1,2,0xa5,0xa5]);assert.equal(s.failed,true);assert.equal(s.lastCount,2);assert.equal(s.position,2);out.fill(8);s.read(out,1);assert.deepEqual([...out],[8,8,8,8]);assert.equal(s.lastCount,0);
});
test('legacy get(streambuf,delimiter) consumes through failed output writes and leaves delimiter unread',()=>{const s=createNativePetSaveInput(Uint8Array.of(1,2,3,0,4)),seen=[];s.getInto(byte=>{seen.push(byte);return false;},0);assert.deepEqual(seen,[1,2,3]);assert.equal(s.position,3);assert.equal(s.lastCount,3);assert.equal(s.failed,true);assert.deepEqual([...s.copyRemaining()],[0,4]);});
