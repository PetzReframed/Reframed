import test from 'node:test';
import assert from 'node:assert/strict';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_NURSERY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-nursery-resource-inventory.js';
import {createNativeNurseryResourcesFromPayload as fromPayload,loadNativeNurseryResources as load} from '../../web/petz/native-nursery-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const {payload,create,deferred}=roomResourceFixture({room:'nursery',inventory,label:'Native Nursery resources',fromPayload});
test('Nursery production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,9128470);
 assert.equal(provider.diagnostics().resources,35);
});

test('Nursery data registers resources with shared canonical handles and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry});assert.equal(first.diagnostics().sourceBytes,payload.modules[0].resources.reduce((total,row)=>total+row.size,0));assert.equal(first.diagnostics().resources,35);const module=first.modules[0],again=await create({payload,moduleRegistry});assert.equal(again.modules[0],module);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(module,row.name,row.type);assert.equal(again.hostServices.findResource(module,row.name,row.type),handle);const lease=first.hostServices.loadResource(module,handle);assert.deepEqual(Buffer.from(first.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));again.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Nursery provider rejects changed bytes and incomplete or executable-bearing packets before publishing modules',async()=>{
 for(const mutate of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].type='CODE',p=>{const row=p.modules[0].resources[0],b=Buffer.from(row.encoded,'base64');b[0]^=1;row.encoded=b.toString('base64');}]){const changed=structuredClone(payload),moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics();mutate(changed);await assert.rejects(create({payload:changed,moduleRegistry}),/Native Nursery resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);}
});

test('Nursery loader uses its bounded data endpoint and forwards cancellation',async()=>{
 const controller=new AbortController();let requests=0;const provider=await load({signal:controller.signal,fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-nursery-resources');assert.equal(options.signal,controller.signal);assert.equal(options.headers.Accept,'application/json');requests++;return{ok:true,json:async()=>process.env.PETZ_VERIFY_RETAIL==='1'?payload:deferred};}});assert.equal(requests,1);assert.equal(provider.modules[0].container,'Area/Nursery.env');controller.abort();await assert.rejects(load({signal:controller.signal,fetchImpl:()=>assert.fail('aborted request')}),{name:'AbortError'});
});
