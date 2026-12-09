import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeGotoMenu} from '../../web/petz/native-goto-menu.js';
// The rows WinMenu::BuildGotoMenu (408db0, web/petz/native-goto-menu.js) builds, in order with their separators,
// without the original installation. Menu 122's first separator is its row 1, so the home scenes' place is row 2 and
// the travel scenes' row 3 (408f36, pinned by tests/petz/test_native_goto_menu_insert_places.py).
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// Petz 5's menu 122: the rows of its one popup, null for a separator (MENU_122[5] of
// tests/petz/test_native_restored_goto_menu_source.py, read from the executable).
const MENU_122=[[11000,'Adoption Center'],null,null,null,[11003,'Editor'],[11008,'Custom Scenes'],null,[11019,'Desktop'],null,[11020,'www.petz.com'],[11022,'Petz Publisher'],null,[11021,'Exit']];
// The installed catalog in its start-up order (_stricmp of the names), each scene with its LoadInfo flags (RCDATA 1003
// +0x48): 0x40 a travel scene, 0x04 a needed Area, which is no row unless it is the Family Room. The Nursery is the last home row (port addition).
const INSTALLED=[['Adoption Center',5],['Arabia',0x41],['AsianTemple',0x41],['Back Yard',1],['Beach',1],['Circus',0x41],['Editor',5],['Family Room',5],['Fantasy Castle',1],['Haunted Mansion',1],['Kitchen',1],['Nursery',1],['Salon',1],['Snow Scene',0x41],['South Seas',0x41],['Wild West',0x41]];
// The template's rows after the scenes, with the port's Playpen row above Desktop.
const FIXED=['-',['Editor',11003],['Custom Scenes',11008],'-',['Playpen',11018],['Desktop',11019],'-',['www.petz.com',11020],['Petz Publisher',11022],'-',['Exit',11021]];
// The menu calls 408db0 makes, answered as the application UI resources answer them (native-application-ui-resources.js).
function menuHost(heap){
 const menus=new Map(),make=rows=>{const handle=Object.freeze({});menus.set(handle,rows);return handle;};
 const blank=()=>({id:0,type:0,state:0,text:'',children:null,checked:null,unchecked:null,data:0});
 const find=(handle,item,byPosition)=>byPosition?menus.get(handle)?.[item]:menus.get(handle)?.find(row=>row.id===item);
 const fields=raw=>{const b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,44);assert.equal(d.getUint32(0,true),44);return{d,mask:d.getUint32(4,true)};};
 function update(row,raw){const{d,mask}=fields(raw);if(mask&1)row.state=d.getUint32(12,true);if(mask&2)row.id=d.getUint32(16,true);if(mask&4)row.children=heap.readPointer(raw,20);if(mask&8){row.checked=heap.readPointer(raw,24);row.unchecked=heap.readPointer(raw,28);}if(mask&0x20)row.data=d.getUint32(32,true);
  if(mask&0x10){row.type=d.getUint32(8,true);if(!(row.type&0x900))row.text=text(heap.bytes(heap.readPointer(raw,36)));}}
 const hostServices={
  loadMenuA:(_module,id)=>id===122?make([{...blank(),children:make(MENU_122.map(row=>row?{...blank(),id:row[0],text:row[1]}:{...blank(),type:0x800}))}]):null,
  getSubMenu:(handle,index)=>menus.get(handle)?.[index]?.children??null,createMenu:()=>make([]),destroyMenu:handle=>menus.delete(handle),
  getMenuItemInfoA(handle,item,byPosition,raw){const row=find(handle,item,byPosition);if(!row)return 0;const{d,mask}=fields(raw);
   if(mask&1)d.setUint32(12,row.state,true);if(mask&2)d.setUint32(16,row.id,true);if(mask&4)heap.writePointer(raw,20,row.children);if(mask&8){heap.writePointer(raw,24,row.checked);heap.writePointer(raw,28,row.unchecked);}if(mask&0x20)d.setUint32(32,row.data,true);
   if(mask&0x10){d.setUint32(8,row.type,true);if(!(row.type&0x900))heap.bytes(heap.readPointer(raw,36)).set(ansi(row.text));d.setUint32(40,row.text.length,true);}return 1;},
  setMenuItemInfoA(handle,item,byPosition,raw){const row=find(handle,item,byPosition);if(!row)return 0;update(row,raw);return 1;},
  insertMenuItemA(handle,item,byPosition,raw){const rows=menus.get(handle);if(!rows)return 0;let at=byPosition?item:rows.findIndex(row=>row.id===item);if(at<0||at>rows.length)at=rows.length;const row=blank();update(row,raw);rows.splice(at,0,row);return 1;}};
 return{hostServices,rows:handle=>menus.get(handle)};
}
// The Go To rows 408db0 builds for a catalog of [name, flags] and a work area this many pixels high: [label, id], or '-'.
function build(scenes,height=768,restored=false,inspect=null){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xcc)}),host=menuHost(heap),flags=new Map(scenes),shell={field518:{},field2a8:height,field2a0:0,field378:0};
 const world={...heap.hostServices,...host.hostServices,getNativeGotoMenuStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeOberonAreaLoadingStackBytes:n=>new Uint8Array(n).fill(0x55),getShlGlobals:()=>shell,
  global66a578:scenes.map(([name,f])=>({field102:ansi(name),field314:f})),global66a57c:scenes.length,global66a368:0,global66a810:{},
  translateNativeOberonAreaName:()=>{},translateNativeGotoShellLabel:()=>{},loadNativeShellString441950:(_module,id,out)=>out.set(ansi(id===0x1c08?'More ':'No custom scenes')),
  // GetIsNeeded (4afc40): the 0x04 bit of the Area's LoadInfo flags.
  findNativeArea4ced30:(_manager,name)=>({needed:(flags.get(text(name))??0)&4}),getNativeGotoAreaHidden:area=>area.needed,getNativeOberonMenuBitmap4ce6c0:()=>({icon:true}),deleteObject:()=>{}};
 const raw=world.allocateNativePetConstruction(0x84),views=createNativeHeapRecordViews(heap,raw),menu=views.record(0,0x84);for(const at of[0x5c,0x60,0x64,0x6c]){views.pointers.add(at);menu['field'+at.toString(16)]=null;}menu.field70=0;menu.field74=0;
 if(restored)world.restoredRoomSet={};
 const goto=createNativeGotoMenu(world);goto.build(menu);
 if(inspect)inspect(world,menu);
 return host.rows(menu.field5c).map(row=>row.type&0x800?'-':[goto.text(menu,row.data),row.id]);
}
// The earlier game calls two of these rooms Gypsy Circus and South Seas Island. Both room sets list them under the
// installed names, which are also the names a chosen row asks for.
test('the Circus and the South Seas keep their installed names in both room sets and select their rooms',async()=>{
 const {createNativeOberonPickArea}=await import('../../web/petz/native-oberon-pick-area.js');
 for(const restored of [false,true]){
  const requests=[],rows=build([['Circus',65],['South Seas',65]],768,restored,(world,menu)=>{
   world.getNativeGotoAreaSelectionStackBytes=n=>new Uint8Array(n);
   world.findNativeArea4ced30=()=>null;
   world.requestNativeOberonArea4ceb10=(_m,p)=>requests.push(text(p));
   const picker=createNativeOberonPickArea(world),first=0x2cef+(restored?2:0);
   picker.select(menu,first);picker.select(menu,first+1);
  });
  const first=0x2cef+(restored?2:0);
  assert.deepEqual(rows.filter(row=>row[1]===first||row[1]===first+1),[['Circus',first],['South Seas',first+1]]);
  assert.deepEqual(requests,['Circus','South Seas']);
 }
});
test('the restored closets are distinct fixed commands ahead of the first separator',()=>{
 const catalog=[['Adoption Center',5],['Clothes Closet',5],['Toy Closet',5],['Family Room',5]];
 const rows=build(catalog,768,true);
 assert.deepEqual(rows.slice(0,4),[['Adoption Center',11000],['Clothes Closet',11001],['Toy Closet',11002],'-']);
 assert.equal(rows.filter(row=>row[0]==='Toy Closet'||row[0]==='Clothes Closet').length,2);
 assert.ok(build(catalog).every(row=>row[1]!==11001&&row[1]!==11002));
});
test('restored Go To excludes the four Petz 5 rooms before counting menu places',()=>{
 const rows=build(INSTALLED,768,true).filter(Array.isArray).map(([label])=>label);
 for(const name of ['Salon','AsianTemple','Haunted Mansion','Fantasy Castle'])assert.ok(!rows.includes(name),name);
 for(const name of ['Back Yard','Beach','Circus','South Seas','Wild West','Clothes Closet','Toy Closet'])assert.ok(rows.includes(name),name);
 for(const name of ['Gypsy Circus','South Seas Island'])assert.ok(!rows.includes(name),name);
});
test('Go To has the home scenes after the first separator and the travel scenes after the second',()=>{
 assert.deepEqual(build(INSTALLED),[['Adoption Center',11000],'-',
  ['Back Yard',0x2b5e],['Beach',0x2b5f],['Family Room',0x2b60],['Fantasy Castle',0x2b61],['Haunted Mansion',0x2b62],['Kitchen',0x2b63],['Salon',0x2b64],['Nursery',0x2b65],'-',
  // A travel row's id is 0x2cec plus its place when it is inserted, and each home row inserted before it moves it on.
  // The Nursery is inserted after every other scene, so it moves none, and it is not counted with the rows the
  // screen has room for.
  ['Arabia',0x2cef],['AsianTemple',0x2cf0],['Circus',0x2cf3],['Snow Scene',0x2cf9],['South Seas',0x2cfa],['Wild West',0x2cfb],...FIXED]);
});
test('an overflowing Go To ends each group with its More row, between the same separators',()=>{
 // A 590-pixel work area holds 8 scene rows, 4 for each group; the fourth row of each becomes its More row.
 assert.deepEqual(build(INSTALLED,590),[['Adoption Center',11000],'-',['Back Yard',0x2b5e],['Beach',0x2b5f],['Family Room',0x2b60],['More Home Scenes...',0x2cea],'-',
  ['Arabia',0x2cef],['AsianTemple',0x2cf0],['Circus',0x2cf3],['More Travel Scenes...',0x2ede],...FIXED]);
});
test('a Go To without travel scenes has two separators in a row before Editor',()=>{
 // The Adoption Center, the Editor, the Family Room and the Kitchen alone.
 assert.deepEqual(build([['Adoption Center',5],['Editor',5],['Family Room',5],['Kitchen',1]]),[['Adoption Center',11000],'-',['Family Room',0x2b5e],['Kitchen',0x2b5f],'-',...FIXED]);
});
test('the Nursery is the last home row in both room sets, under the Salon or under the Kitchen',()=>{
 const home=rows=>rows.slice(rows.indexOf('-')+1).slice(0,rows.slice(rows.indexOf('-')+1).indexOf('-')).map(([label])=>label);
 assert.deepEqual(home(build(INSTALLED)).slice(-2),['Salon','Nursery']);
 assert.deepEqual(home(build(INSTALLED,768,true)).slice(-2),['Kitchen','Nursery']);
});
