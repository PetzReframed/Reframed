import test from 'node:test';import assert from 'node:assert/strict';
import {prepareActiveMusicMountPlan} from '../web/browser-mod-music-active-mount-plan.js';import {pack} from './mod-music-pack-fixture.mjs';import {createMusicPackStore,openMusicPackBackend} from '../web/browser-mod-music-storage.js';
import {idbModel} from './mod-music-idb-model.mjs';import {pcm} from './mod-music-pcm-fixture.mjs';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';import {nativeLoadInfoStorage} from '../web/native-breed-load-info.js';import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';import {createNativeMusicBox} from '../web/native-music-box.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';import {createBrowserNativeReadFilePlatform} from '../web/browser-native-read-file-platform.js';import {createBrowserAcmPlatform} from '../web/browser-acm-platform.js';import {createNativeSoundWavePlayback} from '../web/native-sound-wave-playback.js';import {createNativeWaveFileLoading} from '../web/native-wave-file-loading.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const A='git-'+'a'.repeat(40),ROOT='C:\\Petz\\Resource\\Songz';
// Test-only construction ownership, not a production startup adapter. FS is never
// published until complete mount succeeds; a failed private FS is discarded.
async function construct(snapshot,{stock=[],mount=(fs,file)=>fs.mountFile(file),publish=()=>{}}={}){
 const filesystem=createBrowserRuntimeFilesystem({files:stock,directories:['C:\\Petz',ROOT],currentDirectory:'C:\\Petz'}),plan=await prepareActiveMusicMountPlan(snapshot,{filesystem,currentEngineVersion:A});
 for(const f of plan.files)assert(!filesystem.fileExists(f.path)&&!filesystem.directoryExists(f.path));
 for(const f of plan.files)mount(filesystem,f);
 const owned={filesystem,plan};publish(owned);return owned;
}
function nativeProbe({filesystem,plan}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),allocations=new Set(),base=heap.hostServices;
 const world={...base,...filesystem.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,global66acf8:null,getNativePetSaveStackBytes:n=>new Uint8Array(n),getNativeWaveFileLoadingStackBytes:(_w,n)=>new Uint8Array(n)};
 world.allocateNativePetConstruction=n=>{const p=base.allocateNativePetConstruction(n);allocations.add(p);return p;};world.freeNativePetConstruction=p=>{base.freeNativePetConstruction(p);allocations.delete(p);};
 try{
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Music Box.toy'),box=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null),s=box.execution;
 let randomCalls=0,soundLoads=0,registrations=0;
 // Unrelated film/sound-description/behavior registration are explicit fixture inputs.
 // Songz finder, vector construction, file read and WAV parse are actual original code.
 Object.assign(world,{getShlGlobals:()=>({field38:ansi('C:\\Petz')}),nextRandom:()=>{randomCalls++;return 0;},getNativeMusicBoxCommentIndex:()=>0,getNativeMusicBoxCommentCount:()=>1,loadNativeMusicBoxSounds:()=>{soundLoads++;},registerNativeMusicBoxBehavior:()=>{registrations++;return{plan:1,state:2};}});
 const api=createNativeMusicBox(world,()=>assert.fail('unexpected property virtual in first=false setup'));api.invoke(box,s.field0,0x2e4,0);
 assert.equal(randomCalls,1);assert.equal(soundLoads,1);assert.equal(registrations,1);assert.equal(s.field3cb0,plan.files.length);assert.equal(s.field3cb8,plan.files.length);const actualPaths=Array.from({length:s.field3cb8},(_,i)=>text(heap.bytes(s.field3cb4,i*256,256)));assert.deepEqual([...actualPaths].sort(),plan.files.map(f=>f.path).sort());api.setLove(box,actualPaths[0]);assert.equal(s.flag3c73,0);assert.equal(filesystem.diagnostics().activeSearches,0);assert.equal(filesystem.diagnostics().currentDirectory,'C:\\Petz');assert.equal(heap.stackDiagnostics().frames,0);
 const platform=createBrowserNativeReadFilePlatform({filesystem,fallback:{getLastError:()=>0}});Object.assign(world,platform.hostServices,createBrowserAcmPlatform(heap).hostServices);const waves=createNativeSoundWavePlayback(world);
 const read=()=>{const loaded=[];assert.deepEqual(Array.from({length:s.field3cb8},(_,i)=>text(heap.bytes(s.field3cb4,i*256,256))),actualPaths);
 for(const actualPath of actualPaths){const expected=plan.files.find(f=>f.path===actualPath),raw=world.allocateNativePetConstruction(0x128),wave=waves.construct(raw),before=heap.diagnostics().heapAllocations;
  try{assert.equal(createNativeWaveFileLoading(world).load(wave,actualPath),1);assert.equal(wave.field110,expected.bytes.length);assert.equal(wave.field11c,expected.bytes.length-44);assert.deepEqual(heap.bytes(wave.field118),expected.bytes.subarray(44));loaded.push({path:actualPath,pcm:Array.from(heap.bytes(wave.field118))});assert.equal(platform.diagnostics().openFiles,0);assert.equal(heap.stackDiagnostics().frames,0);}finally{waves.destroy(wave);assert.equal(heap.diagnostics().heapAllocations,before);world.freeNativePetConstruction(raw);}
 }
 return loaded;};
 return {read,close:cleanup};
 }catch(error){cleanup();throw error;}
 function cleanup(){for(const owned of [...allocations])world.freeNativePetConstruction(owned);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(filesystem.diagnostics().openFiles,0);assert.equal(filesystem.diagnostics().activeSearches,0);assert.equal(heap.stackDiagnostics().frames,0);}
}

test('two authored active packs mount only into private fresh FS, original enumeration/PCM stay pinned across selection',async()=>{
 const backend=await openMusicPackBackend({indexedDB:idbModel().indexedDB}),store=createMusicPackStore(backend),probes=[];let primary;
 try{
  await store.install(await pack('first.music',pcm()),{expectedRevision:0});await store.install(await pack('second.music',pcm({values:[123,-456,789,-1234]})),{expectedRevision:1});await store.select(['first.music@1.0.0','second.music@1.0.0'],{expectedRevision:2,currentEngineVersion:A});const snapshot=await store.activeSnapshot({currentEngineVersion:A}),old=await construct(snapshot),oldProbe=nativeProbe(old);probes.push(oldProbe);const before=oldProbe.read();assert.equal(before.length,2);assert.notDeepEqual(before[0].pcm,before[1].pcm);
  await store.select(['second.music@1.0.0'],{expectedRevision:3,currentEngineVersion:A});assert.deepEqual(oldProbe.read(),before);const fresh=await construct(await store.activeSnapshot({currentEngineVersion:A}));assert.equal(fresh.plan.generation,2);assert.equal(old.plan.generation,1);const freshProbe=nativeProbe(fresh);probes.push(freshProbe);const after=freshProbe.read();assert.equal(after.length,1);assert.deepEqual(after[0],before.find(row=>row.path===after[0].path));assert.deepEqual(oldProbe.read(),before);
  let mounts=0,published=0;await assert.rejects(construct(snapshot,{stock:[{path:old.plan.files[1].path.toUpperCase(),bytes:new Uint8Array([9])}],mount:()=>mounts++,publish:()=>published++}),/collision/);assert.equal(mounts,0);assert.equal(published,0);
  const fault=Error('injected second mount after write');mounts=0;await assert.rejects(construct(snapshot,{mount(fs,file){fs.mountFile(file);if(++mounts===2)throw fault;},publish:()=>published++}),e=>e===fault);assert.equal(mounts,2);assert.equal(published,0);assert.deepEqual(oldProbe.read(),before);
  store.close();assert.deepEqual(oldProbe.read(),before);
 }catch(error){primary=error;throw error;}finally{const failures=[];for(const probe of probes)try{probe.close();}catch(error){failures.push(error);}try{store.close();}catch(error){failures.push(error);}if(failures.length){if(primary)primary.cleanupErrors=failures;else throw new AggregateError(failures,'probe cleanup');}}
});
