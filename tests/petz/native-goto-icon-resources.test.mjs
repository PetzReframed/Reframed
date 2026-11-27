import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGotoIconResourcesFromPayload as fromPayload} from '../../web/petz/native-goto-icon-resources.js';
import {createNativeResourceModuleRegistry,validateNativeResourceBitmap} from '../../web/petz/native-texture-resources.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_GOTO_ICON_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-goto-icon-resource-inventory.js';
import {NATIVE_MINI_GAME_RESOURCE_INVENTORY as miniGames} from '../../web/petz/native-mini-game-resource-inventory.js';
import {createNativeMiniGameResourcesFromPayload} from '../../web/petz/native-mini-game-resources.js';
import {CHECK_PALETTE,paletteBitmap} from './custom-breed-fixture.mjs';
function resourceBytes({name}){
 const index=inventory[0].resources.findIndex(row=>row.name===name);
 return paletteBitmap(CHECK_PALETTE,{width:8+index,height:8});
}
const {payload,create,deferred}=roomResourceFixture({room:'goto-icon',scope:'goto-icon-resources',inventory,label:'Native Goto icons',fromPayload,resourceBytes});
test('Go To icon production provider accepts the complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.modules[0].container,'Petz 5 Rez.dll');
 assert.equal(provider.diagnostics().resources,8);
});
test('Go To icons and mini-games share the base module in either registration order',async()=>{
 const gamePacket={version:1,scope:'mini-game-common-resources',modules:miniGames.map(module=>({...module,
  resources:module.resources.map(row=>({...row,encoded:null}))}))};
 const readers=[registry=>fromPayload({payload:deferred,moduleRegistry:registry}),
  registry=>createNativeMiniGameResourcesFromPayload({payload:gamePacket,moduleRegistry:registry})];
 const examples=[inventory[0].resources[0],miniGames[0].resources[0]];
 for(const firstIndex of [0,1]){
  const registry=createNativeResourceModuleRegistry(),first=await readers[firstIndex](registry);
  const owner=first.modules[0],{name,type}=examples[firstIndex],h=first.hostServices.findResource(owner,name,type);
  assert.ok(h);
  const second=await readers[1-firstIndex](registry);
  assert.equal(second.modules[0],owner);
  assert.equal(second.hostServices.findResource(owner,name,type),h);
  for(const row of examples)assert.ok(second.hostServices.findResource(owner,row.name,row.type));
 }
});
test('Goto icons join the common module with exact bytes and independent leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.modules[0].container,'Petz 5 Rez.dll');assert.equal(a.diagnostics().resources,8);
 for(const row of payload.modules[0].resources){const h=a.hostServices.findResource(a.modules[0],row.name,'BMP'),l=a.hostServices.loadResource(a.modules[0],h),bytes=a.hostServices.lockResource(l);assert.deepEqual(Buffer.from(bytes),Buffer.from(row.encoded,'base64'));validateNativeResourceBitmap(bytes);a.hostServices.freeResource(l);}
 assert.equal(a.hostServices.findResource(a.modules[0],'UNVERIFIED_ICON','BMP'),null);assert.equal(a.diagnostics().outstandingLoads,0);
});
test('Goto icons reject altered bytes and resource identity',async()=>{
 const bad=structuredClone(payload),row=bad.modules[0].resources[0],bytes=Buffer.from(row.encoded,'base64');bytes[bytes.length-1]^=1;row.encoded=bytes.toString('base64');await assert.rejects(create({payload:bad}),/SHA-256/);
 const identity=structuredClone(payload);identity.modules[0].resources[0].offset++;await assert.rejects(create({payload:identity}),/inventory/);
});
