import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem,shareNativeEnvironmentResourceSnapshots} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeFamilyRoomResourcesFromPayload as fromPayload} from '../../web/petz/native-family-room-resources.js';
import {createFixedNativeResourceProvider} from '../../web/petz/native-fixed-resources.js';
import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-resource-inventory.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
const {payload,create,deferred}=roomResourceFixture({room:'family-room',inventory,label:'Native Family Room resources',fromPayload});
const sourceBytes=payload.modules.flatMap(row=>row.resources).reduce((sum,row)=>sum+row.size,0);
test('Family Room production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,15693582);
 assert.equal(provider.diagnostics().resources,45);
});
async function environmentBytes(){
 if(process.env.PETZ_VERIFY_RETAIL==='1'){
  const {gameFile}=await import('./game-files.mjs');
  return gameFile('Resource/Area/Family Room.env');
 }
 return Uint8Array.from(Buffer.concat(payload.modules[0].resources.map(row=>Buffer.from(row.encoded,'base64'))));
}
test('Family Room packet bytes share canonical module and leases across repeated provider loads',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,sourceBytes);assert.equal(first.diagnostics().resources,45);
 const module=first.modules[0],h=first.hostServices.findResource(module,'DAYTOCLOUDY','SPR'),lease=first.hostServices.loadResource(module,h);
 const again=await create({payload,moduleRegistry});assert.equal(again.modules[0],module);
 assert.equal(again.hostServices.findResource(module,'DAYTOCLOUDY','SPR'),h);
 assert.equal(again.hostServices.lockResource(lease).length,payload.modules[0].resources.find(row=>row.name==='DAYTOCLOUDY').size);again.hostServices.freeResource(lease);
 for(const row of payload.modules[0].resources){
  const resource=first.hostServices.findResource(module,row.name,row.type),load=first.hostServices.loadResource(module,resource);
  assert.deepEqual(Buffer.from(first.hostServices.lockResource(load)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(load);
 }
 assert.equal(first.diagnostics().outstandingLoads,0);
});
test('Family Room exact-row exception does not loosen default limits or accept altered inventory/code',async()=>{
 const ordinary=createFixedNativeResourceProvider({inventory,scope:payload.scope,label:'Default provider',endpoint:'/unused'});
 await assert.rejects(ordinary.fromPayload({payload:deferred}),/budget/);
 for(const mutate of [p=>p.modules[0].resources[0].type='CODE',p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.find(r=>r.name==='DAYTOCLOUDY').size++]){
  const p=structuredClone(payload);mutate(p);await assert.rejects(create({payload:p}),/Native Family Room resources/);
 }
});


test('verified Family Room resources share only private file snapshots; leases and later file writes stay isolated',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),provider=await create({payload,moduleRegistry});
 const original=await environmentBytes();
 const path='C:/Petz/Resource/Area/Family Room.env';
 const fs=createBrowserRuntimeFilesystem({files:[{path,bytes:original}],currentDirectory:'C:/Petz'});
 const h=provider.hostServices,module=provider.modules[0],resource=h.findResource(module,'DAYTOCLOUDY','SPR');
 const old=h.loadResource(module,resource),expected=h.lockResource(old).slice();
 original.fill(0);fs.fileBytes(path).fill(0);
 assert.deepEqual(await shareNativeEnvironmentResourceSnapshots(fs,moduleRegistry,'C:/Petz/Resource'),{modules:1,resources:45,bytes:sourceBytes});
 assert.equal(h.findResource(module,'DAYTOCLOUDY','SPR'),resource);
 assert.deepEqual(h.lockResource(old),expected);h.lockResource(old).fill(0);
 const verify=()=>{const lease=h.loadResource(module,resource);assert.deepEqual(h.lockResource(lease),expected);h.lockResource(lease).fill(1);h.freeResource(lease);};
 verify();fs.mountFile({path,bytes:new Uint8Array(original.length).fill(9)});verify();
 const output=fs.hostServices.fopen(path,'wb');fs.hostServices.fwrite(Uint8Array.of(4,5),1,2,output);fs.hostServices.fclose(output);verify();assert.deepEqual(fs.fileBytes(path),Uint8Array.of(4,5));
 assert.equal(fs.moveFile(path,'C:/Petz/Resource/Area/moved.env'),1);verify();fs.removeFile('C:/Petz/Resource/Area/moved.env');verify();
 h.freeResource(old);assert.equal(provider.diagnostics().outstandingLoads,0);
});

test('ENV sharing skips foreign filesystem and wrong original file without changing canonical resources',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),provider=await create({payload,moduleRegistry});
 assert.deepEqual(await shareNativeEnvironmentResourceSnapshots({},moduleRegistry,'C:/Petz/Resource'),{modules:0,resources:0,bytes:0});
 const bytes=await environmentBytes();bytes[0]^=1;
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Petz/Resource/Area/Family Room.env',bytes}],currentDirectory:'C:/Petz'});
 assert.deepEqual(await shareNativeEnvironmentResourceSnapshots(fs,moduleRegistry,'C:/Petz/Resource'),{modules:0,resources:0,bytes:0});
 const h=provider.hostServices,module=provider.modules[0],resource=h.findResource(module,'DAYTOCLOUDY','SPR'),lease=h.loadResource(module,resource);
 assert.deepEqual(Buffer.from(h.lockResource(lease)),Buffer.from(payload.modules[0].resources.find(r=>r.name==='DAYTOCLOUDY').encoded,'base64'));h.freeResource(lease);
});
