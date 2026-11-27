import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeWildWestResourcesFromPayload as fromPayload} from '../../web/petz/native-wild-west-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {NATIVE_WILD_WEST_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-wild-west-resource-inventory.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
const {payload,create,deferred}=roomResourceFixture({room:'wild-west',inventory,label:'Native Wild West resources',fromPayload});
const sourceBytes=payload.modules.flatMap(row=>row.resources).reduce((sum,row)=>sum+row.size,0);
test('Wild West production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,16632441);
 assert.equal(provider.diagnostics().resources,83);
});

test('Wild West data keeps canonical module owners, exact packet bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,sourceBytes);assert.equal(first.diagnostics().resources,83);assert.equal(first.modules[0],again.modules[0]);
 for(const [i,module]of payload.modules.entries())for(const row of module.resources){const handle=first.hostServices.findResource(first.modules[i],row.name,row.type),lease=again.hostServices.loadResource(again.modules[i],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Wild West rejects omitted, duplicate or changed data and executable payloads before publication',async()=>{
 for(const change of[p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.push(p.modules[0].resources[0]),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.at(-1).encoded='AAAA'+p.modules[0].resources.at(-1).encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);
  await assert.rejects(create({payload:altered,moduleRegistry}),/Native Wild West resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
