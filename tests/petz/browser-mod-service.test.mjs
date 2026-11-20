import test from 'node:test';import assert from 'node:assert/strict';
import {prepareBrowserRestoreMods,readBrowserRestorePackRooms} from '../../web/petz/browser-player-backup.js';
import {createBrowserModService,modServiceConfiguration,modFailureReport,shippedModRoomNames} from '../../web/petz/browser-mod-service.js';
import {createModPackStore,openModPackBackend} from '../../web/petz/browser-mod-store.js';
import {modContentPath,modMountedLockName} from '../../web/petz/browser-mod-runtime.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {MOD_PACK_LIMITS} from '../../web/petz/browser-mod-pack.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {buildPack,buildCatalog,buildArchive,skinBmp,tone,png,canonical,ENGINE} from './mod-pack-fixture.mjs';
import {catalogHost,lockManager,memoryCache} from './mod-service-fixture.mjs';
import {fullEditorPlayscene} from './playscene-fixture.mjs';
const code=expected=>error=>{assert(error instanceof ModPackError,String(error?.stack??error));assert.equal(error.code,expected,error.message);return true;};
const enc=new TextEncoder(),notice=enc.encode('Authored; MIT.'),dep=(id,version='1.0.0',optional=false)=>({id,version,optional});
const skin=(id,extra={})=>buildPack({id,files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':notice},...extra});
test('shipped room inventory uses file and scene packet names, special Areas and native translation conflicts',()=>{
 const manifest={format:'petz-native-application-v2',bytes:{files:[{name:'Area/AsianTemple.env'},{name:'Toyz/Arrowhead.toy'}]},
  scenes:[{container:'Area/Kitchen.env',name:'Kitchen'}],reservedRoomTranslations:['coal']};
 assert.deepEqual(shippedModRoomNames(manifest),['AsianTemple.env','Kitchen','Kitchen.env','Fullscreen','Screen Saver','coal']);
 delete manifest.reservedRoomTranslations;assert.throws(()=>shippedModRoomNames(manifest),/translation inventory/);
});
test('selection checks stock, player and peer room names on install, enable, rollback and exact Restore',async()=>{
 const model=idbModel(),stock=['Kitchen.env'],player=[],service=await createBrowserModService({config:{localImport:true,engineVersion:ENGINE},indexedDB:model.indexedDB,catalogCache:null,roomNames:async()=>[...stock,...player]});
 async function room(id,label){
  const path='assets/playscenes/'+label+'.env',pack=await buildPack({id,files:{[path]:fullEditorPlayscene({name:label}),'notices/LICENSE.txt':notice},
   rows:{[path]:{type:'playscenes'}},edit:m=>{m.notices=['notices/LICENSE.txt'];}});
  return service.importLocal((await buildArchive(pack)).file());
 }
 assert.equal((await room('stock.room','kitchen')).reason,'path-collision');
 player.push('GARDEN.env');assert.equal((await room('first.room','garden')).reason,'path-collision');
 player[0]='gardenTrn.env';await assert.rejects(service.enable('first.room@1.0.0'),code('path-collision'));
 player.length=0;await service.enable('first.room@1.0.0');const lock=await service.backupSelection();
 assert.equal((await room('peer.room','garden')).reason,'path-collision');await assert.rejects(service.enable('peer.room@1.0.0'),code('path-collision'));
 await service.disable('first.room@1.0.0');const valid=await service.planBackupSelection(lock);
 assert.equal(valid.ready,true);player.push('Garden.env');
 await assert.rejects(service.rollback(),code('path-collision'));
 const blocked=await service.planBackupSelection(lock);assert.equal(blocked.ready,false);assert.deepEqual(blocked.issues,[{key:'first.room@1.0.0',code:'path-collision'}]);
 await assert.rejects(service.applyBackupSelection(lock,{expectedRevision:valid.revision}),code('path-collision'));
 assert.deepEqual((await service.backupSelection()).order,[]);
 player.length=0;assert.equal((await service.applyBackupSelection(lock,{expectedRevision:valid.revision})).changed,true);
 assert.deepEqual((await service.backupSelection()).order,['first.room@1.0.0']);service.close();
});
test('Restore reads selected room packs from IndexedDB when the startup hint is missing',async()=>{
 const config={localImport:true,engineVersion:ENGINE},model=idbModel();
 const open=()=>createBrowserModService({config,indexedDB:model.indexedDB,catalogCache:null,roomNames:async()=>[]});
 const writer=await open(),reader=await open(),boot={enabled:true,hasEnabledPacks:false};
 try{
  const rooms=()=>readBrowserRestorePackRooms(boot,()=>reader);
  assert.deepEqual(await rooms(),[]);
  const pack=await buildPack({id:'garden.room',files:{'assets/playscenes/garden.env':fullEditorPlayscene(),'notices/LICENSE.txt':notice}});
  assert.equal((await writer.importLocal((await buildArchive(pack)).file())).enabled,true);
  assert.deepEqual(await rooms(),['C:\\Petz\\Resource\\Area\\garden.env']);
  assert.deepEqual(await readBrowserRestorePackRooms({enabled:false},()=>assert.fail('opened Mods while disabled')),[]);
  const failure=Error('could not open pack store');
  await assert.rejects(readBrowserRestorePackRooms(boot,()=>Promise.reject(failure)),error=>error===failure);
 }finally{reader.close();writer.close();}
});

test('Go To transition aliases cannot shadow an existing room during pack selection',async()=>{
 for(const [player,labels] of [
  [['GARDEN.env'],['gardentrn']],[[],['garden','gardentrn']],[[],['gardentrn','garden']],
 ]){
  const service=await createBrowserModService({config:{localImport:true,engineVersion:ENGINE},
   indexedDB:idbModel().indexedDB,catalogCache:null,roomNames:async()=>player});
  async function add(id,label){
   const path='assets/playscenes/'+label+'.env';
   const pack=await buildPack({id,files:{[path]:fullEditorPlayscene(),'notices/LICENSE.txt':notice}});
   return service.importLocal((await buildArchive(pack)).file());
  }
  try{
   if(labels.length===2)await add('first.room',labels[0]);
   const collision=await add('peer.room',labels.at(-1));
   assert.equal(collision.reason,'path-collision',labels.join(' then '));
   await assert.rejects(service.enable('peer.room@1.0.0'),code('path-collision'));
   await add('safe.room','yardtrn');
   assert.deepEqual((await service.state()).active,labels.length===2?
    ['first.room@1.0.0','safe.room@1.0.0']:['safe.room@1.0.0']);
  }finally{service.close();}
 }
});
const rewrite=(files,path,edit)=>{const value=JSON.parse(new TextDecoder().decode(files.get(path)));edit(value);files.set(path,canonical(value));};
// A catalog of: base.lib, top.app (needs base.lib), solo.pack 1.0.0 and 1.1.0, rival.pack (conflicts with solo.pack).
test('catalog installation honors the reviewed selection and package identities',async()=>{
 const {service,files,host}=await fixture();
 try{
  const latest='1.1.0',id='solo.pack';
  const before=await service.plan(id,latest);
  await service.install(id,'1.0.0');
  async function verifyNoDownload(stale){
   const at=host.log.length;
   await assert.rejects(service.install(id,latest,{approvedPlan:stale}),code('plan-changed'));
   assert.deepEqual((await service.state()).active,['solo.pack@1.0.0']);
   assert.ok(!host.log.slice(at).some(path=>path.includes('/packages/')));
  }
  await verifyNoDownload(before);
  const reviewed=await service.plan(id,latest);
  assert.deepEqual(reviewed.replaced,['solo.pack@1.0.0']);
  const path='projects/solo.pack.json',original=files.get(path);
  const changed=JSON.parse(new TextDecoder().decode(original));
  changed.releases.find(row=>row.version===latest).sha256='f'.repeat(64);
  files.set(path,canonical(changed));await service.browse({refresh:true});
  await verifyNoDownload(reviewed);
  files.set(path,original);await service.browse({refresh:true});
  const fresh=await service.plan(id,latest);
  await service.install(id,latest,{approvedPlan:structuredClone(fresh)});
  assert.deepEqual((await service.state()).active,['solo.pack@1.1.0']);
 }finally{service.close();}
});

async function fixture({config={},list=null,model=idbModel(),locks=lockManager(),cache=memoryCache()}={}){
 const packs={lib:await skin('base.lib'),app:await skin('top.app',{dependencies:[dep('base.lib')]}),solo:await buildPack({id:'solo.pack',files:{'assets/skins/a.bmp':skinBmp(),'assets/music/t.wav':tone(0.05),'preview.png':png(),'notices/LICENSE.txt':notice}}),solo2:await skin('solo.pack',{version:'1.1.0'}),rival:await skin('rival.pack',{conflicts:['solo.pack']})};
 const files=await buildCatalog(list??Object.values(packs).map(pack=>({pack}))),host=catalogHost(files);
 const service=await createBrowserModService({config:{catalogUrl:host.index,allowedOrigins:[host.origin],localImport:true,...config},indexedDB:model.indexedDB,fetch:host.fetch,locks,origin:'https://game.example',catalogCache:cache,sleep:async()=>{}});
 return{service,host,files,packs,model,locks};
}

test('a catalog install without Web Locks preserves another tab’s disable during its download', {timeout:10000},async()=>{
 const model=idbModel(),{service,host,files}=await fixture({model,locks:null});
 const peer=await createBrowserModService({config:{},indexedDB:model.indexedDB,locks:null,catalogCache:null});
 const {promise:started,resolve:notifyStarted}=Promise.withResolvers();
 const {promise:continueDownload,resolve:resume}=Promise.withResolvers();
 try{
  await service.install('base.lib','1.0.0');
  const record=JSON.parse(new TextDecoder().decode(files.get('projects/solo.pack.json'))).releases.find(r=>r.version==='1.0.0');
  host.fail(record.package,async()=>{notifyStarted();await continueDownload;return new Response(files.get(record.package));});
  const install=service.install('solo.pack','1.0.0');
  await Promise.race([started,install.then(()=>assert.fail('install completed before downloading the pack'))]);
  await peer.disable('base.lib@1.0.0');
  resume();
  await assert.rejects(install,code('revision-conflict'));
  assert.deepEqual((await peer.state()).active,[]);
  host.fail(record.package,null);
  await service.install('solo.pack','1.0.0');
  assert.deepEqual((await peer.state()).active,['solo.pack@1.0.0']);
 }finally{resume();service.close();peer.close();}
});

test('a catalog install without Web Locks reuses its staged dependency after a peer changes the selection', {timeout:10000},async()=>{
 const model=idbModel(),{service,host,files}=await fixture({model,locks:null});
 const peer=await createBrowserModService({config:{},indexedDB:model.indexedDB,locks:null,catalogCache:null});
 const archive=id=>JSON.parse(new TextDecoder().decode(files.get('projects/'+id+'.json'))).releases[0].package;
 const dependency=archive('base.lib'),root=archive('top.app');
 const {promise:rootRequested,resolve:notify}=Promise.withResolvers();
 const {promise:continueDownload,resolve:resume}=Promise.withResolvers();
 try{
  await service.install('solo.pack','1.0.0');
  host.fail(root,async()=>{notify();await continueDownload;return new Response(files.get(root));});
  const install=service.install('top.app','1.0.0');
  await Promise.race([rootRequested,install.then(()=>assert.fail('install completed before downloading the root'))]);
  const staged=await peer.state();
  assert.deepEqual(staged.packs.map(p=>[p.key,p.enabled]),[['base.lib@1.0.0',false],['solo.pack@1.0.0',true]]);
  await peer.disable('solo.pack@1.0.0');
  const changed=await peer.state();
  resume();
  await assert.rejects(install,code('revision-conflict'));
  const conflicted=await peer.state();
  assert.equal(conflicted.generation,changed.generation);
  assert.deepEqual(conflicted.active,[]);
  assert.deepEqual(conflicted.packs.map(p=>p.key),['base.lib@1.0.0','solo.pack@1.0.0']);
  host.fail(root,null);
  await service.install('top.app','1.0.0');
  assert.deepEqual((await peer.state()).active,['base.lib@1.0.0','top.app@1.0.0']);
  assert.deepEqual(host.log.filter(url=>url.endsWith('/'+dependency)||url.endsWith('/'+root)),
   [dependency,root,root].map(path=>new URL(path,host.index).href));
 }finally{resume();service.close();peer.close();}
});

test('a breed provider stays selected for saved pets, unreadable saves and another running game',async()=>{
 const model=idbModel(),locks=lockManager(),installed=await fixture({model,locks});
 const pack=installed.packs.lib,key=pack.key,name='c:\\petz\\resource\\catz\\hexcat.cat';
 await installed.service.install(pack.id,pack.version);installed.service.close();
 const base=await openModPackBackend({indexedDB:model.indexedDB});
 // A stored breed summary can outlive its validating engine. Removing this
 // version must work without decoding it in the new engine.
 const backend={...base,async overview(){
  const result=await base.overview();
  for(const row of result.summaries)if(row.key===key)row.content=[{type:'breeds',path:'assets/breeds/HexCat.cat',target:pack.id+':hexcat'}];
  return result;
 }};
 let paths=new Set([name]),checks=0,underPetLock=false;
 const service=await createBrowserModService({config:{},backend,locks,withPetBreedPaths:async action=>{
  checks++;if(paths===null)throw Error('Pet storage unavailable');
  underPetLock=true;try{return await action(paths);}finally{underPetLock=false;}
 }});
 const originalPublish=backend.publishSelection;
 backend.publishSelection=(...args)=>{assert(underPetLock);assert(locks.held.has(modMountedLockName(key)));return originalPublish(...args);};
 try{
  await assert.rejects(service.disable(key),code('saved-breed-in-use'));
  paths=null;await assert.rejects(service.disable(key),code('breed-inventory'));
  paths=new Set();
  const empty={...await service.backupSelection(),packs:[],order:[]};
  const incomingBreeds=async()=>new Set([name]);
  const held=await service.planBackupSelection(empty,{incomingBreeds});
  assert.deepEqual(held.issues,[{key,code:'saved-breed-in-use'}]);
  const ready=await service.planBackupSelection(empty);assert(ready.ready);
  await assert.rejects(service.applyBackupSelection(empty,{expectedRevision:ready.revision,confirmEmpty:true,incomingBreeds}),code('saved-breed-in-use'));
  assert.deepEqual((await service.state()).active,[key]);
  const before=checks;
  await locks.request(modMountedLockName(key),{mode:'shared'},()=>assert.rejects(service.disable(key),code('in-use-running')));
  assert.equal(checks,before);
  assert.deepEqual((await service.state()).active,[key]);
  await service.disable(key);assert.deepEqual((await service.state()).active,[]);
  paths.add(name);await assert.rejects(service.remove(key),code('saved-breed-in-use'));
 }finally{service.close();}
});
test('credits expose all installed authors and complete notice text without catalog access',async()=>{
 const authors=Array.from({length:12},(_,i)=>({name:'Author '+i})),longText='credits '.repeat(4000);
 const pack=await skin('credits.pack',{engine:ENGINE,files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':enc.encode(longText)},edit:m=>{m.authors=authors;}});
 const {service,host,model}=await fixture();await service.importLocal((await buildArchive(pack)).file());
 const before=host.log.length;
 const superseded=new AbortController(),obsolete=service.credits(pack.key,{signal:superseded.signal});superseded.abort();
 await assert.rejects(obsolete,code('cancelled'));
 const credits=await service.credits(pack.key);
 assert.deepEqual(credits.authors,authors.map(a=>a.name));assert.equal(credits.license,'MIT');
 assert.deepEqual(credits.notices,[{path:'notices/LICENSE.txt',text:longText}]);assert.equal(host.log.length,before);
 await assert.rejects(service.credits('gone.pack@1.0.0'),code('missing-pack'));service.close();
 const next=await createBrowserModService({config:{engineVersion:'git-'+'4'.repeat(40)},indexedDB:model.indexedDB,catalogCache:null});
 assert.deepEqual(await next.credits(pack.key),credits);
 await assert.rejects(next.preview(pack.key),code('engine-mismatch'));
 const storedNotice=new Map(model.rows.get('pack:'+pack.key).files).get('notices/LICENSE.txt');
 storedNotice[0]^=1;
 await assert.rejects(next.credits(pack.key),code('file-hash'));
 await assert.rejects(next.notices(pack.key),code('file-hash'));
 model.rows.delete('pack:'+pack.key);
 await assert.rejects(next.notices(pack.key),code('missing-pack'));
 next.close();
});
test('a new engine skips incompatible packs and disables only the confirmed group and required dependents',async()=>{
 const {model,service}=await fixture(),nextEngine='git-'+'4'.repeat(40);
 const packs=await Promise.all(['exact.one','exact.two'].map(id=>skin(id,{engine:ENGINE})));
 const child=await skin('child.pack',{dependencies:[dep('exact.one')]}),grandchild=await skin('another.child',{dependencies:[dep('child.pack')]});
 const survivor=await skin('portable.case',{dependencies:[dep('exact.two','1.0.0',true)]});
 for(const pack of [...packs,child,grandchild,survivor])await service.importLocal((await buildArchive(pack)).file());
 service.close();
 const store=createModPackStore(await openModPackBackend({indexedDB:model.indexedDB}));
 const snapshot=await store.activeSnapshot({currentEngineVersion:nextEngine});store.close();
 assert.deepEqual(snapshot.packs.map(p=>p.key),[survivor.key]);
 assert.deepEqual(new Map(snapshot.failed.map(row=>[row.key,row.code])),new Map([
  ...packs.map(p=>[p.key,'engine-mismatch']),[child.key,'dependency-failed'],[grandchild.key,'dependency-failed']
 ]));
 const next=await createBrowserModService({config:{engineVersion:nextEngine},indexedDB:model.indexedDB,catalogCache:null});
 assert.deepEqual((await next.credits(packs[0].key)).notices,[{path:'notices/LICENSE.txt',text:'Authored; MIT.'}]);
 const before=await next.state(),plan=before.engineRecovery;
 assert.deepEqual(plan.incompatible,packs.map(p=>p.key));
 assert.deepEqual(plan.dependents,[child.key,grandchild.key]);
 await assert.rejects(next.disableIncompatible({...plan,dependents:[child.key]}),code('revision-conflict'));
 const reference=await modContentPath(child.key,child.manifest.files.find(f=>f.type==='skins'));
 await assert.rejects(next.disableIncompatible(plan,{references:[reference]}),code('in-use'));
 const abort=new AbortController();abort.abort();
 await assert.rejects(next.disableIncompatible(plan,{signal:abort.signal}),code('cancelled'));
 assert.equal((await next.state()).generation,before.generation);
 await next.disableIncompatible(plan);
 const after=await next.state();assert.deepEqual(after.active,[survivor.key]);assert.equal(after.packs.length,5);
 assert.equal(after.generation,before.generation+1);assert.equal(after.engineRecovery,null);
 await assert.rejects(next.disableIncompatible(plan),code('revision-conflict'));
 for(const pack of [...packs,child,grandchild])await next.remove(pack.key);
 assert.deepEqual((await next.state()).packs.map(p=>p.key),[survivor.key]);
 next.close();
});
test('settings: ceilings only tighten, the engine identity is exact, origins are checked',()=>{
 assert.equal(modServiceConfiguration({}).limits.archiveBytes,MOD_PACK_LIMITS.archiveBytes);assert.equal(modServiceConfiguration({}).localImport,false);assert.equal(modServiceConfiguration({}).engineVersion,ENGINE);
 assert.equal(modServiceConfiguration({maxDownloadBytes:1000,maxExpandedBytes:2000,maxFiles:3}).limits.files,3);
 assert.throws(()=>modServiceConfiguration({maxDownloadBytes:MOD_PACK_LIMITS.archiveBytes+1}),code('limits'));assert.throws(()=>modServiceConfiguration({engineVersion:'1.0'}),code('engine-identity'));assert.throws(()=>modServiceConfiguration({allowedOrigins:['http://mods.example']}),code('catalog-source'));
});
test('with nothing installed there is nothing active, and browsing lists the catalog',async()=>{
 const{service}=await fixture(),state=await service.state();
 assert.deepEqual({generation:state.generation,active:state.active,packs:state.packs,previous:state.previous},{generation:0,active:[],packs:[],previous:null});
 const browse=await service.browse();assert.deepEqual(browse.projects.map(p=>p.id),['base.lib','top.app','solo.pack','rival.pack']);assert.equal(browse.stale,false);
 const details=await service.details('solo.pack');assert.deepEqual(details.releases.map(r=>[r.version,r.support.installable,r.installed]),[['1.1.0',true,false],['1.0.0',true,false]]);assert.deepEqual(details.releases[1].types,['music','skins']);
});
test('cancelling catalog activation keeps verified installs staged and the previous selection intact',async()=>{
 const {service}=await fixture(),controller=new AbortController();
 await assert.rejects(service.install('top.app','1.0.0',{signal:controller.signal,onProgress:event=>{
  if(event.stage==='activate')controller.abort();
 }}),code('cancelled'));
 const state=await service.state();
 assert.deepEqual(state.active,[]);assert.equal(state.generation,0);assert.equal(state.packs.length,2);
 service.close();
});
test('closing a local import during final selection publication aborts the transaction and reports cancellation',async()=>{
 const model=idbModel(),backend=await openModPackBackend({indexedDB:model.indexedDB}),controller=new AbortController();
 const service=await createBrowserModService({config:{localImport:true},backend:{...backend,publishSelection(...args){
  const pending=backend.publishSelection(...args);controller.abort();return pending;
 }}});
 const pack=await skin('solo.case'),archive=await buildArchive(pack);
 await assert.rejects(service.importLocal(archive.file(),{signal:controller.signal}),code('cancelled'));
 const state=await service.state();
 assert.deepEqual(state.active,[]);assert.equal(state.generation,0);assert.equal(state.packs.length,1);
 service.close();
});
test('a plan shows every pack needed and the full download size before anything is fetched',async()=>{
 const{service,host,files}=await fixture(),plan=await service.plan('top.app','1.0.0');
 assert.deepEqual(plan.packs.map(p=>[p.key,p.download]),[['base.lib@1.0.0',true],['top.app@1.0.0',true]]);assert.deepEqual(plan.selection,['base.lib@1.0.0','top.app@1.0.0']);assert.deepEqual(plan.overrides,[]);
 assert.equal(plan.downloadBytes,[...files].filter(([path])=>path.startsWith('packages/')).map(([,bytes])=>bytes.length).sort().slice(0,0).length+plan.packs.reduce((n,p)=>n+p.bytes,0));assert(plan.downloadBytes>2*1440000);
 assert(!host.log.some(address=>address.includes('/packages/')));assert.equal((await service.state()).packs.length,0);
});
test('install: dependencies first, every hash checked, one selection published at the end',async()=>{
 const{service,packs,model}=await fixture(),progress=[];
 const result=await service.install('top.app','1.0.0',{onProgress:p=>progress.push(p.stage+':'+p.key)});
 assert.deepEqual(result,{key:'top.app@1.0.0',generation:1,added:['base.lib@1.0.0','top.app@1.0.0'],replaced:[]});
 assert.deepEqual([...new Set(progress)],['download:base.lib@1.0.0','verify:base.lib@1.0.0','download:top.app@1.0.0','verify:top.app@1.0.0','activate:top.app@1.0.0']);
 const state=await service.state();assert.deepEqual(state.active,['base.lib@1.0.0','top.app@1.0.0']);assert.deepEqual(state.packs.map(p=>[p.key,p.enabled,p.source]),[['base.lib@1.0.0',true,'catalog'],['top.app@1.0.0',true,'catalog']]);
 const lock=model.rows.get('active').lock;assert.equal(lock.packs[1].manifestSha256,packs.app.manifestSha256);assert.deepEqual(lock.packs[1].dependencies,['base.lib@1.0.0']);assert.equal(lock.packs[0].catalog,'https://mods.example/catalog/v1/index.json');
 // Installing what is installed downloads nothing and changes nothing but the generation.
 const again=await fixture({model});assert.equal((await again.service.plan('top.app','1.0.0')).downloadBytes,0);
});
test('a package whose bytes do not match the catalog hash installs nothing and leaves the selection',async()=>{
 const{service,host,files,model}=await fixture();await service.install('base.lib','1.0.0');const before=structuredClone([...model.rows]);
 const path=[...files.keys()].find(p=>p.startsWith('packages/')&&files.get(p).length===(JSON.parse(new TextDecoder().decode(files.get('projects/top.app.json'))).releases[0].bytes)&&p.includes(JSON.parse(new TextDecoder().decode(files.get('projects/top.app.json'))).releases[0].sha256));
 const corrupt=files.get(path).slice();corrupt[corrupt.length-100]^=1;files.set(path,corrupt);
 await assert.rejects(service.install('top.app','1.0.0'),code('archive-hash'));assert.deepEqual([...model.rows],before);assert(host.log.some(a=>a.endsWith(path)));
});
test('a same-size package swap with a matching hash in a forged record is still caught by the manifest and file hashes',async()=>{
 const{service,files,model,packs}=await fixture();
 // The record names the right manifest hash but the archive holds another pack's file under the same name.
 const forged=await buildArchive({...packs.lib,files:new Map([...packs.lib.files].map(([p,b])=>[p,p.endsWith('.bmp')?skinBmp([9,9,9]):b]))});
 rewrite(files,'projects/base.lib.json',r=>{files.set('packages/'+forged.sha256+'.petzmod',forged.bytes);r.releases[0].package='packages/'+forged.sha256+'.petzmod';r.releases[0].sha256=forged.sha256;r.releases[0].bytes=forged.bytes.length;});
 await assert.rejects(service.install('base.lib','1.0.0'),code('file-hash'));assert.equal(model.rows.size,0);
});
test('the catalog installer verifies published content types, expanded size and the reviewed engine',async()=>{
 const pack=await buildPack({id:'album.record',files:{'assets/music/rain.wav':tone(0.02),'notices/LICENSE.txt':notice}});
 const archive=await buildArchive(pack);
 const current='git-'+'a'.repeat(40);
 async function catalogFor(source,edit,engine=current){
  const files=await buildCatalog([{pack:source,archive:source===pack?archive:undefined,edit}]);
  const host=catalogHost(files);
  const service=await createBrowserModService({config:{catalogUrl:host.index,allowedOrigins:[host.origin],engineVersion:engine,localImport:true},
   indexedDB:idbModel().indexedDB,fetch:host.fetch,origin:'https://game.example',catalogCache:null,locks:lockManager()});
  return {service,host};
 }
 for(const edit of [r=>{r.types=['skins'];},r=>{r.expandedBytes--;},r=>{r.expandedBytes++;}]){
  const {service}=await catalogFor(pack,edit);
  try{
   await assert.rejects(service.install(pack.id,pack.version),code('catalog-mismatch'));
   assert.deepEqual((await service.state()).packs,[]);
  }finally{service.close();}
 }
 const exact=await buildPack({id:pack.id,engine:current,files:Object.fromEntries(pack.files)});
 const widened=await catalogFor(exact,r=>{r.compatibility={...r.compatibility,engine:'*'};});
 try{await assert.rejects(widened.service.install(exact.id,exact.version),code('catalog-mismatch'));}finally{widened.service.close();}
 const pin=r=>{r.compatibility={...r.compatibility,engine:current};};
 const good=await catalogFor(pack,pin);
 try{await good.service.install(pack.id,pack.version);assert.deepEqual((await good.service.state()).active,[pack.key]);}finally{good.service.close();}
 const other=await catalogFor(pack,pin,'git-'+'b'.repeat(40));
 try{
  await assert.rejects(other.service.install(pack.id,pack.version),code('engine-mismatch'));
  assert(!other.host.log.some(url=>url.endsWith('.petzmod')));
 }finally{other.service.close();}
});
test('an already present pack cannot silently replace the reviewed download or skip its review status',async()=>{
 const {service,files,packs}=await fixture();
 const changed=await skin('base.lib',{name:'Different archive under the same id'});
 const browseRelease=async()=>(await service.details(changed.id)).releases.find(r=>r.version===changed.version);
 await service.importLocal((await buildArchive(changed)).file());
 assert.ok((await service.state()).active.includes(changed.key));
 for(const active of [true,false]){
  if(!active)await service.disable(changed.key);
  const row=await browseRelease();
  assert.deepEqual([row.installed,row.enabled,row.support.installable,row.support.reason],[false,false,false,'catalog-changed']);
 }
 await assert.rejects(service.plan('top.app','1.0.0'),code('catalog-changed'));
 assert.deepEqual((await service.state()).active,[]);
 await service.remove(changed.key);
 await service.importLocal((await buildArchive(packs.lib)).file());
 const exact=await browseRelease();
 assert.deepEqual([exact.installed,exact.enabled,exact.support.installable,exact.support.reason],[true,true,true,null]);
 await service.disable(packs.lib.key);
 const disabled=await browseRelease();assert.deepEqual([disabled.installed,disabled.enabled,disabled.support.installable],[true,false,true]);
 rewrite(files,'projects/base.lib.json',r=>{r.releases[0].validation='structure-only';});
 await service.browse({refresh:true});
 await assert.rejects(service.plan('top.app','1.0.0'),code('dependency-unavailable'));
 assert.deepEqual((await service.state()).active,[]);
 service.close();
});
test('a catalog install needs a reviewed record for each required pack even when a local copy exists',async()=>{
 const library=await skin('local.library'),app=await skin('reviewed.app',{dependencies:[dep(library.id)]});
 const {service,host}=await fixture({list:[{pack:app}]});
 try{
  await service.importLocal((await buildArchive(library)).file());
  await service.disable(library.key);
  await assert.rejects(service.plan(library.id,library.version),code('unknown-release'));
  await assert.rejects(service.install(app.id,app.version),code('missing-dependency'));
  assert.deepEqual((await service.state()).active,[]);
  assert(!host.log.some(url=>url.includes('/packages/')));
  await service.enable(library.key);
  assert.deepEqual((await service.state()).active,[library.key]);
 }finally{service.close();}
});
test('a record that disagrees with its manifest about dependencies or identity is refused',async()=>{
 let f=await fixture();rewrite(f.files,'projects/top.app.json',r=>{r.releases[0].dependencies=[];});await assert.rejects(f.service.install('top.app','1.0.0'),code('catalog-mismatch'));assert.deepEqual((await f.service.state()).active,[]);
 f=await fixture();rewrite(f.files,'projects/rival.pack.json',r=>{r.releases[0].conflicts=[];});await assert.rejects(f.service.install('rival.pack','1.0.0'),code('catalog-mismatch'));
 f=await fixture();rewrite(f.files,'projects/base.lib.json',r=>{r.releases[0].manifestSha256='0'.repeat(64);});await assert.rejects(f.service.install('base.lib','1.0.0'),code('manifest-hash'));assert.equal(f.model.rows.size,0);
});
test('an interrupted or cancelled download keeps the old selection; what was already verified stays downloaded',async()=>{
 const{service,host,files}=await fixture();await service.install('solo.pack','1.0.0');
 const record=JSON.parse(new TextDecoder().decode(files.get('projects/top.app.json'))).releases[0];
 host.fail(record.package,()=>new Response(new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(4096));controller.error(Error('connection reset'));}}),{status:200}));
 await assert.rejects(service.install('top.app','1.0.0'),code('network'));
 let state=await service.state();assert.deepEqual(state.active,['solo.pack@1.0.0']);assert.equal(state.generation,1);assert.deepEqual(state.packs.map(p=>[p.key,p.enabled]),[['base.lib@1.0.0',false],['solo.pack@1.0.0',true]]);
 const abort=new AbortController();host.fail(record.package,init=>new Promise((_,fail)=>{init.signal.addEventListener('abort',()=>fail(Object.assign(Error('aborted'),{name:'AbortError'})));queueMicrotask(()=>abort.abort());}));
 await assert.rejects(service.install('top.app','1.0.0',{signal:abort.signal}),code('cancelled'));assert.equal((await service.state()).generation,1);
 host.fail(record.package,null);assert.equal((await service.install('top.app','1.0.0')).generation,2);assert.deepEqual((await service.state()).active,['base.lib@1.0.0','solo.pack@1.0.0','top.app@1.0.0']);
});
test('conflicts, cycles, missing and unavailable dependencies are refused at the plan',async()=>{
 const{service}=await fixture();await service.install('solo.pack','1.0.0');
 await assert.rejects(service.plan('rival.pack','1.0.0'),code('conflict'));await assert.rejects(service.install('rival.pack','1.0.0'),code('conflict'));assert.deepEqual((await service.state()).active,['solo.pack@1.0.0']);
 await assert.rejects(service.plan('solo.pack','9.9.9'),code('unknown-release'));await assert.rejects(service.plan('no.pack','1.0.0'),code('unknown-release'));
 const x=await skin('x.pack',{dependencies:[dep('y.pack')]}),y=await skin('y.pack',{dependencies:[dep('x.pack')]}),lonely=await skin('lonely.pack',{dependencies:[dep('gone.pack')]}),needs=await skin('needs.old',{dependencies:[dep('old.pack')]}),old=await skin('old.pack');
 const other=await fixture({list:[{pack:x},{pack:y},{pack:lonely},{pack:needs},{pack:old,yanked:true}]});
 await assert.rejects(other.service.plan('x.pack','1.0.0'),code('dependency-cycle'));await assert.rejects(other.service.plan('lonely.pack','1.0.0'),code('missing-dependency'));
 await assert.rejects(other.service.plan('needs.old','1.0.0'),code('dependency-unavailable'));await assert.rejects(other.service.plan('old.pack','1.0.0'),code('yanked'));
 assert(!other.host.log.some(address=>address.includes('/packages/')));
});
test('releases this build cannot use say why and are never downloaded',async()=>{
 const toy=await buildPack({id:'toy.pack',files:{'assets/toyz/ball.toy':skinBmp(),'notices/LICENSE.txt':notice},rows:{'assets/toyz/ball.toy':{type:'toyz'}}}),plain=await skin('plain.pack'),exact=await skin('exact.pack',{engine:'git-'+'a'.repeat(40)});
 const{service,host}=await fixture({list:[{pack:toy},{pack:plain,installable:false},{pack:exact}]});
 assert.equal((await service.details('toy.pack')).releases[0].support.reason,'unsupported-type');assert.deepEqual((await service.details('plain.pack')).releases[0].support,{installable:false,reason:'not-installable',note:'No runtime asset adapters are released.'});
 await assert.rejects(service.install('toy.pack','1.0.0'),code('unsupported-type'));await assert.rejects(service.install('plain.pack','1.0.0'),code('not-installable'));await assert.rejects(service.install('exact.pack','1.0.0'),code('engine-mismatch'));
 assert(!host.log.some(address=>address.includes('/packages/')));
 const small=await fixture({config:{maxDownloadBytes:100000}});await assert.rejects(small.service.install('base.lib','1.0.0'),code('too-large'));
});
test('store quota is checked at the plan, before a download',async()=>{
 const model=idbModel(),{service,host}=await fixture({model});await service.install('base.lib','1.0.0');
 model.rows.get('meta').bytes=256*1024*1024-1000;await assert.rejects(service.install('solo.pack','1.0.0'),code('store-quota'));assert.equal(host.log.filter(a=>a.includes('/packages/')).length,1);
});
test('local package import: off unless the deployment allows it; staged, then enabled when its dependencies are installed',async()=>{
 const off=await fixture({config:{localImport:false}}),pack=await skin('friend.pack'),archive=await buildArchive(pack);
 await assert.rejects(off.service.importLocal(archive.file()),code('local-import-disabled'));
 const{service,packs}=await fixture(),got=await service.importLocal(archive.file());assert.deepEqual(got,{key:'friend.pack@1.0.0',enabled:true,generation:1,reason:null});
 const state=await service.state();assert.deepEqual(state.packs.map(p=>[p.key,p.source,p.enabled]),[['friend.pack@1.0.0','local',true]]);
 await assert.rejects(service.importLocal(archive.file()),code('already-installed'));
 const needs=await service.importLocal((await buildArchive(packs.app)).file());assert.equal(needs.enabled,false);assert.equal(needs.reason,'missing-dependency');assert.deepEqual((await service.state()).packs.find(p=>p.key==='top.app@1.0.0').missing,['base.lib@1.0.0']);
 await service.importLocal((await buildArchive(packs.lib)).file());assert.equal((await service.enable('top.app@1.0.0')).generation,3);
 const bad=archive.bytes.slice();bad[bad.length-200]^=1;await assert.rejects(service.importLocal(new File([bad],'bad.petzmod')),e=>e instanceof ModPackError&&['archive','file-hash'].includes(e.code));
 await assert.rejects(service.importLocal(new File([new Uint8Array(4)],'tiny.petzmod')),code('archive-size'));await assert.rejects(service.importLocal({name:'x'}),code('archive'));
 assert.equal((await service.state()).generation,3);
});
test('disable and remove: refused while required, referenced by a save, enabled or mounted by a running game',async()=>{
 const{service,locks}=await fixture();await service.install('top.app','1.0.0');await service.install('solo.pack','1.0.0');
 await assert.rejects(service.disable('base.lib@1.0.0'),code('required-by'));await assert.rejects(service.remove('solo.pack@1.0.0'),code('enabled'));
 const state=await service.state(),solo=state.packs.find(p=>p.key==='solo.pack@1.0.0');assert.deepEqual(solo.content,[{type:'skins',label:'a'},{type:'music',label:'t'}]);
 const stored=JSON.parse(new TextDecoder().decode((await fixture()).packs.solo.manifestBytes)).files.find(f=>f.type==='skins');
 const used=(await modContentPath('solo.pack@1.0.0',{type:'skins',target:stored.target,sha256:stored.sha256})).toUpperCase();
 await assert.rejects(service.disable('solo.pack@1.0.0',{references:[used]}),code('in-use'));assert.deepEqual((await service.state()).active,state.active);
 await service.disable('solo.pack@1.0.0',{references:['c:\\uploads\\other.bmp']});
 await assert.rejects(service.remove('solo.pack@1.0.0',{references:[used]}),code('in-use'));
 // A running game holds a shared lock on each version it mounted.
 let stop;const running=locks.request(modMountedLockName('solo.pack@1.0.0'),{mode:'shared'},()=>new Promise(resolve=>{stop=resolve;}));
 await assert.rejects(service.remove('solo.pack@1.0.0'),code('in-use-running'));assert.equal((await service.state()).packs.length,3);
 stop();await running;await service.remove('solo.pack@1.0.0');assert.deepEqual((await service.state()).packs.map(p=>p.key),['base.lib@1.0.0','top.app@1.0.0']);
 await assert.rejects(service.remove('solo.pack@1.0.0'),code('missing-pack'));
});
test('updates are asked for, list only newer installable releases, and replace the enabled version',async()=>{
 const{service,host}=await fixture();await service.install('solo.pack','1.0.0');await service.install('base.lib','1.0.0');host.log.length=0;
 const check=await service.checkUpdates();assert.deepEqual(check.updates,[{id:'solo.pack',name:'Synthetic pack',installed:'1.0.0',latest:'1.1.0',bytes:check.updates[0].bytes,enabled:true}]);assert.deepEqual(check.notices,[]);
 assert.deepEqual(host.log.map(a=>a.slice(a.lastIndexOf('/')+1)).sort(),['base.lib.json','index.json','solo.pack.json'],'only installed catalog packs are looked up');
 const plan=await service.plan('solo.pack','1.1.0');assert.deepEqual(plan.replaced,['solo.pack@1.0.0']);
 const used=(await service.state()).packs.find(p=>p.key==='solo.pack@1.0.0');assert(used.enabled);
 const done=await service.install('solo.pack','1.1.0');assert.deepEqual(done.replaced,['solo.pack@1.0.0']);
 const state=await service.state();assert.deepEqual(state.packs.filter(p=>p.id==='solo.pack').map(p=>[p.version,p.enabled]),[['1.0.0',false],['1.1.0',true]]);
 assert.deepEqual((await service.checkUpdates()).updates,[]);
 // Return to the previous set, then remove the unused newer version.
 const back=await service.rollback();assert.deepEqual(back.keys,['base.lib@1.0.0','solo.pack@1.0.0']);await service.remove('solo.pack@1.1.0');assert.deepEqual((await service.state()).packs.map(p=>p.key),['base.lib@1.0.0','solo.pack@1.0.0']);
});
test('backup Case skin preflight uses the exact active pack version without catalogue access',async()=>{
 const {service,packs,host}=await fixture();
 await service.install('solo.pack','1.0.0');
 const item=packs.solo.manifest.files.find(row=>row.type==='skins'),key='solo.pack@1.0.0';
 const path=await modContentPath(key,item),other=await modContentPath('solo.pack@1.1.0',item);
 const requests=host.log.length;
 assert.equal(await service.hasPackSkin(path.toUpperCase()),true);
 assert.equal(await service.hasPackSkin(other),false);
 await service.disable(key);
 assert.equal(await service.hasPackSkin(path),false);
 assert.equal(host.log.length,requests);service.close();
});

test('backup Case skin preflight verifies required dependency bytes but leaves unrelated packs unread',async()=>{
 const {service,packs,model,host}=await fixture();
 await service.install('top.app','1.0.0');await service.install('solo.pack','1.0.0');
 const path=await modContentPath('top.app@1.0.0',packs.app.manifest.files.find(row=>row.type==='skins'));
 const corrupt=key=>{const bmp=new Map(model.rows.get('pack:'+key).files).get('assets/skins/a.bmp');bmp[bmp.length-1]^=1;};
 const requests=host.log.length;
 corrupt('solo.pack@1.0.0');assert.equal(await service.hasPackSkin(path),true);
 corrupt('base.lib@1.0.0');await assert.rejects(service.hasPackSkin(path),code('file-hash'));
 assert.equal(host.log.length,requests);service.close();
});

test('restore backup selection requires exact installed archives and can enable a disabled dependency closure offline',async()=>{
 const source=await fixture();assert.equal(await source.service.backupSelection(),undefined);
 await source.service.install('top.app','1.0.0');
 const lock=await source.service.backupSelection(),dest=await fixture(),service=dest.service;
 const empty=await service.planBackupSelection(lock);
 assert.deepEqual(empty.issues,[{key:'base.lib@1.0.0',code:'missing-pack'},{key:'top.app@1.0.0',code:'missing-pack'}]);
 assert.equal((await service.state()).generation,0);
 // A locally supplied byte-for-byte catalog archive satisfies its source identity.
 for(const pack of [source.packs.lib,source.packs.app])await service.importLocal((await buildArchive(pack)).file());
 await service.disable('top.app@1.0.0');await service.disable('base.lib@1.0.0');
 dest.host.offline(true);const requests=dest.host.log.length,plan=await service.planBackupSelection(lock);
 assert.deepEqual(plan.issues,[]);assert.equal(plan.ready,true);assert.equal(plan.changed,true);
 assert.deepEqual(plan.keys,['base.lib@1.0.0','top.app@1.0.0']);
 const active=await service.applyBackupSelection(lock,{expectedRevision:plan.revision});
 assert.equal(active.generation,plan.generation+1);assert.deepEqual(active.keys,plan.keys);
 assert.deepEqual((await service.backupSelection()).packs.map(p=>p.source),['local','local']);
 const again=await service.planBackupSelection(lock);assert.equal(again.changed,false);assert.deepEqual(again.skinPaths,plan.skinPaths);
 assert.equal(plan.skinPaths.length,2);assert.deepEqual(await service.applyBackupSelection(lock,{expectedRevision:again.revision}),{generation:active.generation,keys:active.keys,changed:false});
 const different=structuredClone(lock);different.packs[0].packageSha256='f'.repeat(64);
 const refused=await service.planBackupSelection(different);assert.deepEqual(refused.issues,[{key:'base.lib@1.0.0',code:'package-identity'}]);
 await assert.rejects(service.applyBackupSelection(different,{expectedRevision:again.revision}),code('package-identity'));
 assert.equal((await service.state()).generation,active.generation);assert.equal(dest.host.log.length,requests);
 service.close();source.service.close();
});

test('supply backup package stages exact player-picked archives without activating or fetching',async()=>{
 const source=await fixture(),dest=await fixture(),{service,host}=dest;
 await source.service.install('top.app','1.0.0');const lock=await source.service.backupSelection();
 const app=source.packs.app,lib=source.packs.lib,appFile=(await buildArchive(app)).file(),libFile=(await buildArchive(lib)).file();
 const initial=await service.planBackupSelection(lock),requests=host.log.length;
 assert.equal(initial.canSupply,true);
 const supplied=await service.supplyBackupPackage(lock,app.key,appFile,{expectedRevision:initial.revision});
 assert.deepEqual(supplied,{key:app.key,revision:initial.revision+1});
 assert.equal(await service.backupSelection(),undefined);assert.deepEqual((await service.state()).active,[]);
 await assert.rejects(service.supplyBackupPackage(lock,lib.key,libFile,{expectedRevision:initial.revision}),code('revision-conflict'));
 const next=await service.planBackupSelection(lock);
 assert.deepEqual(next.issues,[{key:lib.key,code:'missing-pack'}]);
 await assert.rejects(service.supplyBackupPackage(lock,app.key,appFile,{expectedRevision:next.revision}),code('already-installed'));
 await service.supplyBackupPackage(lock,lib.key,libFile,{expectedRevision:next.revision});
 const ready=await service.planBackupSelection(lock);
 assert.equal(ready.ready,true);assert.equal(ready.generation,initial.generation);
 assert.deepEqual((await service.state()).active,[]);assert.equal(await service.backupSelection(),undefined);
 assert.deepEqual((await service.applyBackupSelection(lock,{expectedRevision:ready.revision})).keys,[lib.key,app.key]);
 assert.deepEqual((await service.backupSelection()).packs.map(p=>p.source),['local','local']);assert.equal(host.log.length,requests);
 service.close();source.service.close();
});

test('supply backup package rejects policy, cancellation and mismatched identities before storing',async()=>{
 const source=await fixture();await source.service.install('solo.pack','1.0.0');
 const lock=await source.service.backupSelection(),key=source.packs.solo.key,archive=await buildArchive(source.packs.solo),file=archive.file();
 const off=await fixture({config:{localImport:false}});
 assert.equal((await off.service.planBackupSelection(lock)).canSupply,false);
 await assert.rejects(off.service.supplyBackupPackage(lock,key,file,{expectedRevision:0}),code('local-import-disabled'));off.service.close();
 const {service,host}=await fixture(),options={expectedRevision:0},requests=host.log.length;
 const supply=(saved,picked,extra=options)=>service.supplyBackupPackage(saved,saved.order[0],picked,extra);
 const stopped=new AbortController();stopped.abort();
 await assert.rejects(supply(lock,file,{...options,signal:stopped.signal}),code('cancelled'));
 await assert.rejects(supply(lock,new File([archive.bytes.slice(1)],'short.petzmod')),code('archive-size'));
 const changed=archive.bytes.slice();changed[changed.length-1]^=1;
 await assert.rejects(supply(lock,new File([changed],'changed.petzmod')),code('archive-hash'));
 const wrongManifest=structuredClone(lock);wrongManifest.packs[0].manifestSha256='a'.repeat(64);
 await assert.rejects(supply(wrongManifest,file),code('manifest-hash'));
 const wrongKey=structuredClone(lock);wrongKey.packs[0].id='other.pack';wrongKey.order[0]=wrongKey.packs[0].key='other.pack@1.0.0';
 await assert.rejects(supply(wrongKey,file),code('package-identity'));
 const after=await service.state();assert.deepEqual(after.active,[]);assert.deepEqual(after.packs,[]);assert.equal(after.revision,0);
 assert.equal(host.log.length,requests);source.service.close();service.close();
});

test('restore backup selection reports the incompatible or damaged installed version before publication',async()=>{
 const {service,model}=await fixture();
 const exact=await skin('locked.engine',{engine:ENGINE});await service.importLocal((await buildArchive(exact)).file());
 const lock=await service.backupSelection(),before=await service.state();
 const different=await createBrowserModService({config:{engineVersion:'git-'+'4'.repeat(40)},indexedDB:model.indexedDB,catalogCache:null});
 assert.deepEqual((await different.planBackupSelection(lock)).issues,[{key:exact.key,code:'engine-mismatch'}]);different.close();
 const bitmap=new Map(model.rows.get('pack:'+exact.key).files).get('assets/skins/a.bmp');bitmap[bitmap.length-1]^=1;
 assert.deepEqual((await service.planBackupSelection(lock)).issues,[{key:exact.key,code:'file-hash'}]);
 assert.equal((await service.state()).revision,before.revision);service.close();
});

test('restore retries the wrong supplied archive and keeps verified packs disabled until confirmation',async()=>{
 const source=await fixture(),destination=await fixture();
 const {service,host}=destination;
 try{
  await source.service.install('top.app','1.0.0');
  const lock=await source.service.backupSelection();
  const {app,lib}=source.packs;
  const appFile=(await buildArchive(app)).file(),libFile=(await buildArchive(lib)).file();
  const choices=[{key:app.key,file:libFile},{key:app.key,file:appFile},{key:lib.key,file:libFile}];
  const seen=[],prompts=[],flags=[];let accept=false;
  const options={
   installedModService:async()=>service,
   modBoot:{enabled:true,references:async()=>[],setActive:(generation,count)=>flags.push([generation,count])},
   view:{confirm:message=>{prompts.push(message);return accept;},console},
   t:(key,values)=>[key,...Object.values(values??{})].join(' '),
   async requestModFile({keys,message}){
    assert.deepEqual((await service.state()).active,[]);
    seen.push({keys:[...keys],message});
    assert.ok(choices.length,'recovery should only reopen on a missing pack');
    return choices.shift();
   },
  };
  const requests=host.log.length;
  assert.equal(await prepareBrowserRestoreMods(lock,options),null);
  assert.deepEqual(seen.map(step=>step.keys),[[lib.key,app.key],[lib.key,app.key],[lib.key]]);
  assert.match(seen[1].message,/transfer\.modFileFailed/);
  assert.doesNotMatch(seen[2].message,/transfer\.modFileFailed/);
  assert.deepEqual((await service.state()).active,[]);
  assert.deepEqual(flags,[]);
  accept=true;
  const prepared=await prepareBrowserRestoreMods(lock,options);
  assert.equal(prompts.length,2);
  assert.deepEqual((await service.state()).active,[]);
  await prepared.apply();
  const current=await service.state();assert.deepEqual(current.active,lock.order);
  assert.deepEqual(flags,[[current.generation,2]]);
  assert.equal(host.log.length,requests);
 }finally{source.service.close();service.close();}
});

test('Restore explains a conflicting archive before asking for another missing package',async()=>{
 const source=await fixture(),destination=await fixture();
 try{
  await source.service.install('top.app','1.0.0');
  const lock=await source.service.backupSelection();
  const other=await skin('base.lib',{name:'Independent base library'});
  await destination.service.importLocal((await buildArchive(other)).file());
  const before=await destination.service.backupSelection(),prompts=[];
  let picked=0,filesOnly=false;
  const options={
   installedModService:async()=>destination.service,
   modBoot:{enabled:true,references:async()=>[]},
   view:{console,confirm(text){prompts.push(text);return filesOnly;}},
   t:(key,values)=>[key,...Object.values(values??{})].join(' '),
   requestModFile:async()=>{picked++;return null;},
  };
  assert.equal(await prepareBrowserRestoreMods(lock,options),null);
  filesOnly=true;
  assert.deepEqual(await prepareBrowserRestoreMods(lock,options),{filesOnly:true});
  assert.equal(picked,0);
  assert.equal(prompts.length,2);
  for(const prompt of prompts){
   assert.match(prompt,/restore\.modIssue\.identity/);
   assert.ok(prompt.includes(other.key)&&prompt.includes(source.packs.app.key));
  }
  assert.deepEqual(await destination.service.backupSelection(),before);
  const plan=await destination.service.planBackupSelection(lock);
  assert.deepEqual(plan.issues,[{key:other.key,code:'package-identity'},{key:source.packs.app.key,code:'missing-pack'}]);
 }finally{source.service.close();destination.service.close();}
});

test('page restore reacquires the installer after native Close releases the preflight connection',async()=>{
 const {service,model}=await fixture();await service.install('solo.pack','1.0.0');
 const lock=await service.backupSelection();await service.disable('solo.pack@1.0.0');
 let connection=service,acquisitions=0,active=null,reads=0;
 const stage=await prepareBrowserRestoreMods(lock,{
  installedModService:async()=>{acquisitions++;return connection;},
  modBoot:{enabled:true,references:async()=>{reads++;return[];},setActive:(generation,count)=>{active={generation,count};}},
  view:{confirm:()=>true,console},t:key=>key,
 });
 service.close();
 connection=await createBrowserModService({config:{engineVersion:ENGINE},indexedDB:model.indexedDB,catalogCache:null});
 try{
  await stage.apply();
  const state=await connection.state();
  assert.deepEqual(state.active,lock.order);
  assert.deepEqual(active,{generation:state.generation,count:1});assert.equal(acquisitions,2);assert.equal(reads,2);
 }finally{connection.close();}
});

test('restore backup selection preserves references, explicit empty consent and stale revisions',async()=>{
 const {service,packs}=await fixture();await service.install('solo.pack','1.0.0');const current=await service.backupSelection();
 await service.disable('solo.pack@1.0.0');const empty=await service.backupSelection();assert.deepEqual(empty.order,[]);
 await service.enable('solo.pack@1.0.0');
 const skin=await modContentPath(current.order[0],packs.solo.manifest.files.find(f=>f.type==='skins'));
 const held=await service.planBackupSelection(empty,{references:[skin.toUpperCase()]});
 assert.deepEqual(held.issues,[{key:current.order[0],code:'in-use'}]);
 const plan=await service.planBackupSelection(empty);assert.deepEqual(plan.removed,current.order);
 await assert.rejects(service.applyBackupSelection(empty,{expectedRevision:plan.revision}),code('confirm-empty-selection'));
 await assert.rejects(service.applyBackupSelection(empty,{expectedRevision:plan.revision,references:[skin],confirmEmpty:true}),code('in-use'));
 await service.install('base.lib','1.0.0');
 await assert.rejects(service.applyBackupSelection(empty,{expectedRevision:plan.revision,confirmEmpty:true}),code('revision-conflict'));
 const latest=await service.planBackupSelection(empty);
 assert.deepEqual(await service.applyBackupSelection(empty,{expectedRevision:latest.revision,confirmEmpty:true}),{generation:latest.generation+1,keys:[],changed:true});
 assert.deepEqual((await service.backupSelection()).order,[]);service.close();
});

test('returning to the previous set protects an active Case skin but permits references to retained packs',async()=>{
 const {service,packs}=await fixture();
 await service.install('base.lib','1.0.0');
 await service.install('solo.pack','1.0.0');
 await service.install('solo.pack','1.1.0');
 const pathFor=async(pack,key)=>modContentPath(key,pack.manifest.files.find(file=>file.type==='skins'));
 const activeSkin=await pathFor(packs.solo2,'solo.pack@1.1.0'),baseSkin=await pathFor(packs.lib,'base.lib@1.0.0');
 const before=await service.state();
 await assert.rejects(service.rollback({references:[baseSkin,activeSkin.toUpperCase()]}),code('in-use'));
 assert.deepEqual(await service.state(),before,'a refused rollback keeps the recovery selection and generation');
 const restored=await service.rollback({references:[baseSkin]});
 assert.deepEqual(restored.keys,['base.lib@1.0.0','solo.pack@1.0.0']);
});
test('an update is refused while a save uses the version it would replace',async()=>{
 const{service,packs}=await fixture();await service.install('solo.pack','1.0.0');const row=packs.solo.manifest.files.find(f=>f.type==='skins');
 const used=await modContentPath('solo.pack@1.0.0',{type:'skins',target:row.target,sha256:row.sha256});
 await assert.rejects(service.install('solo.pack','1.1.0',{references:[used]}),code('in-use'));assert.deepEqual((await service.state()).active,['solo.pack@1.0.0']);
});
test('yanked and changed releases of installed packs are reported, never applied silently',async()=>{
 const{service,files}=await fixture();await service.install('solo.pack','1.0.0');await service.install('base.lib','1.0.0');
 rewrite(files,'projects/solo.pack.json',r=>{r.releases.find(x=>x.version==='1.0.0').yanked=true;r.releases.find(x=>x.version==='1.1.0').yanked=true;});rewrite(files,'projects/base.lib.json',r=>{r.releases[0].manifestSha256='9'.repeat(64);});rewrite(files,'index.json',i=>{i.projects=i.projects.filter(p=>p.id!=='top.app');});
 const check=await service.checkUpdates();assert.deepEqual(check.updates,[]);assert.deepEqual(check.notices.sort((a,b)=>a.key<b.key?-1:1),[{key:'base.lib@1.0.0',code:'catalog-changed'},{key:'solo.pack@1.0.0',code:'yanked'}]);
 await assert.rejects(service.plan('base.lib','1.0.0'),code('catalog-changed'));assert.deepEqual((await service.state()).active,['base.lib@1.0.0','solo.pack@1.0.0']);
});
test('offline: installed packs are still listed and managed; browsing uses the last good index',async()=>{
 const model=idbModel(),cache=memoryCache(),first=await fixture({model,cache});await first.service.install('solo.pack','1.0.0');
 const later=await fixture({model,cache});later.host.offline(true);
 assert.deepEqual((await later.service.state()).active,['solo.pack@1.0.0']);const browse=await later.service.browse();assert.equal(browse.stale,true);assert.equal(browse.projects.length,4);
 await later.service.disable('solo.pack@1.0.0');await later.service.enable('solo.pack@1.0.0');assert.equal((await later.service.state()).generation,3);
 await assert.rejects(later.service.install('base.lib','1.0.0'),code('network'));
 const none=await fixture({config:{catalogUrl:null}});assert.deepEqual(await none.service.browse(),{configured:false,projects:[]});assert.deepEqual(await none.service.checkUpdates(),{configured:false,updates:[],notices:[]});assert.equal(none.host.log.length,0);
});
test('an installed pack gives its preview and notices; a failure report names code and pack without local paths',async()=>{
 const{service,packs}=await fixture();await service.install('solo.pack','1.0.0');
 assert.deepEqual(await service.preview('solo.pack@1.0.0'),packs.solo.files.get('preview.png'));assert.deepEqual(await service.notices('solo.pack@1.0.0'),[{path:'notices/LICENSE.txt',text:'Authored; MIT.'}]);assert.equal(await service.preview('no.pack@1.0.0'),null);
 const text=modFailureReport(new ModPackError('file-hash','assets/skins/a.bmp'),{action:'install',key:'solo.pack@1.0.0',engineVersion:ENGINE});
 assert.equal(text,'Petz 5 Reframed Mods report\ncode: file-hash\naction: install\npack: solo.pack@1.0.0\ndetail: assets/skins/a.bmp\nengine: '+ENGINE);
 assert(!modFailureReport(Error('cannot read C:\\Users\\someone\\Downloads\\pack.petzmod now')).includes('someone'));
});
test('calls made at the same time are served in turn, not refused',async()=>{
 const{service}=await fixture();const [a,b,c]=await Promise.all([service.details('solo.pack'),service.details('base.lib'),service.state()]);
 assert.equal(a.id,'solo.pack');assert.equal(b.id,'base.lib');assert.deepEqual(c.packs,[]);
 await assert.rejects(Promise.all([service.install('base.lib','1.0.0'),service.plan('no.pack','1.0.0')]),code('unknown-release'));assert.deepEqual((await service.state()).active,['base.lib@1.0.0']);
});
test('a repeated Enable from a second Installed panel preserves Return to Previous Set',async()=>{
 const model=idbModel(),locks=lockManager(),{service}=await fixture({model,locks});
 const peer=await createBrowserModService({config:{},indexedDB:model.indexedDB,locks,catalogCache:null});
 const key='base.lib@1.0.0';
 try{
  await service.install('base.lib','1.0.0');await service.disable(key);
  assert.equal((await peer.state()).packs.find(pack=>pack.key===key).enabled,false);
  await service.enable(key);
  const enabled=await service.state();
  await peer.enable(key);
  const unchanged=await peer.state();
  assert.deepEqual([unchanged.revision,unchanged.generation,unchanged.previous],[enabled.revision,enabled.generation,enabled.previous]);
  assert.deepEqual((await peer.rollback()).keys,[]);
  assert.equal((await service.state()).generation,enabled.generation+1);
  await peer.enable(key);
  const bytes=new Map(model.rows.get('pack:'+key).files).get('assets/skins/a.bmp');
  bytes[bytes.length-1]^=1;
  await assert.rejects(service.enable(key),code('file-hash'));
 }finally{peer.close();service.close();}
});
test('two services on one store: the second change sees the first',async()=>{
 const model=idbModel(),a=await fixture({model}),b=await fixture({model});await a.service.install('base.lib','1.0.0');await b.service.install('solo.pack','1.0.0');
 assert.deepEqual((await a.service.state()).active,['base.lib@1.0.0','solo.pack@1.0.0']);assert(await openModPackBackend({indexedDB:model.indexedDB}));
});
