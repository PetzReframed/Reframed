import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_INTRO_DIALOG} from './native-application-intro-sequence.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {createNativeApplicationHelp} from './native-application-help.js';
// Entire419240..419972. Nested DialogBox calls suspend only the command
// continuation; initialization and painting stay synchronous message handlers.
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),nil=x=>x===0||x===null;
export function formatNativeIntroText(output,format,...args){let out=0,arg=0;const write=byte=>{if(out>=output.length)throw Error('Native Intro sprintf exceeds actual automatic storage.');output[out++]=byte;};for(let i=0;;i++){if(i>=format.length)throw Error('Native Intro sprintf requires terminated format.');const c=format[i];if(!c)break;if(c!==37){write(c);continue;}const next=format[++i];if(next===37){write(37);continue;}if(next!==115)throw Error('Native Intro sprintf requires recovered%s format.');const input=args[arg++];if(!(input instanceof Uint8Array))throw Error('Native Intro sprintf requires ANSI argument.');let j=0;for(;;j++){if(j>=input.length)throw Error('Native Intro sprintf requires terminated argument.');if(!input[j])break;write(input[j]);}}write(0);return out-1;}
export function initializeNativeIntroDialogGlobals(world,heap){const raw=heap.registerStaticStorage(new Uint8Array(48));for(const [i,name]of ['global659778','global659790'].entries()){if(Object.hasOwn(world,name))throw Error(`Native Intro requires unclaimed ${name}.`);world[name]=heap.bytes(raw,i*24,24);}}
export function createNativeIntroDialog(world,heap){
 const fail=n=>{throw Error(`Native Intro dialog requires ${n}.`);},capture=name=>{const fn=world[name];if(typeof fn!=='function')fail(name);return(...args)=>{const value=fn.call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};},call=(name,...args)=>capture(name)(...args),shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals');
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,text=p=>{const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function copy(out,input){const source=bytes(input),target=bytes(out),n=source.indexOf(0)+1;if(n===0)fail('terminated copy source');const a=new DataView(source.buffer,source.byteOffset,source.length),b=new DataView(target.buffer,target.byteOffset,target.length);let i=0;for(;i+4<=n;i+=4)b.setUint32(i,a.getUint32(i,true),true);for(;i<n;i++)b.setUint8(i,a.getUint8(i));}
 const half=x=>((x-(x>>31))|0)>>1;
 function close(hwnd,result){
  const supplied=call('getNativeIntroDialogCloseStackBytes',0x20);if(!(supplied instanceof Uint8Array)||supplied.length!==0x20)fail('actual close automatic bytes');
  const raw=heap.registerStackStorage(supplied),v=createNativeHeapRecordViews(heap,raw),point=v.record(8,8),rect=v.record(16,16);
  try{call('getWindowRect',hwnd,rect);point.field0=rect.field0;point.field4=rect.field4;const convert=capture('screenToClient');convert(shell().field540,point);rect.field0=point.field0;rect.field4=point.field4;point.field0=rect.field8;point.field4=rect.fieldc;convert(shell().field540,point);rect.field8=point.field0;rect.fieldc=point.field4;call('invalidateRect',shell().field540,rect,0);const returned=call('endDialog',hwnd,result);heap.releaseStackStorage(raw);return returned;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 function* message(hwnd,msg,wParam,lParam,asyncMode=false){
  const supplied=call('getNativeIntroDialogStackBytes',0x3a8);if(!(supplied instanceof Uint8Array)||supplied.length!==0x3a8)fail('actual0x3a8 automatic bytes');
  const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw),at=(o,n)=>heap.bytes(raw,o,n),record=(o,n)=>views.record(o,n),rect=record(0x14,16),buffer=at(0x1a8,256),formatted=at(0x2a8,256),done=value=>{heap.releaseStackStorage(raw);return value;};
  try{
   if(msg===0x10){close(hwnd,10001);return done(0);}
   if(msg===0xf){
    views.pointers.add(0x28);const paint=record(0x28,64);call('beginPaint',hwnd,paint);
    const palette=world.global6626a8;if(!nil(palette)){const select=capture('selectPalette'),old=select(paint.field0,palette,0);call('realizePalette',paint.field0);select(paint.field0,old,0);}
    const translated=record(0x10,4);let id=6000,bitmap=call('getDlgItemInt',hwnd,id,translated,0);
    const operations=createNativeIntroBitmap(world,heap),load=(...a)=>world.loadNativeIntroBitmap419d20===undefined?operations.load(...a):call('loadNativeIntroBitmap419d20',...a);
    while(translated.field0&&!nil(bitmap)){let dib=load(options().field5c,bitmap,0);if(nil(dib))dib=load(shell().field518,bitmap,0);if(nil(dib))break;if(world.drawNativeIntroBitmap41a390===undefined)operations.draw(dib,hwnd,paint.field0,id,0,0);else call('drawNativeIntroBitmap41a390',dib,hwnd,paint.field0,id,0,0);call('globalFree',dib);id=(id+1)|0;bitmap=call('getDlgItemInt',hwnd,id,translated,0);}
    call('endPaint',hwnd,paint);return done(0);
   }
   if(msg===0x110){
    call('setCursor',call('loadCursorA',null,32512));call('getWindowRect',hwnd,rect);const offset=capture('offsetRect');offset(rect,-rect.field0,-rect.field4);
    // The browser's startup viewport can already be larger than the shell's
    // original work area. Center Intro in the space the player actually sees.
    const work=world.getNativeIntroWorkArea?.();
    if(work)offset(rect,work.left+half((work.right-work.left-rect.field8)|0),work.top+half((work.bottom-work.top-rect.fieldc)|0));
    else{const first=shell(),second=shell();offset(rect,half(((second.field2a4-second.field29c)|0)-rect.field8|0),half(((first.field2a8-first.field2a0)|0)-rect.fieldc|0));}
    call('moveWindow',hwnd,rect.field0,rect.field4,(rect.field8-rect.field0)|0,(rect.fieldc-rect.field4)|0,0);
    const load=capture('loadStringA');
    if(lParam&4){const id=shell().field278===0?1052:1051;load(options().field5c,id,buffer,256);call('setWindowTextA',hwnd,buffer);}
    if(lParam&2)call('enableWindow',call('getDlgItem',hwnd,10000),0);
    if(world.global658df8)call('enableWindow',call('getDlgItem',hwnd,10002),0);
    if(world.global658988){load(options().field5c,1001,at(0x88,32),32);load(options().field5c,1002,at(0x68,32),32);if(call('getDlgItemTextA',hwnd,10002,buffer,256)&&text(buffer)===text(at(0x88,32)))call('setDlgItemTextA',hwnd,10002,at(0x68,32));}
    if(lParam&8){
     if(text(world.global659778)===''){
      load(options().field5c,1053,world.global659778,21);copy(world.global659790,world.global659778);
      function product(path,target){const file=createNativeMemoryLoading(world).openFile(path,'rt');if(nil(file))return;call('fread',at(0xa8,256),1,20,file);if(!(file.flagc&32)){at(0xa8,256)[20]=0;const value=text(at(0xa8,256)),end=value.search(/[@\n]/);if(end>=0)at(0xa8,256)[end]=0;copy(target,at(0xa8,256));}call('fclose',file);}
      if(shell().field278!==0)product('\\Adoption Kit\\Dogz\\Product.ID',world.global659778);
      if(shell().field278!==1)product('\\Adoption Kit\\Catz\\Product.ID',world.global659790);
     }
     let active=1501,hidden=1502,a,b;
     if(shell().field278===2){call('getDlgItemTextA',hwnd,active,buffer,256);a=world.global659778;b=world.global659790;}
     else{active=1502;hidden=1501;call('getDlgItemTextA',hwnd,active,buffer,256);if(shell().field278===1){a=ansi('Dogz');b=world.global659778;}else{a=ansi('Catz');b=world.global659790;}}
     if(world.formatNativeIntroText===undefined)formatNativeIntroText(formatted,buffer,a,b);else call('formatNativeIntroText',formatted,buffer,a,b);call('showWindow',call('getDlgItem',hwnd,hidden),0);call('setDlgItemTextA',hwnd,active,formatted);
    }
    if(lParam&1){const item=capture('getDlgItem');call('enableWindow',item(hwnd,10001),0);const send=capture('sendDlgItemMessageA');send(hwnd,10001,0xf4,0,1);call('sendMessageA',hwnd,0x401,10002,0);send(hwnd,10002,0xf4,1,1);call('setFocus',item(hwnd,10002));return done(0);}
    return done(1);
   }
   if(msg===0x111){
    const id=wParam&65535;
    if(id===9){const help=world.invokeNativeIntroHelp40a080;yield()=>help===undefined?createNativeApplicationHelp(world,heap)[asyncMode?'runAsync':'run'](0):help.call(world,0);return done(0);}
    if(id===1||id===2||id>=10000&&id<=10002){close(hwnd,wParam);return done(0);}
    const module=options().field5c,owner=options();owner.field34=(owner.field34+1)|0;const modal=world.dialogBoxParamA;if(typeof modal!=='function')fail('dialogBoxParamA');
    const result=yield()=>modal.call(world,module,id,hwnd,NATIVE_INTRO_DIALOG,10);
    if(result===-1&&call('loadStringA',module,wParam,at(0xa8,256),256)&&call('sscanf',at(0xa8,256),ansi('%d'),at(0x24,4))===1){const owner=options();owner.field34=(owner.field34+1)|0;const mapped=record(0x24,4).field0&65535;yield()=>modal.call(world,module,mapped,hwnd,NATIVE_INTRO_DIALOG,10);}
   }
   return done(0);
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 function procedure(...args){const iterator=message(...args);let step=iterator.next();while(!step.done){try{const value=step.value();if(value?.then)fail('asynchronous driver for nested modal');step=iterator.next(value);}catch(e){step=iterator.throw(e);}}return step.value;}
 async function procedureAsync(...args){const iterator=message(...args,true);let step=iterator.next();while(!step.done){try{step=iterator.next(await step.value());}catch(e){step=iterator.throw(e);}}return step.value;}
 return{procedure,procedureAsync,close};
}
