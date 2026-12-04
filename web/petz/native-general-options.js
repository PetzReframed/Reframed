import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeApplicationHelp} from './native-application-help.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeApplicationSettingsSave} from './native-application-settings-save.js';
import {createNativeOpenDib} from './native-open-dib.js';
import {invokeNativePlaypenArea} from './native-playpen-area.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
// Options > General Options (command 0x4e2a): DoGeneralDialog 40a890..40a90b,
// its dialog 128 procedure 40b0b0..40bdda, the wallpaper preview 40a910..40aa51,
// the startup-shortcut helper 40aa60 (its CoCreateInstance failure exit,
// 40aa60..40aaa5 and 40b072..40b082 -> 40adea..40ae0f) and the scroll helper
// 409fd0..40a058. Statics: wallpaper names 659530 (GlobalLock'd 0x104-byte rows),
// row count 658f88, chosen row 658fac and the row at WM_INITDIALOG 658f40; all are
// loader-zero until written. The procedure frame is 0x4b0 bytes: PAINTSTRUCT at
// +30, string buffer +70 (0x200), wallpaper path +270 (0x100), WIN32_FIND_DATAA +370.
// Port addition: the Playpen Wallpaper group (scroll bar 0x3fc, label 0x3fe, group 0x52f), which Petz 5's WM_INITDIALOG
// hides, works as Petz 4's does (docs petz/world/playpen.md): its rows are Petz 4's (every \Resource\Wallpaper\*.bmp but
// Logo.bmp, then "Logo"), the scroll bar gets their range, and the preview shows the wallpaper at its own size. The
// chosen wallpaper is kept in Shell +3f4 without its ".bmp", which LoadBackground 4ae1b0 adds; the reload asks the
// current Area's +fc and +9c, as IDOK does.
export const NATIVE_GENERAL_OPTIONS_DIALOG=Object.freeze({address:0x40b0b0});
const ROW=0x104;
const SHELL_LINK=[1,0x14,2,0,0,0,0,0,0xc0,0,0,0,0,0,0,0x46],SHELL_LINK_A=[0xee,0x14,2,0,0,0,0,0,0xc0,0,0,0,0,0,0,0x46];
// Check box -> ShlGlobals byte, in 40b0b0's WM_INITDIALOG and IDOK order.
const BOXES=Object.freeze([[0x3fb,0x3ef],[0x3f9,0x3f0],[0x3fd,0x3f1],[0x3f8,0x3ec],[0x401,0x3ed],[0x403,0x3ee],[0x3fa,0x3e4],[0x402,0x3e5],[0x404,0x3f2],[0x400,0x3f3]]);
// Day-Night radio buttons and the ShlGlobals +4fc mode each one stands for.
const RADIOS=Object.freeze([[0x4f8,1],[0x4f9,2],[0x4fa,3],[0x4fb,0]]);
// Port addition: every option takes effect on the click, while the dialog is open; the port's layout shows no OK
// button (browser-general-options-extension.js). The original writes the options at IDOK only. Here a click makes, for
// its control, the writes IDOK makes for it, in IDOK's order and through the same routines: a check box's Shell byte
// (BOXES, and Weather Effects at +4f8) and then its stored option, which is "Weather Enabled" for Weather Effects
// (CDataFile::SetInstData 477ab0, as IDOK writes it) and, for the others, the write SaveGlobals 479ed0 makes for that
// byte ("Cover Mouse Hole", "Want Banner Help", "Want Door Locked", "Start in Fullscreen", ...:
// native-application-settings-save.js saveShellOption); a Day-Night radio button's mode at +4fc and then
// "Day-Night Mode". A box the port layout hides is not applied, as IDOK does not read it back (shown below). The
// first click on an option remembers the value it replaces in world.nativeGeneralOptionsOpening, and the Cancel button
// (IDCANCEL) puts every remembered value back, with its stored option, before the original close. The caption's X and
// Escape reach this procedure as IDOK (the dialog platform's closeCommand), and Enter presses the hidden OK: the
// original IDOK body runs unchanged, writes the same values again and saves the globals, so they keep the changes.
// Reset (0x473, 40bbb1): DlgGlobals warning bytes turned back on.
const WARNINGS=Object.freeze([0x166,0x167,0x16b,0x16c,0x16d,0x16e,0x16f,0x170]);
export function createNativeGeneralOptions(world){
 const fail=n=>{throw Error(`Native General Options requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84;
 const zero=n=>world[n]??0;
 const byte=(owner,offset)=>heap().bytes(owner,offset,1);
 const int32=(owner,offset)=>{const b=heap().bytes(owner,offset,4);return new DataView(b.buffer,b.byteOffset,4);};
 const text=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length+1>b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const automatic=(size,body)=>{const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{const r=body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}};
 const item=(h,id)=>call('getDlgItem',h,id);
 // Browser restriction: original control1023 manages an OS Startup shortcut.
 // Keep it visible, unchecked and disabled, with no ShellLink calls from this UI.
 const disableWindowsStartup=h=>{call('checkDlgButton',h,0x3ff,0);call('enableWindow',item(h,0x3ff),0);};
 const string=(id,b,size)=>call('loadStringA',shell().field518,id,b,size); //GetPetzString 441950: LoadStringA(Shell +518)
 const close=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result); //CleanEndDialog 401ef0
 const row=i=>heap().bytes(zero('global659530'),Math.imul(i,ROW),ROW);
 const retail=()=>{const s=shell();return nil(s)||s.field30!==0;};
 // DoGeneralDialog 40a890: refused inside another modal (Shell +550).
 function* open(){
  if(shell().field550!==0)return;
  {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
  {const d=dlg();d.field34=(d.field34+1)|0;}
  const s=shell();yield Object.freeze({kind:'dialog',module:s.field518,id:0x80,parent:s.field540,procedure:NATIVE_GENERAL_OPTIONS_DIALOG,param:0});
  {const t=shell();t.field550=(t.field550-1)|0;}
 }
 // 40aa60: CoCreateInstance(CLSID_ShellLink 5c8f38, IID_IShellLinkA 5c8f48) fails
 // first in the browser, so every mode (0 query, 1 create, 2 delete the Startup
 // shortcut) returns 0 there.
 function startupShortcut(mode){
  call('coInitialize',null);
  const status=call('coCreateInstance',Uint8Array.from(SHELL_LINK),null,1,Uint8Array.from(SHELL_LINK_A),{value:null})|0;
  if(status>=0)fail(`the IShellLink Startup shortcut (40aa60 mode ${mode}) after CoCreateInstance`);
  call('coUninitialize');return 0; //4098f0 diagnostic is RET
 }
 const openDib=path=>world.openNativeDib43c990===undefined?createNativeOpenDib(world).open(path):call('openNativeDib43c990',path);
 // 40a910(hdc, hwnd): preview of row 658fac in static 0x405 and its label 0x3fe. Port: Petz 4's preview (40c140), the
 // wallpaper drawn at its own size, centred and cropped (stretch 0), where Petz 5 stretches bitmap 244. Petz 4 draws its
 // last row ("Logo") from bitmap 508, which the application's resources do not hold: Logo.bmp is that bitmap as a file.
 function preview(dc,h){
  automatic(0x184,(raw,m)=>{
   const label=m.bytes(raw,0,0x80),path=m.bytes(raw,0x80,ROW),index=zero('global658fac');
   const logo=index===((zero('global658f88')-1)|0);
   put(path,`${text(heap().bytes(shell(),0x38,ROW))}\\Resource\\Wallpaper\\${logo?'Logo.bmp':text(row(index))}`);
   const bitmaps=createNativeIntroBitmap(world,heap()),dib=openDib(path);
   if(nil(dib))return;
   if(world.drawNativeIntroBitmap41a390===undefined)bitmaps.draw(dib,h,dc,0x405,1,0);else call('drawNativeIntroBitmap41a390',dib,h,dc,0x405,1,0); //PaintDIBToDlgItemHANDLE, fill, stretch 0
   call('globalFree',dib);
   let name=text(row(index));const dot=name.lastIndexOf('.');if(dot>=0)name=name.slice(0,dot);
   name=name.replace(/[A-Z]/g,c=>c.toLowerCase());name=name.slice(0,1).toUpperCase()+name.slice(1); //_strlwr, toupper
   put(label,name);call('setDlgItemTextA',h,0x3fe,label);
  });
 }
 const write=(name,offset,size)=>{const source=heap().bytes(shell(),offset,size);if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,name,source,size,3);else call('writeNativeShellOption477ab0',world.global6658d0,name,source,size,3);}; //CDataFile::SetInstData 477ab0
 // Port addition (above): a clicked box's Shell byte and stored option, a clicked radio's mode and stored option, and
 // Cancel's way back. stored holds the value a click last stored for each byte, so that Cancel also stores the opening
 // value again when the game turned the byte back by itself meanwhile.
 const opening=()=>world.nativeGeneralOptionsOpening??={bytes:{},stored:{},mode:null,wallpaper:null};
 const keep=offset=>offset===0x4f8?write('Weather Enabled',0x4f8,1):createNativeApplicationSettingsSave(world).saveShellOption(shell(),offset);
 function applyBox(h,id){
  const offset=id===0x40b?0x4f8:BOXES.find(([box])=>box===id)?.[1];if(offset===undefined||id!==0x40b&&!shown(h,id))return;
  const state=opening(),cell=byte(shell(),offset);state.bytes[offset]??=cell[0];cell[0]=call('isDlgButtonChecked',h,id)?1:0;
  keep(offset);state.stored[offset]=cell[0];
 }
 function applyMode(mode){const cell=int32(shell(),0x4fc);opening().mode??=cell.getInt32(0,true);cell.setInt32(0,mode,true);write('Day-Night Mode',0x4fc,4);}
 // A wallpaper row's name without its ending: LoadBackground 4ae1b0 looks for "<name>.bmp".
 const stem=name=>name.replace(/\.bmp$/i,'');
 // The current Area's +fc (UsesBackground) and then +9c (LoadBackground), as IDOK calls them (40bad4..40baee). The game's
 // own Area classes answer +fc false (4b2670 in the exe's Area tables); the port's Playpen answers true.
 function reload(){
  const area=world.global66a820;if(nil(area)||!isNativePlaypenAreaTable(area.field0)||!invokeNativePlaypenArea(world,area,0xfc))return;
  if(world.loadNativePlaypenBackground4ae1b0===undefined)invokeNativePlaypenArea(world,area,0x9c);else call('loadNativePlaypenBackground4ae1b0',area);
 }
 // Port addition (above): a scroll that changes the row stores the wallpaper at once, as IDOK would (Shell +3f4, then its
 // stored option "Playpen Wallpaper"), and the Playpen shows it at once when the game is there.
 function applyWallpaper(){
  const cell=heap().bytes(shell(),0x3f4,ROW),name=stem(text(row(zero('global658fac'))));if(text(cell)===name)return;
  opening().wallpaper??=text(cell);put(cell,name);keep(0x3f4);reload();
 }
 function restore(){
  const {bytes,stored,mode,wallpaper=null}=opening();
  for(const [key,value] of Object.entries(bytes)){const offset=Number(key),cell=byte(shell(),offset);if(cell[0]===value&&stored[offset]===value)continue;cell[0]=value;keep(offset);}
  if(mode!==null){const cell=int32(shell(),0x4fc);if(cell.getInt32(0,true)!==mode){cell.setInt32(0,mode,true);write('Day-Night Mode',0x4fc,4);}}
  if(wallpaper!==null){const cell=heap().bytes(shell(),0x3f4,ROW);if(text(cell)!==wallpaper){put(cell,wallpaper);keep(0x3f4);reload();}}
 }
 function initialize(h,raw,m){
  world.global659530=0;world.nativeGeneralOptionsOpening={bytes:{},stored:{},mode:null,wallpaper:null}; //port addition: nothing changed yet (above)
  for(const [id,offset] of BOXES)call('checkDlgButton',h,id,byte(shell(),offset)[0]);
  const buffer=m.bytes(raw,0x70,0x200);
  string(0x20ab,buffer,0x200);call('setDlgItemTextA',h,0x527,buffer);
  call('checkDlgButton',h,0x40b,byte(shell(),0x4f8)[0]);
  for(const [id,label] of [[0x4f8,0x20af],[0x4f9,0x20b0],[0x4fa,0x20ad],[0x4fb,0x20ae],[0x528,0x20ac]]){string(label,buffer,0x200);call('setDlgItemTextA',h,id,buffer);}
  const mode=int32(shell(),0x4fc).getInt32(0,true);
  for(const [id,value] of RADIOS)call('checkDlgButton',h,id,[1,2,3].includes(mode)?Number(value===mode):Number(value===0));
  disableWindowsStartup(h);
  if(!nil(shell())&&shell().field30===0)call('enableWindow',item(h,0x3fc),0);
  if(shell().field278===1){call('enableWindow',item(h,0x406),0);call('enableWindow',item(h,0x3fb),0);}
  call('enableWindow',item(h,0x403),byte(shell(),0x3ec)[0]);call('enableWindow',item(h,0x401),byte(shell(),0x3ec)[0]);
  // Two FindFirstFileA passes over the wallpapers: count, then names. Port: Petz 4's search (its procedure 40c8e0 uses
  // "%s\Resource\Wallpaper\*.bmp", 60e3c0; Petz 5's searches logo.bmp only), passing over Logo.bmp in both passes: the
  // last row, "Logo", is that picture.
  world.global658f88=1;
  const path=m.bytes(raw,0x270,0x100),found=m.bytes(raw,0x370,0x140),name=()=>text(found.subarray(0x2c,0x2c+260)),logo=()=>name().toLowerCase()==='logo.bmp';
  put(path,`${text(heap().bytes(shell(),0x38,ROW))}\\Resource\\Wallpaper\\*.bmp`);
  let search=call('findFirstFileA',path,found);
  if(search!==-1)do{if(!logo())world.global658f88=(world.global658f88+1)|0;}while(call('findNextFileA',search,found));
  call('findClose',search);
  const count=world.global658f88,names=call('globalLock',call('globalAlloc',0x42,Math.imul(count,ROW)));
  world.global659530=names??0;
  if(nil(names)){close(h,0);return 0;}
  world.global658fac=(count-1)|0;
  let last=-1;search=call('findFirstFileA',path,found);
  if(search!==-1)do{if(logo())continue;last++;put(row(last),name());}while(call('findNextFileA',search,found));
  call('findClose',search);last++;
  // qsort(names, last, 0x104, 40b090 = _stricmp)
  const fold=s=>s.replace(/[A-Z]/g,c=>c.toLowerCase()),sorted=Array.from({length:last},(_,i)=>text(row(i))).sort((a,b)=>{a=fold(a);b=fold(b);return a<b?-1:a>b?1:0;});
  sorted.forEach((s,i)=>put(row(i),s));
  string(0x1b5a,row(last),ROW);
  const current=text(heap().bytes(shell(),0x3f4,ROW));let i=0;
  for(;i<count;i++)if(stem(text(row(i)))===current){world.global658fac=i;break;} //port: +3f4 keeps the name without ".bmp"
  if(i===count)world.global658fac=(i-1)|0;
  world.global658f40=world.global658fac;
  // Port: Petz 4's SetScrollInfo(SIF_RANGE|SIF_POS, 0..count-1, the chosen row, no redraw), where Petz 5 hides the
  // scroll bar, its label and its group.
  automatic(0x1c,scroll=>{const d=new DataView(scroll.buffer,scroll.byteOffset,0x1c);d.setUint32(0,0x1c,true);d.setUint32(4,5,true);d.setInt32(8,0,true);d.setInt32(12,(count-1)|0,true);d.setUint32(16,0,true);d.setInt32(20,world.global658fac,true);call('setScrollInfo',item(h,0x3fc),2,scroll,0);});
  if(world.desktopSceneAvailable!==true)call('enableWindow',item(h,0x400),0); //port limitation: Desktop mode is not available in the browser port; OK still stores the unchanged box
  return 1;
 }
 // Port: a box the port layout hides (Sound Effects, and Auto Save Photos and Include Background In
 // Photos, which the Petz Photo dialog owns) is not read back, so OK keeps the game's current value
 // instead of the one the hidden box was given at WM_INITDIALOG.
 const shown=(h,id)=>world.isWindowVisible===undefined||Boolean(call('isWindowVisible',item(h,id)));
 function accept(h){
  for(const [id,offset] of BOXES)if(shown(h,id))byte(shell(),offset)[0]=call('isDlgButtonChecked',h,id)?1:0;
  byte(shell(),0x4f8)[0]=call('isDlgButtonChecked',h,0x40b)?1:0;
  write('Weather Enabled',0x4f8,1);
  const mode=RADIOS.slice(0,3).find(([id])=>call('isDlgButtonChecked',h,id))?.[1]??0;
  int32(shell(),0x4fc).setInt32(0,mode,true);
  write('Day-Night Mode',0x4fc,4);
  disableWindowsStartup(h);
  const chosen=zero('global658fac'),opened=zero('global658f40');
  put(heap().bytes(shell(),0x3f4,ROW),stem(text(row(chosen)))); //port: without its ".bmp", which 4ae1b0 adds
  // 40b9d0..40bab3: a changed row other than "Logo" is opened (OpenDIB 43c990) and must be a one-plane 8-bit bitmap
  // (DibInfo 43ce10), or ErrorMessage 0x1b ("not at least 8-Bit") puts the opening row back. Every wallpaper the game
  // ships is one, so that message stays a boundary until players can add wallpapers of their own.
  if(chosen!==opened&&chosen!==((zero('global658f88')-1)|0)){
   const dib=openDib(ansi(`${text(heap().bytes(shell(),0x38,ROW))}\\Resource\\Wallpaper\\${text(row(chosen))}`));
   if(!nil(dib)){const info=new Uint8Array(40),d=new DataView(info.buffer);createNativeIntroBitmap(world,heap()).information(dib,info);const usable=d.getUint16(14,true)===8&&d.getUint16(12,true)===1;call('globalFree',dib);if(!usable)fail('the 8-bit wallpaper message 0x1b (40ba51) for a wallpaper the game does not ship');}
  }
  if(world.nativeApplicationCleanup479ed0===undefined)createNativeApplicationSettingsSave(world).saveShell(shell());else call('nativeApplicationCleanup479ed0',shell()); //SaveGlobals 479ed0
  if(chosen!==opened)reload();
  close(h,0);return 0;
 }
 // 409fd0(hwnd, wParam, scroll bar, min, max, page, &pos): always returns 1.
 function scroll(wp,bar,min,max,page){
  let pos=zero('global658fac');const code=wp&65535;
  if(code===2)pos=(pos-page)|0;
  if(code===0||code===2){pos=(pos-1)|0;if(!(pos>min))pos=min;}
  if(code===3)pos=(pos+page)|0;
  if(code===1||code===3){pos=(pos+1)|0;if(!(pos<max))pos=max;}
  if(code===5)pos=wp>>>16;
  world.global658fac=pos;
  automatic(0x1c,(raw,m)=>{const d=new DataView(raw.buffer,raw.byteOffset,0x1c);d.setUint32(0,0x1c,true);d.setUint32(4,4,true);d.setInt32(20,pos,true);call('setScrollInfo',bar,2,raw,1);});
  return 1;
 }
 function command(h,wp){
  const id=wp&65535;
  if(id===0x3ff){disableWindowsStartup(h);return 0;}
  if(id===1)return accept(h);
  if(id===2){restore();close(h,0);return 0;} //port addition: the Cancel button puts back what the clicks changed (above)
  if(id===9){const help=world.invokeNativeIntroHelp40a080;if(help===undefined)createNativeApplicationHelp(world,heap()).run(0);else call('invokeNativeIntroHelp40a080',0);return 0;}
  if(id===0x3f8){const on=call('isDlgButtonChecked',h,0x3f8);call('enableWindow',item(h,0x401),on);call('enableWindow',item(h,0x403),call('isDlgButtonChecked',h,0x3f8));applyBox(h,id);return 0;}
  if(id===0x473){byte(ssv(),0x11)[0]=1;for(const offset of WARNINGS)byte(dlg(),offset)[0]=1;return 0;}
  const radio=RADIOS.find(([r])=>r===id);
  if(radio){for(const [r] of RADIOS)call('checkDlgButton',h,r,Number(r===id));applyMode(radio[1]);return 0;}
  // 40bcfb: the demo build's retail-only options.
  if([0x404,0x400,0x3fa,0x3fb,0x3fd].includes(id)){if(!retail())fail('the retail-only option dialog 172 (40bcfb) of the demo build');applyBox(h,id);return 0;}
  applyBox(h,id); //port addition: Weather Effects and the boxes the original handles nowhere else; any other control is left alone
  return 0;
 }
 function procedure(h,message,wp,lp){
  if(message===0x111)return command(h,wp);
  if(message===0x114){if(scroll(wp,lp,0,(zero('global658f88')-1)|0,4)){applyWallpaper();const dc=call('getDC',h);preview(dc,h);call('releaseDC',h,dc);}return 0;} //port addition: applyWallpaper (above)
  if(message===0x110)return automatic(0x4b0,(raw,m)=>initialize(h,raw,m));
  if(message===2){const names=zero('global659530');if(!nil(names)){call('globalUnlock',call('globalHandle',names));call('globalFree',call('globalHandle',names));}return 0;}
  if(message===0xf)return automatic(0x4b0,(raw,m)=>{const paint=m.bytes(raw,0x30,64);call('beginPaint',h,paint);preview(heap().readPointer(paint,0),h);call('endPaint',h,paint);return 0;});
  return 0;
 }
 return{open,procedure,startupShortcut,hostServices:{nativeGeneralOptions40a890:open}};
}
