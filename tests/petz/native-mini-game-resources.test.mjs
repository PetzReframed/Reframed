import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeMiniGameResourcesFromPayload as fromPayload} from '../../web/petz/native-mini-game-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_MINI_GAME_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-mini-game-resource-inventory.js';
import {authoredNativeFilmstrip} from './authored-native-filmstrip.js';
function resourceBytes({type,name}){
 if(type==='SPR')return authoredNativeFilmstrip(name);
}
const {payload,create,deferred}=roomResourceFixture({room:'mini-game',scope:'mini-game-common-resources',inventory,label:'Native MiniGame resources',fromPayload,resourceBytes});
test('Mini-game production provider accepts the complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.modules[0].container,'Petz 5 Rez.dll');
 assert.equal(provider.diagnostics().resources,15);
 assert.equal(provider.diagnostics().sourceBytes,24120470);
});
test('shared mini-game data retains canonical Rez ownership and exact bytes across independent providers',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});assert.equal(first.modules[0],again.modules[0]);assert.equal(first.diagnostics().resources,15);assert.equal(first.diagnostics().sourceBytes,payload.modules[0].resources.reduce((sum,row)=>sum+row.size,0));
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('mini-game provider rejects missing, duplicate, corrupt and executable payloads before committing any owner',async()=>{
 for(const change of[p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.push(p.modules[0].resources[0]),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered,moduleRegistry}),/Native MiniGame resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
