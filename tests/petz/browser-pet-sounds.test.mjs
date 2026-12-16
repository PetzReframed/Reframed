import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserLocalFilesRuntime} from '../../web/petz/browser-local-files-runtime.js';
import {browserLocalFileBackupEntries,browserLocalFileBackupPath,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSoundStartup} from '../../web/petz/native-sound-startup.js';
import {createNativeSoundList} from '../../web/petz/native-sound-list.js';
import {createNativeSoundNames} from '../../web/petz/native-sound-names.js';
import {importGroups} from '../../web/shared/browser-file-import.js';
import {TEST_PETS} from './test-pets.js';
import {identifyLocalFile,preparePetFolders} from '../../web/petz/browser-local-files-types.js';
import {BROWSER_PET_SOUND_KEY,BROWSER_PET_SOUND_LIMITS,browserOriginalPetSounds,createBrowserPetSounds,prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {browserHexActorKey} from '../../web/petz/browser-hex-pets.js';
import {classifyBrowserSound} from '../../web/petz/browser-sound-routing.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeSoundPlayback} from '../../web/petz/native-sound-playback.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,nativeSoundFolder} from '../../web/petz/native-texture-resources.js';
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
test('a legacy pet pack stages textures, loads its named list and uses the original action order',async()=>{
 const path=['Pack','ptzfiles','cat','custom'];
 const body='Sounds root path=ptzfiles\\cat\r\nsharedsnd\\kitten\\common.wav\r\ncustom\\call.WAV\r\n';
 const list=new File([body],'customsnd.txt');
 const rows=[
  {path:['Pack'],file:{name:TEST_PETS.femaleCat.name+'.pet'}},
  {path:['Pack'],file:{name:'Stripe.bmp'}},
  {path,file:{name:'Coat.bmp'}},
  {path,file:list},{path,file:recording('call.wav')},
  {path:['Other'],file:{name:'Palette.bmp'}}
 ];
 preparePetFolders(rows);
 const groups=[...importGroups(rows,false)];
 assert.deepEqual(groups.filter(g=>g.folder==='textures').flatMap(g=>g.files.map(f=>f.name)),['Stripe.bmp','Coat.bmp']);
 assert.equal(groups.at(-1).files[0].name,TEST_PETS.femaleCat.name+'.pet');
 const set=groups.find(g=>g.set),pack=await prepareBrowserPetSoundFolder(set.set,set.files);
 assert.deepEqual(identifyLocalFile(pack.name,pack.bytes),pack);
 const clips=readBrowserPetSoundFolder(pack.bytes);
 clips[0].sha256=createHash('sha256').update(clips[0].bytes).digest('hex');
 const sounds=createBrowserPetSounds({folders:[{id:pack.name,clips}]});
 const ref=new TextEncoder().encode('\\PTZFILES\\Cat\\Custom\\CustomSnd.txt\0');
 const state={field0:{address:0x5b7e28},field4:0,field2c:new Uint8Array(260),field4b64:{field1414:{field3240:ref}}};
 const actor={execution:state};
 const world={nativePetSounds:sounds,allocateNativePetConstruction:()=>({}),getShlGlobals:()=>({flag18:false}),
  updateInitGasGuage:()=>{},globalAlloc:(_,length)=>new Uint8Array(length),globalLock:h=>h,globalUnlock:()=>0,getSoundNameBuffer:()=>({value:''})};
 createNativeSoundList(actor,world).load(ref);
 // Room objects share playback with pets, but have shorter storage.
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 for(const [kind,size] of [['sprite',0x1d8],['alpo',0x3c6c],['door',0x3ca4]]){
  const object=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(size),kind);
  assert.equal(sounds.resolve(object,'call.wav',1),null);
 }
 assert.equal(state.field1c,2);
 const names=createNativeSoundNames(actor,world);
 assert.deepEqual(sounds.resolve(actor,'',1).bytes,clips[0].bytes,'the named folder can arrive after the pet');
 assert.equal(sounds.resolve(actor,names.getSoundName(0).value,0),null);
 const call=names.getSoundName(1).value;
 assert.deepEqual(sounds.resolve(actor,call,1).bytes,clips[0].bytes);
 state.field4b64.field1414.field3240=null;
 assert.equal(sounds.resolve(actor,call,1),null);
 const bad=new File([body.replace('custom\\','..\\')],list.name);
 await assert.rejects(prepareBrowserPetSoundFolder(set.set,[bad,recording('call.wav')]),{code:'sound-list',member:list.name});
 pack.bytes[12]=0;
 assert.throws(()=>readBrowserPetSoundFolder(pack.bytes),{code:'sound-list-name'});
});

test('mixed separators in a breed list resolve the same action after import and reload',async()=>{
 const text='Sounds root path=ptzfiles/dog/\r\n'+'sharedsnd\\all/other.wav\r\n'.repeat(560)+'app/sounds\\bark [2]!.WAV\r\n';
 const list=new File([text],'appsnd.txt');
 assert.ok(list.size>13*1024&&list.size<15*1024);
 const files=[list,recording('bark [2]!.wav',7)];
 const pack=await prepareBrowserPetSoundFolder('app',files);
 const clips=readBrowserPetSoundFolder(pack.bytes);
 assert.deepEqual(clips.list.body,new Uint8Array(await list.arrayBuffer()));
 assert.equal(clips.list.rows.length,561);
 assert.equal(clips.list.rows[560],'app\\sounds\\bark [2]!.WAV');
 assert.equal(clips.list.path,'\\ptzfiles\\dog\\app\\appsnd.txt');
 clips[0].sha256=createHash('sha256').update(clips[0].bytes).digest('hex');
 const sounds=createBrowserPetSounds({folders:[{id:pack.name,clips}]});
 const ref='\\PTZFILES/dog\\app/appsnd.txt';
 const state={field0:{address:0x5b7e28},field4:0,field2c:new Uint8Array(260),field4b64:{field1414:{field3240:ref}}};
 const actor={execution:state},world={nativePetSounds:sounds,allocateNativePetConstruction:()=>({}),getShlGlobals:()=>({flag18:false}),
  updateInitGasGuage:()=>{},globalAlloc:(_,length)=>new Uint8Array(length),globalLock:h=>h,globalUnlock:()=>0,getSoundNameBuffer:()=>({value:''})};
 createNativeSoundList(actor,world).load(ref);
 assert.equal(state.field1c,561);
 const names=createNativeSoundNames(actor,world);
 assert.equal(sounds.resolve(actor,names.getSoundName(559).value,559),null);
 const path=names.getSoundName(560).value;
 assert.equal(path,'\\ptzfiles\\dog\\app\\sounds\\bark [2]!.WAV');
 assert.equal(sounds.resolve(actor,path,560).bytes[44],7);
});

test('Resource voices match their species in a full pack or a standalone Sounds upload',async()=>{
 for(const [species,kind] of [['Dogz','dog'],['Catz','cat']]){
  const path=['Pack','Resource',species,'app'];
  const list=new File(['Sounds root path=resource\\'+species+'\\app\r\ntoy00.WAV\r\nsounds\\xtra01.WAV\r\nsharedsnd\\all\\NONE.WAV\r\n'],'appsnd.txt');
  for(const standalone of [false,true]){
   const parent=standalone?['app']:path;
   const rows=[{path:parent,file:list},{path:parent,file:recording('toy00.wav',3)},
    {path:[...parent,'sounds'],file:recording('xtra01.wav',6)}];
   preparePetFolders(rows);
   const groups=[...importGroups(rows,standalone)];
   assert.equal(groups.length,1);
   const pack=await prepareBrowserPetSoundFolder(groups[0].set,groups[0].files);
   const clips=readBrowserPetSoundFolder(pack.bytes);
   for(const c of clips)c.sha256=createHash('sha256').update(c.bytes).digest('hex');
   const sounds=createBrowserPetSounds({folders:[{id:pack.name,clips}]});
   const ref='\\Resource\\'+species+'\\app\\appsnd.txt';
   assert.ok(sounds.list(ref));
   assert.equal(sounds.list(ref),sounds.list('\\ptzfiles\\'+kind+'\\app\\appsnd.txt'));
   assert.equal(sounds.list(ref.replace(species,species==='Dogz'?'Catz':'Dogz')),undefined);
   const actor={execution:{field0:{address:0x5b7e28},field4b64:{field1414:{field3240:ref}}}};
   assert.equal(sounds.resolve(actor,'',0).bytes[44],3);
   assert.equal(sounds.resolve(actor,'',1).bytes[44],6);
   assert.equal(sounds.resolve(actor,'',2),null);
  }
 }
});

test('sound lists accept longer text and report size, duplicate, header and unsafe line errors separately',async()=>{
 const list=text=>new File([text],'voicesnd.txt');
 const load=(...lists)=>prepareBrowserPetSoundFolder('voice',[recording('call.wav'),...lists]);
 const header='Sounds root path=ptzfiles\\cat\n';
 const bare=await load(list('Sounds root path=Resource/Catz\ncall.wav\n'));
 assert.equal(readBrowserPetSoundFolder(bare.bytes).list.path,'\\ptzfiles\\cat\\voice\\voicesnd.txt');
 const long=list(header+('sub/'.repeat(34)+'call.wav\n').repeat(1024));
 assert.ok(long.size>128*1024);
 assert.equal(readBrowserPetSoundFolder((await load(long)).bytes).list.rows.length,1024);
 await assert.rejects(load(long,long),{code:'sound-list-duplicate',member:long.name});
 await assert.rejects(load({name:long.name,size:512*1024+1}),{code:'sound-list-size'});
 await assert.rejects(load(list('Sounds root path=C:/outside\ncall.wav')),{code:'sound-list-root'});
 for(const bad of ['../bad.wav','voice/..\\bad.wav','/bad.wav','C:/bad.wav','\\\\host\\bad.wav','bad.mp3','','call.wav\0bad.wav']){
  await assert.rejects(load(list(header+'call.wav\n'+bad+'\ncall.wav')),{code:'sound-list',detail:'3',member:long.name});
 }
});

test('an older WAV-only folder restores a pet voice from the matching stock sound list',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),voice=clip('CALL',1);
 const text='Sounds root path=ptzfiles\\cat\r\nac\\sounds\\call.wav\r\nsharedsnd\\all\\common.wav\r\n';
 const modules=registerNativeResourceModules(moduleRegistry,[{module:{container:'Catz/Alley Cat.cat'},resources:[
  {metadata:{name:'CALL',type:'WAV',sha256:voice.sha256},bytes:voice.bytes},
  {metadata:{name:'ACSND',type:'TXT'},bytes:new TextEncoder().encode(text)}
 ]}]);
 const {banks:stock}=browserOriginalPetSounds([nativeSoundFolder({modules,moduleRegistry})]);
 const rows=[{path:['ptzfiles','cat','AC'],file:recording('call.wav',7)}];
 preparePetFolders(rows);
 const [group]=importGroups(rows,false);
 assert.equal(group.set,'AC');
 const folder={id:group.set+'.pzsound',clips:[clip('call.wav',7)]},ref='\\PTZFILES\\cat\\ac\\acsnd.txt';
 const sounds=createBrowserPetSounds({folders:[folder],stock});
 const state={field0:{address:0x5b7e28},field4:0,field2c:new Uint8Array(260),field4b64:{field1414:{field3240:ref}}};
 const actor={execution:state},world={nativePetSounds:sounds,allocateNativePetConstruction:()=>({}),getShlGlobals:()=>({flag18:false}),
  updateInitGasGuage:()=>{},globalAlloc:(_,length)=>new Uint8Array(length),globalLock:h=>h,globalUnlock:()=>0,getSoundNameBuffer:()=>({value:''})};
 assert.ok(sounds.list?.(ref));
 assert.equal(sounds.list(ref.replace('cat','dog')),undefined);
 createNativeSoundList(actor,world).load(ref);
 assert.equal(state.field1c,2);
 const names=createNativeSoundNames(actor,world);
 assert.equal(sounds.resolve(actor,names.getSoundName(0).value,0).bytes[44],7);
 assert.equal(sounds.resolve(actor,names.getSoundName(1).value,1),null);
 const other=createBrowserPetSounds({folders:[{...folder,id:'other.pzsound'}],stock});
 assert.equal(other.list?.(ref),undefined);
});

test('sound folders decode mono game ADPCM and still store canonical PCM',async()=>{
 for(const tag of [2,17]){
  const size=tag===2?50:20,bytes=new Uint8Array(28+size+8),view=new DataView(bytes.buffer);
  for(const [offset,value] of [[0,0x46464952],[4,bytes.length-8],[8,0x45564157],[12,0x20746d66],[16,size],[24,22050],[20+size,0x61746164],[24+size,8]])view.setUint32(offset,value,true);
  for(const [offset,value] of [[20,tag],[22,1],[32,8],[34,4],[36,size-18],[38,tag===2?4:9]])view.setUint16(offset,value,true);
  if(tag===2)view.setUint16(40,7,true);
  const pack=await prepareBrowserPetSoundFolder('Voices',[new File([bytes],'call.wav')]);
  const [pcm]=readBrowserPetSoundFolder(pack.bytes);
  assert.equal(pcm.bytes[20],1);
  assert.equal(pcm.bytes[34],16);
  assert.equal(pcm.bytes.length,44+(tag===2?4:9)*2);
 }
});

test('sound folders accept larger PCM clips and report the specific refused file or list',async()=>{
 const {wav}=await import('./local-files-fixture.mjs');
 const bytes=wav({seconds:8,rate:44100,channels:2,bits:16,extra:true});
 const file=new File([bytes],'call (1).wav');
 const root='Sounds root path=ptzfiles\\dog';
 const list=new File(['\uFEFF'+root+' \r\nvoice\\call (1).wav \r\n\0'],'voicesnd.txt');
 const pack=await prepareBrowserPetSoundFolder('voice',[file,list]);
 const clips=readBrowserPetSoundFolder(pack.bytes);
 assert.equal(clips[0].bytes.length,44+8*44100*4);
 assert.deepEqual(clips.list.rows,['voice\\call (1).wav']);
 assert.deepEqual(clips.list.body,new Uint8Array(await list.arrayBuffer()));
 const load=bad=>prepareBrowserPetSoundFolder('voice',[file,bad]);
 await assert.rejects(load(new File([root+'\n..\\other.wav\n'],'voicesnd.txt')),{code:'sound-list',member:'voicesnd.txt'});
 await assert.rejects(load(new File(['bad'],'other.wav')),{code:'wave-damaged',member:'other.wav'});
 await assert.rejects(load({name:'long.wav',size:BROWSER_PET_SOUND_LIMITS.clipBytes+1}),{code:'sound-size',member:'long.wav'});
});

test('a sound library can load more than sixteen packs while each pack stays within the file limit',async()=>{
 const {LOCAL_FILE_LIMITS}=await import('../../web/shared/browser-local-files-core.js');
 assert.equal(BROWSER_PET_SOUND_LIMITS.packBytes,LOCAL_FILE_LIMITS.fileBytes);
 assert.equal(BROWSER_PET_SOUND_LIMITS.totalBytes,128*1024*1024);
 assert.equal(BROWSER_PET_SOUND_LIMITS.files,128);
 const {actor}=await fixture(),key=browserHexActorKey(actor);
 const folders=Array.from({length:17},(_,i)=>({id:'voice'+i,clips:[clip('call.wav',i)]}));
 const sounds=createBrowserPetSounds({folders,pets:{[key]:folders.at(-1).id}});
 assert.equal(sounds.resolve(actor,'call.wav').bytes[44],16);
});

test('a sixteen MiB recording survives backup validation and reaches the native mixer intact',async()=>{
 const {wav}=await import('./local-files-fixture.mjs');
 const limit=16*1024*1024,rate=44100;
 const data=wav({seconds:(limit-44)/(rate*4),rate,channels:2,bits:16});
 const pack=await prepareBrowserPetSoundFolder('voice',[new File([data],'call.wav')]);
 const id=createHash('sha256').update(pack.bytes).digest('hex');
 const [entry]=await browserLocalFileBackupEntries([{path:browserLocalFileBackupPath('sounds',pack.name),size:pack.bytes.length,id,ctime:1,mtime:2}],async()=>({bytes:pack.bytes}));
 const clips=readBrowserPetSoundFolder(new Uint8Array(await entry.blob.arrayBuffer()));
 clips[0].sha256=createHash('sha256').update(clips[0].bytes).digest('hex');
 const {actor,heap}=await fixture(),key=browserHexActorKey(actor);
 const sounds=createBrowserPetSounds({folders:[{id:pack.name,clips}],pets:{[key]:pack.name}});
 let samples;
 const world={...heap.hostServices,nativePetSounds:sounds,getSoundShlGlobals:()=>({flag2b:0,flag2e:1}),
  getSoundName:()=>({value:'call.wav'}),getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n),getNativeSoundWaveStackBytes:n=>new Uint8Array(n),
  playCachedSound:()=>[0,0,0,0,0],isSoundHandleValid:()=>false,
  playNativeWaveMixer42f840(_mixer,out,wave){samples=heap.bytes(wave.field118).slice();return out;}
 };
 createNativeSoundPlayback(actor,world).play(Array(5),0,{field8:90,fieldc:0,field10:0,flag14:0},7);
 assert.equal(samples.length,limit-44);
 assert.equal(Buffer.compare(samples,data.subarray(44)),0);
 assert.equal(heap.stackDiagnostics().frames,0);
});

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
test('a live Base Game voice restores playback after the external pet list failed to load',async()=>{
 const {actor,heap}=await fixture(),key=browserHexActorKey(actor);
 const container='Dogz/Chihuahua.dog',voice=clip('voice.wav',42);
 const stock=browserOriginalPetSounds([{container,listName:'CHSND',list:'Sounds root path=ptzfiles\\dog\r\nch\\voice.wav\r\n',
  clips:[{name:voice.name,sha256:voice.sha256,size:voice.bytes.length,read:()=>voice.bytes.slice()}]}]).banks;
 const sounds=createBrowserPetSounds({stock}),played=[],globals={field662060:0};
 Object.assign(actor.execution,{field4:null,field2c:new Uint8Array(260),field20:0,field24:0,field28:0});
 const world={...heap.hostServices,nativePetSounds:sounds,getShlGlobals:()=>({flag2b:0,flag2e:1,field544:{}}),
  getNativeSoundStartupGlobals:()=>({flag668d79:1}),getNativeSoundMixerGlobals:()=>globals,initializeNativeSoundMixer:()=>1,
  updateInitGasGuage(){},loadNativeSoundListMemory:()=>6,deleteNativeSoundMixer:(_,mixer)=>heap.hostServices.freeNativePetConstruction(mixer),
  getSoundName:()=>assert.fail('no external list'),getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n),getNativeSoundWaveStackBytes:n=>new Uint8Array(n),
  playCachedSound:()=>[0,0,0,0,0],isSoundHandleValid:()=>false,
  playNativeWaveMixer42f840(_mixer,out,wave){played.push(heap.bytes(wave.field118)[0]);return out;}
 };
 assert.equal(createNativeSoundStartup(actor,world).load('\\ptzfiles\\dog\\custom\\customsnd.txt'),false);
 assert.equal(actor.execution.flag18,0);
 const api=createNativeSoundPlayback(actor,world);
 const play=()=>api.play(Array(5),0,{field8:90,fieldc:0,field10:0,flag14:0},7);
 play();assert.deepEqual(played,[]);
 sounds.assign({pets:{[key]:'game:'+container},breeds:{}});
 play();play();assert.deepEqual(played,[42,42]);
 sounds.assign({pets:{},breeds:{}});play();assert.deepEqual(played,[42,42]);
 sounds.assign({pets:{},breeds:{[actor.execution.field0.module.container]:'game:'+container}});
 play();assert.deepEqual(played,[42,42,42]);assert.equal(globals.field662060,2);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('an assigned action list maps a breed request to the imported WAV and falls back on missing rows',async()=>{
 const {actor,heap,folders}=await fixture();
 const list=new File(['Sounds root path=ptzfiles\\cat\r\ncustom\\missing.wav\r\ncustom\\voice.WAV\r\n'],'customsnd.txt');
 const pack=await prepareBrowserPetSoundFolder('custom',[list,recording('voice.wav',7)]);
 const clips=readBrowserPetSoundFolder(pack.bytes);
 for(const c of clips)c.sha256=createHash('sha256').update(c.bytes).digest('hex');
 const key=browserHexActorKey(actor),breed=actor.execution.field0.module.container;
 const sounds=createBrowserPetSounds({folders:[...folders,{id:pack.name,clips}],pets:{[key]:pack.name},breeds:{[breed]:'breed'}});
 const source={value:'\\ptzfiles\\cat\\breed\\sounds\\call.wav'};
 const played=[],world={...heap.hostServices,nativePetSounds:sounds,getSoundShlGlobals:()=>({flag2b:0,flag2e:1}),
  getSoundName:()=>source,getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n),getNativeSoundWaveStackBytes:n=>new Uint8Array(n),
  playCachedSound:()=>[0,0,0,0,0],isSoundHandleValid:()=>false,
  playNativeWaveMixer42f840(_mixer,out,wave){played.push(heap.bytes(wave.field118)[0]);return out;}
 };
 const api=createNativeSoundPlayback(actor,world);
 const play=row=>api.play(Array(5),row,{field8:90,fieldc:0,field10:0,flag14:0},7);
 play(1);play(0);
 assert.deepEqual(played,[7,2]);
 sounds.assign({pets:{},breeds:{[breed]:pack.name}});
 play(1);
 assert.deepEqual(played,[7,2,7]);
 assert.equal(sounds.resolve(actor,source.value,2),null);
 assert.equal(heap.stackDiagnostics().frames,0);
});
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

test('original breed folders follow event numbers, retain shared clips and survive a restart without imports',async()=>{
 const {actor}=await fixture(),world={},values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const moduleRegistry=createNativeResourceModuleRegistry();
 function folder(container,recording,list){
  const resources=[{metadata:{name:recording.name,type:'WAV',sha256:recording.sha256},bytes:recording.bytes}];
  if(list){
   resources.push({metadata:{name:'ACSND',type:'TXT'},bytes:new TextEncoder().encode('Sounds root path=ptzfiles\\cat\r\n'+list)});
   resources.push({metadata:{name:'BUNNYSND',type:'TXT'},bytes:new TextEncoder().encode('Sounds root path=sounds\r\ntoy00')});
  }
  const modules=registerNativeResourceModules(moduleRegistry,[{module:{container},resources}]);
  return nativeSoundFolder({modules,moduleRegistry});
 }
 const stockSounds=[folder('Catz/Alley Cat.cat',clip('AC_CALL',1),'sharedsnd\\kitten\\tiny.wav\r\nac\\sounds\\ac_call.wav\r\n'),
  folder('Catz 5 Snd.dll',clip('TINY',2)),folder('Dogz/Bulldog.dog',clip('BARK',3),'BARK.wav\r\n')];
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 const open=async()=>({records:async()=>({rows:[],damaged:[]}),close(){}});
 const runtime=()=>createBrowserLocalFilesRuntime({filesystem,world,open,storage,stockSounds,readSync:null,keeper:{later(){}}});
 const page=runtime(),key=browserHexActorKey(actor),[cat,dog]=page.petSounds().folders;
 assert.deepEqual([cat,dog],['game:Catz/Alley Cat.cat','game:Dogz/Bulldog.dog']);
 assert.deepEqual(page.petSounds().originals[0].clips,[{name:'AC_CALL.wav',size:48},{name:'TINY.wav',size:48}]);
 assert.equal(page.snapshot().petSounds.originals,undefined);
 const list='Sounds root path=ptzfiles\\cat\r\nsharedsnd\\kitten\\tiny.wav\r\nac\\sounds\\ac_call.wav\r\n';
 assert.deepEqual(page.petSounds().originals[0].list,{name:'ACSND.txt',size:list.length});
 assert.equal(page.previewSound(cat,'ACSND.txt'),list);
 assert.deepEqual(page.previewSound(cat,'AC_CALL.wav'),clip('AC_CALL',1).bytes);
 assert.deepEqual(page.previewSound(cat,'TINY.wav'),clip('TINY',2).bytes);
 assert.throws(()=>page.previewSound(cat,'BARK.wav'),{code:'missing'});
 const pets={[key]:dog},breeds={[actor.execution.field0.module.container]:cat};
 assert.throws(()=>page.setPetSounds({pets:{[key]:'game:Catz/../Alley Cat.cat'},breeds}));
 page.setPetSounds({pets,breeds});
 const sound=row=>world.nativePetSounds.resolve(actor,'other.wav',row)?.read()[44];
 assert.equal(sound(0),3);
 assert.equal(sound(1),1);
 assert.equal(sound(2),undefined);
 const worker=runtime();
 assert.deepEqual((await worker.start()).failed,[]);
 assert.equal(sound(0),3);
 worker.setPetSounds({pets:{},breeds});
 assert.equal(sound(0),2);
 worker.setPetSounds({pets:{},breeds:{}});
 assert.equal(world.nativePetSounds,undefined);
 assert.equal(values.size,0);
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
