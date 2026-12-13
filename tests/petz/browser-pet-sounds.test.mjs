import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserLocalFilesRuntime} from '../../web/petz/browser-local-files-runtime.js';
import {browserLocalFileBackupEntries,browserLocalFileBackupPath,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {identifyLocalFile} from '../../web/petz/browser-local-files-types.js';
import {BROWSER_PET_SOUND_KEY,BROWSER_PET_SOUND_LIMITS,createBrowserPetSounds,prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {browserHexActorKey} from '../../web/petz/browser-hex-pets.js';
import {classifyBrowserSound} from '../../web/petz/browser-sound-routing.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeSoundPlayback} from '../../web/petz/native-sound-playback.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

function clip(name,sample){
 const bytes=new Uint8Array(48),view=new DataView(bytes.buffer);
 for(const [offset,value] of [[0,0x46464952],[4,40],[8,0x45564157],[12,0x20746d66],[16,16],[24,22050],[28,22050],[36,0x61746164],[40,4]])view.setUint32(offset,value,true);
 for(const [offset,value] of [[20,1],[22,1],[32,1],[34,8]])view.setUint16(offset,value,true);
 bytes.fill(sample,44);
 return {name,bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
}
function recording(name,sample=1){
 const {bytes}=clip(name,sample);
 return {name,size:bytes.length,arrayBuffer:async()=>bytes.buffer};
}
test('packed WAV folders are checked at import and again on restore, including names and sample headers',async()=>{
 const pack=await prepareBrowserPetSoundFolder('Voices',[recording('call.WAV'),recording('purr.wav',2)]);
 assert.equal(pack.name,'Voices.pzsound');
 assert.deepEqual(identifyLocalFile(pack.name,pack.bytes),pack);
 const clips=readBrowserPetSoundFolder(pack.bytes);
 assert.deepEqual(clips.map(c=>[c.name,c.bytes[44]]),[['call.wav',1],['purr.wav',2]]);
 await assert.rejects(prepareBrowserPetSoundFolder('Folder',[recording('call.wav'),recording('CALL.wav')]),{code:'exists'});
 await assert.rejects(prepareBrowserPetSoundFolder('Folder',[recording('../call.wav')]),{code:'name'});
 await assert.rejects(prepareBrowserPetSoundFolder('Folder',[{name:'call.wav',size:BROWSER_PET_SOUND_LIMITS.clipBytes+1}]),{code:'sound-size'});
 assert.throws(()=>readBrowserPetSoundFolder(pack.bytes.subarray(0,-1)),{code:'wave-damaged'});
 const restore=()=>browserLocalFileBackupEntries([{id:createHash('sha256').update(pack.bytes).digest('hex'),path:browserLocalFileBackupPath(pack.folder,pack.name),size:pack.bytes.length,ctime:5,mtime:6}],async()=>({bytes:pack.bytes}));
 assert.equal((await restore())[0].member,'Local Files/Sounds/'+pack.name);
 clips[0].bytes[0]=0;
 await assert.rejects(restore(),/cannot use/);
});

async function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=heap.hostServices.allocateNativePetConstruction(4);
 const {vtable}=await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE[0]);
 vtable.module.container='Catz/Custom.cat';
 const guid=new Uint8Array(16).fill(1);
 actor.execution={field0:vtable,field4b64:{field5bbb4:{field1c:guid}},flag18:1,field28:heap.hostServices.allocateNativePetConstruction(0x29c),field24:{}};
 const folders=[{id:'personal',clips:[clip('call.WAV',1)]},{id:'breed',clips:[clip('call.wav',2),clip('purr.wav',3)]}];
 const sounds=createBrowserPetSounds({folders,pets:{[browserHexActorKey(actor)]:'personal'},breeds:{'catz/custom.cat':'breed'}});
 return {heap,actor,guid,sounds,folders};
}
test('live and worker sound settings follow renames and drop deleted folders',async()=>{
 const {actor}=await fixture(),world={},values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const {name,folder,bytes}=await prepareBrowserPetSoundFolder('Voices',[recording('call.wav')]);
 const rows=[],row=name=>({folder,name,key:localFileKey(folder,name),size:bytes.length,id:createHash('sha256').update(bytes).digest('hex')});
 const open=async()=>({records:async()=>({rows,damaged:[]}),read:async key=>({...rows.find(r=>r.key===key),bytes}),handles:async keys=>{assert.deepEqual(keys,[]);return {files:[],damaged:[]};},close(){}});
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 const runtime=readSync=>createBrowserLocalFilesRuntime({world,storage,open,filesystem,readSync,keeper:{later(){}}});
 const page=runtime(null),key=browserHexActorKey(actor),pets={[key]:name},breeds={[actor.execution.field0.module.container]:name};
 rows.push(row(name));
 await page.sync({folder,name});
 assert.deepEqual(page.setPetSounds({pets,breeds}),{folders:[name],pets,breeds});
 assert.equal(world.nativePetSounds.resolve(actor,'call.wav').bytes[44],1);
 const worker=runtime(()=>assert.fail('Sound folders are loaded before playback'));
 const report=await worker.start();
 assert.deepEqual(report.failed,[]);
 assert.deepEqual(report.petSounds,page.petSounds());
 assert.equal(world.nativePetSounds.resolve(actor,'call.wav').bytes[44],1);
 const renamed='Other.pzsound';
 rows[0]=row(renamed);
 await worker.sync({folder,name:renamed,previousName:name});
 assert.equal(worker.petSounds().pets[key],renamed);
 assert.deepEqual(Object.values(worker.petSounds().breeds),[renamed]);
 rows.pop();
 await worker.sync({folder,name:renamed});
 assert.equal(world.nativePetSounds,undefined);
 assert.equal(values.has(BROWSER_PET_SOUND_KEY),false);
});

test('a pet sound overrides one breed recording while missing clips fall through individually',async()=>{
 const {actor,guid,sounds,folders}=await fixture();
 const call=()=>sounds.resolve(actor,'\\ptzfiles\\cat\\sounds\\Call.wav');
 const own=call();
 folders[0].clips[0].bytes.fill(0);
 assert.equal(own.bytes[44],1);
 const mixed={execution:{...actor.execution,field0:{address:0x5b7e28}}};
 assert.equal(sounds.resolve(mixed,'call.wav\0unused'),own);
 assert.equal(sounds.resolve(mixed,'purr.wav'),null);
 assert.equal(classifyBrowserSound(own.name.value),'pets');
 assert.equal(sounds.resolve(actor,'sounds\\PURR.WAV').bytes[44],3);
 assert.equal(sounds.resolve(actor,'sounds\\other.wav'),null);
 guid.fill(2);
 assert.equal(call().bytes[44],2);
 assert.notEqual(call().name.value,own.name.value);
 actor.execution.flag3e14=1;
 assert.equal(call(),null);
 assert.equal(sounds.resolve({execution:{field0:{module:actor.execution.field0.module}}},'call.wav'),null);
});
test('pet sound folders require bounded canonical WAV recordings and unique plain filenames',()=>{
 const load=(...clips)=>createBrowserPetSounds({folders:[{id:'folder',clips}]});
 const sound=clip('call.wav',1);
 assert.equal(load(),undefined);
 assert.throws(()=>load(sound,clip('CALL.wav',2)),/duplicate/);
 assert.throws(()=>load(clip('../call.wav',2)),/Invalid/);
 assert.throws(()=>load({...sound,bytes:new Uint8Array(48)}),/stored/);
 assert.throws(()=>load({...sound,bytes:new Uint8Array(BROWSER_PET_SOUND_LIMITS.clipBytes+1)}),RangeError);
});
test('native clip playback uses the pet cache name and mixer, then falls back to ordinary file loading',async()=>{
 const {heap,actor,sounds}=await fixture(),names=[],played=[],files=[];
 const source={value:'\\ptzfiles\\cat\\call.wav'},hit=[1,2,1,4,5],miss=[0,0,0,0,0];
 const world={...heap.hostServices,nativePetSounds:sounds,getSoundShlGlobals:()=>({flag2b:0,flag2e:1}),
  getSoundName:()=>source,getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n),getNativeSoundWaveStackBytes:n=>new Uint8Array(n),
  playCachedSound(_actor,_mixer,name){names.push(name.value);return names.length===2?hit:miss;},
  isSoundHandleValid:(_actor,handle)=>handle[2],
  playNativeWaveMixer42f840(_mixer,out,wave,fx,owner){
   played.push([heap.bytes(wave.field118)[0],fx.field0,fx.field4,fx.field8,fx.flagc,owner]);
   for(let i=0;i<5;i++)out[i]=hit[i];return out;
  },
  loadSoundFile(_actor,_memory,name){files.push(name.value);return 6;},
  reportSoundPlaybackError(_actor,code){assert.equal(code,'sound-file-not-found');},
 };
 const api=createNativeSoundPlayback(actor,world);
 const play=()=>api.play(Array(5),1,{field8:90,fieldc:10,field10:0,flag14:1},7);
 assert.deepEqual(play(),hit);
 assert.deepEqual(play(),hit);
 assert.deepEqual(played,[[1,-1000,10,0,1,7]]);
 assert.equal(names[0],names[1]);
 assert.notEqual(names[0],source.value);
 source.value='\\ptzfiles\\cat\\other.wav';
 assert.deepEqual(play(),miss);
 assert.deepEqual(files,[source.value]);
 assert.equal(heap.stackDiagnostics().frames,0);
});
