import {restoredTravelLabel,nativeTravelLabel,omitRestoredMenuRow} from './native-restored-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
// DoGotoSceneDialog410f00..410f7e / dialog215 procedure410410..410ef4.
// Original unsorted OWNERDRAWVARIABLE list1256; entries retain enumeration order.
export const NATIVE_GOTO_SCENE_LIST_DIALOG=Object.freeze({address:0x410410});
// 65887c..65897b: shared label scratch; 65897c is the certificate font handle.
const restoredTravelDialog=new WeakMap();
export function initializeNativeGotoSceneListGlobals(world,heap){
 if(world.global65887c===undefined)world.global65887c=heap.registerStaticStorage(new Uint8Array(0x100));
}
export function createNativeGotoSceneList(world){
 const fail=n=>{throw Error(`Native Go To scene list requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals');
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const put=(b,s)=>{if(s.length>=b.length)fail('bounded original ANSI buffer');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const global=n=>world[n]===undefined?fail(n):world[n];
 const frame=(size,body)=>{const h=heap(),b=call('getNativeGotoSceneListStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail(`actual ${size}-byte automatic storage`);const raw=h.registerStackStorage(b);try{const r=body(raw,h);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}};
 const view=(p,n,pointers=[])=>{const h=nativeRuntimeMemoryFor(p);if(!h)return p;const v=createNativeHeapRecordViews(h,p);for(const o of pointers)v.pointers.add(o);return v.record(0,n);};
 const find=input=>use('findNativeArea4ced30',(m,p)=>createNativeAreaLookup(world).find(m,p),global('global66a810'),input);
 const request=input=>use('requestNativeOberonArea4ceb10',(m,p)=>createNativeOberonInitialization(world).request(m,p),global('global66a810'),input);
 const close=(hwnd,result)=>use('closeNativeIntroDialog401ef0',(h,r)=>createNativeIntroDialog(world,heap()).close(h,r),hwnd,result);
 const send=(h,message,w,l)=>call('sendDlgItemMessageA',h,0x4e8,message,w,l);
 function retireBrushes(){for(const key of['global65953c','global659540']){const brush=global(key);if(!nil(brush))call('deleteObject',brush);}}
 function* openTask(command){
  if(shell().field550!==0)return;
  {const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;
  {const d=call('getNativeApplicationGlobals');d.field34=(d.field34+1)|0;}
  const parent=shell().field540,module=shell().field518;
  yield Object.freeze({kind:'dialog',module,id:215,parent,procedure:NATIVE_GOTO_SCENE_LIST_DIALOG,param:command});
  {const s=shell();s.field550=(s.field550-1)|0;}
 }
 function init(hwnd,command,b,h,raw){
  if(world.restoredRoomSet&&command===0x2ede)restoredTravelDialog.set(world,hwnd);else restoredTravelDialog.delete(world);
  const prefix=b.subarray(0x18,0x4a),label=b.subarray(0x58,0x158),canonical=b.subarray(0x158,0x258);
  use('loadNativeShellString441950',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),shell().field518,0x1c08,prefix,50);
  world.global65953c=call('createSolidBrush',call('getSysColor',5));world.global659540=call('createSolidBrush',call('getSysColor',13));
  let category;
  if(command===0x36ae){
   const owned=createNativeOberonAreaLoading(world),v=createNativeHeapRecordViews(h,raw);v.pointers.add(4);const temporary=v.record(4,4);
   for(let i=0;i<global('global66a368');i++){
    owned.filename(global('global66a360'),temporary,i);
    try{if(text(global('global66a820').field32a)!==text(temporary.field0))send(hwnd,0x180,0,temporary.field0);}
    catch(e){if(Number.isInteger(e?.nativeCode))owned.destroyString(temporary);throw e;}
    owned.destroyString(temporary);
   }category='Custom Scenes';
  }else if(command===0x2cea||command===0x2ede){
   const bitmaps=createNativeOberonMenuBitmap(world),home=command===0x2cea;
   for(let i=0;i<global('global66a57c');i++){
    const source=global('global66a578'),row=Array.isArray(source)?source[i]:nativeLoadInfoRows(source)[i],name=row.field102;
    if(world.restoredRoomSet&&omitRestoredMenuRow(text(name)))continue;
    if(text(name)===text(global('global66a820').field32a))continue;
    if(home){put(canonical,text(name));use('translateNativeOberonAreaName',(s,p)=>createNativeOberonInitialization(world).translate(s,p),shell(),canonical);}
    const area=find(name);if((use('getNativeGotoAreaHidden',bitmaps.predicate,area)&255)&&text(name)!=='Family Room')continue;
    if(home){if(row.field314&0x60)continue;const n=text(canonical);if(world.compareNativeGotoNames!==undefined){if(call('compareNativeGotoNames',canonical,'Nursery')===0)continue;}else{if([...n].some(c=>c.charCodeAt(0)>=128))fail('CRT locale case comparison');if(n.toLowerCase()==='nursery')continue;}}
    else if((row.field314&0x20)||!(row.field314&0x40))continue;
    const out=global('global65887c');put(bytes(out),text(name));use('translateNativeGotoShellLabel',(s,p)=>translateNativeShellLabel(s,p,world),shell(),out);if(restoredTravelDialog.get(world)===hwnd)put(bytes(out),restoredTravelLabel(text(out)));send(hwnd,0x180,0,out);
   }category=home?'Home Scenes':'Travel Scenes';
  }
  if(category!==undefined)put(label,text(prefix)+category);
  call('setWindowTextA',hwnd,label);return 1;
 }
 // Reached406b00 branch: itemID is temporarily11000, so only Go To measurement.
 function measure(menu,hwnd,control,p){return frame(0x258,(raw,h)=>{
  const b=h.bytes(raw),info=b.subarray(0x14,0x40),d=new DataView(info.buffer,info.byteOffset,44);d.setUint32(0,44,true);d.setUint32(4,0x22,true);
  call('getMenuItemInfoA',menu.field5c,p.field8,0,info);
  const v=createNativeHeapRecordViews(h,menu);v.pointers.add(0x6c);const rows=v.record(0x6c,12),name=createNativeMenuStrings(world).row(rows.field0,d.getUint32(32,true)).field0;
  const dc=call('getDC',null),font=call('getStockObject',17),old=call('selectObject',dc,font),rect=b.subarray(4,20);rect.fill(0);
  call('drawTextA',dc,name,-1,rect,0x420);call('selectObject',dc,old);call('releaseDC',null,dc);
  const r=new DataView(rect.buffer,rect.byteOffset,16);p.fieldc=(r.getInt32(8,true)+41)|0;p.field10=29;global('global658868').field68=(r.getInt32(12,true)-r.getInt32(4,true))|0;return 1;
 });}
 // Reached407aa0 branch: width=0, disabled=0; retains failed GetObjectA return.
 function bitmap(menu,dc,x,y,handle,rop,width,disabled){return frame(24,(raw,h)=>{
  if(width!==0||disabled!==0)fail('recovered unscaled enabled bitmap branch');
  if(!call('getObjectA',handle,24,raw))return 0;
  const d=new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,24),source=call('createCompatibleDC',dc),old=call('selectObject',source,handle);
  const result=call('bitBlt',dc,x,y,d.getInt32(4,true),d.getInt32(8,true),source,0,0,rop);call('selectObject',source,old);call('deleteDC',source);return result;
 });}
 function draw(hwnd,p,b){
  const name=b.subarray(0x58,0x158);send(hwnd,0x189,p.field8,name);
  const iconName=restoredTravelDialog.get(world)===hwnd?ansi(nativeTravelLabel(text(name))):name;
  const icon=use('getNativeOberonMenuBitmap4ce6c0',(m,n)=>createNativeOberonMenuBitmap(world).lookup(m,n),global('global66a810'),iconName),dc=p.field18,rect=b.subarray(8,24),r=new DataView(rect.buffer,rect.byteOffset,16);
  const box=()=>[p.field1c,p.field20,p.field24,p.field28],write=a=>a.forEach((x,i)=>r.setInt32(i*4,x,true));let oldPalette=null;
  const palette=global('global6626a8');if(!nil(palette)){oldPalette=call('selectPalette',dc,palette,0);call('realizePalette',dc);}
  write(box());if(!nil(icon)){r.setInt32(8,(p.field1c+30)|0,true);call('fillRect',dc,rect,global('global65953c'));use('drawNativeGotoBitmap407aa0',bitmap,global('global658868'),dc,(p.field1c+3)|0,(p.field20+2)|0,icon,0xcc0020,0,0);
   // Original leak repair: 4ce6c0 returns a fresh CreateDIBitmap owner; 410410
   // loses it after 407aa0. That helper restores its source DC but does not own
   // the bitmap. Retire only after it returns, preserving reached fault prefixes.
   call('deleteObject',icon);}
  write(box());r.setInt32(0,(p.field1c+30)|0,true);
  if(p.field10&1){
   call('setTextColor',dc,call('getSysColor',14));call('setBkColor',dc,call('getSysColor',13));call('fillRect',dc,rect,global('global659540'));
   write(box());r.setInt32(0,(p.field1c+1)|0,true);
   let pen=call('createPen',0,1,call('getSysColor',14)),old=call('selectObject',dc,pen);call('moveToEx',dc,r.getInt32(0,true),r.getInt32(4,true),null);call('lineTo',dc,(r.getInt32(0,true)+28)|0,r.getInt32(4,true));call('moveToEx',dc,r.getInt32(0,true),r.getInt32(4,true),null);call('lineTo',dc,r.getInt32(0,true),(r.getInt32(4,true)+28)|0);
   pen=call('createPen',0,1,call('getSysColor',13));call('deleteObject',call('selectObject',dc,pen));call('lineTo',dc,(r.getInt32(0,true)+28)|0,(r.getInt32(4,true)+28)|0);call('lineTo',dc,(r.getInt32(0,true)+28)|0,(r.getInt32(4,true)-1)|0);call('deleteObject',call('selectObject',dc,old));
  }else{call('setTextColor',dc,call('getSysColor',8));call('setBkColor',dc,call('getSysColor',5));call('fillRect',dc,rect,global('global65953c'));write(box());r.setInt32(0,(p.field1c+1)|0,true);}
  r.setInt32(0,(r.getInt32(0,true)+32)|0,true);
  if((p.field10&2)&&!(p.field10&1)){
   const left=r.getInt32(0,true),top=r.getInt32(4,true),right=r.getInt32(8,true),bottom=r.getInt32(12,true),y=(top+Math.trunc(((bottom-global('global658868').field68-top)|0)/2))|0;
   call('drawStateA',dc,null,null,name,text(name).length,left,y,(right-left)|0,(bottom-top)|0,0x21);
  }else call('drawTextA',dc,name,-1,rect,0x24);
  if((p.field10&3)===3){
   const source=call('createCompatibleDC',dc),old=call('selectObject',source,global('global658868').field10);call('setTextColor',dc,0);call('setBkColor',dc,0xffffff);
   write(box());r.setInt32(0,(p.field1c+29)|0,true);let width=(p.field24-r.getInt32(0,true))|0;if(width>256)r.setInt32(8,(r.getInt32(0,true)+256)|0,true);
   do{const left=r.getInt32(0,true),top=r.getInt32(4,true),right=r.getInt32(8,true),bottom=r.getInt32(12,true);call('bitBlt',dc,left,top,(right-left)|0,(bottom-top)|0,source,0,0,0x8800c6);for(const at of[0,8])r.setInt32(at,(r.getInt32(at,true)+256)|0,true);}while(r.getInt32(0,true)<p.field24);
   call('selectObject',source,old);call('deleteDC',source);
  }
  shell();if(!nil(oldPalette))call('selectPalette',dc,oldPalette,0);return 1;
 }
 function procedure(hwnd,message,wp,lp){return frame(0x458,(raw,h)=>{
  const b=h.bytes(raw);
  if(message===0x110)return init(hwnd,lp,b,h,raw);
  if(message===0x2c){if(wp!==0x4e8)return 0;const p=view(lp,24),old=p.field8;p.field8=0x2af8;const result=use('invokeNativeGotoMeasureItem406b00',measure,global('global658868'),hwnd,0x4e8,p);p.field8=old;return 1;}
  if(message===0x2b)return wp===0x4e8?draw(hwnd,view(lp,48,[20,24]),b):0;
  if(message===0xf){const paint=b.subarray(0x18,0x58),dc=call('beginPaint',hwnd,paint),palette=global('global6626a8');if(!nil(palette)){const old=call('selectPalette',dc,palette,0);call('realizePalette',dc);call('selectPalette',dc,old,0);}call('endPaint',hwnd,paint);return 0;}
  if(message===0x10){retireBrushes();close(hwnd,0);return 1;}
  if(message!==0x111)return 0;
  const control=wp&65535;if(control===0x4e8&&(wp>>>16)===2){procedure(hwnd,0x111,1,0);return 1;}
  if(control===2){retireBrushes();close(hwnd,0);return 1;}
  if(control!==1)return 0;
  const selected=send(hwnd,0x188,0,0);if(selected===-1)return 0;const name=b.subarray(0x258,0x458);if(send(hwnd,0x189,selected,name)===-1)return 0;
  const original=restoredTravelDialog.get(world)===hwnd?nativeTravelLabel(text(name)):text(name);put(name,original+'Trn');if(nil(find(name)))name[original.length]=0;request(name);retireBrushes();close(hwnd,1);return 1;
 });}
 return{openTask,procedure,measure,bitmap};
}
