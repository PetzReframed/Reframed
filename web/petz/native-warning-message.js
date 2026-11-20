import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
// WarnErr: WarningMessageWithShutoff 401b40..401df0, EngineWarningWithShutoff
// 401a80..401b3d, EngineErrorMessage 4011e0..401219 and the dialog 176
// procedure 4014f0..401a6f. Inside DoWM_TIMER (byte 6587d0) 401b40 does not open
// its dialog: it stores the texts and queues shell request 7, whose command runs
// 401a80 later; 401220 likewise queues request 6 for 4011e0. Outside it the
// dialog is a yielded {kind:'dialog'} intent, like Adopt Now's dialogs.
// Statics: s_ShutOff 658648, dialog flags 658678, dialog font 658668,
// deferred type 658688, theirError 6696c0, lastClearedError 6696c4 and the two
// 1024-byte parameter strings 6444a8/6448a8. 658648/658678/658668/658688 are
// loader-zero statics until written. The DrawTextA measurement in WM_INITDIALOG
// is the nativeAdoptionDialogGdi presentation boundary (dialog font not in the
// converted GDI packet).
export const NATIVE_WARNING_DIALOG=Object.freeze({address:0x4014f0});
const BUTTONS=[6,1,7,0x451]; //4014f0 locals at esp+28
export function createNativeWarningMessage(world){
 const fail=n=>{throw Error(`Native warning message requires ${n}.`);};
 const nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];},loaderZero=n=>world[n]??0;
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84;
 const bytes=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('ANSI byte storage');return b;};
 const text=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(p,s)=>{const b=bytes(p);if(s.length+1>b.length)fail('original 1024-byte buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const load=id=>{const b=new Uint8Array(0x400);call('loadStringA',shell().field518,id,b,0x400);return text(b);};
 // MSVCRT sprintf for the reached %s/%d conversions; others fail explicitly.
 const format=(template,args)=>{let i=0;return template.replace(/%(.)/g,(_m,c)=>{if(c==='%')return '%';const v=args[i++];if(c==='d')return String(v|0);if(c==='s'){if(typeof v!=='string')fail('sprintf %s argument');return v;}return fail(`recovered sprintf conversion %${c}`);});};
 const blocked=()=>{const s=shell();return !nil(s)&&(Number(s.flag2b)&255)!==0;};
 const silenced=()=>{const s=ssv();return !nil(s)&&(Number(s.flag10)&255)!==0;};
 function* dialog(param){
  const s=shell();s.field550=(s.field550+1)|0;world.global6587ec=0;world.global6587ed=0;
  {const d=dlg();d.field34=(d.field34+1)|0;}
  const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xb0,parent:shell().field540,procedure:NATIVE_WARNING_DIALOG,param});
  if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
  {const t=shell();t.field550=(t.field550-1)|0;}
  world.global6696c4=global('global6696c0');world.global6696c0=0;return result|0;
 }
 // 401b40(type, title string, prolog string, bool *shutoff, style, s1, s2, n).
 function* warning(type,titleId,prologId,shutoff,style,first,second,number){
  if(blocked()||silenced())return -1;
  world.global658648=shutoff;world.global6696c0=type;
  if(bytes(shutoff)[0]===0){world.global6696c4=type;world.global6696c0=0;return -1;}
  const prolog=load(prologId),template=load((global('global6696c0')+0x15df)|0);
  let body;
  if(nil(first)&&nil(second)){put(global('global6444a8'),format('%d',[number]));body=format(template,[text(global('global6444a8'))]);}
  else body=format(template,[text(first),text(second)]);
  put(global('global6444a8'),prolog+body); //strcat into the prolog buffer, then copied
  put(global('global6448a8'),load(titleId));
  if(Number(global('global6587d0'))&255){
   const h=heap(),row=h.registerStackStorage(new Uint8Array(20));
   try{new DataView(row.buffer,row.byteOffset,20).setInt32(0,7,true);createNativeApplicationNotice(world).queue(global('global6587e0'),row);}
   finally{h.releaseStackStorage(row);}
   world.global658688=global('global6696c0');return -2;
  }
  if(blocked()||silenced())return -1;
  return yield* dialog(style);
 }
 // 401a80(style): request 7's deferred dialog.
 function* engineWarning(style){
  if(blocked()||silenced())return -1;
  return yield* dialog(style);
 }
 // 4011e0: request 6 restores the deferred type, then 401000.
 function* engineError(){
  if(loaderZero('global658688')!==0&&global('global6696c0')===0)world.global6696c0=world.global658688;
  return yield* createNativeErrorMessage(world).message(loaderZero('global65863c'),loaderZero('global658638'),loaderZero('global65864c'),1);
 }
 const gdi=()=>world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi presentation');
 const automatic=(size,body)=>{const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{return body(raw,new DataView(raw.buffer,raw.byteOffset,size));}finally{h.releaseStackStorage(raw);}};
 const item=(h,id)=>call('getDlgItem',h,id);
 function initialize(h,style){
  let flags=0;if((style&4)===4)flags=1;if((style&1)===1)flags|=2;if((style&5)===5)flags|=4;if((style&0x40000)===0x40000)flags|=8;
  world.global658678=flags;
  call('checkDlgButton',h,0x451,0);call('setDlgItemTextA',h,0x452,global('global6444a8'));call('setWindowTextA',h,global('global6448a8'));
  if(flags&8)call('setWindowPos',h,-1,0,0,0,0,0x13);
  if(flags&7)call('showWindow',item(h,1),0);else{call('showWindow',item(h,6),0);call('showWindow',item(h,7),0);}
  const label=flags&2?'OK':flags&4?'Retry':null;
  if(label!==null){call('setWindowTextA',item(h,6),Uint8Array.from([...label,'\0'].map(c=>c.charCodeAt(0))));call('setWindowTextA',item(h,7),Uint8Array.from([...'Cancel\0'].map(c=>c.charCodeAt(0))));}
  const [width,height]=automatic(16,(raw,d)=>{call('getClientRect',item(h,0x452),raw);return[d.getInt32(8,true),d.getInt32(12,true)];});
  // GetDC, SetMapMode(MM_TEXT), SelectObject(658668), DrawTextA(DT_CALCRECT|DT_WORDBREAK), restore, ReleaseDC.
  const measured=gdi().textHeight(h,loaderZero('global658668'),text(global('global6444a8')),width)|0,delta=((height-measured)|0)-4|0;
  call('setWindowPos',item(h,0x452),0,0,0,width,(measured+4)|0,0x16);
  automatic(16,(raw,d)=>{call('getWindowRect',h,raw);call('setWindowPos',h,0,0,0,(d.getInt32(8,true)-d.getInt32(0,true))|0,((d.getInt32(12,true)-d.getInt32(4,true))|0)-delta|0,0x16);});
  for(const id of BUTTONS)automatic(16,(raw,d)=>{call('getWindowRect',item(h,id),raw);call('screenToClient',h,raw);call('setWindowPos',item(h,id),0,d.getInt32(0,true),(d.getInt32(4,true)-delta)|0,0,0,0x15);});
  return 1;
 }
 function end(h,result){
  bytes(global('global658648'))[0]=call('isDlgButtonChecked',h,0x451)===0?1:0;
  automatic(16,(raw)=>{call('getWindowRect',h,raw);const main=shell().field540;call('screenToClient',main,raw);call('screenToClient',main,heap().bytes(raw,8,8));call('invalidateRect',shell().field540,raw,0);});
  call('endDialog',h,result);return 0;
 }
 function paint(h){return automatic(64,raw=>{const dc=call('beginPaint',h,raw),palette=world.global6626a8;if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}call('endPaint',h,raw);return 0;});} //409f70
 function procedure(h,message,wp,lp){
  if(message===0x30){world.global658668=wp;return 0;}
  if(message===0xf)return paint(h);
  if(message===0x10)return end(h,loaderZero('global658678')&1?7:2);
  if(message===0x110)return initialize(h,lp);
  if(message===0x111){
   const id=wp&65535,flags=loaderZero('global658678');let result=wp;
   if(id===1)return end(h,result);
   if(id===6){if(flags&4)result=4;if(flags&2)return end(h,1);}
   else if(id!==7)return 0;
   if(result===7&&(flags&6))result=2;
   return end(h,result);
  }
  return 0;
 }
 return{warning,engineWarning,engineError,procedure};
}
