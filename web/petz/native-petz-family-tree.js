import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {nativeAnsiText} from './native-ansi-text.js';
import {createNativeOptionWriting} from './native-option-writing.js';
// The Petz Profile's Family Tree window: 413dc0..413f61 (a 28000..28999 row of
// popup 413000; 4140d0 passes the pet 658a94 and the row minus 27999), its
// WndProc 4137b0..413d66 (catch 413b4c: PostQuitMessage(0), return 0), the
// drawing 4135b0..4137af (one AncestryInfo node and its parents), 413260..413423
// (a node's picture, sex-coloured box and text) and 413430..4135a0 (the 3-pixel
// connector to the parents), and the CRT initializer 413240 (658adc from 63b470).
// 413dc0 registers "Petz 5 Shell Window Class by PF.Magictree" (CS_VREDRAW |
// CS_HREDRAW | CS_DBLCLKS, WHITE_BRUSH, IDC_ARROW, the Shell icon +534), creates
// the top-level "Family Tree" window (WS_OVERLAPPEDWINDOW | WS_HSCROLL |
// WS_VSCROLL) on the DlgGlobals "Family Tree Position" rectangle (+14..+20), shows
// it and runs GetMessageA/DispatchMessageA until WM_QUIT; then UnregisterClassA,
// 659544 = 0 and SetInstData("Family Tree Position"). Port boundary: the browser
// keeps dispatching, so the loop is the window's pending WM_QUIT. 4137b0's
// PostQuitMessage (WM_CLOSE, WM_DESTROY, the catch) ends it once the message being
// dispatched returns (a microtask), as GetMessageA would retrieve WM_QUIT next.
// The profile's WM_COMMAND returns at once, so the profile stays interactive.
// WM_CLOSE only hides the window (no DestroyWindow): the hidden window stays, and
// UnregisterClassA then fails, as in the original.
// Geometry (658adc = half the height of a node cell): a node at (x,y) has its
// box (x-3b,y-2d)..(x+3b,y+2d), its picture at (x-36,y-28), its text centred in
// (x-1f4,y+32)..(x+1f4,y+fa); parents are 0xd1 to the right, 658adc << (depth-1)
// above (+0) and below (+4). The root is at (5e, 658f14/2 - 28).
export const NATIVE_FAMILY_TREE_WINDOW=Object.freeze({address:0x4137b0});
export const NATIVE_FAMILY_TREE_CLASS='Petz 5 Shell Window Class by PF.Magictree';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const statics=new WeakMap();
// 63b8a4/63b8ac/63b8b0/63b8b8 (the measured "%s\r\n%s\r\n%s\r\n%s" words), 63b8d4, 63b8e0 (42 bytes copied) and the
// MSVC sprintf text of a NULL %s.
function staticTexts(heap){let s=statics.get(heap);if(!s){s=Object.freeze({words:['Calc','The','Height','Now'].map(w=>heap.registerStaticStorage(ansi(w))),title:heap.registerStaticStorage(ansi('Family Tree')),className:heap.registerStaticStorage(ansi(NATIVE_FAMILY_TREE_CLASS)),nullText:heap.registerStaticStorage(ansi('(null)'))});statics.set(heap,s);}return s;}
export function initializeNativeFamilyTreeGlobals(world,heap){
 // 413240: 658adc=(63b470+5a)/2 from the static 63b470 = 0x32.
 for(const [key,value] of [['global63b470',0x32],['global658adc',(0x32+0x5a)>>1],['global658f2c',0],['global658ae0',0],['global659548',null],['global6590e0',0],['global659214',0],['global658e04',0],['global658f14',0],['global659210',0],['global658f9c',0],['global658f18',0],['global658a8c',0],['global658874',0],['global658fc8',0],['nativeFamilyTreeLoop',null]])if(world[key]===undefined)world[key]=value;
 if(world.global658a98===undefined)world.global658a98=heap.registerStaticStorage(new Uint8Array(0x32)); //the "%s\r\n%s\r\n%s\r\n%s" text format (1b5b)
}
export function createNativeFamilyTree(world){
 const fail=n=>{throw Error(`Native Family Tree requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals'),heap=()=>call('getNativeRuntimeMemory');
 const identity=createNativePetIdentityInfo(world);
 const info=i=>heap().readPointer(global('global66aa10'),Math.imul(i,16)+12);
 const row=i=>heap().bytes(global('global66aa00'),Math.imul(i,0x430),0x430);
 const int=(b,o)=>new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);
 const length=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p,n=b instanceof Uint8Array?b.indexOf(0):-1;if(n<0)fail('terminated ANSI text');return n;};
 const text=p=>nil(p)?staticTexts(heap()).nullText:p;
 const dlg=()=>call('getNativeApplicationGlobals'); //Get_DlgGlobals 478410
 const displayName=index=>world.getNativeCasePetDisplayName4db140===undefined?createNativeCasePetPopup(world).displayName(index):call('getNativeCasePetDisplayName4db140',index); //PetzInfo::GetBreedText 4db140
 const breed=name=>{if(nil(name))fail('an AncestryInfo breed name for 4bb9b0');return (world.resolveNativeSavedBreedDisplay4bb9b0??createNativeLoadInfoReading(world).resolveBreedDisplay).call(world,name,-1);}; //4bb9b0(name,-1)
 function frame(size,body){const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(size));try{const result=body((o,n)=>memory.bytes(raw,o,n),raw);memory.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}}
 function strftime(out,tm){ //"%B %#d, %#Y" (63b898), C locale
  const b=nativeRuntimeMemoryFor(tm)?.bytes(tm)??tm;if(!(b instanceof Uint8Array)||b.length<24)fail('localtime tm');const d=new DataView(b.buffer,b.byteOffset,b.length),month=d.getInt32(16,true);
  if(month<0||month>11)fail('tm_mon');const value=`${MONTHS[month]} ${d.getInt32(12,true)}, ${d.getInt32(20,true)+1900}`;if(value.length>=0x32)fail('bounded strftime');out.set(ansi(value));
 }
 // WinMenu::BitmapBlt 407aa0 (this 658868) with width 0 and no DrawStateA: GetObjectA, then a SRCCOPY-style BitBlt of the
 // whole bitmap from a compatible DC.
 function bitmapBlt(dc,x,y,bitmap,rop,width,disabled){
  if(width!==0||disabled)fail('BitmapBlt with a width or DrawStateA');
  return frame(0x18,at=>{
   if(!call('getObjectA',bitmap,0x18,at(0,0x18)))return 0;const b=at(0,0x18),source=call('createCompatibleDC',dc),old=call('selectObject',source,bitmap);
   const result=call('bitBlt',dc,x,y,int(b,4),int(b,8),source,0,0,rop);call('selectObject',source,old);call('deleteDC',source);return result;
  });
 }
 // GetWindowOrgEx and the PAINTSTRUCT rcPaint in logical coordinates.
 function paintRect(ps){const memory=heap(),dc=memory.readPointer(ps,0),r=memory.bytes(ps,8,16);return frame(8,at=>{call('getWindowOrgEx',dc,at(0,8));const p=at(0,8);return{dc,left:int(r,0)+int(p,0),top:int(r,4)+int(p,4),right:int(r,8)+int(p,0),bottom:int(r,12)+int(p,4)};});}
 function portrait(index){
  const picture=heap().readPointer(info(index),0x1404);
  return nil(picture)?null:heap().readPointer(picture,0); // XDib::GetBitmap 46d940
 }
 // 413260(roster index or -1, PAINTSTRUCT, x, y, text, sex, unknown-pet bitmap).
 function drawNode(index,ps,x,y,value,sex,unknown){
  const r=paintRect(ps),dc=r.dc,left=x-0x3b,top=y-0x2d;
  if(left>=r.right||top>=r.bottom||left+0x76<=r.left||top+Math.imul(global('global658adc'),2)<=r.top)return;
  const bitmap=index<0?unknown:portrait(index);
  if(!nil(bitmap)){frame(0x18,at=>call('getObjectA',bitmap,0x18,at(0,0x18)));bitmapBlt(dc,x-0x36,y-0x28,bitmap,0xcc0020,0,false);}
  const old=call('selectObject',dc,call('createPen',0,2,sex?0x02b79ef0:0x02ffca82)); //PALETTERGB: pink for a female, light blue for a male
  call('moveToEx',dc,left,top,null);call('lineTo',dc,left+0x76,top);call('lineTo',dc,left+0x76,top+0x5a);call('lineTo',dc,left,top+0x5a);call('lineTo',dc,left,top);
  call('deleteObject',call('selectObject',dc,old));
  frame(16,at=>{const d=new DataView(at(0,16).buffer,at(0,16).byteOffset,16);[x-500,top+0x5f,x+500,top+0x5f+0xc8].forEach((v,i)=>d.setInt32(i*4,v,true));call('drawTextA',dc,value,length(value),at(0,16),1);}); //DT_CENTER
 }
 // 413430(PAINTSTRUCT, x, y, depth): the black 3-pixel lines from the box to both parents.
 function drawLinks(ps,x,y,depth){
  const k=1<<((depth-1)&31),r=paintRect(ps),dc=r.dc,h=()=>Math.imul(global('global658adc'),k);
  if(x+0x3b>=r.right||y-h()>=r.bottom||x+0x95<=r.left||y+h()<=r.top)return;
  const old=call('selectObject',dc,call('createPen',0,3,0));
  call('moveToEx',dc,x+0x3b,y,null);call('lineTo',dc,x+0x68,y);call('lineTo',dc,x+0x68,y-h());call('lineTo',dc,x+0x95,y-h());
  call('moveToEx',dc,x+0x68,y,null);call('lineTo',dc,x+0x68,h()+y);call('lineTo',dc,x+0x95,h()+y);
  call('deleteObject',call('selectObject',dc,old));
 }
 // 4135b0(AncestryInfo, PAINTSTRUCT, x, y, depth, format, unknown-pet bitmap). Frame 0x240: time +0, status +4,
 // date +c (0x34), text +40 (0x200). A node in the roster (LoadInfo +320 = AncestryInfo +1c) shows its LoadInfo
 // name, breed, date and PetzInfo owner; any other its AncestryInfo name, breed (4bb9b0), date and adopter.
 function drawTree(node,ps,x,y,depth,format,unknown,cards){
  if(nil(node))fail('a parent AncestryInfo for each drawn node');
  const parents=depth>0&&(!nil(node.field0)||!nil(node.field4));
  const rise=parents?Math.imul(1<<((depth-1)&31),global('global658adc')):0;
  frame(0x240,at=>{
   const count=global('global66aa04');let i=0;
   for(;i<count;i++)if(call('uuidEqual',row(i).subarray(0x320,0x330),node.field1c,at(4,4)))break;
   const date=at(0xc,0x34),stamp=node.field14||node.field18;
   if(!stamp)call('loadStringA',shell().field518,0x1c02,date,date.length);
   else{
    const time=at(0,4);new DataView(time.buffer,time.byteOffset,4).setInt32(0,stamp,true);
    const tm=call('localtime',time);if(nil(tm))fail('localtime result');strftime(date,tm);
   }
   const out=at(0x40,0x200);
   if(i===count){call('sprintf',out,format,text(node.field8),breed(node.fieldc),date,text(node.field10));i=-1;}
   else{const owner=identity.getText(info(i).field5bbb8);call('sprintf',out,format,row(i).subarray(2),displayName(i),date,owner);}
   // Copy the labels while the native frame is live. The browser centres the whole card, including its text.
   if(cards)cards.push({x,y:y+40,rise,depth,sex:node.flag31,bitmap:i<0?null:portrait(i),fields:nativeAnsiText(out.subarray(0,length(out))).split(/\r\n?|\n/)});
   else drawNode(i,ps,x,y,out,node.flag31,unknown);
  });
  if(parents){
   if(!cards)drawLinks(ps,x,y,depth);
   drawTree(node.field0,ps,x+0xd1,y-rise,depth-1,format,unknown,cards);
   drawTree(node.field4,ps,x+0xd1,y+rise,depth-1,format,unknown,cards);
  }
 }
 // WM_QUIT for the 413dc0 loop: the first PostQuitMessage ends it after the current dispatch.
 function postQuit(){
  const loop=world.nativeFamilyTreeLoop;
  if(!loop){call('postQuitMessage',0);return;}
  if(loop.quit)return;loop.quit=true;queueMicrotask(()=>finish(loop));
 }
 // 413f1f..413f61 after GetMessageA returns 0.
 function finish(loop){
  const memory=heap();world.nativeFamilyTreeLoop=null;
  call('unregisterClassA',loop.className,shell().field518);
  world.global659544=null;
  const p=memory.bytes(dlg(),0x14,0x10);
  if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(global('global6658d0'),'Family Tree Position',p,0x10,3);else call('writeNativeShellOption477ab0',global('global6658d0'),'Family Tree Position',p,0x10,3);
  memory.releaseStackStorage(loop.frame);
 }
 // 413dc0(pet index, profile dialog, generations). Frame 0x70: MSG +0, WNDCLASSA +1c, class name +44 (42 bytes);
 // the lpParam is the generations argument slot, rewritten as generations << 16 + index.
 function open(index,_dialog,generations){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x74)),s=staticTexts(memory),className=memory.bytes(raw,0x44,0x2c);
  className.set(memory.bytes(s.className,0,42));
  const param=memory.bytes(raw,0x70,4);new DataView(param.buffer,param.byteOffset,4).setInt32(0,(Math.imul(generations,0x10000)+index)|0,true);
  world.nativeFamilyTreeLoop={frame:raw,className,quit:false};
  const brush=call('getStockObject',0),cursor=call('loadCursorA',null,0x7f00);
  const views=createNativeHeapRecordViews(memory,raw);for(const at of[4,16,20,24,28,32,36])views.pointers.add(0x1c+at);const wc=views.record(0x1c,0x28);
  wc.field0=0xb;wc.field4=NATIVE_FAMILY_TREE_WINDOW;wc.field8=0;wc.fieldc=0;wc.field10=shell().field518;wc.field14=shell().field534;wc.field24=className;wc.field20=null;wc.field18=cursor;wc.field1c=brush;
  call('registerClassA',wc);
  const r=memory.bytes(dlg(),0x14,0x10);
  world.global659544=call('createWindowExA',0,className,s.title,0xff0000,int(r,0),int(r,4),(int(r,8)-int(r,0))|0,(int(r,12)-int(r,4))|0,null,null,shell().field518,param);
  call('showWindow',world.global659544,1);call('updateWindow',world.global659544);
 }
 function scroll(h,wp,position,old,page,max,bar){
  world[old]=global(position);let value=global(position);
  switch(wp&65535){case 0:value=(value-3)|0;break;case 1:value=(value+3)|0;break;case 2:value=(value-global(page))|0;break;case 3:value=(value+global(page))|0;break;case 4:case 5:value=wp>>>16;break;case 6:value=0;break;case 7:value=global(max);break;}
  world[position]=value;if(value>=global(max))value=global(max);if(value<0)value=0;
  world[position]=value;if(value===global(old))return 0;
  call('setScrollPos',h,bar,value,1);
  return frame(16,at=>{call('getClientRect',h,at(0,16));const delta=(global(old)-global(position))|0;call('scrollWindowEx',h,bar?0:delta,bar?delta:0,null,at(0,16),null,null,2);return 0;}); //SW_INVALIDATE
 }
 // 4137b0. Frame 0x178 (from ebp-184): text +0 (0x100), PAINTSTRUCT +100, SCROLLINFO +140, RECT +164.
 function dispatch(h,message,wp,lp,at,raw){
  const memory=heap();
  if(message===0x114)return scroll(h,wp,'global6590e0','global658874','global659210','global658f9c',0);
  if(message===0x115)return scroll(h,wp,'global659214','global658fc8','global658f18','global658a8c',1);
  if(message===0x10){if(!nil(global('global659548')))call('deleteObject',world.global659548);call('showWindow',h,0);call('updateWindow',h);postQuit();return 0;}
  if(message===0x14)return 0;
  if(message===0xf){
   const ps=memory.bytes(raw,0x100,0x40);call('beginPaint',h,ps);let palette=null;const dc=()=>memory.readPointer(ps,0);
   if(!nil(world.global6626a8)){palette=call('selectPalette',dc(),world.global6626a8,0);call('realizePalette',dc());}
   const y=(Math.trunc(global('global658f14')/2)-0x28)|0;
   const cards=world.presentFamilyTree?[]:null;
   if(!cards&&int(ps,4)!==0){const brush=call('getStockObject',0);call('fillRect',dc(),memory.bytes(raw,0x108,16),brush);}
   if(!cards)call('setWindowOrgEx',dc(),global('global6590e0'),global('global659214'),null);
   drawTree(info(global('global658f2c')).field5bbb4,ps,0x5e,y,(global('global658ae0')-1)|0,global('global658a98'),global('global659548'),cards);
   if(!nil(palette))call('selectPalette',dc(),palette,0);
   call('endPaint',h,ps);
   if(cards)call('presentFamilyTree',h,{cards,generations:global('global658ae0'),width:global('global658e04'),height:global('global658f14')});
   return 0;
  }
  if(message===1){
   const create=memory.readPointer(lp,0),value=new DataView(memory.bytes(create,0,4).buffer,memory.bytes(create,0,4).byteOffset,4).getUint32(0,true);
   world.global658f2c=value&65535;const available=info(world.global658f2c).field5bbb4.field2c|0,requested=value>>>16;
   world.global658ae0=requested<available?requested:available;
   call('loadStringA',shell().field518,0x1b5b,global('global658a98'),0x32); //GetPetzString 441950
   const dc=call('getDC',h),words=staticTexts(memory).words,measure=memory.bytes(raw,0,0x100);
   call('sprintf',measure,global('global658a98'),...words);
   const rect=memory.bytes(raw,0x164,16),d=new DataView(rect.buffer,rect.byteOffset,16);[0,0,1000,1000].forEach((v,i)=>d.setInt32(i*4,v,true));
   const height=call('drawTextA',dc,measure,length(measure),rect,0x401); //DT_CALCRECT | DT_CENTER in the window DC's default font
   world.global63b470=(height+0x14)|0;world.global658adc=Math.trunc((world.global63b470+0x5a)/2);
   // Browser cards have a fixed 192-pixel row and use initials for absent portraits.
   if(world.presentFamilyTree){world.global658adc=96;world.global659548=null;}
   else world.global659548=world.loadNativeFamilyTreeBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0x1fd,world.global6626a8):call('loadNativeFamilyTreeBitmap43d350',shell().field518,0x1fd,world.global6626a8);
   world.global6590e0=-1;const g=global('global658ae0');
   world.global658e04=(Math.imul(g,0xd1)-0x15)|0;world.global658f14=(Math.imul(Math.imul(1<<((g-1)&31),global('global658adc')),2)+(world.presentFamilyTree?32:0x78))|0;
   call('releaseDC',h,dc);
  }else if(message===2){if(!nil(global('global659548')))call('deleteObject',world.global659548);postQuit();}
  else if(message===3){if(!call('isIconic',h))call('getWindowRect',h,memory.bytes(dlg(),0x14,16));}
  else if(message===5){
   world.global659210=lp&65535;world.global658f9c=(global('global658e04')-world.global659210)|0;world.global658f18=lp>>>16;world.global658a8c=(global('global658f14')-world.global658f18)|0;
   if(global('global6590e0')===-1){world.global659214=Math.trunc(world.global658a8c/2);world.global6590e0=0;}
   if(world.presentFamilyTree){
    world.global6590e0=Math.max(0,Math.min(world.global6590e0,world.global658f9c));
    world.global659214=Math.max(0,Math.min(world.global659214,world.global658a8c));
   }
   // SCROLLINFO: cbSize 0x1c, SIF_ALL | SIF_DISABLENOSCROLL, nMin 0, nMax, nPage, nPos (nTrackPos is not written).
   const si=memory.bytes(raw,0x140,0x1c),d=new DataView(si.buffer,si.byteOffset,0x1c);
   for(const [o,v] of [[0xc,global('global658e04')],[0,0x1c],[4,0x1f],[8,0],[0x10,global('global659210')],[0x14,global('global6590e0')]])d.setInt32(o,v,true);
   call('setScrollInfo',h,0,si,1); //SB_HORZ
   for(const [o,v] of [[0xc,global('global658f14')],[0x10,global('global658f18')],[0x14,global('global659214')]])d.setInt32(o,v,true);
   call('setScrollInfo',h,1,si,1); //SB_VERT
   if(!call('isIconic',h))call('getWindowRect',h,memory.bytes(dlg(),0x14,16));
  }
  return call('defWindowProcA',h,message,wp,lp);
 }
 function procedure(h,message,wp,lp){
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x178));
  try{const result=dispatch(h,message,wp,lp,(o,n)=>memory.bytes(raw,o,n),raw);memory.releaseStackStorage(raw);return result;}
  catch(error){if(!Number.isInteger(error?.nativeCode))throw error;memory.releaseStackStorage(raw);postQuit();return 0;} //catch(...) 413b4c
 }
 return{open,procedure,drawTree,drawNode,drawLinks};
}
