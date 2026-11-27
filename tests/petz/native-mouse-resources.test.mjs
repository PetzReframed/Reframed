import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeMouseResourcesFromPayload as fromPayload} from '../../web/petz/native-mouse-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {playsceneWave} from './playscene-fixture.mjs';
import {NATIVE_MOUSE_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-mouse-resource-inventory.js';
const {payload,create,deferred}=roomResourceFixture({room:'mouse',inventory,label:'Native MouseSprite resources',fromPayload,
 resourceBytes:({type,name})=>type==='WAV'?playsceneWave({frames:name.length+1}):undefined});
test('production mouse provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,208326);
 assert.equal(provider.diagnostics().resources,39);
});
test('Mouse definitions, fourteen animation streams and sixteen sounds retain exact original owners and bytes',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.modules[1],b.modules[1]);
 assert.equal(a.diagnostics().sourceBytes,payload.modules.flatMap(module=>module.resources).reduce((sum,row)=>sum+row.size,0));assert.equal(a.diagnostics().resources,39);
 assert.equal(a.modules[0].container,'Petz 5 Rez.dll');assert.equal(a.modules[1].container,'Catz 5 Snd.dll');
 for(let i=0;i<2;i++)for(const row of payload.modules[i].resources){
  const h=a.hostServices.findResource(a.modules[i],row.name,row.type),l=a.hostServices.loadResource(a.modules[i],h);
  assert.deepEqual(Buffer.from(a.hostServices.lockResource(l)),Buffer.from(row.encoded,'base64'));a.hostServices.freeResource(l);
 }
 assert.equal(a.hostServices.findResource(a.modules[0],'ROACH','WAV'),null);
 assert.equal(a.diagnostics().outstandingLoads,0);
});

test('Mouse acquisition rejects changed resources before publishing any module',async()=>{
 const changed=structuredClone(payload),row=changed.modules[1].resources.at(-1),bytes=Buffer.from(row.encoded,'base64');bytes[bytes.length-1]^=1;row.encoded=bytes.toString('base64');
 const moduleRegistry=createNativeResourceModuleRegistry();await assert.rejects(create({payload:changed,moduleRegistry}),/SHA-256/);
 const valid=await create({payload,moduleRegistry});assert.equal(valid.diagnostics().resources,39);
});
