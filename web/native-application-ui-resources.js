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
 {kind:'5',name:'190',offset:8273136,size:296,sha256:'4140ab05dc0a71d30f588fde23020c6aa433f993a605e9421d39250585266b81'},
 // v7: Runaway pet notification 180 (415900/4157b0).
 {kind:'5',name:'180',offset:8290264,size:1172,sha256:'65cefac316b2ff19a50fa442b44a3e639187a7de1d175864c80ca87f251cfdb7'},
 // v8: Birth announcement and litter naming 188 (4129f0/411a30).
 {kind:'5',name:'188',offset:8302408,size:562,sha256:'b5f96b42252edd2d2a76042c1b3f75fcdbaf0480b40744223363672ac6058e0c'},
 {kind:'2',name:'510',offset:4493312,size:773866,sha256:'d0545ae4f728ee391c062995ddb05808a6367540e28b685d85740bf2c6a50097'},
 // v9: Independent offspring and duplicate-name dialogs (411770/4112f0).
 {kind:'5',name:'186',offset:8302976,size:466,sha256:'06936bff21f3a940ff48de5a09252c167c8d34cc1b1ca5014226bd87cf0d0557'},
 {kind:'5',name:'187',offset:8303448,size:886,sha256:'9da946e5a504d0804b5cf34447583920a486fffafc2668cc5d6acf134cbb72a5'},
 // v10: Original Editor pages252..272 share menu206; dialog273 is absent.
 {kind:'5',name:'252',offset:8304768,size:1164,sha256:'5c80689b0371c5b5d2e211d1233552802d342295d9e3458b8abf401658d911ae'},
 {kind:'5',name:'253',offset:8306824,size:710,sha256:'edd3d085f4d973ab8b0a49d609741dd96d31c81cdd328ff8989a84c58e4c110d'},
 {kind:'5',name:'254',offset:8305936,size:886,sha256:'c04b78be235a69e1268be3e4d4877eeabfb6f9cd5295336d6e4b5fec60ad69f6'},
 {kind:'5',name:'255',offset:8307968,size:1190,sha256:'fc5acf086bf27e53f664e11aa06d037224a5493cabb86ecc6a034d56248e89a1'},
 {kind:'5',name:'256',offset:8310384,size:1588,sha256:'88af648834a41c2838cae9c8a70185d547d283f3d68494179ee9d35cb09048f8'},
 {kind:'5',name:'257',offset:8311976,size:1000,sha256:'c73c6ac3f9a7da99717b12d50c93cbc9bc55f1aa7560b3e47efea308cc811b7b'},
 {kind:'5',name:'258',offset:8312976,size:668,sha256:'f1c914870a34150afdaa1bc4b665834eb1bca3994b0d3b0ca4529416a5a94ab3'},
 {kind:'5',name:'259',offset:8313648,size:1154,sha256:'11742546558540af5d27ea47c1769f99fdcf6d3029c5803a4658139e9688a5d6'},
 {kind:'5',name:'260',offset:8314808,size:720,sha256:'fea279299db3bb75b629fa85d0d8a90f39f6edbbbb6aeb2574d4946e7d6fdbd4'},
 {kind:'5',name:'261',offset:8315528,size:724,sha256:'8abea0c003adf94b8164be837356ee1cbac4208b1f59616156444c1bdfc964a6'},
 {kind:'5',name:'262',offset:8316256,size:666,sha256:'c7a1828da5806ad75ffaa94fa60c285ff71011a50465b3f5e725c0c361d514b0'},
 {kind:'5',name:'263',offset:8316928,size:998,sha256:'390ea8822482b51901d8a6731eebc75455594c4ebed97d2208bba9d409449b36'},
 {kind:'5',name:'264',offset:8317928,size:1100,sha256:'15709ca3fcabb36e0e815be513b43869e6a1d359972c0134d5e79ba746f5f828'},
 {kind:'5',name:'265',offset:8319032,size:1054,sha256:'f54f9a2ad83d19d82da661afd7862aae5655e80fef5b5abffcafba553e970e94'},
 {kind:'5',name:'266',offset:8327712,size:856,sha256:'f2a8f144daf8810b67cca4c9d3b8a2c837a1367f1ee172dce36683f3a90e269a'},
 {kind:'5',name:'267',offset:8320088,size:732,sha256:'eb62b8ad604613edb1e75758361911adf7f1ab3f9791af09883acf2fb14e191f'},
 {kind:'5',name:'268',offset:8320824,size:1432,sha256:'15dff86edc1ae57a0ec2f16fa795cfe7fcd5ab530b379562e155dc7e029fa599'},
 {kind:'5',name:'269',offset:8322256,size:1030,sha256:'e6aec0e3c69c863e37279b6c700d7c2a8ea8db1f88073794011e2562c7ee2f49'},
 {kind:'5',name:'270',offset:8323288,size:708,sha256:'47d95855bd2b33895312a2f3ea8256d1e6948e55a7fb10897f87dc0ec36d8947'},
 {kind:'5',name:'271',offset:8324000,size:448,sha256:'a7209dc293992188f1b6ea8bc77aa2d7d9cb48f5100aa80e8bdbc1eccb958a1f'},
 {kind:'5',name:'272',offset:8324448,size:930,sha256:'c972028f8b9c7f2b1db81c32e0524767f8f0945ef33edd3609308c56dfd2108c'},
 {kind:'4',name:'206',offset:8342888,size:916,sha256:'8feb58d928810cf8c46bb2774dc622fe07b3aa580767e20121cafa3465135733'}
].map(Object.freeze));
const UI_FORMAT_COUNTS=Object.freeze({'petz-native-application-ui-v1':3,'petz-native-application-ui-v2':4,'petz-native-application-ui-v3':8,'petz-native-application-ui-v4':9,'petz-native-application-ui-v5':11,'petz-native-application-ui-v6':13,'petz-native-application-ui-v7':14,'petz-native-application-ui-v8':16,'petz-native-application-ui-v9':18,'petz-native-application-ui-v10':40});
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
 const templates=new Map();for(const id of[120,122,206]){const bytes=resources.get(`4/${id}`);if(bytes)templates.set(id,parseMenu(bytes));}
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
 function menuItems(handle){return menu(handle).rows.map(row=>{let text=row.text;const paintColor=(row.type&0x100)&&row.id>=100&&row.id<114?row.id-100:null;if(paintColor!==null)text=`Colour ${paintColor+1}`;else if(row.type&0x100){if(!ownerDrawText)fail('owner-draw text reader');text=ownerDrawText(row.itemData);if(text?.then||typeof text!=='string')fail('synchronous owner-draw ANSI label');}return Object.freeze({...row,text,...(paintColor===null?{}:{paintColor}),flags:row.type|row.state|(row.children?16:0)});});}
 function info(raw){const heap=nativeRuntimeMemoryFor(raw),bytes=heap?heap.bytes(raw):raw;if(!(bytes instanceof Uint8Array)||bytes.length<44)fail('44-byte MENUITEMINFOA');const d=new DataView(bytes.buffer,bytes.byteOffset,44);if(d.getUint32(0,true)!==44)fail('MENUITEMINFOA.cbSize44');return{heap,bytes,d,mask:d.getUint32(4,true),ptr:o=>heap?heap.readPointer(raw,o):d.getUint32(o,true),put:(o,v)=>{if(heap)heap.writePointer(raw,o,v);else if(typeof v==='number')d.setUint32(o,v,true);else fail('shared menu pointer storage');}};}
 const locate=(handle,item,byPosition)=>byPosition?menu(handle).rows[item]:find(handle,item);
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enablemenuitem
 function enableMenuItem(handle,item,flags){if(!menus.has(handle))return -1;if(!Number.isInteger(flags)||(flags&~0x403)!==0)fail('menu enable state by command or position');const row=locate(handle,item,Boolean(flags&0x400));if(!row)return -1;const previous=row.state&3;row.state=(row.state&~3)|(flags&3);row.flags=row.type|row.state|(row.children?16:0);return previous;}
 function checkMenuItem(handle,item,flags){if(!menus.has(handle))return -1;if(!Number.isInteger(flags)||(flags&~0x408)!==0)fail('menu check state by command or position');const row=locate(handle,item,Boolean(flags&0x400));if(!row)return -1;const previous=row.state&8;row.state=(row.state&~8)|(flags&8);row.flags=row.type|row.state|(row.children?16:0);return previous;}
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
 return{module,resourceSource,hostServices:{loadMenuA,getSubMenu,destroyMenu,modifyMenuA,enableMenuItem,checkMenuItem,loadAcceleratorsA,createMenu,createPopupMenu:createMenu,getMenuItemInfoA,setMenuItemInfoA,insertMenuItemA},bindOwnerDrawMenuText,menuItems,acceleratorEntries,resourceBytes,diagnostics:()=>({menus:menus.size})};
}
export async function loadNativeApplicationUiResources({module,fetchImpl=globalThis.fetch,signal}={}){const response=await fetchImpl('/api/native-application-ui-sources',{signal});if(!response.ok)throw Error('Native application UI request failed.');return createNativeApplicationUiResources({module,payload:await response.json()});}

