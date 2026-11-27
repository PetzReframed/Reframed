import test from 'node:test';
import assert from 'node:assert/strict';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {authoredNativeFilmstrip} from './authored-native-filmstrip.js';
import {NATIVE_EDITOR_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-editor-resource-inventory.js';
import {createNativeEditorResourcesFromPayload as fromPayload} from '../../web/petz/native-editor-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {createNativeEditorAreaConstruction,nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorAreaInitialization} from '../../web/petz/native-editor-area-initialization.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
function resourceBytes({type,name}){
 if(type==='SPR'&&name==='ICONS')return authoredNativeFilmstrip('Icons',{frames:[
  {left:0,top:0,width:8,height:12},{left:1,top:0,width:9,height:12}]});
 if(type==='6')return new Uint8Array(32); // Sixteen empty RT_STRING entries.
}
const {payload,create,deferred}=roomResourceFixture({room:'editor',inventory,label:'Native Editor resources',fromPayload,resourceBytes,useInventoryOwner:true});
test('Editor production provider accepts its complete deferred inventory',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.equal(provider.diagnostics().sourceBytes,3917105);
 assert.equal(provider.diagnostics().resources,20);
});
test('Editor resources preserve canonical module, handles, bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,payload.modules[0].resources.reduce((sum,row)=>sum+row.size,0));assert.equal(first.diagnostics().resources,20);assert.equal(first.modules[0],again.modules[0]);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});
test('Editor provider rejects modified resource bytes, omitted inventory and executable payloads',async()=>{
 for(const change of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){const altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered}),/Native Editor resources/);}
});

test('custom +98 builds a resource-backed Editor header and retains its published native failure prefix',async()=>{
 const provider=await create({payload}),module=provider.modules[0],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),marker=Object.assign(Error('Area registration boundary'),{nativeCode:6});
 const world={...heap.hostServices,...provider.hostServices,...createNativeEditorGlobals(heap,module).hostServices,
  getShlGlobals:()=>({flag18:0,field38:'',field518:module}),getScriptCallbackGlobals:()=>({field4fc:3}),updateInitGasGuage(){},
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeEditorConstructionStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n),
  getNativeEditorCustomSceneStackBytes:(_a,n)=>new Uint8Array(n),readNativeEditorOption:()=>false,
  initializeNativeEditorCustomBaseArea:()=>{throw marker;}
 };
 const name=Uint8Array.from('Custom Room\0',c=>c.charCodeAt(0)),table=nativeEditorAreaTables(module).root;
 assert.throws(()=>createNativeEditorAreaInitialization(world).invoke({field0:table},table,0x98,name),e=>e===marker);
 const area=heap.readPointer(world.getNativeEditorModuleStaticBytes(module,0x24ed8,4),0),surface=area.fieldc28;
 assert.equal(area.field0,table);assert.equal(area.fielddd4,22);assert.deepEqual(heap.bytes(area,0x32a,name.length),name);
 assert.equal(surface.field0,nativeEditorAreaTables(module).surface);assert.equal(surface.fieldc,96);assert.equal(surface.field10,128);
 assert.equal(area.fieldff0,0);assert.ok(area.field100c>0);assert.equal(area.flagf44,1);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(provider.diagnostics().outstandingLoads,0);
});

test('Editor initialization loads the Icons SPR through resource leases and the actual native Filmstrip cache',async()=>{
 const provider=await create({payload}),module=provider.modules[0],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,...provider.hostServices,...createNativeEditorGlobals(heap,module).hostServices,
  getShlGlobals:()=>({flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0}),getScriptCallbackGlobals:()=>({field4fc:3}),
  updateInitGasGuage(){},getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeEditorConstructionStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n),
  readNativeEditorOption:()=>false,getNativeEditorAreaInitializationStackBytes:(_a,n)=>new Uint8Array(n),getNativeFilmstripStackBytes:n=>new Uint8Array(n),
  initializeNativeEditorDownloadArea(){},mapNativeLoadInfoId:id=>id,
 };
 const marker=Object.assign(Error('Lair boundary'),{nativeCode:6});world.initializeNativeEditorLair=()=>{throw marker;};
 initializeNativeFilmstripCache(world,heap);const area=createNativeEditorAreaConstruction(world).construct(world.allocateNativePetConstruction(0x102c),module),api=createNativeEditorAreaInitialization(world);
 assert.throws(()=>api.initialize(area),e=>e===marker);const global=world.getNativeEditorModuleStaticBytes(module,0x24f44,4),strip=heap.readPointer(global,0),cache=getNativeFilmstripCache(world),original=Buffer.from(payload.modules[0].resources.find(r=>r.type==='SPR'&&r.name==='ICONS').encoded,'base64');
 assert.equal(strip.field0,nativeEditorAreaTables(module).icons);assert.equal(strip.field8,nativeEditorAreaTables(module).iconsDrawing);assert.equal(strip.field110,1);assert.equal(cache.field4,1);assert.equal(strip.field148,cache.field0[0]);assert.equal(strip.field148.field88,original.readUInt32LE(0));
 assert.ok(strip.field148.field88>0);assert.ok(strip.field148.field84[0].field1c>1);assert.equal(strip.field148.field0,1);assert.equal(strip.field114.field94,256);assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
 const previousLair=heap.readPointer(area.field680,0);assert.throws(()=>api.initialize(area),e=>e===marker);assert.equal(heap.readPointer(global,0),strip);assert.equal(strip.field148.field0,1);assert.notEqual(heap.readPointer(area.field680,0),previousLair);assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
});
