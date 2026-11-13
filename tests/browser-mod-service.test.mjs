import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserModService,modServiceConfiguration,modFailureReport} from '../web/browser-mod-service.js';
import {openModPackBackend} from '../web/browser-mod-store.js';
import {modContentPath,modMountedLockName} from '../web/browser-mod-runtime.js';
import {ModPackError} from '../web/browser-mod-content-types.js';
import {MOD_PACK_LIMITS} from '../web/browser-mod-pack.js';
import {idbModel} from './mod-music-idb-model.mjs';
import {buildPack,buildCatalog,buildArchive,skinBmp,tone,png,canonical,ENGINE} from './mod-pack-fixture.mjs';
import {catalogHost,lockManager,memoryCache} from './mod-service-fixture.mjs';
const code=expected=>error=>{assert(error instanceof ModPackError,String(error?.stack??error));assert.equal(error.code,expected,error.message);return true;};
const enc=new TextEncoder(),notice=enc.encode('Authored; MIT.'),dep=(id,version='1.0.0',optional=false)=>({id,version,optional});
const skin=(id,extra={})=>buildPack({id,files:{'assets/skins/a.bmp':skinBmp(),'notices/LICENSE.txt':notice},...extra});
const rewrite=(files,path,edit)=>{const value=JSON.parse(new TextDecoder().decode(files.get(path)));edit(value);files.set(path,canonical(value));};
// A catalog of: base.lib, top.app (needs base.lib), solo.pack 1.0.0 and 1.1.0, rival.pack (conflicts with solo.pack).
async function fixture({config={},list=null,model=idbModel(),locks=lockManager(),cache=memoryCache()}={}){
 const packs={lib:await skin('base.lib'),app:await skin('top.app',{dependencies:[dep('base.lib')]}),solo:await buildPack({id:'solo.pack',files:{'assets/skins/a.bmp':skinBmp(),'assets/music/t.wav':tone(0.05),'preview.png':png(),'notices/LICENSE.txt':notice}}),solo2:await skin('solo.pack',{version:'1.1.0'}),rival:await skin('rival.pack',{conflicts:['solo.pack']})};
 const files=await buildCatalog(list??Object.values(packs).map(pack=>({pack}))),host=catalogHost(files);
 const service=await createBrowserModService({config:{catalogUrl:host.index,allowedOrigins:[host.origin],localImport:true,...config},indexedDB:model.indexedDB,fetch:host.fetch,locks,origin:'https://game.example',catalogCache:cache,sleep:async()=>{}});
 return{service,host,files,packs,model,locks};
}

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
test('two services on one store: the second change sees the first',async()=>{
 const model=idbModel(),a=await fixture({model}),b=await fixture({model});await a.service.install('base.lib','1.0.0');await b.service.install('solo.pack','1.0.0');
 assert.deepEqual((await a.service.state()).active,['base.lib@1.0.0','solo.pack@1.0.0']);assert(await openModPackBackend({indexedDB:model.indexedDB}));
});
