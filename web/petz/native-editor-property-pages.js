import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';
import {createNativeEditorMedia} from './native-editor-media.js';

// Editor.env pages 7, 8, 11 and 16 (dialogs 259 Contact Sound, 260 Bounciness, 263 Describe All Areas Below Horizon,
// 268 Background Sounds):
// - their arms of the page setup 10011780: pages 7 and 11 enter at 10011910 (the sound list 100112f0 of +c94), page 11
//   then runs the footprint (10011931) and hole (10011998) arms, reloads CheckDlgButton (100119ff) and runs the
//   bounciness arm; page 8 enters that arm at 10011a05; page 11 ends with the Rollable and Growable arms (10011aa7,
//   10011acb). Every arm after the first reads +dd4 again and continues only for page 11. Page 16 is 10011ae9.
// - WM_HSCROLL 10016aea (the bounciness trackbar 0x4de), WM_VSCROLL 10016bcf (the background period trackbar 0x4f1),
//   the group buttons 0x4f8..0x4fb (1001697d -> 10012f60) and the period label 10012dd0.
export function createNativeEditorPropertyPages(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor property pages require ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a);
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),native=e=>Number.isInteger(e?.nativeCode);
 const get=(p,o)=>{const b=heap(p).bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},set=(p,o,x)=>{const b=heap(p).bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x|0,true);},ptr=(p,o)=>heap(p).readPointer(p,o);
 const vector=(p,o)=>{const r=createNativeHeapRecordViews(heap(p),p);r.pointers.add(o);return r.record(o,12);};
 const strings=createNativeOberonAreaLoading(world),sounds=()=>createNativeEditorSounds(world),media=()=>createNativeEditorMedia(world);
 const page11=area=>get(area,0xdd4)===11;
 // An argument slot reused as a mystring (the original constructs it over its HWND argument).
 function argument(area,body){const h=heap(area),raw=h.registerStackStorage(new Uint8Array(4));const v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);try{const r=body(v.record(0,4));h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 // +c90 takes the trackbar position, 0x4e1 shows it (SetDlgItemInt, unsigned) and 0x4e2 the bounciness label
 // +fe0[(+fe4 * +c90) / 101].
 function showBounciness(area,hwnd,value){set(area,0xc90,value);call('setDlgItemInt',hwnd,0x4e1,value,0);
  const index=Math.trunc(Math.imul(get(area,0xfe4),get(area,0xc90))/101);call('setDlgItemTextA',hwnd,0x4e2,ptr(ptr(area,0xfe0),index*4));}
 // The period of the current group: +d74[+f04] takes the position (its slot is taken before the read), then a copy of
 // the label +1008[(+d74[+f04] * (+f0c - 1)) / 100] (mystring 490f40) is shown in 0x4de and freed.
 function showPeriod(area,hwnd,position,cell){const slot=0xd74+get(area,0xf04)*4;set(area,slot,position());
  const index=Math.trunc(Math.imul(get(area,0xd74+get(area,0xf04)*4),(get(area,0xf0c)-1)|0)/100);
  strings.constructString(cell,ptr(ptr(area,0x1008),index*4));
  call('setDlgItemTextA',hwnd,0x4de,cell.field0);if(!nil(cell.field0))call('freeNativePetConstruction',cell.field0);}
 // The bounciness arm (10011a05): range 0..100, the +c90 position and ticks every 20 on 0x4de, then its texts.
 function bounciness(area,hwnd,send){const s=(...a)=>captured(send,'captured SendDlgItemMessageA',hwnd,0x4de,...a);
  s(0x406,1,0x640000);s(0x405,1,get(area,0xc90));s(0x414,0x14,0);showBounciness(area,hwnd,s(0x400,0,0));}
 // 10011780's arms for pages 7, 8, 11 and 16 after its shared prologue: send is SendDlgItemMessageA as loaded at
 // 100117d4, check the prologue's CheckDlgButton and cell the mystring over the HWND argument.
 function initialize(area,hwnd,page,send,check,cell){
  if(page===16){
   const group=get(area,0xf04);sounds().listSetup(area,hwnd,0x4dd,vector(area,0xd44+group*12));
   for(let i=0;i<4;i++)captured(check,'captured CheckDlgButton',hwnd,0x4f8+i,Number(i===get(area,0xf04)));
   const reloaded=world.sendDlgItemMessageA,s=(...a)=>captured(reloaded,'captured SendDlgItemMessageA',hwnd,0x4f1,...a);s(0x406,1,0x640000);s(0x405,1,get(area,0xd74+get(area,0xf04)*4)); //10011b28 reloads it
   return showPeriod(area,hwnd,()=>s(0x400,0,0),cell);}
  if(page===7||page===11){
   sounds().listSetup(area,hwnd,0x4dd,vector(area,0xc94));if(!page11(area))return;
   media().initializeSpritePage(area,hwnd,0x4da);if(!page11(area))return;
   media().initializeSpritePage(area,hwnd,0x4e5);if(!page11(area))return;
   check=world.checkDlgButton;}
  else if(page!==8)fail(`a page 7, 8, 11 or 16 arm (page ${page})`);
  bounciness(area,hwnd,send);if(!page11(area))return;
  const flag=o=>heap(area).bytes(area,o,1)[0];
  captured(check,'captured CheckDlgButton',hwnd,0x4d2,Number(flag(0xc8c)===1));if(!page11(area))return;
  captured(check,'captured CheckDlgButton',hwnd,0x4e6,Number(flag(0xc8d)===1));}
 // WM_HSCROLL 10016aea (any horizontal scroll): TB_THUMBPOSITION only reaches the diagnostic RET 10001810; the position of
 // 0x4de becomes +c90 and its texts.
 function scrollBounciness(area,hwnd){showBounciness(area,hwnd,call('sendDlgItemMessageA',hwnd,0x4de,0x400,0,0));}
 // WM_VSCROLL 10016bcf (any vertical scroll): the 0x4f1 position becomes the current group's period and its label.
 function scrollPeriod(area,hwnd){return argument(area,cell=>showPeriod(area,hwnd,()=>call('sendDlgItemMessageA',hwnd,0x4f1,0x400,0,0),cell));}
 // 10012f60(hwnd, wParam, lParam), the group buttons 0x4f8..0x4fb: the list's selection is first stored in the old
 // group (1000f910(page, 0)), +f04 becomes the new group, the list shows its sounds (LB_SETSEL(0, -1), then
 // LB_FINDSTRINGEXACT and LB_SETSEL per name), the trackbar its period, and 10012dd0(hwnd, 0, 0) shows the label.
 function selectGroup(area,hwnd,wParam){sounds().updateSelection(area,get(area,0xdd4),null);const send=world.sendDlgItemMessageA,s=(...a)=>captured(send,'captured SendDlgItemMessageA',hwnd,...a);
  set(area,0xf04,((wParam&65535)-0x4f8)|0);s(0x4dd,0x185,0,-1);
  for(let i=0;i<get(area,0xd48+get(area,0xf04)*12);i++){const names=ptr(area,0xd44+get(area,0xf04)*12),found=s(0x4dd,0x1a2,-1,ptr(names,i*4));if(found!==-1)s(0x4dd,0x185,1,found);}
  s(0x4f1,0x405,1,get(area,0xd74+get(area,0xf04)*4));
  return argument(area,cell=>showPeriod(area,hwnd,()=>call('sendDlgItemMessageA',hwnd,0x4f1,0x400,0,0),cell));}
 return{initialize,scrollBounciness,scrollPeriod,selectGroup,showBounciness,showPeriod};
}
