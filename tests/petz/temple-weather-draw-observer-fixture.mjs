import assert from 'node:assert/strict';
import {nativeFrameActorDrawingFactory} from '../../web/petz/native-world-frame-actor-drawing.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {NATIVE_ASIAN_TEMPLE_MODULE_SHA256} from '../../web/petz/native-asian-temple-construction.js';
import {nativeAsianTemplePropTables} from '../../web/petz/native-asian-temple-props.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
export async function check(observedModule,observedFactoryModule){
 const table=nativeAsianTemplePropTables({container:'Area/AsianTemple.env',sha256:NATIVE_ASIAN_TEMPLE_MODULE_SHA256}).weather;
 assert.equal(nativeFrameActorDrawingFactory(table),createNativeKitchenPropPhases);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x3c94),'alpo'),s=actor.execution;
 s.field0=table;Object.defineProperty(s,'flag3c60',{configurable:true,writable:true,value:1});
 const film={fieldc:1,field112:7,field10:new TextEncoder().encode('TempleSnowcloudy\0')};s.field3c24=film;
 const rect={field0:1,field4:2,field8:3,fieldc:4},destination={},calls=[];
 const world={getShlGlobals:()=>({field368:12}),drawNativeBitmap(...args){calls.push(args);return 17;}};
 assert.equal(nativeFrameActorDrawingFactory(table)(world).invoke(actor,table,0x74,rect,rect,destination,0),17);
 assert.deepEqual(calls,[[film,7,destination,rect,rect,253]]);
 s.flag3c60=0;assert.equal(createNativeKitchenPropPhases(world).invoke(actor,table,0x74,rect,rect,destination,0),undefined);assert.equal(calls.length,1);s.flag3c60=1;
 const {nativeFrameActorDrawingFactory:observedFactory}=await import(observedFactoryModule);globalThis.__templeWeatherDraws=[];
 const drawing=observedFactory(table)(world);
 assert.equal(drawing.invoke(actor,table,0x74,rect,rect,destination,0),17);
 assert.deepEqual(calls[1],calls[0]);assert.equal(globalThis.__templeWeatherDraws.length,1);assert.equal(globalThis.__templeWeatherDraws[0].frame,7);
 s.flag3c60=0;drawing.invoke(actor,table,0x74,rect,rect,destination,0);assert.equal(calls.length,2);assert.equal(globalThis.__templeWeatherDraws.length,1);s.flag3c60=1;
 const error=Error('draw fault');world.drawNativeBitmap=()=>{throw error;};assert.throws(()=>drawing.invoke(actor,table,0x74,rect,rect,destination,0),e=>e===error);assert.equal(globalThis.__templeWeatherDraws.length,1);
}
