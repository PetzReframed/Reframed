import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeEditorAreaTables} from './native-editor-area-construction.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativeEditorBitmap} from './native-editor-bitmap.js';
import {createNativeTextureBitmap,createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeWorldCursor} from './native-world-cursor.js';

// Complete Editor backdrop1000f300..f8e1 outer body. Existing bitmap/DIB and
// surface bodies provide pixels; validator JPEG-header setup remains explicit.
export function createNativeEditorBackdrop(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor backdrop requires ${n}.`);},captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,half=n=>((n-(n>>31))|0)>>1;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor backdrop allocation failed'),{nativeCode:e.code});}
 function copyCString(out,input){const a=bytes(out),b=bytes(input),n=b.indexOf(0)+1;if(n<=0||n>a.length)fail('bounded native backdrop filename');for(let i=0;i<n;i++)a[i]=b[i];}
 function equal(a,b){a=bytes(a);b=bytes(b);for(let i=0;;i++){if(i>=a.length||i>=b.length)fail('terminated backdrop names');if(a[i]!==b[i])return false;if(a[i]===0)return true;}}
 function shellRect(shell){const h=nativeRuntimeMemoryFor(shell);return h?createNativeHeapRecordViews(h,shell).record(0x29c,16):{get field0(){return shell.field29c;},get field4(){return shell.field2a0;},get field8(){return shell.field2a4;},get fieldc(){return shell.field2a8;}};}
 function remove(surface){const table=surface.field0??nativeRuntimeMemoryFor(surface).readPointer(surface,0);if(world.invokeNativeEditorBackdropSurfaceVirtual!==undefined)return call('invokeNativeEditorBackdropSurfaceVirtual',surface,table,0,1);if(table?.address===0x5aa34c)return createNativeSurfaceDestruction(world).invoke(surface,table,0,1);return createNativeActorDeletion(world).invoke(surface,table,0,1);}
 function update(area,force){const h=nativeRuntimeMemoryFor(area),b=call('getNativeEditorBackdropStackBytes',area,0x188);if(!h||!(b instanceof Uint8Array)||b.length!==0x188)fail('actual0x188 automatic bytes');const raw=h.registerStackStorage(b),views=createNativeHeapRecordViews(h,raw),rect=views.record(0,16),screen=views.record(0x20,16),film=createNativeTextureBitmapStorage(h.bytes(raw,0x38,0x150)),api=createNativeTextureBitmap(world),bitmap=createNativeEditorBitmap(world),surfaces=createNativeWorldRendererSurfaces(world),module=area.field0.module,av=createNativeHeapRecordViews(h,area);av.pointers.add(0xce8);const name=av.record(0xce8,4),cached=h.bytes(area,0x6aa,0x100),strings=createNativeMenuStrings(new Proxy(world,{get:(t,k)=>k==='allocateNativePetConstruction'?allocate:Reflect.get(t,k)}));let filmReady=false,unfinished=null;
  const colors=()=>world.enableNativeEditorSurfaceHiColor4696f0??createNativeEditorAreaExit(world).enableHiColor;
  const make=()=>{const p=allocate(0xac);h.writePointer(raw,0x10,p);unfinished=p;const s=use('constructNativeEditorDrawPort',x=>surfaces.constructSurface(x),p);s.field0=nativeEditorAreaTables(module).drawPort;unfinished=null;return s;};
  const fill=(s,getShell)=>{const table=s.field0,shell=captured(getShell,'GetShlGlobals'),requested=shellRect(shell);return use('invokeNativeEditorBackdropSurfaceVirtual',(a,t,slot,...args)=>invokeNativeFramePublicationVirtual(world,a,t,slot,...args),s,table,0x18,requested,0xf8);};
  const draw=(s,fn=world.drawNativeEditorBackdrop435540??api.draw)=>captured(fn,'DrawFilmstripImage',film,film.field112,s,rect,null,-1);
  try{while(true){screen.field0=0;screen.field4=0;screen.field8=1024;screen.fieldc=768;const current=name.field0;if(equal(cached,current)&&!(force&255)&&nil(h.readPointer(area,0xdb4))){h.releaseStackStorage(raw);return;}
   let surface;
   if(bytes(current)[0]!==0){copyCString(cached,current);api.construct(film,null);filmReady=true;
    if(nil(h.readPointer(area,0xdb4))){const valid=use('validateNativeEditorBackdrop436ef0',(p,a,c)=>bitmap.check(area,p,a,c),name.field0,1,0);if(valid!==0){strings.assignText(name,call('getNativeEditorModuleStaticBytes',module,0x24f50,1));filmReady=false;api.destroy(film,0);continue;}use('loadNativeEditorBackdropFile4361b0',(...a)=>api.load(...a),film,name.field0,0,1,0);}
    else use('loadNativeEditorBackdropMemory436380',(...a)=>api.loadMemory(...a),film,nativeMemoryStorage(h.bytes(area,0xd9c,32)),0,1,0);
    const getShell=world.getShlGlobals;let high=0;if(captured(getShell,'captured GetShlGlobals').field298>8)high=Number(use('getNativeEditorBackdropDepth4359b0',(...a)=>bitmap.depth(...a),film,0)>8);b[0x18]=high;film.field112=0;const old=world.global668e30.field4;if(!nil(old))remove(old);surface=make();use('initializeNativeEditorDrawPort',(...a)=>surfaces.initializeSurface(...a),surface,screen,24,0,1,high);const color=colors();captured(color,'captured EnableHiColor',surface,high);captured(color,'captured EnableHiColor',world.global668e30.field8,high);captured(color,'captured EnableHiColor',world.global668e30.fieldc,1);fill(surface,getShell);
    use('getNativeEditorBackdropBounds435080',(...a)=>createNativeFilmstripFrames(world).rectangle(...a),film,rect,0);const height=(rect.fieldc-rect.field4)|0,width=(rect.field8-rect.field0)|0,mode=area.fieldcec>>>0;rect.field8=width;rect.field0=0;rect.fieldc=height;rect.field4=0;
    if(mode===0)use('drawNativeEditorBackdropScaled436820',(...a)=>createNativePictureFrameBitmap(world).scaled(...a),film,surface,screen,-1,1);
    else if(mode===1){if(screen.fieldc>0){do{const paint=world.drawNativeEditorBackdrop435540??api.draw;while(rect.field0<screen.field8){draw(surface,paint);const w=(rect.field8-rect.field0)|0;rect.field0=(rect.field0+w)|0;rect.field8=(rect.field8+w)|0;}const dy=(rect.fieldc-rect.field4)|0,dx=(-rect.field0)|0;rect.field4=(rect.field4+dy)|0;rect.fieldc=(rect.fieldc+dy)|0;rect.field0=(rect.field0+dx)|0;rect.field8=(rect.field8+dx)|0;}while(rect.field4<screen.fieldc);}}
    else if(mode<=8){if(mode>=2&&mode<=4){const dx=(half((screen.field8+screen.field0)|0)-half(width))|0,dy=(half((screen.fieldc+screen.field4)|0)-half(height))|0;rect.field0=(rect.field0+dx)|0;rect.field4=(rect.field4+dy)|0;rect.field8=(rect.field8+dx)|0;rect.fieldc=(rect.fieldc+dy)|0;if(mode===3){const y=(screen.fieldc-rect.fieldc)|0;rect.field4=(rect.field4+y)|0;rect.fieldc=(rect.fieldc+y)|0;}if(mode===4){const y=(-rect.field4)|0;rect.field4=(rect.field4+y)|0;rect.fieldc=(rect.fieldc+y)|0;}}
     else if(mode===6){const x=(screen.field8-width)|0;rect.field0=x;rect.field8=(width+x)|0;rect.field4=0;}else if(mode===7){const y=(screen.fieldc-height)|0;rect.field4=y;rect.fieldc=(height+y)|0;}else if(mode===8){const x=(screen.field8-width)|0,y=(screen.fieldc-height)|0;rect.field0=x;rect.field4=y;rect.field8=(width+x)|0;rect.fieldc=(height+y)|0;}draw(surface);}
    world.global668e30.field4=surface;world.global668e30.flag10=1;filmReady=false;api.destroy(film,0);
   }else{const color=colors();captured(color,'captured EnableHiColor',world.global668e30.field8,0);captured(color,'captured EnableHiColor',world.global668e30.fieldc,1);copyCString(cached,name.field0);const old=world.global668e30.field4;if(!nil(old))remove(old);surface=make();use('initializeNativeEditorDrawPort',(...a)=>surfaces.initializeSurface(...a),surface,screen,24,0,1,0);fill(surface,world.getShlGlobals);world.global668e30.field4=surface;world.global668e30.flag10=1;}
   use('resetNativeAlpoInputCursor',(...a)=>createNativeWorldCursor(world).resetInput(...a),world.global663238,0,0);h.releaseStackStorage(raw);return;
  }}catch(e){if(Number.isInteger(e?.nativeCode)){if(!nil(unfinished))call('freeNativePetConstruction',unfinished);if(filmReady)api.destroy(film,0);h.releaseStackStorage(raw);}throw e;}
 }
 return{update};
}
