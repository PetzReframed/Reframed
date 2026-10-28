import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
// Original startup menu120, accelerators125 and UI bitmap507. All resources
// retain their exact bytes; menu instances own separate mutable item graphs.
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-menuitemtemplate
export const NATIVE_APPLICATION_UI_INVENTORY=Object.freeze([
 {kind:'4',name:'120',offset:8340728,size:742,sha256:'85bbf302e7f62a556a326714c2b929e1651af1117c7776993ebcd4c8e19cbcbc'},
 {kind:'9',name:'125',offset:8345000,size:96,sha256:'07da89b739279fc47c43566c8e7c691895cb90938ac89b54966e3afc867d74aa'},
 {kind:'2',name:'507',offset:4481960,size:1648,sha256:'011407000e016c3ecf94153672a30650307b0bc1823032aac53b03408b94753b'},
 {kind:'4',name:'122',offset:8341472,size:238,sha256:'a4cd6750623b025b04372eb968ec32a30526d5fae38af933ccc0a14529e5bb32'},
 // v3: Adoption naming/pledge/care-alert dialogs (40fef0) and the pledge background bitmap.
 {kind:'5',name:'163',offset:8277640,size:570,sha256:'12d8c0f05f1c26bf54666299e5425b8c2abd9bce7cbf0b20d7ebcd8fc92503d2'},
 {kind:'5',name:'164',offset:8280904,size:1256,sha256:'f58dbb0a82beeb72b9a28285b30ed100a6acefce1832347fa2971bb5235cb2b5'},
 {kind:'5',name:'177',offset:8278704,size:2194,sha256:'fccd8c71ad88f85f09f6e1554264b169a38084ddcf4a2c88b4f7b80d2d823f28'},
 {kind:'2',name:'511',offset:5267184,size:259606,sha256:'01419dcd9135567c8bdfc9acf60db3bc93e6ffd758eaf0729262decfb8de5d0e'},
 // v4: WarnErr dialog 176 for the Adoption Center slot messages (401b40/401a80).
 {kind:'5',name:'176',offset:8294152,size:766,sha256:'c90027498664b03d370a52982167502e960c9850ca7fd530160c40564d5421d8'},
 // v5: General Options dialog 128 (40a890/40b0b0) and its default wallpaper preview bitmap 244 (40a910).
 {kind:'5',name:'128',offset:8288320,size:1938,sha256:'c65c8857bb88bfbd6024bd6b4b60f26cc1ae33844507dfd903989b5e79948038'},
 {kind:'2',name:'244',offset:8209656,size:24106,sha256:'57c4450361ad3c4cb060e1384f866e45dba531f47e74c635247347fcd137c1cb'},
 // v6: Help > About dialog 129 (40bef0/40bf70) and Help > About Area dialog 190 (40c350/40c140).
 {kind:'5',name:'129',offset:8272760,size:376,sha256:'e4eac7c34cae8b9904ccaac9d253d63d3cc97dddbe08bfb2e3e108db196aa05d'},
 {kind:'5',name:'190',offset:8273136,size:296,sha256:'4140ab05dc0a71d30f588fde23020c6aa433f993a605e9421d39250585266b81'}
].map(Object.freeze));
const UI_FORMAT_COUNTS=Object.freeze({'petz-native-application-ui-v1':3,'petz-native-application-ui-v2':4,'petz-native-application-ui-v3':8,'petz-native-application-ui-v4':9,'petz-native-application-ui-v5':11,'petz-native-application-ui-v6':13});
export async function createNativeApplicationUiResources({payload,module,memory=null}){
 const fail=detail=>{throw Error(`Native application UI requires ${detail}.`);};
 if(!module||!UI_FORMAT_COUNTS[payload?.format]||payload.source!=='Petz 5.exe'||payload.sourceSha256!=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'||payload.resources?.length!==UI_FORMAT_COUNTS[payload.format])fail('verified original resources and application module');
 const resources=new Map();
 for(const expected of NATIVE_APPLICATION_UI_INVENTORY.slice(0,UI_FORMAT_COUNTS[payload.format])){const matches=payload.resources.filter(r=>r.kind===expected.kind&&r.name===expected.name);if(matches.length!==1)fail('unique resource graph');const row=matches[0];for(const key of Object.keys(expected))if(row[key]!==expected[key])fail('pinned resource metadata');if(row.language!=='1033'||row.path!==row.name||typeof row.encoded!=='string'||row.encoded.length!==Math.ceil(row.size/3)*4)fail('canonical resource encoding');const text=atob(row.encoded),bytes=Uint8Array.from(text,c=>c.charCodeAt(0));if(btoa(text)!==row.encoded||bytes.length!==row.size)fail('complete resource bytes');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');if(hash!==row.sha256)fail('pinned resource digest');resources.set(`${row.kind}/${row.name}`,bytes);}
 function parseMenu(menuBytes){const d=new DataView(menuBytes.buffer,menuBytes.byteOffset,menuBytes.length);let position=4;
  const word=()=>{if(position+2>menuBytes.length)fail('complete menu template');const n=d.getUint16(position,true);position+=2;return n;};
  if(d.getUint16(0,true)!==0||d.getUint16(2,true)!==0)fail('standard menu template');
  function parse(){const items=[];while(true){const flags=word(),id=flags&16?null:word();let text='',n;while((n=word())!==0)text+=String.fromCharCode(n);items.push({flags:flags&~128,id,text,children:flags&16?parse():null});if(flags&128)return items;}}
  const template=parse();if(position!==menuBytes.length)fail('exact menu resource extent');return template;
 }
 const templates=new Map();for(const id of[120,122]){const bytes=resources.get(`4/${id}`);if(bytes)templates.set(id,parseMenu(bytes));}
 const acceleratorBytes=resources.get('9/125'),ad=new DataView(acceleratorBytes.buffer),accelerators=[];for(let at=0;at<acceleratorBytes.length;at+=8){const flags=ad.getUint16(at,true);if(Boolean(flags&128)!==(at+8===acceleratorBytes.length)||ad.getUint16(at+6,true)!==0)fail('complete original accelerator table');accelerators.push(Object.freeze({flags:flags&127,key:ad.getUint16(at+2,true),command:ad.getUint16(at+4,true)}));}
 const menus=new Map();let acceleratorHandle=null;
 const owner=m=>{if(m!==module)fail('original application module');};
 function instantiate(items,parent=null){const handle=Object.freeze({}),rows=[];menus.set(handle,{rows,parent});for(const item of items)rows.push({...item,type:(item.flags&~0x9b)|(!item.children&&item.id===0&&item.text===''?0x800:0),state:item.flags&0xb,checkedBitmap:null,uncheckedBitmap:null,itemData:0,children:item.children?instantiate(item.children,handle):null});return handle;}
 function menu(handle){const m=menus.get(handle);if(!m)fail('live owned menu');return m;}
 function find(handle,id){for(const row of menu(handle).rows){if(row.id===id)return row;if(row.children){const nested=find(row.children,id);if(nested)return nested;}}return null;}
 function loadMenuA(m,id){owner(m);return templates.has(id)?instantiate(templates.get(id)):null;}
 function getSubMenu(handle,index){const m=menus.get(handle);return m?.rows[index]?.children??null;}
 function destroyMenu(handle){const m=menus.get(handle);if(!m)return false;for(const row of m.rows)if(row.children)destroyMenu(row.children);menus.delete(handle);return true;}
 const ansi=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array)||value.indexOf(0)<0)fail('terminated ANSI menu text');return String.fromCharCode(...value.subarray(0,value.indexOf(0)));};
 function modifyMenuA(handle,position,flags,id,text){if(!menus.has(handle))return false;if(flags!==0&&flags!==0x400)fail('string menu replacement by command or position');const row=flags&0x400?menu(handle).rows[position]:find(handle,position);if(!row)return false;if(row.children)fail('recovered popup replacement ownership');row.flags=0;row.type=0;row.state=0;row.id=id;row.text=ansi(text);return true;}
 function loadAcceleratorsA(m,id){owner(m);if(id!==125)return null;return acceleratorHandle??=Object.freeze({});}
 function acceleratorEntries(handle){if(!acceleratorHandle||handle!==acceleratorHandle)fail('owned accelerator table');return accelerators.slice();}
 let ownerDrawText=null;
 function bindOwnerDrawMenuText(resolver){if(typeof resolver!=='function')fail('owner-draw text reader');ownerDrawText=resolver;}
 function menuItems(handle){return menu(handle).rows.map(row=>{let text=row.text;if(row.type&0x100){if(!ownerDrawText)fail('owner-draw text reader');text=ownerDrawText(row.itemData);if(text?.then||typeof text!=='string')fail('synchronous owner-draw ANSI label');}return Object.freeze({...row,text,flags:row.type|row.state|(row.children?16:0)});});}
 function info(raw){const heap=nativeRuntimeMemoryFor(raw),bytes=heap?heap.bytes(raw):raw;if(!(bytes instanceof Uint8Array)||bytes.length<44)fail('44-byte MENUITEMINFOA');const d=new DataView(bytes.buffer,bytes.byteOffset,44);if(d.getUint32(0,true)!==44)fail('MENUITEMINFOA.cbSize44');return{heap,bytes,d,mask:d.getUint32(4,true),ptr:o=>heap?heap.readPointer(raw,o):d.getUint32(o,true),put:(o,v)=>{if(heap)heap.writePointer(raw,o,v);else if(typeof v==='number')d.setUint32(o,v,true);else fail('shared menu pointer storage');}};}
 const locate=(handle,item,byPosition)=>byPosition?menu(handle).rows[item]:find(handle,item);
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enablemenuitem
 function enableMenuItem(handle,item,flags){if(!menus.has(handle))return -1;if(!Number.isInteger(flags)||(flags&~0x403)!==0)fail('menu enable state by command or position');const row=locate(handle,item,Boolean(flags&0x400));if(!row)return -1;const previous=row.state&3;row.state=(row.state&~3)|(flags&3);row.flags=row.type|row.state|(row.children?16:0);return previous;}
 function getMenuItemInfoA(handle,item,byPosition,raw){if(!menus.has(handle))return 0;const row=locate(handle,item,byPosition);if(!row)return 0;const m=info(raw),{d,mask}=m;
  if(mask&1)d.setUint32(12,row.state,true);if(mask&2)d.setUint32(16,row.id??0,true);if(mask&4)m.put(20,row.children);if(mask&8){m.put(24,row.checkedBitmap);m.put(28,row.uncheckedBitmap);}if(mask&32)d.setUint32(32,row.itemData>>>0,true);
  if(mask&16){d.setUint32(8,row.type,true);const pointer=m.ptr(36),capacity=d.getUint32(40,true);if(pointer&&!(row.type&0x900)){const target=m.heap?m.heap.bytes(pointer):pointer;if(!(target instanceof Uint8Array)||target.length<capacity)fail('bounded menu string output');const count=Math.max(0,Math.min(row.text.length,capacity-1));for(let i=0;i<count;i++)target[i]=row.text.charCodeAt(i);if(capacity)target[count]=0;d.setUint32(40,count,true);}else d.setUint32(40,row.text.length,true);}
  return 1;
 }
 function update(row,m){const{d,mask}=m;if(mask&1)row.state=d.getUint32(12,true);if(mask&2)row.id=d.getUint32(16,true);if(mask&4){const child=m.ptr(20);if(child!==null&&child!==0)menu(child);row.children=child||null;}if(mask&8){row.checkedBitmap=m.ptr(24);row.uncheckedBitmap=m.ptr(28);}if(mask&32)row.itemData=d.getUint32(32,true);if(mask&16){row.type=d.getUint32(8,true);if(!(row.type&0x900)){const pointer=m.ptr(36);row.text=pointer?ansi(m.heap?m.heap.bytes(pointer):pointer):'';}}row.flags=row.type|row.state|(row.children?16:0);}
 function setMenuItemInfoA(handle,item,byPosition,raw){if(!menus.has(handle))return 0;const row=locate(handle,item,byPosition);if(!row)return 0;update(row,info(raw));return 1;}
 function insertMenuItemA(handle,item,byPosition,raw){if(!menus.has(handle))return 0;const rows=menu(handle).rows;let index=byPosition?item:rows.findIndex(row=>row.id===item);if(index<0||index>rows.length)index=rows.length;const row={id:0,text:'',type:0,state:0,flags:0,children:null,checkedBitmap:null,uncheckedBitmap:null,itemData:0};update(row,info(raw));rows.splice(index,0,row);return 1;}
 function createMenu(){return instantiate([]);}

 function resourceBytes(m,type,id){owner(m);return resources.get(`${type}/${id}`)?.slice()??null;}
 // v3 dialog/bitmap rows are served through FindResource/LoadResource/LockResource.
 const dialogRows=NATIVE_APPLICATION_UI_INVENTORY.slice(4).filter(r=>resources.has(`${r.kind}/${r.name}`)),handles=new Map(),handleKeys=new Map(),leases=new Map(),locked=new Map();
 for(const row of dialogRows){const handle=Object.freeze({});handles.set(`${row.kind}/${row.name}`,handle);handleKeys.set(handle,`${row.kind}/${row.name}`);}
 const key=h=>handleKeys.get(h)??fail('owned UI resource');
 const resourceSource=Object.freeze({resources:dialogRows,hostServices:{findResource(m,id,type){owner(m);return handles.get(`${type}/${id}`)??null;},sizeofResource(m,h){owner(m);return resources.get(key(h)).length;},loadResource(m,h){owner(m);const lease=Object.freeze({});leases.set(lease,key(h));return lease;},lockResource(lease){const k=leases.get(lease);if(!k)fail('live UI resource lease');if(!memory)fail('shared UI resource memory');if(!locked.has(k))locked.set(k,memory.registerStaticStorage(resources.get(k).slice()));return locked.get(k);},freeResource(lease){if(!leases.delete(lease))fail('live UI resource lease');return true;}}});
 return{module,resourceSource,hostServices:{loadMenuA,getSubMenu,destroyMenu,modifyMenuA,enableMenuItem,loadAcceleratorsA,createMenu,createPopupMenu:createMenu,getMenuItemInfoA,setMenuItemInfoA,insertMenuItemA},bindOwnerDrawMenuText,menuItems,acceleratorEntries,resourceBytes,diagnostics:()=>({menus:menus.size})};
}
export async function loadNativeApplicationUiResources({module,fetchImpl=globalThis.fetch,signal}={}){const response=await fetchImpl('/api/native-application-ui-sources',{signal});if(!response.ok)throw Error('Native application UI request failed.');return createNativeApplicationUiResources({module,payload:await response.json()});}

