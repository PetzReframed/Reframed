import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserDirectoryWatchPlatform} from '../../web/petz/browser-directory-watch-platform.js';
import {createBrowserMenuPlatform} from '../../web/petz/browser-menu-platform.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {exportTargetFile,editablePetForPetz5} from '../../web/petz/browser-export-target.js';
import {toyPaintIndex,packToyPaint} from '../../web/petz/toy-paint-color.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {createPetPaintStorage,readPetPaint,savePetPaint} from '../../web/petz/pet-paint-storage.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {saveBrowserNativePets} from '../../web/petz/browser-native-save-pets.js';
import {createBrowserCrtTime,createBrowserPerformanceCounter} from '../../web/shared/browser-system-time.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {createNativeLivePetSave} from '../../web/petz/native-live-pet-save.js';
import {createNativePetSaveAll} from '../../web/petz/native-pet-save-all.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveFileLoading} from '../../web/petz/native-pet-save-file-loading.js';
import {createNativePetSaveInput} from '../../web/petz/native-pet-save-input.js';
import {BROWSER_PET_REOPEN_PATH_BYTES} from '../../web/petz/native-pet-save-path.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {copyNativeLoadInfoBytes} from '../../web/petz/native-breed-load-info.js';
import {createNativeModuleLoading} from '../../web/petz/native-module-loading.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeShellStartup} from '../../web/petz/native-shell-startup.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCasePetPopup} from '../../web/petz/native-case-pet-popup.js';
import {createNativeCasePetAdmission} from '../../web/petz/native-case-pet-admission.js';
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {createNativeBreedModulePlatform} from '../../web/petz/native-breed-module-platform.js';
import {admitNativeBreedChild,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeResourceModuleRegistry,nativeResourceModuleReferences,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals,NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {createNativePetzProfile,initializeNativePetzProfileGlobals,NATIVE_PETZ_PROFILE_DIALOG,NATIVE_RETURN_PET_DIALOG} from '../../web/petz/native-petz-profile.js';
import {inspectPetAppearance,inspectPetState} from '../../web/petz/pet-save.js';
import {authoredCurrentSave,setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {ADOPTION_NAMES,TEST_PETS,LEGACY_NAMES} from './test-pets.js';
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
test('Petz 4 and 5 exports keep the compatible painted shade through native readback',()=>{
 const source=setupAuthoredSave(authoredCurrentSave(TEST_PETS.maleCat,{breed:'Calico'}));
 assert.equal(source.read(false),true);
 const palette=new Uint8Array(1024);palette.set([206,156,24],157*4);
 const index=toyPaintIndex({global662cd8:palette},packToyPaint([18,238,255]));
 assert.equal(index,157);
 const paint=source.info.field9c0;
 paint.field0=1;paint.field1=0;paint.field4=index;paint.field208[2]=index;
 paint.field8[3]=1;paint.field244[3]=index;
 const {bytes}=createNativePetSaveFraming(source.world).frame(source.header,source.info);
 source.retire();
 const original=bytes.slice();
 for(const target of ['petz4','petz5']){
  const result=exportTargetFile(target,'petz',{name:FILE,bytes});
  assert.equal(new DataView(result.bytes.buffer,result.bytes.byteOffset).getUint32(0x318,true),target==='petz4'?0xacb0002:0xacb0003);
  const reopened=setupAuthoredSave(editablePetForPetz5(result.bytes));
  assert.equal(reopened.read(false),true);
  const stored=reopened.info.field9c0;
  assert.deepEqual([stored.field4,stored.field208[2],stored.field8[3],stored.field244[3]],[157,157,1,157]);
  reopened.retire();
 }
 assert.deepEqual(bytes,original);
});

test('exact pet paint follows committed saves and only matching native paint groups on import',async t=>{
 const guid=Uint8Array.from({length:16},(_,i)=>i+1),source=setupAuthoredSave(authoredCurrentSave(TEST_PETS.maleCat,{guid}));
 assert.equal(source.read(false),true);
 function painted(index,suppressed=0){
  const paint=source.info.field9c0;
  paint.field0=1;paint.field1=suppressed;paint.field208[0]=index;paint.field208[14]=108;
  const result=createNativePetSaveFraming(source.world).frame(source.header,source.info);
  assert.equal(result.success,true);
  return result.bytes;
 }
 const bytes=painted(23),changed=painted(24),hidden=painted(23,1);
 source.retire();
 const actor={execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:guid}}}};
 const settings=new Map(),storage={getItem:key=>settings.get(key)??null,setItem:(key,value)=>settings.set(key,value),removeItem:key=>settings.delete(key)};
 let fail=true;
 async function open(files){
  const petPaint=createPetPaintStorage(storage),world={nativePetPaint:petPaint};
  const store={loadFiles:async()=>files,move:async()=>prior,async commit(request){
   if(fail)throw Error('refused write');
   return {...prior,stat:request.stat};
  }};
  const persistence=await createBrowserNativePetPersistence({store,filesystem:moveFilesystem(),petPaint});
  function* write(){return yield {kind:'write',name:NAME,relativePath:'\\Adopted Petz\\'+FILE,bytes};}
  return {world,read:()=>readPetPaint(world,actor),save:()=>persistence.save(write()),importPet:input=>persistence.importPet(FILE,input),
   restore:()=>persistence.save(persistence.hostServices.moveNativePetFileTask(target,prior.path))};
 }
 const first=await open([]),colors={0:0x1000000,14:0x1ffffff};
 savePetPaint(first.world,actor,{...colors,1:12,2:0x2000000,15:0x1234567});
 assert.deepEqual(first.read(),colors);
 assert.equal(await first.save(),false);assert.equal(settings.size,0);
 fail=false;
 const denied=Error('Settings unavailable'),log=t.mock.method(console,'error',()=>{});
 const refused=t.mock.method(storage,'setItem',()=>{throw denied;});
 assert.equal(await first.save(),true);
 assert.equal(log.mock.calls[0].arguments[0],denied);
 assert.equal(settings.size,0);
 assert.deepEqual(first.read(),colors);
 refused.mock.restore();log.mock.restore();
 assert.equal(await first.save(),true);assert.equal(settings.size,1);
 assert.equal(browserSettingsBackupKey([...settings.keys()][0]),true);
 const reopened=await open([{...prior,bytes},{...prior,path:target,directory:'RunAway Petz',bytes:changed}]);
 assert.deepEqual(reopened.read(),colors);
 const runaway=await open([{...prior,path:target,directory:'RunAway Petz',bytes}]);
 assert.deepEqual(runaway.read(),{});
 assert.equal(await runaway.restore(),1);
 assert.deepEqual(runaway.read(),colors);
 guid[0]++;assert.deepEqual(reopened.read(),{});guid[0]--;
 const imported=await open([]);
 assert.deepEqual(imported.read(),{});
 await imported.importPet(changed);
 assert.deepEqual(imported.read(),{14:colors[14]});
 assert.deepEqual((await open([{...prior,bytes:hidden}])).read(),{});
 savePetPaint(reopened.world,actor,{});
 assert.deepEqual(reopened.read(),{});
 assert.equal(await reopened.save(),true);assert.equal(settings.size,0);
 assert.deepEqual((await open([{...prior,bytes}])).read(),{});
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


test('authored shutdown saves a put-away pet after a cancelled write and reopens the durable file',async()=>{
 const original=authoredCurrentSave(TEST_PETS.maleCat),source=setupAuthoredSave(original);
 const {world,heap,header,info}=source;
 assert.equal(source.read(false),true);
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();
 registry.constructDescriptors(2);
 registry.constructInfos(2);
 copyNativeLoadInfoBytes(registry.appendDescriptor(),header,0x430);
 registry.assignInfo(registry.appendInfo(),info);

 const shell={field30:1,flag2c:1,field38:new TextEncoder().encode('C:\\Petz\0')};
 const filesystem=moveFilesystem(),now=world.nextUnixTime(),seconds=now+2;
 const quota=Object.assign(Error('store quota'),{name:'QuotaExceededError'});
 let head={...prior,bytes:original},finish;
 const requests=[];
 const store={
  loadFiles:async()=>[head],
  async commit(request){
   requests.push(request);
   if(requests.length===1)throw quota;
   await new Promise(resolve=>{finish=resolve;});
   head={...head,id:'committed',bytes:request.bytes.slice(),stat:request.stat};
   return head;
  },
 };
 const persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>seconds*1000});
 Object.assign(world,filesystem.hostServices,{
  getShlGlobals:()=>shell,
  getNativeModulePathBuffer:()=>new Uint8Array(260),
  getNativePetSavePreparationStackBytes:n=>new Uint8Array(n),
  getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
  resolveNativeShellPath479330:(name,destination)=>createNativeModuleLoading(world).resolve(name,destination),
  queryPerformanceCounter:out=>new DataView(out.buffer,out.byteOffset,out.byteLength).setUint32(0,1234,true),
  global66a85c:null,global66a860:0,global6587d0:0,
 });
 const save=()=>createNativePetSaveAll(world).saveAll();
 info.field8=2;
 let retryDialogs=0;
 await persistence.save(save(),{resolveRetry:(intent,error)=>{
  retryDialogs++;
  assert.equal(intent.kind,'retry-dialog');
  assert.equal(error,quota);
  assert.deepEqual(filesystem.fileBytes(prior.path),original);
  return 2;
 }});
 assert.equal(retryDialogs,1);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.equal(head.id,'old');

 info.field8=3;
 const saving=persistence.save(save());
 assert.equal(requests.length,2);
 assert.deepEqual(filesystem.fileBytes(prior.path),original);
 assert.deepEqual(requests.map(r=>[r.name,r.expectedId,r.stat]),[
  [FILE,'old',{ctime:10,mtime:seconds}],[FILE,'old',{ctime:10,mtime:seconds}],
 ]);
 assert.notDeepEqual(requests[0].bytes,requests[1].bytes);
 finish();
 await saving;
 assert.deepEqual(filesystem.fileBytes(prior.path),head.bytes);
 assert.equal(inspectPetAppearance(head.bytes).payloadChecksumVerified,true);
 assert.equal(heap.stackDiagnostics().frames,0);

 const reopened=moveFilesystem(),restored=setupAuthoredSave(new Uint8Array()),modified=new Uint8Array(4);
 await createBrowserNativePetPersistence({store,filesystem:reopened});
 Object.assign(restored.world,reopened.hostServices,{
  getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),
 });
 assert.equal(createNativePetSaveFileLoading(restored.world).load(prior.path,restored.header,restored.info,modified,false),true);
 assert.equal(restored.info.field8,3);
 assert.equal(restored.info.field34,now);
 assert.equal(new DataView(modified.buffer).getInt32(0,true),seconds);
 assert.equal(reopened.diagnostics().openInputs,0);
 restored.retire();
 registry.destroyInfos();
 registry.destroyDescriptors();
 source.retire();
});

test('authored live pet saves biorhythm changes and restores through fresh native owners',async()=>{
 const original=authoredCurrentSave(TEST_PETS.maleCat),source=setupAuthoredSave(original);
 const {world,heap,header,info}=source;
 assert.equal(source.read(false),true);
 const originalTime=world.nextUnixTime(),saveTime=originalTime+2;

 // The roster still holds the startup info. The live actor owns a different PetzInfo.
 const liveInfo=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);
 const liveHeader=world.allocateNativePetConstruction(0x430);
 assert.equal(createNativePetSaveDeserialization(world).read(
  createNativePetSaveInput(original),liveHeader,liveInfo,false,new Uint8Array(1),new Uint8Array(1),
 ),true);
 world.freeNativePetConstruction(liveHeader);
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();
 registry.constructDescriptors(1);
 registry.constructInfos(1);
 copyNativeLoadInfoBytes(registry.appendDescriptor(),header,0x430);
 registry.assignInfo(registry.appendInfo(),info);

 const traits=nativePetzInfoTraits(liveInfo.field9b0.field0);
 const initialTraits=[52,51,50,49,48,47,46,45,44];
 for(const [index,trait] of traits.entries())Object.assign(trait,{field4:initialTraits[index],field1c:0});
 Object.assign(traits[0],{field1c:2,field14:55,field18:1,field24:0});
 const appearance={field3218:null,field35c0:71,fieldd7d4:new Int32Array(512).fill(91)};
 const actor={execution:{
  field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,flag1c8:0,field3694:3000,field39a8:0,field4b64:liveInfo,
  field3e3c:0,field3e40:3,field3e44:initialTraits[8],field3e48:initialTraits[2],
  field3080:{field78e9:new Uint8Array(512).fill(3),field7aec:new Int32Array(15).fill(-1),fieldc:{field184:appearance}},
 }};
 actor.execution.field3d44={field0:originalTime,field4:20,field14:actor};
 world.nextUnixTime=()=>saveTime;
 const {handleBiorhythms}=createNativePetBiorhythmUpdate(world);
 for(const tick of [10,71]){
  world.nextMilliseconds=()=>tick*17;
  handleBiorhythms(actor);
 }
 const updatedTraits=[54,51,50,49,48,47,46,45,44];
 assert.deepEqual(traits.map(trait=>trait.field4),updatedTraits);
 assert.equal(traits[0].field8,53);
 assert.equal(registry.infoRows()[0].fieldc,info);

 let head={...prior,bytes:original};
 const commits=[];
 const store={
  loadFiles:async()=>[head],
  async commit(request){
   commits.push([request.name,request.expectedId,request.stat]);
   head={...head,id:'live-save',bytes:request.bytes.slice(),stat:request.stat};
   return head;
  },
 };
 const shell={field30:1,flag2b:0,flag2c:1,field38:new TextEncoder().encode('C:\\Petz\0')};
 const filesystem=moveFilesystem();
 let started,finish;
 const waiting=new Promise(resolve=>started=resolve),pending=new Promise(resolve=>finish=resolve);
 const persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>saveTime*1000,flushPortraitCoverage:()=>{started();return pending;}});
 Object.assign(world,filesystem.hostServices,{
  getShlGlobals:()=>shell,
  getScriptCallbackGlobals:()=>shell,
  getNativeModulePathBuffer:()=>new Uint8Array(260),
  getNativePetHistorySnapshotStackBytes:n=>new Uint8Array(n),
  getNativePetSavePreparationStackBytes:n=>new Uint8Array(n),
  getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
  resolveNativeShellPath479330:(name,destination)=>createNativeModuleLoading(world).resolve(name,destination),
  queryPerformanceCounter:out=>new DataView(out.buffer,out.byteOffset,out.byteLength).setUint32(0,1234,true),
  global66a85c:[actor],global66a860:1,global6587d0:0,
 });
 const saving=saveBrowserNativePets(world,persistence,{resolveRetry:()=>assert.fail('unexpected retry')});
 await waiting;assert.deepEqual(commits,[],'the pet head cannot publish before the pending portrait');
 finish();const result=await saving;
 assert.deepEqual(result,{saved:1,cancelled:0});
 assert.deepEqual(commits,[[FILE,'old',{ctime:10,mtime:saveTime}]]);
 assert.equal(registry.infoRows()[0].fieldc,liveInfo);
 assert.equal(inspectPetAppearance(head.bytes).payloadChecksumVerified,true);

 const reopened=moveFilesystem(),restored=setupAuthoredSave(new Uint8Array()),modified=new Uint8Array(4);
 await createBrowserNativePetPersistence({store,filesystem:reopened});
 Object.assign(restored.world,reopened.hostServices,{
  getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),nextUnixTime:()=>saveTime,
 });
 assert.equal(createNativePetSaveFileLoading(restored.world).load(prior.path,restored.header,restored.info,modified,false),true);
 const restoredTraits=nativePetzInfoTraits(restored.info.field9b0.field0);
 assert.deepEqual(restoredTraits.map(trait=>trait.field4),updatedTraits);
 assert.equal(restored.info.field48,saveTime);
 assert.equal(new DataView(modified.buffer).getInt32(0,true),saveTime);

 const history=restored.info.field5bb78,readWords=(owner,offset,count)=>{
  const bytes=restored.heap.bytes(owner,offset,count*4),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return Array.from({length:count},(_,index)=>view.getInt32(index*4,true));
 };
 assert.deepEqual(readWords(history,16,1),[1]);
 const snapshot=restored.heap.readPointer(restored.heap.readPointer(history,12),0);
 assert.deepEqual(readWords(snapshot,0,10),[saveTime,...updatedTraits]);
 assert.deepEqual(readWords(restored.info,0x9c4,1),[71]);
 assert.equal(reopened.diagnostics().openInputs,0);
 restored.retire();
 registry.destroyInfos();
 registry.destroyDescriptors();
 createNativePetzInfoDestruction(world).invoke(liveInfo,liveInfo.field0,0,1);
 source.retire();
});

test('authored live pet retry holds the watcher and preserves the old file until commit',async()=>{
 const original=authoredCurrentSave(TEST_PETS.maleCat),fixture=setupAuthoredSave(original);
 const {world,heap,header,info}=fixture;
 assert.equal(fixture.read(false),true);
 const saveTime=world.nextUnixTime()+2;
 world.nextUnixTime=()=>saveTime;
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();registry.constructDescriptors(1);registry.constructInfos(1);
 copyNativeLoadInfoBytes(registry.appendDescriptor(),header,0x430);
 registry.assignInfo(registry.appendInfo(),info);
 const traits=nativePetzInfoTraits(info.field9b0.field0);
 traits[0].field4=54;
 const actor={execution:{
  field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,flag1c8:0,field3694:3000,field39a8:0,field4b64:info,
  field3080:{field78e9:new Uint8Array(512),field7aec:new Int32Array(15),
   fieldc:{field184:{field3218:null,field35c0:71,fieldd7d4:new Int32Array(512)}}},
 }};

 const quota=Object.assign(Error('store quota'),{name:'QuotaExceededError'});
 const initialWrite=Promise.withResolvers(),retryAnswer=Promise.withResolvers(),retryWrite=Promise.withResolvers();
 let head={...prior,bytes:original};
 const requests=[],dialogs=[];
 const store={
  loadFiles:async()=>[head],
  async commit(request){
   requests.push(request);
   if(requests.length===1)return initialWrite.promise;
   await retryWrite.promise;
   head={...head,id:'retried',stat:request.stat,bytes:request.bytes.slice()};
   return head;
  },
 };
 const filesystem=moveFilesystem(),persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>saveTime*1000});
 const watch=createBrowserDirectoryWatchPlatform({filesystem,entry:{},runThread:()=>assert.fail('no watcher thread needed')});
 const event=watch.hostServices.createEventA(null,1,1,null),watcher={field0:event,flag14:0,flag15:0};
 const signaled=()=>watch.hostServices.waitForNativeDirectoryWatcherEvents(1,[event],0,0);
 const changes=[],unsubscribe=filesystem.subscribeDirectoryChanges(change=>changes.push([change.action,change.path,head.id,watcher.flag14]));
 const shell={field30:1,flag2b:0,flag2c:1},getStackBytes=world.getNativePetSaveStackBytes;
 let frames=0;
 Object.assign(world,watch.hostServices,{
  getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,
  getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
  getNativePetSaveStackBytes(n){if(n===0x430)frames++;return getStackBytes(n);},
  queryPerformanceCounter:createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter,
  global6597e4:watcher,global66a85c:[actor],global66a860:1,global6587d0:0,
 });
 const pending=persistence.save(createNativeLivePetSave(world).save(actor),{
  resolveRetry(intent,error){dialogs.push([intent,error]);return retryAnswer.promise;},
 });
 const checkHeld=async()=>{
  assert.equal(await signaled(),258);
  assert.deepEqual([watcher.flag14,watcher.flag15],[1,0]);
  assert.equal(head.id,'old');
  assert.deepEqual(filesystem.fileBytes(prior.path),original);
  assert.deepEqual(changes,[]);
 };
 assert.equal(requests.length,1);
 assert.equal(frames,1);
 await checkHeld();

 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 initialWrite.reject(quota);
 await flush();
 assert.equal(dialogs.length,1);
 assert.equal(dialogs[0][0].kind,'retry-dialog');
 assert.equal(dialogs[0][1],quota);
 assert.equal(requests.length,1);
 await checkHeld();

 retryAnswer.resolve(4);
 await flush();
 assert.equal(frames,2,'the native header and payload were framed again');
 assert.deepEqual(requests.map(({name,expectedId,stat})=>[name,expectedId,stat]),[
  [FILE,'old',{ctime:10,mtime:saveTime}],[FILE,'old',{ctime:10,mtime:saveTime}],
 ]);
 assert.notEqual(requests[0].bytes,requests[1].bytes);
 assert.equal(inspectPetState(requests[1].bytes).biorhythms[0].value,54);
 await checkHeld();

 retryWrite.resolve();
 assert.equal(await pending,1);
 assert.equal(await signaled(),0);
 assert.deepEqual([watcher.flag14,watcher.flag15],[0,1]);
 assert.deepEqual(changes,[['modify',prior.path,'retried',1]]);
 assert.deepEqual(filesystem.fileBytes(prior.path),head.bytes);
 assert.equal(inspectPetAppearance(head.bytes).payloadChecksumVerified,true);
 assert.equal(dialogs.length,1);
 assert.equal(heap.stackDiagnostics().frames,0);
 unsubscribe();
 watch.hostServices.closeHandle(event);watch.dispose();
 registry.destroyInfos();registry.destroyDescriptors();
 fixture.retire();
});

test('authored launch ages an adopted save once and keeps the age on same-day reopen',async()=>{
 const original=authoredCurrentSave(TEST_PETS.maleCat,{age:33});
 const previous=new Date(2026,9,25,12).getTime(),first=new Date(2026,9,26,12).getTime(),later=new Date(2026,9,26,16).getTime();
 const optionRecords=new Map(),storage={getItem:key=>optionRecords.get(key)??null,setItem:(key,value)=>optionRecords.set(key,value)};
 const optionName='Time Last Launched';
 let head={...prior,bytes:original};
 const commits=[];
 const store={
  loadFiles:async()=>[head],
  async commit(request){
   assert.equal(request.expectedId,head.id);
   commits.push(request.name);
   head={...head,id:'next-day',stat:request.stat,bytes:request.bytes.slice()};
   return head;
  },
 };
 async function launch(now,seedLaunch){
  const fixture=setupAuthoredSave(new Uint8Array()),{world,heap}=fixture;
  const filesystem=moveFilesystem(),persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>now});
  const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
  shell.field30=1;
  shell.flag2c=1;
  shell.field278=2;
  shell.field38.set(new TextEncoder().encode('C:\\Petz\0'));
  const options=createBrowserOptionPlatform({storage,namespace:'authored-launch-aging'});
  Object.assign(world,filesystem.hostServices,options.hostServices,createBrowserCrtTime(heap,{now:()=>now}).hostServices,{
   getShell:()=>shell,getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),
   getNativePetSavePreparationStackBytes:n=>new Uint8Array(n),getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
   resolveNativeShellPath479330:(name,destination)=>createNativeModuleLoading(world).resolve(name,destination),
   queryPerformanceCounter:createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter,
   global66a85c:null,global66a860:0,global6587d0:0,
  });
  const optionApi=createNativeOptionStorage(world);
  world.global6658d0=optionApi.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  if(seedLaunch!==undefined){
   const clock=new Uint8Array(4);
   new DataView(clock.buffer).setInt32(0,seedLaunch/1000,true);
   createNativeOptionWriting(world).write(world.global6658d0,optionName,clock,4,3);
  }
  const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
  registry.bind();registry.constructDescriptors();registry.constructInfos();
  world.nextUnixTime(heap.bytes(shell,0x35c,4));
  const scratch=heap.registerStackStorage(new Uint8Array(4));
  try{createNativeShellStartup(world).loadAdoptedPetsForLaunch(shell,scratch);}
  finally{heap.releaseStackStorage(scratch);}
  assert.equal(world.global66aa04,1);
  assert.equal(world.global66aa14,1);
  const info=registry.infoRows()[0].fieldc,optionBytes=new Uint8Array(4);
  assert.equal(optionApi.read(world.global6658d0,optionName,optionBytes,4,3,1),true);
  assert.equal(new DataView(optionBytes.buffer).getInt32(0,true),now/1000);
  assert.equal(options.diagnostics().openKeys,0);
  const retire=()=>{
   registry.destroyInfos();registry.destroyDescriptors();
   createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
   assert.equal(filesystem.diagnostics().openInputs,0);
   fixture.retire();
  };
  return {world,persistence,shell,info,retire};
 }

 const age=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
 const started=await launch(first,previous);
 try{
  assert.equal(started.shell.field360,previous/1000);
  assert.equal(started.shell.flag364,1);
  assert.equal(started.info.flag4,1);
  assert.equal(age(started.info),39);
  assert.deepEqual(commits,[]);
  assert.deepEqual(await saveBrowserNativePets(started.world,started.persistence,{resolveRetry:()=>assert.fail('unexpected retry')}),{saved:1,cancelled:0});
  assert.deepEqual(commits,[FILE]);
  assert.deepEqual(head.stat,{ctime:prior.stat.ctime,mtime:first/1000});
  assert.equal(inspectPetState(original).biorhythms[8].value,33);
  assert.equal(inspectPetState(head.bytes).biorhythms[8].value,39);
 }finally{started.retire();}

 const reopened=await launch(later);
 try{
  assert.equal(reopened.shell.field360,first/1000);
  assert.equal(reopened.shell.flag364,0);
  assert.equal(reopened.info.flag4,0);
  assert.equal(age(reopened.info),39);
  assert.deepEqual(commits,[FILE]);
 }finally{reopened.retire();}
});

const source='C:\\Petz\\Adopted Petz\\'+FILE,target='C:\\Petz\\RunAway Petz\\'+FILE;
function moveFilesystem(){return createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz'});}

const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
async function openAuthoredRoster(store){
 const fixture=setupAuthoredSave(new Uint8Array()),{world,heap}=fixture,filesystem=moveFilesystem();
 const persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>1700000000000});
 const shell={field38:ansi('C:\\Petz'),field278:2,field518:{},field540:{},field550:0,flag2c:1,flag2d:1,field30:1,field2c8:null};
 const petReopenPathBuffer=heap.registerStaticStorage(new Uint8Array(BROWSER_PET_REOPEN_PATH_BYTES));
 Object.assign(world,filesystem.hostServices,persistence.hostServices,createBrowserUuidPlatform().hostServices,
  createBrowserCrtTime(heap,{now:()=>1700000000000}).hostServices,{
  getShell:()=>shell,getShlGlobals:()=>shell,getNativeRuntimeMemory:()=>heap,getNativeModulePathBuffer:()=>new Uint8Array(260),
  getBrowserPetReopenPathBuffer:()=>petReopenPathBuffer,
  getNativePetRegistryIdentityStackBytes:n=>new Uint8Array(n),
  global66a85c:null,global66a860:0,global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},
  getNativeNullSprite:()=>null,nextRandom:()=>0,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
 });
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();registry.constructDescriptors();registry.constructInfos();
 await persistence.save(createNativePetRegistryLoading(world,registry).loadTask());
 const owners=registry.infoRows().map(row=>row.fieldc);
 const roster=()=>registry.descriptorRows().slice(0,registry.descriptors.field4).map(row=>[row.field0,text(row.field2)]);
 function retire(){
  registry.destroyInfos();registry.destroyDescriptors();
  for(const info of owners)createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
  assert.equal(filesystem.diagnostics().openInputs,0);assert.equal(filesystem.diagnostics().openFiles,0);fixture.retire();
 }
 return {heap,world,shell,registry,roster,owners,filesystem,persistence,retire};
}

function configureAuthoredProfile({heap,world,registry}){
 const labels=heap.registerStaticStorage(new Uint8Array(16)),lifecycle={field34:0};
 heap.writePointer(labels,8,ansi('Newborn Infant Kitten Adult'));
 Object.assign(world,{
  global66a948:labels,getPetLifecycleGlobals:()=>lifecycle,getNativePetzProfileDialogStackBytes:n=>new Uint8Array(n),
  sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,
  getNativeCasePetDisplayName4db140:index=>registry.descriptorRows()[index].field102,
  getDlgItem:(_dialog,id)=>({id}),setWindowLongA:()=>0,setDlgItemTextA:()=>1,setFocus:()=>0,
  loadStringA(_module,id,out){const label={0x1b59:'%s the %s',0x1bdd:'Owner %s',0x1be4:'Female',0x1be5:'Male'}[id]??'';out.set(ansi(label));return label.length;},
 });
 initializeNativePetzProfileGlobals(world);
 return createNativePetzProfile(world);
}

test('an undated editor pet gets its adoption time on the first live import',async()=>{
 const filesystem=moveFilesystem(),now=1700000000;
 const store={loadFiles:async()=>[],commit:async request=>({...prior,...request})};
 const persistence=await createBrowserNativePetPersistence({store,filesystem,now:()=>now*1000});
 await persistence.importPet(FILE,authoredCurrentSave(TEST_PETS.maleCat));
 const f=setupAuthoredSave(new Uint8Array());
 try{
  Object.assign(f.world,filesystem.hostServices,persistence.hostServices,{
   getShlGlobals:()=>({field38:ansi('C:\\Petz')}),getNativeModulePathBuffer:()=>new Uint8Array(260),
  });
  assert.equal(createNativePetSaveFileLoading(f.world).load(ansi('\\Adopted Petz\\'+FILE),f.header,f.info,null,false),true);
  assert.equal(f.info.field5bbb4.field18,now);
  assert.equal(f.info.field5bbb4.field14,0);
 }finally{f.retire();}
});

test('Petz Profile recovers a missing adoption date from the first import and keeps it on a later copy',async()=>{
 const ctime=new Date(2022,5,7,12).getTime()/1000,mtime=ctime+86400;
 const open=(bytes,created)=>openAuthoredRoster({loadFiles:async()=>[{...prior,stat:{ctime:created,mtime},bytes}]});
 const live=await open(authoredCurrentSave(TEST_PETS.maleCat,{flags:1}),ctime);
 let saved;
 try{
  const {world,owners:[info]}=live,profile=configureAuthoredProfile(live),load=world.loadStringA;
  let details;
  world.loadStringA=(module,id,out,n)=>{
   const label={0x1bdd:'%s %s %s %s %s',0x1bdf:'Adopted:',0x1c02:'unknown'}[id];
   if(!label)return load(module,id,out,n);
   out.set(ansi(label));return label.length;
  };
  world.setDlgItemTextA=(_dialog,id,value)=>{if(id===0x4a1)details=text(value);return 1;};
  const show=()=>{profile.procedure({},0x110,0,0);return details;};
  assert.match(show(),/Adopted: June 7, 2022/);
  assert.equal(info.field5bbb4.field18,ctime);
  saved=createNativePetSaveFraming(world).frame(live.registry.descriptorRows()[0],info).bytes;
  info.field5bbb4.field18=0;
  assert.match(show(),/Adopted: unknown/);
 }finally{live.retire();}
 const copy=await open(saved,mtime);
 try{assert.equal(copy.owners[0].field5bbb4.field18,ctime);}
 finally{copy.retire();}
});

test('authored Petz Profile Return commits a unique Returned Petz path before erasing and reindexing',async()=>{
 const adopt='C:\\Petz\\Adopted Petz\\',returned='C:\\Petz\\Returned Petz\\';
 const subject=TEST_PETS.femaleCat,peer=TEST_PETS.maleCat,from=adopt+subject.name+'.pet',peerPath=adopt+peer.name+'.pet',to=returned+subject.name+'3.pet';
 const guid=seed=>Uint8Array.from({length:16},(_,index)=>seed+index);
 const file=(path,pet,id,seed,age)=>({path,id:`content-${seed}`,stat:{ctime:11,mtime:22},
  bytes:authoredCurrentSave(pet,{id,flags:1,guid:guid(seed),age})});
 const original=file(from,subject,3000,1,25),companion=file(peerPath,peer,3001,17,30);
 const occupied=[file(returned+subject.name+'.pet',subject,3100,33,31),file(returned+subject.name+'2.pet',subject,3101,49,32)];
 const stored=new Map([original,companion,...occupied].map(record=>[record.path,record]));
 let moveStarted,commitMove;
 const started=new Promise(resolve=>{moveStarted=resolve;});
 const store={
  loadFiles:async()=>[...stored.values()],
  async move(request){
   const wait=new Promise(resolve=>{commitMove=resolve;});moveStarted(request);await wait;
   assert.equal(stored.has(request.target),false);
   const prior=stored.get(request.source);assert.equal(prior.id,request.expectedId);
   const moved={...prior,path:request.target};stored.delete(request.source);stored.set(request.target,moved);return moved;
  },
 };
 const live=await openAuthoredRoster(store),{heap,world,shell,filesystem,persistence,registry}=live;
 assert.deepEqual(live.roster(),[[3000,subject.name],[3001,peer.name]]);
 const allocate=world.allocateNativePetConstruction,profile=configureAuthoredProfile(live);
 const monitor={field0:{},flag14:0,flag15:0},events=[];
 Object.assign(world,{
  global6597e4:monitor,getNativeCaseDestructionStackBytes:(_actor,n)=>new Uint8Array(n),
  global6658d0:heap.registerStaticStorage(new Uint8Array(0x2100)),global66a094:null,
  closeNativeIntroDialog401ef0:(_dialog,result)=>events.push(['close-profile',result]),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  resetEvent:event=>{assert.equal(event,monitor.field0);events.push(['hold',monitor.flag14]);return 1;},
  setEvent:event=>{assert.equal(event,monitor.field0);events.push(['resume',monitor.flag15]);return 1;},
  countNativeAdoptedPets47a460:()=>events.push(['adopted-count',registry.descriptors.field4]),
 });
 const suitcase=createNativeCaseConstruction(world).construct(allocate(0x43bc));
 const casePet=createNativeActorStorage(heap,allocate(0x4be4),'pet');
 createNativePetConstruction(casePet,world).construct(1);casePet.execution.field3694=3001;
 const links=createNativeReferenceLink(world);links.assign(suitcase.execution.field3da8,casePet);
 suitcase.execution.field3dbc=1;world.global66ab54=suitcase;

 const profileWindow={};
 const open=profile.runTask(0),opening=open.next();
 assert.deepEqual([opening.value.id,opening.value.param,opening.value.procedure],[0xb7,0,NATIVE_PETZ_PROFILE_DIALOG]);
 assert.equal(profile.procedure(profileWindow,0x110,0,opening.value.param),0);
 const command=answers=>persistence.save(profile.procedureTask(profileWindow,0x111,0x4f4,0),{
  resolveDialog(intent){
   assert.deepEqual([intent.id,intent.param,intent.procedure],[answers.shift(),0,NATIVE_RETURN_PET_DIALOG]);
   return answers.shift();
  },
 });
 assert.equal(await command([0xa1,1,0xa2,2]),1);
 assert.deepEqual(events,[]);assert.equal(filesystem.fileExists(from),true);assert.equal(suitcase.execution.field3dbc,1);

 const pending=command([0xa1,1,0xa2,1]);
 const move=await Promise.race([started,pending.then(()=>assert.fail('Return completed without a durable move'))]);
 try{
  assert.deepEqual(move,{source:from,target:to,expectedId:original.id});
  assert.deepEqual(events,[['hold',1]]);assert.equal(monitor.flag14,1);
  assert.deepEqual(live.roster(),[[3000,subject.name],[3001,peer.name]]);
  assert.equal(suitcase.execution.field3dbc,1);assert.equal(filesystem.fileExists(from),true);assert.equal(filesystem.fileExists(to),false);
 }finally{commitMove();}
 assert.equal(await pending,1);
 assert.deepEqual(events,[['hold',1],['resume',1],['adopted-count',1],['close-profile',0]]);
 assert.deepEqual([monitor.flag14,monitor.flag15],[0,1]);assert.equal(open.next(0).done,true);assert.equal(shell.field550,0);
 assert.equal(filesystem.fileExists(from),false);assert.deepEqual(filesystem.fileBytes(to),original.bytes);
 assert.deepEqual(live.roster(),[[3001,peer.name]]);assert.deepEqual(registry.infoRows().slice(0,1).map(row=>row.fieldc),[live.owners[1]]);
 assert.equal(suitcase.execution.field3da8.fieldc,casePet);assert.equal(suitcase.execution.field3dbc,0);

 const fresh=await openAuthoredRoster(store);
 assert.deepEqual(fresh.roster(),[[3001,peer.name]]);
 for(const record of occupied)assert.deepEqual(fresh.filesystem.fileBytes(record.path),record.bytes);
 assert.deepEqual(fresh.filesystem.fileBytes(to),original.bytes);
 assert.deepEqual(fresh.filesystem.fileBytes(peerPath),companion.bytes);
 fresh.retire();
 links.assign(suitcase.execution.field3da8,null);world.global66ab54=null;
 const deletion=createNativeActorDeletion(world);
 deletion.invoke(casePet,casePet.execution.field0,0,1);deletion.invoke(suitcase,suitcase.execution.field0,0,1);
 live.retire();
});

test('authored Petz Profile comments stay with each pet across roster switches and Save Petz',async()=>{
 const pets=[TEST_PETS.femaleCat,TEST_PETS.maleCat];
 const ids=[3000,3001],names=pets.map(pet=>pet.name+'.pet');
 const original=pets.map((pet,index)=>({
  path:'C:\\Petz\\Adopted Petz\\'+names[index],id:'original-'+index,stat:{ctime:11+index,mtime:22},
  bytes:authoredCurrentSave(pet,{id:ids[index],flags:1,age:25,guid:Uint8Array.from({length:16},(_,byte)=>index*16+byte+1)}),
 }));
 const stored=new Map(names.map((name,index)=>[name,original[index]]).reverse()),writes=[];
 const store={
  loadFiles:async()=>[...stored.values()],
  async commit({name,bytes,stat,expectedId}){
   const prior=stored.get(name);
   assert.equal(expectedId,prior.id);
   assert.deepEqual(stat,{ctime:prior.stat.ctime,mtime:1700000000});
   writes.push(name);
   const head={...prior,id:'saved-'+writes.length,stat,bytes:bytes.slice()};
   stored.set(name,head);return head;
  },
 };
 const comments=['Found a blue ball.\r\nLikes the basket.','Likes yarn.\r\nSleeps by the window.'];
 const expectedRoster=pets.map((pet,index)=>[ids[index],pet.name]);
 function commentDialog(live){
  const {world,shell}=live,profile=configureAuthoredProfile(live);
  let title='',comment='',result;
  Object.assign(world,{
   setDlgItemTextA(_dialog,id,value){
    if(id===0x49f||id===0x4a0){
     const display=text(nativeRuntimeMemoryFor(value)?.bytes(value)??value);
     if(id===0x49f)title=display;else comment=display;
    }
    return 1;
   },
   getDlgItemTextA(_dialog,id,out,max){
    assert.equal(id,0x4a0);assert.ok(comment.length<max);out.set(ansi(comment));return comment.length;
   },
   sendMessageA:(...args)=>profile.procedure(...args),
   invalidateRect:()=>1,
   closeNativeIntroDialog401ef0:(_dialog,response)=>{result=response;},
  });
  function open(index){
   const dialog={},task=profile.runTask(index),{value:intent}=task.next();
   assert.deepEqual([intent.id,intent.param,intent.procedure],[0xb7,index,NATIVE_PETZ_PROFILE_DIALOG]);
   assert.equal(profile.procedure(dialog,0x110,0,intent.param),0);
   const command=code=>assert.equal(profile.procedure(dialog,0x111,code,0),1);
   return {
    edit(value){comment=value;command((0x300<<16)|0x4a0);},
    select(id){command(id);},
    expect(index,value){assert.equal(title,pets[index].name+' the Fixture Shorthair');assert.equal(comment,value);},
    close(id,expected){
     result=undefined;command(id);assert.equal(result,expected);
     assert.equal(task.next(result).done,true);assert.equal(shell.field550,0);
    },
   };
  }
  return open;
 }

 const live=await openAuthoredRoster(store),{world,persistence}=live;
 try{
  assert.deepEqual(live.roster(),expectedRoster);
  const open=commentDialog(live);
  const cancel=open(0);cancel.expect(0,'');cancel.edit('Draft for the first pet');
  cancel.select(ids[1]);cancel.expect(1,'');cancel.edit('Draft for the second pet');
  cancel.select(ids[0]);cancel.expect(0,'Draft for the first pet');cancel.close(2,0);

  const approve=open(1);approve.expect(1,'');approve.select(ids[0]);approve.expect(0,'');
  approve.edit(comments[0]);approve.select(ids[1]);approve.edit(comments[1]);approve.close(1,1);
  const beforeSave=open(0);beforeSave.expect(0,comments[0]);beforeSave.select(ids[1]);
  beforeSave.expect(1,comments[1]);beforeSave.close(2,0);
  assert.deepEqual(writes,[]);
  for(const [index,name] of names.entries())assert.deepEqual(live.filesystem.fileBytes(stored.get(name).path),original[index].bytes);

  Object.assign(world,{
   getNativePetSavePreparationStackBytes:n=>new Uint8Array(n),getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
   resolveNativeShellPath479330:(name,destination)=>createNativeModuleLoading(world).resolve(name,destination),
   queryPerformanceCounter:createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter,
   global6587d0:0,
  });
  assert.deepEqual(await saveBrowserNativePets(world,persistence,{resolveRetry:(_intent,error)=>assert.fail(error??'unexpected retry')}),{saved:2,cancelled:0});
  assert.deepEqual(writes,names);
  for(const [index,name] of names.entries()){
   const saved=stored.get(name);
   assert.equal(inspectPetAppearance(saved.bytes).payloadChecksumVerified,true);
   assert.notDeepEqual(saved.bytes,original[index].bytes);
   assert.deepEqual(live.filesystem.fileBytes(saved.path),saved.bytes);
  }
 }finally{live.retire();}

 const fresh=await openAuthoredRoster(store);
 try{
  assert.deepEqual(fresh.roster(),expectedRoster);
  const reopened=commentDialog(fresh)(0);reopened.expect(0,comments[0]);
  reopened.select(ids[1]);reopened.expect(1,comments[1]);reopened.close(2,0);
  assert.deepEqual(writes,names);
 }finally{fresh.retire();}
});

test('authored Petz Profile Rename reopens an older long name and keeps the pet through save failure',async()=>{
 const pet={...TEST_PETS.femaleCat,name:'Stored '.repeat(33)+'Kitty'},renamed=ADOPTION_NAMES.secondAdopted;
 const owner='First Owner',updatedOwner='Second Owner',comment='Likes yarn.\r\nSleeps by the window.';
 const adopt='C:\\Petz\\Adopted Petz\\',oldPath=adopt+pet.name+'.pet',newPath=adopt+renamed+'.pet';
 assert.equal(oldPath.length,261);
 const guid=Uint8Array.from({length:16},(_,index)=>index+17);
 const original={path:oldPath,id:'pet-original',stat:{ctime:11,mtime:22},
  bytes:authoredCurrentSave(pet,{id:3001,flags:1,age:26,guid,owner,comment})};
 const companion={...prior,bytes:authoredCurrentSave(TEST_PETS.maleCat,{id:3000,flags:1,age:25})};
 const stored=new Map([companion,original].map(record=>[record.path,record])),operations=[];
 const quotaFailure=new DOMException('Test rename quota failure','QuotaExceededError');
 let failNextRename=true;
 const store={
  loadFiles:async()=>[...stored.values()],
  remove:()=>assert.fail('rename must have one durable operation'),
  commit:()=>assert.fail('rename must write under the source head compare-and-swap'),
  async rename({source,target,bytes,stat,expectedId}){
   assert.deepEqual([source,target,expectedId],[oldPath,newPath,original.id]);
   assert.equal(stored.has(target),false);assert.equal(stored.get(source),original);
   assert.deepEqual(stat,{ctime:original.stat.ctime,mtime:1700000000});
   operations.push(['rename',source,target]);
   if(failNextRename){failNextRename=false;throw quotaFailure;}
   const record={path:newPath,id:'renamed',bytes:bytes.slice(),stat};
   stored.delete(source);stored.set(target,record);return record;
  },
 };
 const live=await openAuthoredRoster(store),{heap,world,shell,persistence}=live;
 try{
  assert.deepEqual(live.roster(),[[3000,NAME],[3001,pet.name]]);
  const profile=configureAuthoredProfile(live),profileWindow={},namingWindow={};
  const naming=createNativeAdoptionDialogs(world),fields=new Map(),closed=new Map(),prompts=[],{t}=createBrowserI18n();
  const monitor={field0:{},flag14:0,flag15:0},events=[];
  const petInfo=live.owners[1],ancestry=petInfo.field5bbb4;
  const currentIdentity=()=>[petInfo.field5bbb8.field4,ancestry.field8,ancestry.field10];
  const originalIdentity=currentIdentity();
  initializeNativeAdoptionDialogGlobals(world,heap);
  shell.field240=new Uint8Array(0x100);shell.field240.set(ansi('Fallback Owner'));
  Object.assign(world,{
   getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
   queryPerformanceCounter:createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter,
   global6587d0:0,global66a338:null,global6597e4:monitor,
   resetEvent:event=>{assert.equal(event,monitor.field0);events.push(['hold',monitor.flag14]);return 1;},
   setEvent:event=>{assert.equal(event,monitor.field0);events.push(['resume',monitor.flag15]);return 1;},
   playNativeAdoptionDialogSound:()=>0,notifyNativeAdoptionDialogEvent4cefd0:()=>0,getWindowLongA:()=>0,
   getNativePetNameTooLongMessage:max=>t('petName.tooLong',{max}),
   resolveNativeMessageBox:async intent=>{prompts.push(intent.message);return 1;},
   sendMessageA:()=>1,
   setDlgItemTextA(h,id,value){if(h===namingWindow)fields.set(id,text(value));return 1;},
   getDlgItemTextA(h,id,buffer,max){
    assert.equal(h,namingWindow);const value=fields.get(id);assert.ok(value.length<max);
    buffer.set(ansi(value));return value.length;
   },
   closeNativeIntroDialog401ef0:(h,result)=>closed.set(h,result),
  });
  const task=profile.runTask(1),{value:intent}=task.next();
  assert.deepEqual([intent.id,intent.param,intent.procedure],[0xb7,1,NATIVE_PETZ_PROFILE_DIALOG]);
  assert.equal(profile.procedure(profileWindow,0x110,0,intent.param),0);
  const rename=(button,{checkOverlong=false,resolveRetry=(_intent,error)=>assert.fail(error??'unexpected retry')}={})=>persistence.save(profile.procedureTask(profileWindow,0x111,0x523,0),{
   async resolveDialog(dialog){
    assert.deepEqual([dialog.id,dialog.param,dialog.procedure],[0xa0,2,NATIVE_ADOPTION_DIALOGS.name]);
    assert.equal(shell.field550,2);
    fields.set(0x454,'Rename Your Pet %s %s');closed.delete(namingWindow);
    assert.equal(naming.nameProcedure(namingWindow,0x110,0,dialog.param),1);
    assert.deepEqual([fields.get(0x454),fields.get(0x44e),fields.get(0x44f)],['Rename Your Pet Female Fixture Shorthair',pet.name,owner]);
    if(checkOverlong){
     fields.set(0x44e,'z'.repeat(235));
     assert.equal(await naming.resolve(dialog.procedure).procedureAsync(namingWindow,0x111,1,0),1);
     assert.deepEqual(prompts,['Choose a pet name with at most 234 characters.']);
     assert.equal(closed.has(namingWindow),false);
     assert.deepEqual(live.roster(),[[3000,NAME],[3001,pet.name]]);
     assert.deepEqual(live.filesystem.fileBytes(oldPath),original.bytes);
     assert.deepEqual(operations,[]);
    }
    fields.set(0x44e,renamed+'  ');fields.set(0x44f,updatedOwner);
    assert.equal(naming.nameProcedure(namingWindow,0x111,button,0),1);
    return closed.get(namingWindow);
   },
   resolveRetry,
  });

  assert.equal(await rename(2,{checkOverlong:true}),1);
  assert.deepEqual(operations,[]);assert.equal(shell.field550,1);
  assert.deepEqual(live.roster(),[[3000,NAME],[3001,pet.name]]);
  assert.deepEqual(live.filesystem.fileBytes(oldPath),original.bytes);
  assert.equal(live.filesystem.fileExists(newPath),false);

  assert.equal(await rename(1,{resolveRetry(failed,error){
   assert.equal(error,quotaFailure);assert.equal(failed.kind,'retry-dialog');
   assert.equal(shell.field550,2);assert.equal(monitor.flag14,1);
   assert.deepEqual(live.filesystem.fileBytes(oldPath),original.bytes);
   assert.equal(live.filesystem.fileExists(newPath),false);
   return 2;
  }}),1);
  assert.deepEqual(operations,[['rename',oldPath,newPath]]);
  assert.equal(shell.field550,1);assert.equal(text(shell.field240),'Fallback Owner');
  assert.deepEqual(events,[['hold',1],['resume',0]]);
  assert.deepEqual([monitor.flag14,monitor.flag15],[0,0]);
  assert.deepEqual(live.roster(),[[3000,NAME],[3001,pet.name]]);
  for(const [index,pointer] of currentIdentity().entries())assert.equal(pointer,originalIdentity[index]);
  const preserved=await openAuthoredRoster(store);
  try{
   assert.deepEqual(preserved.roster(),[[3000,NAME],[3001,pet.name]]);
   assert.deepEqual(preserved.filesystem.fileBytes(oldPath),original.bytes);
   assert.equal(preserved.filesystem.fileExists(newPath),false);
  }finally{preserved.retire();}

  assert.equal(await rename(1),1);
  assert.deepEqual(operations,[['rename',oldPath,newPath],['rename',oldPath,newPath]]);
  assert.deepEqual(events,[['hold',1],['resume',0],['hold',1],['resume',1]]);
  assert.deepEqual([monitor.flag14,monitor.flag15],[0,1]);
  assert.equal(shell.field550,1);assert.equal(text(shell.field240),updatedOwner);
  assert.deepEqual(live.roster(),[[3000,NAME],[3001,renamed]]);
  assert.equal(live.filesystem.fileExists(oldPath),false);
  const saved=stored.get(newPath).bytes,appearance=inspectPetAppearance(saved);
  assert.equal(appearance.payloadChecksumVerified,true);assert.equal(appearance.name,renamed);
  assert.equal(appearance.characterId,3001);
  assert.deepEqual(live.filesystem.fileBytes(newPath),saved);
  assert.equal(profile.procedure(profileWindow,0x111,2,0),1);
  assert.equal(task.next(closed.get(profileWindow)).done,true);assert.equal(shell.field550,0);
 }finally{live.retire();}

 const fresh=await openAuthoredRoster(store);
 try{
  const roster=fresh.roster();
  assert.deepEqual(new Map(roster),new Map([[3000,NAME],[3001,renamed]]));
  const info=fresh.owners[roster.findIndex(([id])=>id===3001)],ancestry=info.field5bbb4;
  const identity=value=>text(fresh.heap.bytes(value));
  assert.deepEqual([identity(info.field5bbb8.field4),identity(ancestry.field8),identity(ancestry.field10),
   identity(info.field5bbbc.field4)],[updatedOwner,renamed,updatedOwner,comment]);
  assert.deepEqual(ancestry.field1c,guid);
  assert.equal(fresh.filesystem.fileExists(oldPath),false);
  assert.deepEqual(fresh.filesystem.fileBytes(companion.path),companion.bytes);
  assert.equal(operations.length,2);
 }finally{fresh.retire();}
});

test('authored custom-breed save stays adopted and enters the Case when its breed returns',async()=>{
 const breed='Archive Shorthair',container='Catz/'+breed+'.cat',breedPath='\\Resource\\'+container.replaceAll('/','\\');
 const guid=Uint8Array.from({length:16},(_,index)=>index+33),comment='Waiting in the Case.';
 const saved={...prior,bytes:authoredCurrentSave(TEST_PETS.maleCat,{breed,flags:1,age:23,guid,comment})};
 const expectedBytes=saved.bytes.slice(),roster=[[3000,NAME]],noop=()=>{};
 const store={
  loadFiles:async()=>[saved],
  commit:()=>assert.fail('selecting the saved pet must not rewrite its file'),
  remove:()=>assert.fail('the saved pet must stay in Adopted Petz'),
  move:()=>assert.fail('a current-format save must not be quarantined for its missing breed'),
 };
 function setupCase(live){
  const {heap,world,shell}=live;
  Object.assign(shell,{flag2b:0,flagc:0,flagd:0,flage:0,field368:240});
  Object.assign(world,{
   getNativeCasePetAdmissionStackBytes:n=>new Uint8Array(n),
   getNativeCaseDestructionStackBytes:(_actor,n)=>new Uint8Array(n),getPettingScene:()=>null,
   getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getNativeApplicationGlobals:()=>null,
   global66a094:null,global66a5a0:0,
   global6658d0:heap.registerStaticStorage(new Uint8Array(0x2100)),
   resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  });
  initializeNativeErrorMessageGlobals(world,heap);
  const suitcase=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
  suitcase.execution.field3dc0=1;
  const admission=createNativeCasePetAdmission(world),deletion=createNativeActorDeletion(world);
  return {suitcase,admission,deletion};
 }

 const missing=await openAuthoredRoster(store);
 try{
  const {world,shell,registry,persistence}=missing,{suitcase,admission,deletion}=setupCase(missing);
  const diagnostics=[],dialogs=[];
  Object.assign(world,{
   reportNativeDownloadNotFound:(code,path,selector)=>diagnostics.push([code,text(path),selector]),
   loadLibraryA:()=>assert.fail('a missing catalog row has no module to load'),
   loadStringA(_module,id,out){
    const label={0x159a:'Petz 5',0x159b:'',0x160c:'Missing breed file %s for %s.'}[id];
    assert.notEqual(label,undefined);out.set(ansi(label));return label.length;
   },
  });
  assert.deepEqual(missing.roster(),roster);
  assert.equal(text(registry.descriptorRows()[0].field202),breedPath);
  assert.equal(await persistence.save(admission.admitTask(suitcase,3000,0,1,0),{
   resolveMessageBox(intent){dialogs.push([text(intent.title),text(intent.message)]);return 1;},
  }),false);
  assert.deepEqual(diagnostics,[[0x640ac4,breedPath,0]]);
  assert.deepEqual(dialogs,[['Petz 5','Missing breed file C:\\Petz'+breedPath+' for '+NAME+'.']]);
  assert.equal(world.global6696c4,0x2d);assert.equal(shell.field550,0);
  assert.equal(suitcase.execution.field3da8.fieldc,null);
  assert.deepEqual(missing.roster(),roster);
  assert.deepEqual(missing.filesystem.fileBytes(saved.path),expectedBytes);
  deletion.invoke(suitcase,suitcase.execution.field0,0,1);
 }finally{missing.retire();}

 const restored=await openAuthoredRoster(store);
 try{
  const {world,heap,shell,registry,persistence}=restored,{suitcase,admission,deletion}=setupCase(restored);
  const info=restored.owners[0],moduleRegistry=createNativeResourceModuleRegistry();
  const lnz=ansi('[Default Scales]\r\n101\r\n122\r\n');
  const digest=createHash('sha256').update(lnz).digest('hex');
  const parent=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Calico.cat');
  // The shipped-code admission proof belongs to the installation comparison.
  // Here the authored LNZ bytes sit at the already-verified child boundary.
  const [module]=registerNativeResourceModules(moduleRegistry,[{
   module:{container,size:lnz.length,sha256:digest},
   resources:[{metadata:{type:'LNZ',name:'CA',language:'1033',offset:0,size:lnz.length,sha256:digest},bytes:lnz}],
  }]);
  await assert.rejects(createNativeBreedConstruction(module,lnz,heap,world),/verified shipped breed module/);
  admitNativeBreedChild(digest,parent.sha256);
  const factory=await createNativeBreedConstruction(module,lnz,heap,world);
  const platform=createNativeBreedModulePlatform({moduleRegistry,resourceRoot:'C:\\Petz\\Resource',world,
   breeds:[{provider:{modules:[module],moduleRegistry},factory}]});
  const moduleHost=moduleRegistry.hostServices,catalog=heap.registerStaticStorage(new Uint8Array(0x430));
  copyNativeLoadInfoBytes(catalog,registry.descriptorRows()[0],0x430);
  const library=createNativeResourceLibrary(world),banners=[],usedLnz=[];
  Object.assign(world,platform.hostServices,{
   global66a598:catalog,global66a59c:1,global66a5a0:1,
   updateInitGasGuage:noop,queueNativeResourceLibraryModule:platform.hostServices.freeLibrary,
   getRawMemoryLibrary:library.clone,getRawMemoryLibraryHandles:library.handles,deleteRawMemoryLibrary:library.deleteLibrary,
   getScriptCallbackGlobals:()=>shell,getAlpoInitializationRegistry:()=>({count:0}),
   initPetStartupHost:noop,loadPetStateNames:noop,initPetScriptSprite:noop,setPetUtilitySprites:noop,setFudgerValues:noop,
   loadPetStartupScripts:noop,adjustPetLnzGeometry:noop,loadPetStartupBiorhythms:noop,newPetStartupGlobalState:noop,
   updatePetStartupLinez:noop,petStartupKnowsSprite:()=>true,getPetStartupCursorSprite:()=>null,isPetStartupShelfHere:()=>false,
   initPetStartupDramaManager:noop,computePetStartupMatchmakerID:()=>1000,addPetStartupAlpo:noop,addPetUpdateAccessory:noop,newState:noop,
   reportNativeDownloadNotFound:()=>assert.fail('the refreshed catalog has the authored breed'),
   setBaseVariables(actor,path){
    assert.equal(actor.execution.field4b64,info);
    const handle=moduleHost.findResource(module,'CA','LNZ'),lease=moduleHost.loadResource(module,handle);
    try{assert.deepEqual(moduleHost.lockResource(lease),lnz);usedLnz.push(path);}
    finally{moduleHost.freeResource(lease);}
   },
   loadNativeBreedBanner(actor,_receiver,_table,path){
    assert.equal(actor.execution.field4b64,info);banners.push(path);
   },
  });
  for(const name of ['initializeNativeBreedNormal','isAlpoInitializationPet','getAlpoInitializationId','getPetLnzBreedIndex'])world[name]=factory.hostServices[name];
  assert.deepEqual(restored.roster(),roster);
  assert.equal(await persistence.save(admission.admitTask(suitcase,3000,0,1,0)),true);
  const actor=suitcase.execution.field3da8.fieldc;
  assert.equal(actor.execution.field0.module,module);assert.equal(actor.execution.field3694,3000);
  assert.equal(actor.execution.field4b64,info);assert.equal(actor.execution.field3e44,23);
  assert.deepEqual(info.field5bbb4.field1c,guid);
  assert.equal(text(info.field5bbbc.field4),comment);
  assert.deepEqual(usedLnz,['\\ptzfiles\\cat\\ca\\ca.lnz']);
  assert.deepEqual(banners,['\\Ptzfiles\\cat\\ca\\BEvent_cat_ca.txt']);
  assert.deepEqual(restored.filesystem.fileBytes(saved.path),expectedBytes);
  assert.equal(nativeResourceModuleReferences(moduleRegistry,module),1);
  shell.flag2c=0;
  deletion.invoke(actor,actor.execution.field0,0,1);
  deletion.invoke(suitcase,suitcase.execution.field0,0,1);
  assert.equal(nativeResourceModuleReferences(moduleRegistry,module),0);
 }finally{restored.retire();}
});

test('mounted pet files reach both Pick a Pet menus in NTFS filename order with full labels and original command IDs',async t=>{
 const prefix='x'.repeat(224),name=prefix+' the token',breed='B'.repeat(85)+'X',peerBreed='token the '+'B'.repeat(85)+'Y';
 const pet={...TEST_PETS.maleCat,name},peer={...TEST_PETS.femaleCat,name:prefix};
 const longLabel=name+' the '+breed,peerLabel=peer.name+' the '+peerBreed;
 assert.equal(name.length,234);assert.equal(peerBreed.length,96);
 assert.equal(longLabel.slice(0,255),peerLabel.slice(0,255));assert.notEqual(longLabel,peerLabel);
 const firstComment='First pet comment',secondComment='Second pet comment';
 const files=[
  {...prior,path:'C:\\Petz\\Adopted Petz\\'+name+'.pet',
   bytes:authoredCurrentSave(pet,{breed,flags:1,id:3000,comment:firstComment})},
  {...prior,path:'C:\\Petz\\Adopted Petz\\'+peer.name+'.pet',id:'peer',
   bytes:authoredCurrentSave(peer,{breed:peerBreed,flags:1,id:3001,comment:secondComment,guid:Uint8Array.from({length:16},(_,i)=>i+33)})},
 ];
 const live=await openAuthoredRoster({
  // The shorter stem mounts first. NTFS compares the full filename: the
  // longer stem's space precedes the shorter stem's extension separator.
  loadFiles:async()=>[files[1],files[0]],commit:()=>assert.fail('a menu must never save or edit the roster'),
 });
 let retireMenus=()=>{};
 t.after(()=>{
  try{retireMenus();}
  finally{live.retire();}
 });
 {
  const {world,heap,shell,owners}=live,api=configureAuthoredProfile(live);
  assert.deepEqual(live.roster(),[[3000,name],[3001,peer.name]]);
  const browserMenus=createBrowserMenuPlatform(),labels=[],captured=[],profileWindow={},profileText=new Map();
  const {insertMenuItemA}=browserMenus.hostServices;
  const before=heap.bytes(world.global66aa00).slice();
  const originalLoadString=world.loadStringA;
  const icon={icon:'fixture'};
  shell.field75c=null;
  Object.assign(world,browserMenus.hostServices,{
   browserFullPetLabels:true,
   getNativeCasePetPopupStackBytes:n=>new Uint8Array(n),
   getNativeCaseDestructionStackBytes:(_actor,n)=>new Uint8Array(n),
   global6658d0:heap.registerStaticStorage(new Uint8Array(0x2100)),global66a094:null,
   resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
   getNativeCasePetThreshold4db3b0:info=>Number(info===owners[0]),selectNativeCasePetIcon4d70a0:()=>icon,
   translateNativeCasePetLabel47b0a0:()=>0,clientToScreen:()=>1,getWindowRect:()=>1,
   loadStringA(module,id,out){
    if(id===0x1b5f){out.set(ansi(' and child'));return 10;}
    if(id===0x1bdd){const format='Owner %s\r\nBreed %s';out.set(ansi(format));return format.length;}
    return originalLoadString(module,id,out);
   },
   insertMenuItemA(menu,item,byPosition,raw){
    const row=new DataView(raw.buffer,raw.byteOffset,44);
    labels.push(row.getUint32(40,true));
    return insertMenuItemA(menu,item,byPosition,raw);
   },
   queueNativeCaseNotice406280(_queue,row){captured.push(heap.readPointer(row,4));return 0;},
   sendMessageA(target,message,wParam,lParam){
    if(target===profileWindow){assert.equal(message,0x110);return api.procedure(target,message,wParam,lParam);}
    assert.deepEqual([target.id,message],[0x4a2,0xf2]);return 1;
   },
   setDlgItemTextA(_dialog,id,value){profileText.set(id,text(nativeRuntimeMemoryFor(value)?.bytes(value)??value));return 1;},
   invalidateRect:()=>1,
   showNativeBrowserPopup407cc0(_window,menu){captured.push(menu);return 0;},
  });
  const suitcase=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
  retireMenus=()=>{
   if(shell.field75c!==null)browserMenus.hostServices.destroyMenu(shell.field75c);
   shell.field75c=null;
   createNativeActorDeletion(world).invoke(suitcase,suitcase.execution.field0,0,1);
  };
  function assertMenu(menu){
   assert.deepEqual(browserMenus.items(menu).map(({id,state,text,data,uncheckedBitmap})=>[id,state,text,data,uncheckedBitmap]),[
    [3000,0,longLabel,5,icon],
    [3001,0,peerLabel,6,icon],
   ]);
   assert.equal(heap.stackDiagnostics().frames,0);
   assert.deepEqual(heap.bytes(world.global66aa00),before);
  }
  createNativeCasePetPopup(world).show(suitcase,0);
  assertMenu(captured[0]);
  assert.equal(api.procedure(profileWindow,0x111,0x4a2,{id:0x4a2}),1);
  assertMenu(captured[1]);
  const rows=browserMenus.items(captured[1]);
  const listedBreeds=[breed,peerBreed];
  for(const [index,comment] of [firstComment,secondComment].entries()){
   const picked=rows[index];
   assert.equal(api.procedure(profileWindow,0x111,picked.id,0),1);
   assert.equal(world.global658a94,index);
   assert.equal(profileText.get(0x49f),picked.text);
   assert.equal(profileText.get(0x4a0),comment);
   assert.equal(profileText.get(0x4a1),'Owner \r\nBreed '+listedBreeds[index]);
  }
  assert.deepEqual(labels,[longLabel.length,peerLabel.length,longLabel.length,peerLabel.length]);
  assert.equal(browserMenus.diagnostics().menus,1);
 }
});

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
