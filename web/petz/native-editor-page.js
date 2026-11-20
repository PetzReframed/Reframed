import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';

// ShowPage1000ff00..10180 and title1000fea0..fefb. CreateDialogParamA must
// dispatch the original modeless procedure17010; its page handlers are not
// synthesized here. CString resource formatting is the complete490f90 body.
export function createNativeEditorPage(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor page requires ${n}.`);},captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 function automatic(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeEditorPageStackBytes',area,n);if(!h||!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const result=body(h,raw);h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor title allocation failed'),{nativeCode:e.code});}
 const length=p=>{const n=bytes(p).indexOf(0);if(n<0)fail('terminated ANSI string');return n+1;};
 function assign(out,input){const p=allocate(length(input)),n=length(input),a=bytes(p),b=bytes(input);for(let i=0;i<n;i++)a[i]=b[i];if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);out.field0=null;}out.field0=p;}
 function resourceString(area,out,id,...args){return automatic(area,0x600,(h,raw)=>{out.field0=null;const text=h.bytes(raw,0,512),formatted=h.bytes(raw,512,1024),module=call('getShlGlobals').field518,load=world.loadStringA??createNativeLoadStringA(world).loadStringA;if(captured(load,'LoadStringA',module,id,text,512)>0)assign(out,text);const format=world.formatNativeEditorResourceString490f90??createNativeApplicationSplashCrt().hostServices.sprintf;captured(format,'vsprintf',formatted,out.field0,...args);assign(out,formatted);return out;});}
 function title(area,hwnd){return automatic(area,4,(h,raw)=>{const name=h.readPointer(area,0xdbc);if(bytes(name)[0]===0){call('setWindowTextA',hwnd,h.readPointer(area,0xfac));return;}const v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);const local=v.record(0,4);resourceString(area,local,0x204b,name);call('setWindowTextA',hwnd,local.field0);if(!nil(local.field0))call('freeNativePetConstruction',local.field0);});}
 function show(area,page){return automatic(area,0x30,(h,raw)=>{const v=createNativeHeapRecordViews(h,area),row=o=>{v.pointers.add(o);return v.record(o,4);},get=()=>h.readPointer(area,0xf60),frames=createNativeHeapRecordViews(h,raw),oldRect=frames.record(16,16),newRect=frames.record(0,16),lastRect=frames.record(32,16),reader=()=>world.readNativeEditorDialogString491360??createNativeEditorAreaExit(world).readDialogString;
  const first=get();if(!nil(first)){const mode=area.fielddd4;if(mode===20)captured(reader(),'CString dialog read',row(0xdbc),first,0x4f5);else if(mode===19){const read=reader();captured(read,'captured CString dialog read',row(0xca8),first,0x4f5);captured(read,'captured CString dialog read',row(0xcac),get(),0x4bb);}}
  const previous=get();oldRect.field0=0;oldRect.field8=0;oldRect.field4=0;oldRect.fieldc=0;if(!nil(previous))call('getWindowRect',previous,h.bytes(raw,16,16));
  const close=()=>{const handle=get();if(!nil(handle)){call('getWindowRect',handle,h.bytes(raw,32,16));const left=lastRect.field0,right=lastRect.field8,top=lastRect.field4;area.fielddc4=left;const bottom=lastRect.fieldc;area.fielddcc=right;area.fielddc8=top;area.fielddd0=bottom;const current=get();area.flagf28=1;call('destroyWindow',current);area.flagf28=0;h.writePointer(area,0xf60,null);}};
  if((page|0)===22){close();h.writePointer(area,0xf60,null);return;}
  const shell=world.getShlGlobals;area.fielddd4=page|0;const parent=captured(shell,'captured GetShlGlobals').field544,id=((area.fielddd4&65535)+0xfc)&65535,module=captured(shell,'captured GetShlGlobals').field518,hwnd=call('createDialogParamA',module,id,parent,0x10017010,area);title(area,hwnd);call('getWindowRect',hwnd,h.bytes(raw,0,16));
  let x,y,width,height;if(!nil(get())){height=(newRect.fieldc-newRect.field4)|0;width=(newRect.field8-newRect.field0)|0;y=oldRect.field4;x=oldRect.field0;}else if(area.fielddc4!==0||area.fielddcc!==0||area.fielddc8!==0||area.fielddd0!==0){height=(newRect.fieldc-newRect.field4)|0;width=(newRect.field8-newRect.field0)|0;y=area.fielddc8;x=area.fielddc4;}else{height=(newRect.fieldc-newRect.field4)|0;width=(newRect.field8-newRect.field0)|0;y=(captured(shell,'captured GetShlGlobals').field294-newRect.fieldc+newRect.field4-75)|0;x=(captured(shell,'captured GetShlGlobals').field290-newRect.field8+newRect.field0-75)|0;}
  call('moveWindow',hwnd,x,y,width,height,0);call('showWindow',hwnd,5);close();h.writePointer(area,0xf60,hwnd);
 });}
 return{show,title,resourceString};
}
