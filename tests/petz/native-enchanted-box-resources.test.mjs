import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeEnchantedBoxResourcesFromPayload as fromPayload,loadNativeEnchantedBoxResources as load} from '../../web/petz/native-enchanted-box-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
const {payload,create,deferred}=roomResourceFixture({room:'enchanted-box',scope:'enchanted-box-resources',inventory,label:'Native Enchanted Box resources',fromPayload});
const retail=process.env.PETZ_VERIFY_RETAIL==='1';
const sourceBytes=payload.modules.flatMap(module=>module.resources).reduce((sum,row)=>sum+row.size,0);
test('EnchantedBox production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,7914756);
 assert.equal(provider.diagnostics().resources,29);
});
test('Enchanted and Haunted Box data register exact resources with canonical handles and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,sourceBytes);assert.equal(first.diagnostics().resources,29);
 assert.deepEqual(payload.modules.map(m=>[m.container,m.resources.length,m.resources.reduce((n,r)=>n+r.size,0)]),[
  ['Toyz/Enchanted Box.toy',12,retail?4237046:48],['Toyz/Haunted Box.toy',17,retail?3677710:68]]);
 for(let i=0;i<payload.modules.length;i++){
  const module=first.modules[i];assert.equal(again.modules[i],module);
  for(const row of payload.modules[i].resources){const handle=first.hostServices.findResource(module,row.name,row.type);assert.equal(again.hostServices.findResource(module,row.name,row.type),handle);const lease=first.hostServices.loadResource(module,handle);assert.deepEqual(Buffer.from(first.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));again.hostServices.freeResource(lease);}
 }
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Enchanted Box provider rejects changed bytes and incomplete or executable-bearing packets before publishing modules',async()=>{
 for(const index of[0,1])for(const mutate of [p=>p.modules[index].resources.pop(),p=>p.modules[index].encoded='MZ',p=>p.modules[index].resources[0].type='CODE',p=>{const row=p.modules[index].resources[0],b=Buffer.from(row.encoded,'base64');b[0]^=1;row.encoded=b.toString('base64');}]){const changed=structuredClone(payload),moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics();mutate(changed);await assert.rejects(create({payload:changed,moduleRegistry}),/Native Enchanted Box resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);}
});

test('Enchanted Box loader uses its bounded data endpoint and forwards cancellation',async()=>{
 const controller=new AbortController();let requests=0;const provider=await load({signal:controller.signal,fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-enchanted-box-resources');assert.equal(options.signal,controller.signal);assert.equal(options.headers.Accept,'application/json');requests++;return{ok:true,json:async()=>retail?payload:deferred};}});assert.equal(requests,1);assert.equal(provider.modules[0].container,'Toyz/Enchanted Box.toy');controller.abort();await assert.rejects(load({signal:controller.signal,fetchImpl:()=>assert.fail('aborted request')}),{name:'AbortError'});
});
