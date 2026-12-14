import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {NATIVE_ADOPTED_PET_NAME_MAX} from './native-pet-save-path.js';
// Adoption dialog procedures reached from 40fef0: naming 40ea70..40ee6b with
// its edit filter 40ea10, duplicate-name check 40e940, owner-name filter
// 441840/490540 and messages 401220; pledge 40f4c0..40fbef. Care alert 40f1f0..40f4b2
// (shown by 40fef0 when more than two pets are adopted) with its name layout
// 40ee80 and row removal 40f060; 40ee80's text extents use the same GDI layer.
// The pledge's custom GDI layer (font set 40e6f0/41b660, text extents, bitmap
// 41a0a0 and text 419f30 drawing) is the explicit nativeAdoptionDialogGdi
// presentation boundary; every other call keeps its original order.
export const NATIVE_ADOPTION_DIALOGS=Object.freeze({alert:Object.freeze({address:0x40f1f0}),name:Object.freeze({address:0x40ea70}),certificate:Object.freeze({address:0x40f4c0}),edit:Object.freeze({address:0x40ea10})});
const MONTHS=['','January','February','March','April','May','June','July','August','September','October','November','December'],SUFFIXES=['st','nd','rd','th'];
const DAY_SUFFIX=[0,1,2,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,0,1,2,3,3,3,3,3,3,3,0]; //40fc04
const PLEDGE_LINES=[1118,1119,1120,1121,1122],PLEDGE_TAIL=[1123,1204,1124]; //5a7754..5a7773
const PLEDGE_MOVES=[[1118,11,80,539,16],[1119,11,107,539,16],[1120,11,133,539,16],[1121,11,159,539,16],[1122,11,185,539,16],[1123,17,320,528,20],[1204,17,346,530,20],[1124,17,372,530,20],[1,150,401,105,23],[2,304,401,105,23],[1205,0,0,561,444],[1125,224,226,116,89]]; //5a7774..5a7850
const INVALID=new Set([...'\\/:*?<>|"'].map(c=>c.charCodeAt(0)).concat(0)); //strchr(5a8b98) also matches its terminator
// The naming edit filter's rule (40ea10) for one ANSI character: a name never holds \ / : * ? < > | " or &. Port use:
// Tools > Editor's Put back into the game checks a template's name with it (browser-pet-editor-tool.js).
export const nativeAdoptionNameAllows=code=>!INVALID.has(code)&&code!==0x26;
const initialized=new WeakSet();
export function initializeNativeAdoptionDialogGlobals(world,heap){
 if(initialized.has(world))return;
 for(const [name,size]of [['global658e10',0x100],['global659104',0x100],['global659424',0x100],['global658824',1]])if(world[name]===undefined)world[name]=heap.registerStaticStorage(new Uint8Array(size)); //658824 is the shared empty string
 Object.assign(world,{global658f24:-1,global659534:null,global6590f4:null,global659538:null,global658f94:null,global658f3c:null,global658f8c:0,global658cec:0});initialized.add(world);
}
export function createNativeAdoptionDialogs(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Adoption dialogs require ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals');
 const gdi=()=>world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi presentation');
 const bytes=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('ANSI byte storage');return b;};
 const text=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(p,s)=>{const b=bytes(p);if(s.length+1>b.length)fail('original fixed buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const ansi=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)&255).concat(0));
 // MSVCRT sprintf for the reached %s/%d templates; other conversions stay explicit.
 function format(template,args){let i=0;return template.replace(/%(%|s|d)/g,(_m,c)=>{if(c==='%')return '%';const v=args[i++];if(v===undefined)fail('sprintf argument');return c==='d'?String(v|0):typeof v==='string'?v:text(v);});}
 const item=(h,id)=>call('getDlgItem',h,id);
 const dlgText=(h,id,n)=>{const out=new Uint8Array(n);call('getDlgItemTextA',h,id,out,n);return text(out);};
 const setText=(h,id,s)=>call('setDlgItemTextA',h,id,ansi(s));
 const automatic=(size,body)=>{const heap=call('getNativeRuntimeMemory'),raw=heap.registerStackStorage(new Uint8Array(size));try{return body(raw);}finally{heap.releaseStackStorage(raw);}};
 const close=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,call('getNativeRuntimeMemory')).close(h,result):call('closeNativeIntroDialog401ef0',h,result);
 function cursorVirtual(actor,table,slot,...args){
  if(slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args); //48d490
  if(slot===0x2ac)return createNativeAlpoEventSound(world,cursorVirtual).surface(actor); //4a9320
  if(slot===0x18c)return actor.execution['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)]; //4206c0
  return call('invokeNativeAdoptionDialogCursorVirtual',actor,table,slot,...args);
 }
 // 4ba5a0()->+2a8(event,-1): cursor Alpo event sound 4a8ce0.
 function cursorSound(event){const cursor=global('global66a338');if(world.playNativeAdoptionDialogSound!==undefined)return call('playNativeAdoptionDialogSound',cursor,event);return createNativeAlpoEventSound(world,cursorVirtual).handle(cursor,event,-1);}
 function createFonts(){return gdi().createFonts();} //40e6f0 on a new 12-byte owner
 function destroyFonts(fonts){return gdi().destroyFonts(fonts);} //41b660(1)
 // 401220: deferred while DoWM_TIMER is active, otherwise a yielded MessageBox.
 function* message(code,titleId,prefixId,flags,clear){
  world.global6696c0=code;global('global6444a8')[0]=0;global('global6448a8')[0]=0;
  if(Number(global('global6587d0'))&255){const heap=call('getNativeRuntimeMemory'),row=heap.registerStackStorage(new Uint8Array(20)),d=new DataView(row.buffer,row.byteOffset,20);world.global658638=prefixId;world.global65863c=titleId; /*401243..401259*/world.global65864c=flags===0x84a50000?0:flags;d.setInt32(0,6,true);try{createNativeApplicationNotice(world).queue(global('global6587e0'),row);}finally{heap.releaseStackStorage(row);}world.global658688=world.global6696c0;return -2;}
  return yield* createNativeErrorMessage(world).message(titleId,prefixId,flags===0x84a50000?0x10:flags,clear);
 }
 const subclass=(h,id)=>{const edit=item(h,id),old=call('setWindowLongA',edit,-4,NATIVE_ADOPTION_DIALOGS.edit);call('setWindowLongA',item(h,id),-21,old);};
 const unsubclass=(h,id)=>call('setWindowLongA',item(h,id),-4,call('getWindowLongA',item(h,id),-21));
 function* reject(h,id){setText(h,id,text(id===0x44e?global('global658e10'):global('global659424')));call('setFocus',item(h,id));call('sendMessageA',item(h,id),0xb1,0,-1);return 1;}
 // 40e940: trailing spaces trimmed in place; names compare case-insensitively.
 function* valid(index,name){
  const b=bytes(name);let n=b.indexOf(0);while(n>0&&b[n-1]===32)b[--n]=0;
  if(n===0){yield* message(0x1c,0x158b,0x1589,0x40,1);return false;}
  if(n>NATIVE_ADOPTED_PET_NAME_MAX&&world.getNativePetNameTooLongMessage!==undefined){
   const message=call('getNativePetNameTooLongMessage',NATIVE_ADOPTED_PET_NAME_MAX);
   yield Object.freeze({kind:'message-box',parent:null,title:'Petz 5',message,flags:0x2040});
   return false;
  }
  // A disabled save still owns its filename, even though it has no roster row.
  if(world.nativeContentSwitch?.petOff?.(text(name)+'.pet')){yield* message(0x1d,0x158b,0x1589,0x40,1);return false;}
  const fold=v=>v.replace(/[A-Z]/g,c=>c.toLowerCase()),value=fold(text(name)); //_strnicmp over equal lengths
  for(let i=0;i<global('global66aa04');i++){const row=nativeLoadInfoRows(global('global66aa00'))[i];if(fold(text(row.field2))===value&&i!==index){yield* message(0x1d,0x158b,0x1589,0x40,1);return false;}}
  return true;
 }
 function* nameCommand(h,id){
  if(id===2){unsubclass(h,0x44e);unsubclass(h,0x44f);close(h,0);return 1;}
  if(id!==1)return 0;
  call('getDlgItemTextA',h,0x44e,global('global658e10'),0x100);call('getDlgItemTextA',h,0x44f,global('global659424'),0x100);
  if(!(yield* valid(global('global658f24'),global('global658e10'))))return yield* reject(h,0x44e);
  const owner=bytes(global('global659424'));let n=owner.indexOf(0);while(n>0&&owner[n-1]===32)owner[--n]=0;put(owner,text(owner).split('').filter(c=>!INVALID.has(c.charCodeAt(0))).join('')); //441840
  if(text(owner).length===0){yield* message(0x1c,0x158b,0x1589,0x40,1);return yield* reject(h,0x44f);}
  unsubclass(h,0x44e);unsubclass(h,0x44f);close(h,1);return 1;
 }
 function nameInit(h,param){
  cursorSound(0x14);subclass(h,0x44e);
  const sex=new Uint8Array(0x32);call('loadStringA',shell().field518,((~param&2)|0x37c8)>>1,sex,0x32);
  setText(h,0x454,format(dlgText(h,0x454,0x100),[sex,global('global659104')]));
  setText(h,0x44e,text(global('global658e10')));
  const cursor=world.global66a338,empty=world.getNativeNullSprite===undefined?global('global66acf8'):call('getNativeNullSprite');
  if(world.notifyNativeAdoptionDialogEvent4cefd0!==undefined)call('notifyNativeAdoptionDialogEvent4cefd0',0x33,empty,cursor,0);else createNativeAlpoDestruction(world).notify(0x33,empty,cursor,0);
  setText(h,0x44f,text(global('global659424')));subclass(h,0x44f);
  if(param&1)setText(h,0x450,format(dlgText(h,0x450,0x100),[global('global659104')]));
  return 1;
 }
 function paletteOnly(h){return automatic(64,ps=>{const dc=call('beginPaint',h,ps),palette=world.global6626a8;if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}call('endPaint',h,ps);return 0;});}
 function nameProcedure(h,message,wp,lp){
  if(message===0x110)return nameInit(h,lp);
  if(message===0xf)return paletteOnly(h);
  if(message===0x10)return runSync(nameCommand(h,2));
  if(message===0x111)return runSync(nameCommand(h,wp&65535));
  return 0;
 }
 function runSync(task){const step=task.next();if(!step.done)fail('a modal MessageBox continuation inside this synchronous dialog message');return step.value;}
 async function runAsync(task){let step=task.next();while(!step.done){const intent=step.value;if(intent?.kind!=='message-box'||typeof world.resolveNativeMessageBox!=='function')fail('a MessageBox owner for the dialog');step=task.next(await world.resolveNativeMessageBox(intent));}return step.value;}
 // 40ea10: WM_CHAR filter for both name edits.
 function editProcedure(h,message,wp,lp){
  if(message===0x102&&(INVALID.has(wp&255)||wp===0x26)){call('messageBeep',-1);return 1;}
  return call('callWindowProcA',call('getWindowLongA',h,-21),h,message,wp,lp);
 }
 function pledgeInit(h,param){
  cursorSound(0x15);world.global659538=param;
  const window=automatic(16,raw=>{call('getWindowRect',h,raw);const d=new DataView(raw.buffer,raw.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));});let [left,,right]=window;
  if(((right-left)|0)>0x23b){
   for(const [id,x,y,w,hh]of PLEDGE_MOVES)call('moveWindow',item(h,id),x,y,w,hh,0);
   const area=call('getShlGlobals'),screen=[area.field29c,area.field2a0,area.field2a4,area.field2a8];
   call('moveWindow',h,Math.trunc((((screen[2]-screen[0])|0)-0x23b)/2),Math.trunc((((screen[3]-screen[1])|0)-0x1c6)/2),0x23b,0x1c6,0);
  }
  const fonts=global('global659534'),empty=text(global('global658824')),owner=text(global('global659424')),pet=text(global('global658e10')),breed=text(global('global659104'));
  const line=(i,pad)=>format(dlgText(h,PLEDGE_LINES[i],0x200),i===0?[pad,owner]:[pad,pet,breed]);
  let widest=0;for(let i=0;i<5;i++){const cx=gdi().textWidth(h,fonts.field4,line(i,empty));if(cx>widest)widest=cx;}
  [left,,right]=automatic(16,raw=>{call('getWindowRect',item(h,0x45e),raw);const d=new DataView(raw.buffer,raw.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));});
  const spare=Math.trunc((((right-left)|0)-widest)/2)+1,space=(gdi().textWidth(h,fonts.field4,'   M')-gdi().textWidth(h,fonts.field4,'  M'))|0;
  let count=(Math.trunc(spare/space)+1)|0;if(count<0)count=0;else if(count>=0x100)count=0xff;
  const pad=' '.repeat(count);
  for(let i=0;i<5;i++)setText(h,PLEDGE_LINES[i],line(i,pad));
  setText(h,0x463,format(dlgText(h,0x463,0x200),[pet,breed]));
  const [year,month,day]=automatic(16,raw=>{call('getLocalTime',raw);const t=new DataView(raw.buffer,raw.byteOffset,16);return[t.getUint16(0,true),t.getUint16(2,true),t.getUint16(6,true)];});
  const kind=day>=1&&day<=31?DAY_SUFFIX[day-1]:3,template=dlgText(h,0x464,0x200);
  if(month<1||month>12)fail('SYSTEMTIME month inside the original 5a? month table');
  const monthText=ansi(MONTHS[month]),suffixText=ansi(SUFFIXES[kind]);const translate=t=>world.translateNativeAdoptionPledgeLabel47b0a0===undefined?translateNativeShellLabel(shell(),t,world):call('translateNativeAdoptionPledgeLabel47b0a0',shell(),t);translate(monthText);translate(suffixText);
  setText(h,0x464,format(template,[day,suffixText,monthText,year]));
  world.global6590f4=world.loadNativeAdoptionPledgeBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0x1ff,world.global6626a8):call('loadNativeAdoptionPledgeBitmap43d350',shell().field518,0x1ff,world.global6626a8);
  return 1;
 }
 function pledgePaint(h){
  return automatic(64,ps=>{const dc=call('beginPaint',h,ps);
  if(!nil(world.global6590f4))gdi().drawBitmap(world.global6590f4,h,dc,0x4b5,0,0);
  if(!nil(world.global659538))gdi().drawBitmap(world.global659538,h,dc,0x465,0,0,'over');
  for(const id of PLEDGE_LINES)gdi().drawText(global('global659534').field4,dlgText(h,id,0x200),h,dc,id,0,1);
  for(const id of PLEDGE_TAIL)gdi().drawText(world.global658f94,dlgText(h,id,0x200),h,dc,id,1,1);
  call('endPaint',h,ps);return 1;});
 }
 function pledgeClose(h,result){if(!nil(world.global6590f4)){call('deleteObject',world.global6590f4);world.global6590f4=null;}close(h,result);return 1;}
 function pledgeProcedure(h,message,wp,lp){
  if(message===0x110)return pledgeInit(h,lp);
  if(message===0xf)return pledgePaint(h);
  if(message===0x10)return pledgeClose(h,0);
  if(message===0x30){world.global658f94=wp;return 0;}
  if(message===0x111){const id=wp&65535;if(id===1)return pledgeClose(h,1);if(id===2)return pledgeClose(h,0);}
  return 0;
 }
 // 40ee80: each adopted name fits control 0x47e's width, else is cut to the
 // longest prefix that fits with "..." (first tried at length-1).
 function alertNames(h,font,count){
  const r=automatic(16,raw=>{call('getWindowRect',item(h,0x47e),raw);const d=new DataView(raw.buffer,raw.byteOffset,16);return[0,8].map(o=>d.getInt32(o,true));}),width=(r[1]-r[0])|0;
  const extent=t=>gdi().textWidth(h,font,t),ellipsis=(extent('MM...')-extent('MM'))|0;
  for(let i=0;i<count;i++){
   let name=text(nativeLoadInfoRows(global('global66aa00'))[i].field2);
   if(extent(name)>width)for(let n=name.length-1;n>0;n--)if(extent(name.slice(0,n))<=((width-ellipsis)|0)){name=name.slice(0,n)+'...';break;}
   setText(h,0x47e+i,name);
  }
 }
 // 40f060(hwnd, shown, 9): whole empty rows of 67 dialog units close up.
 const ALERT_MOVED=[0x48b,1,2,0x48e,0x48f,0x489,0x48a,0x48c,0x48d]; //40f070..40f094
 function alertRows(h,shown,total){
  const rowHeight=automatic(16,raw=>{new DataView(raw.buffer,raw.byteOffset,16).setInt32(12,0x43,true);call('mapDialogRect',h,raw);return new DataView(raw.buffer,raw.byteOffset,16).getInt32(12,true);});
  const delta=Math.imul(Math.trunc(((total-shown)|0)/3),rowHeight)|0;if(delta===0)return;
  automatic(16,raw=>call('getWindowRect',h,raw));
  for(const id of ALERT_MOVED)automatic(16,raw=>{call('getWindowRect',item(h,id),raw);call('screenToClient',h,raw);const d=new DataView(raw.buffer,raw.byteOffset,16);call('setWindowPos',item(h,id),0,d.getInt32(0,true),(d.getInt32(4,true)-delta)|0,0,0,0x15);});
  for(let i=shown;i<total;i++){call('showWindow',item(h,0x474+i),0);call('showWindow',item(h,0x47e+i),0);}
  automatic(16,raw=>{call('getWindowRect',h,raw);const d=new DataView(raw.buffer,raw.byteOffset,16);call('setWindowPos',h,0,0,0,(d.getInt32(8,true)-d.getInt32(0,true))|0,((d.getInt32(12,true)-delta)|0)-d.getInt32(4,true)|0,0x16);});
 }
 function alertInit(h){
  cursorSound(0x13);world.global658f8c=global('global66aa04');
  let limit=9;const height=()=>{const s=shell();return(s.field2a8-s.field2a0)|0;};
  if(height()<0x2ee){if(Number(global('global659534').flag9)&255)limit=6;if(height()<0x244)limit=(limit-3)|0;}
  const count=global('global658f8c');world.global658cec=count<limit?count:limit;
  alertNames(h,world.global658f3c,world.global658cec);alertRows(h,world.global658cec,9);
  let template,first,second;
  if(count>limit){const b=new Uint8Array(0x100);call('loadStringA',shell().field518,0x1bcd,b,0x100);template=text(b);first=0x489;second=0x48e;}
  else{template=dlgText(h,0x488,0x100);call('showWindow',item(h,0x48b),0);first=0x48a;second=0x48f;}
  call('showWindow',item(h,first),0);call('showWindow',item(h,second),0);
  setText(h,0x488,format(template,[count]));return 1;
 }
 function alertPaint(h){
  return automatic(64,ps=>{const dc=call('beginPaint',h,ps),heap=call('getNativeRuntimeMemory');
  for(let i=0;i<global('global658cec');i++){
   const info=heap.readPointer(global('global66aa10'),i*16+12),picture=heap.readPointer(info,0x1404);
   if(nil(picture))continue;const bitmap=heap.readPointer(picture,0); //46d940
   if(!nil(bitmap))gdi().drawBitmap(bitmap,h,dc,0x474+i,0,0); //41a0a0 returns at once for a null bitmap
  }
  call('endPaint',h,ps);return 1;});
 }
 function alertProcedure(h,message,wp){
  if(message===0x110)return alertInit(h);
  if(message===0x30){world.global658f3c=wp;return 0;}
  if(message===0xf)return alertPaint(h);
  if(message===0x10){close(h,0);return 1;}
  if(message===0x111){const id=wp&65535;if(id===1){close(h,1);return 1;}if(id===2){close(h,0);return 1;}}
  return 0;
 }
 const procedures=new Map([[NATIVE_ADOPTION_DIALOGS.alert,{procedure:alertProcedure}],[NATIVE_ADOPTION_DIALOGS.name,{procedure:nameProcedure,procedureAsync:(h,m,wp,lp)=>m===0x111?runAsync(nameCommand(h,wp&65535)):nameProcedure(h,m,wp,lp)}],[NATIVE_ADOPTION_DIALOGS.certificate,{procedure:pledgeProcedure}],[NATIVE_ADOPTION_DIALOGS.edit,{procedure:editProcedure}]]);
 function resolve(entry){const found=procedures.get(entry);if(!found)fail(`recovered dialog procedure ${entry?.address?.toString(16)??entry}`);return found;}
 return{createFonts,destroyFonts,cursorSound,message,valid,nameProcedure,editProcedure,pledgeProcedure,alertProcedure,resolve};
}
