import test from 'node:test';import assert from 'node:assert/strict';
import {createModPackStore,openModPackBackend,MOD_STORE_LIMITS,modPackSummary} from '../../web/petz/browser-mod-store.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {browserModErrorMessage} from '../../web/petz/browser-mods-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {buildPack,buildArchive,skinBmp,tone,ENGINE} from './mod-pack-fixture.mjs';
import {encodeBrowserModBackupLock,decodeBrowserModBackupLock,MOD_BACKUP_LOCK_MAX_BYTES} from '../../web/petz/browser-mod-backup-lock.js';
const code=expected=>error=>{assert(error instanceof ModPackError,String(error?.stack??error));assert.equal(error.code,expected,error.message);return true;};
test('store-owned archive admission checks the Restore key, cancellation and revision before committing',async()=>{
 const db=idbModel(),backend=await openModPackBackend({indexedDB:db.indexedDB}),store=createModPackStore(backend);
 const secondTab=await openModPackBackend({indexedDB:db.indexedDB});
 const pack=await buildPack(),archive=await buildArchive(pack),intent={engineVersion:ENGINE,expectedManifestSha256:pack.manifestSha256};
 const commit={expectedRevision:0,expectedKey:pack.key,origin:{source:'local',packageBytes:archive.bytes.length,packageSha256:archive.sha256}};
 try{
  await assert.rejects(store.stageArchive(archive.file(),intent,{...commit,expectedKey:'wrong.pack@1.0.0'}),code('package-identity'));
  for(const event of ['abort','revision']){
   let began,resume;
   const reading=new Promise(resolve=>{began=resolve;}),held=new Promise(resolve=>{resume=resolve;});
   class SlowFile extends File{async arrayBuffer(){began();await held;return super.arrayBuffer();}}
   const controller=new AbortController();
   const attempt=store.stageArchive(new SlowFile([archive.bytes],'chosen.petzmod'),intent,{...commit,signal:controller.signal});
   await reading;
   if(event==='abort')controller.abort();else await secondTab.publishSelection([],0);
   resume();await assert.rejects(attempt,code(event==='abort'?'cancelled':'revision-conflict'));
   assert.equal((await store.overview()).count,0);
  }
  await store.stageArchive(archive.file(),intent,{...commit,expectedRevision:1});
  const row=db.rows.get('pack:'+pack.key);
  assert.equal(row.origin.packageSha256,archive.sha256);
  const bytes=new Map(row.files).get('assets/skins/blue.bmp');bytes[bytes.length-20]^=1;
  await assert.rejects(store.select([pack.key],{expectedRevision:2,currentEngineVersion:ENGINE}),code('file-hash'));
  assert.deepEqual((await store.overview()).entries,[]);
 }finally{secondTab.close();store.close();}
});
const LOCAL={source:'local',packageSha256:'1'.repeat(64),packageBytes:1000},CATALOG={source:'catalog',packageSha256:'2'.repeat(64),packageBytes:2000,catalog:'https://mods.example/catalog/v1/index.json',catalogRevision:'3'.repeat(64)};
const enc=new TextEncoder(),notice=enc.encode('Authored; MIT.');
async function fixture(options){const model=idbModel(),backend=await openModPackBackend({indexedDB:model.indexedDB}),store=createModPackStore(backend,options);return{model,backend,store};}
const skin=(id,extra={})=>buildPack({id,files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':notice},...extra});
const dep=(id,version='1.0.0',optional=false)=>({id,version,optional});
async function stage(store,pack,origin=LOCAL){const {revision}=await store.overview();return store.stage(pack.input(),{expectedRevision:revision,origin});}
const revision=async store=>(await store.overview()).revision;

test('portable backup lock round-trips exact installed archives, resolved dependencies, and an explicit empty selection',async()=>{
 const {store}=await fixture();
 assert.equal(encodeBrowserModBackupLock((await store.overview()).lock??undefined),undefined);
 assert.equal(decodeBrowserModBackupLock(undefined),undefined);
 const lib=await skin('z.library'),app=await skin('a.app',{dependencies:[dep('z.library'),dep('absent.extra','2.0.0',true)]});
 const libArchive=await buildArchive(lib),appArchive=await buildArchive(app);
 await stage(store,lib,{...CATALOG,packageSha256:libArchive.sha256,packageBytes:libArchive.bytes.length});
 await stage(store,app,{...LOCAL,packageSha256:appArchive.sha256,packageBytes:appArchive.bytes.length});
 await store.select([app.key,lib.key],{expectedRevision:2,currentEngineVersion:ENGINE});
 const lock=(await store.overview()).lock,bytes=encodeBrowserModBackupLock(lock),decoded=decodeBrowserModBackupLock(bytes);
 assert.deepEqual(decoded,lock);assert.deepEqual(decoded.order,[lib.key,app.key]);
 assert.deepEqual(decoded.packs[0].dependencies,[lib.key]);assert.equal(decoded.packs[0].packageSha256,appArchive.sha256);
 assert.equal(decoded.packs[1].manifestSha256,lib.manifestSha256);assert.equal(decoded.packs[1].catalogRevision,CATALOG.catalogRevision);
 assert.deepEqual(encodeBrowserModBackupLock({...lock,packs:[...lock.packs].reverse()}),bytes);
 await store.select([],{expectedRevision:3,currentEngineVersion:ENGINE});
 const empty=decodeBrowserModBackupLock(encodeBrowserModBackupLock((await store.overview()).lock));
 assert.deepEqual(empty.order,[]);assert.deepEqual(empty.packs,[]);assert.equal(empty.engineVersion,ENGINE);
 store.close();
});

test('portable backup lock rejects ambiguous identities, wrong mount order, hostile JSON and oversized input',()=>{
 const row=(id,dependencies=[])=>({id,version:'1.0.0',key:id+'@1.0.0',manifestSha256:'4'.repeat(64),...LOCAL,dependencies});
 const lib=row('z.library'),app=row('a.app',[lib.key]);
 const lock={lockVersion:1,assetApi:1,engineVersion:ENGINE,overrides:[],order:[lib.key,app.key],packs:[app,lib]};
 for(const change of [
  l=>{l.lockVersion=2;},l=>{l.assetApi=2;},l=>{l.order.reverse();},l=>{l.overrides.push('asset');},
  l=>{l.packs[1].key=app.key;},l=>{l.packs[0].packageSha256='F'.repeat(64);},l=>{l.packs[0].packageBytes=Number.MAX_SAFE_INTEGER;},
  l=>{l.packs[0].dependencies.push(lib.key);},l=>{l.packs[1].dependencies.push(app.key);},l=>{l.packs[0].dependencies=['missing.pack@1.0.0'];},
  l=>{l.packs[0].catalog=CATALOG.catalog;},l=>{Object.assign(l.packs[0],CATALOG,{catalog:'https://name:secret@example.org/index.json'});},
  l=>{l.packs[0].packageBytes=-1;},l=>{l.packs[1]=row('a.app');},l=>{l.packs=Array(33).fill(lib);l.order=l.packs.map(p=>p.key);}
 ]){
  const bad=structuredClone(lock);change(bad);assert.throws(()=>decodeBrowserModBackupLock(enc.encode(JSON.stringify(bad))));
 }
 const duplicate=JSON.stringify(lock).replace('"assetApi":1','"assetApi":1,"asset\\u0041pi":1');
 for(const bad of [new Uint8Array(),new Uint8Array(MOD_BACKUP_LOCK_MAX_BYTES+1),enc.encode(duplicate),enc.encode('null'),Uint8Array.of(0xff)])
  assert.throws(()=>decodeBrowserModBackupLock(bad));
});

test('an empty store has no selection and nothing to mount',async()=>{
 const{store}=await fixture(),o=await store.overview();
 assert.deepEqual({revision:o.revision,bytes:o.bytes,count:o.count,generation:o.generation,entries:o.entries,previous:o.previous,packs:o.packs},{revision:0,bytes:0,count:0,generation:0,entries:[],previous:null,packs:[]});
 assert.deepEqual((await store.activeSnapshot({currentEngineVersion:ENGINE})).packs,[]);
});
test('staging adds an immutable version without touching the selection; the listing needs no pack bytes',async()=>{
 const{store,model}=await fixture(),pack=await buildPack({id:'author.mix',files:{'assets/skins/a.bmp':skinBmp(),'assets/music/t.wav':tone(0.05),'notices/LICENSE.txt':notice}});
 assert.deepEqual(await stage(store,pack,CATALOG),{key:'author.mix@1.0.0',revision:1});
 model.trace.length=0;const o=await store.overview();assert(!model.trace.some(([op,key])=>op==='get'&&String(key).startsWith('pack:')));
 assert.equal(o.count,1);assert.equal(o.generation,0);assert.equal(o.packs[0].name,'Synthetic pack');assert.deepEqual(o.packs[0].origin,CATALOG);assert.deepEqual(o.packs[0].content.map(c=>c.type),['skins','music']);
 await assert.rejects(stage(store,pack),code('already-installed'));assert.equal((await store.overview()).revision,1);
 const read=await store.read('author.mix@1.0.0',{currentEngineVersion:ENGINE});assert.deepEqual(new Map(read.files).get('assets/skins/a.bmp'),pack.files.get('assets/skins/a.bmp'));assert.equal(await store.read('no.pack@1.0.0',{currentEngineVersion:ENGINE}),null);
});
test('an invalid pack, a missing origin and a stale revision stage nothing',async()=>{
 const{store,model}=await fixture(),pack=await skin('one.skin'),bad=pack.input();bad.files.get('assets/skins/a.bmp')[99]^=1;
 await assert.rejects(store.stage(bad,{expectedRevision:0,origin:LOCAL}),code('file-hash'));
 await assert.rejects(store.stage(pack.input(),{expectedRevision:0,origin:{source:'web'}}),code('origin'));
 await assert.rejects(store.stage(pack.input(),{expectedRevision:0,origin:{...CATALOG,catalogRevision:'x'}}),code('origin'));
 await assert.rejects(store.stage(pack.input(),{expectedRevision:5,origin:LOCAL}),code('revision-conflict'));
 assert.equal(model.rows.size,0);
});
test('quota: bytes and pack count are refused before anything is written',async()=>{
 const pack=await skin('one.skin'),{store,model}=await fixture({maxBytes:pack.manifestBytes.length+100});
 await assert.rejects(stage(store,pack),code('store-quota'));assert.equal(model.rows.size,0);
 assert.throws(()=>createModPackStore({}, {maxBytes:MOD_STORE_LIMITS.installedBytes+1}),code('limits'));
 const full=await fixture();full.model.rows.set('meta',{revision:0,bytes:0,count:MOD_STORE_LIMITS.packs});await assert.rejects(stage(full.store,pack),code('store-quota'));
});
test('physical quota on opening the Mods database reaches the player with its stable code',async()=>{
 const quota=new DOMException('Insufficient disk space','QuotaExceededError');
 const indexedDB={open(){const request={error:quota};queueMicrotask(()=>request.onerror());return request;}};
 await assert.rejects(openModPackBackend({indexedDB}),error=>{
  code('browser-quota')(error);assert.equal(error.cause,quota);
  const message=browserModErrorMessage(error,createBrowserI18n().t);
  assert.match(message,/no room left for mods/i);assert.match(message,/browser-quota/);return true;
 });
});
test('physical quota during pack installation rolls back all staged rows and allows a retry',async()=>{
 const {model,store}=await fixture(),one=await skin('one.skin'),two=await skin('two.skin');
 await stage(store,one);const before=structuredClone([...model.rows]);
 model.abortNextPut('meta',new DOMException('Insufficient disk space','QuotaExceededError'));
 await assert.rejects(stage(store,two),code('browser-quota'));assert.deepEqual([...model.rows],before);
 await stage(store,two);assert.equal((await store.overview()).revision,2);store.close();
});
test('a write that fails after its puts succeeded leaves the previous state (transaction rollback)',async()=>{
 const{store,model}=await fixture(),one=await skin('one.skin'),two=await skin('two.skin');await stage(store,one);const before=structuredClone([...model.rows]);
 model.abortNextPut('pack:two.skin@1.0.0');await assert.rejects(stage(store,two),code('store-unavailable'));assert.deepEqual([...model.rows],before);
 model.abortNextPut('active');await assert.rejects(store.select(['one.skin@1.0.0'],{expectedRevision:1,currentEngineVersion:ENGINE}),code('store-unavailable'));assert.deepEqual([...model.rows],before);
 await stage(store,two);assert.equal((await store.overview()).count,2);
});
test('selecting publishes one generation with its lockfile; the previous selection is kept for rollback',async()=>{
 const{store,model}=await fixture(),lib=await skin('base.lib'),app=await skin('top.app',{dependencies:[dep('base.lib')]});await stage(store,lib,CATALOG);await stage(store,app);
 await assert.rejects(store.select(['top.app@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE}),code('missing-dependency'));assert(!model.rows.has('active'));
 const first=await store.select(['top.app@1.0.0','base.lib@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE});assert.deepEqual(first,{revision:3,generation:1,keys:['base.lib@1.0.0','top.app@1.0.0']});
 const o=await store.overview();assert.equal(o.lock.lockVersion,1);assert.equal(o.lock.assetApi,1);assert.equal(o.lock.engineVersion,ENGINE);assert.deepEqual(o.lock.order,['base.lib@1.0.0','top.app@1.0.0']);assert.deepEqual(o.lock.overrides,[]);
 assert.deepEqual(o.lock.packs.map(p=>[p.key,p.source,p.packageSha256,p.dependencies]),[['base.lib@1.0.0','catalog',CATALOG.packageSha256,[]],['top.app@1.0.0','local',LOCAL.packageSha256,['base.lib@1.0.0']]]);
 assert.equal(o.lock.packs[0].catalog,CATALOG.catalog);assert.equal(o.lock.packs[0].catalogRevision,CATALOG.catalogRevision);assert.equal(o.lock.packs[0].manifestSha256,lib.manifestSha256);
 const snap=await store.activeSnapshot({currentEngineVersion:ENGINE});assert.deepEqual(snap.packs.map(p=>p.key),['base.lib@1.0.0','top.app@1.0.0']);assert.equal(snap.generation,1);assert.deepEqual(snap.failed,[]);
 await assert.rejects(store.select(['base.lib@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE}),code('revision-conflict'));
 await store.select(['base.lib@1.0.0'],{expectedRevision:3,currentEngineVersion:ENGINE});assert.deepEqual((await store.overview()).previous,{generation:1,keys:['base.lib@1.0.0','top.app@1.0.0']});
 const back=await store.rollback({expectedRevision:4,currentEngineVersion:ENGINE});assert.equal(back.generation,3);assert.deepEqual(back.keys,['base.lib@1.0.0','top.app@1.0.0']);
});
test('rollback without a previous selection is refused',async()=>{const{store}=await fixture();await assert.rejects(store.rollback({expectedRevision:0,currentEngineVersion:ENGINE}),code('no-previous'));});
test('conflicts, two versions of one pack and cycles cannot be selected',async()=>{
 const{store}=await fixture(),a=await skin('a.pack',{conflicts:['b.pack']}),b=await skin('b.pack'),b2=await skin('b.pack',{version:'1.1.0'}),x=await skin('x.pack',{dependencies:[dep('y.pack')]}),y=await skin('y.pack',{dependencies:[dep('x.pack')]});
 for(const p of [a,b,b2,x,y])await stage(store,p);const r=await revision(store),select=keys=>store.select(keys,{expectedRevision:r,currentEngineVersion:ENGINE});
 await assert.rejects(select(['a.pack@1.0.0','b.pack@1.0.0']),code('conflict'));await assert.rejects(select(['b.pack@1.0.0','b.pack@1.1.0']),code('version-conflict'));await assert.rejects(select(['x.pack@1.0.0','y.pack@1.0.0']),code('dependency-cycle'));
 await assert.rejects(select(['a.pack@1.0.0','a.pack@1.0.0']),code('selection-size'));await assert.rejects(select(['none.pack@1.0.0']),code('stored-summary'));
 assert.equal((await store.overview()).generation,0);
});
test('a pack built for another engine build cannot be selected by this one',async()=>{
 const other='git-'+'a'.repeat(40),{store}=await fixture(),pack=await skin('exact.pack',{engine:other,engineVersion:other});await stage(store,pack);
 await assert.rejects(store.select(['exact.pack@1.0.0'],{expectedRevision:1,currentEngineVersion:ENGINE}),code('engine-mismatch'));
 assert.equal((await store.select(['exact.pack@1.0.0'],{expectedRevision:1,currentEngineVersion:other})).generation,1);
 const snap=await store.activeSnapshot({currentEngineVersion:ENGINE});assert.deepEqual(snap.packs,[]);assert.deepEqual(snap.failed.map(f=>[f.key,f.code]),[['exact.pack@1.0.0','engine-mismatch']]);
 await assert.rejects(store.activeSnapshot({currentEngineVersion:null}),code('engine-identity'));
});
test('at startup a corrupt pack and the packs that require it are left out; the others still load',async()=>{
 const{store,model}=await fixture(),lib=await skin('base.lib'),app=await skin('top.app',{dependencies:[dep('base.lib')]}),solo=await skin('solo.pack');for(const p of [lib,app,solo])await stage(store,p);
 await store.select(['base.lib@1.0.0','top.app@1.0.0','solo.pack@1.0.0'],{expectedRevision:3,currentEngineVersion:ENGINE});
 model.rows.get('pack:base.lib@1.0.0').files[0][1][500]^=1;
 const snap=await store.activeSnapshot({currentEngineVersion:ENGINE});assert.deepEqual(snap.packs.map(p=>p.key),['solo.pack@1.0.0']);
 assert.deepEqual(snap.failed.map(f=>[f.key,f.code]).sort(),[['base.lib@1.0.0','file-hash'],['top.app@1.0.0','dependency-failed']]);
 model.rows.delete('pack:solo.pack@1.0.0');assert.deepEqual((await store.activeSnapshot({currentEngineVersion:ENGINE})).failed.map(f=>f.code).sort(),['dependency-failed','file-hash','missing-pack']);
 // A summary that no longer matches its pack fails closed too.
 const other=await fixture(),p=await skin('one.skin');await stage(other.store,p);await other.store.select(['one.skin@1.0.0'],{expectedRevision:1,currentEngineVersion:ENGINE});other.model.rows.get('summary:one.skin@1.0.0').name='Renamed';
 assert.deepEqual((await other.store.activeSnapshot({currentEngineVersion:ENGINE})).failed.map(f=>f.code),['stored-summary']);
});
test('removal: never-selected at once, selected never, deselected only with an explicit release',async()=>{
 const{store,model}=await fixture(),one=await skin('one.skin'),two=await skin('two.skin');await stage(store,one);await stage(store,two);
 await store.remove('two.skin@1.0.0',{expectedRevision:2});assert.equal((await store.overview()).count,1);await assert.rejects(store.remove('two.skin@1.0.0',{expectedRevision:3}),code('missing-pack'));
 await store.select(['one.skin@1.0.0'],{expectedRevision:3,currentEngineVersion:ENGINE});
 await assert.rejects(store.remove('one.skin@1.0.0',{expectedRevision:4}),code('retained'));await assert.rejects(store.remove('one.skin@1.0.0',{expectedRevision:4,release:true}),code('retained'));
 await store.select([],{expectedRevision:4,currentEngineVersion:ENGINE});await assert.rejects(store.remove('one.skin@1.0.0',{expectedRevision:5}),code('retained'));
 assert.deepEqual((await store.overview()).previous,{generation:1,keys:['one.skin@1.0.0']});
 await store.remove('one.skin@1.0.0',{expectedRevision:5,release:true});const o=await store.overview();
 assert.deepEqual({count:o.count,bytes:o.bytes,retained:o.retained,previous:o.previous,generation:o.generation},{count:0,bytes:0,retained:[],previous:null,generation:2});
 assert(!model.rows.has('pack:one.skin@1.0.0')&&!model.rows.has('summary:one.skin@1.0.0'));
});
test('two tabs: one selection wins a shared revision, the other is told to reload',async()=>{
 const{store,model}=await fixture(),one=await skin('one.skin'),two=await skin('two.skin');await stage(store,one);await stage(store,two);
 const tab=createModPackStore(await openModPackBackend({indexedDB:model.indexedDB}));
 await store.select(['one.skin@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE});
 await assert.rejects(tab.select(['two.skin@1.0.0'],{expectedRevision:2,currentEngineVersion:ENGINE}),code('revision-conflict'));
 assert.deepEqual((await tab.overview()).entries.map(e=>e.key),['one.skin@1.0.0']);
});
test('the summary carries display data bounded for the listing',async()=>{
 const pack=await skin('long.name',{name:'N'.repeat(500),description:'D'.repeat(3900)}),{store}=await fixture();await stage(store,pack);const [s]=(await store.overview()).packs;
 assert.equal(s.name.length,200);assert.equal(s.description.length,2000);assert.deepEqual(Object.keys(s),Object.keys(modPackSummary({...pack,manifest:pack.manifest,storedBytes:1,decodedBytes:0,content:[],origin:LOCAL})));
});
test('a pack\'s PCM track is stored as its sound package and its skin as its JPEG XL package, read, selected and started as the exact file; a version stored before is packed by convert(); a damaged package fails as a changed file',async()=>{
 const {store,model,backend}=await fixture(),track=tone(0.2),path='assets/music/rain.wav',key='song.pack@1.0.0',art='assets/skins/a.bmp',pack=await buildPack({id:'song.pack',files:{[path]:track,[art]:skinBmp(),'notices/LICENSE.txt':notice}});
 await stage(store,pack);
 const row=model.rows.get('pack:'+key),kept=new Map(row.files).get(path);
 assert.deepEqual(row.packed.map(([name,sum])=>[name,/^[0-9a-f]{64}$/.test(sum)]),[[path,true],[art,true]]);assert.ok(kept.length<track.length&&String.fromCharCode(...kept.subarray(0,4))==='PZSF','the row holds no WAV');
 const picture=new Map(row.files).get(art);assert.ok(picture.length<skinBmp().length&&String.fromCharCode(...picture.subarray(0,4))==='PZJX','the row holds no BMP');assert.deepEqual(new Map(row.files).get('notices/LICENSE.txt'),notice);
 assert.ok((await store.overview()).bytes>track.length,'the quota counts the files\' own sizes');
 const read=await store.read(key,{currentEngineVersion:ENGINE});assert.deepEqual(new Map(read.files).get(path),track);assert.deepEqual(new Map(read.files).get(art),skinBmp());assert.equal(read.packed,undefined);
 await store.select([key],{expectedRevision:1,currentEngineVersion:ENGINE});
 const snap=await store.activeSnapshot({currentEngineVersion:ENGINE});assert.deepEqual(snap.failed,[]);assert.deepEqual(new Map(snap.packs[0].files).get(path),track);
 // A version stored before this form (its files as they are, no packed list) reads as before, then convert() packs it.
 const {packed:_packed,...before}=row;model.rows.set('pack:'+key,{...before,files:row.files.map(([name])=>[name,pack.files.get(name)])});
 assert.deepEqual(new Map((await store.read(key,{currentEngineVersion:ENGINE})).files).get(path),track);
 await backend.convert();assert.deepEqual(model.rows.get('pack:'+key).packed,row.packed);assert.deepEqual(model.rows.get('pack:'+key).files,row.files,'the same package');
 assert.deepEqual(new Map((await store.read(key,{currentEngineVersion:ENGINE})).files).get(path),track);
 // One changed byte of a package, the picture's last one too (found by the package's SHA-256): the file is not the manifest's.
 const last=new Map(model.rows.get('pack:'+key).files).get(art);last[last.length-1]^=1;
 await assert.rejects(store.read(key,{currentEngineVersion:ENGINE}),error=>code('file-hash')(error)&&error.detail===art);last[last.length-1]^=1;
 const bad=new Map(model.rows.get('pack:'+key).files).get(path);bad[bad.length-2]^=1;
 await assert.rejects(store.read(key,{currentEngineVersion:ENGINE}),code('file-hash'));
 assert.deepEqual((await store.activeSnapshot({currentEngineVersion:ENGINE})).failed.map(f=>[f.key,f.code]),[[key,'file-hash']]);
});
