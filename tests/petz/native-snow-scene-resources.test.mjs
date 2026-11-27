import test from 'node:test';
import assert from 'node:assert/strict';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_SNOW_SCENE_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-snow-scene-resource-inventory.js';
import {createNativeSnowSceneResourcesFromPayload as fromPayload} from '../../web/petz/native-snow-scene-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const {payload,create,deferred}=roomResourceFixture({room:'snow-scene',inventory,label:'Native Snow Scene resources',fromPayload});
test('Snow Scene production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,9446494);
 assert.equal(provider.diagnostics().resources,36);
});
test('Snow Scene resources preserve canonical module, handles, bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,payload.modules[0].resources.reduce((total,row)=>total+row.size,0));assert.equal(first.diagnostics().resources,36);assert.equal(first.modules[0],again.modules[0]);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});
test('Snow Scene provider rejects modified resource bytes, omitted inventory and executable payloads',async()=>{
 for(const change of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){const altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered}),/Native Snow Scene resources/);}
});

