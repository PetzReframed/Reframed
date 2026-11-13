import test from 'node:test';import assert from 'node:assert/strict';
import {mountModPacks,openBrowserModRuntime,modContentPath,modContentLabel,modMountedLockName,MOD_MOUNT_FOLDERS} from '../web/browser-mod-runtime.js';
import {createModPackStore,openModPackBackend} from '../web/browser-mod-store.js';
import {createBrowserModService} from '../web/browser-mod-service.js';
import {prepareMusicMountPlan} from '../web/browser-mod-music-mount-plan.js';
import {validateModPack} from '../web/browser-mod-pack.js';
import {ModPackError} from '../web/browser-mod-content-types.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {idbModel} from './mod-music-idb-model.mjs';
import {buildPack,buildArchive,skinBmp,tone,ENGINE} from './mod-pack-fixture.mjs';
import {lockManager} from './mod-service-fixture.mjs';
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
test('the music path is the one the music mount planner gives the same track',async()=>{
 const music=await buildPack({id:'only.music',files:{'assets/music/rain.wav':tone(0.05),'notices/LICENSE.txt':notice}}),fs=filesystem(),pack=await verified(music);
 const plan=await prepareMusicMountPlan({manifestBytes:music.manifestBytes,files:[...music.files],manifestSha256:music.manifestSha256,engineVersion:ENGINE},{filesystem:fs});
 assert.equal(await modContentPath(pack.key,pack.content[0]),plan.files[0].path);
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
