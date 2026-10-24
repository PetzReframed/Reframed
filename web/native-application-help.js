import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';
import {createNativeApplicationIntroSequence} from './native-application-intro-sequence.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';

// Full40a080..40a212 and help-not-available dialog40cb30..40cc4f. The WinHelp
// operation remains a platform service; no native process is launched here.
export const NATIVE_HELP_UNAVAILABLE_DIALOG=Object.freeze({address:0x40cb30});
const nil=x=>x===null||x===0,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeApplicationHelp(world,heap){
 const fail=n=>{throw Error(`Native application help requires ${n}.`);};
 const capture=name=>{const f=world[name];if(typeof f!=='function')fail(name);return(...a)=>{const r=f.call(world,...a);if(r?.then)fail(`synchronous ${name}`);return r;};};
 const call=(n,...a)=>capture(n)(...a),shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals');
 const scratch=(name,size)=>{const b=call(name,size);if(!(b instanceof Uint8Array)||b.length!==size)fail(`actual${size}-byte automatic storage`);return heap.registerStackStorage(b);};
 const load=(id,b,size)=>world.loadNativeShellString441950===undefined?createNativeLoadStringA(world).loadStringA(shell().field518,id,b,size):call('loadNativeShellString441950',shell().field518,id,b,size);
 function* sequence(quit,asyncModal){
  const raw=scratch('getNativeApplicationHelpStackBytes',0x208),filename=heap.bytes(raw,0x104,260),path=heap.bytes(raw,0,260),done=()=>{heap.releaseStackStorage(raw);};
  try{
   if(!nil(shell())&&nil(shell().field30)){
    if(!(Number(quit)&255)){
     const parent=shell().field540,owner=shell();owner.field550=((owner.field550??0)+1)|0;world.global6587ec=0;world.global6587ed=0;
     const current=options();current.field34=(current.field34+1)|0;const module=shell().field518;
     const result=yield()=>{if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');return world.dialogBoxParamA(module,172,parent,NATIVE_HELP_UNAVAILABLE_DIALOG,0x1ba7);};
     const after=shell();after.field550=(after.field550-1)|0;
     if(result===1049){const intro=createNativeApplicationIntroSequence(world,heap);yield()=>asyncModal?intro.runAsync(3,1,0):intro.run(3,1,0);}
    }
    return done();
   }
   const species=shell().field278;load(species===0?0x1eb1:species===1?0x1eb0:0x1eb2,filename,260);
   const root=shell().field38;if(world.sprintf===undefined)createNativeApplicationSplashCrt().hostServices.sprintf(path,ansi('%s%s'),root,filename);else call('sprintf',path,ansi('%s%s'),root,filename);
   if(Number(quit)&255)call('winHelpA',shell().field540,path,2,0);
   else{const window=shell().field540,help=capture('winHelpA');if(!help(window,path,9,0))help(shell().field540,path,3,0);}
   return done();
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function run(quit){const iterator=sequence(quit,false);let step=iterator.next();while(!step.done){let result;try{result=step.value();if(result?.then)fail('asynchronous modal driver');}catch(error){step=iterator.throw(error);continue;}step=iterator.next(result);}return step.value;}
 async function runAsync(quit){const iterator=sequence(quit,true);let step=iterator.next();while(!step.done){let result;try{result=await step.value();}catch(error){step=iterator.throw(error);continue;}step=iterator.next(result);}return step.value;}
 function procedure(hwnd,message,wParam,lParam){
  const raw=scratch('getNativeApplicationHelpDialogStackBytes',0x140),views=createNativeHeapRecordViews(heap,raw),done=value=>{heap.releaseStackStorage(raw);return value;};
  const close=result=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap).close(hwnd,result):call('closeNativeIntroDialog401ef0',hwnd,result);
  try{
   if(message===16){close(1);return done(0);}
   if(message===15){
    views.pointers.add(0);const paint=views.record(0,64);call('beginPaint',hwnd,paint);
    if(world.global6626a8===undefined)fail('global6626a8');const palette=world.global6626a8;
    if(!nil(palette)){const select=capture('selectPalette'),old=select(paint.field0,palette,0);call('realizePalette',paint.field0);select(paint.field0,old,0);}
    call('endPaint',hwnd,paint);return done(0);
   }
   if(message===272){const b=heap.bytes(raw,64,256);load(lParam,b,256);call('setDlgItemTextA',hwnd,1101,b);return done(1);}
   if(message===273&&((wParam&65535)===1||(wParam&65535)===1049))close(wParam);
   return done(0);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{run,runAsync,procedure,hostServices:{invokeNativeIntroHelp40a080:run}};
}
