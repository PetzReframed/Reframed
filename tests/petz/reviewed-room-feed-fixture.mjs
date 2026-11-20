// The two Node steps driven by check_reviewed_room_feed.py. All art and PCM originate in the synthetic Editor fixture.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fullEditorPlayscene} from './playscene-fixture.mjs';
import {buildPack} from './mod-pack-fixture.mjs';
import {catalogHost,lockManager} from './mod-service-fixture.mjs';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {createBrowserModService} from '../../web/petz/browser-mod-service.js';
import {openBrowserModRuntime,MOD_MOUNT_FOLDERS} from '../../web/petz/browser-mod-runtime.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';

const [step,root,engineVersion,archiveSha,sourceCommit,receiptSha]=process.argv.slice(2);
const id='test.gallery',version='1.0.0',key=id+'@'+version,member='assets/playscenes/garden.env';
const original=fullEditorPlayscene({name:'garden'}),digest=data=>createHash('sha256').update(data).digest('hex');
if(step==='source'){
 const pack=await buildPack({id,version,files:{[member]:original,'notices/LICENSE.txt':new TextEncoder().encode('MIT. Synthetic fixture data.')}});
 const folder=path.join(root,'mods/test/gallery'),project=Object.fromEntries(['id','name','description','authors','categories','license'].map(k=>[k,pack.manifest[k]]));
 async function write(relative,data){const dest=path.join(folder,relative);await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,data);}
 await write('project.json',JSON.stringify(project));await write('versions/'+version+'/manifest.json',pack.manifestBytes);
 for(const [name,data] of pack.files)await write('src/'+name,data);
}else if(step==='install'){
 const read=file=>readFile(path.join(root,file)),recordPath='projects/'+id+'.json',packPath='packages/'+archiveSha+'.petzmod';
 const files=new Map(await Promise.all(['index.json',recordPath,packPath].map(async name=>[name,await read(name)])));
 const receipt=await read('evidence/'+archiveSha+'.json');assert.equal(digest(receipt),receiptSha);
 assert.equal(JSON.parse(receipt).sourceCommit,sourceCommit);assert.equal(digest(files.get(packPath)),archiveSha);
 const model=idbModel(),host=catalogHost(files),locks=lockManager();
 const serviceFor=revision=>createBrowserModService({config:{engineVersion:revision,catalogUrl:host.index,allowedOrigins:[host.origin]},
  indexedDB:model.indexedDB,fetch:host.fetch,locks,origin:'https://game.example',catalogCache:null,roomNames:async()=>['Kitchen.env']});
 const otherEngine=engineVersion.slice(0,-1)+(engineVersion.endsWith('0')?'1':'0');
 const other=await serviceFor(otherEngine);
 try{
  const detail=await other.details(id);
  assert.equal(detail.releases[0].support.reason,'engine-mismatch');
  await assert.rejects(other.install(id,version),error=>error.code==='engine-mismatch');
  assert(!host.log.some(url=>url.endsWith('/'+packPath)));
 }finally{other.close();}
 const service=await serviceFor(engineVersion);
 try{
  assert.deepEqual((await service.browse()).projects.map(p=>p.id),[id]);
  const detail=await service.details(id);assert.equal(detail.releases[0].support.installable,true);
  const plan=await service.plan(id,version);assert.equal(plan.downloadBytes,files.get(packPath).length);
  await service.install(id,version);assert.deepEqual((await service.backupSelection()).order,[key]);
  assert.equal(host.log.filter(url=>url.endsWith('/'+packPath)).length,1);
 }finally{service.close();}
 const runtime=await openBrowserModRuntime({engineVersion,indexedDB:model.indexedDB,locks});
 try{
  const folder=MOD_MOUNT_FOLDERS.playscenes,fs=createBrowserRuntimeFilesystem({files:[],directories:[folder],currentDirectory:'C:\\Petz'});
  const report=await runtime.mount(fs),mounted=folder+'\\garden.env';
  assert.deepEqual(report.failed,[]);assert.deepEqual(report.playscenes,[{pack:key,label:'garden',path:mounted}]);
  assert.deepEqual(fs.fileBytes(mounted),original);assert.equal(fs.hostServices.fopen(mounted,'wb'),null);assert.equal(fs.getLastError(),5);
  console.log('Verified pinned catalog '+key+', exact package bytes, and a cold read-only Editor room mount.');
 }finally{runtime.release();}
}else throw Error('Expected source or install fixture step');
