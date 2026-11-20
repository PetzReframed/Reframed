import test from 'node:test';import assert from 'node:assert/strict';
import {mountModPacks,openBrowserModRuntime,createBrowserModMountSession,modContentPath,modContentLabel,modMountedLockName,MOD_MOUNT_FOLDERS} from '../../web/petz/browser-mod-runtime.js';
import {createModPackStore,openModPackBackend} from '../../web/petz/browser-mod-store.js';
import {createBrowserModService} from '../../web/petz/browser-mod-service.js';
import {createHash} from 'node:crypto';
import {validateModPack} from '../../web/petz/browser-mod-pack.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {buildPack,buildArchive,skinBmp,tone,ENGINE} from './mod-pack-fixture.mjs';
import {lockManager} from './mod-service-fixture.mjs';
import {fullEditorPlayscene} from './playscene-fixture.mjs';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
const enc=new TextEncoder(),notice=enc.encode('Authored; MIT.'),dep=(id,version='1.0.0',optional=false)=>({id,version,optional});
const LOCAL={source:'local',packageSha256:'1'.repeat(64),packageBytes:1000};
const stock=()=>[{path:'C:\\Petz\\Resource\\Songz\\Stock Song.wav',bytes:tone(0.01)},{path:'C:\\Petz\\Skinz\\Default.bmp',bytes:Uint8Array.of(1,2,3)}];
const filesystem=(files=stock())=>createBrowserRuntimeFilesystem({files,directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz','C:\\Uploads'],currentDirectory:'C:\\Petz'});
const mixed=(id='mix.pack',extra={})=>buildPack({id,files:{'assets/skins/night.bmp':skinBmp(),'assets/music/rain.wav':tone(0.05),'notices/LICENSE.txt':notice},...extra});
const verified=async pack=>validateModPack(pack.input());
const names=(fs,folder)=>{const out=new Uint8Array(320),d=new DataView(out.buffer),found=[],handle=fs.hostServices.findFirstFileA(folder+'\\*.*',out);if(handle===-1)return found;do{if(!(d.getUint32(0,true)&16))found.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(fs.hostServices.findNextFileA(handle,out));fs.hostServices.findClose(handle);return found.sort();};

test('a pack is mounted under names of its own; shipped files stay as they were',async()=>{
 const fs=filesystem(),pack=await verified(await mixed()),report=await mountModPacks([pack],fs);
 assert.deepEqual(report.mounted,[{key:'mix.pack@1.0.0',name:'Synthetic pack'}]);assert.deepEqual(report.failed,[]);
 assert.deepEqual(report.skins.map(s=>[s.pack,s.label]),[['mix.pack@1.0.0','night']]);assert.deepEqual(report.tracks.map(s=>s.label),['rain']);
 const [skin]=report.skins,[track]=report.tracks;assert.match(skin.path,/^C:\\Petz\\Skinz\\mod_[0-9a-f]{64}\.bmp$/);assert.match(track.path,/^C:\\Petz\\Resource\\Songz\\mod_[0-9a-f]{64}\.wav$/);
 assert(fs.fileExists(skin.path)&&fs.fileExists(track.path));assert.equal(names(fs,MOD_MOUNT_FOLDERS.music).length,2);assert.deepEqual(names(fs,MOD_MOUNT_FOLDERS.skins).filter(n=>!n.startsWith('mod_')),['Default.bmp']);
 assert(!track.path.slice(track.path.lastIndexOf('\\')+1).toLowerCase().startsWith('love'),'a pack track is never a romance song by name');
 assert.equal(modContentLabel('mix.pack@1.0.0','mix.pack:night'),'night');assert.equal(modMountedLockName('a.b@1.0.0'),'petz-mods.mounted.a.b@1.0.0');
});
test('a locally imported playscene archive reopens as a read-only native Area',async()=>{
 const model=idbModel(),locks=lockManager(),room=fullEditorPlayscene(),path='assets/playscenes/upload.env';
 const pack=await buildPack({id:'author.room',files:{[path]:room,'notices/LICENSE.txt':notice},rows:{[path]:{target:'author.room:garden'}}});
 const service=await createBrowserModService({config:{localImport:true,engineVersion:ENGINE},indexedDB:model.indexedDB,locks,roomNames:async()=>['Kitchen.env']});
 await service.importLocal((await buildArchive(pack)).file());
 const runtime=await openBrowserModRuntime({engineVersion:ENGINE,indexedDB:model.indexedDB,locks});
 try{
  const fs=filesystem(),folder=MOD_MOUNT_FOLDERS.playscenes;fs.createDirectory(folder);
  const report=await runtime.mount(fs);
  assert.deepEqual(report.failed,[]);
  assert.deepEqual(report.playscenes,[{pack:pack.key,label:'garden',path:folder+'\\garden.env'}]);
  assert.deepEqual(names(fs,folder),['garden.env']);
  assert.deepEqual(fs.fileBytes(report.playscenes[0].path),room);
  assert.equal(fs.hostServices.fopen(report.playscenes[0].path,'wb'),null);
  assert.equal(fs.hostServices.getLastError(),5);
 }finally{runtime.release();}
});
// Isolated records let the rollback tests supply collisions directly.
function roomPack(id,label,bytes){
 const path='assets/playscenes/room.env',key=id+'@1.0.0';
 return{key,manifest:{name:{en:id},dependencies:[]},content:[{type:'playscenes',path,target:id+':'+label,
  sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,info:readEditorPlayscene(bytes)}],files:[[path,bytes]]};
}
test('pack playscenes use native Area names and reject peer and player collisions without replacing bytes',async()=>{
 const area=MOD_MOUNT_FOLDERS.playscenes,fs=filesystem(),original=fullEditorPlayscene(),other=fullEditorPlayscene({author:'Peer'});
 fs.createDirectory(area);fs.mountFile({path:area+'\\player.env',bytes:other});
 const pack=roomPack('one.room','garden',original),peer=roomPack('two.room','garden',other),taken=roomPack('three.room','player',original);
 const report=await mountModPacks([pack,peer,taken],fs),path=area+'\\garden.env';
 assert.deepEqual(report.playscenes,[{pack:pack.key,label:'garden',path}]);assert.deepEqual(report.tracks,[]);
 assert.deepEqual(report.failed.map(f=>[f.key,f.code]),[[peer.key,'path-collision'],[taken.key,'path-collision']]);
 assert.deepEqual(names(fs,area),['garden.env','player.env']);assert.deepEqual(names(fs,'C:\\Uploads'),[]);
 assert.deepEqual(fs.fileBytes(path.toUpperCase()),original);assert.deepEqual(fs.fileBytes(area+'\\player.env'),other);
 const h=fs.hostServices;assert.equal(h.fopen(path,'wb'),null);assert.equal(h.getLastError(),5);
 assert.equal(h.deleteFileA(path),0);assert.equal(h.moveFileA(path,area+'\\changed.env'),0);
 const stream=h.constructNativeEditorFileOutput(path,0x82,h.getNativePetSaveFileOpenProtection(),1);
 assert.equal(stream.fileDescriptor,-1);h.destroyNativeEditorFileOutput(stream);
 assert.throws(()=>fs.mountFile({path,bytes:other}),/writable/);assert.deepEqual(fs.fileBytes(path),original);
});
test('a player room added after pack selection keeps its first-dot and Go To transition names at startup',async()=>{
 const area=MOD_MOUNT_FOLDERS.playscenes,stored=fullEditorPlayscene({author:'Player'}),room=fullEditorPlayscene();
 for(const filename of ['garden.backup.env','gardenTrn.env','gardenTrn.backup.env']){
  const fs=filesystem();fs.createDirectory(area);fs.mountFile({path:area+'\\'+filename,bytes:stored});
  const pack=roomPack('author.garden','garden',room),independent=roomPack('author.yard','yard',room);
  const result=await mountModPacks([pack,independent],fs);
  assert.deepEqual(result.failed.map(({key,code})=>[key,code]),[[pack.key,'path-collision']],filename);
  assert.deepEqual(result.playscenes.map(({label})=>label),['yard']);
  assert.deepEqual(fs.fileBytes(area+'\\'+filename),stored);
  assert.equal(fs.fileBytes(area+'\\garden.env'),null);
 }
});
test('Go To transition aliases cannot shadow an existing room at mount, in either pack order',async()=>{
 const area=MOD_MOUNT_FOLDERS.playscenes,room=fullEditorPlayscene(),player=fullEditorPlayscene({author:'Player'});
 const base=roomPack('first.room','garden',room),transition=roomPack('other.room','gardentrn',room);
 const separate=roomPack('safe.room','yardtrn',room);
 for(const [filename,packs,rejected] of [
  ['Garden.env',[transition],transition],[null,[base,transition],transition],[null,[transition,base],base],
 ]){
  const fs=filesystem();fs.createDirectory(area);
  if(filename)fs.mountFile({path:area+'\\'+filename,bytes:player});
  const report=await mountModPacks([...packs,separate],fs);
  assert.deepEqual(report.failed.map(({key,code})=>[key,code]),[[rejected.key,'path-collision']]);
  assert.deepEqual(report.mounted.map(({key})=>key),[...packs.filter(pack=>pack!==rejected),separate].map(pack=>pack.key));
  if(filename)assert.deepEqual(fs.fileBytes(area+'\\'+filename),player);
  assert.equal(fs.fileBytes(area+'\\'+(rejected===base?'garden.env':'gardentrn.env')),null);
 }
});
test('a failed pack rolls back its protected playscene and releases its name for another pack',async()=>{
 const fs=filesystem(),area=MOD_MOUNT_FOLDERS.playscenes,room=fullEditorPlayscene(),first=roomPack('base.room','garden',room),other=roomPack('next.room','garden',room);
 fs.createDirectory(area);
 const music=await verified(await mixed('base.room')),track=music.content.find(c=>c.type==='music');
 first.content.push(track);first.files.push([track.path,new Map(music.files).get(track.path)]);
 const report=await mountModPacks([first,other],{...fs,mountFile(){throw Error('write failed');}});
 assert.deepEqual(report.failed.map(f=>f.key),[first.key]);assert.deepEqual(report.playscenes.map(f=>f.pack),[other.key]);
 assert.deepEqual(names(fs,area),['garden.env']);assert.equal(fs.removeFile(area+'\\garden.env'),0);
 await assert.rejects(modContentPath(first.key,{...first.content[0],target:'base.room:room.with.dots'}),e=>e.code==='target-namespace');
});
test('a transition alias inside one playscene pack leaves all its rooms available to other packs',async()=>{
 const area=MOD_MOUNT_FOLDERS.playscenes,fs=filesystem();fs.createDirectory(area);
 const room=fullEditorPlayscene(),files={'notices/LICENSE.txt':notice};
 for(const label of ['yard','garden','gardentrn'])files['assets/playscenes/'+label+'.env']=room;
 const pack=await verified(await buildPack({id:'conflict.room',files}));
 const next=roomPack('next.room','garden',room),report=await mountModPacks([pack,next],fs);
 assert.deepEqual(report.failed.map(({key,code})=>[key,code]),[[pack.key,'path-collision']]);
 assert.deepEqual(report.playscenes.map(({pack,label})=>[pack,label]),[[next.key,'garden']]);
 assert.deepEqual(names(fs,area),['garden.env']);
});
test('a track is mounted at Songz\\mod_<SHA-256 of the pack version, the target and the file hash>.wav',async()=>{
 const pack=await verified(await buildPack({id:'only.music',files:{'assets/music/rain.wav':tone(0.05),'notices/LICENSE.txt':notice}})),[track]=pack.content;
 const digest=createHash('sha256').update(JSON.stringify([pack.key,track.target,track.sha256])).digest('hex');
 assert.equal(track.type,'music');assert.equal(await modContentPath(pack.key,track),'C:\\Petz\\Resource\\Songz\\mod_'+digest+'.wav');
});
test('a pack never replaces a file: a taken name fails that pack and leaves the file',async()=>{
 const pack=await verified(await mixed()),other=await verified(await mixed('other.pack')),taken=await modContentPath(pack.key,pack.content[1]),fs=filesystem([...stock(),{path:taken,bytes:Uint8Array.of(7,7,7)}]);
 const report=await mountModPacks([pack,other],fs);assert.deepEqual(report.failed.map(f=>[f.key,f.code]),[['mix.pack@1.0.0','path-collision']]);assert.deepEqual(report.mounted.map(m=>m.key),['other.pack@1.0.0']);
 assert(!fs.fileExists(await modContentPath(pack.key,pack.content[0])),'the failed pack left nothing behind');assert.equal(names(fs,MOD_MOUNT_FOLDERS.music).length,3);
 assert.deepEqual(report.skins.map(s=>s.pack),['other.pack@1.0.0']);
});
test('a failure part way through a pack removes what it had added; dependents are left out',async()=>{
 const lib=await verified(await mixed('base.lib')),app=await verified(await mixed('top.app',{dependencies:[dep('base.lib')]})),solo=await verified(await mixed('solo.pack')),fs=filesystem(),real=fs.mountFile;let calls=0;
 const flaky={...fs,mountFile(file){if(++calls===2)throw Error('quota');return real(file);}};
 const report=await mountModPacks([lib,app,solo],flaky);assert.deepEqual(report.failed.map(f=>[f.key,f.code]),[['base.lib@1.0.0','mount'],['top.app@1.0.0','dependency-failed']]);assert.deepEqual(report.mounted.map(m=>m.key),['solo.pack@1.0.0']);
 assert.equal(names(fs,MOD_MOUNT_FOLDERS.skins).length,2);assert.equal(names(fs,MOD_MOUNT_FOLDERS.music).length,2);
 const missing=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz'],currentDirectory:'C:\\Petz'}),none=await mountModPacks([solo],missing);assert.deepEqual(none.failed.map(f=>f.code),['mount-folder']);assert.equal(names(missing,MOD_MOUNT_FOLDERS.skins).length,0);
 await assert.rejects(mountModPacks([solo],{}),e=>e instanceof ModPackError&&e.code==='filesystem');
});
test('a starting game: nothing selected opens nothing; a selection mounts once and holds its versions',async()=>{
 const model=idbModel(),locks=lockManager();assert.equal(await openBrowserModRuntime({engineVersion:ENGINE,indexedDB:model.indexedDB,locks}),null);
 const service=await createBrowserModService({config:{localImport:true},indexedDB:model.indexedDB,locks});
 await service.importLocal((await buildArchive(await mixed())).file());await service.importLocal((await buildArchive(await mixed('other.pack'))).file());await service.disable('other.pack@1.0.0');
 const runtime=await openBrowserModRuntime({engineVersion:ENGINE,indexedDB:model.indexedDB,locks});assert.equal(runtime.generation,3);assert.equal(runtime.report(),null);
 const fs=filesystem(),report=await runtime.mount(fs);assert.deepEqual(report.mounted.map(m=>m.key),['mix.pack@1.0.0']);assert.equal(report.generation,3);assert.equal(runtime.report(),report);await assert.rejects(runtime.mount(fs),e=>e.code==='mount');
 assert.equal(locks.held.get(modMountedLockName('mix.pack@1.0.0')).mode,'shared');
 // Another tab disables the pack: it still cannot be removed while this game has it mounted.
 await service.disable('mix.pack@1.0.0');await assert.rejects(service.remove('mix.pack@1.0.0'),e=>e.code==='in-use-running');await service.remove('other.pack@1.0.0');
 runtime.release();await new Promise(resolve=>setTimeout(resolve,0));assert.equal(locks.held.size,0);await service.remove('mix.pack@1.0.0');assert.deepEqual((await service.state()).packs,[]);
});
test('a stored pack that no longer verifies is reported and the rest still mount',async()=>{
 const model=idbModel(),backend=await openModPackBackend({indexedDB:model.indexedDB}),store=createModPackStore(backend);
 for(const [i,id]of ['good.pack','bad.pack'].entries())await store.stage((await mixed(id)).input(),{expectedRevision:i,origin:LOCAL});
 await store.select(['good.pack@1.0.0','bad.pack@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE});model.rows.get('pack:bad.pack@1.0.0').files[1][1][60]^=1;
 const runtime=await openBrowserModRuntime({engineVersion:ENGINE,indexedDB:model.indexedDB,locks:null}),report=await runtime.mount(filesystem());
 assert.deepEqual(report.mounted.map(m=>m.key),['good.pack@1.0.0']);assert.deepEqual(report.failed.map(f=>[f.key,f.code]),[['bad.pack@1.0.0','file-hash']]);
});

test('breed startup rechecks the selection after acquiring the mounted lock and releases stale or failed claims',async()=>{
 const key='test.breed@1.0.0',path='assets/breeds/Hexcat.cat',lockName=modMountedLockName(key);
 const pack={key,manifest:{name:{en:'Breed'},dependencies:[]},content:[{type:'breeds',path,target:'test.breed:hexcat'}],files:[[path,new Uint8Array([7])]]};
 const entry={key,manifestSha256:'a'.repeat(64)},folder='C:\\Petz\\Resource\\Catz';
 for(const outcome of ['changed','unreadable','bind failure','success']){
  const manager=lockManager(),started=Promise.withResolvers(),allow=Promise.withResolvers();
  const locks={async request(...args){started.resolve();await allow.promise;return manager.request(...args);}};
  let active={generation:3,entries:[entry]},consulted=0,binds=0;
  const session=createBrowserModMountSession({generation:3,revision:4,entries:[entry],packs:[pack],failed:[]},locks,async()=>{
   assert.equal(manager.held.get(lockName)?.mode,'shared');consulted++;
   if(outcome==='unreadable')throw Error('Cannot read current selection');
   return active;
  });
  const fs=filesystem();fs.createDirectory(folder);
  const pending=session.mount(fs,async()=>{
   assert.equal(manager.held.get(lockName)?.mode,'shared');binds++;
   if(outcome==='bind failure')throw Error('Rejected owner');
  });
  await started.promise;
  assert.equal(binds,0);assert.equal(consulted,0);
  if(outcome==='changed')active={generation:4,entries:[]};
  allow.resolve();const report=await pending;
  assert.equal(consulted,1);
  assert.equal(binds,outcome==='bind failure'||outcome==='success'?1:0);
  assert.deepEqual(report.mounted.map(m=>m.key),outcome==='success'?[key]:[]);
  if(outcome!=='success')assert.equal(report.failed[0].code,outcome==='bind failure'?'mount':'revision-conflict');
  assert.equal(fs.fileExists(folder+'\\Hexcat.cat'),outcome==='success');
  await Promise.resolve();assert.equal(manager.held.has(lockName),outcome==='success');
  session.release();await Promise.resolve();assert.equal(manager.held.has(lockName),false);
 }
});
