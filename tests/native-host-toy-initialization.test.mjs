import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
const name=Uint8Array.from([...Buffer.from('Milk Bottle'),0]);
test('Host toy limit preserves source comparison and captures count before callback',()=>{
 const host={flag109:1,field114:3};const api=createNativeHostToyInitialization({getNativeHostToyLimit:mode=>{assert.equal(mode,0);host.field114=99;return 3;}});
 assert.equal(api.initialize(host,name,0,{}),null);
});
test('toy load uses original path then reloads actor and parent tables around callbacks',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),first={},second={},parent={},changed={},toy={field0:first},host={flag109:0,field0:parent},point={field0:112,field4:315},calls=[];
 const world={getNativeHostToyInitializationScratch:(_host,n)=>heap.registerStackStorage(new Uint8Array(n).fill(0xa5)),loadNativeHostToyDownload:(type,path,selector)=>{assert.equal(type,2);assert.equal(selector,17);assert.equal(Buffer.from(path.subarray(0,path.indexOf(0))).toString(),'\\Resource\\Toyz\\Milk Bottle.toy');return toy;},castNativeHostToyDownload:(value,from,to)=>{assert.equal(from,'XDownload');assert.equal(to,'ToySprite');return value;},invokeNativeHostToyVirtual:(actor,table,slot,...args)=>{assert.equal(actor,toy);calls.push(slot);if(slot===0x2d8){assert.equal(table,first);assert.deepEqual(args,[1,0]);toy.field0=second;point.field0=400;host.field0=changed;}else{assert.equal(table,second);assert.equal(nativePoint(args[0]),true);assert.deepEqual(args.slice(1),[400,315]);}},invokeNativeHostToyParentVirtual:(owner,table,slot,value,zero)=>{assert.equal(owner,host);assert.equal(table,changed);assert.equal(slot,0x14);assert.equal(value,toy);assert.equal(zero,0);calls.push(slot);}};
 function nativePoint(value){return heap.bytes(value).length===8;}
 assert.equal(createNativeHostToyInitialization(world).initialize(host,name,17,point),toy);assert.deepEqual(calls,[0x2d8,0x38,0x14]);
});
test('null toy RTTI leaves parent untouched and returns native null',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});const world={getNativeHostToyInitializationScratch:(_h,n)=>heap.registerStackStorage(new Uint8Array(n)),loadNativeHostToyDownload:()=>null,castNativeHostToyDownload:value=>{assert.equal(value,null);return null;}};
 assert.equal(createNativeHostToyInitialization(world).initialize({flag109:0},name,0,{}),null);
});
