import test from 'node:test';
import assert from 'node:assert/strict';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_CIRCUS_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-circus-resource-inventory.js';
import {createNativeCircusResourcesFromPayload as fromPayload} from '../../web/petz/native-circus-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const {payload,create,deferred}=roomResourceFixture({room:'circus',inventory,label:'Native Circus resources',fromPayload});
test('Circus production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,8928160);
 assert.equal(provider.diagnostics().resources,56);
});

test('Circus resources retain canonical owners, exact packet bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,payload.modules[0].resources.reduce((total,row)=>total+row.size,0));assert.equal(first.diagnostics().resources,56);assert.equal(first.modules[0],again.modules[0]);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Circus rejects changed bytes, omitted resources and executable payloads before publishing owners',async()=>{
 for(const change of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.at(-1).encoded='AAAA'+p.modules[0].resources.at(-1).encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);
  await assert.rejects(create({payload:altered,moduleRegistry}),/Native Circus resources/);
  assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
