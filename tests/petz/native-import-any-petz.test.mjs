import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals,NATIVE_IMPORT_PETZ_DIALOGS,NATIVE_IMPORT_FIND_FILES_TABLE,NATIVE_IMPORT_PETZ_4_COMMAND,NATIVE_IMPORT_AUTO_SEARCH_CONTROL} from '../../web/petz/native-import-any-petz.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {browserOpenFileFilter} from '../../web/petz/browser-open-file-picker.js';
import {prepareLocalPetImportFiles} from '../../web/petz/browser-local-pet-upload.js';
import {createBrowserLocalFilesPets} from '../../web/petz/browser-local-files-pets.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {ExportTargetError,exportTargetFile,savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetEatFood} from '../../web/petz/native-pet-eat-food.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {authoredCurrentSave,setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {TEST_PETS,LEGACY_NAMES} from './test-pets.js';
// ImportAnyPetz 4c4ed0, its importers 4c46e0/4c4b70, the dialog procedures
// 4c3590/4c3770/4c5bb0/4c5d80/410f80 and the 0x4e46/0x4e47 arms (404b4b/404c05)
// over a scripted platform. Strings are the original string table's texts.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const STRINGS={0x1c0b:"The file:  '%s' is not a valid Petz 3 file.",0x1bc6:'Nothing Found',0x1bcc:'Put Petz Away',0x1bfb:'You must put away all Petz before importing any previous Petz.',0x1bbf:'Import Error',0x1bfc:'*.pet',0x1bfd:'Petz II Files@*.pet@@',0x1bfe:'Petz 5 did not find any Petz from Petz II on this computer.  Would you like to try searching yourself?',0x1c09:'Petz 3 Files@*.pet@@',0x1c0a:'Petz 5 did not find any Petz from Petz 3 on this computer.  Would you like to try searching yourself?',0x1c02:'unknown',0x1c03:'Please wait while your Petz is imported ...',0x1c04:'Please wait while your %d Petz are imported ...',0x1bff:"The file:  '%s' is not a valid Petz II file.",0x1c06:"You cannot import the file '%s' because you do not have the breed file (.CAT or .DOG file) that matches this Petz.",0x1c00:"You are trying to import a %s pet file, but you are running %s.\r\nSince that Petz won't work in this program, it will be skipped."};
// A Petz II cat, named by the role petzII (or the name given); a Petz 3 or Petz 4 pet's record names the test doe.
const PETZ2=LEGACY_NAMES.petzII,PETZ4=TEST_PETS.doe.name;
function legacy(name=PETZ2){const b=new Uint8Array(0x84e4),d=new DataView(b.buffer);b.set(ansi(name),2);b.set(ansi('Calico'),0x102);d.setInt16(0,3010,true);d.setInt32(0x314,0x19,true);d.setInt32(0x318,0x4d3,true);for(let i=0x320;i<b.length;i++)b[i]=(i*13+5)&255;d.setUint16(0x31c,b.subarray(0,800).reduce((a,v)=>a+v,0)&65535,true);return b;}
function fixture({owner='Owner',species=2,files=[],scene={field114:0},root='C:\\Petz5',allocateBytes=n=>new Uint8Array(n).fill(0xa5)}={}){
 const heap=createNativeRuntimeMemory({allocateBytes});
 const fs=createBrowserRuntimeFilesystem({files,directories:[root,root+'\\Adopted Petz','C:\\Uploads'],currentDirectory:root});
 const shell={field38:ansi(root),field518:{exe:true},field540:{main:true},field550:0,field278:species,flag2b:0},dlg={field34:0,flag168:1},events=[];
 shell.field240=new Uint8Array(0x100);shell.field240.set(ansi(owner));
 const world={...heap.hostServices,...fs.hostServices,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeRuntimeMemory:()=>heap,getNativeShellGlobalStorage:()=>({global668a84:null}),
  getNativeSmartMessageBoxStackBytes:(_,n)=>new Uint8Array(n),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getNativeAdoptedFileMoveStackBytes:n=>new Uint8Array(n),getNativePetSaveStackBytes:n=>new Uint8Array(n),
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??'';out.set(ansi(s.slice(0,n-1)));return s.length;},sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,
  stricmp:(a,b)=>{const t=x=>(typeof x==='string'?x:text(x)).toLowerCase();return t(a)<t(b)?-1:t(a)>t(b)?1:0;},isWindowVisible:()=>1,
  closeNativeIntroDialog401ef0:(h,r)=>{events.push(['end',r]);return 1;},invokeNativeIntroHelp40a080:q=>events.push(['help',q]),
  createDialogParamA:(m,id,parent,proc,param)=>{const h={dialog:id};events.push(['create',id,parent,proc,param]);return h;},showWindow:(h,c)=>{events.push(['show',h.dialog,c]);return 1;},updateWindow:h=>{events.push(['update',h.dialog]);return 1;},destroyWindow:h=>{events.push(['destroy',h.dialog]);return 1;},
  setDlgItemTextA:(h,id,v)=>{events.push(['text',h.dialog,id,text(v)]);return 1;},resetEvent:e=>events.push(['reset',e]),setEvent:e=>events.push(['set',e]),
  global6587d0:0,global6587ec:0,global6587ed:0,global6597e4:null,global66a820:scene,global663238:{cursor:true},global659424:heap.registerStaticStorage(new Uint8Array(0x100))};
 initializeNativeImportAnyPetzGlobals(world);
 return{heap,fs,shell,dlg,events,world,api:createNativeImportAnyPetz(world)};
}
async function authoredImportFixture(root,files,breed){
 const f=fixture({root,allocateBytes:n=>new Uint8Array(n),files});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:async()=>assert.fail('copy must wait for a native rescan before committing')},filesystem:f.fs,now:()=>1700000000000});
 const catalog=f.heap.registerStaticStorage(new Uint8Array(0x430));
 catalog.set(ansi(breed),0x102);
 Object.assign(f.world,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(f.world).hostServices,persistence.hostServices,{
  getNativeModulePathBuffer:()=>new Uint8Array(260),global66aa28:0xacb0003,global66a598:catalog,global66a59c:1,
  nextUnixTime:()=>1700000000,nextMilliseconds:()=>0,
 });
 return {...f,persistence};
}
// Drives a task: each intent goes to answer(intent) which returns the resumed value.
function drive(task,answer){let result=runNativeTask(task);if(!isNativeTaskContinuation(result))return result;const it=claimNativeTaskContinuation(result);let step=it.next();while(!step.done)step=it.next(answer(step.value));return step.value;}
const box=(intent,expected,answer)=>{assert.equal(intent.kind,'message-box');assert.equal(text(intent.title),expected[0]);assert.equal(text(intent.message),expected[1]);assert.equal(intent.flags,expected[2]);return answer;};

test('a pet in the scene is warning 0x1bfb "Put Petz Away" before any dialog; nothing else runs',()=>{
 const f=fixture({scene:{field114:1,field10c:0,field110:[{execution:{field0:{address:0x5b7e28},flag1c8:0,field3430:{flag8:0}}}]}}),seen=[];
 assert.equal(drive(f.api.importTask(3,0),i=>{seen.push(i.kind);return box(i,['Put Petz Away','You must put away all Petz before importing any previous Petz.',0x30],1);}),0);
 assert.deepEqual(seen,['message-box']);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('dialog 168 Cancel (3) returns 0 with Shell +550 balanced; its procedure fills the type name and maps every button',()=>{
 const f=fixture(),intents=[];
 assert.equal(drive(f.api.importTask(3,0),i=>{intents.push(i);return 3;}),0);
 assert.equal(intents.length,1);assert.deepEqual({...intents[0],param:intents[0].param},{kind:'dialog',module:f.shell.field518,id:0xa8,parent:f.shell.field540,procedure:NATIVE_IMPORT_PETZ_DIALOGS.choice,param:3});
 assert.equal(f.dlg.field34,1);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 // 4c3590 WM_INITDIALOG: hidden statics 0x46f/0x470/0x472/0x51e name the type in 0x469, 0x46a and 0x491; the network box starts checked.
 const texts=new Map([[0x51e,'Petz 3'],[0x472,'Petz II'],[0x469,'Press "Auto Search" to have Petz 5 search all your hard disks for previous versions of %s.'],[0x46a,'You will be asked to confirm before each %s from the previous version is imported into Petz 5.'],[0x491,"Here's how to import your %s into Petz 5:"]]),checked=[];
 Object.assign(f.world,{getDlgItemTextA:(_h,id,out,n)=>{const s=texts.get(id).slice(0,n-1);out.set(ansi(s));return s.length;},setDlgItemTextA:(_h,id,v)=>{texts.set(id,text(v));return 1;},checkDlgButton:(_h,id,s)=>{checked.push([id,s]);return 1;},isDlgButtonChecked:()=>checked.at(-1)[1]});
 const {procedure}=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.choice),h={dialog:168};
 assert.equal(procedure(h,0x110,0,3),1);assert.equal(texts.get(0x469),'Press "Auto Search" to have Petz 5 search all your hard disks for previous versions of Petz 3.');assert.equal(texts.get(0x491),"Here's how to import your Petz 3 into Petz 5:");assert.deepEqual(checked,[[0x46e,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.events.length=0;for(const id of[1,0x471,2,9])assert.equal(procedure(h,0x111,id,0),0);checked.push([0x46e,0]);procedure(h,0x111,1,0);
 assert.deepEqual(f.events,[['end',1],['end',2],['end',3],['help',0],['end',0]]);
 const progress=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.progress).procedure;assert.equal(progress(h,0x111,1,0),0);assert.equal(f.world.global66a680,0);assert.equal(progress(h,0x111,0x10002,0),0);assert.equal(f.world.global66a680,1);
});
test('Auto Search lists fixed drive C only, shows Progress 169 and ends with MB_OK "Nothing Found", which cannot re-run the import',()=>{
 for(const answer of [0,1]){ //Auto Search with and without network drives
  const f=fixture(),seen=[];let calls=0;f.world.chdrive=d=>{calls++;return f.fs.hostServices.chdrive(d);};
  assert.equal(drive(f.api.importTask(2,0),i=>{seen.push(i);return i.kind==='dialog'?answer:box(i,['Nothing Found','Petz 5 did not find any Petz from Petz II on this computer.  Would you like to try searching yourself?',0],1);}),0);
  assert.deepEqual(seen.map(i=>i.kind),['dialog','message-box']);assert.equal(calls,25);assert.equal(f.shell.field550,0);assert.equal(f.world.global66a6c8,null);
  assert.deepEqual(f.events.filter(e=>e[0]!=='end'),[['create',0xa9,f.shell.field540,NATIVE_IMPORT_PETZ_DIALOGS.progress,0],['show',0xa9,5],['update',0xa9],['text',0xa9,0x472,'c:\\'],['update',0xa9],['destroy',0xa9]]);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 // An IDYES (6) would run ImportAnyPetz(type, true): the Manual Search directly.
 const f=fixture(),seen=[];drive(f.api.importTask(3,0),i=>{seen.push(i.kind);return i.kind==='dialog'?1:i.kind==='message-box'?6:null;});assert.deepEqual(seen,['dialog','message-box','open-file']);
});
test('Manual Search is GetOpenFileNameA with the Petz 3 filter and Flags 0x1000; Cancel imports nothing',()=>{
 const f=fixture(),seen=[];
 assert.equal(drive(f.api.importTask(3,0),i=>{seen.push(i);return i.kind==='dialog'?2:null;}),0);
 assert.deepEqual(seen[1],{kind:'open-file',title:null,initialDirectory:null,initialFile:'*.pet',filter:'Petz 3 Files\0*.pet\0\0',flags:0x1000,maxFile:0x200,maxFileTitle:0x200});
 assert.deepEqual(browserOpenFileFilter(seen[1].filter),{rows:[{label:'Petz 3 Files',patterns:['*.pet']}],accept:'.pet'});
 assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Petz 4... (port command 61101) is the Petz 3 import without dialog 168: its picker says Petz 4, and Cancel imports nothing',()=>{
 const f=fixture(),seen=[];assert.equal(NATIVE_IMPORT_PETZ_4_COMMAND,61101);
 assert.equal(drive(f.api.command(61101),i=>{seen.push(i);return null;}),1);
 assert.deepEqual(seen,[{kind:'open-file',title:null,initialDirectory:null,initialFile:'*.pet',filter:'Petz 4 Files\0*.pet\0\0',flags:0x1000,maxFile:0x200,maxFileTitle:0x200}]);
 assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a row sent with its file already chosen (the Petz folder of File > Local Files: world.nativeImportFileChosen) runs forced: no dialog 168, its file question first',()=>{
 for(const id of [0x4e44,0x4e45,0x4e46,0x4e47]){
  const f=fixture(),seen=[];f.world.nativeImportFileChosen=()=>true;
  assert.equal(drive(f.api.command(id),i=>{seen.push(i.kind);return null;}),1);assert.deepEqual(seen,['open-file'],String(id));
  assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
  const plain=fixture(),kinds=[];plain.world.nativeImportFileChosen=()=>false;drive(plain.api.command(id),i=>{kinds.push(i.kind);return i.kind==='dialog'?3:null;});assert.deepEqual(kinds,['dialog'],'without a chosen file the row keeps dialog 168');
 }
});
test('a file the Petz 4 row cannot read says "not a valid Petz 4 file"; the Petz 3 row keeps its own original text',()=>{
 for(const [id,prior,product] of [[61101,[],'Petz 4'],[0x4e47,['dialog'],'Petz 3']]){
  const f=fixture({files:[{path:'C:\\Uploads\\X.pet',bytes:new Uint8Array(16)}]}),kinds=[];
  Object.assign(f.world,{getNativeModulePathBuffer:()=>new Uint8Array(260),constructNativePetSaveFileInput:()=>({fileDescriptor:-1}),destroyNativePetSaveFileInput:()=>{},getNativePetSaveFileOpenProtection:()=>0});
  assert.equal(drive(f.api.command(id),i=>{kinds.push(i.kind);if(i.kind==='dialog')return 2;if(i.kind==='open-file')return 'C:\\Uploads\\X.pet';return box(i,['Import Error',`The file:  'C:\\Uploads\\X.pet' is not a valid ${product} file.`,0x10],1);}),1);
  assert.deepEqual(kinds,[...prior,'open-file','message-box']);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('authored edited Petz 4 download imports beside the original and reloads in the current format',async()=>{
 const pet=TEST_PETS.maleCat,breed='Calico',name=pet.name+'.pet',source=`C:\\Uploads\\${name}`,root='C:\\Petz';
 const adopted=root+'\\Adopted Petz\\',original=adopted+name,copy=adopted+pet.name+'1.pet';
 const current=authoredCurrentSave(pet,{breed}),before=current.slice(),initial=inspectPetAppearance(current);
 const definitions={adult:'[Default Scales]\r\n161\r\n183\r\n; adult café\r\n',juvenile:'[Default Scales]\r\n5\r\n7\r\n'};
 const edited=replacePetLnz(current,Object.entries(definitions).map(([stage,replacement])=>{
  const {offset,byteLength}=initial.appearance[stage];
  return {stage,before:current.slice(offset,offset+byteLength),after:Uint8Array.from(replacement,c=>c.charCodeAt(0))};
 }));
 assert.deepEqual(current,before);
 const {bytes,lost}=savedPetForPetz4(edited);
 assert.deepEqual(lost,['scores']);
 const f=await authoredImportFixture(root,[{path:source,bytes},{path:original,bytes:current}],breed);
 const decisions=[];
 const result=await f.persistence.save(f.api.petz3(ansi(source),ansi(name),0,1,1),{resolveDialog(intent){
  decisions.push(intent.id);
  assert.equal(intent.procedure,NATIVE_IMPORT_PETZ_DIALOGS.petz3);
  assert.equal(text(f.heap.readPointer(intent.param,0)),pet.name);
  return 1;
 }});
 assert.equal(result,1);
 assert.deepEqual(decisions,[0xc0]);
 assert.equal(f.world.global66aa28,0xacb0002);
 assert.equal(f.world.global66a6a8,1);
 assert.deepEqual(f.fs.fileBytes(original),current);
 assert.deepEqual(f.fs.fileBytes(copy),bytes);
 assert.equal(f.fs.diagnostics().openInputs,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 const restored=setupAuthoredSave(f.fs.fileBytes(copy));
 assert.equal(restored.read(false),true);
 assert.equal(restored.input.position,bytes.length);
 assert.equal(text(restored.info.field5bbb4.field8),pet.name);
 assert.equal(text(restored.info.field5bbb4.fieldc),breed);
 assert.deepEqual(restored.info.field5bbb4.field1c,current.subarray(0x320,0x330));
 assert.deepEqual(restored.heap.bytes(restored.info,0x5bc44,64),new Uint8Array(64));

 // Use the native treat adjectives and feeding effect on the imported PetzInfo.
 const fedAt=1700000120,{world}=restored;
 const feeding=info=>{
  const traits=nativePetzInfoTraits(info.field9b0.field0);
  return [traits[1].field4,traits[2].field4,info.field38];
 };
 assert.deepEqual(feeding(restored.info),[50,50,0]);
 Object.assign(world,{
  getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},
  nextRandom:()=>0,nextUnixTime:()=>fedAt,
 });
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Beef Treat Box.toy');
 const treat=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module,true);
 createNativeFamilyRoomToyInitialization(world).invoke(treat,treat.execution.field0,0x2e4,1,null);
 const actor={execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,field4b64:restored.info}};
 actor.execution.field3d44={field14:actor};
 createNativePetEatFood(world).feed(actor,treat);
 // Default appetite maps to +3 in trait 1 and a divisor of 50. The 90-unit treat adds 1 to trait 2.
 const afterFeeding=[53,51,fedAt];
 assert.deepEqual(feeding(restored.info),afterFeeding);
 createNativeActorDeletion(world).invoke(treat,treat.execution.field0,0,1);
 const frame=createNativePetSaveFraming(restored.world).frame(restored.header,restored.info);
 assert.equal(frame.success,true);
 restored.retire();

 const reloaded=setupAuthoredSave(frame.bytes),final=inspectPetAppearance(frame.bytes);
 assert.equal(reloaded.read(false),true);
 assert.equal(reloaded.input.position,frame.bytes.length);
 assert.equal(final.formatVersion,initial.formatVersion);
 assert.equal(final.extensionHex,initial.extensionHex);
 assert.deepEqual(frame.bytes.subarray(final.pictureOffset),current.subarray(initial.pictureOffset));
 assert.deepEqual(feeding(reloaded.info),afterFeeding);
 const appearance=reloaded.info.field1414;
 for(const [stage,owner] of [['adult',appearance.field1e274],['juvenile',appearance.field3c4e8]]){
  assert.equal(final.appearance[stage].text,definitions[stage]);
  assert.equal(text(reloaded.world.getNativeLnzLoadingText(owner.field8b4)),definitions[stage]);
 }
 reloaded.retire();

 const savedBeforeExport=frame.bytes.slice(),download=exportTargetFile('petz4','petz',{name:pet.name+'1.pet',bytes:frame.bytes});
 assert.equal(download.name,pet.name+'1.pet');
 assert.equal('ignored' in download,false);
 assert.deepEqual(frame.bytes,savedBeforeExport);
 assert.deepEqual(f.fs.fileBytes(source),bytes);
 const compatible=setupAuthoredSave(download.bytes);
 assert.equal(compatible.read(false),true);
 assert.equal(compatible.world.global66aa28,0xacb0002);
 assert.equal(compatible.input.position,download.bytes.length);
 assert.deepEqual(feeding(compatible.info),afterFeeding);
 assert.deepEqual(compatible.info.field5bbb4.field1c,current.subarray(0x320,0x330));
 assert.equal(text(compatible.world.getNativeLnzLoadingText(compatible.info.field1414.field1e274.field8b4)),definitions.adult);
 compatible.retire();
});
test('authored forced Petz 4 download imports under its Windows-1252 filename once its breed is installed',async()=>{
 const pet=TEST_PETS.maleCat,breed='Fixture Shorthair',root='C:\\Petz';
 const name='D’Art€.pet',current=authoredCurrentSave(pet,{breed}),before=current.slice(),file={name,bytes:current};
 assert.throws(()=>exportTargetFile('petz4','petz',file),error=>error instanceof ExportTargetError&&error.code==='breed'&&error.detail===breed);
 const made=exportTargetFile('petz4','petz',file,{force:true});
 assert.deepEqual(made.ignored,[{code:'breed',detail:breed}]);
 assert.equal(made.name,name);
 assert.deepEqual(current,before);
 const [staged]=prepareLocalPetImportFiles([made]);
 assert.equal(staged.name,'D\x92Art\x80.pet');
 const source='C:\\Uploads\\'+staged.name,adopted=root+'\\Adopted Petz',target=adopted+'\\'+staged.name;
 const f=await authoredImportFixture(root,[{path:source,bytes:staged.bytes}],breed);
 const run=handlers=>f.persistence.save(f.api.petz3(ansi(source),ansi(staged.name),0,1,1),handlers);
 f.world.global66a59c=0;
 const warnings=[];
 assert.equal(await run({resolveMessageBox(intent){
  warnings.push(text(intent.message));
  return box(intent,['Import Error',STRINGS[0x1c06].replace('%s',source),0x30],1);
 }}),0);
 assert.equal(warnings.length,1);
 assert.deepEqual(f.fs.listFileNames(adopted),[]);
 assert.equal(f.world.global66a6a8,0);
 assert.deepEqual(f.fs.fileBytes(source),made.bytes);

 f.world.global66a59c=1;
 assert.equal(await run({resolveDialog(intent){
  assert.equal(intent.id,0xc0);
  assert.equal(text(f.heap.readPointer(intent.param,0)),staged.name.slice(0,-4));
  return 1;
 }}),1);
 assert.deepEqual(f.fs.listFileNames(adopted),[staged.name]);
 assert.equal(f.world.global66a6a8,1);
 assert.deepEqual(f.fs.fileBytes(target),made.bytes);
 const local=createBrowserLocalFilesPets({world:f.world,filesystem:f.fs,cheatPets:{owned:()=>[],remove:()=>assert.fail('read does not remove pets')}});
 assert.deepEqual(local.read({file:name}),{ok:true,name,bytes:made.bytes});
 assert.equal(f.fs.diagnostics().openInputs,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);

 const restored=setupAuthoredSave(f.fs.fileBytes(target));
 assert.equal(restored.read(false),true);
 assert.equal(restored.input.position,made.bytes.length);
 assert.equal(text(restored.info.field5bbb4.field8),pet.name);
 assert.equal(text(restored.info.field5bbb4.fieldc),breed);
 restored.retire();
});
test('menu.file.import_from.auto_search takes Auto Search and its network box off dialog 168 for every type; Manual Search and Cancel stay',()=>{
 assert.equal(NATIVE_IMPORT_AUTO_SEARCH_CONTROL,'menu.file.import_from.auto_search');
 const key=NATIVE_IMPORT_AUTO_SEARCH_CONTROL,texts=new Map([[0x46f,'Dogz'],[0x470,'Catz'],[0x472,'Petz II'],[0x51e,'Petz 3'],[0x469,'%s'],[0x46a,'%s'],[0x491,'%s']]);
 for(const [config,expected] of [[{},[]],[{disabled:[key]},[['enable',1,0],['enable',0x46e,0]]],[{disabled:['menu.file.import_from']},[['enable',1,0],['enable',0x46e,0]]],[{hidden:[key]},[['enable',1,0],['show',1,0],['enable',0x46e,0],['show',0x46e,0]]]])for(const type of[0,1,2,3]){
  const f=fixture(),calls=[];f.world.nativeUiAvailability=createUiAvailability(config);
  Object.assign(f.world,{getDlgItem:(_h,id)=>id,enableWindow:(id,on)=>{calls.push(['enable',id,on]);return 0;},showWindow:(id,on)=>{calls.push(['show',id,on]);return 1;},getDlgItemTextA:(_h,id,out,n)=>{out.set(ansi(texts.get(id).slice(0,n-1)));return 1;},setDlgItemTextA:()=>1,checkDlgButton:()=>1,isDlgButtonChecked:()=>1});
  const {procedure}=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.choice),h={dialog:168};
  assert.equal(procedure(h,0x110,0,type),1);assert.deepEqual(calls,expected,JSON.stringify(config));
  f.events.length=0;procedure(h,0x111,0x471,0);procedure(h,0x111,2,0);assert.deepEqual(f.events,[['end',2],['end',3]],'Manual Search and Cancel still answer');
 }
});
test('Petz II: dialog 171 with the name and Dogz flag, then the file with LoadInfo +314 sex bits and the 800-byte checksum; a taken name counts from 1',()=>{
 for(const [sex,bit] of [[6,0x400],[7,0x800]]){
  const source=legacy(),f=fixture({files:[{path:`C:\\Uploads\\${PETZ2}.pet`,bytes:source},{path:`C:\\Petz5\\Adopted Petz\\${PETZ2}.pet`,bytes:new Uint8Array(4)},{path:`C:\\Petz5\\Adopted Petz\\${PETZ2}1.pet`,bytes:new Uint8Array(4)}]}),seen=[],writes=[];
  f.world.checkNativeV2Pet4da2e0=path=>{seen.push(['check',text(path)]);return 0;};
  f.world.writeNativePetFileTask=function*(path,bytes){writes.push([text(path),bytes.slice()]);return yield {kind:'write-test'};};
  const result=drive(f.api.importTask(2,0),i=>{
   if(i.kind==='dialog'&&i.id===0xa8)return 2;
   if(i.kind==='open-file')return `C:\\Uploads\\${PETZ2}.pet`;
   if(i.kind==='dialog'){assert.equal(i.id,0xab);assert.equal(i.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(text(f.heap.readPointer(i.param,0)),PETZ2);assert.equal(i.param[4],0);return sex;}
   assert.equal(i.kind,'write-test');return 1;});
  assert.equal(result,1);assert.deepEqual(seen,[['check',`C:\\Uploads\\${PETZ2}.pet`]]);assert.equal(writes.length,1);assert.equal(writes[0][0],`C:\\Petz5\\Adopted Petz\\${PETZ2}2.pet`);
  const expected=source.slice(),d=new DataView(expected.buffer);d.setUint32(0x314,0x19|bit,true);d.setUint16(0x31c,0,true);d.setUint16(0x31c,expected.subarray(0,800).reduce((a,v)=>a+v,0)&65535,true);
  assert.deepEqual(writes[0][1],expected);assert.equal(f.world.global66a6a8,1);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Petz II validation errors: invalid, missing breed and wrong species messages, each returning 0 without dialog 171',()=>{
 for(const [result,species,message,flags] of [[-1,2,"The file:  'C:\\Uploads\\X.pet' is not a valid Petz II file.",0x10],[5,2,"You cannot import the file 'C:\\Uploads\\X.pet' because you do not have the breed file (.CAT or .DOG file) that matches this Petz.",0x30],[1,0,"You are trying to import a Dogz pet file, but you are running Catz.\r\nSince that Petz won't work in this program, it will be skipped.",0x30],[0,1,"You are trying to import a Catz pet file, but you are running Dogz.\r\nSince that Petz won't work in this program, it will be skipped.",0x30]]){
  const f=fixture({species,files:[{path:'C:\\Uploads\\X.pet',bytes:legacy()}]}),kinds=[];f.world.checkNativeV2Pet4da2e0=()=>result;
  assert.equal(drive(f.api.importTask(2,0),i=>{kinds.push(i.kind);if(i.kind==='dialog')return 2;if(i.kind==='open-file')return 'C:\\Uploads\\X.pet';return box(i,['Import Error',message,flags],1);}),0);
  assert.deepEqual(kinds,['dialog','open-file','message-box']);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('dialog 192 and the wait dialog 178 fill their texts as 4c5bb0/4c5d80 do; dialog 192 buttons end 1/2 and Help',()=>{
 const f=fixture(),texts=new Map([[0x46b,'Petz 5 has found a %s named "%s" on your computer.  Would you like to import %s? If yes, please click the OK button.'],[0x46d,'Also make sure that you take proper care of %s because if abused or neglected, %s will run away.']]);
 Object.assign(f.world,{getDlgItemTextA:(_h,id,out,n)=>{const s=texts.get(id).slice(0,n-1);out.set(ansi(s));return s.length;},setDlgItemTextA:(_h,id,v)=>{texts.set(id,text(v));return 1;}});
 const record=f.heap.registerStaticStorage(new Uint8Array(8)),name=f.heap.registerStaticStorage(ansi(PETZ4));f.heap.writePointer(record,0,name);record[4]=0;
 const {procedure}=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.petz3),h={dialog:192};
 assert.equal(procedure(h,0x110,0,record),1);assert.equal(texts.get(0x46b),`Petz 5 has found a Catz named "${PETZ4}" on your computer.  Would you like to import ${PETZ4}? If yes, please click the OK button.`);assert.equal(texts.get(0x46d),`Also make sure that you take proper care of ${PETZ4} because if abused or neglected, ${PETZ4} will run away.`);
 for(const id of[1,2,9])procedure(h,0x111,id,0);assert.deepEqual(f.events,[['end',1],['end',2],['help',0]]);
 const wait=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.wait).procedure;
 assert.equal(wait(h,0x110,0,1),1);assert.equal(texts.get(0x490),'Please wait while your Petz is imported ...');assert.equal(wait(h,0x110,0,3),1);assert.equal(texts.get(0x490),'Please wait while your 3 Petz are imported ...');assert.equal(wait(h,0xf,0,0),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Petz II arm: the monitor is held, a counted import shows dialog 178, rescans Adopted Petz, removes the 0x862 notice and re-arms the monitor; a cancelled Petz 3 only re-arms',()=>{
 const f=fixture({files:[{path:`C:\\Uploads\\${PETZ2}.pet`,bytes:legacy()}]}),monitor={field0:{event:true},flag14:0,flag15:0},order=[];f.world.global6597e4=monitor;
 f.world.checkNativeV2Pet4da2e0=()=>0;f.world.writeNativePetFileTask=function*(){return yield {kind:'write-test'};};
 f.world.updateNativeAdoptedPets41c510=(owner,path)=>{order.push(['update',owner===monitor,path,monitor.flag14]);return 0;};
 f.world.peekMessageA=(raw,h,min,max,remove)=>{order.push(['peek',h===f.shell.field540,min,max,remove,raw.length]);return 1;};
 f.world.resetNativeAlpoInputCursor=(c,frame,clear)=>{order.push(['cursor',c===f.world.global663238,frame,clear]);};
 const result=drive(f.api.command(0x4e46),i=>i.kind==='dialog'?(i.id===0xa8?2:7):i.kind==='open-file'?`C:\\Uploads\\${PETZ2}.pet`:1);
 assert.equal(result,1);assert.equal(f.dlg.flag168,0);assert.equal(monitor.flag14,0);assert.equal(monitor.flag15,1);
 assert.deepEqual(order,[['update',true,'\\Adopted Petz',1],['peek',true,0x862,0x862,1,28],['cursor',true,0,1]]);
 assert.deepEqual(f.events.filter(e=>!['text','end'].includes(e[0])),[['reset',monitor.field0],['create',0xb2,f.shell.field540,NATIVE_IMPORT_PETZ_DIALOGS.wait,1],['show',0xb2,5],['update',0xb2],['set',monitor.field0],['destroy',0xb2]]);
 assert.equal(f.dlg.field34,3);assert.equal(f.heap.stackDiagnostics().frames,0); //dialogs 168, 171 and 178
 const g=fixture(),m={field0:{event:2},flag14:0,flag15:0};g.world.global6597e4=m;
 assert.equal(drive(g.api.command(0x4e47),()=>3),1);assert.deepEqual(g.events,[['reset',m.field0],['set',m.field0]]);assert.equal(m.flag14,0);assert.equal(m.flag15,0);
});
test('user name dialog 189 opens for an empty or "unknown" owner outside another modal, keeps OK text and checks every message',()=>{
 for(const owner of['','unknown']){
  const f=fixture({owner}),seen=[];f.world.global659424.set(ansi('stale'));
  drive(f.api.importTask(3,0),i=>{seen.push(i.id);if(i.id===0xbd){assert.equal(i.procedure,NATIVE_IMPORT_PETZ_DIALOGS.userName);assert.equal(text(f.world.global659424),owner);assert.equal(f.shell.field550,1);f.world.global659424.set(ansi('Alex'));return 1;}return 3;});
  assert.deepEqual(seen,[0xbd,0xa8]);assert.equal(text(f.shell.field240),'Alex');assert.equal(f.shell.field550,0);
 }
 const f=fixture({owner:'Sam'}),seen=[];drive(f.api.importTask(3,0),i=>{seen.push(i.id);return 3;});assert.deepEqual(seen,[0xa8]);
 // 410f80: edit 0x4bb subclassed with 40ea10 and restored; OK filters the name (441840); an empty name is error 0x1c and reselected.
 const calls=[],items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};let typed='  Al:ex  ';
 Object.assign(f.world,{getDlgItem:(_h,id)=>item(id),setWindowLongA:(c,i,v)=>{calls.push(['set',c.id,i,v]);return i===-4?{old:true}:0;},getWindowLongA:(c,i)=>{calls.push(['get',c.id,i]);return{old:true};},setDlgItemTextA:(_h,id,v)=>{calls.push(['text',id,text(v)]);return 1;},getDlgItemTextA:(_h,id,out)=>{out.set(ansi(typed));return typed.length;},setFocus:c=>calls.push(['focus',c.id]),sendMessageA:(c,m,a,b)=>calls.push(['send',c.id,m,a,b])});
 const {procedure,procedureAsync}=f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.userName),h={dialog:189};f.world.global659424.set(ansi('Sam'));
 assert.equal(procedure(h,0x110,0,0),1);assert.deepEqual(calls,[['set',0x4bb,-4,NATIVE_ADOPTION_DIALOGS.edit],['set',0x4bb,-21,{old:true}],['text',0x4bb,'Sam']]);
 calls.length=0;assert.equal(procedure(h,0x111,1,0),1);assert.equal(text(f.world.global659424),'  Alex'); //441840 trims trailing spaces and drops \/:*?<>|"assert.deepEqual(f.events.at(-1),['end',1]);
 typed='   ';const messages=[];f.world.resolveNativeMessageBox=async i=>{messages.push(i);return 1;};f.world.global6444a8=new Uint8Array(1024);f.world.global6448a8=new Uint8Array(1024);f.world.global6696c0=0;
 Object.assign(STRINGS,{0x1589:'Sorry:  ',0x158b:'Please Choose Another Name',0x15fb:'You need to choose a name that has at least one character.'});
 assert.throws(()=>procedure(h,0x111,1,0),/MessageBox owner/);calls.length=0;
 return procedureAsync(h,0x111,1,0).then(value=>{
  assert.equal(value,1);assert.equal(messages.length,1);assert.equal(text(messages[0].title),'Please Choose Another Name');assert.equal(text(messages[0].message),'Sorry:  You need to choose a name that has at least one character.');assert.equal(messages[0].flags,0x2040);
  assert.deepEqual(calls,[['text',0x4bb,''],['focus',0x4bb],['send',0x4bb,0xb1,0,-1]]);
  calls.length=0;assert.equal(procedure(h,0x10,0,0),1);assert.deepEqual(calls,[['get',0x4bb,-21],['set',0x4bb,-4,{old:true}]]);assert.deepEqual(f.events.at(-1),['end',0]);
 });
});
test('FindFiles subclass: FoundFileProgress names the path and answers the Progress Cancel; FoundAFile skips Adopted Petz and imports nothing silently on failure',()=>{
 const f=fixture({files:[{path:'C:\\Petz5\\Adopted Petz\\Mine.pet',bytes:legacy()},{path:'C:\\Old\\Other.pet',bytes:legacy()}]});f.world.global66a6c8={dialog:169};
 assert.equal(f.api.foundFileProgress(ansi('c:\\Old\\')),1);f.world.global66a680=1;assert.equal(f.api.foundFileProgress(ansi('c:\\Old\\')),0);
 const raw=f.heap.registerStaticStorage(new Uint8Array(0x32c)),checks=[];raw.set(ansi('c:\\'),0x218);new DataView(raw.buffer).setInt32(0x224,2,true);raw.set(ansi('C:\\Petz5\\Adopted Petz\\'),0x228);f.heap.writePointer(raw,0,NATIVE_IMPORT_FIND_FILES_TABLE);
 f.world.checkNativeV2Pet4da2e0=p=>{checks.push(text(p));return -1;};
 assert.equal(f.api.foundAFile(raw,ansi('Petz5\\Adopted Petz\\'),ansi('Mine.pet')),0);assert.equal(f.api.foundAFile(raw,ansi('Old\\'),ansi('Other.pet')),0);
 assert.deepEqual(checks,['c:\\Old\\Other.pet']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
