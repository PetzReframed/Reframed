import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeEditorBitmap} from './native-editor-bitmap.js';
import {createNativeEditorTimer} from './native-editor-timer.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativeEditorObjectState} from './native-editor-object-state.js';
import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {createNativeOpenDib} from './native-open-dib.js';

// The Editor's Browse hook (GetOpenFileNameA's lpfnHook, OFN_EXPLORER | OFN_ENABLETEMPLATE | OFN_ENABLEHOOK, template
// 250): 100170c0 casts g_PlaysceneEditor and calls 10014500(hwnd, message, wParam, lParam), which returns 0 for every
// message. Its window is the child dialog 250 of the Explorer Open window (browser-intro-dialog-platform.js openFileName).
// - WM_INITDIALOG: GetInstData("Playscene Editor Preview BMP" 10024168, 1 byte, type 3, default 1) checks 0x4cf; the
//   "%d pixels" texts of 0x204e and 0x204d are kept in Editor +f50 and +f54 (mystring::GetDlgItemTextA 491360) and
//   cleared; 0x7c8a shows Browse's hint +1004.
// - WM_DESTROY: SetInstData of the checkbox (1 or 0) and GlobalFree of the preview DIB +f4c.
// - WM_PAINT: with a preview, BeginPaint, PaintDIBToDlgItemHANDLE 41a390(+f4c, hwnd, dc, 0x55f, 1, 2), EndPaint.
// - WM_COMMAND of 0x4cf clears the previewed name +f48, then runs the update, as every WM_NOTIFY does (its code is
//   never read). The update reads GetCurrentDirectoryA and the file name edit 0x480 of GetParent(hwnd); splits the
//   text at quotes into names (a quote without its closing quote ends the scan), or takes the whole text as one name;
//   rebuilds +f88 from its old rows that are still named (in their order), then the other names (in the text's order);
//   and previews <current directory>\<whole text> (so a several-file choice previews nothing) unless IsJPG 436160:
//   with 0x4cf checked, a non-empty text, a path other than +f48, CheckForValidBitmap(path, 0, 0) == 0 and OpenDIB
//   43c990, the old +f4c is freed, +f48 takes the path, +f4c the DIB, DibInfo 43ce10 the size shown through the
//   +f50/+f54 formats, and 0x55f is invalidated without erase (10013630); otherwise 0x55f is invalidated with erase,
//   both texts are cleared and +f4c is freed. The same path twice therefore clears the preview (an original finding).
// The frame's two temporary name vectors (10018970, 10018090) live only inside the update and are kept as JS arrays
// here; +f88, +f48, +f50/+f54 and the strings the update allocates are the Editor's real mystrings.
export const NATIVE_EDITOR_BROWSE_HOOK=0x100170c0;
export function createNativeEditorBrowseHook(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor Browse hook requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const text=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return String.fromCharCode(...b.subarray(0,n));},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x);
 const strings=createNativeMenuStrings(world);
 const module=area=>area.field0.module,staticBytes=(area,rva,n)=>call('getNativeEditorModuleStaticBytes',module(area),rva,n);
 const mystring=(p,o)=>{const v=createNativeHeapRecordViews(heap(p),p);v.pointers.add(o);return v.record(o,4);};
 const vector=(p,o)=>{const v=createNativeHeapRecordViews(heap(p),p);v.pointers.add(o);return v.record(o,12);};
 const editor=()=>{const area=world.global66a800;if(nil(area))fail('g_PlaysceneEditor (100170c0 dereferences its cast)');return area;};
 function automatic(area,n,body){const h=heap(area),b=call('getNativeEditorBrowseHookStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const key=area=>call('readNativeEditorModulePointer',module(area),0x24168),empty=area=>staticBytes(area,0x24f50,1);
 const readOption=(...a)=>world.readNativeEditorBrowseOption477e40===undefined?createNativeOptionStorage(world).read(...a):call('readNativeEditorBrowseOption477e40',...a);
 const writeOption=(...a)=>world.writeNativeEditorBrowseOption477ab0===undefined?createNativeOptionWriting(world).write(...a):call('writeNativeEditorBrowseOption477ab0',...a);
 const readDialogString=(out,hwnd,id)=>world.readNativeEditorDialogString491360===undefined?createNativeEditorAreaExit(world).readDialogString(out,hwnd,id):call('readNativeEditorDialogString491360',out,hwnd,id);
 const check=(area,path)=>world.validateNativeEditorBitmap436ef0===undefined?createNativeEditorBitmap(world).check(area,path,0,0):call('validateNativeEditorBitmap436ef0',path,0,0);
 const openDib=path=>world.openNativeDib43c990===undefined?createNativeOpenDib(world).open(path):call('openNativeDib43c990',path);
 const introBitmap=()=>createNativeIntroBitmap(world,heap(editor()));
 const invalidate=(area,hwnd,erase)=>createNativeEditorTimer(world).invalidateControl(area,hwnd,0x55f,erase);
 function freePreview(area){const dib=ptr(area,0xf4c);if(nil(dib))return;call('globalFree',dib);put(area,0xf4c,null);}
 // IsJPG 436160: strrchr(path, '.'), then _strnicmp with ".jpg" (4) or ".jpeg" (5).
 function isJpg(path){const s=text(path),dot=s.lastIndexOf('.');if(dot<0)return 0;const ext=s.slice(dot).toLowerCase();return Number(ext.startsWith('.jpg')||ext.startsWith('.jpeg'));}
 // The edit text split at quotes (1001468a..10014807).
 function names(edit){const out=[],n=edit.length;for(let i=0;i<n;i++){if(edit[i]!=='"')continue;const start=i;i++;if(i>=n)break;while(i<n&&edit[i]!=='"')i++;if(i>=n)break;out.push(edit.slice(start+1,i));}if(n>0&&out.length===0)out.push(edit);return out;}
 function update(area,hwnd){return automatic(area,0x194,(h,raw)=>{
  const v=createNativeHeapRecordViews(h,raw);v.pointers.add(0x14);v.pointers.add(0x18);const edit=v.record(0x14,4),path=v.record(0x18,4);
  edit.field0=call('allocateNativePetConstruction',1);bytes(edit.field0)[0]=0;path.field0=call('allocateNativePetConstruction',1);bytes(path.field0)[0]=0;
  try{
   const directory=h.bytes(raw,0x90,0x104);call('getCurrentDirectoryA',0x104,directory);
   readDialogString(edit,call('getParent',hwnd),0x480);
   const chosen=names(text(edit.field0)),f88=vector(area,0xf88),old=[];
   for(let i=0;i<f88.field4;i++)old.push(text(strings.row(f88.field0,i).field0));
   for(let i=0;i<f88.field4;i++){const row=strings.row(f88.field0,i);if(!nil(row.field0)){call('freeNativePetConstruction',row.field0);row.field0=null;}}f88.field4=0; //100189a0(0), 10018cc0
   const append=s=>{strings.ensure(f88,(f88.field4+1)|0);const n=(f88.field4+1)|0;f88.field4=n;strings.construct(h.bytes(f88.field0,(n-1)*4,4),1);strings.assignText(strings.row(f88.field0,n-1),ansi(s));}; //10018a80, then operator= 491240
   for(const row of old)if(chosen.includes(row))append(row);
   for(const name of chosen){let found=false;for(let i=0;i<f88.field4;i++)if(text(strings.row(f88.field0,i).field0)===name){found=true;break;}if(!found)append(name);}
   strings.assignText(path,directory);strings.appendText(path,staticBytes(area,0x24e28,2));strings.appendText(path,edit.field0);
   let shown=false;
   if(!isJpg(path.field0)&&call('isDlgButtonChecked',hwnd,0x4cf)!==0&&bytes(edit.field0)[0]!==0&&text(path.field0)!==text(ptr(area,0xf48))&&check(area,path.field0)===0){
    const dib=openDib(path.field0);
    if(!nil(dib)){freePreview(area);strings.assign(mystring(area,0xf48),path);put(area,0xf4c,dib);
     const info=h.bytes(raw,0x50,40),d=new DataView(info.buffer,info.byteOffset,40);introBitmap().information(dib,info);
     const format=createNativeEditorObjectState(world).format;
     format(area,edit,ptr(area,0xf50),d.getInt32(4,true));call('setDlgItemTextA',hwnd,0x204e,edit.field0);
     format(area,edit,ptr(area,0xf54),d.getInt32(8,true));call('setDlgItemTextA',hwnd,0x204d,edit.field0);
     invalidate(area,hwnd,0);shown=true;}}
   if(!shown){invalidate(area,hwnd,1);call('setDlgItemTextA',hwnd,0x204e,empty(area));call('setDlgItemTextA',hwnd,0x204d,empty(area));freePreview(area);}
  }finally{for(const s of[path,edit])if(!nil(s.field0)){call('freeNativePetConstruction',s.field0);s.field0=null;}}
  return 0;});}
 // 100170c0 -> 10014500(hwnd, message, wParam, lParam).
 function procedure(hwnd,message,wParam,lParam){const area=editor();void lParam;message>>>=0;
  if(message===0x110){automatic(area,4,(h,raw)=>{const b=h.bytes(raw,0,1);b[0]=1;readOption(world.global6658d0,key(area),b,1,3,0);call('checkDlgButton',hwnd,0x4cf,b[0]);});
   readDialogString(mystring(area,0xf50),hwnd,0x204e);readDialogString(mystring(area,0xf54),hwnd,0x204d);
   call('setDlgItemTextA',hwnd,0x204e,empty(area));call('setDlgItemTextA',hwnd,0x204d,empty(area));call('setDlgItemTextA',hwnd,0x7c8a,ptr(area,0x1004));return 0;}
  if(message===2){automatic(area,4,(h,raw)=>{const b=h.bytes(raw,0,1);b[0]=Number(call('isDlgButtonChecked',hwnd,0x4cf)!==0);writeOption(world.global6658d0,key(area),b,1,3);});freePreview(area);return 0;}
  if(message===0xf){if(nil(ptr(area,0xf4c)))return 0;automatic(area,0x40,(h,raw)=>{const dc=call('beginPaint',hwnd,raw);introBitmap().draw(ptr(area,0xf4c),hwnd,dc,0x55f,1,2);call('endPaint',hwnd,raw);});return 0;}
  if(message===0x4e)return update(area,hwnd);
  if(message===0x111){if((wParam&65535)!==0x4cf)return 0;strings.assignText(mystring(area,0xf48),empty(area));return update(area,hwnd);}
  return 0;}
 return{procedure,update,names,isJpg};
}
