import {createNativeIntroDialog,formatNativeIntroText} from './native-intro-dialog.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {formatNativeShellVersion} from './native-shell-version.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryLines} from './native-memory-lines.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {restoredCounterpartText} from './native-restored-counterpart-text.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
// Help > About... (0x4e38): DoAboutDialog 40bef0..40bf6b opens dialog 129 with
// procedure 40bf70..40c13a. Help > About Area... (0x4e39): 40c350..40c3cb opens
// dialog 190 with procedure 40c140..40c34f, which reads the current Area's text
// through Area +a0: DownloadArea::LoadAreaAboutText 4b09b0..4b0b5a in every
// shipped scene module except the Editor; Area (and its exe subclasses) 4aee40
// returns null. Both openers refuse inside another modal (Shell +550) and yield
// DialogBoxParamA as a {kind:'dialog'} intent, like General Options.
export const NATIVE_ABOUT_DIALOG=Object.freeze({address:0x40bf70});
export const NATIVE_ABOUT_AREA_DIALOG=Object.freeze({address:0x40c140});
const TRN=3; //strlen("Trn") at 63b2b8
// The restored Family Room's ABOUT_FAMILYROOM is literal text, including the final line about flowers.
const restoredFamilyRoomAbout = [
 'Relax by the fireside and watch your Petz play!  Use the mantle to store ',
 'your souvenirs from other Play Scenes.  Hang clocks or pictures on the wall',
 'or put Flowers from the Backyard in the Vase.',
].join('\r\n');
export function createNativeAboutDialogs(world){
 const fail=n=>{throw Error(`Native About dialogs require ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals');
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{const b=bytes(x),n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length>=b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const length=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return n;};
 const frame=(name,size,body)=>{const h=heap(),bytes=call(name,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`actual ${size}-byte automatic storage`);const raw=h.registerStackStorage(bytes);try{const r=body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}};
 const close=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result); //CleanEndDialog 401ef0
 // 40bef0 and 40c350 differ only in the template and procedure.
 function* open(id,procedure){
  if(shell().field550!==0)return;
  {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
  {const d=dlg();d.field34=(d.field34+1)|0;}
  const s=shell();yield Object.freeze({kind:'dialog',module:s.field518,id,parent:s.field540,procedure,param:0});
  {const t=shell();t.field550=(t.field550-1)|0;}
 }
 // 40bf70 frame (0x1c0): version +0 (0x40), format +40 (0x80), line +c0 (0x100).
 function aboutInit(h){
  return frame('getNativeAboutDialogStackBytes',0x1c0,(raw,m)=>{
   const version=m.bytes(raw,0,0x40),format=m.bytes(raw,0x40,0x80),line=m.bytes(raw,0xc0,0x100);
   // Strings 1400.. (0x578+n) fill list box 0x437; a missing id ends the list only on a multiple of ten.
   for(let n=0;;n=(n+1)|0){const id=((n<<16>>16)+0x578)|0;if(call('loadStringA',shell().field518,id,line,0x100)){call('sendDlgItemMessageA',h,0x437,0x180,0,line);continue;}if(id%10===0)break;}
   call('getDlgItemTextA',h,0xa5,format,0x80);
   // Ctrl+Shift held (GetAsyncKeyState high bits) shows Shell +555, the build's own version text.
   let argument;
   if(call('getAsyncKeyState',0x11)&0x8000&&call('getAsyncKeyState',0x10)&0x8000)argument=heap().bytes(shell(),0x555,256);
   else{formatNativeShellVersion(version,0x5000000);argument=version;} //MakeVersionString 479250: "5.00.00"
   formatNativeIntroText(line,format,argument);call('setDlgItemTextA',h,0xa5,line);return 1;
  });
 }
 function aboutPaint(h){
  return frame('getNativeAboutDialogStackBytes',0x1c0,(raw,m)=>{
   const paint=m.bytes(raw,0,64),dc=call('beginPaint',h,paint),palette=world.global6626a8;
   if(palette===undefined)fail('global6626a8');
   if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}
   call('endPaint',h,paint);return 0;
  });
 }
 function aboutProcedure(h,message,wp){
  if(message===0x110)return aboutInit(h);
  if(message===0xf)return aboutPaint(h);
  if(message===0x10||(message===0x111&&(wp&65535)===1))close(h,0);
  return 0;
 }
 // Area +a0: which body the current Area's table reaches.
 function aboutText(area,name,out,size){
  const t=area.field0;
  if(world.restoredFamilyRoom===true&&!world.restoredRoomSet&&isNativeFamilyRoomAreaTable(t)){
   put(out.subarray(0,size),restoredFamilyRoomAbout);return out;
  }
  if(t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib)return 0; //Area 4aee40: xor eax,eax; ret 0xc
  if(isNativePlaypenAreaTable(t))return 0; //the port's Playpen keeps 4aee40 (Petz 4's own text, string 7860, is left out)
  if(isNativeEditorAreaTable(t))return loadEditorAreaAboutText(area,name,out,size);
  if(t===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(t)||isNativeFamilyRoomAreaTable(t)||isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t))return loadAreaAboutText(area,out,size);
  return call('invokeNativeGotoAreaVirtual',area,t,0xa0,name,out,size);
 }
 // Editor.env10011ec0..10011f96 delegates for the editor itself; a custom
 // playscene (mode22) formats the author and appends its saved description.
 // The temporary CString reuses the caller's unused name argument slot.
 function loadEditorAreaAboutText(area,name,out,size){
  if(area.fielddd4!==22)return loadAreaAboutText(area,out,size);
  const h=heap();
  const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor About CString allocation failed.'),{nativeCode:error.code});};
  let temporary=allocate(1),owned=true;
  try{
   // mystring::Load491410 owns a separate0x204 automatic frame.
   frame('getNativeEditorStringLoadStackBytes',0x204,(raw,m)=>{
    const buffer=m.bytes(raw,4,512),count=call('loadStringA',shell().field518,0x204f,buffer,512);new DataView(m.bytes(raw).buffer,m.bytes(raw).byteOffset,4).setInt32(0,count,true);
    if(count>0){const fresh=allocate(length(buffer)+1),source=buffer.subarray(0,length(buffer)+1);bytes(fresh).set(source);const old=temporary;if(!nil(old))call('freeNativePetConstruction',old);temporary=fresh;}
   });
   const author=h.readPointer(area,0xcac);call('sprintf',out,bytes(temporary),bytes(author));
   const description=bytes(h.readPointer(area,0xca8)),limit=((size|0)-5)>>>0,destination=bytes(out),offset=length(destination),count=Math.min(limit,length(description));
   if(offset+count>=destination.length)fail('Editor strncat destination bounds');
   destination.set(description.subarray(0,count),offset);destination[offset+count]=0;
   const final=temporary;owned=false;if(!nil(final))call('freeNativePetConstruction',final);return out;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&owned&&!nil(temporary))call('freeNativePetConstruction',temporary);throw error;}
 }
 // DownloadArea::LoadAreaAboutText 4b09b0: the module's TXT "About_<stem>" lists
 // string ids; each LoadStringA(Shell +518, id, cursor, 0x800) is followed by CR LF,
 // and the last CR LF is cut. Frame: XMemory +0, stem +20 (0x34), line +54 (0x100),
 // path +154 (0x104); the XMemory is the frame's first 32 bytes. XLoadFromFile's
 // result is not checked.
 function loadAreaAboutText(area,out,size){
  const restored=restoredCounterpartText(world,area);
  if(restored){put(out.subarray(0,size),restored.about);return out;}
  return frame('getNativeAreaAboutTextStackBytes',0x258,(raw,m)=>{
   const local=raw,stem=m.bytes(raw,0x20,0x34),line=m.bytes(raw,0x54,0x100),path=m.bytes(raw,0x154,0x104),library=area.fieldaec;
   const memory=createNativeRawMemory(world),lines=createNativeMemoryLines(),destroy=()=>createNativeMemoryDestruction(world).destroy(local);
   memory.construct(local,library);
   try{
    const handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library),module=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)[0]??handles?.[0];
    if(module===undefined)fail('default module vector');
    if(call('loadStringA',module,0x3ea,stem,0x32)<1)stem[0]=0;
    put(path,`\\Art\\Sprites\\Area\\${text(stem)}\\About_${text(stem)}.txt`);
    createNativeMemoryLoading(world).load(local,path,'rt',0,true);
    memory.lock(local,false,false);
    let cursor=0,limit=size;
    for(let read=lines.read(local,line,limit);read!==null;read=lines.read(local,line,limit)){
     const target=out.subarray(cursor);
     if(!call('loadStringA',shell().field518,atoi(line),target,0x800)){destroy();return 0;}
     const n=length(target);limit=(limit-1-n)|0;cursor+=n;out[cursor]=13;out[cursor+1]=10;cursor+=2;
    }
    if(cursor<2)fail('an About text line (4b09b0 writes before its buffer otherwise)');
    out[cursor-2]=0;lines.rewind(local);memory.unlock(local);destroy();return out;
   }catch(error){if(Number.isInteger(error?.nativeCode))destroy();throw error;}
  });
 }
 // CRT atoi: optional white space and sign, then decimal digits.
 function atoi(b){const match=/^[\t\n\v\f\r ]*([+-]?\d*)/.exec(text(b));return Number.parseInt(match[1],10)|0;}
 // 40c140 frame (0x8274): name +0, format +74 (0x100), line +174 (0x100), text +274 (0x7fff).
 function areaInit(h){
  return frame('getNativeAboutAreaDialogStackBytes',0x8274,(raw,m)=>{
   const area=world.global66a820,name=m.bytes(raw,0,0x74),format=m.bytes(raw,0x74,0x100),line=m.bytes(raw,0x174,0x100),about=m.bytes(raw,0x274,0x8000);
   if(nil(area))fail('current Area 66a820');
   put(name,text(area.field32a));
   aboutText(area,name,about,0x7fff);
   call('setDlgItemTextA',h,0x4bc,about);
   // LoadInfo flag 0x20: the last three characters (meant to be "Trn") give way to string 0x1eb5, " Transition".
   if((area.field53c>>>5)&1){name[length(name)-TRN]=0;call('loadStringA',shell().field518,0x1eb5,format,0x100);put(name,text(name)+text(format));}
   call('getDlgItemTextA',h,0x4bd,format,0x100);
   if(world.translateNativeAboutAreaLabel47b0a0===undefined)translateNativeShellLabel(shell(),name,world);else call('translateNativeAboutAreaLabel47b0a0',shell(),name);
   formatNativeIntroText(line,format,name);call('setDlgItemTextA',h,0x4bd,line);return 1;
  });
 }
 // WM_PAINT: Oberon::LoadAreaIcon 4ce6c0 for the current Area's name, drawn by
 // 41a0a0 into static 0x4be (centred, no fill).
 function areaPaint(h){
  return frame('getNativeAboutAreaDialogStackBytes',0x8274,(raw,m)=>{
   const paint=m.bytes(raw,0x34,64),dc=call('beginPaint',h,paint),area=world.global66a820;
   const bitmap=use('getNativeOberonMenuBitmap4ce6c0',(manager,input)=>createNativeOberonMenuBitmap(world).lookup(manager,input),world.global66a810,area.field32a);
   if(!nil(bitmap)){world.nativeAdoptionDialogGdi.drawBitmap(bitmap,h,dc,0x4be,0,0); //41a0a0 returns at once for a null bitmap
    // Original leak repair (petz/interface/bugs/original/about-area-leaks-its-icon.md, "About Area leaks its icon bitmap on every paint"): 4ce6c0 returns a fresh
    // CreateDIBitmap owner, which 40c140 never deletes; 41a0a0 only borrows it. Retire it once 41a0a0 returns.
    call('deleteObject',bitmap);}
   call('endPaint',h,paint);return 0;
  });
 }
 function areaProcedure(h,message,wp){
  if(message===0x110)return areaInit(h);
  if(message===0xf)return areaPaint(h);
  if(message===0x10||(message===0x111&&(wp&65535)===1))close(h,0);
  return 0;
 }
 const procedures=new Map([[NATIVE_ABOUT_DIALOG,{procedure:aboutProcedure}],[NATIVE_ABOUT_AREA_DIALOG,{procedure:areaProcedure}]]);
 return{
  about:()=>open(0x81,NATIVE_ABOUT_DIALOG),
  aboutArea:()=>open(0xbe,NATIVE_ABOUT_AREA_DIALOG),
  aboutProcedure,areaProcedure,loadAreaAboutText,loadEditorAreaAboutText,
  resolve:entry=>procedures.get(entry)??null,
 };
}
