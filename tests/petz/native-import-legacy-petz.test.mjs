import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals,NATIVE_IMPORT_PETZ_DIALOGS} from '../../web/petz/native-import-any-petz.js';
import {createNativeImportLegacyPetz,nativePrivateProfile,nativeLegacyLnzColors,nativeLegacyColorIndex,NATIVE_IMPORT_LEGACY_DIALOGS,NATIVE_IMPORT_LEGACY_BREEDS,NATIVE_IMPORT_LEGACY_PALETTE_TABLES} from '../../web/petz/native-import-legacy-petz.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
import {browserOpenFileFilter} from '../../web/petz/browser-open-file-picker.js';
import {LEGACY_NAMES} from './test-pets.js';
// The Dogz 1.0 (4c4160) and Catz 1.0 (4c3790) importers, their INI and LNZ
// colour reading (4c3a40/4c44a0/4c3ea0/4c3d70/4c3e20), the dialog procedures
// 4c57d0/4c5d00 and the types 0/1 of ImportAnyPetz 4c4ed0 over a scripted
// platform. Pet creation (4c5ea0) is a stubbed step here; the original-world
// test runs it. No original Dogz 1.0 or Catz 1.0 file was available: the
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
