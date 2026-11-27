import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSoundResourcesFromPayload} from '../../web/petz/native-sound-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createNativeMemoryLoading} from '../../web/petz/native-memory-loading.js';
import {NATIVE_RAW_MEMORY_VTABLE} from '../../web/petz/native-raw-memory.js';
// State72 plays the cursor kiss through XLoad441ce0. With no loose file,
// FindResource442300 searches the base module (globals+518, Petz 5 Rez.dll)
// before the WAV modules (+528), so KISSKISS1 must be transported in Rez.dll.
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {playsceneWave} from './playscene-fixture.mjs';
import {NATIVE_SOUND_RESOURCE_INVENTORY} from '../../web/petz/native-sound-resource-inventory.js';
const inventory=NATIVE_SOUND_RESOURCE_INVENTORY.common;
const fromPayload=options=>createNativeSoundResourcesFromPayload({kind:'common',...options});
const {payload:packet,create,deferred}=roomResourceFixture({room:'sound',scope:'sound-playback-common',inventory,
 label:'Native sound resources',fromPayload,retailArgs:['common'],resourceBytes:({name})=>name==='KISSKISS1'?playsceneWave():undefined});
test('production sound manifest assigns the cursor kiss to the base Rez module',async()=>{
 const provider=await fromPayload({payload:deferred});
 assert.ok(provider.hostServices.findResource(provider.modules[1],'KISSKISS1','WAV'));
});
test('cursor kisskiss1.WAV loads natively from the transported Petz 5 Rez.dll base module',async()=>{
 const registry=createNativeResourceModuleRegistry(),provider=await create({payload:packet,moduleRegistry:registry});
 const [snd,rez]=provider.modules,services=provider.hostServices,found=[];
 assert.deepEqual([snd.container,rez.container],['Petz 5 Snd.dll','Petz 5 Rez.dll']);
 const globals={flag18:0,field38:'C:\\Petz\\',field518:rez,field528:[snd],field52c:1,field51c:[rez],field520:1},state={parameter:'',code:0,previousCode:-1};
 const world={getShlGlobals:()=>globals,updateInitGasGuage(){},getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic(){},getLastError:()=>0,
  findResource:(module,name,type)=>{const r=services.findResource(module,name,type);found.push([module.container,name,type,r!==null&&r!==0]);return r;},
  sizeofResource:services.sizeofResource,loadResource:services.loadResource,lockResource:services.lockResource,freeResource:services.freeResource,
  globalAlloc:(flags,size)=>({bytes:new Uint8Array(size)}),globalLock:h=>h.bytes,globalUnlock(){},globalFree(){},fopen:()=>null};
 const memory={field0:NATIVE_RAW_MEMORY_VTABLE,field4:null,field8:0,fieldc:0,field18:null,field1c:null};
 assert.equal(createNativeMemoryLoading(world).load(memory,'\\Art\\Sprites\\Toyz\\Curs\\Sounds\\kisskiss1.WAV','rb',4,false),0);
 assert.deepEqual(found[0],['Petz 5 Rez.dll','kisskiss1','WAV',true]);
 const row=packet.modules[1].resources.find(r=>r.name==='KISSKISS1');
 assert.deepEqual([...memory.field18.bytes.subarray(0,row.size)],[...Buffer.from(row.encoded,'base64')]);
 assert.equal(provider.diagnostics().outstandingLoads,0);
});
