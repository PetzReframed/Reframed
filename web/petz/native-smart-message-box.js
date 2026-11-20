import {runNativeSynchronousTask} from './native-runtime-continuation.js';
// WarnErr::SmartMessageBox401df0..401ec5 (cdecl, varargs). Title string
// param_3 loads into its256-byte local, format param_2 into the512-byte local,
// then vsprintf writes the third512-byte local. Shell+2b and SSv+10 return -1,
// DoWM_TIMER byte6587d0 returns -2. The MessageBoxA call is a yielded
// {kind:'message-box'} intent, as in ErrorMessage401380.
export function createNativeSmartMessageBox(world){
 const fail=n=>{throw Error(`Native SmartMessageBox requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const text=b=>{if(typeof b==='string')return b.split('\0')[0];if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const argument=v=>typeof v==='string'||v instanceof Uint8Array?text(v):text(call('getNativeRuntimeMemory').bytes(v));
 // MSVCRT vsprintf for the reached %s/%d conversions; others fail explicitly.
 const format=(template,args)=>{let i=0;return template.replace(/%(.)/g,(_m,c)=>{if(c==='%')return '%';const v=args[i++];if(c==='d')return String(v|0);if(c==='s')return argument(v);return fail(`recovered vsprintf conversion %${c}`);});};
 function* showTask(hwnd,textId,titleId,flags,...args){
  if(!nil(call('getShlGlobals'))&&(Number(call('getShlGlobals').flag2b)&255))return -1;
  const ssv=()=>call('getNativeShellGlobalStorage').global668a84;
  if(!nil(ssv())&&(Number(ssv().flag10)&255))return -1;
  if(Number(world.global6587d0??0)&255)return -2;
  const heap=call('getNativeRuntimeMemory'),bytes=call('getNativeSmartMessageBoxStackBytes',null,0x500);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x500)fail('0x500 automatic bytes');
  const raw=heap.registerStackStorage(bytes),title=heap.bytes(raw,0,0x100),template=heap.bytes(raw,0x100,0x200),out=heap.bytes(raw,0x300,0x200);
  try{
   call('loadStringA',call('getShlGlobals').field518,titleId,title,0x100);
   call('loadStringA',call('getShlGlobals').field518,textId,template,0x200);
   const value=format(text(template),args);if(value.length>=out.length)fail('original512-byte vsprintf buffer');
   for(let i=0;i<value.length;i++)out[i]=value.charCodeAt(i)&255;out[value.length]=0;
   {const d=call('getNativeApplicationGlobals');d.field34=(d.field34+1)|0;}
   const result=yield Object.freeze({kind:'message-box',parent:hwnd,title:title.slice(0,title.indexOf(0)+1),message:out.slice(0,value.length+1),flags:flags>>>0});
   if(!Number.isInteger(result))fail('MessageBox integer result');
   heap.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 return{showTask,show:(...a)=>runNativeSynchronousTask(showTask(...a))};
}
