import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeAreaLookup} from '../../web/petz/native-area-lookup.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
test('translated lookup scans actual reference backing with exact case and null holes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(48),rows=nativeOberonSceneReferences(raw),wrong={field32a:'crib'},right={field32a:'Crib'};
 rows[0].fieldc=null;rows[1].fieldc=wrong;rows[2].fieldc=right;
 const shell={field378:1,field380:['NURSERY'],field374:['Crib']},api=createNativeAreaLookup({getShlGlobals:()=>shell});
 assert.equal(api.find({field34:raw,field38:3},new Uint8Array([110,117,114,115,101,114,121,0])),right);
 assert.equal(api.find({field34:raw,field38:2},'Nursery'),null);
 assert.equal(api.find({field34:null,field38:0},'Unknown'),null);
});
test('translation captures comparison callback but reloads arrays and count after it',()=>{
 const first={field32a:'Found'},shell={field378:2,field380:['a','b'],field374:['bad','Found']},calls=[],world={getShlGlobals:()=>shell};
 world.compareNativeAreaNames=(left,right)=>{calls.push(right);world.compareNativeAreaNames=()=>{throw Error('reloaded import');};if(right==='a'){shell.field380=['a','changed'];return 1;}return 0;};
 assert.equal(createNativeAreaLookup(world).find({field34:[{fieldc:first}],field38:1},'needle'),first);assert.deepEqual(calls,['a','changed']);
});
test('locale-sensitive comparison remains explicit and caller ANSI buffer is unchanged',()=>{
 const name=new Uint8Array([0xe9,0]),world={getShlGlobals:()=>({field378:1,field380:['E'],field374:['Crib']})};
 assert.throws(()=>createNativeAreaLookup(world).find({field38:0},name),/CRT ANSI locale/);assert.deepEqual([...name],[0xe9,0]);
});
// The port's TranslationKit shows the Snow Scene as "Snow" (port_translation_kit), so its Go To row asks for "SnowTrn".
test('with the Petz 4 rooms the Snow row finds the Snow Scene travel scene and the room keeps both names',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(32),rows=nativeOberonSceneReferences(raw);
 const travel={field32a:'Snow SceneTrn'},room={field32a:'Snow Scene'};rows[0].fieldc=travel;rows[1].fieldc=room;
 const shell={field378:1,field380:['Snow'],field374:['Snow Scene']},world={getShlGlobals:()=>shell,restoredRoomSet:{}},manager={field34:raw,field38:2};
 const api=createNativeAreaLookup(world);
 assert.equal(api.find(manager,'SnowTrn'),travel);assert.equal(api.find(manager,'Snow SceneTrn'),travel);
 assert.equal(api.find(manager,'Snow'),room);assert.equal(api.find(manager,'Snow Scene'),room);
 // The Petz 5 rooms have no travel scenes, so the row falls back to the room itself (409900).
 delete world.restoredRoomSet;assert.equal(api.find(manager,'SnowTrn'),null);assert.equal(api.find(manager,'Snow'),room);
});
