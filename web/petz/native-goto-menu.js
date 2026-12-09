import {omitRestoredMenuRow} from './native-restored-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {NATIVE_PLAYPEN_NAME,NATIVE_PLAYPEN_COMMAND} from './native-playpen-area-tables.js';
// WinMenu::ClearGotoMenu408c90 and complete BuildGotoMenu408db0..4098eb.
export function createNativeGotoMenu(world){
 const fail=n=>{throw Error(`Native Goto menu requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 const strings=createNativeMenuStrings(world),owned=createNativeOberonAreaLoading(world),bitmaps=createNativeOberonMenuBitmap(world);
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function write(out,s){if(s.length>=out.length)fail('bounded ANSI automatic buffer');for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);out[s.length]=0;}
 function vector(menu){const h=nativeRuntimeMemoryFor(menu);if(!h)fail('shared WinMenu');const v=createNativeHeapRecordViews(h,menu);v.pointers.add(0x6c);return v.record(0x6c,12);}
 function automatic(heap,size){const b=call('getNativeGotoMenuStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail('actual automatic storage');return heap.registerStackStorage(b);}
 function information(heap,raw,offset){const b=heap.bytes(raw,offset,44),d=new DataView(b.buffer,b.byteOffset,44);return{b,d,set:(o,n)=>d.setUint32(o,n,true),get:o=>d.getUint32(o,true),ptr:(o,p)=>heap.writePointer(b,o,p),reset(mask){b.fill(0);d.setUint32(0,44,true);d.setUint32(4,mask,true);}};}
 function clear(menu){const heap=nativeRuntimeMemoryFor(menu),raw=automatic(heap,64),m=information(heap,raw,20),handles=[menu.field5c,menu.field64],v=vector(menu),base=v.field0,count=v.field4;
  try{for(let i=0;i<count;i++)owned.destroyString(strings.row(base,i));const getInfo=world.getMenuItemInfoA;if(typeof getInfo!=='function')fail('getMenuItemInfoA');v.field4=0;
  for(const handle of handles)if(!nil(handle)){m.reset(8);for(let i=0;getInfo.call(world,handle,i,1,m.b);i++){const checked=heap.readPointer(m.b,24);if(!nil(checked))call('deleteObject',checked);const unchecked=heap.readPointer(m.b,28);if(!nil(unchecked))call('deleteObject',unchecked);m.set(0,44);m.set(4,8);}}
  // DestroyMenu recursively removes the custom submenu: retire both sets of
  // bitmap owners before preserving the original menu destruction order.
  for(const handle of handles)if(!nil(handle))call('destroyMenu',handle);
  const root=menu.field60;menu.field5c=null;menu.field64=null;if(!nil(root)){call('destroyMenu',root);menu.field60=null;}heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function build(menu){const heap=nativeRuntimeMemoryFor(menu),raw=automatic(heap,0x38c),b=heap.bytes(raw),m=information(heap,raw,0x1c),prefix=b.subarray(0x58,0x8a),name=b.subarray(0x8c,0x18c),canonical=b.subarray(0x18c,0x28c),display=b.subarray(0x28c,0x38c),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0x48);const temporary=views.record(0x48,4),v=vector(menu);let live=false;
  const shell=()=>call('getShlGlobals'),translate=out=>use('translateNativeOberonAreaName',(s,p)=>createNativeOberonInitialization(world).translate(s,p),shell(),out),bitmap=input=>use('getNativeOberonMenuBitmap4ce6c0',(manager,p)=>bitmaps.lookup(manager,p),world.global66a810,input);
  const load=(id,out,size)=>use('loadNativeShellString441950',(module,id,dst,n)=>createNativeLoadStringA(world).loadStringA(module,id,dst,n),shell().field518,id,out,size);
  const append=()=>{strings.ensure(v,(v.field4+1)|0);const index=v.field4;v.field4=(index+1)|0;const row=strings.row(v.field0,index);strings.construct(row.backing,1);strings.assign(row,temporary);return index;};
  const clone=input=>{owned.constructString(temporary,input);live=true;const index=append();live=false;owned.destroyString(temporary);return index;};
  const stringInfo=()=>{m.set(0,44);m.set(4,0x12);m.ptr(36,name);m.set(40,256);};
  const itemInfo=(id,input,index)=>{m.set(0,44);m.set(4,0x3b);m.set(8,0x100);m.set(12,0);m.set(16,id);m.ptr(24,bitmap(input));m.ptr(28,null);m.set(32,v.field4-1);m.set(40,0);};
  const rowAt=i=>Array.isArray(world.global66a578)?world.global66a578[i]:nativeLoadInfoRows(world.global66a578)[i];
  const compare=(a,s)=>{if(world.compareNativeGotoNames!==undefined)return call('compareNativeGotoNames',a,s)===0;const value=text(a);if([...value,s].some(c=>c.charCodeAt(0)>=128))fail('CRT locale case comparison');return value.toLowerCase()===s.toLowerCase();};
  const listed=(row,second)=>{if(world.restoredRoomSet&&omitRestoredMenuRow(text(row.field102)))return false;write(canonical,text(row.field102));translate(canonical);const area=use('findNativeArea4ced30',(manager,input)=>createNativeAreaLookup(world).find(manager,input),world.global66a810,row.field102);if((use('getNativeGotoAreaHidden',bitmaps.predicate,area)&255)!==0&&text(second?row.field102:canonical)!=='Family Room')return false;return !(row.field314&0x20);},nursery=()=>compare(canonical,'Nursery'),selected=(row,second)=>listed(row,second)&&!nursery();
  try{
   const initial=shell(),available=Math.trunc(((initial.field2a8-initial.field2a0-350)|0)/30),halfHome=Math.trunc(available/2),halfTravel=available-halfHome;let home=0,travel=0,overflowHome=false,overflowTravel=false,insertHome=0,insertTravel=0;
   load(0x1c08,prefix,50);clear(menu);menu.field60=call('loadMenuA',shell().field518,122);menu.field5c=call('getSubMenu',menu.field60,0);menu.field64=call('createMenu');
   if(nil(menu.field5c)||nil(menu.field64)){const state=call('getRawMemoryErrorState');state.parameter='122';state.code=5;throw Object.assign(Error('Native Goto menu resource122 failed.'),{nativeCode:5,parameter:'122'});}
   // Port addition: Petz 4's menu 122 row Playpen (11018) directly above Desktop (11019), which the loop below then
   // takes as a row of the template: its label string, the Playpen's icon and owner drawing.
   if(world.restoredRoomSet){
    // Original menu 122 places both fixed closets between Adoption Center and the first separator.
    for(const [position,id,label] of [[1,11001,'Clothes Closet'],[2,11002,'Toy Closet']]){
     write(name,label);m.reset(0x12);m.set(16,id);m.ptr(36,name);m.set(40,label.length);call('insertMenuItemA',menu.field5c,position,1,m.b);
    }
   }
   write(name,NATIVE_PLAYPEN_NAME);m.reset(0x12);m.set(16,NATIVE_PLAYPEN_COMMAND);m.ptr(36,name);m.set(40,NATIVE_PLAYPEN_NAME.length);call('insertMenuItemA',menu.field5c,0x2b0b,0,m.b);
   // i is the row's position from 0 (ebx). The first separator gives the insert places from its own position (408f36:
   // lea eax,[ebx+2] travel, lea edx,[eax-1] home): menu 122's is row 1, so home rows go from row 2, travel rows from 3.
   m.reset(0x12);stringInfo();for(let i=0;call('getMenuItemInfoA',menu.field5c,i,1,m.b);i++){
    write(canonical,text(name));translate(canonical);
    if(m.get(8)&0x800){m.set(16,0x2afc);m.set(4,3);m.set(12,3);if(insertHome===0){insertTravel=i+2;insertHome=i+1;}}
    else{const id=m.get(16),index=clone(name);m.set(4,0x38);m.ptr(24,bitmap(canonical));m.ptr(28,null);m.set(32,v.field4-1);m.set(8,0x100);m.set(40,0);if(id===0x2b00){m.set(4,m.get(4)|4);m.ptr(20,menu.field64);}}
    call('setMenuItemInfoA',menu.field5c,i,1,m.b);stringInfo();
   }
   for(let i=0;i<world.global66a57c;i++){const row=rowAt(i);if(selected(row,false)){if(row.field314&0x40)travel++;else home++;}}
   if(home<=halfHome){if(travel>available-home){travel=available-home;overflowTravel=true;}}
   else if(travel<=halfTravel){if(home>available-travel){home=available-travel;overflowHome=true;}}
   else{home=halfHome;travel=halfTravel;overflowHome=true;overflowTravel=true;}
   for(let i=0;i<world.global66a57c;i++){const row=rowAt(i);if(!selected(row,true))continue;write(display,text(row.field102));use('translateNativeGotoShellLabel',(s,p)=>translateNativeShellLabel(s,p,world),shell(),display);const index=clone(display);itemInfo(0,row.field102,index);
    if(row.field314&0x40){if(travel!==0){m.set(16,insertTravel+0x2cec);call('insertMenuItemA',menu.field5c,insertTravel,1,m.b);travel--;insertTravel++;}else{const icon=heap.readPointer(m.b,24);if(!nil(icon))call('deleteObject',icon);}}
    else if(home!==0){m.set(16,insertHome+0x2b5c);call('insertMenuItemA',menu.field5c,insertHome,1,m.b);home--;insertHome++;insertTravel++;}
    else{const icon=heap.readPointer(m.b,24);if(!nil(icon))call('deleteObject',icon);}
   }
   // Port addition: the Nursery is the last home row. 408db0 leaves it out (its _stricmp of the translated name with
   // "Nursery" after the +314 & 0x20 test). It is inserted after every other scene and outside the count of rows above,
   // so no other row changes its place, its id or its share of the screen. When the home rows overflow, More Home
   // Scenes lists it.
   if(!overflowHome)for(let i=0;i<world.global66a57c;i++){const row=rowAt(i);if(!listed(row,true)||!nursery()||(row.field314&0x40))continue;write(display,text(row.field102));use('translateNativeGotoShellLabel',(s,p)=>translateNativeShellLabel(s,p,world),shell(),display);const index=clone(display);itemInfo(0,row.field102,index);m.set(16,insertHome+0x2b5c);call('insertMenuItemA',menu.field5c,insertHome,1,m.b);insertHome++;insertTravel++;}
   // Original ownership repairs: quota-rejected icons above never enter a menu;
   // overflow replacement must retire the displaced checked/unchecked owners.
   function overflow(handle,index,label,id){m.set(0,44);m.set(4,0x2a);call('getMenuItemInfoA',handle,index,1,m.b);const oldChecked=heap.readPointer(m.b,24),oldUnchecked=heap.readPointer(m.b,28);write(name,text(prefix)+label+'...');strings.assignText(strings.row(v.field0,m.get(32)),name);m.reset(0xa);m.set(16,id);write(name,label);const replacement=bitmap(name);m.ptr(24,replacement);m.ptr(28,null);if(call('setMenuItemInfoA',handle,index,1,m.b)){if(!nil(oldChecked))call('deleteObject',oldChecked);if(!nil(oldUnchecked))call('deleteObject',oldUnchecked);}else if(!nil(replacement))call('deleteObject',replacement);}
   if(overflowHome)overflow(menu.field5c,insertHome-1,'Home Scenes',0x2cea);if(overflowTravel)overflow(menu.field5c,insertTravel-1,'Travel Scenes',0x2ede);
   if(world.global66a368>0){let i=0;for(;i<Math.min(available,world.global66a368);i++){owned.filename(world.global66a360,temporary,i);live=true;const index=append();itemInfo(i+0x2ee0,temporary.field0,index);call('insertMenuItemA',menu.field64,i,1,m.b);live=false;owned.destroyString(temporary);}if(world.global66a368>available)overflow(menu.field64,available-1,'Custom Scenes',0x36ae);}
   else{load(0x1c0c,name,256);m.set(0,44);m.set(4,0x33);m.set(16,0x4e94);m.set(8,0);m.set(12,3);m.ptr(36,name);m.set(40,text(name).length);call('insertMenuItemA',menu.field64,0,1,m.b);}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)owned.destroyString(temporary);heap.releaseStackStorage(raw);}throw error;}
 }
 const label=(menu,index)=>text(strings.row(vector(menu).field0,index).field0);
 return{build,clear,text:label,hostServices:{buildNativeOberonGotoMenu408db0:build}};
}
