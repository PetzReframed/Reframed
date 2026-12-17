import test from 'node:test';
import assert from 'node:assert/strict';
import {loadShip,shipSource} from './south-seas-ship-fixture.mjs';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

// This is resource inspection, not selected-group gameplay evidence.
test('original PirateShip film exposes the three lifecycle groups and their actual endpoint geometry',shipSource,context=>{
 const {heap,world,film}=loadShip();
 const frames=createNativeFilmstripFrames(world),shared=film.field148,groups=heap.pointerWords(shared.field84).slice(0,shared.field88).map(row=>({name:String.fromCharCode(...row.field10.subarray(0,row.field10.indexOf(0))),first:row.field14,count:row.field1c}));
 const selected=['OnscreenA','WaitA','OffscreenA'].map(name=>{const row=groups.find(row=>row.name===name);assert.ok(row,name);const rect=index=>{const out={};frames.rectangle(film,out,index);return [out.field0,out.field4,out.field8,out.fieldc];};return{...row,startRect:rect(row.first),endRect:rect(row.first+row.count-1)};});
 const visible=Array.from({length:101},(_,i)=>i).filter(i=>{const r=frames.rectangle(film,{},i);return r.field8>r.field0&&r.fieldc>r.field4;});assert.deepEqual(visible,Array.from({length:78},(_,i)=>i+16));context.diagnostic('Original visible frame range16..93;0..15 and94..100 are blank.');context.diagnostic(JSON.stringify(selected));assert.deepEqual(selected,[{name:'OnscreenA',first:0,count:51,startRect:[0,0,0,0],endRect:[209,20,308,145]},{name:'WaitA',first:51,count:10,startRect:[214,20,310,145],endRect:[215,20,311,145]},{name:'OffscreenA',first:61,count:40,startRect:[215,20,311,145],endRect:[0,0,0,0]}]);assert.equal(heap.stackDiagnostics().frames,0);
});
