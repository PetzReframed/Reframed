import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeCasePetPopup,nativePetPopupLabelCapacity} from './native-case-pet-popup.js';
import {createNativeCaseIconCache} from './native-case-icon-cache.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeApplicationHelp} from './native-application-help.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativePetColorRestore} from './native-pet-color-restore.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeApplicationStartupOptions} from './native-application-startup-options.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {createNativeFamilyTree,initializeNativeFamilyTreeGlobals} from './native-petz-family-tree.js';
// Petz Profile: DoPetProfileDialog 415650..4157a8 (command 14, the species icon
// on a Case slot button), dialog 183 procedure 4140d0..4155f2, the MatchStatus
// code 413f70..4140c5 and the Case slot name refresh 4e5050..4e50ec that
// command 14 runs after the dialog. The procedure frame is 0x8680 bytes:
// age index +14 (2 before the age tests), time_t +30, ten 50-byte texts
// +4c..+23f (the four PetzText words, then breed, gender, Adopted:/Born:, date,
// age word, Spayed/Neutered, Yes/No, Pregnant: and Yes/No, certificate),
// PAINTSTRUCT +240, format +280 (0x200), "%s the %s"/MatchStatus +480 (0x200)
// and the Petz Info / comment text +680 (0x7fff).
// Comments typed for a pet wait in the CommentInfo vector 6590e8/6590ec/6590f0
// (0x14-byte rows: CommentInfo, pet index +10). OK copies each waiting row into
// that pet's PetzInfo +5bbbc comment, which the pet file stores; OK, Cancel,
// Close and Return empty the vector. Rows are records here; their text is owned
// native storage as in TextInfo. The vector's own storage block is not modelled.
// Pick A Pet's 4131a0 subclass is installed and at once restored (41434e..414377),
// so 658fb0 keeps the default Button procedure.
// Help (9) runs DoHelpThing(false) 40a080. Spay/Neuter (0x525) runs
// DoSpayPetDialog 40dbf0: a pregnant pet (+5bb90) gets error 0x3b (401220), an
// already spayed one (+5bbb1) error 0x3c (401430), otherwise dialog 184
// (40d7d0) and its confirmation 185 (40da10), both parented to the main window;
// unless either returns 2 (No/Close), PetzInfo +5bbb1 becomes 1, which the pet
// file keeps at its next save. These modal steps suspend the procedure (procedureAsync).
// Rename (0x523) runs DoRenamePetDialog 40fc30: dialog 160 with the naming
// procedure 40ea70, then the old Adopted Petz file is deleted and the pet saved
// under its new name (4d9d20). Restore Original Colors (0x526) runs
// DoRestorePetColor 40ce00. Return (0x4f4) runs 40def0: dialogs 161/162
// (procedure 40dda0), the file moves to Returned Petz (numbered from 2 when the
// name is taken), the roster rows are erased, the Case slots are re-indexed
// (4e4ff0) and the profile closes with 0. File operations are yielded intents;
// in the page procedureAsync hands the whole task to runNativeDialogPersistence.
// Pick A Pet (0x4a2) shows popup 412e50 through WinMenu::PFTrackPopupMenu
// 407cc0; its rows 3000..3999 re-initialize the dialog for that pet. Family
// Tree (0x4a3) shows popup 413000 through TrackPopupMenu, or brings an open tree
// window (659544) forward; a generations row (28000..28999) opens the Family Tree
// window 413dc0 (native-petz-family-tree.js) and returns 0. A pet still marked
// for its Petz II sex (LoadInfo +314 & 0xc00) first gets dialog 167
// (ImportConfirmDlgProc 4c5980), from 415650 and from a Pick A Pet row.
// Copy (0x524) runs DoCopyPetDialog 40d370 (GetSaveFileNameA, CopyFileA).
export const NATIVE_PETZ_PROFILE_DIALOG=Object.freeze({address:0x4140d0});
export const NATIVE_PETZ_PROFILE_PICK_BUTTON=Object.freeze({address:0x4131a0});
export const NATIVE_SPAY_DIALOG=Object.freeze({address:0x40d7d0}),NATIVE_SPAY_CONFIRM_DIALOG=Object.freeze({address:0x40da10});
export const NATIVE_RETURN_PET_DIALOG=Object.freeze({address:0x40dda0}),NATIVE_IMPORT_CONFIRM_DIALOG=Object.freeze({address:0x4c5980});
const FRAME=0x8680,TEXT=0x32,ALPHABET='123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
export function initializeNativePetzProfileGlobals(world){
 for(const [key,value] of [['global658a94',0],['global65954c',0],['global658fb0',null],['global659544',null],['global658870',0],['global658be8',0],['global658878',0]])if(world[key]===undefined)world[key]=value;
}
export function createNativePetzProfile(world){
 const fail=n=>{throw Error(`Native Petz Profile requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals'),heap=()=>call('getNativeRuntimeMemory');
 const identity=createNativePetIdentityInfo(world),item=(h,id)=>call('getDlgItem',h,id);
 const info=i=>heap().readPointer(global('global66aa10'),Math.imul(i,16)+12);
 const row=i=>heap().bytes(global('global66aa00'),Math.imul(i,0x430),0x430),rowData=i=>{const b=row(i);return new DataView(b.buffer,b.byteOffset,b.length);};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const length=p=>{const b=bytes(p),n=b instanceof Uint8Array?b.indexOf(0):-1;if(n<0)fail('terminated ANSI text');return n;};
 const strcpy=(out,source)=>{const s=bytes(source),n=length(s)+1;if(n>out.length)fail('bounded native string copy');out.set(s.subarray(0,n));};
 const load=(id,out,n)=>call('loadStringA',shell().field518,id,out,n);
 // 4ba090 with 412e10/41b5d0: a CommentInfo row (empty text, time(), pet index +10).
 const comment=index=>({field0:Object.freeze({address:0x5a79d4}),field4:null,field8:0,fieldc:call('nextUnixTime',null),field10:index});
 function rows(){
  if(!(global('global658870')&1)){world.global658870|=1;world.global6590e8=[];} //41b300(0): the vector is built on the first message
  return world.global6590e8;
 }
 const find=index=>rows().find(entry=>entry.field10===index)??null;
 function waiting(index){let entry=find(index);if(!entry){entry=comment(index);rows().push(entry);}return entry;}
 // 412df0(0) per row (TextInfo frees its text) and the empty reallocation.
 function clear(){const list=rows();for(const entry of list)if(!nil(entry.field4)){call('freeNativePetConstruction',entry.field4);entry.field4=null;}list.length=0;}
 function keep(h,frame){const entry=waiting(global('global658a94')),text=frame(0x680,0x7fff);call('getDlgItemTextA',h,0x4a0,text,0x7fff);identity.adoptText(entry,text,-1);}
 function close(h,result,restore=true){if(restore)call('setWindowLongA',item(h,0x4a2),-4,global('global658fb0'));world.global65954c=0;clear();if(!nil(global('global659544')))call('destroyWindow',world.global659544);
  if(world.closeNativeIntroDialog401ef0===undefined)createNativeIntroDialog(world,heap()).close(h,result);else call('closeNativeIntroDialog401ef0',h,result); //CleanEndDialog
 }
 // 413f70: the ten decimal digits of PetzInfo +5bc00 mixed with four rand()
 // values into "DRDD-RDDR-DDRD" over the 33-letter alphabet 5a7848.
 function matchStatus(id,out){
  const d=new Array(10);let n=id|0;for(let k=0;k<10;k++){d[9-k]=n%10;n=(n/10)|0;}
  const r=[];for(let k=0;k<4;k++)r.push(((call('nextRandom')|0)>>2)%33);
  if(d[1]>0)d[3]+=2;if(d[0]>0)d[2]+=2;
  d[2]=(r[3]+r[0]+d[2])%33;d[3]=(r[2]+r[1]+d[3])%33;d[6]=(d[6]+r[2]+r[0])%33;d[8]=(d[8]+r[1]+r[3])%33;
  let c=(r[3]%8)+2,next=0,text='';const letter=v=>{if(v<0||v>=33)fail('non-negative MatchStatus digits');return ALPHABET[v];};
  for(let k=0;k<8;k++){text+=letter(d[c]);c++;if(c>=10)c=2;if(k===2)text+='-';if(k%2===0)text+=letter(r[next++]);if(k===4)text+='-';}
  out.set(Uint8Array.from(text+'\0',ch=>ch.charCodeAt(0)));return out;
 }
 // Age trait 8 through PetzInfo +9b0 (+160 virtual +c, 45b580 for 5a95bc).
 function age(pet){const trait=nativePetzInfoTraits(pet.field9b0?.field0)?.[8];if(trait?.field0?.address!==0x5a95bc)fail('age trait virtual 45b580');return trait.field4|0;}
 // 4d7170: species pair of Shell labels 66a948, a breed's own words from the Case icon cache.
 function petzText(type,index){
  const owner=global('global66a948'),data=rowData(index),fallback=heap().readPointer(owner,(data.getInt32(0x310,true)===0?8:0)+type*4),flags=data.getUint32(0x314,true);
  if((flags&8)||!(flags&1)||(flags&16)){const cached=world.getNativeCasePetIconCache4d6950===undefined?createNativeCaseIconCache(world).get(global('global66a920'),row(index)):call('getNativeCasePetIconCache4d6950',global('global66a920'),row(index)),text=heap().readPointer(cached,8+type*4);if(bytes(text)[0]!==0)return text;}
  return fallback;
 }
 function scanWords(source,outputs){ //sscanf "%s %s %s %s" (63b834)
  const words=String.fromCharCode(...bytes(source).subarray(0,length(source))).split(/[\x09-\x0d ]+/).filter(Boolean);
  if(words.length<outputs.length)fail('four PetzText words');words.slice(0,outputs.length).forEach((w,i)=>strcpy(outputs[i],Uint8Array.from(w+'\0',c=>c.charCodeAt(0))));
 }
 function strftime(out,tm){ //"%B %#d, %#Y" (63b898), C locale
  const h=nativeRuntimeMemoryFor(tm),b=h?h.bytes(tm):tm;if(!(b instanceof Uint8Array)||b.length<24)fail('localtime tm');const d=new DataView(b.buffer,b.byteOffset,b.length),month=d.getInt32(16,true);
  if(month<0||month>11)fail('tm_mon');const text=`${MONTHS[month]} ${d.getInt32(12,true)}, ${d.getInt32(20,true)+1900}`;if(text.length>=out.length)fail('bounded strftime');out.set(Uint8Array.from(text+'\0',c=>c.charCodeAt(0)));
 }
 function initialize(h,index,frame){
  const previous=call('setWindowLongA',item(h,0x4a2),-4,NATIVE_PETZ_PROFILE_PICK_BUTTON);world.global658fb0=previous;call('setWindowLongA',item(h,0x4a2),-4,global('global658fb0'));
  if(global('global65954c')){keep(h,frame);world.global65954c=0;}
  world.global658a94=index;const pet=info(index),loadInfo=row(index),data=rowData(index),ancestry=pet.field5bbb4,text=o=>frame(o,TEXT);
  load(0x1b59,frame(0x280,0x200),0x200);
  const breed=world.getNativeCasePetDisplayName4db140===undefined?createNativeCasePetPopup(world).displayName(index):call('getNativeCasePetDisplayName4db140',index);
  call('sprintf',frame(0x480,0x200),frame(0x280,0x200),loadInfo.subarray(2,0x102),breed);call('setDlgItemTextA',h,0x49f,frame(0x480,0x200));
  const entry=find(index);call('setDlgItemTextA',h,0x4a0,identity.getText(entry??pet.field5bbbc));
  const adopted=nil(ancestry.field0); //IsAdopted 4da2c0
  scanWords(petzText(adopted?0:1,index),[text(0x4c),text(0x7e),text(0xb0),text(0xe2)]);
  const years=age(pet);let category=2; //4db1a0, 4db1e0, 4db280, 4db340
  if(years>=0&&years<=5)category=0;else if(years>=6&&years<=11)category=1;else if(years>=12&&years<=29)category=2;else if(years>29)category=3;
  strcpy(text(0x114),text(0x4c+category*TEXT));
  let infoBreed=text(0x4c);
  if(ancestry.flag30){
   const listedBreed=loadInfo.subarray(0x330);
   // Browser breed files may supply a listed name longer than this native
   // 50-byte field. The details formatter can borrow the complete LoadInfo text.
   if(world.browserFullPetLabels===true)infoBreed=listedBreed;
   else strcpy(infoBreed,listedBreed);
  }else load(0x1be3,infoBreed,TEXT);
  const female=pet.flag5bbb0!==0;
  load(female?0x1be4:0x1be5,text(0x7e),TEXT);load(adopted?0x1bdf:0x1be0,text(0xb0),TEXT);load(female?0x1be1:0x1be2,text(0x146),TEXT);load(pet.flag5bbb1!==0?0x1be6:0x1be7,text(0x178),TEXT);
  if((female||!nil(pet.field5bb90))&&!((data.getUint32(0x314,true)>>>3)&1)){load(0x1be8,text(0x1aa),TEXT);load(nil(pet.field5bb90)?0x1be7:0x1be6,text(0x1dc),TEXT);} //"Pregnant:" for a female, and for a male that carries a litter (Affinity Goals' maleLitter, port addition)
  else{strcpy(text(0x1aa),Uint8Array.of(32,0));strcpy(text(0x1dc),Uint8Array.of(32,0));} //63b064
  const date=ancestry.field14||ancestry.field18;
  if(!date)load(0x1c02,text(0xe2),TEXT);
  else{
   const time=frame(0x30,4);new DataView(time.buffer,time.byteOffset,4).setInt32(0,date,true);
   const tm=call('localtime',time);if(nil(tm))fail('localtime result');strftime(text(0xe2),tm);
  }
  matchStatus(pet.field5bc00,frame(0x480,0x200));
  load(pet.flag5bc80?0x1be6:0x1be7,text(0x20e),TEXT);
  load(0x1bdd,frame(0x280,0x200),0x200);
  const games=new DataView(pet.field5bc44.buffer,pet.field5bc44.byteOffset,40),scores=Array.from({length:10},(_,i)=>games.getInt32(i*4,true));
  const out=frame(0x680,0x8000);
  call('sprintf',out,frame(0x280,0x200),identity.getText(pet.field5bbb8),infoBreed,text(0x7e),text(0xb0),text(0xe2),text(0x114),text(0x146),text(0x178),frame(0x480,0x200),text(0x1aa),text(0x1dc),text(0x20e),...scores);
  load(0x1be9,frame(0x280,0x200),0x200);
  // 414a6f..414b34: each history text is appended while the three lengths stay
  // below 0x7fff, otherwise the "too much text" notice; the loop never stops early.
  const history=pet.field5bbc0;
  for(let i=0;i<(pet.field5bbc0.field4|0);i++){
   const entryText=identity.getText(heap().readPointer(history.field0,i*4)),notice=frame(0x280,0x200);
   const source=length(entryText)+length(notice)+length(out)<0x7fff?entryText:notice,at=length(out),n=length(source)+1;
   if(at+n>out.length)fail('bounded Petz Info text');out.set(bytes(source).subarray(0,n),at);
  }
  call('setDlgItemTextA',h,0x4a1,out);call('setFocus',item(h,1));return 0;
 }
 function paint(h,frame){
  const ps=frame(0x240,64);call('beginPaint',h,ps);const picture=heap().readPointer(info(global('global658a94')),0x1404);
  if(!nil(picture)){const bitmap=heap().readPointer(picture,0);(world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi')).drawBitmap(bitmap,h,heap().readPointer(ps,0),0x49e,0,0,true);} //XDib::GetBitmap, 41a0a0
  call('endPaint',h,ps);return 1;
 }
 // 401220 (no texts) and 401430 (two texts, 0x3ff each): inside DoWM_TIMER
 // (6587d0) the error is queued as Shell request 6, otherwise ErrorMessage 401000.
 function* error(code,texts,titleId,prefixId,flags,clear){
  world.global6696c0=code;for(const [i,key] of ['global6444a8','global6448a8'].entries()){const out=global(key);if(!texts){out[0]=0;continue;}const n=Math.min(length(texts[i]),0x3ff);out.set(bytes(texts[i]).subarray(0,n));out[n]=0;}
  if(Number(global('global6587d0'))&255){const memory=heap(),r=memory.registerStackStorage(new Uint8Array(20)),d=new DataView(r.buffer,r.byteOffset,20);world.global65863c=titleId;world.global658638=prefixId;world.global65864c=flags===0x84a50000?0:flags;d.setInt32(0,6,true);try{createNativeApplicationNotice(world).queue(global('global6587e0'),r);}finally{memory.releaseStackStorage(r);}world.global658688=world.global6696c0;return -2;}
  return yield* createNativeErrorMessage(world).message(titleId,prefixId,flags===0x84a50000?0x10:flags,clear);
 }
 function* modal(id,procedure,param){
  {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;{const o=call('getPetLifecycleGlobals');o.field34=(o.field34+1)|0;}
  const result=yield Object.freeze({kind:'dialog',module:shell().field518,id,parent:shell().field540,procedure,param});if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
  {const s=shell();s.field550=(s.field550-1)|0;}return result;
 }
 function* spay(index){ //40dbf0
  if(index>=global('global66aa04'))return;const pet=info(index);
  if(!nil(pet.field5bb90)){yield* error(0x3b,null,0x15ab,0x15ac,0x40,1);return;}
  if(pet.flag5bbb1){const word=new Uint8Array(52);load(pet.flag5bbb0?0x1bec:0x1bed,word,0x32);yield* error(0x3c,[word,word],0x15ab,0x15ac,0x40,1);return;}
  if((yield* modal(0xb8,NATIVE_SPAY_DIALOG,index))===2)return;
  if((yield* modal(0xb9,NATIVE_SPAY_CONFIRM_DIALOG,index))!==2)info(index).flag5bbb1=1;
 }
 const end=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result); //CleanEndDialog
 function automatic(name,size,body){const memory=heap(),supplied=call(name,size);if(!(supplied instanceof Uint8Array)||supplied.length!==size)fail(`0x${size.toString(16)}-byte automatic storage`);const raw=memory.registerStackStorage(supplied);try{const result=body((o,n)=>memory.bytes(raw,o,n));memory.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}}
 // 40d7d0, dialog 184: frame 0x2ac (+4 "spay"/"neuter", +78 "she"/"he", +ac template, +1ac text, +38 PAINTSTRUCT).
 function spayProcedure(h,message,wp,lp){return automatic('getNativeSpayDialogStackBytes',0x2ac,frame=>{
  if(message===0x10){end(h,2);return 0;}
  if(message===0xf){const ps=frame(0x38,64);call('beginPaint',h,ps);const picture=heap().readPointer(info(global('global658be8')),0x1404);if(!nil(picture))(world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi')).drawBitmap(heap().readPointer(picture,0),h,heap().readPointer(ps,0),0x4a5,0,0);call('endPaint',h,ps);return 1;}
  if(message===0x110){
   world.global658be8=lp;const female=info(lp).flag5bbb0!==0,verb=frame(4,TEXT),pronoun=frame(0x78,TEXT),template=frame(0xac,0x100),out=frame(0x1ac,0x100),name=row(lp).subarray(2,0x102);
   load(female?0x1bec:0x1bed,verb,TEXT);load(female?0x1bea:0x1beb,pronoun,TEXT);
   call('getDlgItemTextA',h,0x4a6,template,0x100);call('sprintf',out,template,verb,name,pronoun);call('setDlgItemTextA',h,0x4a6,out);
   call('getDlgItemTextA',h,0x4a7,template,0x100);call('sprintf',out,template,verb,name);call('setDlgItemTextA',h,0x4a7,out);return 1;
  }
  if(message===0x111){const id=wp&65535;if(id>=1&&id<=2)end(h,wp);}
  return 0;
 });}
 // 40da10, dialog 185: frame 0x27c (+8 "spay"/"neuter", then a female pet's button texts, +7c template, +17c text, +3c PAINTSTRUCT).
 function confirmProcedure(h,message,wp,lp){return automatic('getNativeSpayConfirmDialogStackBytes',0x27c,frame=>{
  if(message===0x10){end(h,2);return 0;}
  if(message===0xf){const ps=frame(0x3c,64);call('beginPaint',h,ps);const palette=world.global6626a8;if(!nil(palette)){const dc=heap().readPointer(ps,0),old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',heap().readPointer(ps,0),old,0);}call('endPaint',h,ps);return 0;}
  if(message===0x110){
   world.global658878=lp;const word=frame(8,TEXT),template=frame(0x7c,0x100),out=frame(0x17c,0x100);
   load(info(lp).flag5bbb0?0x1bec:0x1bed,word,TEXT);call('getDlgItemTextA',h,0x4a8,template,0x100);call('sprintf',out,template,word,row(lp).subarray(2,0x102));call('setDlgItemTextA',h,0x4a8,out);
   if(info(global('global658878')).flag5bbb0){load(0x1bee,word,TEXT);call('setDlgItemTextA',h,1,word);load(0x1bef,word,TEXT);call('setDlgItemTextA',h,2,word);}
   return 1;
  }
  if(message===0x111){const id=wp&65535;if(id>=1&&id<=2)end(h,wp);}
  return 0;
 });}
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const shellText=offset=>{const s=shell(),h=nativeRuntimeMemoryFor(s);if(h)return h.bytes(s,offset,0x100);const v=s[`field${offset.toString(16)}`];if(!(v instanceof Uint8Array))fail('Shell text bytes');return v;};
 const displayName=index=>world.getNativeCasePetDisplayName4db140===undefined?createNativeCasePetPopup(world).displayName(index):call('getNativeCasePetDisplayName4db140',index); //GetBreedText 4db140
 // DirSpyTask::g_MonitorPetDir 6597e4: +14 holds the folder scan, +15 marks a change.
 function monitorSuspend(){const w=world.global6597e4;if(!nil(w)){w.flag14=1;call('resetEvent',w.field0);}}
 function monitorResume(changed){const w=world.global6597e4;if(!nil(w)){if(changed)w.flag15=1;call('setEvent',w.field0);w.flag14=0;}}
 function* stackFrame(size,body){const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(size));try{const result=yield* body(raw);memory.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}}
 const save=(index,pet)=>{const descriptor=nativeLoadInfoRows(global('global66aa00'))[index];return world.saveNativeAdoptedPet4d9d20===undefined?createNativePetSaveCoordinator(world).save(descriptor,pet,1):call('saveNativeAdoptedPet4d9d20',descriptor,pet,1);};
 // The browser publishes the replacement bytes and filename together. Retain
 // the current identity allocations until commit so cancellation can restore
 // their exact pointers without allocating replacement text.
 function* replaceSavedPet(index,source,owner){
  const descriptor=nativeLoadInfoRows(global('global66aa00'))[index],name=global('global658e10');
  const nameBytes=row(index).subarray(2,0x102),previousName=nameBytes.slice();
  const pet=info(index),petOwner=pet.field5bbb8,ancestry=pet.field5bbb4,shellOwner=shellText(0x240);
  if(length(owner)>=shellOwner.length)fail('bounded native string copy');
  const previousOwner={field4:petOwner.field4,field8:petOwner.field8};
  const previousAncestry={field8:ancestry.field8,field10:ancestry.field10};
  const nextOwner={field4:null,field8:0},nextAncestry={field8:null,field10:null};
  let edited=false,committed=false;
  try{
   identity.adoptText(nextOwner,owner,-1);
   identity.setAncestryName(nextAncestry,name);
   identity.setAncestryAdopter(nextAncestry,owner);
   edited=true;monitorSuspend();
   strcpy(nameBytes,name);
   petOwner.field4=nextOwner.field4;petOwner.field8=nextOwner.field8;
   ancestry.field8=nextAncestry.field8;ancestry.field10=nextAncestry.field10;
   committed=yield* createNativePetSaveCoordinator(world).save(descriptor,pet,1,source);
   if(committed)strcpy(shellOwner,owner);
  }finally{
   if(edited&&!committed){
    nameBytes.set(previousName);
    petOwner.field4=previousOwner.field4;petOwner.field8=previousOwner.field8;
    ancestry.field8=previousAncestry.field8;ancestry.field10=previousAncestry.field10;
   }
   const replacedOwner=committed?previousOwner:nextOwner,replacedAncestry=committed?previousAncestry:nextAncestry;
   for(const allocation of[replacedOwner.field4,replacedAncestry.field8,replacedAncestry.field10])if(!nil(allocation))call('freeNativePetConstruction',allocation);
   if(edited)monitorResume(committed);
  }
 }
 // 40fc30 DoRenamePetDialog: name 658e10, breed 659104 and owner 659424 (else
 // Shell +240) seed dialog 160 (40ea70, param 2 for a female); 658f24 lets the
 // duplicate check skip this pet. OK deletes "%s\Adopted Petz\%s.pet" of the
 // old name, then saves the renamed pet (4d9d20) with the folder scan held.
 function* rename(index){
  if(index>=global('global66aa04'))return;
  world.global658f24=index;{const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
  strcpy(global('global658e10'),row(index).subarray(2));strcpy(global('global659104'),displayName(index));
  const owner=global('global659424');strcpy(owner,identity.getText(info(index).field5bbb8));if(length(owner)===0)strcpy(owner,shellText(0x240));
  const param=info(index).flag5bbb0?2:0;{const o=call('getPetLifecycleGlobals');o.field34=(o.field34+1)|0;}
  try{
   const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xa0,parent:shell().field540,procedure:NATIVE_ADOPTION_DIALOGS.name,param});
   if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
   if(result===0)return;
   if(world.nativePetRenameAtomic===true){
    const root=bytes(shell().field38),previous=row(index).subarray(2,0x102);
    const oldPath=String.fromCharCode(...root.subarray(0,length(root)))+'\\Adopted Petz\\'+String.fromCharCode(...previous.subarray(0,length(previous)))+'.pet';
    yield* replaceSavedPet(index,oldPath,owner);
    return;
   }
   yield* stackFrame(0x100,function*(raw){
    const path=heap().bytes(raw,0,0x100);call('sprintf',path,ansi('%s\\Adopted Petz\\%s.pet'),shell().field38,row(index).subarray(2));
    strcpy(row(index).subarray(2),global('global658e10'));
    const pet=info(index);identity.adoptText(pet.field5bbb8,owner,-1);identity.setAncestryName(pet.field5bbb4,global('global658e10'));identity.setAncestryAdopter(pet.field5bbb4,owner);strcpy(shellText(0x240),owner);
    monitorSuspend();
    yield* resolveNativeTaskResultTask(call(world.deleteNativePetFileTask===undefined?'deleteFileA':'deleteNativePetFileTask',path));
    yield* resolveNativeTaskResultTask(save(index,info(index)));
    monitorResume(true);
   });
  }finally{const s=shell();s.field550=(s.field550-1)|0;}
 }
 // 40ce00 DoRestorePetColor.
 function restore(index){return world.restoreNativePetColor40ce00===undefined?createNativePetColorRestore(world).restore(index):call('restoreNativePetColor40ce00',index);}
 // 40dda0, dialogs 161/162: "%s the %s" into 0x453; Yes 1 / No 2 / close 2.
 // Frame: PAINTSTRUCT +0, template +40, text +140.
 function returnProcedure(h,message,wp,lp){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x240)),frame=(o,n)=>memory.bytes(raw,o,n),done=r=>{memory.releaseStackStorage(raw);return r;};
  try{
   if(message===0x110){const template=frame(0x40,0x100),out=frame(0x140,0x100);call('getDlgItemTextA',h,0x453,template,0x100);call('sprintf',out,template,row(lp).subarray(2),displayName(lp));call('setDlgItemTextA',h,0x453,out);return done(1);}
   if(message===0xf){const ps=frame(0,64);call('beginPaint',h,ps);const palette=world.global6626a8;if(!nil(palette)){const dc=memory.readPointer(ps,0),old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',memory.readPointer(ps,0),old,0);}call('endPaint',h,ps);return done(0);}
   if(message===0x10){end(h,2);return done(0);}
   if(message===0x111){const id=wp&65535;if(id>=1&&id<=2)end(h,wp);}
   return done(0);
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 // 40def0's erase of roster row i: a raw LoadInfo memmove, then the PetzInfo
 // reference vector shortened (last row) or rebuilt at its capacity (66aa18).
 // Port use: Tools > Editor's trial load erases the row it appended for the
 // copy it loads (browser-pet-editor-tool.js).
 function erase(i){
  const memory=heap(),registry=call('getNativePetRegistry'),base=global('global66aa00'),count=(global('global66aa04')-1)|0;world.global66aa04=count;
  if(i<count){const n=(Math.imul(count,0x430)-Math.imul(i,0x430))|0;memory.bytes(base,Math.imul(i,0x430),n).set(memory.bytes(base,Math.imul(i+1,0x430),n));}
  const destroy=reference=>createNativeReferenceLink(world).destroy(reference,0),last=(global('global66aa14')-1)|0;
  if(i>=last){world.global66aa14=last;destroy(registry.referenceRows(global('global66aa10'))[last]);return;}
  const old=global('global66aa10'),size=global('global66aa18')<<4,next=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(nil(next)){const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Return reference allocation failed.'),{nativeCode:e.code});}
  memory.bytes(next).fill(0);world.global66aa10=next;world.global66aa14=last;registry.initializeInfoRows(next,last);
  const before=registry.referenceRows(old),after=registry.referenceRows(next);
  for(let k=0;k<i;k++)registry.assignInfo(after[k],before[k].fieldc);
  for(let k=0;k<last-i;k++)registry.assignInfo(after[i+k],before[i+1+k].fieldc);
  for(let k=0;k<last+1;k++)destroy(before[k]);call('freeNativePetConstruction',old);
 }
 // 40def0: never for a dependent newborn (+5bbb2) or a mother of one (+5bc10);
 // both dialogs must answer Yes; a pet out in a room (scene pet vector 66a85c)
 // gets error 0x49. True once the file has moved and the rows are erased.
 function* returnPet(index){
  if(index>=global('global66aa04'))return false;
  if(info(index).flag5bbb2||!nil(info(index).field5bc10))return false;
  for(const id of [0xa1,0xa2])if((yield* modal(id,NATIVE_RETURN_PET_DIALOG,index))===2)return false;
  const id=rowData(index).getInt16(0,true),scene=global('global66a85c');
  for(let i=0;i<global('global66a860');i++){const pet=heap().readPointer(scene,i*4);if((pet.execution.field3694<<16>>16)===id){yield* createNativeErrorMessage(world).show(0x49,row(index).subarray(2),0x15b4,0x15b5,0x40,1);return false;}}
  // Frame: destination +4 (local_208), source +108 (local_104).
  return yield* stackFrame(0x20c,function*(raw){
   const memory=heap(),source=memory.bytes(raw,0x108,260),target=memory.bytes(raw,4,260),name=()=>row(index).subarray(2);
   call('sprintf',source,ansi('%s\\Returned Petz\\'),shell().field38);call('createDirectoryA',source,null);
   call('sprintf',source,ansi('%s\\Adopted Petz\\%s.pet'),shell().field38,name());call('sprintf',target,ansi('%s\\Returned Petz\\%s.pet'),shell().field38,name());
   monitorSuspend();
   const move=()=>resolveNativeTaskResultTask(call(world.moveNativePetFileTask===undefined?'moveFileA':'moveNativePetFileTask',source,target));
   while(!(yield* move())){
    if(call('getLastError')!==0xb7){ //"%d = " and the system text, then error 0x11
     call('sprintf',target,ansi('%d = '),call('getLastError'));const at=length(target),code=call('getLastError');target[at]=0;
     if(code!==0)call('formatMessageA',0x1000,null,code,0x400,target.subarray(at),260-at,null);
     yield* createNativeErrorMessage(world).showTwo(0x11,target,name(),0x15b4,0x15b5,0x84a50000,1);
     monitorResume(false);return false;
    }
    let suffix=2;call('sprintf',target,ansi('%s\\Returned Petz\\%s%d.pet'),shell().field38,name(),suffix);
    for(let file=call('fopen',target,ansi('rb'));!nil(file);file=call('fopen',target,ansi('rb'))){call('fclose',file);suffix=(suffix+1)|0;call('sprintf',target,ansi('%s\\Returned Petz\\%s%d.pet'),shell().field38,name(),suffix);}
   }
   monitorResume(true);
   // 40e0a6 removes this mother's dependent newborn; +5bc10 was 0 on entry and
   // the world does not update while the two modal dialogs are open.
   if(!nil(info(index).field5bc10))fail('a dependent newborn erased with its returned mother (40e0a6)');
   unload(index);
   return true;
  });
 }
 // File Manager also drops roster references, but keeps the adopted file.
 function unload(index){
  erase(index);
  const receiver=call('getNativeShellGlobalStorage').global668a84; //CSSvGlobals::SetNumAdoptedPetz 47a460
  if(world.countNativeAdoptedPets47a460===undefined)createNativeApplicationStartupOptions(world).countAdopted(receiver);else call('countNativeAdoptedPets47a460',receiver);
 }
 // 4e4ff0: each Case slot pet (+3da4/+3db4) takes its roster index (+3db8/+3dbc);
 // a pet no longer in the roster takes the adopted count, an empty slot -1.
 function reindexCase(actor){
  const s=actor.execution;
  for(const [pet,key] of [[s.field3da4,'field3db8'],[s.field3db4,'field3dbc']]){
   if(nil(pet)){s[key]=-1;continue;}const id=pet.execution.field3694<<16>>16;let i=0;
   for(;i<global('global66aa04');i++)if(rowData(i).getInt16(0,true)===id)break;s[key]=i;
  }
  const slots=world.nativeCaseSlots;if(slots)for(let k=2;k<slots.max;k++){const pet=slots.target(s,k); //port addition: the extra slot pets (PETZ_MAX_PETS, native-case-slots.js)
   if(nil(pet)){slots.setIndex(s,k,-1);continue;}const id=pet.execution.field3694<<16>>16;let i=0;
   for(;i<global('global66aa04');i++)if(rowData(i).getInt16(0,true)===id)break;slots.setIndex(s,k,i);
  }
 }
 // ImportConfirmDlgProc 4c5980, dialog 167. lParam is the 8-byte record of
 // 415650/4140d0: +0 LoadInfo name, +4 Dogz flag. Frame 0x410: template +10, text +210.
 // OK needs Male (4b6), Female (4b7) or Don't Know (4b8): Male ends 6, Female 7,
 // Don't Know 6 or 7 from rand() (above 49 of 100 is 7); none checked is error 0x3d.
 function* importCommand(h,wp){
  const id=wp&65535;
  if(id===1){
   if(!call('isDlgButtonChecked',h,0x4b6)&&!call('isDlgButtonChecked',h,0x4b7)&&!call('isDlgButtonChecked',h,0x4b8)){yield* error(0x3d,null,0x1588,0x1589,0x84a50000,1);return 0;}
   if(call('isDlgButtonChecked',h,0x4b8)){const r=call('nextRandom')|0;end(h,(((r>>2)%100)>0x31?1:0)+6);return 0;}
   end(h,7-(call('isDlgButtonChecked',h,0x4b6)?1:0));
  }
  else if(id===2){end(h,2);return 0;}
  else if(id===9){if(world.invokeNativeIntroHelp40a080===undefined)createNativeApplicationHelp(world,heap()).run(0);else call('invokeNativeIntroHelp40a080',0);return 0;}
  return 0;
 }
 function importInit(h,lp){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x410)),template=memory.bytes(raw,0x10,0x200),out=memory.bytes(raw,0x210,0x200);
  try{
   const name=memory.readPointer(lp,0),word=ansi(memory.bytes(lp,4,1)[0]?'Dogz':'Catz'); //63ac44 / 63ac3c
   call('getDlgItemTextA',h,0x46b,template,0x200);call('sprintf',out,template,word,name,name,word);call('setDlgItemTextA',h,0x46b,out);
   for(const id of [0x46c,0x46d]){call('getDlgItemTextA',h,id,template,0x200);const n=memory.readPointer(lp,0);call('sprintf',out,template,n,n,n);call('setDlgItemTextA',h,id,out);}
   memory.releaseStackStorage(raw);return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 function* importTask(h,message,wp,lp){if(message===0x110)return importInit(h,lp);if(message===0x111)return yield* importCommand(h,wp);return 0;}
 // 415650 and 4140d0's Pick A Pet rows: the record, dialog 167 owned by `parent`,
 // then PetzInfo +5bbb0 = (result 7), LoadInfo +314 loses 0xc00 and AncestryInfo +31 takes +5bbb0.
 function* confirmImport(index,parent){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(8));
  try{
   memory.writePointer(raw,0,nativeLoadInfoRows(global('global66aa00'))[index].field2);memory.bytes(raw,4,1)[0]=Number(rowData(index).getInt32(0x310,true)===1);
   {const o=call('getPetLifecycleGlobals');o.field34=(o.field34+1)|0;}
   const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xa7,parent,procedure:NATIVE_IMPORT_CONFIRM_DIALOG,param:raw});
   if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
   const pet=info(index);pet.flag5bbb0=Number(result===7);
   const flags=rowData(index);flags.setUint32(0x314,flags.getUint32(0x314,true)&0xfffff3ff,true);
   info(index).field5bbb4.flag31=info(index).flag5bbb0;
   memory.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 // MENUITEMINFOA (0x2c bytes) as both popups fill it: mask 0x3b, then the rect of
 // GetWindowRect(button) at +2c; Shell +504/+508 take its right and top.
 function menuRow(memory,raw,id,state,picture,icon,data,text){
  const b=nativeRuntimeMemoryFor(raw)?memory.bytes(raw,0,0x2c):raw,d=new DataView(b.buffer,b.byteOffset,0x2c);
  d.setUint32(0,0x2c,true);d.setUint32(4,0x3b,true);d.setUint32(8,0,true);d.setUint32(0xc,state,true);d.setInt32(0x10,id,true);d.setUint32(0x14,0,true);
  memory.writePointer(raw,0x18,picture);memory.writePointer(raw,0x1c,icon);d.setUint32(0x20,data,true);memory.writePointer(raw,0x24,text);d.setUint32(0x28,length(text),true);
 }
 function menuPlace(memory,raw,base,button,dialog){
  const rect=memory.bytes(raw,base+0x2c,16),d=new DataView(rect.buffer,rect.byteOffset,16),s=shell();
  call('getWindowRect',button,rect);s.field504=d.getInt32(8,true);s.field508=d.getInt32(4,true);
  if(!world.wideRoomActive?.())return {x:(s.field504+s.field2bc)|0,y:(s.field508+s.field2c0)|0};
  // Profile buttons already report workspace coordinates, including the room's display origin.
  return {x:s.field504,y:s.field508};
 }
 function newMenu(){const s=shell();if(!nil(s.field75c))call('destroyMenu',s.field75c);const menu=call('createPopupMenu');s.field75c=menu;return menu;}
 // 412e50(dialog, button): every adopted pet as "%s the %s" (1b59) with its
 // LoadInfo id, picture (+1404) and species icon (4d70a0); item data 4, +1 for a
 // runaway (4db3b0), +2 for a female. Frame 0x170: row +0, format +3c, text +70.
 function pickMenu(button,dialog){
  const labelCapacity=nativePetPopupLabelCapacity(world);
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x70+labelCapacity)),format=memory.bytes(raw,0x3c,0x34),text=memory.bytes(raw,0x70,labelCapacity),popup=createNativeCasePetPopup(world);
  try{
   const menu=newMenu();memory.bytes(raw,0,0x2c).fill(0);load(0x1b59,format,0x32);
   for(let i=0;i<global('global66aa04');i++){
    call('sprintf',text,format,row(i).subarray(2),displayName(i));
    const picture=heap().readPointer(info(i),0x1404),bitmap=nil(picture)?null:heap().readPointer(picture,0); //XDib::GetBitmap
    const icon=world.selectNativeCasePetIcon4d70a0===undefined?popup.selectIcon(world.global66a968,row(i)):call('selectNativeCasePetIcon4d70a0',world.global66a968,row(i));
    const pet=info(i),runaway=world.getNativeCasePetThreshold4db3b0===undefined?createNativeWorldAdmission(world).threshold(pet):call('getNativeCasePetThreshold4db3b0',pet);
    menuRow(memory,raw,rowData(i).getInt16(0,true),0,bitmap,icon,((Number(runaway)&255)?1:0)+4+(pet.flag5bbb0?2:0),text);
    call('insertMenuItemA',menu,i,1,memory.bytes(raw,0,0x2c));
   }
   const point=menuPlace(memory,raw,0,button,dialog);memory.releaseStackStorage(raw);return point;
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 // 413000(dialog, button, index): "No Family History" (1b5c, grayed, 28000), then
 // "%d Generations" (1b5d) from 2, for min(AncestryInfo +2c, 5a7750 = 8) rows;
 // with more than one row the first is removed. Frame 0x178: row +8, format +44, text +78.
 function treeMenu(button,index,dialog){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x178)),format=memory.bytes(raw,0x44,0x34),text=memory.bytes(raw,0x78,0x100);
  try{
   const menu=newMenu(),rowRaw=memory.bytes(raw,8,0x30);rowRaw.fill(0,0,0x2c);load(0x1b5c,text,0x100);load(0x1b5d,format,0x32);
   const count=Math.min(info(index).field5bbb4.field2c|0,8); //AncestryInfo +2c generations
   for(let item=0;item<count;item++){menuRow(memory,rowRaw,item+28000,item!==0?0:3,null,null,0,text);call('insertMenuItemA',menu,item,1,memory.bytes(raw,8,0x2c));call('sprintf',text,format,item+2);}
   if(count>1)call('removeMenu',menu,0,0x400);
   const point=menuPlace(memory,raw,8,button,dialog);memory.releaseStackStorage(raw);return point;
  }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 // 40d370 DoCopyPetDialog. Frame 0x7c4: default extension +0 ("XXX", then
 // strncpy "pet"), filter +c ("Petz File\0*.pet;\0"), OPENFILENAMEA +40 (0x4c
 // bytes, Flags 0x80e) whose title "Select Petz Destination" follows at +8c,
 // destination +c0 ("%s.pet", 0x200), "%s\Adopted Petz" +2c0, initial folder
 // +3c4 (the game folder) and source "%s\Adopted Petz\%s.pet" +5c4.
 // GetSaveFileNameA and CopyFileA are platform boundaries: without the hosts
 // getSaveFileNameATask/copyNativePetFileTask they are yielded {kind:'save-file'}
 // (answered by the chosen path or null) and copyFileA. The same path is error
 // 0xd; a destination in Adopted Petz first asks warning 0x34 (No, 7, stops);
 // a failed copy is error 0x12 with the system text; a copy elsewhere ends with
 // message 0x37 naming "Dogz 5" or "Catz 5".
 function* copy(index){
  yield* stackFrame(0x7c4,function*(raw){
   const memory=heap(),at=(o,n)=>memory.bytes(raw,o,n),ext=at(0,10),filter=at(0xc,0x32),title=at(0x8c,0x34),file=at(0xc0,0x200),adopted=at(0x2c0,0x104),initial=at(0x3c4,0x200),source=at(0x5c4,0x200);
   ext.set(ansi('XXX'));filter.set(Uint8Array.from('Petz File\0*.pet;\0\0\0\0',c=>c.charCodeAt(0)));title.set(ansi('Select Petz Destination'));
   if(index>=global('global66aa04'))return;
   {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
   ext.set(ansi('pet').subarray(0,3));
   call('sprintf',file,ansi('%s.pet'),row(index).subarray(2));call('sprintf',initial,ansi('%s'),shell().field38);
   const views=createNativeHeapRecordViews(memory,raw);for(const o of [4,0xc,0x1c,0x2c,0x30,0x3c])views.pointers.add(0x40+o);
   const ofn=views.record(0x40,0x4c);ofn.field0=0x4c;ofn.field4=shell().field540;ofn.fieldc=filter;ofn.field1c=file;ofn.field3c=ext;ofn.field30=title;ofn.field2c=initial;ofn.field20=0x200;ofn.field34=0x80e;
   {const o=call('getPetLifecycleGlobals');o.field34=(o.field34+1)|0;}
   let accepted;
   if(world.getSaveFileNameATask!==undefined)accepted=yield* resolveNativeTaskResultTask(call('getSaveFileNameATask',ofn));
   else{const chosen=yield Object.freeze({kind:'save-file',title:String.fromCharCode(...title.subarray(0,title.indexOf(0))),initialDirectory:String.fromCharCode(...initial.subarray(0,length(initial))),initialFile:String.fromCharCode(...file.subarray(0,length(file))),defaultExtension:'pet',flags:0x80e,maxFile:0x200});
    accepted=chosen!==null;if(accepted){const path=ansi(chosen);if(path.length>0x200)fail('a destination within nMaxFile');file.set(path);}}
   if(accepted){
    const name=()=>row(index).subarray(2),same=(a,b)=>{const f=x=>String.fromCharCode(...x.subarray(0,length(x))).replace(/[A-Z]/g,c=>c.toLowerCase());return f(a)===f(b);}; //_stricmp
    call('sprintf',source,ansi('%s\\Adopted Petz\\%s.pet'),shell().field38,name());
    if(same(source,file))yield* createNativeErrorMessage(world).show(0xd,name(),0x15a1,0x15a2,0x84a50000,1);
    else{
     strcpy(initial,file);{const n=length(initial),cut=initial.subarray(0,n).lastIndexOf(92);if(cut>=0)initial[cut]=0;} //strrchr '\'
     call('sprintf',adopted,ansi('%s\\Adopted Petz'),shell().field38);let inside=false;
     if(same(initial,adopted)){
      inside=true;{const n=length(file),cut=file.subarray(0,n).lastIndexOf(92),base=cut<0||file[cut+1]===0?file.subarray(0,n+1):file.subarray(cut+1,n+1);adopted.set(base);const dot=adopted.subarray(0,length(adopted)).lastIndexOf(46);if(dot>=0)adopted[dot]=0;} //GetFilenameWOExtension 490320
      const answer=yield* createNativeWarningMessage(world).warning(0x34,0x15a3,0x15a4,heap().bytes(call('getNativeApplicationGlobals'),0x170,1),0x24,adopted,name(),0);
      if(answer===7){const s=shell();s.field550=(s.field550-1)|0;return;}
     }
     monitorSuspend();
     if(!(yield* resolveNativeTaskResultTask(call(world.copyNativePetFileTask===undefined?'copyFileA':'copyNativePetFileTask',source,file,0)))){
      call('sprintf',file,ansi('%d = '),call('getLastError'));const n=length(file),code=call('getLastError');file[n]=0;
      if(code!==0)call('formatMessageA',0x1000,null,code,0x400,file.subarray(n),0x200-n,null);
      yield* createNativeErrorMessage(world).showTwo(0x12,file,name(),0x15a1,0x15a2,0x84a50000,1);
     }else if(!inside)yield* createNativeErrorMessage(world).show(0x37,ansi(rowData(index).getInt32(0x310,true)!==1?'Catz 5':'Dogz 5'),0x15a5,0x15a6,0x40,1);
     monitorResume(false);
    }
   }
   {const s=shell();s.field550=(s.field550-1)|0;}
  });
 }
 function* command(h,wp,lp,frame){
  const id=wp&65535;
  if(id>2999&&id<4000){ //414140: the row's pet, its import confirmation (owned by this dialog), then WM_INITDIALOG again
   let i=0;for(;i<global('global66aa04');i++)if(rowData(i).getInt16(0,true)===id)break;
   if(rowData(i).getUint32(0x314,true)&0xc00)yield* confirmImport(i,h);
   call('sendMessageA',h,0x110,0,i);call('invalidateRect',h,null,0);return 1;
  }
  if(id>27999&&id<29000){initializeNativeFamilyTreeGlobals(world,heap());createNativeFamilyTree(world).open(global('global658a94'),h,id-27999);return 0;} //413dc0(658a94, dialog, row-27999)
  if(id===0x4a2){ //BM_GETSTATE, then the popup at the button's right/top
   if(call('sendMessageA',item(h,0x4a2),0xf2,0,0)===0)return 1;
   if(!nil(world.global659544))call('destroyWindow',world.global659544);
   const {x,y}=pickMenu(lp,h),s=shell();call('showNativeBrowserPopup407cc0',world.global658868,s.field75c,0,x,y,0,h,0);return 1;
  }
  if(id===0x4a3){
   if(!nil(world.global659544)){call('showWindow',world.global659544,1);call('setForegroundWindow',world.global659544);return 1;}
   if(call('sendMessageA',item(h,0x4a3),0xf2,0,0)===0)return 1;
   const {x,y}=treeMenu(lp,global('global658a94'),h),s=shell();call('trackPopupMenu',s.field75c,0,x,y,0,h,0);return 1;
  }
  if(id===0x4a0){if((wp>>>16)===0x300)world.global65954c=1;return 1;} //EN_CHANGE
  if(id===9){const help=world.invokeNativeIntroHelp40a080;if(help===undefined)createNativeApplicationHelp(world,heap()).run(0);else call('invokeNativeIntroHelp40a080',0);return 0;} //DoHelpThing(false)
  if(id===1){
   call('setWindowLongA',item(h,0x4a2),-4,global('global658fb0'));
   if(global('global65954c'))keep(h,frame);
   for(let i=0;i<global('global66aa04');i++){const entry=find(i);if(entry)identity.adoptText(info(i).field5bbbc,identity.getText(entry),-1);}
   close(h,1,false);return 1;
  }
  if(id===2){close(h,0);return 1;}
  if(id===0x525){yield* spay(global('global658a94'));return 1;}
  if(id===0x524){yield* copy(global('global658a94'));return 1;}
  if(id===0x523){yield* rename(global('global658a94'));return 1;}
  if(id===0x526){
   if(restore(global('global658a94')))call('invalidateRect',h,null,0);
   return 1;
  }
  if(id===0x4f4){ //4153ce: Get_g_Case's by-value reference, 4e4ff0, then the Cancel close
   if(!(yield* returnPet(global('global658a94'))))return 1;
   const local=createNativePetStartupWorldReferences(world).caseReference();reindexCase(local.fieldc);createNativeReferenceLink(world).destroy(local,0);
   close(h,0);return 1;
  }
  return 0;
 }
 function* procedureTask(h,message,wp,lp){
  const memory=heap(),supplied=call('getNativePetzProfileDialogStackBytes',FRAME);if(!(supplied instanceof Uint8Array)||supplied.length!==FRAME)fail('0x8680-byte automatic storage');
  const raw=memory.registerStackStorage(supplied),frame=(o,n)=>memory.bytes(raw,o,n);
  try{
   rows();let result=0;
   if(message===0x110)result=initialize(h,lp,frame);
   else if(message===0xf)result=paint(h,frame);
   else if(message===0x10){close(h,0);result=1;}
   else if(message===0x111)result=yield* command(h,wp,lp,frame);
   memory.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(raw);throw error;}
 }
 // Modal intents of a WM_COMMAND resolve through the dialog and MessageBox owners.
 const procedureAsync=(...args)=>drive(procedureTask(...args));
 async function drive(task){
  // The page drives the task through its pet persistence (writes, deletes, moves and their retry dialog).
  if(typeof world.runNativeDialogPersistence==='function')return world.runNativeDialogPersistence(task,{resolveDialog:intent=>{if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');return world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);},resolveMessageBox:intent=>{if(typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');return world.resolveNativeMessageBox(intent);}});
  let step=task.next();
  while(!step.done){const intent=step.value;let answer;
   try{if(intent?.kind==='dialog'){if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');answer=await world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}
    else if(intent?.kind==='message-box'){if(typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');answer=await world.resolveNativeMessageBox(intent);}
    else fail('recovered modal intent');}
   catch(error){step=task.throw(error);continue;}
   step=task.next(answer);
  }
  return step.value;
 }
 // 415650: index below the adopted count and no Shell modal (+550) open.
 function* runTask(index){
  if(index>=global('global66aa04'))return;if(!nil(shell().field550))return;
  {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
  if(rowData(index).getUint32(0x314,true)&0xc00)yield* confirmImport(index,shell().field540);
  {const o=call('getPetLifecycleGlobals');o.field34=(o.field34+1)|0;}
  const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xb7,parent:shell().field540,procedure:NATIVE_PETZ_PROFILE_DIALOG,param:index});
  if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
  {const s=shell();s.field550=(s.field550-1)|0;}
 }
 // 4e5050: both Case slot pets (+3da4/+3db4) take their LoadInfo names (+3db8/+3dbc).
 function refreshCaseNames(actor){
  const s=actor.execution,memory=heap();
  for(const [pet,index] of [[s.field3da4,s.field3db8],[s.field3db4,s.field3dbc]])if(!nil(pet))strcpy(memory.bytes(pet,0x3696,0x100),row(index).subarray(2));
  const slots=world.nativeCaseSlots;if(slots)for(let k=2;k<slots.max;k++){const pet=slots.target(s,k);if(!nil(pet))strcpy(memory.bytes(pet,0x3696,0x100),row(slots.index(s,k)).subarray(2));} //port addition: the extra slot pets (native-case-slots.js)
 }
 return{runTask,procedureTask,procedure:(...args)=>runNativeSynchronousTask(procedureTask(...args)),procedureAsync,spayProcedure,confirmProcedure,returnProcedure,importProcedure:(...args)=>runNativeSynchronousTask(importTask(...args)),importProcedureAsync:(...args)=>drive(importTask(...args)),importTask,matchStatus,refreshCaseNames,reindexCase,rename,returnPet,erase,unload};
}
