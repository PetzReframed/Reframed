import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeCaseSkinLoading} from './native-case-skin-loading.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';

// Import Skinz: DoImportSkin 40a2a0..40a42b, Case::LoadSkin 4e1180..4e132c.
// The picker yields the uploaded file's browser-local path. Existing upload
// storage retains its bytes; Case destruction saves the selected path.
export function createNativeImportSkin(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Import Skinz requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Import Skinz requires synchronous ${n}.`);return r;};
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p,n=b.indexOf(0);if(n<0)throw Error('Native Import Skinz requires terminated text.');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length>=b.length)throw Error('Native Import Skinz path exceeds its native buffer.');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const frames=createNativeFilmstripFrames(world),bitmaps=createNativeTextureBitmap(world);
 function invoke(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeCaseSkinVirtual!==undefined)return call('invokeNativeCaseSkinVirtual',actor,table,slot,...args);if(table!==NATIVE_CASE_TABLES.root)return call('invokeUnknownNativeCaseSkinVirtual',actor,table,slot,...args);if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}const draw=createNativeAlpoDrawPoint(actor,world);if(slot===0x2c)return draw.setDrawRect(...args);if(slot===0x4c)return draw.dirty(...args);throw Error('Unknown Case skin virtual.');}
 function apply(actor,path){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(s),raw=heap.registerStackStorage(call('getNativeCaseSkinLoadingStackBytes',0x18)),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),rect=views.record(8,16);let pending=null;
  try{
   pending=call('allocateNativePetConstruction',0x150);if(nil(pending)){const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case skin allocation failed'),{nativeCode:e.code});}heap.bytes(pending).fill(0);
   const strip=createNativeFilmstripLoading(world).construct(pending,null);pending=null;
   const loaded=world.loadNativeCaseSkin===undefined?createNativeCaseSkinLoading(world).load(strip,path):call('loadNativeCaseSkin',strip,path);
   if(!(Number(loaded)&255)){bitmaps.destroy(strip,1);heap.releaseStackStorage(raw);return false;}
   if(!nil(s.field3c24)){bitmaps.destroy(s.field3c24,1);s.field3c24=null;}s.field3c24=strip;
   put(heap.bytes(heap.owner(s),0x3e48,260),text(path));
   if(!nil(s.field3b64))castNativeStartupArea(s.field3b64,world);
   const size=s.field3c60;s.flag3e3a=0;s.flag3e3b=0;s.flag3e3c=0;const name=['SizeAA','SizeBA','SizeCA'][size];if(name===undefined)throw Error('Native Import Skinz requires an original Case size.');
   const captured=s.field3c24;if(frames.find(captured,name)>=0)frames.select(captured,frames.find(captured,name));
   frames.namedRectangle(s.field3c24,rect,name);const center=invoke(actor,0x34,point),x=(center.field0-Math.trunc(((rect.field8+rect.field0)|0)/2))|0,y=(center.field4-Math.trunc(((rect.fieldc+rect.field4)|0)/2))|0;
   rect.field0=(rect.field0+x)|0;rect.field8=(rect.field8+x)|0;rect.field4=(rect.field4+y)|0;rect.fieldc=(rect.fieldc+y)|0;
   invoke(actor,0x2c,rect);s.flag43a8=1;s.flag3bcc=1;invoke(actor,0x4c,1);heap.releaseStackStorage(raw);return true;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw error;}
 }
 function* open(){
  const heap=call('getNativeRuntimeMemory'),raw=heap.registerStackStorage(call('getNativeApplicationCommandStackBytes',0x464));let ref=null;
  try{
   const shell=call('getShlGlobals'),root=nativeRuntimeMemoryFor(shell)?nativeRuntimeMemoryFor(shell).bytes(shell,0x38,260):shell.field38;
   const directory=heap.bytes(raw,0x5c,260);put(directory,text(root)+'\\Skinz\\');
   const chosen=yield Object.freeze({kind:'open-file',title:null,initialDirectory:text(directory),initialFile:'',filter:'24-bit BMP Files\0*.BMP\0\0',flags:0x1800,maxFile:0x104,parent:0});
   if(chosen!==null){const path=heap.bytes(raw,0x160,260);put(path,chosen);const views=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,12])views.pointers.add(o);ref=createNativePetStartupWorldReferences(world).caseReference(views.record(0,16));
    const ok=apply(ref.fieldc,path);createNativeReferenceLink(world).destroy(ref,0);ref=null;
    // MessageBoxA's NULL caption displays the Windows default "Error".
    if(!ok){const message=heap.bytes(raw,0x264,512);call('loadStringA',call('getShlGlobals').field518,0x20a4,message,512);yield Object.freeze({kind:'message-box',parent:0,message,title:Uint8Array.from('Error\0',c=>c.charCodeAt(0)),flags:0x30});}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ref!==null)createNativeReferenceLink(world).destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{apply,open};
}
