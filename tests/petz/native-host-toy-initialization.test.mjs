import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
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

test('owned Host automatic storage is retired on null load/native failure but retained for diagnostic failures',()=>{for(const kind of ['null','native','host']){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),host=heap.registerStaticStorage(new Uint8Array(16));host.flag109=0;const error=Object.assign(Error('load'),kind==='native'?{nativeCode:4}:{}),world={getNativeHostToyInitializationScratch:(_h,n)=>new Uint8Array(n),loadNativeHostToyDownload:()=>{if(kind!=='null')throw error;return null;}};if(kind==='null')assert.equal(createNativeHostToyInitialization(world).initialize(host,name,0,{}),null);else assert.throws(()=>createNativeHostToyInitialization(world).initialize(host,name,0,{}),e=>e===error);assert.equal(heap.stackDiagnostics().frames,kind==='host'?1:0);}});

test('canonical original Family toy root satisfies download RTTI without a cast override',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},toy=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[2]),host=heap.registerStaticStorage(new Uint8Array(16)),calls=[];host.flag109=0;Object.assign(world,{getNativeHostToyInitializationScratch:(_h,n)=>new Uint8Array(n),loadNativeHostToyDownload:()=>toy,invokeNativeHostToyVirtual:(_a,_t,slot)=>calls.push(slot),invokeNativeHostToyParentVirtual:()=>calls.push('parent')});assert.equal(createNativeHostToyInitialization(world).initialize(host,name,0,{field0:1,field4:2}),toy);assert.deepEqual(calls,[0x2d8,0x38,'parent']);assert.equal(heap.stackDiagnostics().frames,0);});
