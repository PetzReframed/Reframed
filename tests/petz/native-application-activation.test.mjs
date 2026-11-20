import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationActivation} from '../../web/petz/native-application-activation.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.registerStaticStorage(new Uint8Array(0x200)),v=createNativeHeapRecordViews(heap,raw),options=v.record(0,0x200),shell={field2cc:null,flag28:0,flag3ee:1},events=[],world={global663238:null,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeSoundMixerGlobals:()=>({field662058:null})};
 return{heap,raw,options,shell,events,world,api:createNativeApplicationActivation(world)};
}
test('WM_ACTIVATEAPP default executes native activation and balances message stack',()=>{
 const f=setup(),app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));app.flag11=1;
 f.world.getNativeApplicationMessageStackBytes=n=>new Uint8Array(n);
 const api=createNativeApplicationMessages(f.world);
 assert.equal(api.dispatch(app,{},28,1,0),0);assert.equal(f.shell.flag28,1);
 assert.equal(api.dispatch(app,{},28,0,0),0);assert.equal(f.shell.flag28,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('device exact-one predicate differs from full DWORD shell activation and null device handle has no IO',()=>{
 for(const value of[0,1,2,256,-1]){
  const f=setup(),handle={},device={field0:handle};f.shell.field2cc=device;
  f.world.deviceIoControl=(...a)=>{f.events.push(a);return 1;};f.api.activate({},value);
  assert.deepEqual(f.events,[[handle,value===1?6:7,null,0,null,0,null,null]]);assert.equal(f.shell.flag28,value===0?0:1);
  device.field0=null;f.events.length=0;f.api.activate({},value);assert.deepEqual(f.events,[]);
 }
});
test('sound callback mutates live active flag before cursor branch; original argument still gates warnings',()=>{
 const f=setup();f.world.global663238={};f.world.nativeApplicationMessage48c840=value=>{assert.equal(value,1);f.shell.flag28=1;};
 f.world.resetNativeAlpoInputCursor=(...a)=>f.events.push(a);f.world.getNativeApplicationGlobals=()=>{throw Error('inactive warning read');};
 f.api.activate({},0);assert.deepEqual(f.events,[[f.world.global663238,0,0]]);
});
test('warning dialogs consume live flags before entry and retain actual option byte storage',()=>{
 const f=setup();f.options.flag168=1;f.options.flag169=1;
 f.world.nativeApplicationMessage401b40=(id,title,message,bytes,...tail)=>{
  assert.deepEqual(tail,[0,0,0,0]);f.events.push([id,title,message]);
  if(id===47){assert.equal(f.options.flag168,0);assert.equal(bytes.byteOffset,f.raw.byteOffset+0x16b);bytes[0]=9;f.options.flag169=0;f.options.flag16a=1;}
  else{assert.equal(f.options.flag16a,0);assert.equal(bytes.byteOffset,f.raw.byteOffset+0x173);bytes[0]=8;}
 };
 f.api.activate({},1);assert.deepEqual(f.events,[[47,0x159c,0x159d],[68,0x1588,0x15b2]]);assert.equal(f.raw[0x16b],9);assert.equal(f.raw[0x173],8);
});
test('device and warning failures preserve only completed native side effects',()=>{
 const f=setup(),failure=Object.assign(Error('device'),{nativeCode:7});f.shell.field2cc={field0:{}};f.world.deviceIoControl=()=>{throw failure;};
 assert.throws(()=>f.api.activate({},1),e=>e===failure);assert.equal(f.shell.flag28,0);
 f.shell.field2cc=null;f.options.flag168=1;f.options.flag169=1;f.world.nativeApplicationMessage401b40=()=>{throw failure;};
 assert.throws(()=>f.api.activate({},1),e=>e===failure);assert.equal(f.shell.flag28,1);assert.equal(f.options.flag168,0);assert.equal(f.options.flag169,1);
});
test('with no warning service the pending warnings are consumed and posted to the message loop, once',()=>{
 const f=setup(),hwnd={};f.shell.field540=hwnd;f.options.flag168=1;f.options.flag16a=1;f.world.postMessageA=(...a)=>{f.events.push(a);return 1;};
 f.api.activate({},1);assert.deepEqual(f.events,[[hwnd,0x862,0x84a50000,1],[hwnd,0x862,0x84a50000,3]]);assert.equal(f.options.flag168,0);assert.equal(f.options.flag16a,0);
 f.api.activate({},1);assert.equal(f.events.length,2,'a second activation does not show them again');
 f.options.flag169=1;f.api.activate({},0);assert.equal(f.events.length,2,'deactivation shows nothing');assert.equal(f.options.flag169,1);
 f.api.activate({},1);assert.deepEqual(f.events[2],[hwnd,0x862,0x84a50000,2]);
 // Without either route the explicit boundary remains.
 const bare=setup();bare.options.flag168=1;assert.throws(()=>bare.api.activate({},1),/requires nativeApplicationMessage401b40/);
});
