import {createNativeAdoptionDialogs} from './native-adoption-dialogs.js';
import {createNativeErrorMessage} from './native-error-message.js';
// Options > Screen Saver Options (command 0x4e2c): Area_ScreenSaver::
// DoIDM_OPTIONS_SCREENSAVER 4b2df0..4b2fd0. Every step is a Windows service:
// an open "Display Properties" window gets message 0x1a (401220) and the
// foreground; otherwise SCRNSAVE.EXE in SYSTEM.INI [boot] names
// <system directory>\Petz 5.scr, HKCU\Control Panel\desktop is created,
// SPI_SETSCREENSAVEACTIVE is set and rundll32.exe opens the Screen Saver tab of
// desk.cpl. A ShellExecuteA result of 32 or less reaches ErrorMessage 401380:
// 2, 3 and 32 name "rundll32.exe" (type 6), 8 "an unknown number of" (type 1)
// and any other value its decimal text (type 0xb). The browser platform answers
// each service with its real outcome there (no other windows, no system
// directory, INI files, HKCU registry, screen saver or processes).
// Frame 0x310: HKEY at +0, system directory +4 (0x208), "%s" path +20c (0x104).
export function createNativeScreenSaverOptions(world){
 const fail=n=>{throw Error(`Native Screen Saver Options requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals');
 const text=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length+1>b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 function* open(){
  const h=heap(),raw=h.registerStackStorage(new Uint8Array(0x310));
  try{
   const window=call('findWindowA',ansi('#32770'),ansi('Display Properties'));
   if(!nil(window)){yield* createNativeAdoptionDialogs(world).message(0x1a,0x1584,0x1589,0x40,1);call('setForegroundWindow',window);h.releaseStackStorage(raw);return;}
   const directory=h.bytes(raw,4,0x208),path=h.bytes(raw,0x20c,0x104),key={field0:null};
   call('getSystemDirectoryA',directory,0x208);
   put(path,'\\Petz 5.scr');put(directory,text(directory)+text(path)); //sprintf("%s"), strcat
   call('writePrivateProfileStringA',ansi('boot'),ansi('SCRNSAVE.EXE'),directory,ansi('SYSTEM.INI'));
   if(call('regCreateKeyExA',0x80000001,'Control Panel\\desktop',0,null,0,0xf003f,null,key,null)===0){call('regCloseKey',key.field0);key.field0=null;}
   call('systemParametersInfoA',0x11,1,null,1);
   const result=call('shellExecuteA',shell().field540,ansi('open'),ansi('rundll32.exe'),ansi('shell32.dll,Control_RunDLL desk.cpl,10,1'),null,1)|0;
   if(result<=0x20){
    let type=0xb;
    if(result===2||result===3||result===0x20){type=6;put(directory,'rundll32.exe');}
    else if(result===8){type=1;put(directory,'an unknown number of');}
    else put(directory,String(result)); //_itoa(result, buffer, 10)
    yield* createNativeErrorMessage(world).show(type,directory,0x158d,0x158e,0x84a50000,1);
   }
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{open,hostServices:{nativeScreenSaverOptions4b2df0:open}};
}
