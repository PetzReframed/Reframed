import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserDirectoryWatchPlatform} from '../../web/petz/browser-directory-watch-platform.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {TEST_PETS,LEGACY_NAMES} from './test-pets.js';
// The stored pet is the test male cat: its file name, storage key, runaway names and short name come from its name.
const NAME=TEST_PETS.maleCat.name,FILE=NAME+'.pet',KEY=FILE.toLowerCase();
// Import From's files: a Petz 3 or Petz 4 pet (the test doe's name) copied in, a Petz II pet (the role petzII) written.
const PETZ4=TEST_PETS.doe.name,PETZ2=LEGACY_NAMES.petzII;
const prior={key:KEY,name:FILE,path:'C:\\Petz\\Adopted Petz\\'+FILE,id:'old',stat:{ctime:10,mtime:20},bytes:Uint8Array.of(1)};
test('startup mounts each surrendered pet buffer directly and keeps public reads independent',async()=>{
 const filesystem=moveFilesystem(),bytes=Uint8Array.of(1,2,3);
 const store={mountFiles:async()=>[{...prior,bytes,owned:true}],loadFiles:async()=>assert.fail('redundant detached read')};
 await createBrowserNativePetPersistence({store,filesystem});
 assert.ok(isRuntimeFilesystemSnapshot(bytes));
 const publicCopy=filesystem.fileBytes(prior.path);publicCopy.fill(0);
 assert.deepEqual(filesystem.fileBytes(prior.path),Uint8Array.of(1,2,3));
});
test('restored pet data can be released after mounting and later saves keep the original ID and creation time',async()=>{
 const filesystem=moveFilesystem(),origin={...prior,stat:{...prior.stat},bytes:Uint8Array.of(4,5,6)};
 const record=Proxy.revocable(origin,{}),requests=[];
 const store={
  loadFiles:async()=>[record.proxy],
  async commit(request){
   requests.push(request);
   return {path:origin.path,id:'saved-'+requests.length,stat:request.stat};
  }
 };
 const persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>99000});
 record.revoke();
 assert.equal(isRuntimeFilesystemSnapshot(origin.bytes),false);
 origin.stat.ctime=777;origin.bytes.fill(0);
 assert.deepEqual(filesystem.fileBytes(origin.path),Uint8Array.of(4,5,6));
 function* write(byte){return yield {kind:'write',name:NAME,relativePath:'\\Adopted Petz\\'+FILE,bytes:Uint8Array.of(byte)};}
 for(const byte of [7,8])assert.equal(await persistence.save(write(byte)),true);
 assert.deepEqual(requests.map(({expectedId,stat})=>[expectedId,stat]),[['old',{ctime:10,mtime:99}],['saved-1',{ctime:10,mtime:99}]]);
 assert.deepEqual(filesystem.fileBytes(origin.path),Uint8Array.of(8));
});
test('Windows-1252 pet names keep their save identity across a reload and native deletion',async()=>{
 const stem='Œ€',name=stem+'.pet',relativePath='\\Adopted Petz\\'+name;
 const nativePath='C:\\Petz\\Adopted Petz\\'+String.fromCharCode(0x8c,0x80)+'.pet';
 let head=null;
 const commits=[],removals=[];
 const store={
  loadFiles:async()=>head?[head]:[],
  async commit(request){
   commits.push(request);
   if(request.expectedId!==(head?.id??null))throw Error('A newer copy exists');
   head={...request,id:'save-'+commits.length,path:nativePath};
   return head;
  },
  async remove(request){
   removals.push(request);
   if(request.expectedId!==head.id)throw Error('A newer copy exists');
   head=null;
   return true;
  }
 };
 function* write(bytes){return yield {kind:'write',name:stem,relativePath,bytes};}
 for(const [index,seconds] of [10,30].entries()){
  const filesystem=moveFilesystem();
  const session=await createBrowserNativePetPersistence({store,filesystem,now:()=>seconds*1000});
  const bytes=Uint8Array.of(index+1);
  assert.equal(await session.save(write(bytes)),true);
  assert.deepEqual(commits[index],{name,bytes,stat:{ctime:10,mtime:seconds},expectedId:index?'save-1':null});
  assert.deepEqual(filesystem.fileBytes(nativePath),bytes);
  if(index===1){
   assert.equal(await session.save(session.hostServices.deleteNativePetFileTask(nativePath)),1);
   assert.deepEqual(removals,[{path:nativePath,expectedId:'save-2'}]);
   assert.equal(filesystem.fileExists(nativePath),false);
  }
 }
});
test('Editor deletion waits for its explicit durable owner exactly once without pet filesystem mutations',async()=>{
 const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[]},filesystem:{mountFile:()=>assert.fail('no pet mutation')}});let resolve,calls=0,resumed=false;
 const intent={kind:'editor-playscene-delete',name:'Café.env'},pending=p.save((function*(){const result=yield intent;resumed=true;return result;})(),{resolveEditorPlaysceneDelete:value=>{assert.equal(value,intent);calls++;return new Promise(done=>resolve=done);}});
 assert.equal(resumed,false);assert.equal(calls,1);resolve({ok:false,error:'conflict'});assert.deepEqual(await pending,{ok:false,error:'conflict'});assert.equal(resumed,true);
});

test('picture selection suspends the native iterator until its committed path or cancellation arrives',async()=>{
 const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[]},filesystem:{mountFile:()=>assert.fail('picture resolver owns mounting')}});
 for(const result of[null,'C:\\Petz\\Pictures\\saved.bmp']){let answer,after=false;const intent={kind:'open-picture'};
  const pending=p.save((function*(){const path=yield intent;after=true;return path;})(),{resolvePicture:value=>{assert.equal(value,intent);return new Promise(resolve=>answer=resolve);}});
  assert.equal(after,false);answer(result);assert.equal(await pending,result);assert.equal(after,true);
 }
 await assert.rejects(p.save((function*(){yield{kind:'open-picture'};})()),/picker owner/);
});
function* save(){const first=yield{kind:'write',name:NAME,relativePath:'\\Adopted Petz\\'+FILE,bytes:Uint8Array.of(2)};if(first)return true;const retry=yield{kind:'retry-dialog',args:[0x33]};if(retry!==4)return false;return yield{kind:'write',name:NAME,relativePath:'\\Adopted Petz\\'+FILE,bytes:Uint8Array.of(3)};}
test('mounts restored bytes and publishes new filesystem contents only after durable commit',async()=>{
 const mounted=[];let finish,request;const store={loadFiles:async()=>[prior],commit:args=>{request=args;return new Promise(resolve=>finish=resolve);}},p=await createBrowserNativePetPersistence({store,filesystem:{mountFile:f=>mounted.push(f)},now:()=>30000});
 const saving=p.save(save());await Promise.resolve();assert.equal(mounted.length,1);assert.equal(request.expectedId,'old');assert.deepEqual(request.stat,{ctime:10,mtime:30});finish({...prior,id:'new',stat:request.stat});assert.equal(await saving,true);assert.equal(mounted.length,2);assert.deepEqual([...mounted[1].bytes],[2]);
});
test('failed commit preserves mounted bytes and retry uses new native framing',async()=>{
 const mounted=[],writes=[],failure=Error('quota');let calls=0;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],commit:async args=>{writes.push(args);if(++calls===1)throw failure;return{...prior,id:'new',stat:args.stat};}},filesystem:{mountFile:f=>mounted.push(f)},now:()=>30000});
 assert.equal(await p.save(save(),{resolveRetry:async(intent,error)=>{assert.equal(intent.kind,'retry-dialog');assert.equal(error,failure);assert.equal(mounted.length,1);return 4;}}),true);assert.deepEqual(writes.map(w=>[...w.bytes]),[[2],[3]]);assert.deepEqual(writes.map(w=>w.expectedId),['old','old']);assert.equal(mounted.length,2);assert.deepEqual([...mounted[1].bytes],[3]);
});
test('explicit failed-write cancellation leaves prior namespace intact',async()=>{const mounted=[],p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],commit:async()=>{throw Error('conflict');}},filesystem:{mountFile:f=>mounted.push(f)}});assert.equal(await p.save(save(),{resolveRetry:async()=>2}),false);assert.equal(mounted.length,1);});


test('shutdown dialog continuation follows durable commit without treating pending UI as success',async()=>{
 const events=[];let dismiss;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:async()=>{events.push('commit');return prior;}},filesystem:{mountFile:()=>events.push('mount')}});
 function* shutdown(){assert.equal(yield{kind:'write',name:NAME,relativePath:'\\Adopted Petz\\'+FILE,bytes:Uint8Array.of(2)},true);assert.equal(yield{kind:'message-box',flags:0x10},1);events.push('destroy');return 17;}
 const pending=p.save(shutdown(),{resolveMessageBox:()=>{events.push('dialog');return new Promise(resolve=>dismiss=resolve);}});
 await new Promise(resolve=>setTimeout(resolve,0));assert.deepEqual(events,['commit','mount','dialog']);dismiss(1);assert.equal(await pending,17);assert.deepEqual(events,['commit','mount','dialog','destroy']);
});


const source='C:\\Petz\\Adopted Petz\\'+FILE,target='C:\\Petz\\RunAway Petz\\'+FILE;
function moveFilesystem(){return createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz'});}
test('native move waits for durable transaction then publishes unchanged bytes and notifications once',async()=>{
 const fs=moveFilesystem(),events=[];let resolve,request;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],move:args=>{request=args;return new Promise(r=>{resolve=r;});}},filesystem:fs});fs.subscribeDirectoryChanges(e=>events.push([e.action,e.path]));
 const pending=p.save(p.hostServices.moveNativePetFileTask(source,target));assert.equal(request.expectedId,'old');assert.equal(fs.fileExists(source),true);assert.equal(fs.fileExists(target),false);assert.deepEqual(events,[]);
 resolve({...prior,path:target,key:'runaway petz/'+KEY,stat:{ctime:10,mtime:25}});assert.equal(await pending,1);assert.equal(fs.fileExists(source),false);assert.equal(fs.fileExists(target),true);assert.deepEqual(events,[['remove',source],['add',target]]);
 const input=fs.hostServices.constructNativePetSaveFileInput(target,0xa1,0x1a4,1),bytes=new Uint8Array(1);fs.hostServices.readNativePetSaveStream(input,bytes,1);assert.deepEqual(bytes,prior.bytes);const stat=new Uint8Array(36);assert.equal(fs.hostServices.nativePetSaveFstat(input.fileDescriptor,stat),0);assert.equal(new DataView(stat.buffer).getInt32(28,true),25,'publish committed source metadata even after a same-content external save');fs.hostServices.destroyNativePetSaveFileInput(input);
});
test('failed durable move retains namespace, returns native zero and shares lastError with watcher host',async()=>{
 for(const error of[Object.assign(Error('stale head'),{win32Error:32}),Object.assign(Error('quota'),{name:'QuotaExceededError'})]){const fs=moveFilesystem(),watch=createBrowserDirectoryWatchPlatform({filesystem:fs,entry:{},runThread:()=>0}),p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],move:async()=>{throw error;}},filesystem:fs}),events=[];fs.subscribeDirectoryChanges(e=>events.push(e));
  assert.equal(await p.save(p.hostServices.moveNativePetFileTask(source,target)),0);assert.equal(watch.hostServices.getLastError(),error.win32Error??112);assert.equal(fs.fileExists(source),true);assert.equal(fs.fileExists(target),false);assert.deepEqual(events,[]);watch.dispose();
 }
});
test('native destination collision never calls durable move or replaces either file',async()=>{
 const fs=moveFilesystem(),p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior,{...prior,path:target,key:'runaway petz/'+KEY,bytes:Uint8Array.of(9)}],move:()=>assert.fail('collision must not transact')},filesystem:fs});
 assert.equal(await p.save(p.hostServices.moveNativePetFileTask(source,target)),0);assert.equal(fs.getLastError(),183);assert.equal(fs.fileExists(source),true);assert.equal(fs.fileExists(target),true);
});
test('native delete commits independently before a subsequent failed quarantine move',async()=>{
 const fs=moveFilesystem(),events=[];let finish;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior,{...prior,path:target,key:'runaway petz/'+KEY,id:'target'}],remove:args=>{assert.equal(args.path,target);assert.equal(args.expectedId,'target');return new Promise(r=>{finish=r;});},move:async()=>{throw Object.assign(Error('sharing'),{win32Error:32});}},filesystem:fs});fs.subscribeDirectoryChanges(e=>events.push(e.action));
 const pending=p.save((function*(){assert.equal(yield* p.hostServices.deleteNativePetFileTask(target),1);return yield* p.hostServices.moveNativePetFileTask(source,target);})());assert.equal(fs.fileExists(target),true);finish(true);assert.equal(await pending,0);assert.equal(fs.fileExists(target),false);assert.equal(fs.fileExists(source),true);assert.deepEqual(events,['remove']);assert.equal(fs.getLastError(),32);
});
test('restored relocated heads create their real directory and stay outside adopted enumeration',async()=>{
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'});await createBrowserNativePetPersistence({store:{loadFiles:async()=>[{...prior,path:target,key:'runaway petz/'+KEY}]},filesystem:fs});assert.equal(fs.fileExists(target),true);assert.equal(fs.hostServices.findFirstFileA('C:\\Petz\\Adopted Petz\\*.pet',new Uint8Array(320)),-1);const found=fs.hostServices.findFirstFileA('C:\\Petz\\RunAway Petz\\*.pet',new Uint8Array(320));assert.notEqual(found,-1);fs.hostServices.findClose(found);
});


test('cross-tab collision refreshes destination probes without replacing source CAS or unrelated namespace',async()=>{
 const fs=moveFilesystem(),second=target.replace(FILE,NAME+'2.pet'),third=target.replace(FILE,NAME+'3.pet');let snapshots=0,calls=0;
 const remote={...prior,path:target,key:'runaway petz/'+KEY,id:'occupied',bytes:Uint8Array.of(9)},other={...remote,path:'C:\\Petz\\Adopted Petz\\Other.pet',key:'other.pet'};
 const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>++snapshots===1?[prior]:[{...prior,id:'new-source',bytes:Uint8Array.of(8)},remote,{...remote,path:second,key:'runaway petz/'+NAME.toLowerCase()+'2.pet'},other],move:async request=>{calls++;assert.equal(request.expectedId,'old');if(calls===1)throw Object.assign(Error('occupied'),{win32Error:183});assert.equal(request.target,third);return{...prior,path:third,key:'runaway petz/'+NAME.toLowerCase()+'3.pet'};}},filesystem:fs});
 assert.equal(await p.save(p.hostServices.moveNativePetFileTask(source,target)),0);assert.equal(fs.getLastError(),183);assert.equal(fs.fileExists(target),true);assert.equal(fs.fileExists(second),true);assert.equal(fs.fileExists(other.path),false);
 assert.equal(await p.save(p.hostServices.moveNativePetFileTask(source,third)),1);assert.equal(calls,2);const input=fs.hostServices.constructNativePetSaveFileInput(third,0xa1,0x1a4,1),bytes=new Uint8Array(1);fs.hostServices.readNativePetSaveStream(input,bytes,1);assert.deepEqual(bytes,prior.bytes);fs.hostServices.destroyNativePetSaveFileInput(input);
});

test('Petz Profile Copy: save-file and file-copy intents wait for their page owners; the copy task carries normalized paths',async()=>{
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'});
 const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior]},filesystem:fs});
 assert.deepEqual([...fs.fileBytes('c:\\petz\\adopted petz\\'+FILE.toUpperCase())],[1]);assert.equal(fs.fileBytes('C:\\Petz\\Adopted Petz\\Absent.pet'),null);
 const seen=[];
 const result=await p.save((function*(){const path=yield {kind:'save-file',initialFile:FILE};const copied=yield* p.hostServices.copyNativePetFileTask(Uint8Array.from('C:/Petz/Adopted Petz/'+FILE+'\0',c=>c.charCodeAt(0)),path,0);return [path,copied];})(),
  {resolveSaveFile:intent=>{seen.push(intent.kind);return 'C:\\Downloads\\'+intent.initialFile;},resolveFileCopy:async intent=>{seen.push({...intent});return 1;}});
 assert.deepEqual(result,['C:\\Downloads\\'+FILE,1]);
 assert.deepEqual(seen,['save-file',{kind:'file-copy',source:'C:\\Petz\\Adopted Petz\\'+FILE,target:'C:\\Downloads\\'+FILE,failIfExists:0}]);
 await assert.rejects(p.save((function*(){yield {kind:'file-copy'};})()),/page owner/);await assert.rejects(p.save((function*(){yield {kind:'save-file'};})()),/page owner/);
});
test('Import From: open-file waits for the page picker; CopyFileA and the Petz II output place session files in Adopted Petz (ERROR_FILE_EXISTS when taken), never durable heads',async()=>{
 const fs=createBrowserRuntimeFilesystem({files:[{path:`C:\\Uploads\\${PETZ4}.pet`,bytes:Uint8Array.of(7,8)}],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Uploads'],currentDirectory:'C:\\Petz'});
 const store={loadFiles:async()=>[prior],commit:async()=>assert.fail('older formats are not durable heads')};
 const p=await createBrowserNativePetPersistence({store,filesystem:fs,now:()=>50000}),seen=[],ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const result=await p.save((function*(){
  const path=yield {kind:'open-file',filter:'Petz 3 Files\0*.pet\0\0'};
  const exists=yield* p.hostServices.copyNativePetFileTask(ansi(path),ansi('C:\\Petz\\Adopted Petz\\'+FILE),1),existsError=fs.getLastError();
  const copied=yield* p.hostServices.copyNativePetFileTask(ansi(path),ansi(`C:\\Petz\\Adopted Petz\\${PETZ4}.pet`),1);
  const missing=yield* p.hostServices.copyNativePetFileTask(ansi('C:\\Uploads\\Absent.pet'),ansi('C:\\Petz\\Adopted Petz\\Absent.pet'),1),missingError=fs.getLastError();
  const written=yield* p.hostServices.writeNativePetFileTask(ansi(`C:\\Petz\\Adopted Petz\\${PETZ2}.pet`),Uint8Array.of(9));
  const outside=yield* p.hostServices.writeNativePetFileTask(ansi(`C:\\Petz\\${PETZ2}.pet`),Uint8Array.of(9)),outsideError=fs.getLastError();
  return[path,exists,existsError,copied,missing,missingError,written,outside,outsideError];
 })(),{resolveOpenFile:intent=>{seen.push(intent.kind);return `C:\\Uploads\\${PETZ4}.pet`;}});
 assert.deepEqual(result,[`C:\\Uploads\\${PETZ4}.pet`,0,0x50,1,0,2,1,0,5]);assert.deepEqual(seen,['open-file']);
 assert.deepEqual([...fs.fileBytes(`C:\\Petz\\Adopted Petz\\${PETZ4}.pet`)],[7,8]);assert.deepEqual([...fs.fileBytes(`C:\\Petz\\Adopted Petz\\${PETZ2}.pet`)],[9]);
 await assert.rejects(p.save((function*(){yield{kind:'open-file'};})()),/picker owner/);
});

test('an asset wait suspends the native iterator until its store answers, and needs that store',async()=>{
 const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[]},filesystem:{mountFile:()=>assert.fail('no pet mutation')}});
 const intent={kind:'assets',room:'Kitchen',files:['Area/Kitchen.env']},seen=[];let release,resumed=null;
 const saving=p.save((function*(){resumed=yield intent;return 'built';})(),{resolveAssets:value=>{seen.push(value);return new Promise(resolve=>{release=resolve;});}});
 await Promise.resolve();await Promise.resolve();assert.deepEqual(seen,[intent]);assert.equal(resumed,null);
 release(true);assert.equal(await saving,'built');assert.equal(resumed,true);
 await assert.rejects(p.save((function*(){yield intent;})(),{}),/requires its asset store/);
});
