import {createNativeCaseToyFactory} from '../../web/petz/native-case-toy-factory.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeCaseToyResourcesFromPayload as fromPayload} from '../../web/petz/native-case-toy-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_CASE_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-case-toy-resource-inventory.js';
const {payload,create,deferred}=roomResourceFixture({room:'case-toy',scope:'case-toy-resources',inventory,label:'Native Case toys',fromPayload});
const sourceBytes=payload.modules.flatMap(module=>module.resources).reduce((sum,row)=>sum+row.size,0);
test('CaseToy production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,51707);
 assert.equal(provider.diagnostics().resources,34);
});
test('eight Case modules transport exact catalog/Away bytes with shared owners and balanced resource leases',async()=>{const moduleRegistry=createNativeResourceModuleRegistry(),provider=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});assert.equal(provider.diagnostics().sourceBytes,sourceBytes);assert.equal(provider.diagnostics().resources,34);for(let i=0;i<8;i++){assert.equal(provider.modules[i],again.modules[i]);for(const row of payload.modules[i].resources){const owner=provider.modules[i],h=provider.hostServices.findResource(owner,row.name,row.type),lease=provider.hostServices.loadResource(owner,h);assert.deepEqual(Buffer.from(provider.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));provider.hostServices.freeResource(lease);}}assert.equal(provider.diagnostics().outstandingLoads,0);});
test('Case provider rejects mutated original identity, missing rows and executable payload additions',async()=>{for(const mutate of [p=>p.modules[0].sha256='0'.repeat(64),p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ']){const bad=structuredClone(payload);mutate(bad);await assert.rejects(create({payload:bad}),/Native Case toys/);}});

test('catalog factory exposes only recovered exports, preserves version and rejects forged export identity or selector overflow',async()=>{const p=await fromPayload({payload:deferred}),api=createNativeCaseToyFactory({},null);for(const module of p.modules){assert.equal(api.getProcAddress(module,'GetSprite'),null);const version=api.getProcAddress(module,'GetDLLVersion');assert.equal(api.invokeExport(module,version),1140850692);assert.throws(()=>api.invokeExport(module,{...version}),/invokeUnknownNativeDownloadExport/);assert.throws(()=>api.invokeExport(module,api.getProcAddress(module,'GetFilmstrip'),{field308:5},null),/selector-table/);}});
