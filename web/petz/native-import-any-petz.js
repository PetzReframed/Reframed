import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSmartMessageBox} from './native-smart-message-box.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeApplicationHelp} from './native-application-help.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetV2Validation} from './native-pet-v2-validation.js';
import {createNativeAdoptedFileMove} from './native-adopted-file-move.js';
import {createNativeAdoptedPetsDirectoryUpdate} from './native-adopted-pets-directory-update.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativePetzInfoReading} from './native-petz-info-reading.js';
import {createNativePetzInfoWriting} from './native-petz-info-writing.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from './native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {createNativeImportLegacyPetz} from './native-import-legacy-petz.js';
// File > Import From (main window 4046b0): Petz II... (0x4e46, 404b4b) and
// Petz 3... (0x4e47, 404c05) hold the pet-folder monitor 6597e4 (+14, ResetEvent),
// run ImportAnyPetz 4c4ed0 (type 2 or 3, not forced) and, when it imported a
// pet, show DoImportPetzIIWaitDialog 4c5e40 (dialog 178, 4c5d80), run
// DirSpyTask::UpdateAdoptedPets 41c510 on "\Adopted Petz", clear DlgGlobals
// +168, mark the monitor (+15, SetEvent, +14 = 0), remove the 0x862 notice it
// posted (PeekMessageA), JumpCutToCursor(0, true) and destroy the wait dialog.
// Dogz 1.0... (0x4e44) and Catz 1.0... (0x4e45) only run types 0 and 1 (no
// monitor, wait dialog or rescan): their importers 4c4160/4c3790 and the pet
// creation 4c5ea0 are native-import-legacy-petz.js. The Dogz 1.0 picker takes
// several files (Dogz.exe with its dogz.ini and saved.lnz), a browser boundary.
// ImportAnyPetz: a pet in the current scene (Host::GetHostSize, PetzMatch,
// flags 2) is warning 0x1bca/0x1bcb/0x1bfb ("Put Petz Away"); then
// DoGetUserNameIfNeededDialog 411190 (dialog 189, 410f80), dialog 168 (4c3590):
// Auto Search 0 or 1 ("Don't search network drives"), Manual Search 2, Cancel 3.
// Manual Search is GetOpenFileNameA (filter "Petz II Files"/"Petz 3 Files",
// *.pet, no title or folder, Flags 0x1000) and the type's importer with
// messages. Auto Search lists the fixed (and, unless excluded, network) drives
// C..Z, shows the modeless Progress dialog 169 (4c3770) and runs FindFiles::Find
// ("c:\", *.pet, 99) with the FindFiles subclass 5b6fcc (FoundFileProgress
// 4c3270, FoundAFile 4c32e0), which imports silently. Nothing imported is
// "Nothing Found" with MB_OK: its "Would you like to try searching yourself?"
// can never answer Yes (6), so the forced re-run (ImportAnyPetz(type, true))
// is unreachable, as in the original. The result is the import count 66a6a8.
// Petz II 4c46e0: CheckForValidV2Pet 4da2e0, ImportConfirmDlgProc 4c5980 on
// dialog 171 (Male 6, Female 7, Cancel 2), the whole file (under 65000 bytes)
// with LoadInfo +314 |= 0x400 (male) or 0x800 (female) and the LoadInfo
// checksum +31c (4d8030 over 800 bytes) rewritten, written as "%s\Adopted
// Petz\%s" or the first free "%s%d.pet" from 1. Petz 3 4c4b70: 4da600 (a
// 0xacb0002 LoadInfo and PetzInfo with both checksums, then the breed), dialog
// 192 (4c5bb0) and CopyFileA(.., 1) with the same names. A failed file step is
// error 0x12 with the system text.
// Browser boundaries: GetOpenFileNameA is a yielded {kind:'open-file'} that the
// page answers with the chosen file's path in browser storage, or null; the
// drives are the platform's _getdrive/_chdrive/GetDriveTypeA; CopyFileA and the
// Petz II output file are copyFileA/writeNativePetFileTask platform steps. The
// original fopen-failure branches read FILE+0xc of NULL (4c48fd, 4c49b2) and
// fault; here a failed open sets ERROR_ACCESS_DENIED and takes the error 0x12 path.
// FoundFileProgress's PeekMessageA/DispatchMessageA pump has no browser input
// while the native task holds the save boundary, so it is not run.
// Port addition: Petz 4... (command 61101; the original has no such row). A Petz 4
// .pet is a Petz 3 .pet: both executables write 0xacb0002, and the LoadInfo,
// PetzInfo, LnzInfo, Genome and VeterinaryHistory StreamIn of both read the same
// sizes in the same order, so 4c4b70 takes it unchanged. The row runs the Petz 3
// arm with ImportAnyPetz forced, which goes straight to Manual Search, and reads
// "Petz 4" in the strings that name Petz 3 (filter 0x1c09, invalid file 0x1c0b).
// Port addition: NATIVE_IMPORT_AUTO_SEARCH_CONTROL in PETZ_UI_HIDDEN or
// PETZ_UI_DISABLED takes Auto Search and its network box off dialog 168, which
// every import type shares; Manual Search and Cancel stay.
// Port addition: File > Local Files' Petz folder sends these commands with the
// file already chosen (world.nativeImportFileChosen() true while it does): the
// import then runs forced, as the Petz 4 row does, straight to Manual Search,
// whose file question the page answers with that file (browser-native-application.js).
export const NATIVE_IMPORT_PETZ_4_COMMAND=61101,NATIVE_IMPORT_AUTO_SEARCH_CONTROL='menu.file.import_from.auto_search';
export const NATIVE_IMPORT_PETZ_DIALOGS=Object.freeze({choice:Object.freeze({address:0x4c3590}),progress:Object.freeze({address:0x4c3770}),petz3:Object.freeze({address:0x4c5bb0}),wait:Object.freeze({address:0x4c5d80}),userName:Object.freeze({address:0x410f80})});
export const NATIVE_IMPORT_FIND_FILES_TABLE=Object.freeze({address:0x5b6fcc});
export function initializeNativeImportAnyPetzGlobals(world){
 for(const [key,value] of [['global66a6a8',0],['global66a680',0],['global66a6c8',null]])if(world[key]===undefined)world[key]=value;
}
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeImportAnyPetz(world){
 const fail=n=>{throw Error(`Native Import From requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals'),heap=()=>call('getNativeRuntimeMemory'),dlg=()=>call('getNativeApplicationGlobals');
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const length=p=>{const b=typeof p==='string'?ansi(p):bytes(p),n=b instanceof Uint8Array?b.indexOf(0):-1;if(n<0)fail('terminated ANSI text');return n;};
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p);return String.fromCharCode(...b.subarray(0,length(b)));};
 const put=(out,s)=>{if(s.length+1>out.length)fail('bounded native string copy');for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i)&255;out[s.length]=0;return out;};
 let petz4=false;
 const loadString=(module,id,out,n)=>{const result=call('loadStringA',module,id,out,n),at=text(out).indexOf('Petz 3');if(petz4&&at>=0)out[at+5]=0x34;return result;};
 const load=(id,out,n)=>loadString(shell().field518,id,out,n); //GetPetzString 441950
 const shellText=offset=>{const s=shell(),h=nativeRuntimeMemoryFor(s);if(h)return h.bytes(s,offset,0x100);const v=s[`field${offset.toString(16)}`];if(!(v instanceof Uint8Array))fail('Shell text bytes');return v;};
 const counter=(owner,key,delta)=>{owner[key]=(owner[key]+delta)|0;};
 const end=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result); //401ef0
 const help=()=>world.invokeNativeIntroHelp40a080===undefined?createNativeApplicationHelp(world,heap()).run(0):call('invokeNativeIntroHelp40a080',0); //DoHelpThing(false) 40a080
 const word=dog=>ansi(dog?'Dogz':'Catz'); //63ac44 / 63ac3c
 const owner=()=>nil(world.global66a6c8)?shell().field540:world.global66a6c8;
 function* frame(size,body){const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(size));try{const result=yield* body(raw,(o,n)=>memory.bytes(raw,o,n));memory.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}}
 const smart=(hwnd,textId,titleId,flags,...args)=>createNativeSmartMessageBox(petz4?Object.assign(Object.create(world),{loadStringA:loadString}):world).showTask(hwnd,textId,titleId,flags,...args); //WarnErr::SmartMessageBox 401df0
 function* modal(id,parent,procedure,param){counter(dlg(),'field34',1);const result=yield Object.freeze({kind:'dialog',module:shell().field518,id,parent,procedure,param});if(!Number.isInteger(result))fail('DialogBoxParamA integer result');return result;}
 // GetFilenameWOExtension 490320: the text after the last '\' (all of it when
 // there is none or it ends the path), cut at its last '.'.
 function stem(out,path){const s=text(path),cut=s.lastIndexOf('\\'),base=cut<0||cut===s.length-1?s:s.slice(cut+1);put(out,base);const dot=base.lastIndexOf('.');if(dot>=0)out[dot]=0;return out;}
 // "%d = " and FormatMessageA(FROM_SYSTEM) after it, capacity 0x204 - length, then error 0x12 (401430) with the pet name.
 function* copyError(path,name){
  call('sprintf',path,ansi('%d = '),call('getLastError'));const n=length(path),code=call('getLastError');path[n]=0;
  if(code!==0)call('formatMessageA',0x1000,null,code,0x400,path.subarray(n),0x204-n,null);
  yield* createNativeErrorMessage(world).showTwo(0x12,path,name,0x15a1,0x15a2,0x84a50000,1);
 }
 // "%s\Adopted Petz\%s%d.pet" from 1 until fopen(.., "rb") fails.
 function freeName(path,name){for(let i=1;;i++){call('sprintf',path,ansi('%s\\Adopted Petz\\%s%d.pet'),shell().field38,name,i);const file=call('fopen',path,ansi('rb'));if(nil(file))return;call('fclose',file);}}
 // 4da600: frame 0x5c670 (ifstream +c, LoadInfo +5b8, PetzInfo +9e8). Returns
 // the species, -1 (no file, or a LoadInfo/PetzInfo checksum or version other
 // than 0xacb0002), or 5 when the catalog has no breed of that species and name;
 // the breed lookup also runs for an invalid file that opened.
 function validateV3(path){
  const memory=heap(),initial=call('getNativePetSaveStackBytes',0x5c670);if(!(initial instanceof Uint8Array)||initial.length!==0x5c670)fail('actual 0x5c670 automatic frame');
  const raw=memory.registerStackStorage(initial),header=createNativeBreedLoadInfo(world).construct(memory.bytes(raw,0x5b8,0x430)),info=constructNativePetzInfo(memory.bytes(raw,0x9e8,0x5bc88),world),good=input=>(input.rdstate??(input.failed?2:0))===0;let input;
  const retire=()=>{createNativePetzInfoDestruction(world).destroy(info);memory.releaseStackStorage(raw);};
  try{
   input=call('constructNativePetSaveFileInput',createNativeModuleLoading(world).resolve(path,null),0xa1,call('getNativePetSaveFileOpenProtection'),1);
   if(input.fileDescriptor===-1){call('destroyNativePetSaveFileInput',input);input=undefined;retire();return -1;}
   createNativeLoadInfoReading(world).read(header,input);let valid=false;
   if(good(input)){
    const stored=header.field31c&65535;header.field31c=0;const out=createNativePetSaveOutput();createNativePetSaveWriting(world).writeLoadInfo(header,out);
    if(stored===out.checksum&&header.field318===0xacb0002){const expected=header.field31e&65535;createNativePetzInfoReading(world).read(info,input);if(good(input)){const o=createNativePetSaveOutput();createNativePetzInfoWriting(world).write(info,o);valid=expected===o.checksum;}}
   }
   let result=valid?header.field310:-1;
   const found=createNativeDownloadRegistry(world,memory).find(header.field310,row=>{const a=header.field102,b=row.field102;for(let i=0;;i++){if(i>=a.length||i>=b.length)fail('terminated breed names');if(a[i]!==b[i])return false;if(a[i]===0)return true;}}); //_MatchByName 5b67f8
   if(found===null)result=5;
   call('destroyNativePetSaveFileInput',input);input=undefined;retire();return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(input!==undefined)call('destroyNativePetSaveFileInput',input);createNativePetzInfoDestruction(world).destroy(info);memory.releaseStackStorage(raw);}throw error;}
 }
 const validateV2=path=>world.checkNativeV2Pet4da2e0===undefined?createNativePetV2Validation(world,heap()).check(path):call('checkNativeV2Pet4da2e0',path);
 // The shared front of 4c46e0/4c4b70: the type check (when asked), the import
 // sex flag and the error messages; null means stop with 0.
 function* check(source,validate,report,dog,result,invalidText){
  if(!validate)return dog;
  if(result===-1){if(report){yield* smart(owner(),invalidText,0x1bbf,0x10,source);return null;}}
  else{
   if(result===5){yield* smart(owner(),0x1c06,0x1bbf,0x30,source);return null;}
   if((shell().field278===1&&result===0)||(shell().field278===0&&result===1)){const running=word(shell().field278===1),file=word(result===1);yield* smart(owner(),0x1c00,0x1bbf,0x30,file,running);return null;}
  }
  return result===1?1:0;
 }
 // 4c4b70: frame 0x31c (record +10/+14, destination +18 (0x204), name +21c).
 function* petz3(source,title,dog,report,validate){
  world.global66aa28=0xacb0002;
  return yield* frame(0x31c,function*(raw,at){
   const flag=yield* check(source,validate,report,dog,validate?validateV3(source):0,0x1c0b);if(flag===null)return 0;
   const memory=heap(),path=at(0x18,0x204),name=at(0x21c,0x100);stem(name,title);call('sprintf',path,ansi('%s\\Adopted Petz\\%s'),shell().field38,title);
   memory.writePointer(raw,0x10,name);at(0x14,1)[0]=flag;
   if((yield* modal(0xc0,owner(),NATIVE_IMPORT_PETZ_DIALOGS.petz3,memory.bytes(raw,0x10,8)))===2)return 1;
   let copied=yield* copyFile(source,path);
   while(!copied){if(call('getLastError')!==0x50){yield* copyError(path,name);return 0;}freeName(path,name);copied=yield* copyFile(source,path);}
   world.global66a6a8=(world.global66a6a8+1)|0;return 1;
  });
 }
 const copyFile=function*(source,target){return Number(yield* resolveNativeTaskResultTask(call(world.copyNativePetFileTask===undefined?'copyFileA':'copyNativePetFileTask',source,target,1)))!==0;};
 const writeFile=function*(target,data){return Number(yield* resolveNativeTaskResultTask(call(world.writeNativePetFileTask===undefined?'writeNativeFileA':'writeNativePetFileTask',target,data)))!==0;};
 // 4c46e0: frame 0x324 (record +10/+14, dialog result +18, destination +20 (0x204), name +224).
 function* petzII(source,title,dog,report,validate){
  return yield* frame(0x324,function*(raw,at){
   const flag=yield* check(source,validate,report,dog,validate?validateV2(source):0,0x1bff);if(flag===null)return 0;
   const memory=heap(),path=at(0x20,0x204),name=at(0x224,0x100);stem(name,title);call('sprintf',path,ansi('%s\\Adopted Petz\\%s'),shell().field38,title);
   memory.writePointer(raw,0x10,name);at(0x14,1)[0]=flag;
   const sex=yield* modal(0xab,owner(),NATIVE_IMPORT_CONFIRM_DIALOG,memory.bytes(raw,0x10,8));if(sex===2)return 1;
   for(;;){
    if(createNativeAdoptedFileMove(world,memory).exists(path))call('setLastError',0x50); //XSystem::DoesFileExist 441770
    else{
     const input=call('fopen',source,ansi('rb'));
     if(nil(input))call('setLastError',5); //original: SetLastError(NULL->_flag & 0x20) faults
     else{
      const buffer=allocate(65000),data=memory.bytes(buffer,0,65000),count=call('fread',data,1,65000,input);
      if(input.flagc&0x20){call('setLastError',input.flagc&0x20);call('freeNativePetConstruction',buffer);}
      else if(!(input.flagc&0x10)){call('setLastError',0x18);call('freeNativePetConstruction',buffer);}
      else{
       call('fclose',input);const view=new DataView(data.buffer,data.byteOffset,800);view.setUint16(0x31c,0,true);
       view.setUint32(0x314,(view.getUint32(0x314,true)|(sex!==7?0x400:0x800))>>>0,true);
       let sum=0;for(let i=0;i<800;i++)sum=(sum+data[i])|0;view.setUint16(0x31c,sum&65535,true); //PetzInfo::CheckSum 4d8030
       const written=yield* writeFile(path,data.slice(0,count));call('freeNativePetConstruction',buffer);
       if(written){world.global66a6a8=(world.global66a6a8+1)|0;return 1;}
      }
     }
    }
    if(call('getLastError')!==0x50)break;
    freeName(path,name);
   }
   yield* copyError(path,name);return 0;
  });
 }
 function allocate(n){const value=call('allocateNativePetConstruction',n);if(!nil(value))return value;const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Import From allocation failed'),{nativeCode:error.code});} //PetzNew 463ff0
 const legacy=createNativeImportLegacyPetz(world);
 // FindFiles subclass 5b6fcc: +218 drive "x:\", +224 import type, +228 "<game>\Adopted Petz\".
 function foundFileProgress(path){call('setDlgItemTextA',world.global66a6c8,0x472,path);call('updateWindow',world.global66a6c8);return Number(world.global66a680)&255?0:1;} //4c3270
 // 4c32e0: frame 0x200 (the path); always 0, so nothing is listed. Its
 // importers run without their report and type check (param_5 0); their
 // dialogs cannot suspend this synchronous FindFiles walk, which the browser
 // drive (no listable root) never reaches.
 function foundAFile(raw,directory,name){
  const memory=heap(),at=(o,n)=>memory.bytes(raw,o,n),type=new DataView(at(0x224,4).buffer,at(0x224,4).byteOffset,4).getInt32(0,true),local=memory.registerStackStorage(new Uint8Array(0x200)),path=memory.bytes(local,0,0x200);
  try{
   put(path,text(at(0x218,12))+text(directory));
   if(type===0)runNativeSynchronousTask(legacy.dogz(path,0));
   if(type===1){put(path,text(path)+text(name));runNativeSynchronousTask(legacy.catz(path,0));}
   if(type===2||type===3)body:{
    if(call('stricmp',path,at(0x228,260))===0)break body;put(path,text(path)+text(name));
    const result=type===2?validateV2(path):validateV3(path);if(result===-1||result===5)break body;
    const species=shell().field278;if(species!==2&&!(species===1&&result===1)&&!(shell().field278===0&&result===0))break body;
    runNativeSynchronousTask((type===2?petzII:petz3)(path,name,result===1?1:0,0,0));
   }
   memory.releaseStackStorage(local);return 0;
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(local);throw e;}
 }
 function fileList(){const local=Object.create(world);local.invokeNativePetSaveFileListVirtual=(raw,table,slot,...args)=>{if(table!==NATIVE_IMPORT_FIND_FILES_TABLE)return call('invokeNativePetSaveFileListVirtual',raw,table,slot,...args);return slot===0?foundFileProgress(...args):foundAFile(raw,...args);};return createNativePetSaveFileList(local);}
 // 4c4ed0 frame 0x8fc: dialog result +10, PetzMatch +14, messages +28, saved
 // drive +24, OPENFILENAMEA +68, drive flags +b4, filter/pattern +d0 (0x100),
 // file +1d0 (0x200), FindFiles +3d0 (subclass fields to +32c) and file title +6fc.
 function* importTask(type,force){
  return yield* frame(0x8fc,function*(raw,at){
   const memory=heap(),views=createNativeHeapRecordViews(memory,raw),files=fileList(),list=at(0x3d0,0x32c),frames=createNativeWorldFrameOutput(world);
   files.construct(list);memory.writePointer(list,0,NATIVE_IMPORT_FIND_FILES_TABLE);
   const messages=new DataView(at(0x28,0x40).buffer,at(0x28,0x40).byteOffset,0x40);[0x1bca,0x1bcb,0x1bfb,0x1bfb,0x1bf7,0x1bf8,0x1bfc,0x1bfc,0x1bf9,0x1bfa,0x1bfd,0x1c09,0x1bc7,0x1bc8,0x1bfe,0x1c0a].forEach((v,i)=>messages.setInt32(i*4,v,true));
   world.global66a6a8=0;world.global66a680=0;
   const adopted=at(0x5f8,260);put(adopted,text(shell().field38)+'\\Adopted Petz\\');
   for(const o of[0x14,0x18,0x1c])views.pointers.add(o);const match=frames.constructPredicate(views.record(0x14,16),0);match.field0=Object.freeze({address:0x5a76e0}); //PetzMatch
   let count;try{count=createNativeSceneCandidateQuery(world).count(world.global66a820,match,2);}catch(e){if(Number.isInteger(e?.nativeCode))frames.destroyPredicate(match);throw e;}frames.destroyPredicate(match); //Host::GetHostSize 4c13d0
   const finish=value=>{files.destroy(list);return value;};
   if(count!==0){yield* smart(shell().field540,messages.getInt32(type*4,true),0x1bcc,0x30);return finish(0);}
   yield* userName();
   counter(shell(),'field550',1);world.global6587ec=0;world.global6587ed=0;
   let result=2,network=0;
   if(!force){
    const parent=call('isWindowVisible',shell().field540)?shell().field540:null;
    result=yield* modal(0xa8,parent,NATIVE_IMPORT_PETZ_DIALOGS.choice,type);
    if((result>>>0)<=3){if(result===3){counter(shell(),'field550',-1);return finish(world.global66a6a8);}if(result===0)network=1;}
   }
   if(result===2){
    const ofn=at(0x68,0x4c),filter=at(0xd0,0x100),file=at(0x1d0,0x200),title=at(0x6fc,0x200);ofn.fill(0);
    if(type===0){put(file,'dogz.exe');load(0x1bf9,filter,0x100);}
    else{load(type===1?0x1bf8:0x1bfc,file,0x200);load([0,0x1bfa,0x1bfd,0x1c09][type],filter,0x100);}
    const n=length(filter);for(let i=0;i<n;i++)if(filter[i]===0x40)filter[i]=0;
    for(const o of[4,8,0xc,0x10,0x1c,0x24,0x2c,0x30,0x3c,0x44,0x48])views.pointers.add(0x68+o);
    const record=views.record(0x68,0x4c);Object.assign(record,{field0:0x4c,field4:shell().field540,field8:shell().field518,fieldc:filter,field10:null,field14:0,field18:0,field1c:file,field20:0x200,field24:title,field28:0x200,field2c:null,field30:null,field34:0x1000});
    let accepted;
    if(world.getOpenFileNameATask!==undefined)accepted=Number(yield* resolveNativeTaskResultTask(call('getOpenFileNameATask',record)))!==0;
    else{const chosen=yield Object.freeze({kind:'open-file',title:null,initialDirectory:null,initialFile:text(file),filter:String.fromCharCode(...filter.subarray(0,n)),flags:0x1000,maxFile:0x200,maxFileTitle:0x200,...(type===0?{multiple:true}:{})});accepted=chosen!==null;
     if(accepted){const paths=Array.isArray(chosen)?chosen.map(String):[String(chosen)],path=paths.find(p=>/\\dogz\.exe$/i.test(p))??paths[0],cut=path.lastIndexOf('\\'),dot=path.lastIndexOf('.');if(path.length+1>0x200||cut<0)fail('a chosen path within nMaxFile');put(file,path);put(title,path.slice(cut+1));const v=new DataView(ofn.buffer,ofn.byteOffset,0x4c);v.setUint16(0x38,cut+1,true);v.setUint16(0x3a,dot>cut?dot+1:path.length,true);}}
    if(accepted){
     if(type===0){put(title,text(file));const cut=text(title).lastIndexOf('\\');if(cut>=0)title[cut+1]=0;yield* legacy.dogz(title,1);}
     else if(type===1)yield* legacy.catz(file,1);
     else if(type===2)yield* petzII(file,title,0,1,1);
     else{world.global66aa28=0xacb0002;yield* petz3(file,title,0,1,1);}
    }
    counter(shell(),'field550',-1);return finish(world.global66a6a8);
   }
   // Auto Search (also a DialogBoxParamA failure above 3).
   const saved=call('getdrive'),flags=at(0xb4,26);flags.fill(0);
   for(let drive=3;drive<=26;drive++){if(call('chdrive',drive)!==0)continue;const kind=call('getDriveTypeA',null);if(kind!==5&&(kind!==4||network))flags[drive-1]=1;}
   call('chdrive',saved);
   world.global66a6c8=call('createDialogParamA',shell().field518,0xa9,shell().field540,NATIVE_IMPORT_PETZ_DIALOGS.progress,0);call('showWindow',world.global66a6c8,5);call('updateWindow',world.global66a6c8);
   new DataView(list.buffer,list.byteOffset+0x224,4).setInt32(0,type,true);
   const pattern=at(0xd0,0x100);if(type===3)world.global66aa28=0xacb0002;load([0x1bf7,0x1bf8,0x1bfc,0x1bfc][type],pattern,0x100);
   if(call('stricmp',pattern,ansi('*.dog'))===0)put(pattern,'dogz.exe');
   for(let i=0;i<26;i++)if(flags[i]){const drive=at(0x5e8,12);put(drive,'*:\\');drive[0]=0x61+i;files.enumerate(list,drive,pattern,99);} //FindFiles::Find 4784a0
   call('destroyWindow',world.global66a6c8);world.global66a6c8=null;counter(shell(),'field550',-1);
   if(world.global66a6a8===0&&result!==2){const answer=yield* smart(shell().field540,messages.getInt32(0x30+type*4,true),0x1bc6,0);if(answer===6)yield* importTask(type,1);}
   return finish(world.global66a6a8);
  });
 }
 // DoGetUserNameIfNeededDialog 411190: an empty or "unknown" (0x1c02) owner, outside another modal (Shell +550), gets dialog 189.
 function* userName(){
  const unknown=new Uint8Array(0x34);load(0x1c02,unknown,0x32);const owner=shellText(0x240);
  if(length(owner)!==0&&text(owner)!==text(unknown))return;
  if(shell().field550!==0)return;
  counter(shell(),'field550',1);world.global6587ec=0;world.global6587ed=0;
  const buffer=bytes(world.global659424);if(!(buffer instanceof Uint8Array))fail('global659424');put(buffer,text(shellText(0x240)));
  const result=yield* modal(0xbd,shell().field540,NATIVE_IMPORT_PETZ_DIALOGS.userName,0);
  if(result!==0)put(shellText(0x240),text(buffer));
  counter(shell(),'field550',-1);
 }
 // 410f80: the name edit 0x4bb is subclassed with 40ea10; OK keeps the
 // filtered (441840) owner in 659424, or error 0x1c and reselects the text.
 const item=(h,id)=>call('getDlgItem',h,id);
 const restore=h=>call('setWindowLongA',item(h,0x4bb),-4,call('getWindowLongA',item(h,0x4bb),-21));
 const INVALID=new Set([...'\\/:*?<>|"'].map(c=>c.charCodeAt(0)).concat(0));
 function* userNameCommand(h,id){
  if(id===2){restore(h);end(h,0);return 1;}
  if(id!==1)return 0;
  const owner=bytes(world.global659424);call('getDlgItemTextA',h,0x4bb,owner,0x100);
  let n=owner.indexOf(0);while(n>0&&owner[n-1]===32)owner[--n]=0;put(owner,text(owner).split('').filter(c=>!INVALID.has(c.charCodeAt(0))).join('')); //441840
  if(length(owner)===0){
   world.global6696c0=0x1c;world.global6444a8[0]=0;world.global6448a8[0]=0; //401220(0x1c, 0x158b, 0x1589, 0x40, 1)
   if(Number(world.global6587d0)&255){const memory=heap(),row=memory.registerStackStorage(new Uint8Array(20));world.global658638=0x1589;world.global65863c=0x158b;world.global65864c=0x40;new DataView(row.buffer,row.byteOffset,20).setInt32(0,6,true);try{createNativeApplicationNotice(world).queue(world.global6587e0,row);}finally{memory.releaseStackStorage(row);}world.global658688=world.global6696c0;}
   else yield* createNativeErrorMessage(world).message(0x158b,0x1589,0x40,1);
   call('setDlgItemTextA',h,0x4bb,owner);call('setFocus',item(h,0x4bb));call('sendMessageA',item(h,0x4bb),0xb1,0,-1);return 1;
  }
  restore(h);end(h,1);return 1;
 }
 function userNameProcedure(h,message,wp,lp){
  if(message===0x110){const old=call('setWindowLongA',item(h,0x4bb),-4,NATIVE_ADOPTION_DIALOGS.edit);call('setWindowLongA',item(h,0x4bb),-21,old);call('setDlgItemTextA',h,0x4bb,world.global659424);return 1;}
  if(message===0xf){const memory=heap(),ps=memory.registerStackStorage(new Uint8Array(64));try{const dc=call('beginPaint',h,ps),palette=world.global6626a8;if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}call('endPaint',h,ps);}finally{memory.releaseStackStorage(ps);}return 0;}
  if(message===0x10){restore(h);end(h,0);return 1;}
  if(message===0x111){const step=userNameCommand(h,wp&65535).next();if(!step.done)fail('a MessageBox owner for dialog 189');return step.value;}
  return 0;
 }
 async function userNameProcedureAsync(h,message,wp,lp){
  if(message!==0x111)return userNameProcedure(h,message,wp,lp);
  const task=userNameCommand(h,wp&65535);let step=task.next();
  while(!step.done){if(step.value?.kind!=='message-box'||typeof world.resolveNativeMessageBox!=='function')fail('a MessageBox owner for dialog 189');step=task.next(await world.resolveNativeMessageBox(step.value));}
  return step.value;
 }
 // 4c3590, dialog 168: frame 0x244 (ids +0, name +10 (0x32), template +44, text +140).
 function choiceProcedure(h,message,wp,lp){
  if(message===0x110){
   const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x244)),at=(o,n)=>memory.bytes(raw,o,n);
   try{const name=at(0x10,0x32),template=at(0x44,0x100),out=at(0x140,0x100);call('getDlgItemTextA',h,[0x46f,0x470,0x472,0x51e][lp],name,0x32);
    for(const id of[0x469,0x46a,0x491]){call('getDlgItemTextA',h,id,template,0x100);call('sprintf',out,template,name);call('setDlgItemTextA',h,id,out);}
    call('checkDlgButton',h,0x46e,1);
    const policy=world.nativeUiAvailability,key=NATIVE_IMPORT_AUTO_SEARCH_CONTROL;if(policy&&!policy.allowed(key))for(const id of[1,0x46e]){call('enableWindow',item(h,id),0);if(policy.hidden(key))call('showWindow',item(h,id),0);}
    memory.releaseStackStorage(raw);return 1;
   }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
  }
  if(message===0x111){const id=wp&65535;if(id===1)end(h,call('isDlgButtonChecked',h,0x46e)?1:0);else if(id===2)end(h,3);else if(id===9)help();else if(id===0x471)end(h,2);}
  return 0;
 }
 function progressProcedure(h,message,wp){if(message===0x111&&(wp&65535)===2)world.global66a680=1;return 0;} //4c3770
 // 4c5bb0, dialog 192: frame 0x400 (template +0, text +200); lParam is the
 // 4c4b70 record (+0 name, +4 Dogz flag).
 function petz3Procedure(h,message,wp,lp){
  if(message===0x110){
   const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x400)),template=memory.bytes(raw,0,0x200),out=memory.bytes(raw,0x200,0x200);
   try{const name=memory.readPointer(lp,0),species=word(memory.bytes(lp,4,1)[0]);
    call('getDlgItemTextA',h,0x46b,template,0x200);call('sprintf',out,template,species,name,name,species);call('setDlgItemTextA',h,0x46b,out);
    call('getDlgItemTextA',h,0x46d,template,0x200);call('sprintf',out,template,name,name,name);call('setDlgItemTextA',h,0x46d,out);
    memory.releaseStackStorage(raw);return 1;
   }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
  }
  if(message===0x111){const id=wp&65535;if(id===1)end(h,1);else if(id===2)end(h,2);else if(id===9)help();}
  return 0;
 }
 // 4c5d80, dialog 178: string 0x1c03 for one pet, 0x1c04 ("%d Petz") for more.
 function waitProcedure(h,message,wp,lp){
  if(message!==0x110)return 0;
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x200)),format=memory.bytes(raw,0,0x100),out=memory.bytes(raw,0x100,0x100);
  try{load(0x1c03+(lp>1?1:0),format,0x100);if(lp>1)call('sprintf',out,format,lp);else put(out,text(format));call('setDlgItemTextA',h,0x490,out);memory.releaseStackStorage(raw);return 1;}
  catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 // 404b4b (Petz II) and 404c05 (Petz 3, and the port's Petz 4 row); the Dogz 1.0
 // and Catz 1.0 arms (0x4e44/0x4e45) only run ImportAnyPetz(0 or 1, false).
 function* command(id){
  petz4=id===NATIVE_IMPORT_PETZ_4_COMMAND;const chosen=typeof world.nativeImportFileChosen==='function'&&world.nativeImportFileChosen()===true;
  if(id===0x4e44||id===0x4e45){yield* importTask(id-0x4e44,chosen?1:0);return 1;}
  const type=id===0x4e46?2:3,monitor=world.global6597e4;if(!nil(monitor)){monitor.flag14=1;call('resetEvent',monitor.field0);}
  const count=yield* importTask(type,petz4||chosen?1:0);
  if(count>0){
   counter(dlg(),'field34',1);const wait=call('createDialogParamA',shell().field518,0xb2,shell().field540,NATIVE_IMPORT_PETZ_DIALOGS.wait,count);call('showWindow',wait,5);call('updateWindow',wait); //DoImportPetzIIWaitDialog 4c5e40
   yield* resolveNativeTaskResultTask(world.updateNativeAdoptedPets41c510===undefined?createNativeAdoptedPetsDirectoryUpdate(world).updateTask(world.global6597e4,'\\Adopted Petz'):call('updateNativeAdoptedPets41c510',world.global6597e4,'\\Adopted Petz'));
   dlg().flag168=0;
   const after=world.global6597e4;if(!nil(after)){after.flag15=1;call('setEvent',after.field0);after.flag14=0;}
   yield* frame(28,function*(raw){call('peekMessageA',raw,shell().field540,0x862,0x862,1);});
   call('resetNativeAlpoInputCursor',world.global663238,0,1); //XCursor::JumpCutToCursor 45f0f0(0, true)
   call('destroyWindow',wait);return 1;
  }
  const after=world.global6597e4;if(!nil(after)){call('setEvent',after.field0);after.flag14=0;}
  return 1;
 }
 const procedures=new Map([[NATIVE_IMPORT_PETZ_DIALOGS.choice,{procedure:choiceProcedure}],[NATIVE_IMPORT_PETZ_DIALOGS.progress,{procedure:progressProcedure}],[NATIVE_IMPORT_PETZ_DIALOGS.petz3,{procedure:petz3Procedure}],[NATIVE_IMPORT_PETZ_DIALOGS.wait,{procedure:waitProcedure}],[NATIVE_IMPORT_PETZ_DIALOGS.userName,{procedure:userNameProcedure,procedureAsync:userNameProcedureAsync}]]);
 return{command,importTask,petzII,petz3,validateV3,foundFileProgress,foundAFile,userName,resolve:entry=>procedures.get(entry)??legacy.resolve(entry)};
}
