import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEditorObjectState} from './native-editor-object-state.js';
import {createNativeEditorAreaDestruction} from './native-editor-area-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeEditorOpen} from './native-editor-open.js';

// KillTempAlpo1000c730..1000c88f and inherited DownloadArea exit4b0d50.
// Custom mode22, non-advanced cleanup and the state save1000ca80 (Editor open)
// have complete defaults.
export function createNativeEditorAreaExit(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor exit requires ${n}.`);};
 const captured=(fn,name,...a)=>{if(typeof fn!=='function')fail(name);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${name}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const get=(p,o,pointer=false)=>{const h=nativeRuntimeMemoryFor(p);if(!h)return p[`field${o.toString(16)}`];if(pointer)return h.readPointer(p,o);const b=h.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);};
 const put=(p,o,value)=>{const h=nativeRuntimeMemoryFor(p);if(!h){p[`field${o.toString(16)}`]=value;return;}const b=h.bytes(p);new DataView(b.buffer,b.byteOffset,b.length).setInt32(o,value,true);};
 const length=p=>{const b=bytes(p),i=b.indexOf(0);if(i<0)fail('terminated CString');return i+1;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor CString allocation failed'),{nativeCode:e.code});}
 function copy(out,input,count){const a=bytes(out),b=bytes(input),ad=new DataView(a.buffer,a.byteOffset,a.length),bd=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=count;i+=4)ad.setUint32(i,bd.getUint32(i,true),true);for(;i<count;i++)a[i]=b[i];}
 // mystring::GetDlgItemTextA491360: captured GetDlgItem twice, exact-sized
 // temporary and copy, old CString freed only after the second allocation.
 // This helper has no native EH cleanup for the temporary on an exception.
 function readDialogString(out,hwnd,id){const getItem=world.getDlgItem;if(nil(captured(getItem,'getDlgItem',hwnd,id)))return;const control=captured(getItem,'getDlgItem',hwnd,id),n=(call('getWindowTextLengthA',control)+1)|0,temp=allocate(n);call('getDlgItemTextA',hwnd,id,temp,n);const fresh=allocate(length(temp)),count=length(temp);copy(fresh,temp,count);if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);out.field0=null;}out.field0=fresh;call('freeNativePetConstruction',temp);}
 function enableHiColor(surface,value){put(surface,0xa8,Number(value)&255);}
 function killTemporary(area){
  const h=nativeRuntimeMemoryFor(area),module=area.field0.module,b=call('getNativeEditorAreaExitStackBytes',area,16);if(!h||!(b instanceof Uint8Array)||b.length!==16)fail('actual16-byte automatic RECT');const frame=h.registerStackStorage(b),rect=createNativeHeapRecordViews(h,frame).record(0,16),av=createNativeHeapRecordViews(h,area);
  const string=o=>{av.pointers.add(o);return av.record(o,4);};
  try{
   const mode=area.fielddd4;
   if(mode===22)use('saveNativeEditorObjectState1000c890',a=>createNativeEditorObjectState(world).save(a),area);
   else{
    const first=get(area,0xf60,true);
    if(!nil(first)){
     if(mode===20)use('readNativeEditorDialogString491360',readDialogString,string(0xdbc),first,0x4f5);
     else if(mode===19){const read=world.readNativeEditorDialogString491360??readDialogString;captured(read,'captured CString dialog read',string(0xca8),first,0x4f5);captured(read,'captured CString dialog read',string(0xcac),get(area,0xf60,true),0x4bb);}
    }
    const dialog=get(area,0xf60,true);
    if(!nil(dialog)){call('getWindowRect',dialog,h.bytes(frame));const left=rect.field0,right=rect.field8,top=rect.field4;area.fielddc4=left;const bottom=rect.fieldc;area.fielddcc=right;area.fielddc8=top;area.fielddd0=bottom;const current=get(area,0xf60,true);area.flagf28=1;call('destroyWindow',current);area.flagf28=0;h.writePointer(area,0xf60,null);}
    const menu=get(area,0xf64,true);if(!nil(menu)){call('destroyMenu',menu);h.writePointer(area,0xf64,null);}
    let key,value;
    if(!area.flagf44){key=call('readNativeEditorModulePointer',module,0x24164);value=call('getNativeEditorModuleStaticBytes',module,0x24f50,1);}
    else{use('saveNativeEditorState1000ca80',a=>createNativeEditorOpen(world).saveState(a),area);value=get(area,0xdbc,true);key=call('readNativeEditorModulePointer',module,0x24164);}
    use('writeNativeEditorExitString478120',(owner,name,text)=>createNativeOptionWriting(world).write(owner,name,text,length(text),1),world.global6658d0,key,value);
   }
   const enable=world.enableNativeEditorSurfaceHiColor4696f0??enableHiColor;
   for(const offset of[8,12,4])captured(enable,'captured EnableHiColorBitmap',get(world.global668e30,offset,true),0);
   use('releaseNativeEditorTemporary1000bc20',a=>createNativeEditorAreaDestruction(world).release(a,module),area);
   call('getShlGlobals').flag2e=0;h.releaseStackStorage(frame);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(frame);throw e;}
 }
 function exit(area){use('stopNativeDownloadAreaSound48c920',s=>createNativeDownloadAreaSound(world).stop(s),area.fieldae8);return use('exitNativeArea4af3c0',a=>createNativeAreaActivation(world).exit(a),area);}
 return{killTemporary,exit,readDialogString,enableHiColor};
}
