import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeGotoSceneList} from './native-goto-scene-list.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {runNativeTask} from './native-runtime-continuation.js';
// Go To: Oberon::PickArea 4cec20..4ceca9, WinMenu::SetGotoMenuEnableState
// 409a20..409bcb and WinMenu::SetAreaByMenuText 409900..409a12.
// PickArea refreshes the Go To rows, converts the button corner to screen
// coordinates and queues command 9 with WinMenu +5c and Shell +50c clear, so
// 405b70 presents it through TrackPopupMenu. A chosen row reaches 4046b0, whose
// 0x2b5c..13999 range copies the row's menu string, prefers an Area named
// "<name>Trn" and queues the scene through 4ceb10.
// Desktop selects the registered Fullscreen scene on hosts that supply native desktop composition.
export const NATIVE_DESKTOP_COMMAND=0x2b0b;
const ADDRESS_STRINGS=Object.freeze({0x63ac30:'Fullscreen',0x63b2c4:'Active Background',0x63b2bc:'Desktop',0x63b2b8:'Trn'});
export function createNativeOberonPickArea(world){
 const fail=n=>{throw Error(`Native Go To requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),shell=()=>call('getShlGlobals');
 const global=n=>world[n]===undefined?fail(n):world[n];
 const strings=createNativeMenuStrings(world);
 const ansi=x=>{const h=nativeRuntimeMemoryFor(x),b=h?h.bytes(x):x;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const automatic=(heap,name,size)=>{const b=call(name,size);if(!(b instanceof Uint8Array)||b.length!==size)fail(`actual ${size}-byte automatic storage`);return heap.registerStackStorage(b);};
 // +6c is the menu-string vector; row data are CString pointers.
 const rowText=(menu,index)=>{const h=nativeRuntimeMemoryFor(menu),v=createNativeHeapRecordViews(h,menu);v.pointers.add(0x6c);return ansi(strings.row(v.record(0x6c,12).field0,index).field0);};
 function enable(menu){
  const heap=nativeRuntimeMemoryFor(menu);if(!heap)fail('shared WinMenu');
  const raw=automatic(heap,'getNativeGotoMenuEnableStackBytes',0x44),b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,0x44),m=b.subarray(0x18,0x44);
  try{
   const area=global('global66a820');
   heap.writePointer(raw,0xc,menu);heap.writePointer(raw,0x10,menu.field5c);heap.writePointer(raw,0x14,menu.field64);
   const live=area.field32a,current=()=>ansi(live);
   // Port presentation change: 409a20 compares each row with the open room's own name. The port's
   // TranslationKit shows two rooms under another name (port_translation_kit), and a row holds the
   // shown name (408db0), so the rows are compared with the name the open room is shown under.
   const shown=()=>{const label=new Uint8Array(256),own=current();for(let i=0;i<own.length&&i<255;i++)label[i]=own.charCodeAt(i);use('translateNativeGotoShellLabel',(o,p)=>translateNativeShellLabel(o,p,world),shell(),label);return ansi(label);};
   let name=shown;if(current()===ADDRESS_STRINGS[0x63ac30]||current()===ADDRESS_STRINGS[0x63b2c4])name=()=>ADDRESS_STRINGS[0x63b2bc];
   d.setInt32(8,2,true);m.fill(0);
   for(let slot=0;slot<2;slot++){
    const handle=heap.readPointer(raw,0x10+slot*4);let item=0;
    const get=()=>{d.setUint32(0x1c,0x23,true);d.setUint32(0x18,0x2c,true);return call('getMenuItemInfoA',handle,item,1,m);};
    for(let found=get();found;item++,found=get()){
     const state=d.getUint32(0x24,true),id=d.getUint32(0x28,true),same=rowText(menu,d.getUint32(0x38,true))===name(),off=same||(id===NATIVE_DESKTOP_COMMAND&&world.desktopSceneAvailable!==true);
     if(off||((state&3)!==0&&id!==0x4e94)){d.setUint32(0x1c,1,true);d.setUint32(0x18,0x2c,true);d.setUint32(0x24,off?3:0,true);call('setMenuItemInfoA',handle,item,1,m);}
    }
    d.setInt32(8,(d.getInt32(8,true)-1)|0,true);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function pick(_manager,x,y){
  const heap=nativeRuntimeMemoryFor(global('global658868'));if(!heap)fail('shared WinMenu');
  const raw=automatic(heap,'getNativePickAreaStackBytes',0x1c),b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,0x1c);
  try{
   d.setInt32(4,y,true);d.setInt32(0,x,true);
   use('setNativeGotoMenuEnableState409a20',enable,global('global658868'));
   call('clientToScreen',shell().field540,b.subarray(0,8));
   const menu=global('global658868').field5c,px=d.getInt32(0,true),py=d.getInt32(4,true);d.setInt32(8,9,true);
   const position=shell();position.field504=px;position.field508=py;shell().flag50c=0;
   heap.writePointer(raw,0xc,menu);
   use('queueNativeAreaNotice',(o,r)=>createNativeApplicationNotice(world).queue(o,r),global('global6587e0'),b.subarray(8,0x1c));
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function select(menu,command){
  if(command===0x2cea||command===0x2ede||command===0x36ae)return use('showNativeGotoSceneList410f00',id=>runNativeTask(createNativeGotoSceneList(world).openTask(id)),command);
  const heap=nativeRuntimeMemoryFor(menu);if(!heap)fail('shared WinMenu');
  const raw=automatic(heap,'getNativeGotoAreaSelectionStackBytes',0x12c),b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,0x12c),buffer=b.subarray(0x2c,0x12c);
  try{
   d.setUint32(4,0x22,true);d.setUint32(0,0x2c,true);
   call('getMenuItemInfoA',command>=0x2ee0&&command<=0x36af?menu.field64:menu.field5c,command,0,b.subarray(0,44));
   const name=rowText(menu,d.getUint32(0x20,true)),suffix=ADDRESS_STRINGS[0x63b2b8];
   if(name.length+suffix.length>=buffer.length)fail('bounded 256-byte Area name');
   for(let i=0;i<name.length;i++)buffer[i]=name.charCodeAt(i);
   for(let i=0;i<=suffix.length;i++)buffer[name.length+i]=i<suffix.length?suffix.charCodeAt(i):0;
   const manager=global('global66a810'),found=use('findNativeArea4ced30',(m,input)=>createNativeAreaLookup(world).find(m,input),manager,buffer);
   if(nil(found))buffer[name.length]=0;
   use('requestNativeOberonArea4ceb10',(m,input)=>createNativeOberonInitialization(world).request(m,input),manager,buffer);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{enable,pick,select,hostServices:{switchNativeAdoptionScene4cec20:pick,switchNativeCaseScene4cec20:pick,setNativeGotoMenuEnableState409a20:enable,setNativeAreaByMenuText409900:select}};
}
