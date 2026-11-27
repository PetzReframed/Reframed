import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeToyResourcesFromPayload as fromPayload,loadNativeToyResources} from '../../web/petz/native-toy-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
import {NATIVE_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-toy-resource-inventory.js';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
const starterNames=['Milk_X1','Ball_Y1','Bone_X1','Ball_S1'];
function resourceBytes({type,name,moduleIndex}){
 if(type!=='6'||name!=='63'||moduleIndex>=starterNames.length)return;
 // Length-prefixed UTF-16 resource 1002 occupies slot 10 in RT_STRING block 63.
 const nameBytes=Buffer.from(starterNames[moduleIndex],'utf16le'),block=Buffer.alloc(32+nameBytes.length);
 block.writeUInt16LE(nameBytes.length/2,20);nameBytes.copy(block,22);return block;
}
const {payload,create,deferred}=roomResourceFixture({room:'toy',scope:'adoption-toy-resources',inventory,label:'Native starter toy resources',fromPayload,resourceBytes});
test('production toy inventory includes all 44 resource owners',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.modules.length,44);assert.equal(provider.diagnostics().resources,514);
 assert.equal(provider.diagnostics().sourceBytes,10301990);
});
test('all toy resource modules expose their bytes and the four starter names through canonical module owners',async()=>{
 const registry=createNativeResourceModuleRegistry(),provider=await create({payload,moduleRegistry:registry}),h=provider.hostServices;
 assert.equal(provider.diagnostics().sourceBytes,payload.modules.flatMap(module=>module.resources).reduce((sum,row)=>sum+row.size,0));assert.equal(provider.diagnostics().resources,514);
 for(let i=0;i<payload.modules.length;i++)for(const row of payload.modules[i].resources){
  const owner=provider.modules[i],resource=h.findResource(owner,row.name,row.type),lease=h.loadResource(owner,resource);
  assert.deepEqual(Buffer.from(h.lockResource(lease)),Buffer.from(row.encoded,'base64'));h.freeResource(lease);
 }
 const names=provider.modules.slice(0,4).map(module=>{const out=new Uint8Array(80);const n=createNativeLoadStringA(h).loadStringA(module,1002,out,80);return new TextDecoder().decode(out.subarray(0,n));});
 assert.deepEqual(names,['Milk_X1','Ball_Y1','Bone_X1','Ball_S1']);
 const yarn=h.findResource(provider.modules[1],'BALL','WAV'),star=h.findResource(provider.modules[3],'BALL','WAV');assert.notEqual(yarn,star);
 const lease=h.loadResource(provider.modules[1],yarn),again=await create({payload,moduleRegistry:registry});
 assert.equal(again.modules[1],provider.modules[1]);assert.equal(again.hostServices.findResource(again.modules[1],'BALL','WAV'),yarn);
 assert.equal(h.lockResource(lease).length,payload.modules[1].resources.find(row=>row.name==='BALL'&&row.type==='WAV').size);h.freeResource(lease);assert.equal(provider.diagnostics().outstandingLoads,0);
});

test('late corruption, changed inventory and executable payloads never partially register modules',async()=>{
 for(const mutate of [p=>p.scope='adoption-startup-resources',p=>p.modules[0].encoded='MZ',p=>p.modules[2].resources.pop(),p=>p.modules[0].resources[0].type='CODE',p=>{const r=p.modules[3].resources.at(-1);r.encoded=(r.encoded[0]==='A'?'B':'A')+r.encoded.slice(1);}]){
  const registry=createNativeResourceModuleRegistry(),before=registry.diagnostics(),changed=structuredClone(payload);mutate(changed);
  await assert.rejects(create({payload:changed,moduleRegistry:registry}),/Native starter toy resources/);assert.deepEqual(registry.diagnostics(),before);
 }
});

test('verification snapshots caller data and fetch uses the fixed endpoint',async()=>{
 const copy=structuredClone(payload),pending=create({payload:copy});copy.modules[0].container='forged.toy';copy.modules[1].resources[0].name='FORGED';
 const provider=await pending;assert.equal(provider.modules[0].container,'Toyz/Milk Bottle.toy');assert.equal(provider.hostServices.findResource(provider.modules[1],'FORGED','SPR'),null);
 const controller=new AbortController();controller.abort();await assert.rejects(create({payload,signal:controller.signal}),{name:'AbortError'});
 await loadNativeToyResources({fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-toy-resources');assert.equal(options.headers.Accept,'application/json');return {ok:true,json:async()=>process.env.PETZ_VERIFY_RETAIL==='1'?payload:deferred};}});
});
