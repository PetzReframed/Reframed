import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals,NATIVE_IMPORT_PETZ_DIALOGS} from '../../web/petz/native-import-any-petz.js';
import {createNativeImportLegacyPetz,nativePrivateProfile,nativeLegacyLnzColors,nativeLegacyColorIndex,NATIVE_IMPORT_LEGACY_DIALOGS,NATIVE_IMPORT_LEGACY_BREEDS,NATIVE_IMPORT_LEGACY_PALETTE_TABLES} from '../../web/petz/native-import-legacy-petz.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {browserOpenFileFilter} from '../../web/petz/browser-open-file-picker.js';
import {admitNativeBreedChild,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativePetLnzGeometry} from '../../web/petz/native-pet-lnz-geometry.js';
import {createNativePetLnzLoading} from '../../web/petz/native-pet-lnz-loading.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveBitmap} from '../../web/petz/native-pet-save-bitmap.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {authoredThumbnail,installAuthoredBitmapPlatform,setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {LEGACY_NAMES} from './test-pets.js';
// The Dogz 1.0 (4c4160) and Catz 1.0 (4c3790) importers, their INI and LNZ
// colour reading (4c3a40/4c44a0/4c3ea0/4c3d70/4c3e20), the dialog procedures
// 4c57d0/4c5d00 and the types 0/1 of ImportAnyPetz 4c4ed0 over a scripted
// platform. The coat integration also runs native pet creation (4c5ea0).
// No original Dogz 1.0 or Catz 1.0 file was available: the
// fixtures follow what the decompiled readers read.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),bytesOf=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const STRINGS={0x1bbf:'Import Error',0x1bc0:"The file:  '%s' is not a valid Dogz 1.0 file. You probably have not adopted any Dogz in the Dogz 1.0 program.",0x1bc1:"The file:  '%s' is not a valid Catz 1.0 file.",0x1bf8:'*.cat',0x1bf9:'Dogz 1.0 Files@Dogz.exe@@',0x1bfa:'Catz 1.0 Files@*.cat@@',0x1bca:'You must put away all Petz before importing any previous Dogz.',0x1bcc:'Put Petz Away',0x1c02:'unknown'};
// The Dogz 1.0 dog and the Catz 1.0 cat are named by the roles dogz1 and catz1 (tests/petz/test-pets.js).
const DOG=LEGACY_NAMES.dogz1,CAT=LEGACY_NAMES.catz1;
const DOGZ_INI=`[Dogz]\r\nPet Name=${DOG}\r\nage=3\r\nYour Pet=C:\\DOGZ\\DATA\\Terrier.LNZ\r\n`;
const SAVED_LNZ='[256 Eyelid Color]\r\n20\r\n;comment\r\n[256 Ball Color]\r\n'+Array.from({length:67},(_,i)=>String(i===5?30:i===6?40:i)).join('\r\n')+'\r\n';
const CAT_FILE=`[Catz]\r\npetName=${CAT}\r\nAge1=2\r\n`+'Cat1=C:\\CATZ\\PTZFILES\\CAT\\RESOURCE\\ASIAMESE.LNZ\r\nsaved Cat 256 color='+Array.from({length:67},(_,i)=>String(i===3?77:i)).join(' ')+'\r\nsaved Cat 256 eyelid color=15\r\n';
function fixture({owner='Owner',species=2,files=[],scene={field114:0},palette=null}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),root='C:\\Petz5';
 const fs=createBrowserRuntimeFilesystem({files,directories:[root,root+'\\Adopted Petz','C:\\Uploads'],currentDirectory:root});
 const shell={field38:ansi(root),field518:{exe:true},field540:{main:true},field550:0,field278:species,flag2b:0},dlg={field34:0,flag168:1},events=[];
 shell.field240=new Uint8Array(0x100);shell.field240.set(ansi(owner));
 const world={...heap.hostServices,...fs.hostServices,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getNativeRuntimeMemory:()=>heap,getNativeShellGlobalStorage:()=>({global668a84:null}),
  getNativeSmartMessageBoxStackBytes:(_,n)=>new Uint8Array(n),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getNativeAdoptedFileMoveStackBytes:n=>new Uint8Array(n),getNativePetSaveStackBytes:n=>new Uint8Array(n),
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??'';out.set(ansi(s.slice(0,n-1)));return s.length;},sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,
  stricmp:(a,b)=>{const t=x=>(typeof x==='string'?x:text(x)).toLowerCase();return t(a)<t(b)?-1:t(a)>t(b)?1:0;},isWindowVisible:()=>1,
  closeNativeIntroDialog401ef0:(h,r)=>{events.push(['end',r]);return 1;},invokeNativeIntroHelp40a080:q=>events.push(['help',q]),
  setDlgItemTextA:(h,id,v)=>{events.push(['text',h.dialog,id,text(v)]);return 1;},
  global6587d0:0,global6587ec:0,global6587ed:0,global6597e4:null,global66a820:scene,global663238:{cursor:true},global659424:heap.registerStaticStorage(new Uint8Array(0x100)),global662cd8:palette??greyPalette()};
 initializeNativeImportAnyPetzGlobals(world);
 return{heap,fs,shell,dlg,events,world,api:createNativeImportAnyPetz(world),legacy:createNativeImportLegacyPetz(world)};
}
// A DIB palette (BGR0) whose entries 10..149 are the greys 0,1,2.. (so the nearest of an RGB is its brightness).
function greyPalette(){const p=new Uint8Array(1024);for(let i=10;i<150;i++){const v=Math.min(255,(i-10)*2);p[i*4]=v;p[i*4+1]=v;p[i*4+2]=v;}return p;}
function drive(task,answer){let result=runNativeTask(task);if(!isNativeTaskContinuation(result))return result;const it=claimNativeTaskContinuation(result);let step=it.next();while(!step.done)step=it.next(answer(step.value));return step.value;}
const box=(intent,expected,answer)=>{assert.equal(intent.kind,'message-box');assert.equal(text(intent.title),expected[0]);assert.equal(text(intent.message),expected[1]);assert.equal(intent.flags,expected[2]);return answer;};
const colorsOf=raw=>{const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);return{flag:raw[0],skip:raw[1],eyelid:d.getInt32(4,true),changed:Array.from(raw.subarray(8,0x208)),categories:Array.from({length:15},(_,i)=>d.getInt32(0x208+i*4,true)),colors:Array.from({length:512},(_,i)=>d.getInt32(0x244+i*4,true))};};

test('GetPrivateProfileStringA/IntA over a file: section and key case-insensitive, blanks and quotes stripped, defaults',()=>{
 const ini=nativePrivateProfile(bytesOf(`; comment\r\n[dogz]\r\n Pet Name = "${DOG} Jr."  \r\nage=12 years\r\nYour Pet=C:\\X\\Terrier.lnz\r\n[Other]\r\nage=5\r\n`));
 assert.equal(ini.string('Dogz','pet name','',0x100),DOG+' Jr.');assert.equal(ini.string('Dogz','missing','none',0x100),'none');assert.equal(ini.string('Nope','age','d',0x100),'d');
 assert.equal(ini.int('Dogz','age',1),12);assert.equal(ini.int('Dogz','Pet Name',1),0);assert.equal(ini.int('Dogz','nothing',7),7);assert.equal(ini.int('Other','AGE',1),5);
 assert.equal(ini.string('Dogz','Your Pet','',4),'C:\\');
});
test('4c3ea0 reads [256 Eyelid Color] and [256 Ball Color] (67 values, 65 and 66 skipped) and stops at the end of a file without both',()=>{
 const read=nativeLegacyLnzColors(bytesOf(SAVED_LNZ));
 assert.equal(read.eyelid,20);assert.equal(read.colors.length,65);assert.deepEqual(read.colors.slice(0,8),[0,1,2,3,4,30,40,7]);assert.equal(read.colors[64],64);
 const short=nativeLegacyLnzColors(bytesOf('[256 Ball Color]\n1\n2\nx\n'));assert.equal(short.eyelid,-1);assert.deepEqual(short.colors,[1,2]);
 assert.deepEqual(nativeLegacyLnzColors(bytesOf('nothing here\n')),{eyelid:-1,colors:[]});
});
test('4c3e20 snaps a Petz 1 ramp index to its ramp middle, matches the nearest Petz 5 palette entry (465000) and returns the ramp base',()=>{
 const palette=greyPalette(),dog=NATIVE_IMPORT_LEGACY_PALETTE_TABLES.dog,cat=NATIVE_IMPORT_LEGACY_PALETTE_TABLES.cat;
 assert.deepEqual([dog.start,dog.run,dog.count,cat.start,cat.run,cat.count],[0x10,6,0x14,0x1c,0xa,0xa]);
 // Dog palette entry 0 is black: nearest grey is entry 10 (0), inside 10..149 so it becomes ramp base 10.
 assert.equal(nativeLegacyColorIndex(palette,dog,0),10);
 // Entry 0x10 (ramp 0 of the dog table) snaps to 0x10+3=0x13 before the lookup; entries outside the table rows are looked up as they are.
 const grey=(r,g,b)=>Math.max(0,Math.min(139,Math.round(((r>>4)*17+(g>>4)*17+(b>>4)*17)/3/2)));
 const rgb=(table,i)=>[table.palette[i*3],table.palette[i*3+1],table.palette[i*3+2]];
 for(const [table,i,snapped] of [[dog,0x10,0x13],[dog,0x15,0x13],[dog,0x16,0x19],[cat,0x1c,0x21],[cat,0x25,0x21],[cat,0x80,0x80],[dog,0xff,0xff]]){
  const [r,g,b]=rgb(table,snapped),expected=10+grey(r,g,b),mapped=expected>9&&expected<150?Math.trunc((expected-10)/10)*10+10:expected;
  assert.equal(nativeLegacyColorIndex(palette,table,i),mapped,`${table===dog?'dog':'cat'} ${i}`);
 }
});
test('Dogz 1.0: dogz.ini names the pet, age and Terrier.lnz, saved.lnz colours differing from the missing Data defaults are imported, dialog 171 Cancel creates nothing',()=>{
 const files=[{path:'C:\\Uploads\\Dogz.exe',bytes:new Uint8Array(16)},{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(DOGZ_INI)},{path:'C:\\Uploads\\saved.lnz',bytes:bytesOf(SAVED_LNZ)}];
 for(const [answer,created] of [[2,0],[6,1],[7,1]]){
  const f=fixture({files}),calls=[];
  f.world.createNativeImportedPet4c5ea0=function*(name,age,dll,seed,colors,dog,female){calls.push([text(name),age,text(dll),seed,colorsOf(colors.slice()),dog,female]);return yield {kind:'create-test'};};
  const result=drive(f.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>{if(i.kind==='create-test')return 0;assert.equal(i.kind,'dialog');assert.equal(i.id,0xab);assert.equal(i.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(text(f.heap.readPointer(i.param,0)),DOG);assert.equal(i.param[4],1);return answer;});
  assert.equal(result,1);assert.equal(calls.length,created);assert.equal(f.dlg.field34,1);assert.equal(f.heap.stackDiagnostics().frames,0);
  if(!created)continue;
  const [name,age,dll,seed,colors,dog,female]=calls[0];assert.deepEqual([name,age,dll,seed,dog,female],[DOG,3,'Mutt.dog',0x3cc,1,answer===7]);
  // ImportPetzIColor 457c90: flag and skip set, eyelid 20 and ball colours remapped through the dog table; 4c3d70(.., 1) drops rows 14, 38, 8, 32, 63, 64 and 55.
  assert.equal(colors.flag,1);assert.equal(colors.skip,1);assert.equal(colors.eyelid,nativeLegacyColorIndex(f.world.global662cd8,NATIVE_IMPORT_LEGACY_PALETTE_TABLES.dog,20));
  assert.deepEqual(colors.categories,Array(15).fill(-1));
  for(let i=0;i<65;i++){const dropped=[14,38,8,32,63,64,55].includes(i);assert.equal(colors.changed[i],dropped?0:1,`changed ${i}`);if(!dropped)assert.equal(colors.colors[i],nativeLegacyColorIndex(f.world.global662cd8,NATIVE_IMPORT_LEGACY_PALETTE_TABLES.dog,i===5?30:i===6?40:i),`colour ${i}`);}
  assert.equal(colors.changed.slice(65).every(v=>v===0),true);
 }
});
test('Dogz 1.0: without a Pet Name the report is error 0x1bc0 naming the lowercased dogz.ini; without the report it is silent; a missing saved.lnz imports no colours',()=>{
 const f=fixture({files:[{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf('[Dogz]\r\nage=3\r\n')}]}),kinds=[];
 assert.equal(drive(f.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>{kinds.push(i.kind);return box(i,['Import Error',"The file:  'c:\\uploads\\dogz.ini' is not a valid Dogz 1.0 file. You probably have not adopted any Dogz in the Dogz 1.0 program.",0x10],1);}),0);
 assert.deepEqual(kinds,['message-box']);assert.equal(drive(f.legacy.dogz(ansi('C:\\Uploads\\'),0),()=>assert.fail('silent')),0);assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=fixture({files:[{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(DOGZ_INI)}]}),calls=[];
 g.world.createNativeImportedPet4c5ea0=function*(name,age,dll,seed,colors){calls.push(colorsOf(colors.slice()));return yield {kind:'create-test'};};
 assert.equal(drive(g.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>i.kind==='dialog'?6:0),1);assert.equal(calls[0].flag,0);assert.equal(calls[0].skip,0);
 // A Your Pet outside the five breeds is not a Dogz 1.0 file either.
 const h=fixture({files:[{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(`[Dogz]\r\nPet Name=${DOG}\r\nYour Pet=C:\\DOGZ\\DATA\\Poodle.lnz\r\n`)}]}),seen=[];
 assert.equal(drive(h.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>{seen.push(i.kind);return 1;}),0);assert.deepEqual(seen,['message-box']);
});
test('Catz 1.0: the .cat names the pet, Age1 and Asiamese.lnz, its saved colours (65 of 67 values) are imported without the PTZFILES defaults, and the eyelid is remapped',()=>{
 const f=fixture({files:[{path:`C:\\Uploads\\${CAT}.cat`,bytes:bytesOf(CAT_FILE)}]}),calls=[];
 f.world.createNativeImportedPet4c5ea0=function*(name,age,dll,seed,colors,dog,female){calls.push([text(name),age,text(dll),seed,colorsOf(colors.slice()),dog,female]);return yield {kind:'create-test'};};
 assert.equal(drive(f.legacy.catz(ansi(`C:\\Uploads\\${CAT}.cat`),1),i=>{if(i.kind==='create-test')return 0;assert.equal(i.id,0xab);assert.equal(text(f.heap.readPointer(i.param,0)),CAT);assert.equal(i.param[4],0);return 7;}),1);
 const [name,age,dll,seed,colors,dog,female]=calls[0];assert.deepEqual([name,age,dll,seed,dog,female],[CAT,2,'Siamese.cat',0x221c,0,true]);
 const cat=NATIVE_IMPORT_LEGACY_PALETTE_TABLES.cat;assert.equal(colors.flag,1);assert.equal(colors.skip,1);assert.equal(colors.eyelid,nativeLegacyColorIndex(f.world.global662cd8,cat,15));
 // 4c3d70(.., 0) drops rows 27, 28, 14, 15, 55, 56, 37, 57, 58, 59, 60, 61 and 62; value 3 was 77.
 for(let i=0;i<65;i++){const dropped=[27,28,14,15,55,56,37,57,58,59,60,61,62].includes(i);assert.equal(colors.changed[i],dropped?0:1,`changed ${i}`);if(!dropped)assert.equal(colors.colors[i],nativeLegacyColorIndex(f.world.global662cd8,cat,i===3?77:i));}
 assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=fixture({files:[{path:'C:\\Uploads\\X.cat',bytes:bytesOf('[Catz]\r\npetName=\r\n')}]}),kinds=[];
 assert.equal(drive(g.legacy.catz(ansi('C:\\Uploads\\X.cat'),1),i=>{kinds.push(i.kind);return box(i,['Import Error',"The file:  'c:\\uploads\\x.cat' is not a valid Catz 1.0 file.",0x10],1);}),0);assert.deepEqual(kinds,['message-box']);
});
test('saved colours equal to the default LNZ (eyelid too) import no colours; the first count bytes decide, as 4c3c0e compares',()=>{
 const lnz='[256 Eyelid Color]\n20\n[256 Ball Color]\n'+Array.from({length:67},(_,i)=>String(i)).join('\n')+'\n';
 const same=fixture({files:[{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(DOGZ_INI)},{path:'C:\\Uploads\\saved.lnz',bytes:bytesOf(lnz)},{path:'C:\\Uploads\\Data\\Terrier.lnz',bytes:bytesOf(lnz)}]}),calls=[];
 same.fs.createDirectory('C:\\Uploads\\Data');same.fs.mountFile({path:'C:\\Uploads\\Data\\Terrier.lnz',bytes:bytesOf(lnz)});same.world.setCurrentDirectoryA(ansi('C:\\Uploads'));
 same.world.createNativeImportedPet4c5ea0=function*(name,age,dll,seed,colors){calls.push(colorsOf(colors.slice()));return yield {kind:'create-test'};};
 assert.equal(drive(same.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>i.kind==='dialog'?6:0),1);assert.equal(calls[0].flag,0);
 // A different eyelid keeps every ball colour that differs; equal ones become -1 (unchanged).
 const different=lnz.replace('\n20\n','\n21\n').replace('\n62\n','\n99\n');
 const g=fixture({files:[{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(DOGZ_INI)},{path:'C:\\Uploads\\saved.lnz',bytes:bytesOf(different)}]}),out=[];
 g.fs.createDirectory('C:\\Uploads\\Data');g.fs.mountFile({path:'C:\\Uploads\\Data\\Terrier.lnz',bytes:bytesOf(lnz)});g.world.setCurrentDirectoryA(ansi('C:\\Uploads'));
 g.world.createNativeImportedPet4c5ea0=function*(name,age,dll,seed,colors){out.push(colorsOf(colors.slice()));return yield {kind:'create-test'};};
 assert.equal(drive(g.legacy.dogz(ansi('C:\\Uploads\\'),1),i=>i.kind==='dialog'?6:0),1);
 assert.equal(out[0].flag,1);assert.equal(out[0].eyelid,nativeLegacyColorIndex(g.world.global662cd8,NATIVE_IMPORT_LEGACY_PALETTE_TABLES.dog,21));assert.equal(out[0].changed[62],1);assert.equal(out[0].changed.filter((v,i)=>i!==62).every(v=>v===0),true);
});
test('ImportAnyPetz type 0 Manual Search picks Dogz.exe with its siblings (multiple) and imports from their folder; type 1 picks a .cat',()=>{
 const files=[{path:'C:\\Uploads\\Dogz.exe',bytes:new Uint8Array(16)},{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf(DOGZ_INI)},{path:'C:\\Uploads\\saved.lnz',bytes:bytesOf(SAVED_LNZ)},{path:`C:\\Uploads\\${CAT}.cat`,bytes:bytesOf(CAT_FILE)}];
 for(const [type,chosen,expectedName] of [[0,['C:\\Uploads\\dogz.ini','C:\\Uploads\\Dogz.exe','C:\\Uploads\\saved.lnz'],DOG],[1,`C:\\Uploads\\${CAT}.cat`,CAT]]){
  const f=fixture({species:type,files}),seen=[],calls=[];
  f.world.createNativeImportedPet4c5ea0=function*(name){calls.push(text(name));f.world.global66a6a8=(f.world.global66a6a8+1)|0;return yield {kind:'create-test'};};
  assert.equal(drive(f.api.importTask(type,0),i=>{seen.push(i);if(i.kind==='dialog'&&i.id===0xa8)return 2;if(i.kind==='open-file')return chosen;if(i.kind==='dialog'){assert.equal(i.id,0xab);return 6;}return 0;}),1);
  assert.deepEqual(seen[1],type===0?{kind:'open-file',title:null,initialDirectory:null,initialFile:'dogz.exe',filter:'Dogz 1.0 Files\0Dogz.exe\0\0',flags:0x1000,maxFile:0x200,maxFileTitle:0x200,multiple:true}:{kind:'open-file',title:null,initialDirectory:null,initialFile:'*.cat',filter:'Catz 1.0 Files\0*.cat\0\0',flags:0x1000,maxFile:0x200,maxFileTitle:0x200});
  assert.deepEqual(browserOpenFileFilter(seen[1].filter),type===0?{rows:[{label:'Dogz 1.0 Files',patterns:['Dogz.exe']}],accept:''}:{rows:[{label:'Catz 1.0 Files',patterns:['*.cat']}],accept:'.cat'});
  assert.deepEqual(calls,[expectedName]);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);
  // Cancelled picker and a bad file both return to the game: 0 imported, no error.
  const g=fixture({species:type,files:[{path:'C:\\Uploads\\X.cat',bytes:bytesOf('[Catz]\r\n')},{path:'C:\\Uploads\\dogz.ini',bytes:bytesOf('[Dogz]\r\n')}]}),kinds=[];
  assert.equal(drive(g.api.importTask(type,0),i=>{kinds.push(i.kind);if(i.kind==='dialog')return 2;return null;}),0);assert.deepEqual(kinds,['dialog','open-file']);
  assert.equal(drive(g.api.importTask(type,0),i=>{if(i.kind==='dialog')return 2;if(i.kind==='open-file')return type===0?['C:\\Uploads\\dogz.ini']:'C:\\Uploads\\X.cat';assert.equal(i.kind,'message-box');assert.equal(text(i.title),'Import Error');return 1;}),0);assert.equal(g.shell.field550,0);
 }
});

async function installAuthoredLegacyImport(f,{breed,displayName,species,seed,banner,retirement=false,inspectCoat}){
 const {heap,world,shell}=f,random=new NativeRandom(77),noop=()=>{};
 const path=`\\Resource\\${species===1?'Dogz':'Catz'}\\${breed}`;
 const shellBytes=heap.registerStaticStorage(new Uint8Array(0x500));shellBytes.set(shell.field240,0x240);heap.bindView(shell,shellBytes);
 Object.assign(shell,{field30:1,field274:123,flag2c:Number(retirement),flag2d:1,field2c8:null});
 Object.assign(world,nativePetSaveInputHostServices,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(world).hostServices);
 const {surface}=installAuthoredBitmapPlatform(f);
 world.global662cd8=greyPalette();
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();registry.constructDescriptors(1);registry.constructInfos(1);
 const moduleBytes=bytesOf(`Authored ${breed} for first-generation Petz import`);
 admitNativeBreedChild(createHash('sha256').update(moduleBytes).digest('hex'),NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===breed).sha256);
 const factory=await createNativeBreedConstruction({},moduleBytes,heap,world);
 for(const name of ['initializeNativeBreedNormal','getPetStartupSpecies','percentChance','invokePetStartupCreateGenome',
  'isPetStartupGenomeDog','isPetStartupGenomeCat','setPetStartupSpriteGene','setPetStartupBehaviorGene'])world[name]=factory.hostServices[name];
 const lnz=createNativeLnzSaveReading(world),bitmap=createNativePetSaveBitmap(world),sync=createNativePetSaveSynchronization(world);
 const modulePath=new Uint8Array(260),snapshots=[],actors=[],initialAncestries=[];
 const guidFor=index=>Uint8Array.from({length:16},(_,i)=>i+1+index*16);
 const ball=5,defaultColor=91,defaultEyelid=113;
 function installPortrait(actor,retired){
  const owner=actor.execution.field4b64,thumbnail=authoredThumbnail();
  if(retired)thumbnail[thumbnail.length-4]=1;
  const picture=heap.readPointer(owner,0x1404)??bitmap.construct(world.allocateNativePetConstruction(8));
  assert.equal(bitmap.read(picture,createNativePetSaveInput(thumbnail)),true);
  heap.writePointer(owner,0x1404,picture);
 }
 Object.assign(world,{
  global66a85c:heap.registerStaticStorage(new Uint8Array(4)),global66a860:0,global66aacc:null,global66ab54:null,
  global66a810:{field50:0,field4c:[]},global66a094:null,global663324:{},
  getNativeModulePathBuffer:()=>modulePath,getScriptCallbackGlobals:()=>shell,getNativeNullSprite:()=>null,
  getPettingScene:()=>null,resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  nextUnixTime:()=>1700000000,nextRandom:()=>random.next(),getUniqueNativeAdoptionPetId:()=>3004+registry.descriptors.field4,
  getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  initializeNativeSavedGuid46cfa0:bytes=>bytes.set(guidFor(registry.descriptors.field4)),resolveNativeSavedBreedDisplay4bb9b0:bytes=>bytes,
  getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n),
  resetNativeAlpoInputCursor:noop,createDialogParamA:(_m,id)=>({id}),showWindow:noop,updateWindow:noop,destroyWindow:noop,
  loadNativeChildDownload463600(type,filename,selector){
   assert.deepEqual([type,text(filename),selector],[0,path,0]);
   const actor=factory.construct();actors.push(actor);return actor;
  },
  loadNativeBreedBanner(_actor,_member,_table,filename){assert.equal(filename,banner);},
  createPetStartupBodyGenesFromLnz:noop,countNativeAdoptedPets47a460:noop,
  queryPerformanceCounter(bytes){new DataView(bytes.buffer,bytes.byteOffset,8).setInt32(0,32,true);return true;},
  initializeNativePetSprite(actor,descriptor,breedSpecies){
   assert.deepEqual([text(descriptor.field102),breedSpecies,actor.execution.field3e10],[displayName,species,seed]);
   const s=actor.execution,model=s.field4b64.field1414;
   const initialAncestry=createNativePetIdentityInfo(world).constructAncestry(world.allocateNativePetConstruction(0x34),0,1);
   initialAncestries.push(initialAncestry);
   s.field4b64.field5bbb4=initialAncestry;
   s.field3694=descriptor.field0;s.field3ac8=species;
   s.flag3b68=Number(retirement);s.flag366a=Number(retirement);
   model.fielddfd4[ball]=defaultColor;model.field35c4=defaultEyelid;
   const node={field184:model,field78e9:new Uint8Array(512),field7aec:new Int32Array(15)};
   node.fieldc=node;s.field3080=node;
   const bytes=bytesOf('[Default Scales]\r\n101\r\n122\r\n\0');
   for(const member of [model.field1e274,model.field3c4e8])world.writeNativeLnzOutputStream(lnz.construct(member),bytes,bytes.length);
  },
  averagePetLnz:noop,reloadPetBallzGeometry:noop,loadAppearanceTextures:noop,
  invokeNativePetSaveSynchronizationVirtual(actor,_table,slot,_target,index){
   if(slot===0x8fc)return createNativePetLnzLoading(actor,world).getBreedIndex();
   assert.equal(slot,0x72c);return nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[index].field4;
  },
  invokeNativeImportedPetVirtual(actor,table,slot,...args){
   const s=actor.execution,owner=s.field4b64;
   if(slot===0x468)return world.initializeNativeBreedNormal(actor,...args);
   if(slot===0x8f0){
    inspectCoat?.(colorsOf(heap.bytes(owner,0x9c0,0xa44)),s.field3080.field184.fieldd7d4[ball]);
    return createNativePetLnzGeometry(actor,world).reload();
   }
   if(slot===0x474)return installPortrait(actor,false);
   if(slot===0x5a0)return 3004;
   if(slot===0x8e8)return;
   if(slot===0x910){sync.synchronize(actor,...args);snapshots.push(colorsOf(heap.bytes(owner,0x9c0,0xa44)));return;}
   assert.equal(slot,0);return createNativeActorDeletion(world).invokeTask(actor,table,slot,...args);
  },
  performNativePetDestructionAction4d3620:actor=>installPortrait(actor,true),
 });
 const loadString=world.loadStringA;
 world.loadStringA=(module,id,out,size)=>{
  const label={0x3e9:displayName,0x1bbc:'Petz Imported',0x1bbd:'Your Dogz named "%s" was imported.',0x1bbe:'Your Catz named "%s" was imported.'}[id];
  if(label===undefined)return loadString(module,id,out,size);
  out.set(ansi(label));return label.length;
 };
 function retire(){
  for(const [index,reference] of registry.infoRows().entries()){
   const info=reference.fieldc,initial=initialAncestries[index];
   assert.notEqual(info.field5bbb4,initial);
   registry.assignInfo(reference,null);createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
   world.freeNativePetConstruction(initial);
  }
  registry.destroyDescriptors();registry.destroyInfos();
  assert.equal(surface.diagnostics().ownedBitmaps,0);assert.equal(heap.stackDiagnostics().frames,0);
 }
 return {registry,actors,snapshots,guidFor,appearance:({flag,skip,eyelid,changed,colors})=>[flag,skip,eyelid,changed[ball],colors[ball]],retire};
}

test('authored Dogz 1.0 coat import saves the native recapture of the live breed colors',async()=>{
 const upload='C:\\Uploads\\',root='C:\\Petz5';
 const files=[{path:upload+'Dogz.exe',bytes:new Uint8Array(16)},{path:upload+'dogz.ini',bytes:bytesOf(DOGZ_INI)},
  {path:upload+'saved.lnz',bytes:bytesOf(SAVED_LNZ.replace('\r\n30\r\n','\r\n0\r\n'))}];
 const f=fixture({files,species:1}),{heap,world,shell}=f;
 const {registry,actors,snapshots,guidFor,appearance,retire}=await installAuthoredLegacyImport(f,{
  breed:'Mutt.dog',displayName:'Mutt',species:1,seed:0x3cc,banner:'\\Ptzfiles\\Dog\\mt\\BEvent_Dog_mt.txt',
  inspectCoat(pending,liveColor){assert.deepEqual([pending.flag,pending.skip,pending.changed[5],pending.colors[5],liveColor],[1,1,1,10,91]);},
 });
 let write;

 assert.equal(drive(f.api.command(0x4e44),intent=>{
  if(intent.kind==='open-file')return files.map(file=>file.path);
  if(intent.kind==='dialog'&&intent.id===0xa8)return 2;
  if(intent.kind==='dialog'){
   assert.equal(intent.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);
   assert.equal(intent.param[4],1);assert.equal(text(heap.readPointer(intent.param,0)),DOG);return 7;
  }
  if(intent.kind==='write'){
   assert.equal(intent.relativePath,`\\Adopted Petz\\${DOG}.pet`);assert.equal(write,undefined);
   write=intent.bytes;f.fs.mountFile({path:root+intent.relativePath,bytes:write});return true;
  }
  assert.equal(intent.kind,'message-box');assert.equal(text(intent.title),'Petz Imported');return 1;
 }),1);
 assert.equal(f.fs.fileExists(`${root}\\Adopted Petz\\${DOG}.pet`),true);
 assert.equal(registry.descriptorRows()[0].field0,3004);assert.equal(world.global66a6a8,1);assert.equal(shell.field274,123);
 assert.equal(snapshots.length,1);
 assert.deepEqual(appearance(snapshots[0]),[1,0,113,0,91]);
 const reopened=setupAuthoredSave(write);
 assert.equal(reopened.read(false),true);assert.equal(reopened.input.position,write.length);
 assert.deepEqual(appearance(colorsOf(reopened.heap.bytes(reopened.info,0x9c0,0xa44))),appearance(snapshots[0]));
 assert.equal(text(reopened.info.field5bbb4.field8),DOG);assert.equal(reopened.info.field5bbb4.flag31,1);
 assert.deepEqual(reopened.info.field5bbb4.field1c,guidFor(0));
 assert.equal(nativePetzInfoTraits(reopened.info.field9b0.field0)[8].field4,15);
 reopened.retire();assert.throws(()=>heap.bytes(actors[0]),/freed/);retire();
});

test('authored Catz 1.0 duplicate cancel preserves the saved cat and rename commits both native writes',async()=>{
 const root='C:\\Petz5',source=`C:\\Uploads\\${CAT}.cat`,rename=`${CAT} II`;
 const f=fixture({files:[{path:source,bytes:bytesOf(CAT_FILE)}],species:0}),{heap,world}=f;
 const {registry,actors,guidFor,retire}=await installAuthoredLegacyImport(f,{
  breed:'Siamese.cat',displayName:'Siamese',species:0,seed:0x221c,banner:'\\Ptzfiles\\Cat\\Si\\BEvent_Cat_Si.txt',retirement:true,
 });
 const path=name=>`\\Adopted Petz\\${name}.pet`;
 function importCat(onDuplicate){
  const events=[],writes=[];
  assert.equal(drive(f.api.command(0x4e45),intent=>{
   if(intent.kind==='open-file')return source;
   if(intent.kind==='dialog'){
    if(intent.id===0xa8)return 2;
    if(intent.id===0xaa){
     assert.equal(intent.procedure,NATIVE_IMPORT_LEGACY_DIALOGS.duplicate);assert.equal(text(intent.param),CAT);
     events.push('duplicate');return onDuplicate(intent.param);
    }
    assert.equal(intent.id,0xab);assert.equal(intent.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);
    assert.equal(intent.param[4],0);assert.equal(text(heap.readPointer(intent.param,0)),CAT);events.push('confirm');return 7;
   }
   if(intent.kind==='write'){
    const {name,relativePath,bytes}=intent;
    assert.equal(relativePath,path(name));
    const previous=writes.at(-1);
    assert.deepEqual(f.fs.fileBytes(root+relativePath),previous?.bytes??null);
    assert.doesNotThrow(()=>heap.bytes(actors.at(-1)));
    f.fs.mountFile({path:root+relativePath,bytes});writes.push({name,bytes});events.push('write');return true;
   }
   assert.equal(intent.kind,'message-box');assert.equal(text(intent.title),'Petz Imported');
   assert.throws(()=>heap.bytes(actors.at(-1)),/freed/);events.push('imported');return 1;
  }),1);
  assert.equal(heap.stackDiagnostics().frames,0);return {events,writes};
 }
 function checkWrites(writes,name,index){
  assert.deepEqual(writes.map(write=>write.name),[name,name]);
  for(const [i,{bytes}] of writes.entries()){
   const fresh=setupAuthoredSave(bytes);
   assert.equal(fresh.read(false),true);assert.equal(fresh.input.position,bytes.length);
   assert.equal(text(fresh.info.field5bbb4.field8),name);assert.equal(fresh.info.field5bbb4.flag31,1);
   assert.deepEqual(fresh.info.field5bbb4.field1c,guidFor(index));
   const picture=fresh.heap.readPointer(fresh.info,0x1404),dib=fresh.heap.readPointer(picture,4),pixels=fresh.world.globalLock(dib);
   assert.equal(pixels.at(-4),i===0?253:1);fresh.world.globalUnlock(dib);fresh.retire();
  }
  assert.deepEqual(f.fs.fileBytes(root+path(name)),writes[1].bytes);
 }

 const first=importCat(()=>assert.fail('fresh cat should not have a duplicate'));
 assert.deepEqual(first.events,['confirm','write','write','imported']);checkWrites(first.writes,CAT,0);
 const original=f.fs.fileBytes(root+path(CAT));
 assert.deepEqual(importCat(()=>2),{events:['confirm','duplicate'],writes:[]});
 assert.equal(actors.length,1);assert.equal(registry.descriptors.field4,1);assert.deepEqual(f.fs.fileBytes(root+path(CAT)),original);

 const renamed=importCat(param=>{param.set(ansi(rename));return 1;});
 assert.deepEqual(renamed.events,['confirm','duplicate','write','write','imported']);checkWrites(renamed.writes,rename,1);
 assert.deepEqual(f.fs.fileBytes(root+path(CAT)),original);
 assert.deepEqual(registry.descriptorRows().slice(0,2).map(row=>[row.field0,text(row.field2)]),[[3004,CAT],[3005,rename]]);
 assert.equal(world.global66a6a8,1);assert.deepEqual(f.fs.listFileNames(root+'\\Adopted Petz').sort(),[CAT+'.pet',rename+'.pet'].sort());
 retire();
});

test('a pet in the scene is "Put Petz Away" 0x1bca for Dogz 1.0 before any dialog',()=>{
 const f=fixture({species:0,scene:{field114:1,field10c:0,field110:[{execution:{field0:{address:0x5b7e28},flag1c8:0,field3430:{flag8:0}}}]}}),seen=[];
 assert.equal(drive(f.api.importTask(0,0),i=>{seen.push(i.kind);return box(i,['Put Petz Away','You must put away all Petz before importing any previous Dogz.',0x30],1);}),0);assert.deepEqual(seen,['message-box']);
});
test('dialog 170 (4c57d0) shows the duplicate name, OK stores the typed name and ends 1, Cancel ends 2; dialog 178 (4c5d00) names the pet in its text',()=>{
 const f=fixture(),texts=new Map([[0x467,'A pet named "%s" already exists. Please choose another name:'],[0x490,'Please wait while %s is imported ...']]),calls=[],items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};let typed=DOG+' II';
 Object.assign(f.world,{getDlgItem:(_h,id)=>item(id),setWindowLongA:(c,i,v)=>{calls.push(['set',c.id,i,v]);return i===-4?{old:true}:0;},getWindowLongA:(c,i)=>{calls.push(['get',c.id,i]);return{old:true};},setDlgItemTextA:(_h,id,v)=>{texts.set(id,text(v));return 1;},getDlgItemTextA:(_h,id,out,n)=>{const s=(id===0x468?typed:texts.get(id)).slice(0,n-1);out.set(ansi(s));return s.length;},setFocus:c=>calls.push(['focus',c.id])});
 const name=f.heap.registerStaticStorage(new Uint8Array(0x100));name.set(ansi(DOG));
 const {procedure}=f.api.resolve(NATIVE_IMPORT_LEGACY_DIALOGS.duplicate),h={dialog:170};
 assert.equal(procedure(h,0x110,0,name),1);assert.equal(texts.get(0x467),`A pet named "${DOG}" already exists. Please choose another name:`);assert.equal(texts.get(0x468),DOG);
 assert.deepEqual(calls,[['set',0x468,-4,NATIVE_ADOPTION_DIALOGS.edit],['set',0x468,-21,{old:true}],['focus',0x468]]);calls.length=0;
 assert.equal(procedure(h,0x111,1,0),0);assert.equal(text(name),typed);assert.deepEqual(calls,[['get',0x468,-21],['set',0x468,-4,{old:true}]]);assert.deepEqual(f.events.at(-1),['end',1]);
 calls.length=0;procedure(h,0x111,2,0);assert.deepEqual(calls,[['get',0x468,-21],['set',0x468,-4,{old:true}]]);assert.deepEqual(f.events.at(-1),['end',2]);procedure(h,0x111,9,0);assert.deepEqual(f.events.at(-1),['help',0]);
 const wait=f.api.resolve(NATIVE_IMPORT_LEGACY_DIALOGS.waitNamed).procedure;assert.equal(wait({dialog:178},0x110,0,name),1);assert.equal(texts.get(0x490),`Please wait while ${typed} is imported ...`);assert.equal(wait(h,0x111,1,0),0);
 assert.equal(f.api.resolve(NATIVE_IMPORT_PETZ_DIALOGS.wait).procedure!==wait,true);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.deepEqual(NATIVE_IMPORT_LEGACY_BREEDS.dog.map(r=>r.module),['Great Dane.dog','Bulldog.dog','Chihuahua.dog','Scottie.dog','Mutt.dog']);assert.deepEqual(NATIVE_IMPORT_LEGACY_BREEDS.cat.map(r=>r.seed),[0x20e2,0x7721,0x52d1,0x221c,0x432]);
});
