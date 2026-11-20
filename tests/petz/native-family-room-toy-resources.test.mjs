import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNativeFamilyRoomToyPacket} from './native-family-room-toy-packet.js';
import {createNativeFamilyRoomToyResourcesFromPayload as create} from '../../web/petz/native-family-room-toy-resources.js';
import {createFixedNativeResourceProvider} from '../../web/petz/native-fixed-resources.js';
import {NATIVE_FAMILY_ROOM_TOY_COMMON_RESOURCE_INVENTORY as common} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const payload=loadNativeFamilyRoomToyPacket();
test('Family Room toys original bytes share canonical module and leases across repeated provider loads',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,47202388);assert.equal(first.diagnostics().resources,1514); //the Music Box dog BDT is 32 bytes longer as version 15
 const module=first.modules[0],h=first.hostServices.findResource(module,'CLOC_C1','SPR'),lease=first.hostServices.loadResource(module,h);
 const again=await create({payload,moduleRegistry});assert.equal(again.modules[0],module);
 assert.equal(again.hostServices.findResource(module,'CLOC_C1','SPR'),h);
 assert.equal(again.hostServices.lockResource(lease).length,116558);again.hostServices.freeResource(lease);
 for(let i=0;i<payload.modules.length;i++)for(const row of payload.modules[i].resources){
  const module=first.modules[i];
  const resource=first.hostServices.findResource(module,row.name,row.type),load=first.hostServices.loadResource(module,resource);
  assert.deepEqual(Buffer.from(first.hostServices.lockResource(load)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(load);
 }
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Family Room picture extends the canonical common owner without replacing existing resources or leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),last=payload.modules.length-1,row=payload.modules[last],prior=createFixedNativeResourceProvider({inventory:[{...common,resources:[]}],scope:'common-owner',label:'Common owner'}),existing=await prior.fromPayload({payload:{version:1,scope:'common-owner',modules:[{...row,resources:[]}]},moduleRegistry}),provider=await create({payload,moduleRegistry});
 assert.equal(provider.modules[last],existing.modules[0]);const h=existing.hostServices.findResource(existing.modules[0],'PICTURE','BMP'),load=existing.hostServices.loadResource(existing.modules[0],h);assert.deepEqual(Buffer.from(existing.hostServices.lockResource(load)),Buffer.from(row.resources[0].encoded,'base64'));existing.hostServices.freeResource(load);assert.equal(provider.diagnostics().outstandingLoads,0);
});
test('Family Room toys reject altered inventory, resource bounds and executable payloads',async()=>{
 for(const mutate of [p=>p.modules[0].resources[0].type='CODE',p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.find(r=>r.name==='CLOC_C1').size++]){
  const p=structuredClone(payload);mutate(p);await assert.rejects(create({payload:p}),/Native Family Room toys/);
 }
});
