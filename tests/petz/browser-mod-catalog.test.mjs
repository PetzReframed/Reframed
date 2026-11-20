import test from 'node:test';import assert from 'node:assert/strict';
import {createModCatalog,modCatalogSource,modAllowedOrigins,modReleaseSupport,compareModVersions,MOD_CATALOG_LIMITS} from '../../web/petz/browser-mod-catalog.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {sha256} from '../../web/petz/browser-mod-music-storage.js';
import {buildPack,buildCatalog,buildArchive,releaseRow,canonical,ENGINE} from './mod-pack-fixture.mjs';
import {catalogHost,memoryCache} from './mod-service-fixture.mjs';
const code=expected=>error=>{assert(error instanceof ModPackError,String(error?.stack??error));assert.equal(error.code,expected,error.message);return true;};
const PAGE='https://game.example';
async function fixture({cache=memoryCache(),edit=null}={}){
 const one=await buildPack({id:'author.one'}),two=await buildPack({id:'author.two',version:'1.0.0'}),newer=await buildPack({id:'author.two',version:'1.2.0'}),files=await buildCatalog([{pack:one},{pack:two},{pack:newer}]);
 if(edit)edit(files);
 const host=catalogHost(files),delays=[],source=modCatalogSource(host.index,modAllowedOrigins([host.origin]),PAGE);
 return{host,files,cache,delays,one,two,newer,catalog:createModCatalog({source,fetch:host.fetch,cache,sleep:async ms=>{delays.push(ms);}})};
}
const rewrite=(files,path,edit)=>{const value=JSON.parse(new TextDecoder().decode(files.get(path)));edit(value);files.set(path,canonical(value));};

test('the catalog source is the deployment address on an approved origin, never anything else',()=>{
 const allowed=modAllowedOrigins(['https://mods.example','http://127.0.0.1:8123']);
 assert.equal(modCatalogSource('https://mods.example/catalog/v1/index.json',allowed,PAGE).base,'https://mods.example/catalog/v1/');
 assert.equal(modCatalogSource('http://127.0.0.1:8123/c/index.json',allowed,PAGE).index,'http://127.0.0.1:8123/c/index.json');
 assert.deepEqual(modCatalogSource('/mods/v1/index.json',[],PAGE).origins,[PAGE]);
 for(const address of ['https://other.example/index.json','http://mods.example/catalog/v1/index.json','//other.example/index.json','https://user:pw@mods.example/index.json','https://mods.example/index.json?x=1','https://mods.example/index.json#x','https://mods.example/catalog/','javascript:alert(1)','data:application/json,{}','',null])
  assert.throws(()=>modCatalogSource(address,allowed,PAGE),code('catalog-source'),String(address));
 for(const list of [['http://mods.example'],['https://mods.example/'],['https://mods.example/path'],['*'],['mods.example'],Array(17).fill('https://mods.example'),'https://mods.example'])assert.throws(()=>modAllowedOrigins(list),code('catalog-source'));
});
test('the index and a project record are read once, checked, and identified by the index hash',async()=>{
 const{catalog,host,files,cache}=await fixture(),index=await catalog.index();
 assert.deepEqual(index.projects.map(p=>p.id),['author.one','author.two']);assert.equal(index.stale,false);assert.equal(index.revision,await sha256(files.get('index.json')));assert.equal(cache.peek().revision,index.revision);
 const record=await catalog.project('author.two');assert.deepEqual(record.releases.map(r=>r.version),['1.2.0','1.0.0']);
 await catalog.index();await catalog.project('author.two');assert.deepEqual(host.log,[host.index,host.origin+'/catalog/v1/projects/author.two.json']);
 await assert.rejects(catalog.project('author.none'),code('unknown-project'));
});
test('a malformed index or record is refused whole',async()=>{
 for(const edit of [i=>{i.catalogVersion=2;},i=>{i.extra=true;},i=>{i.projects.push({...i.projects[0]});},i=>{i.projects[0].record='../outside.json';},i=>{i.projects[0].record='https://other.example/x.json';},i=>{i.projects[0].id='Not An Id';},i=>{delete i.supportedAssetTypes;},i=>{i.supportedAssetTypes=['scripts'];}]){
  const{catalog}=await fixture({cache:null,edit:files=>rewrite(files,'index.json',edit)});await assert.rejects(catalog.index(),code('catalog-index'));
 }
 for(const edit of [r=>{r.project.id='author.one';},r=>{r.releases[0].id='author.one';},r=>{r.releases[1].version=r.releases[0].version;},r=>{r.releases[0].sha256='nothex';},r=>{r.releases[0].script='x.js';},r=>{r.releases[0].bytes=-1;},r=>{r.releases[0].installable='yes';}]){
  const{catalog}=await fixture({edit:files=>rewrite(files,'projects/author.two.json',edit)});await assert.rejects(catalog.project('author.two'),code('catalog-record'));
 }
 const{catalog,files,host}=await fixture();files.set('index.json',new TextEncoder().encode('{"catalogVersion":1,"catalogVersion":1,"supportedAssetTypes":[],"projects":[]}'));await assert.rejects(catalog.index(),code('catalog-index'));assert.equal(host.log.length,1);
});
test('responses are read within byte ceilings, declared or not',async()=>{
 const{catalog,host}=await fixture({cache:null}),big=new Uint8Array(MOD_CATALOG_LIMITS.indexBytes+1).fill(32);
 host.fail('index.json',()=>new Response(big,{status:200,headers:{'content-length':String(big.length)}}));await assert.rejects(catalog.index(),code('download-size'));
 let pulled=0;host.fail('index.json',()=>new Response(new ReadableStream({pull(controller){pulled++;controller.enqueue(new Uint8Array(1024*1024).fill(32));}}),{status:200}));
 await assert.rejects(catalog.index({refresh:true}),code('download-size'));assert(pulled<=MOD_CATALOG_LIMITS.indexBytes/1024/1024+3,'the stream is abandoned at the ceiling');
});
test('offline or failing catalog: bounded retries, then the last good index marked stale',async()=>{
 const cache=memoryCache(),first=await fixture({cache});await first.catalog.index();
 const again=await fixture({cache});again.host.offline(true);const stale=await again.catalog.index();
 assert.equal(stale.stale,true);assert.equal(stale.error,'network');assert.deepEqual(stale.projects.map(p=>p.id),['author.one','author.two']);assert.deepEqual(again.delays,[...MOD_CATALOG_LIMITS.retryDelays]);assert.equal(again.host.log.length,3);
 const none=await fixture({cache:memoryCache()});none.host.offline(true);await assert.rejects(none.catalog.index(),code('network'));
 const broken=await fixture({cache});broken.host.fail('index.json',()=>new Response(null,{status:503}));assert.equal((await broken.catalog.index()).error,'http-status');assert.equal(broken.host.log.length,3);
 const gone=await fixture({cache});gone.host.fail('index.json',()=>new Response(null,{status:404}));assert.equal((await gone.catalog.index()).stale,true);assert.equal(gone.host.log.length,1,'a 404 is not retried');
 // A cached index for another source, or one that no longer matches its hash, is not used.
 const other=memoryCache();await other.write({...cache.peek(),source:'https://mods.example/other/index.json'});const strict=await fixture({cache:other});strict.host.offline(true);await assert.rejects(strict.catalog.index(),code('network'));
 const tampered=memoryCache(),copy=structuredClone(cache.peek());copy.bytes[10]^=1;await tampered.write(copy);const guarded=await fixture({cache:tampered});guarded.host.offline(true);await assert.rejects(guarded.catalog.index(),code('network'));
});
test('an offline refresh retains the open catalog and viewed details when browser cache storage fails',async()=>{
 const cache={async read(){throw Error('storage unavailable');},async write(){throw Error('storage unavailable');}};
 const {catalog,host}=await fixture({cache});
 const first=await catalog.index(),record=await catalog.project('author.two');
 host.offline(true);
 const offline=await catalog.index({refresh:true});
 assert.deepEqual(offline,{...first,stale:true,error:'network'});
 assert.deepEqual(await catalog.project('author.two'),record);
 host.offline(false);
 const online=await catalog.index({refresh:true});
 assert.equal(online.stale,false);
 assert.equal(online.error,null);
 assert.equal(online.revision,first.revision);
});

test('an offline catalog adopts newer cached releases and does not roll back to an older index',async()=>{
 const {catalog,host,cache}=await fixture();
 const first=await catalog.index();
 await catalog.project('author.two');
 const original=structuredClone(cache.peek());
 const revised=JSON.parse(new TextDecoder().decode(original.bytes));
 revised.projects.find(project=>project.id==='author.two').name.en='Updated collection';
 const bytes=canonical(revised),revision=await sha256(bytes);
 await cache.write({...original,bytes,revision,fetchedAt:first.fetchedAt+1});
 host.offline(true);
 assert.equal((await catalog.index({refresh:true})).revision,revision);
 await assert.rejects(catalog.project('author.two'),code('network'));
 await cache.write(original);
 assert.equal((await catalog.index({refresh:true})).revision,revision);
});

for(const status of [200,404])test('late catalog HTTP '+status+' preserves the newer refresh and its offline copy',async()=>{
 const {catalog,host,files,cache}=await fixture();
 const before=await catalog.index(),oldBytes=files.get('index.json');
 const started=Promise.withResolvers(),response=Promise.withResolvers();
 host.fail('index.json',()=>{started.resolve();return response.promise;});
 const old=catalog.index({refresh:true});await started.promise;
 host.fail('index.json',null);
 rewrite(files,'index.json',index=>{index.projects.pop();});
 const fresh=await catalog.index({refresh:true});
 assert.notEqual(fresh.revision,before.revision);
 response.resolve(new Response(status===200?oldBytes:null,{status}));
 await old;
 assert.deepEqual(await catalog.index(),fresh);
 assert.equal(cache.peek().revision,fresh.revision);
});

test('the first verified catalog is kept when a newer cold refresh fails',async()=>{
 const {catalog,host,files,cache}=await fixture();
 const started=Promise.withResolvers(),response=Promise.withResolvers();
 host.fail('index.json',()=>{started.resolve();return response.promise;});
 const first=catalog.index();await started.promise;
 host.fail('index.json',()=>new Response(null,{status:404}));
 await assert.rejects(catalog.index({refresh:true}),code('http-status'));
 response.resolve(new Response(files.get('index.json')));
 const verified=await first;
 assert.equal(cache.peek()?.revision,verified.revision);
 host.offline(true);
 assert.deepEqual(await catalog.index({refresh:true}),{...verified,stale:true,error:'network'});
});

for(const missing of [true,false])test('offline Refresh uses the catalog verified while its '+(missing?'empty':'older')+' cache read was pending',async()=>{
 const reading=Promise.withResolvers(),cached=Promise.withResolvers(),online=Promise.withResolvers(),started=Promise.withResolvers();
 const {catalog,host,files}=await fixture({cache:{read(){reading.resolve();return cached.promise;},async write(){}}});
 const old=files.get('index.json'),oldRow={source:host.index,bytes:old,revision:await sha256(old),fetchedAt:1};
 rewrite(files,'index.json',index=>{index.projects.pop();});
 host.fail('index.json',()=>{started.resolve();return online.promise;});
 const browse=catalog.index();await started.promise;
 host.fail('index.json',()=>new Response(null,{status:404}));
 const refresh=catalog.index({refresh:true});await reading.promise;
 online.resolve(new Response(files.get('index.json')));
 const verified=await browse;
 assert.notEqual(verified.revision,oldRow.revision);
 cached.resolve(missing?null:oldRow);
 const offline=await refresh;
 assert.deepEqual(offline,{...verified,stale:true,error:'http-status'});
 assert.equal(await catalog.index(),offline);
});

test('a project request already in flight cannot cache old releases after Refresh',async()=>{
 const {catalog,host,files}=await fixture();
 await catalog.index();
 const path='projects/author.two.json',oldBytes=files.get(path);
 const started=Promise.withResolvers(),response=Promise.withResolvers();
 host.fail(path,()=>{started.resolve();return response.promise;});
 const old=catalog.project('author.two');
 await started.promise;
 rewrite(files,path,record=>{record.releases=record.releases.filter(row=>row.version==='1.0.0');});
 await catalog.index({refresh:true});
 host.fail(path,null);
 const fresh=await catalog.project('author.two');
 response.resolve(new Response(oldBytes));
 assert.equal((await old).releases.length,2);
 assert.deepEqual(fresh.releases.map(row=>row.version),['1.0.0']);
 assert.deepEqual(await catalog.project('author.two'),fresh);
});

test('rate limits are reported, not retried',async()=>{
 const{catalog,host,delays}=await fixture({cache:null});host.fail('index.json',()=>new Response(null,{status:429}));await assert.rejects(catalog.index(),code('rate-limited'));
 host.fail('index.json',()=>new Response(null,{status:403,headers:{'x-ratelimit-remaining':'0'}}));await assert.rejects(catalog.index({refresh:true}),code('rate-limited'));assert.deepEqual(delays,[]);assert.equal(host.log.length,2);
});
test('a request that outlives its time budget is abandoned and reported',async()=>{
 const{host}=await fixture({cache:null}),source=modCatalogSource(host.index,modAllowedOrigins([host.origin]),PAGE),catalog=createModCatalog({source,fetch:host.fetch,limits:{...MOD_CATALOG_LIMITS,requestMs:20}});
 let aborted=false;host.fail('index.json',init=>new Promise((_,fail)=>init.signal.addEventListener('abort',()=>{aborted=true;fail(Object.assign(Error('aborted'),{name:'AbortError'}));})));
 await assert.rejects(catalog.index(),code('timeout'));assert(aborted);
});
test('a redirect that ends outside the approved origins is refused',async()=>{
 const{catalog,host,files}=await fixture({cache:null});host.fail('index.json',()=>Object.defineProperty(new Response(files.get('index.json'),{status:200}),'url',{value:'https://elsewhere.example/index.json'}));
 await assert.rejects(catalog.index(),code('origin-not-allowed'));
});
test('a changed catalog drops the records read from the old one',async()=>{
 const{catalog,host,files}=await fixture();const before=await catalog.index();await catalog.project('author.one');
 rewrite(files,'projects/author.one.json',r=>{r.releases[0].yanked=true;});rewrite(files,'index.json',i=>{i.projects.reverse();});
 const after=await catalog.index({refresh:true});assert.notEqual(after.revision,before.revision);assert.equal((await catalog.project('author.one')).releases[0].yanked,true);assert.equal(host.log.filter(a=>a.endsWith('author.one.json')).length,2);
});
test('package download: exact declared size, relative path or approved https address, cancellable',async()=>{
 const{catalog,host,files,one}=await fixture(),record=await catalog.project('author.one'),release=record.releases[0],progress=[];
 const bytes=await catalog.download(release,{onProgress:(loaded,total)=>progress.push([loaded,total])});assert.deepEqual(bytes,files.get(release.package));assert.deepEqual(progress.at(-1),[release.bytes,release.bytes]);
 assert.deepEqual(await catalog.download({...release,package:host.origin+'/catalog/v1/'+release.package}),bytes);
 await assert.rejects(catalog.download({...release,package:'https://elsewhere.example/p.petzmod'}),code('origin-not-allowed'));
 await assert.rejects(catalog.download({...release,package:'../p.petzmod'}),code('catalog-record'));
 await assert.rejects(catalog.download({...release,bytes:release.bytes-1}),code('download-size'));await assert.rejects(catalog.download({...release,bytes:release.bytes+1}),code('download-size'));
 await assert.rejects(catalog.download(release,{maxBytes:1000}),code('download-size'));
 const abort=new AbortController();host.fail(release.package,init=>new Promise((_,fail)=>{init.signal.addEventListener('abort',()=>fail(Object.assign(Error('aborted'),{name:'AbortError'})));queueMicrotask(()=>abort.abort());}));
 await assert.rejects(catalog.download(release,{signal:abort.signal}),code('cancelled'));
 // An interrupted body is retried, then reported.
 let tries=0;host.fail(release.package,()=>{tries++;return new Response(new ReadableStream({pull(controller){controller.error(Error('reset'));}}),{status:200});});await assert.rejects(catalog.download(release),code('network'));assert.equal(tries,3);assert(one);
});
test('a rejected package request stops its pending response body before a retry',async()=>{
 const {host,catalog}=await fixture({cache:null});
 const attempts=[];
 host.fail('later.petzmod',({signal})=>{
  if(attempts.length)assert.equal(attempts.at(-1).aborted,true,'previous transfer still active');
  attempts.push(signal);
  return new Response('temporarily unavailable',{status:503});
 });
 await assert.rejects(catalog.download({package:'later.petzmod',bytes:64}),code('http-status'));
 assert.equal(attempts.length,3);
 assert.ok(attempts.every(signal=>signal.aborted));
});

test('package streaming takes ownership of each chunk before reading the next',async()=>{
 const source=modCatalogSource('https://mods.example/catalog/index.json',['https://mods.example'],PAGE);
 const original=Uint8Array.from({length:35},(_,i)=>i+1);
 const scratch=new Uint8Array(10);
 let offset=0;
 const reader={async read(){
  scratch.fill(0);
  if(offset===original.length)return{done:true};
  const count=Math.min(6,original.length-offset);
  scratch.set(original.subarray(offset,offset+count),2);
  offset+=count;
  return{done:false,value:scratch.subarray(2,2+count)};
 }};
 const catalog=createModCatalog({source,fetch:async()=>({ok:true,body:{getReader:()=>reader}})});
 const progress=[];
 for(const size of [0,-5,1.25,NaN,256*1024*1024]){
  await assert.rejects(catalog.download({package:'test.petzmod',bytes:size},{maxBytes:Infinity}),code('download-size'));
 }
 assert.equal(offset,0);
 const bytes=await catalog.download({package:'test.petzmod',bytes:original.length},{onProgress:n=>progress.push(n)});
 assert.deepEqual(bytes,original);
 assert.deepEqual(progress,[6,12,18,24,30,35]);
});

test('what this build can install, with the reason when it cannot',async()=>{
 const pack=await buildPack(),archive=await buildArchive(pack),row=await releaseRow(pack,archive),can=(r,options={})=>modReleaseSupport(r,{engineVersion:ENGINE,...options});
 assert.deepEqual(can(row),{installable:true,reason:null});
 assert.equal(can({...row,installable:true,validation:'structure-only'}).reason,'not-installable');
 assert.equal(can({...row,installable:false}).reason,'not-installable');assert.equal(can({...row,yanked:true}).reason,'yanked');
 const bare={...row};delete bare.dependencies;assert.equal(can(bare).reason,'incomplete-record');
 assert.equal(can({...row,types:['toyz']}).reason,'unsupported-type');assert.equal(can(row,{catalogTypes:['music']}).reason,'unsupported-type');
 assert.equal(can({...row,compatibility:{engine:'*',assetApi:1,capabilities:['x']}}).reason,'unsupported-capability');
 assert.equal(can({...row,compatibility:{engine:'git-'+'a'.repeat(40),assetApi:1,capabilities:[]}}).reason,'engine-mismatch');
 assert.equal(can(row,{limits:{archiveBytes:100,expandedBytes:1e9}}).reason,'too-large');
});
test('SemVer precedence orders releases',()=>{
 const sorted=['1.0.0-alpha','1.0.0-alpha.1','1.0.0-alpha.beta','1.0.0-beta','1.0.0-beta.2','1.0.0-beta.11','1.0.0-rc.1','1.0.0','1.0.1','1.2.0','1.10.0','2.0.0'];
 for(let i=0;i<sorted.length;i++)for(let j=0;j<sorted.length;j++)assert.equal(Math.sign(compareModVersions(sorted[i],sorted[j])),Math.sign(i-j),sorted[i]+' '+sorted[j]);
 assert.equal(compareModVersions('1.0.0+build.1','1.0.0+build.2'),0);
});
