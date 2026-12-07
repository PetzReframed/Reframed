import {stageNativeApplicationByteRows} from './native-application-loader.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_TOY_COLOR_COUNT} from './native-toy-color-menu.js';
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
 {kind:'4',name:'206',offset:8342888,size:916,sha256:'8feb58d928810cf8c46bb2774dc622fe07b3aa580767e20121cafa3465135733'},
 {kind:'4',name:'205',offset:8342472,size:190,sha256:'a152437d94e54d3eec098337a505d564aef53f7ddbbd339836dfc4b74cf8c807'},
 // v12: Petz Profile 183 (415650/4140d0), import confirmation 167 (4c5980), Rename 160, Return 161/162, Spay/Neuter 184/185 and Help-not-available 172.
 {kind:'5',name:'160',offset:8292088,size:630,sha256:'0d56f1eb2c5e820d42beab8e41b6148c22a4b04f6560bc4f0342ee2c838dcb77'},
 {kind:'5',name:'161',offset:8292720,size:316,sha256:'cebe977e883e3596c476b9aa4a6f9b72364479a63c536d5552cbbfbc6294f55c'},
 {kind:'5',name:'162',offset:8293040,size:442,sha256:'7f73edb76602f7281d90511b3a0305e5df72d603ef58e73521ea65fb91519bfa'},
 {kind:'5',name:'167',offset:8298768,size:1076,sha256:'bd3df07f66123a7a0599fced0712d094d099d766309cfa086944918f9507eb63'},
 {kind:'5',name:'172',offset:8287136,size:236,sha256:'d199b9a1a701054564f9cf1d2c56bedda6b5109ef892f65d9694307890b6935e'},
 {kind:'5',name:'183',offset:8300024,size:804,sha256:'e8a92b3c1bb098db37806bdb67e27d1dc4ac53a9fa8853df8cea4acdccb20eb6'},
 {kind:'5',name:'184',offset:8301552,size:434,sha256:'b7f8998cf2760ec741caee9f752e3e118ae591fbc1141b7c471f52b4c01a8035'},
 {kind:'5',name:'185',offset:8301992,size:416,sha256:'e8bda30d6e377f490552c964af829da2daccd9c88ee718503256f740799d3546'},
 // v13: the Happy Pet Certificate (40a750, procedure 40a480): dialog 235 and its bitmap 237.
 {kind:'5',name:'235',offset:8330216,size:154,sha256:'3ca0e3a84c139effcca0cde8cb0c8652d0e688891d99bb31b74e173d627dfd6f'},
 {kind:'2',name:'237',offset:7435784,size:773866,sha256:'c077503b4622c317395dd8061bf3f369346651dfa11b32530e0d6db7e91fc527'},
 // v14: the other Editor outline popups (+3cb0 for +304 10002340): ledge 200, mousehole 202, below-horizon area 204, interaction 207, path 220.
 {kind:'4',name:'200',offset:8342664,size:104,sha256:'09f356a49c5bd8985a2f1f465b321d9213a2e79926b77a4bd1038acfa4864c0b'},
 {kind:'4',name:'202',offset:8342768,size:120,sha256:'8dad965fa12ae026687b18def77523e3f6650b6b1fb6ddb47712bd2a69a610b9'},
 {kind:'4',name:'204',offset:8341984,size:486,sha256:'2f2eff1ab358f370be6a04cd844fcf522d481a79978101294010a2d99529da8c'},
 {kind:'4',name:'207',offset:8343808,size:554,sha256:'2b8cd6247d8e500cb9d667282afc32a217f3487a8326c406500fde815b905a10'},
 {kind:'4',name:'220',offset:8344368,size:626,sha256:'39950ff92751c2e32a24f8c0ac75529b44c6b1a1c218f25fad4d7bf39dd134da'},
 // v15: the Family Tree window's (4137b0) picture of an ancestor outside the roster, bitmap 509.
 {kind:'2',name:'509',offset:4483608,size:9702,sha256:'56e3bc4014a75d9dfaa5f698ba6803d0e5847ba29227c19d0bfff2b6d61801cc'},
 // v16: File > Import From (4c4ed0): choice 168, Progress 169, Petz II confirmation 171, wait 178, user name 189 and Petz 3 confirmation 192.
 {kind:'5',name:'168',offset:8294920,size:1424,sha256:'2ce218ea7f3bbf9403ba9124af6dd580ca6da502dca01b7e04f027479e12d175'},
 {kind:'5',name:'169',offset:8296344,size:224,sha256:'9668b3abdfec2e943f99a6aa01fe8791985610eb5ea0fa242e85d7cb58d07eaf'},
 {kind:'5',name:'171',offset:8296968,size:1100,sha256:'b07c894f06752a97831c5b8675787122f53ed2c346c71fd5cea2ec9ceb8cfdfe'},
 {kind:'5',name:'178',offset:8299848,size:172,sha256:'a36ef1ef258e2a5900cb7c1b89f757da9dfd7e50e4975812fbd9ac12130c3b41'},
 {kind:'5',name:'189',offset:8278216,size:486,sha256:'8aa6a4ca96aab409f4e15775d505ac6ec8d53afec2590f1844d01728ea3fbd45'},
 {kind:'5',name:'192',offset:8298072,size:696,sha256:'45b0344bed1d215371879b9765766fc71742282d8ed3101c77511607c1e5687b'},
 // v17: Petz Photo (418900): dialog 135 (417d50), its camera bitmap 234 and the Postcards dialog 225 (417010).
 {kind:'5',name:'135',offset:8287576,size:738,sha256:'1d269dab06f4c2dbd68be3adb106a046491e377aac928a7f63d2c773b0c64e85'},
 {kind:'2',name:'234',offset:7430360,size:5418,sha256:'9f6df79c45d15000c8b32fe51885ea75dbe07178c126706fae6af4df9ed16adc'},
 {kind:'5',name:'225',offset:8329632,size:578,sha256:'95a94ac5d5887cd56b39b8a49b7103d010be159437efa0c46263b83b54100afe'},
 // v18: the Postcards dialog 225 (417010): its four 432 by 306 pictures 230, 229, 227, 228 (LoadBitmapA) and the corner bitmap 233 (43d350).
 {kind:'2',name:'227',offset:5838440,size:396618,sha256:'ce9dbe5f05cd1f3c122bff54fd2d31065755c6b1b28c30061b36a511ebe8e4f8'},
 {kind:'2',name:'228',offset:6235064,size:396618,sha256:'7dd0b47f2a437025d2cfb388bd64ffa573b542038018f8d48d150714544e17c8'},
 {kind:'2',name:'229',offset:6631688,size:396618,sha256:'920011be3674bf42813fc670334ccc4a5aa2031499ae963f0b5d914fdccb1de9'},
 {kind:'2',name:'230',offset:7028312,size:396618,sha256:'a9e74c5b0561f966ab627e725087210cd37616187b4aab92d9eadb89f42747fe'},
 {kind:'2',name:'233',offset:7424936,size:5418,sha256:'e356084e35e7398e6ee77c0baea24a72caa6ebe037bdb7b30d2abdcfe462c3c6'},
 // v19: the Editor's Specify... colour dialog 221 (GetRGBDialogProc 10007750) and Add / Remove Sounds dialog 208 (AddRemoveDlgProc 10012300).
 {kind:'5',name:'221',offset:8329096,size:532,sha256:'468ff8d9f7d94dfb0f4f45b1f0af865c1e0242b31f3850c42bb7b410712c2f45'},
 {kind:'5',name:'208',offset:8325656,size:212,sha256:'9a9c5e794574590d26f76814106788ecdd126a34d6021abbff980aeb41572ab0'},
 // v20: the Editor's modeless slider dialog 224 (CreateDialogParamA 0xe0 from WM_MENUSELECT 100159c0, procedure 10017250).
 {kind:'5',name:'224',offset:8328568,size:236,sha256:'71d4b9e143e6658c67b71353afc83a9b7f3cfc863e6e4e6f50826e05c1ce16b3'},
 // v21: the Editor Browse hook's child dialog 250 (0xfa, GetOpenFileNameA OFN_ENABLETEMPLATE from 10013cb0, hook 100170c0).
 {kind:'5',name:'250',offset:8307536,size:432,sha256:'10c92d1fb1acb1f005c46c18943b33b8906ed10778ff9fefd0750103308cd01b'},
 // More Home/Travel/Custom Scenes: dialog 215 (410f00, procedure 410410).
 {kind:'5',name:'215',offset:8328880,size:212,sha256:'02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec'},
 // v23: the Dogz 1.0 / Catz 1.0 import's duplicate-name dialog 170 (DialogBoxParamA 0xaa from 4c5ea0, procedure 4c57d0).
 {kind:'5',name:'170',offset:8296568,size:396,sha256:'4ceafea688f58608a362ec4e61d905476d5ef7d3dabc73ebd3f86e1971d6901f'},
 // v24: Web > Go To www.petz.com's Confirm Web Connection dialog 175 (DialogBoxParamA 0xaf from 40cd80, procedure 40cc50).
 {kind:'5',name:'175',offset:8293488,size:658,sha256:'528ebcdefd3ce541a1dbab99f253282939a379f5390ed3dd87abf4d6d9a7e6ae'},
 // v25: Editor Save naming dialogs (100173b0 -> 10010430).
 {kind:'5',name:'209',offset:8325872,size:332,sha256:'2d01575823a359d8c8a99a27516f5625dd5cc4c7b2450dcf371c992a7f340acb'},
 {kind:'5',name:'302',offset:8326208,size:424,sha256:'911e06564465a5780112c3d163f029b2339d16d8b6963d16ac746c6504dad69d'}
].map(Object.freeze));
const UI_FORMAT_COUNTS=Object.freeze({'petz-native-application-ui-v1':3,'petz-native-application-ui-v2':4,'petz-native-application-ui-v3':8,'petz-native-application-ui-v4':9,'petz-native-application-ui-v5':11,'petz-native-application-ui-v6':13,'petz-native-application-ui-v7':14,'petz-native-application-ui-v8':16,'petz-native-application-ui-v9':18,'petz-native-application-ui-v10':40,'petz-native-application-ui-v11':41,'petz-native-application-ui-v12':49,'petz-native-application-ui-v13':51,'petz-native-application-ui-v14':56,'petz-native-application-ui-v15':57,'petz-native-application-ui-v16':63,'petz-native-application-ui-v17':66,'petz-native-application-ui-v18':71,'petz-native-application-ui-v19':73,'petz-native-application-ui-v20':74,'petz-native-application-ui-v21':75,'petz-native-application-ui-v22':76,'petz-native-application-ui-v23':77,'petz-native-application-ui-v24':78,'petz-native-application-ui-v25':80});
export async function createNativeApplicationUiResources({payload,module,memory=null,onOwnedPacketReady=null,payloadOwned=false}){
 const fail=detail=>{throw Error(`Native application UI requires ${detail}.`);};
 if(!module||!UI_FORMAT_COUNTS[payload?.format]||payload.source!=='Petz 5.exe'||payload.sourceSha256!=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'||payload.resources?.length!==UI_FORMAT_COUNTS[payload.format])fail('verified original resources and application module');
 const resources=new Map(),staged=stageNativeApplicationByteRows(onOwnedPacketReady);
// A row's encoded is the bundle's bytes (a Uint8Array from a byte file, server/petz/native_application_bundle.py BYTE_KEYS) or canonical base64 text.
 const inventory=NATIVE_APPLICATION_UI_INVENTORY.slice(0,UI_FORMAT_COUNTS[payload.format]);
 // The builder emits the pinned, unique identities in inventory order.
 // Only an exclusively owned packet can retain that proof across digests.
 const ordered=payloadOwned===true&&inventory.every((expected,i)=>{
  const row=payload.resources[i];
  return row?.kind===expected.kind&&row.name===expected.name;
 });
 for(let i=0;i<inventory.length;i++){
  const expected=inventory[i];let row;
  if(ordered)row=payload.resources[i];
  else{
   const matches=payload.resources.filter(r=>r.kind===expected.kind&&r.name===expected.name);
   if(matches.length!==1)fail('unique resource graph');
   row=matches[0];
  }
  for(const key of Object.keys(expected))if(row[key]!==expected[key])fail('pinned resource metadata');
  const sent=row.encoded instanceof Uint8Array;
  if(row.language!=='1033'||row.path!==row.name||!sent&&(typeof row.encoded!=='string'||row.encoded.length!==Math.ceil(row.size/3)*4))fail('canonical resource encoding');
  const raw=sent?row.encoded:null;
  const text=sent?null:atob(row.encoded),bytes=sent?(staged?staged.snapshot(row,raw):raw.slice()):Uint8Array.from(text,c=>c.charCodeAt(0));
  if(!sent&&btoa(text)!==row.encoded||bytes.length!==row.size)fail('complete resource bytes');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==row.sha256)fail('pinned resource digest');
  resources.set(`${row.kind}/${row.name}`,bytes);
 }
 function parseMenu(menuBytes){const d=new DataView(menuBytes.buffer,menuBytes.byteOffset,menuBytes.length);let position=4;
  const word=()=>{if(position+2>menuBytes.length)fail('complete menu template');const n=d.getUint16(position,true);position+=2;return n;};
  if(d.getUint16(0,true)!==0||d.getUint16(2,true)!==0)fail('standard menu template');
  function parse(){const items=[];while(true){const flags=word(),id=flags&16?null:word();let text='',n;while((n=word())!==0)text+=String.fromCharCode(n);items.push({flags:flags&~128,id,text,children:flags&16?parse():null});if(flags&128)return items;}}
  const template=parse();if(position!==menuBytes.length)fail('exact menu resource extent');return template;
 }
 const templates=new Map();for(const id of[120,122,200,202,204,205,206,207,220]){const bytes=resources.get(`4/${id}`);if(bytes)templates.set(id,parseMenu(bytes));}
 const acceleratorBytes=resources.get('9/125'),ad=new DataView(acceleratorBytes.buffer),accelerators=[];for(let at=0;at<acceleratorBytes.length;at+=8){const flags=ad.getUint16(at,true);if(Boolean(flags&128)!==(at+8===acceleratorBytes.length)||ad.getUint16(at+6,true)!==0)fail('complete original accelerator table');accelerators.push(Object.freeze({flags:flags&127,key:ad.getUint16(at+2,true),command:ad.getUint16(at+4,true)}));}
 const menus=new Map(),menuOrigins=new WeakMap();let acceleratorHandle=null;
 const owner=m=>{if(m!==module)fail('original application module');};
 function instantiate(items,parent=null,resourceId=null,path=[],root=null){const handle=Object.freeze({}),rows=[];root??=handle;menus.set(handle,{rows,parent});for(const [index,item]of items.entries()){const itemPath=[...path,index],row={...item,type:(item.flags&~0x9b)|(!item.children&&item.id===0&&item.text===''?0x800:0),state:item.flags&0xb,checkedBitmap:null,uncheckedBitmap:null,itemData:0,children:item.children?instantiate(item.children,handle,resourceId,itemPath,root):null};rows.push(row);if(resourceId!==null)menuOrigins.set(row,Object.freeze({module,root,resourceType:4,id:resourceId,path:Object.freeze(itemPath),commandId:item.id,original:item.text,popup:Boolean(item.children)}));}return handle;}
 function menu(handle){const m=menus.get(handle);if(!m)fail('live owned menu');return m;}
 function find(handle,id){for(const row of menu(handle).rows){if(row.id===id)return row;if(row.children){const nested=find(row.children,id);if(nested)return nested;}}return null;}
 function loadMenuA(m,id){owner(m);return templates.has(id)?instantiate(templates.get(id),null,id):null;}
 // Presentation provenance only; menu snapshots and native string readbacks stay literal.
 function menuItemResource(handle,index){const row=menu(handle).rows[index];return row?menuOrigins.get(row)??null:null;}
 function getSubMenu(handle,index){const m=menus.get(handle);return m?.rows[index]?.children??null;}
 function destroyMenu(handle){const m=menus.get(handle);if(!m)return false;for(const row of m.rows)if(row.children)destroyMenu(row.children);menus.delete(handle);return true;}
 const ansi=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array)||value.indexOf(0)<0)fail('terminated ANSI menu text');return String.fromCharCode(...value.subarray(0,value.indexOf(0)));};
 function modifyMenuA(handle,position,flags,id,text){if(!menus.has(handle))return false;if(flags!==0&&flags!==0x400)fail('string menu replacement by command or position');const row=flags&0x400?menu(handle).rows[position]:find(handle,position);if(!row)return false;if(row.children)fail('recovered popup replacement ownership');row.flags=0;row.type=0;row.state=0;row.id=id;row.text=ansi(text);menuOrigins.delete(row);return true;}
 function loadAcceleratorsA(m,id){owner(m);if(id!==125)return null;return acceleratorHandle??=Object.freeze({});}
 function acceleratorEntries(handle){if(!acceleratorHandle||handle!==acceleratorHandle)fail('owned accelerator table');return accelerators.slice();}
 let ownerDrawText=null;
 function bindOwnerDrawMenuText(resolver){if(typeof resolver!=='function')fail('owner-draw text reader');ownerDrawText=resolver;}
 function menuItems(handle){return menu(handle).rows.map(row=>{let text=row.text;const paintColor=(row.type&0x100)&&row.id>=100&&row.id<100+NATIVE_TOY_COLOR_COUNT?row.id-100:null;if(paintColor!==null)text=`Colour ${paintColor+1}`;else if(row.type&0x100){if(!ownerDrawText)fail('owner-draw text reader');text=ownerDrawText(row.itemData);if(text?.then||typeof text!=='string')fail('synchronous owner-draw ANSI label');}return Object.freeze({...row,text,...(paintColor===null?{}:{paintColor}),flags:row.type|row.state|(row.children?16:0)});});}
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
 function setMenuItemInfoA(handle,item,byPosition,raw){if(!menus.has(handle))return 0;const row=locate(handle,item,byPosition);if(!row)return 0;const fields=info(raw);update(row,fields);if(fields.mask&0x16)menuOrigins.delete(row);return 1;}
 // RemoveMenu: the row leaves the menu; a submenu handle is not destroyed.
 // MF_BYCOMMAND also searches the submenus, row by row (the interaction popup 10008690 removes Play Animation Once from Show Bitmap).
 function removeMenu(handle,item,flags){if(!menus.has(handle))return 0;const rows=menu(handle).rows;if(flags&0x400){if(item<0||item>=rows.length)return 0;rows.splice(item,1);return 1;}
  for(let i=0;i<rows.length;i++){if(rows[i].id===item){rows.splice(i,1);return 1;}if(rows[i].children&&removeMenu(rows[i].children,item,flags))return 1;}return 0;}
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getmenuitemid
 // The command id by position; -1 for a submenu row or a position past the end.
 function getMenuItemID(handle,position){if(!menus.has(handle))return -1;const row=menu(handle).rows[position];return !row||row.children?-1:row.id;}
 function getMenuItemCount(handle){return menus.has(handle)?menu(handle).rows.length:-1;}
 function insertMenuItemA(handle,item,byPosition,raw){if(!menus.has(handle))return 0;const rows=menu(handle).rows;let index=byPosition?item:rows.findIndex(row=>row.id===item);if(index<0||index>rows.length)index=rows.length;const row={id:0,text:'',type:0,state:0,flags:0,children:null,checkedBitmap:null,uncheckedBitmap:null,itemData:0};update(row,info(raw));rows.splice(index,0,row);return 1;}
 function createMenu(){return instantiate([]);}

 function resourceBytes(m,type,id){owner(m);return resources.get(`${type}/${id}`)?.slice()??null;}
 // v3 dialog/bitmap rows are served through FindResource/LoadResource/LockResource.
 const dialogRows=NATIVE_APPLICATION_UI_INVENTORY.slice(4).filter(r=>resources.has(`${r.kind}/${r.name}`)),handles=new Map(),handleKeys=new Map(),leases=new Map(),locked=new Map();
 for(const row of dialogRows){const handle=Object.freeze({});handles.set(`${row.kind}/${row.name}`,handle);handleKeys.set(handle,`${row.kind}/${row.name}`);}
 const key=h=>handleKeys.get(h)??fail('owned UI resource');
 const resourceSource=Object.freeze({resources:dialogRows,hostServices:{findResource(m,id,type){owner(m);return handles.get(`${type}/${id}`)??null;},sizeofResource(m,h){owner(m);return resources.get(key(h)).length;},loadResource(m,h){owner(m);const lease=Object.freeze({});leases.set(lease,key(h));return lease;},lockResource(lease){const k=leases.get(lease);if(!k)fail('live UI resource lease');if(!memory)fail('shared UI resource memory');if(!locked.has(k))locked.set(k,memory.registerStaticStorage(resources.get(k).slice()));return locked.get(k);},freeResource(lease){if(!leases.delete(lease))fail('live UI resource lease');return true;}}});
 staged?.validated();
 return{module,resourceSource,hostServices:{loadMenuA,getSubMenu,destroyMenu,modifyMenuA,enableMenuItem,checkMenuItem,loadAcceleratorsA,createMenu,createPopupMenu:createMenu,getMenuItemInfoA,setMenuItemInfoA,insertMenuItemA,removeMenu,getMenuItemID,getMenuItemCount},bindOwnerDrawMenuText,menuItems,menuItemResource,acceleratorEntries,resourceBytes,diagnostics:()=>({menus:menus.size})};
}
export async function loadNativeApplicationUiResources({module,fetchImpl=globalThis.fetch,signal}={}){const response=await fetchImpl('/api/native-application-ui-sources',{signal});if(!response.ok)throw Error('Native application UI request failed.');return createNativeApplicationUiResources({module,payload:await response.json()});}

