import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeAdoptionThumbnailBitmap} from './native-adoption-thumbnail-bitmap.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
// Complete Oberon4ce6c0, Area4aed60 and DownloadArea4b0900 icon paths. The port's Playpen keeps Area's 4aed60, as Petz 4's
// LoadAreaIcon does for it: \Art\Sprites\Area\Icon_Playpen.bmp, the ICON_PLAYPEN bitmap of Petz 5 Rez.dll.
export function createNativeOberonMenuBitmap(world){
 const fail=n=>{throw Error(`Native Oberon menu bitmap requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const write=(out,s)=>{if(s.length>=out.length)fail('bounded ANSI buffer');for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);out[s.length]=0;};
 function scratch(heap,size){const b=call('getNativeOberonMenuBitmapStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail('actual automatic storage');return heap.registerStackStorage(b);}
 const download=t=>t===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(t)||(isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)));
 const baseIcon=t=>t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||t===NATIVE_SPECIAL_AREA_TABLES.transitory||isNativePlaypenAreaTable(t);
 function predicate(area){if(nil(area))fail('Area receiver for +c8');const t=area.field0;if(baseIcon(t))return 1;if(download(t)||isNativeEditorAreaTable(t))return(area.field53c>>>2)&1;return call('invokeNativeGotoAreaVirtual',area,t,0xc8);}
 function icon(area,input,forceDownload=false){const t=area.field0;if(!forceDownload&&isNativeEditorAreaTable(t))return createNativeEditorMenuIcon(world).icon(area,input);const isDownload=forceDownload||download(t);if(!isDownload&&!baseIcon(t))return call('invokeNativeGotoAreaVirtual',area,t,0x38,input);const heap=nativeRuntimeMemoryFor(area),raw=scratch(heap,0x138),b=heap.bytes(raw),stem=b.subarray(0,52),path=b.subarray(0x34),bitmap=createNativeAdoptionThumbnailBitmap(world);let library=null;
  if(isDownload){library=area.fieldaec;const modules=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library),module=nativeRuntimeMemoryFor(modules)?.pointerWords(modules)[0]??modules?.[0];if(module===undefined)fail('default module vector');const loaded=use('loadStringA',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),module,1002,stem,50);if(loaded<=0)stem[0]=0;write(path,`\\Art\\Sprites\\Area\\${text(stem)}\\Icon_${text(stem)}.bmp`);}
  else{write(path,text(input));write(stem,text(path));for(let i=0;stem[i]!==0;i++){let alnum;if(world.isNativeGotoIconAlphaNumeric!==undefined)alnum=call('isNativeGotoIconAlphaNumeric',stem[i]<<24>>24);else{if(stem[i]>=128)fail('CRT locale isalnum');alnum=(stem[i]>=48&&stem[i]<=57)||(stem[i]>=65&&stem[i]<=90)||(stem[i]>=97&&stem[i]<=122);}if(!alnum)stem[i]=95;}write(path,`\\Art\\Sprites\\Area\\Icon_${text(stem)}.bmp`);}
  const memory=use('loadNativeGotoIcon45fce0',bitmap.load,path,library,1);use('replaceNativeGotoIcon4601e0',bitmap.replace,memory,253,231);const handle=use('createNativeGotoIcon460110',bitmap.bitmap,memory,world.global6626a8);if(!nil(memory))use('deleteNativeGotoIconMemory',(p,f)=>createNativeMemoryDestruction(world).deleteMemory(p,f),memory,1);heap.releaseStackStorage(raw);return handle;
 }
 function lookup(manager,input){const heap=nativeRuntimeMemoryFor(manager),raw=scratch(heap,0x204),b=heap.bytes(raw),canonical=b.subarray(4,260),original=b.subarray(260,516),translate=buffer=>use('translateNativeOberonAreaName',(s,x)=>createNativeOberonInitialization(world).translate(s,x),call('getShlGlobals'),buffer);write(original,text(input));write(canonical,text(original));translate(canonical);
  let count=manager.field38,base=manager.field34,rows=nativeOberonSceneReferences(base),selected=null;
  for(let i=0;i<count;i++){const area=rows[i].fieldc;if(!nil(area)&&text(area.field32a)===text(canonical)){selected=nativeOberonSceneReferences(manager.field34)[i].fieldc;break;}}
  if(nil(selected)){write(canonical,'Crib');translate(canonical);count=manager.field38;base=manager.field34;rows=nativeOberonSceneReferences(base);for(let i=0;i<count;i++){const area=rows[i].fieldc;if(!nil(area)&&text(area.field32a)===text(canonical)){selected=rows[i].fieldc;break;}}}
  if(nil(selected))fail('original Crib fallback Area (native null dereference4ce836)');const result=icon(selected,original);heap.releaseStackStorage(raw);return result;
 }
 return{lookup,icon,predicate,downloadIcon:(area,input)=>icon(area,input,true)};
}
