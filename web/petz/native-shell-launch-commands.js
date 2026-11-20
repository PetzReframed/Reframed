import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeAdoptionDialogs} from './native-adoption-dialogs.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
// The main-window commands (4046b0) that hand a file to ShellExecuteA:
// File > Activate Screen Saver Now (0x4e21, Area_ScreenSaver::
// DoIDM_FILE_ACTIVATESSV 4b2c80) runs "<system directory>\Petz 5.scr /s";
// Web > Petz Publisher (0x4e4c and 0x2b0e, PetzApp::DoIDM_WEB_PUBLISHER 404ef0)
// brings an open Publisher window (string 0x1e79) forward, or runs
// "<game>\publisher.exe" in the game folder; Web > Web Fun Pack (0x4e4f,
// DoIDM_WEB_FUNPACK 4050b0) opens "<argv[0] folder>Web Fun Pack\intro.htm";
// Web > Go To www.petz.com (0x4e50 and 0x2b0c, PetzApp::GoToWeb(0x1eaf) 405950)
// asks Confirm Web Connection (dialog 175, procedure 40cc50) while DlgGlobals
// +166 ("Confirm Web Launch") is set, then opens
// "<game>\Resource\Online\pfmpetz.url". A ShellExecuteA result of 32 or less is
// the original error box. In a browser ShellExecuteA finds no program to run
// (browser-windows-shell-platform.js), so each command ends in that box.
// argv[0] (658698, copied by WinMain 4021c0) is the module path the Shell keeps
// at +13c: the page has no command line.
export const NATIVE_WEB_CONFIRMATION_DIALOG=Object.freeze({address:0x40cc50});
export function createNativeShellLaunchCommands(world){
 const fail=n=>{throw Error(`Native shell launch commands require ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals');
 const text=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length+1>b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const shellText=offset=>{const s=shell(),h=nativeRuntimeMemoryFor(s);if(!h)fail('Shell text bytes');return text(h.bytes(s,offset,0x104));};
 const byte=(owner,offset)=>heap().bytes(owner,offset,1);
 const load=(id,out,n)=>call('loadStringA',shell().field518,id,out,n); //GetPetzString 441950
 const execute=(file,parameters,directory)=>call('shellExecuteA',shell().field540,ansi('open'),file,parameters,directory,1)|0;
 // The shared ShellExecuteA failure switch: 2, 3 and 32 are type 6, 8 is type 1
 // with "an unknown number of", any other value type 0xb with its decimal text.
 function* failure(result,out,named,titleId,prefixId){
  let type=0xb;
  if(result===2||result===3||result===0x20){type=6;if(named!==null)put(out,named);}
  else if(result===8){type=1;put(out,'an unknown number of');}
  else put(out,String(result)); //_itoa(result, buffer, 10)
  yield* createNativeErrorMessage(world).show(type,out,titleId,prefixId,0x84a50000,1); //ErrorMessage 401380
 }
 function* frame(size,body){const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{yield* body((o,n)=>h.bytes(raw,o,n));h.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 // 4b2c80: system directory +0 (0x208), "%s" path +208 (0x104).
 function* activateScreenSaver(){
  yield* frame(0x30c,function*(at){
   const directory=at(0,0x208),path=at(0x208,0x104);
   call('getSystemDirectoryA',directory,0x208);put(path,'\\Petz 5.scr');put(directory,text(directory)+text(path)); //sprintf("%s"), strcat
   const result=execute(directory,ansi('/s'),null);
   if(result<=0x20)yield* failure(result,directory,text(path),0x158f,0x1590);
  });
 }
 // 404ef0: file +0 (0x208), title and then name +208 (0x104).
 function* publisher(){
  yield* frame(0x30c,function*(at){
   const file=at(0,0x208),name=at(0x208,0x104);
   load(0x1e78,file,0x208);load(0x1e79,name,0x104);
   const window=call('findWindowA',null,name);
   if(!nil(window)){call('setForegroundWindow',window);return;}
   const game=shellText(0x38);put(file,game);load(0x1eb3,name,0x104);put(file,text(file)+text(name));
   const result=execute(file,null,ansi(game));
   if(result<=0x20)yield* failure(result,name,null,0x15a9,0x15aa);
  });
 }
 // 4050b0: file +0 (0x208), folder +208 (0x208).
 function* webFunPack(){
  yield* frame(0x410,function*(at){
   const file=at(0,0x208),folder=at(0x208,0x208);
   put(file,shellText(0x13c));let s=text(file);
   for(const slash of['\\','/']){const cut=s.lastIndexOf(slash);if(cut>=0)s=s.slice(0,cut+1);} //RemoveFilename 4904f0
   put(file,s);put(folder,s);put(file,s+'Web Fun Pack\\intro.htm');
   const result=execute(file,null,folder);
   if(result<=0x20)yield* failure(result,folder,null,0x15af,0x15b0);
  });
 }
 // GetWebConfirmationDialog 40cd80.
 function* confirm(){
  const s=shell();s.field550=(s.field550+1)|0;world.global6587ec=0;world.global6587ed=0;
  const d=dlg();d.field34=(d.field34+1)|0;
  const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xaf,parent:shell().field540,procedure:NATIVE_WEB_CONFIRMATION_DIALOG,param:0});
  if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
  {const t=shell();t.field550=(t.field550-1)|0;}
  return result===1;
 }
 // 405950: file +0 (0x104), the string +104 (0x104).
 function* goToWeb(id){
  if(byte(dlg(),0x166)[0]!==0&&!(yield* confirm()))return;
  yield* frame(0x208,function*(at){
   const file=at(0,0x104),name=at(0x104,0x104);
   load(id,name,0x104);put(file,shellText(0x38)+text(name));
   const result=execute(file,null,null);
   if(result>0x20)return;
   if(result===2||result===3){yield* createNativeErrorMessage(world).show(0x17,file,0x1582,0x1581,0x84a50000,1);return;}
   yield* createNativeAdoptionDialogs(world).message(result===8?0x16:result===0x1b||result===0x1f?0x15:0x18,0x1582,0x1581,0x84a50000,1); //401220
  });
 }
 // 40cc50: "Don't Ask for Confirmation Next Time" is 0x45d.
 function confirmationProcedure(h,message,wp){
  const close=result=>{byte(dlg(),0x166)[0]=call('isDlgButtonChecked',h,0x45d)?0:1;if(world.closeNativeIntroDialog401ef0===undefined)createNativeIntroDialog(world,heap()).close(h,result);else call('closeNativeIntroDialog401ef0',h,result);}; //401ef0
  if(message===0x110){call('checkDlgButton',h,0x45d,0);return 1;}
  if(message===0xf){const memory=heap(),ps=memory.registerStackStorage(new Uint8Array(64));try{const dc=call('beginPaint',h,ps),palette=world.global6626a8;if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}call('endPaint',h,ps);}finally{memory.releaseStackStorage(ps);}return 0;}
  if(message===0x10){close(2);return 0;}
  if(message===0x111){const id=wp&65535;if(id===1||id===2)close(id);}
  return 0;
 }
 function* command(id){
  if(id===0x4e21)yield* activateScreenSaver();
  else if(id===0x4e4c||id===0x2b0e)yield* publisher();
  else if(id===0x4e4f)yield* webFunPack();
  else if(id===0x4e50||id===0x2b0c)yield* goToWeb(0x1eaf);
  else fail(`a recovered shell launch command, not ${id}`);
  return 1;
 }
 return{command,goToWeb,resolve:entry=>entry===NATIVE_WEB_CONFIRMATION_DIALOG?{procedure:confirmationProcedure}:null};
}
