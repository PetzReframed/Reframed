import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserApplicationMenuPlatform,attachBrowserIdleFileMenu} from '../../web/shared/browser-application-menu-platform.js';
import {validateBrowserHelpMenu} from '../../web/petz/browser-help-content.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createNativeApplicationUiResources,NATIVE_APPLICATION_UI_INVENTORY} from '../../web/petz/native-application-ui-resources.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {desktopScreenSaverConfiguration,openDesktopScreenSaver} from '../../web/petz/desktop-screen-saver.js';
import {previewFrameResources,readScreenSaverSettings,screenSaverPresentation,startDesktopScreenSaver} from '../../web/petz/desktop-screen-saver-page.js';

test('Petz screen saver Settings commits only on OK and keeps mode-specific controls',async()=>{
 const rows=new Map(),assigned=[];
 const storage={getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};
 const view={localStorage:storage,location:{search:'?screensaver=settings',assign:path=>assigned.push(path)},addEventListener(){}};
 const mode={focus(){}},delay={},sound={},cancel={},help={};
 const form={elements:{mode,delay,sound,cancel,help},style:{}};
 const doc={createElement:()=>form,body:{replaceChildren(element){assert.equal(element,form);}}};
 assert.equal(await startDesktopScreenSaver(view,doc),'handled');
 assert.equal(mode.selectedIndex,0);assert.equal(delay.disabled,true);assert.equal(sound.disabled,false);
 mode.selectedIndex=1;mode.onchange();assert.equal(delay.disabled,false);assert.equal(sound.disabled,true);
 delay.value=300;cancel.onclick();assert.equal(rows.size,0);
 mode.selectedIndex=2;mode.onchange();assert.equal(sound.disabled,false);sound.checked=false;delay.value=-12;
 form.onsubmit({preventDefault(){}});
 assert.deepEqual(readScreenSaverSettings(storage),{mode:2,delay:1,sound:false,adopted:0});
 assert.deepEqual(assigned,['/__desktop/close','/__desktop/close']);
});

test('a Showcase crash report can be copied before Escape dismisses the saver',async()=>{
 const storage=new Map([['petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',
  JSON.stringify({values:[{name:'SSV NUM ADOPTED',type:3,bytes:[1]}]})]]);
 const listeners=new Map(),assigned=[];
 const view={localStorage:{getItem:key=>storage.get(key)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{search:'?screensaver=1',assign:path=>assigned.push(path)},addEventListener:(name,fn)=>listeners.set(name,fn)};
 const doc={querySelector:selector=>{assert.equal(selector,'dialog.petz-crash-dialog[open]');return {};}};
 assert.equal(await startDesktopScreenSaver(view,doc),'showcase');
 for(const type of ['pointerdown','pointermove','wheel','keydown'])listeners.get(type)({type,key:type==='keydown'?'Enter':undefined});
 assert.deepEqual(assigned,[]);
 listeners.get('keydown')({type:'keydown',key:'Escape',preventDefault(){},stopImmediatePropagation(){}});
 assert.deepEqual(assigned,['/__desktop/close']);
});

test('Petz screen saver reads eligible count from the game checkpoint and retains separate settings',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v),removeItem:key=>values.delete(key)};
 const key='petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00';
 const defaults=readScreenSaverSettings(storage);
 assert.deepEqual(defaults,{mode:0,delay:20,sound:true,adopted:0});
 assert.equal(screenSaverPresentation(defaults),'slides');
 const registry=JSON.stringify({version:1,values:[{name:'SSV NUM ADOPTED',type:3,bytes:[1,0,0,0]}]});
 storage.setItem('petz-native.application.v1:world-checkpoint.v1',JSON.stringify({version:1,entries:[[key,registry]]}));
 assert.equal(screenSaverPresentation(readScreenSaverSettings(storage)),'showcase');
 storage.setItem('petz-native.desktop.screensaver.v1',JSON.stringify({mode:2,delay:400,sound:false}));
 const random=readScreenSaverSettings(storage);
 assert.deepEqual(random,{mode:2,delay:300,sound:false,adopted:1});
 assert.equal(screenSaverPresentation(random,()=>0),'showcase');
 assert.equal(screenSaverPresentation(random,()=>0.9999),'slides');
 assert.equal(screenSaverPresentation({...random,adopted:0},()=>0),'slides');
 assert.deepEqual([0,9,10].map(previewFrameResources),[[3060,3040],[3069,3049],[3060,3040]]);
});
import {createUiAvailability} from '../../web/shared/ui-availability.js';

test('Petz screen saver commands require the Windows desktop host',()=>{
 for(const [view,enabled] of [[{},false],[{__REFRAMED_DESKTOP_PETZ__:true},false],[{__REFRAMED_WINDOWS_PETZ_SAVER__:true},true]]){
  const requests=[];view.location={assign:path=>requests.push(path)};
  const policy=createUiAvailability(desktopScreenSaverConfiguration({},view));
  for(const [id,action] of [[20001,'activate'],[20012,'options']]){
   assert.equal(policy.hidden('command.'+id),!enabled);
   assert.equal(openDesktopScreenSaver(view,action),enabled);
  }
  assert.equal(openDesktopScreenSaver(view,'unrecognized'),false);
  assert.deepEqual(requests,enabled?['/__desktop/screensaver/activate','/__desktop/screensaver/options']:[]);
  assert.equal(policy.hidden('menu.help.how_to_order'),true);
  assert.equal(createUiAvailability(desktopScreenSaverConfiguration({hidden:['command.20001']},view)).allowed('command.20001'),false);
 }
});

function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
function fixture(nativeMenuLoop=false,configuration={},editorFileMenu=false,attach={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){doc.fire('focusin',{target:this});}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};
 const menu={},help={},options={},file={},sub={},hwnd={},sent=[],rows=new Map([[menu,[{text:'Help',children:help,flags:0},{text:'Options',children:options,flags:0},{text:editorFileMenu?'Save':'File',children:file,flags:0}]],[file,[{text:editorFileMenu?'Save Now':'Exit',id:editorFileMenu?20054:9,flags:0}]],[help,[{text:'About...',id:1,flags:0}]],[options,[{text:'Nested',children:sub,flags:0}]],[sub,[{text:'Setting',id:2,flags:0}]]]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{...configuration,sendMessage:(...args)=>sent.push(args)}),binding=platform.attachMenu(menu,root,hwnd,{nativeMenuLoop,editorFileMenu,...attach});
 const panel=()=>root.children.find(e=>e.tag==='div'),open=()=>{root.children[0].fire('click');return panel();};
 return{doc,root,sent,binding,open,panel};
}

// Synthetic source-only packets exercise the real menu owner, not resource integrity.
// Mock only the digest boundary while constructing it; production validation stays intact.
async function menuResourceFixture(t){
 const items=[['&File',[[20001,'&Activate Screen Saver Now'],['Import From',[[20036,'Dogz 1.0...'],[20037,'Catz 1.0...'],[20038,'Petz II...'],[20039,'Petz 3...']]],[20114,'Select Skinz...'],[20003,'E&xit']]],['&Options',[[20010,'&General Options...'],[20012,'&Screen Saver Options...'],[0,''],[20014,'&Cleanup']]],['&Web',[[20044,'Go To Petz &Publisher'],[20047,'Go To Web &Fun Pack'],[20048,'Go To &www.petz.com']]],['&Help',[[20020,'&Help...'],[0,''],[20021,'How To &Order...'],[20022,'&Startup Screens...'],[0,''],[20025,'About A&rea...'],[20024,'&About...']]]];
 const a=[0,0,0,0],word=n=>a.push(n&255,n>>>8&255),text=s=>{for(const c of s)word(c.charCodeAt(0));word(0);};
 function encode(rows){for(const [index,[id,value]]of rows.entries()){const popup=Array.isArray(value);word((index===rows.length-1?128:0)|(popup?16:0));if(!popup)word(id);text(popup?id:value);if(popup)encode(value);}}
 encode(items);assert.equal(a.length,742);
 const buffers=[Uint8Array.from(a),new Uint8Array(96),new Uint8Array(1648)];buffers[1][88]=128;
 const payload={format:'petz-native-application-ui-v1',source:'Petz 5.exe',sourceSha256:'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab',resources:NATIVE_APPLICATION_UI_INVENTORY.slice(0,3).map((row,i)=>({...row,path:row.name,language:'1033',encoded:buffers[i]}))};
 const digest=t.mock.method(crypto.subtle,'digest',async(_algorithm,bytes)=>Buffer.from(payload.resources.find(row=>row.size===bytes.length).sha256,'hex'));let api;
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 try{api=await createNativeApplicationUiResources({module:{},payload,memory});}finally{digest.mock.restore();}
 const handle=api.hostServices.loadMenuA(api.module,120);return{api,handle,buffers,memory};
}
const menuMessages={'native.main.menu.120.popup.0':'Files <literal>','native.main.menu.120.popup.1':'Preferences','native.main.menu.120.popup.3':'Guidance','native.main.menu.120.command.20003':'Leave && return','native.main.menu.120.command.20010':'Settings','native.main.menu.120.command.20014':'Tidy up'};
test('native MENU120 provenance is scoped to live original rows and retires on native identity/text changes',{concurrency:false},async t=>{
 const {api,handle,buffers,memory}=await menuResourceFixture(t),h=api.hostServices,file=h.getSubMenu(handle,0),options=h.getSubMenu(handle,1),original=buffers[0].slice(),origin=api.menuItemResource(file,3);
 assert.equal(origin.module,api.module);assert.equal(origin.root,handle);assert.deepEqual({...origin,module:null,root:null},{module:null,root:null,resourceType:4,id:120,path:[0,3],commandId:20003,original:'E&xit',popup:false});assert.ok(Object.isFrozen(origin));assert.ok(Object.isFrozen(origin.path));
 h.enableMenuItem(file,20003,1);h.checkMenuItem(file,20003,8);assert.equal(api.menuItemResource(file,3),origin);
 const info=new Uint8Array(44),d=new DataView(info.buffer);d.setUint32(0,44,true);d.setUint32(4,1,true);d.setUint32(12,0,true);h.setMenuItemInfoA(file,20003,0,info);assert.equal(api.menuItemResource(file,3),origin);
 d.setUint32(4,16,true);d.setUint32(40,0,true);assert.equal(h.getMenuItemInfoA(file,20003,0,info),1);assert.equal(d.getUint32(40,true),'E&xit'.length);
 const raw=memory.registerStackStorage(new Uint8Array(44)),out=memory.registerStackStorage(new Uint8Array(32)),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);view.setUint32(0,44,true);view.setUint32(4,16,true);view.setUint32(40,32,true);memory.writePointer(raw,36,out);h.getMenuItemInfoA(file,20003,0,raw);assert.equal(new TextDecoder().decode(out.subarray(0,view.getUint32(40,true))),'E&xit');
 h.modifyMenuA(file,20003,0,20003,'E&xit');assert.equal(api.menuItemResource(file,3),null,'even identical native text wins');assert.equal(api.menuItems(file)[3].text,'E&xit');
 d.setUint32(4,2,true);d.setUint32(16,20010,true);h.setMenuItemInfoA(options,20010,0,info);assert.equal(api.menuItemResource(options,0),null,'explicit identity rewrite invalidates provenance');
 const second=h.loadMenuA(api.module,120),secondFile=h.getSubMenu(second,0);assert.notEqual(api.menuItemResource(secondFile,3).root,origin.root);assert.deepEqual(api.menuItemResource(h.getSubMenu(secondFile,1),0).path,[0,1,0]);
 out.fill(0);out.set(new TextEncoder().encode('E&xit'));view.setUint32(8,0,true);h.setMenuItemInfoA(secondFile,20003,0,raw);assert.equal(api.menuItemResource(secondFile,3),null,'identical SetMenuItemInfo text wins too');
 view.setUint32(4,4,true);memory.writePointer(raw,20,secondFile);h.setMenuItemInfoA(second,0,1,raw);assert.equal(api.menuItemResource(second,0),null,'submenu replacement invalidates original popup');
 memory.releaseStackStorage(out);memory.releaseStackStorage(raw);h.destroyMenu(second);
 const popup=h.createPopupMenu();h.insertMenuItemA(popup,0,1,info);assert.equal(api.menuItemResource(popup,0),null);assert.equal(api.menuItemResource(file,99),null);assert.deepEqual(api.resourceBytes(api.module,4,120),original);
 h.destroyMenu(popup);h.destroyMenu(handle);assert.throws(()=>api.menuItemResource(file,0),/live owned/);assert.deepEqual(api.diagnostics(),{menus:0});
});
test('native MENU120 display labels preserve readbacks, policies, command IDs and authored Help',{concurrency:false},async t=>{
 const {api,handle}=await menuResourceFixture(t),h=api.hostServices,f=fixture(),root=f.root;f.binding.dispose();const sent=[],helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'custom',label:'Authored Help <literal>',command:61302,url:'https://example.test'}]}),requests=[];
 const platform=createBrowserApplicationMenuPlatform(api,{i18n:createBrowserI18n({messages:menuMessages}),helpMenu,onHelpMenuRequest:row=>requests.push(row),uiConfiguration:{disabled:['command.20010'],hidden:['menu.options.screen_saver_options']},sendMessage:(...args)=>sent.push(args)}),binding=platform.attachMenu(handle,root,{},{});
 assert.deepEqual(root.children.map(n=>n.textContent),['Files <literal>','Preferences','Web','Guidance']);assert.deepEqual(root.children.map(n=>n.dataset.uiControl),['menu.file','menu.options','menu.web','menu.help']);assert.deepEqual(api.menuItems(handle).map(row=>row.text),['&File','&Options','&Web','&Help']);
 root.children[1].fire('click');const settings=f.panel().children.find(n=>n.dataset.uiCommand==='20010'),cleanup=f.panel().children.find(n=>n.dataset.uiCommand==='20014');assert.equal(settings.textContent,'Settings');assert.equal(settings.disabled,true);settings.fire('click');assert.ok(!sent.some(([,m])=>m===0x111));assert.equal(cleanup.textContent,'Tidy up');assert.equal(cleanup.dataset.uiControl,'menu.options.cleanup');cleanup.fire('click');assert.deepEqual(sent.at(-1).slice(1),[0x111,20014,0]);
 root.children[0].fire('click');const exit=f.panel().children.find(n=>n.dataset.uiCommand==='20003');assert.equal(exit.textContent,'Leave & return');assert.equal(exit.dataset.uiControl,'menu.file.exit');exit.fire('click');assert.deepEqual(sent.at(-1).slice(1),[0x111,20003,0]);
 const file=h.getSubMenu(handle,0);h.modifyMenuA(file,20003,0,20003,'E&xit');root.children[0].fire('click');assert.equal(f.panel().children.find(n=>n.dataset.uiCommand==='20003').textContent,'Exit');
 root.children[3].fire('click');assert.equal(f.panel().children[0].textContent,'Authored Help <literal>');f.panel().children[0].fire('click');assert.equal(requests.length,1);
 binding.dispose();h.destroyMenu(handle);assert.deepEqual(api.diagnostics(),{menus:0});
});
test('both room sets show one localized Cleanup command with shared visibility and availability',{concurrency:false},async t=>{
 const {api,handle}=await menuResourceFixture(t);
 for(const roomSet of [undefined,'restored'])for(const policy of [{},{disabled:['menu.options.cleanup']},{disabled:['command.20014']},{hidden:['menu.options.cleanup']},{hidden:['command.20014']}]){
  const f=fixture(),sent=[];f.binding.dispose();
  const platform=createBrowserApplicationMenuPlatform(api,{i18n:createBrowserI18n({messages:menuMessages}),uiConfiguration:{roomSet,...policy},sendMessage:(...args)=>sent.push(args)}),binding=platform.attachMenu(handle,f.root,{});
  f.root.children.find(node=>node.dataset.uiControl==='menu.options').fire('click');
  const rows=f.panel().children.filter(node=>['20014','20045','20046'].includes(node.dataset.uiCommand));
  assert.equal(rows.length,policy.hidden?0:1);
  if(rows.length){
   assert.equal(rows[0].dataset.uiCommand,'20014');assert.equal(rows[0].dataset.uiControl,'menu.options.cleanup');
   assert.equal(rows[0].textContent,'Tidy up');assert.equal(rows[0].disabled,!!policy.disabled);
   rows[0].fire('click');assert.deepEqual(sent.filter(([,message])=>message===0x111).map(row=>row.slice(1)),policy.disabled?[]:[[0x111,20014,0]]);
  }
  binding.dispose();
 }
 api.hostServices.destroyMenu(handle);
});
test('Put All Petz Away follows Cleanup and dispatches independently in both room sets',async t=>{
 const {api,handle}=await menuResourceFixture(t),key='menu.options.put_all_petz_away';
 for(const roomSet of [undefined,'restored'])for(const policy of [{},{hidden:['menu.options.cleanup']},{disabled:[key]},{hidden:[key]}]){
  const f=fixture(),sent=[];f.binding.dispose();
  const hwnd={},platform=createBrowserApplicationMenuPlatform(api,{uiConfiguration:{roomSet,...policy},sendMessage:(...args)=>sent.push(args)});
  const binding=platform.attachMenu(handle,f.root,hwnd);
  f.root.children.find(n=>n.dataset.uiControl==='menu.options').fire('click');
  const rows=f.panel().children,row=rows.find(n=>n.dataset.uiControl===key);
  if(policy.hidden?.includes(key)){assert.equal(row,undefined);assert.equal(platform.allowsCommand(hwnd,61212),false);}
  else{
   if(!policy.hidden)assert.equal(rows[rows.indexOf(row)-1].dataset.uiControl,'menu.options.cleanup');
   assert.equal(row.disabled,Boolean(policy.disabled));row.fire('click');
   assert.deepEqual(sent.filter(([,m])=>m===0x111).map(r=>r.slice(1)),policy.disabled?[]:[[0x111,61212,0]]);
  }
  binding.dispose();
 }
 api.hostServices.destroyMenu(handle);
});
// The installed game's window, of either game, has __REFRAMED_DESKTOP__ (desktop/src/main.rs), whose navigation handler
// hands these three addresses to the system browser.
test('Petz Web opens the three community sites in the browser or desktop handler',async t=>{
 const {api,handle}=await menuResourceFixture(t);
 const destinations=['https://reframed.petzonline.party','https://github.com/PetzReframed/Reframed','https://discord.com/invite/6YS8SAqZsV'];
 for(const desktop of [false,true]){
  const f=fixture(),calls=[],sent=[],hwnd={};
  f.binding.dispose();
  const win=f.doc.defaultView;
  win.__REFRAMED_DESKTOP__=desktop;
  win.open=(...args)=>calls.push(args);
  win.location={assign:url=>calls.push([url])};
  const platform=createBrowserApplicationMenuPlatform(api,{sendMessage:(...args)=>sent.push(args)});
  const binding=platform.attachMenu(handle,f.root,hwnd);
  for(let index=0;index<destinations.length;index++){
   f.root.children.find(node=>node.dataset.uiControl==='menu.web').fire('click');
   const rows=f.panel().children;
   assert.deepEqual(rows.map(node=>node.textContent),['Reframed','GitHub','Discord']);
   rows[index].fire('click');
  }
  assert.deepEqual(calls,destinations.map(url=>desktop?[url]:[url,'_blank','noopener,noreferrer']));
  assert.ok(!sent.some(([,message])=>message===0x111));
  for(const id of [11020,11022])assert.equal(platform.allowsCommand(hwnd,id),false);
  binding.dispose();
 }
 api.hostServices.destroyMenu(handle);
});
// A game that gives backUpNow instead of playerFiles (Oddballz, whose File menu has Back Up... of its own and which saves
// by itself): its main bar has the download icon alone, named by the game's label, and a press is the game's; it has no
// save icon, and its File menu gets none of the rows playerFiles brings.
test('a main bar given backUpNow has the download icon alone, and no save icon or File rows of its own',()=>{
 const presses=[],i18n=createBrowserI18n({messages:{'oddballz.backup.now':'Download a backup of this game'}});
 const f=fixture(false,{i18n,backUpNow:{label:'oddballz.backup.now',press:(...args)=>presses.push(args)}},false,{main:true});
 const icons=f.root.children.filter(node=>node.dataset.portCommand);
 assert.deepEqual(icons.map(node=>[node.dataset.portCommand,node.dataset.uiControl,node.title,node.disabled]),[['back-up-now','menu.back_up_now','Download a backup of this game',false]]);
 icons[0].fire('click');assert.deepEqual(presses,[[]]);
 f.root.children.find(node=>node.dataset.uiControl==='menu.file').fire('click');
 assert.deepEqual(f.panel().children.map(node=>node.dataset.uiCommand),['9'],'Exit alone: no Save Petz, Back Up... or Restore...');
 assert.ok(!f.sent.some(([,message,id])=>message===0x111&&id!==9));
 // Not the main bar: no icon. Neither playerFiles nor backUpNow: no icon either.
 f.binding.dispose();
 assert.deepEqual(fixture(false,{i18n,backUpNow:{label:'oddballz.backup.now',press(){}}}).root.children.filter(node=>node.dataset.portCommand),[]);
 assert.deepEqual(fixture(false,{},false,{main:true}).root.children.filter(node=>node.dataset.portCommand),[]);
});
test('original Import From and Select Skinz captions follow their MENU120 rows',async t=>{
 const {api,handle}=await menuResourceFixture(t),h=api.hostServices,f=fixture(),hwnd={},sent=[];
 f.binding.dispose();
 const i18n=createBrowserI18n({messages:{'native.main.menu.120.popup.0.1':'Import from here','native.main.menu.120.command.20114':'Choose a skin'}});
 const binding=createBrowserApplicationMenuPlatform(api,{i18n,sendMessage:(...args)=>sent.push(args)}).attachMenu(handle,f.root,hwnd);
 const openFile=()=>f.root.children.find(node=>node.dataset.uiControl==='menu.file').fire('click');
 openFile();
 const imports=f.panel().children.find(node=>node.dataset.uiControl==='menu.file.import_from');
 assert.equal(imports.textContent,'Import from here');imports.fire('click');
 openFile();const skin=()=>f.panel().children.find(node=>node.dataset.uiCommand==='20114');
 assert.equal(skin().textContent,'Choose a skin');skin().fire('click');assert.deepEqual(sent.at(-1),[hwnd,0x111,20114,0]);
 const file=h.getSubMenu(handle,0);h.modifyMenuA(file,20114,0,20114,'Player skin label');
 openFile();assert.equal(skin().textContent,'Player skin label');
 binding.dispose();h.destroyMenu(handle);
});

test('Import From displays six localized choices and preserves native captions, commands and restrictions',async t=>{
 const {api,handle}=await menuResourceFixture(t),h=api.hostServices,f=fixture(),hwnd={},sent=[];
 f.binding.dispose();
 const menu=h.getSubMenu(h.getSubMenu(handle,0),1);
 const originals=['Dogz 1.0...','Catz 1.0...','Petz II...','Petz 3...'];
 const ids=[20036,20037,20038,20039,61101,61100],captions=['Dogs','Cats','Two','Three','Four','Five'];
 const keys=['dogz_1_0','catz_1_0','petz_ii','petz_3','petz_4','petz_5'].map(key=>'menu.file.import_from.'+key);
 const messageKeys=ids.slice(0,4).map(id=>'native.main.menu.120.command.'+id).concat('menu.file.importFrom.petz4','menu.file.importFrom.petz5');
 const messages=Object.fromEntries(messageKeys.map((key,i)=>[key,captions[i]]));
 let imports=0;
 function mount(uiConfiguration={}){
  return createBrowserApplicationMenuPlatform(api,{i18n:createBrowserI18n({messages}),uiConfiguration,importPet:()=>imports++,sendMessage:(...args)=>sent.push(args)}).attachMenu(handle,f.root,hwnd);
 }
 function open(){
  f.root.children.find(row=>row.dataset.uiControl==='menu.file').fire('click');
  const panel=f.panel(),popup=panel.children.find(row=>row.dataset.uiControl==='menu.file.import_from'),index=panel.children.indexOf(popup);
  popup.fire('click');return panel.children[index].children;
 }
 const binding=mount();
 assert.deepEqual(open().map(row=>[row.textContent,row.dataset.uiControl,row.dataset.uiCommand]),ids.map((id,i)=>[captions[i],keys[i],String(id)]));
 assert.deepEqual(api.menuItems(menu).map(row=>row.text),originals);
 for(const [i,id] of ids.slice(0,5).entries()){open()[i].fire('click');assert.deepEqual(sent.at(-1),[hwnd,0x111,id,0]);}
 open()[5].fire('click');assert.equal(imports,1);
 h.modifyMenuA(menu,20036,0,20036,originals[0]);assert.equal(open()[0].textContent,originals[0]);
 binding.dispose();
 const restricted=mount({hidden:[keys[1],'command.61101'],disabled:['command.20039','toolbar.import_pet']});
 const rows=open();assert.deepEqual(rows.map(row=>row.dataset.uiCommand),['20036','20038','20039','61100']);
 assert.deepEqual(rows.map(row=>row.textContent),[originals[0],captions[2],captions[3],captions[5]]);
 assert.deepEqual(rows.map(row=>row.disabled),[false,false,true,true]);
 const count=sent.length;rows[2].fire('click');rows[3].fire('click');assert.equal(sent.length,count);assert.equal(imports,1);
 restricted.dispose();h.destroyMenu(handle);
});

test('native MENU120 display rejects mismatched resource identities and leaves unauthored menus literal',{concurrency:false},async t=>{
 const {api,handle}=await menuResourceFixture(t),f=fixture(),root=f.root;f.binding.dispose();
 const mount=resources=>createBrowserApplicationMenuPlatform(resources,{i18n:createBrowserI18n({messages:menuMessages}),sendMessage:()=>{}}).attachMenu(handle,root,{});
 const fallback=createBrowserApplicationMenuPlatform(api,{sendMessage:()=>{}}).attachMenu(handle,root,{});assert.deepEqual(root.children.map(n=>n.textContent),['File','Options','Web','Help']);fallback.dispose();
 for(const change of[{module:{}},{root:{}},{resourceType:5},{id:122},{path:[1]},{commandId:20003},{original:'File'},{popup:false}]){const binding=mount({...api,menuItemResource:(menu,index)=>({...api.menuItemResource(menu,index),...change})});assert.equal(root.children[0].textContent,'File');binding.dispose();}
 const clonedModule=mount({...api,module:{...api.module}});assert.deepEqual(root.children.map(n=>n.textContent),['File','Options','Web','Help']);clonedModule.dispose();
 const sourceLess=mount({menuItems:api.menuItems});assert.deepEqual(root.children.map(n=>n.textContent),['File','Options','Web','Help']);sourceLess.dispose();
 // Insertion shifts current positions without borrowing the displaced row's provenance.
 const h=api.hostServices,options=h.getSubMenu(handle,1),info=new Uint8Array(44),d=new DataView(info.buffer);for(const[o,v]of[[0,44],[4,2],[16,20010]])d.setUint32(o,v,true);h.insertMenuItemA(options,0,1,info);assert.equal(api.menuItemResource(options,0),null);assert.deepEqual(api.menuItemResource(options,1).path,[1,0]);h.removeMenu(options,0,0x400);assert.deepEqual(api.menuItemResource(options,0).path,[1,0]);
 h.destroyMenu(handle);assert.deepEqual(api.diagnostics(),{menus:0});
});
test('native MENU120 checkmark and data updates retain labels, type rewrites retire them',{concurrency:false},async t=>{
 const {api,handle}=await menuResourceFixture(t),h=api.hostServices,file=h.getSubMenu(handle,0),origin=api.menuItemResource(file,3),info=new Uint8Array(44),d=new DataView(info.buffer);
 for(const[o,v]of[[0,44],[4,0x29],[12,8],[24,71],[28,72],[32,55]])d.setUint32(o,v,true); // MIIM_STATE | MIIM_CHECKMARKS | MIIM_DATA
 h.setMenuItemInfoA(file,20003,0,info);assert.equal(api.menuItemResource(file,3),origin);assert.deepEqual([api.menuItems(file)[3].state,api.menuItems(file)[3].checkedBitmap,api.menuItems(file)[3].uncheckedBitmap,api.menuItems(file)[3].itemData],[8,71,72,55]);
 const f=fixture(),root=f.root;f.binding.dispose();const binding=createBrowserApplicationMenuPlatform(api,{i18n:createBrowserI18n({messages:menuMessages}),sendMessage:()=>{}}).attachMenu(handle,root,{}),exit=()=>f.panel().children.find(n=>n.dataset.uiCommand==='20003');root.children[0].fire('click');assert.equal(exit().textContent,'Leave & return');
 // An owner-drawn label can equal the original English text; it still belongs to native code.
 api.bindOwnerDrawMenuText(data=>{assert.equal(data,55);return 'E&xit';});d.setUint32(4,16,true);d.setUint32(8,0x100,true);h.setMenuItemInfoA(file,20003,0,info);assert.equal(api.menuItemResource(file,3),null);root.children[0].fire('click');assert.equal(exit().textContent,'Exit');
 h.modifyMenuA(file,20003,0,20003,'E&xit');assert.equal(api.menuItemResource(file,3),null,'returning to a string does not restore original provenance');root.children[0].fire('click');assert.equal(exit().textContent,'Exit');
 // Changing a second original row to bitmap type also retires its label, even with no bitmap handle.
 const options=h.getSubMenu(handle,1);d.setUint32(8,4,true);h.setMenuItemInfoA(options,20010,0,info);assert.equal(api.menuItemResource(options,0),null);assert.equal(api.menuItems(options)[0].type,4);assert.equal(api.menuItems(options)[0].text,'');
 binding.dispose();h.destroyMenu(handle);assert.deepEqual(api.diagnostics(),{menus:0});
});
test('native MENU120 header catalog failure leaves no attached UI, listeners or command owner',{concurrency:false},async t=>{
 const {api,handle}=await menuResourceFixture(t),f=fixture(),root=f.root;f.binding.dispose();
 const existing=f.doc.createElement('span');root.appendChild(existing);root.style={color:'existing'};const attributes={role:'presentation'};root.setAttribute=(key,value)=>{attributes[key]=value;};
 const failure=Error('header catalog failure'),english=createBrowserI18n(),hwnd={};let fail=true;
 const platform=createBrowserApplicationMenuPlatform(api,{uiConfiguration:{disabled:['menu.file']},sendMessage:()=>{},i18n:{t(key){if(fail&&key==='native.main.menu.120.popup.1')throw failure;return english.t(key);}}});
 assert.throws(()=>platform.attachMenu(handle,root,hwnd),error=>error===failure);
 assert.deepEqual(root.children,[existing],'no partial File header remains');assert.deepEqual(root.style,{color:'existing'});assert.deepEqual(attributes,{role:'presentation'});
 for(const listeners of[f.doc.listeners,f.doc.defaultView.listeners,root.listeners])for(const handlers of listeners.values())assert.equal(handlers.size,0,'no attachment listeners remain');
 assert.equal(platform.allowsCommand(hwnd,20003),true,'a failed attach must not retain the menu.file policy owner');
 // A later successful attachment still owns restrictions and releases them normally.
 fail=false;const binding=platform.attachMenu(handle,root,hwnd);assert.equal(platform.allowsCommand(hwnd,20003),false);assert.equal(root.children.length,5);binding.dispose();assert.deepEqual(root.children,[existing]);assert.equal(platform.allowsCommand(hwnd,20003),true);
 for(const listeners of[f.doc.listeners,f.doc.defaultView.listeners,root.listeners])for(const handlers of listeners.values())assert.equal(handlers.size,0);
 api.hostServices.destroyMenu(handle);assert.deepEqual(api.diagnostics(),{menus:0});
});
for(const native of [false,true])test(`outside pointer closes the ${native?'native-loop':'application'} menu without dispatching a command`,()=>{
 const f=fixture(native);f.open();f.doc.fire('pointerdown',{target:{}});assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,m])=>m===0x111));assert.equal(f.sent.filter(([,m])=>m===0x212).length,Number(native));f.doc.fire('focusin',{target:{}});assert.equal(f.sent.filter(([,m])=>m===0x212).length,Number(native));
});
test('clicking empty menubar space dismisses menus but nested rows and top-level switching remain usable',()=>{
 const f=fixture();f.open();f.doc.fire('pointerdown',{target:f.root});assert.equal(f.panel(),undefined);
 f.open();const options=f.root.children[1];f.doc.fire('pointerdown',{target:options});assert.ok(f.panel());options.fire('click');const nested=f.panel().children[0];f.doc.fire('pointerdown',{target:nested});nested.fire('click');const leaf=f.panel().children[0].children[0];f.doc.fire('pointerdown',{target:leaf});assert.ok(f.panel());leaf.fire('click');assert.equal(f.panel(),undefined);assert.equal(f.sent.filter(([,m])=>m===0x111).length,1);assert.equal(f.sent.at(-1)[2],2);
});
test('outside focus and browser blur dismiss menus; disposal releases every listener',()=>{
 const f=fixture();f.open();f.doc.fire('focusin',{target:{}});assert.equal(f.panel(),undefined);f.open();f.doc.defaultView.fire('blur');assert.equal(f.panel(),undefined);f.open();f.binding.dispose();assert.equal(f.panel(),undefined);for(const listeners of[f.doc.listeners,f.doc.defaultView.listeners])for(const handlers of listeners.values())assert.equal(handlers.size,0);
});

test('Sound, Keybind, Debug and Hosts Options rows use their callbacks, close the menu, and honor deployment restrictions',()=>{
 for(const [kind,id] of [['sound',61200],['keybind',61206],['debug',61201],['hosts',61204],['behavior',61207],['mutation',61211],['hex',61214]]){
  let calls=0;const setup=config=>{const f=fixture(false,{uiConfiguration:config,optionsPanels:{[kind]:()=>calls++}});f.root.children[1].fire('click');return[f,f.panel()?.children.find(n=>n.dataset.portCommand===kind+'-options')];};
  const [f,row]=setup({});assert.ok(row);row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,message])=>message===0x111));
  for(const key of ['menu.options.'+kind+'_options','command.'+id]){
   assert.equal(setup({hidden:[key]})[1],undefined);const disabled=setup({disabled:[key]})[1];assert.equal(disabled.disabled,true);disabled.fire('click');assert.equal(calls,1);
  }
 }
 // No Photo Options row (it was there for one day while Auto Save could keep the Petz Photo dialog from opening): a callback named photo adds none.
 const f=fixture(false,{optionsPanels:{photo:()=>assert.fail('no row'),sound:()=>{}}});f.root.children[1].fire('click');assert.equal(f.panel().children.some(n=>n.dataset.portCommand==='photo-options'),false);assert.ok(f.panel().children.some(n=>n.dataset.portCommand==='sound-options'));
});

test('Toy Case opens only in Tools and keeps its command and policy when translated',()=>{
 let calls=0;
 const setup=(uiConfiguration={})=>{
  const i18n=createBrowserI18n({messages:{'menu.tools.toyCase':'Translated Toy Case...'}});
  const f=fixture(true,{uiConfiguration,i18n,optionsPanels:{cheat:()=>calls++}},false,{main:true});
  const header=f.root.children.find(n=>n.dataset.uiControl==='menu.tools');
  header?.fire('click');
  return [f,header,f.panel()?.children.find(n=>n.dataset.portCommand==='cheat')];
 };
 const [f,,row]=setup();
 assert.equal(row.textContent,'Translated Toy Case...');
 assert.equal(row.dataset.uiControl,'menu.tools.toy_case');
 assert.equal(row.dataset.uiCommand,'61202');
 row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);
 assert.ok(!f.sent.some(([,message])=>message===0x111));
 f.binding.dispose();
 for(const key of ['menu.tools','menu.tools.toy_case','command.61202','menu.options.cheat_options']){
  const [hidden,missing]=setup({hidden:[key]});assert.equal(missing,undefined,key);hidden.binding.dispose();
  const [disabled,tools,blocked]=setup({disabled:[key]});
  if(key==='menu.tools')assert.equal(tools.disabled,true,key);
  else{assert.equal(blocked.disabled,true,key);blocked.fire('click');assert.equal(calls,1);}
  disabled.binding.dispose();
 }
});

test('browser-added Options labels use the catalog while policy keys and command callbacks keep their identities',()=>{
 for(const [kind,id,key,english]of[['sound',61200,'sound_options','Sound Options...'],['keybind',61206,'keybind_options','Keybind Options...'],['debug',61201,'debug_options','Debug Options...'],['voice',61203,'voice_commands','Voice Commands Options...'],['hosts',61204,'hosts_options','Hosts Options...'],['behavior',61207,'behavior_options','Behavior Options...'],['mutation',61211,'mutation_options','Mutation Options...'],['hex',61214,'hex_options','Hex Options...'],['mods',61205,'mods','Mods...']]){
  const message=kind==='keybind'?'keybinds.menu':'menu.options.'+kind,translated='Changed '+kind+' & <literal> && more';let calls=0;
  const setup=(messages=null,uiConfiguration={})=>{const f=fixture(true,{...(messages?{i18n:createBrowserI18n({messages})}:{}),uiConfiguration,optionsPanels:{[kind]:()=>calls++}});f.root.children[1].fire('click');return[f,f.panel()?.children.find(n=>n.dataset.portCommand===kind+'-options')];};
  const [fallback,plain]=setup();assert.equal(plain.textContent,english);fallback.binding.dispose();
  const [f,row]=setup({[message]:translated});assert.equal(row.textContent,translated);assert.equal(row.dataset.uiControl,'menu.options.'+key);assert.equal(row.dataset.uiCommand,String(id));row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.equal(f.sent.filter(([,m])=>m===0x212).length,1);assert.ok(!f.sent.some(([,m])=>m===0x111));f.binding.dispose();
  for(const restriction of['menu.options.'+key,'command.'+id]){
   const [hidden,hiddenRow]=setup({[message]:translated},{hidden:[restriction]});assert.equal(hiddenRow,undefined);hidden.binding.dispose();
   const [disabled,disabledRow]=setup({[message]:translated},{disabled:[restriction]});assert.equal(disabledRow.disabled,true);disabledRow.fire('click');assert.equal(calls,1);disabled.binding.dispose();
  }
  const absent=fixture(false,{i18n:createBrowserI18n({messages:{[message]:translated}}),optionsPanels:{}});absent.root.children[1].fire('click');assert.equal(absent.panel().children.some(n=>n.dataset.portCommand===kind+'-options'),false);absent.binding.dispose();
 }
});

test('file-backed Help menu retains stable policy keys when labels change, runs page rows as their native action and routes links separately',()=>{
 const menu=validateBrowserHelpMenu({version:1,items:[{key:'help',label:'Edited guide',command:20020,page:'help.md'},{key:'site',label:'Project site',command:61302,url:'https://example.test'},{separator:true},{key:'about_area',label:'Room information',command:20025,nativeCommand:20025}]});let requests=[];
 const setup=config=>fixture(false,{helpMenu:menu,uiConfiguration:config,onHelpMenuRequest:item=>requests.push(item)});
 const f=setup({});f.open();let rows=f.panel().children;assert.deepEqual(rows.filter(n=>n.tag==='button').map(n=>n.textContent),['Edited guide','Project site','Room information']);
 rows[0].fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,20020,0]);assert.equal(f.panel(),undefined);assert.deepEqual(requests,[]); //the Help page is a topic of the original help window
 f.open();f.panel().children[1].fire('click');assert.deepEqual(requests,[menu.items[1]]);assert.equal(f.sent.filter(([,m])=>m===0x111).length,1);
 f.open();f.panel().children.at(-1).fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,20025,0]);
 const hidden=setup({hidden:['menu.help.help']});hidden.open();assert.ok(!hidden.panel().children.some(n=>n.textContent==='Edited guide'));
 const disabled=setup({disabled:['command.20025']});disabled.open();const row=disabled.panel().children.at(-1);assert.equal(row.disabled,true);row.fire('click');assert.ok(!disabled.sent.some(([,m])=>m===0x111));
});

test('only desktop Help offers Check for Updates and dispatches it outside the native game',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'help',label:'Help...',command:20020,nativeCommand:20020}]});
 const requests=[];
 for(const desktopBuild of [false,true]){
  const f=fixture(false,{helpMenu,uiConfiguration:{desktopBuild},onHelpMenuRequest:item=>requests.push(item)});
  f.open();
  const row=f.panel().children.find(n=>n.dataset?.uiControl==='menu.help.check_for_updates');
  assert.equal(Boolean(row),desktopBuild);
  if(row){
   assert.equal(row.textContent,'Check for Updates');
   row.fire('click');
   assert.equal(f.panel(),undefined);
   assert.equal(requests.pop().action,'check-for-updates');
  }
  f.binding.dispose();
 }
});

test('About Host follows the current room and policy without dispatching native commands',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'about_host',label:'About Host...',command:61310,action:'about-host'}]});
 let present=false,opened=0;const aboutHost={available:()=>present,open:()=>opened++};
 const f=fixture(false,{helpMenu,aboutHost});f.open();assert.equal(f.panel().children.length,0);
 present=true;f.open();const row=f.panel().children[0];assert.equal(row.textContent,'About Host...');row.fire('click');assert.equal(opened,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,m])=>m===0x111));
 f.open();present=false;f.panel().children[0].fire('click');assert.equal(opened,1);
 present=true;for(const key of ['menu.help.about_host','command.61310']){const hidden=fixture(false,{helpMenu,aboutHost,uiConfiguration:{hidden:[key]}});hidden.open();assert.equal(hidden.panel().children.length,0);const disabled=fixture(false,{helpMenu,aboutHost,uiConfiguration:{disabled:[key]}});disabled.open();assert.equal(disabled.panel().children[0].disabled,true);disabled.panel().children[0].fire('click');assert.equal(opened,1);}
});

test('Petz File ends with Restore, a separator and the original Exit command',async t=>{
 const {api,handle}=await menuResourceFixture(t),f=fixture();f.binding.dispose();
 const sent=[],platform=createBrowserApplicationMenuPlatform(api,{uiConfiguration:{desktopScreenSaver:false},playerFiles:()=>{},sendMessage:(...args)=>sent.push(args)});
 platform.attachMenu(handle,f.root,{}, {main:true});
 f.root.children[0].fire('click');
 const end=f.panel().children.slice(-3);
 assert.deepEqual(end.map(row=>row.dataset.uiCommand??row.tag),['61401','hr','20003']);
 end[2].fire('click');
 assert.deepEqual(sent.at(-1).slice(1),[0x111,20003,0]);
});

test('Windows Petz File separates Activate Screen Saver Now above Exit',async t=>{
 const {api,handle}=await menuResourceFixture(t),f=fixture(),sent=[];f.binding.dispose();
 const platform=createBrowserApplicationMenuPlatform(api,{uiConfiguration:{desktopScreenSaver:true},playerFiles:()=>{},sendMessage:(...args)=>sent.push(args)});
 platform.attachMenu(handle,f.root,{}, {main:true});
 f.root.children[0].fire('click');
 const rows=f.panel().children,ids=rows.map(row=>row.dataset.uiCommand??row.tag);
 assert.deepEqual(ids.slice(-5),['61401','hr','20001','hr','20003']);
 assert.equal(ids.filter(id=>id==='20001').length,1);
 rows.at(-3).fire('click');
 assert.deepEqual(sent.at(-1).slice(1),[0x111,20001,0]);
});

test('idle File menu uses the page catalog and shows only gallery, backup and restore',()=>{
 const f=fixture(),calls=[];f.binding.dispose();
 const i18n=createBrowserI18n({messages:{'menu.file.title':'Files & data','picturePicker.gallery':'My album','action.backup':'Back up copy','action.restore':'Restore copy'}});
 const binding=attachBrowserIdleFileMenu(f.root,{i18n,uiConfiguration:{},playerFiles:value=>calls.push(value),pictureGallery:()=>calls.push('album')});
 const header=f.root.children[0];assert.equal(header.textContent,'Files & data');assert.equal(header.dataset.uiControl,'menu.file');
 header.fire('click');const rows=f.panel().children.filter(node=>node.tag==='button');
 assert.deepEqual(rows.map(row=>row.textContent),['My album','Back up copy...','Restore copy...']);
 rows[0].fire('click');assert.deepEqual(calls,['album']);binding.dispose();
});

test('idle File menu offers File Manager before the gallery when the page gives it, and no row action can stop the page',async()=>{
 const f=fixture(),calls=[],errors=[];f.binding.dispose();
 const i18n=createBrowserI18n({messages:{'menu.file.localFiles':'File Manager...','picturePicker.gallery':'Picture Gallery...'}});
 const open=binding=>{f.root.children[0].fire('click');return f.panel().children.filter(node=>node.tag==='button');};
 let binding=attachBrowserIdleFileMenu(f.root,{i18n,uiConfiguration:{},playerFiles:kind=>calls.push(kind),pictureGallery:()=>calls.push('gallery'),localFiles:()=>calls.push('local-files'),onError:reason=>errors.push(reason.message)});
 let rows=open();
 assert.deepEqual(rows.map(row=>row.dataset.portCommand),['local-files','picture-gallery','backup','restore']);assert.equal(rows[0].textContent,'File Manager...');
 rows[0].fire('click');assert.deepEqual(calls,['local-files']);binding.dispose();
 // The row keeps the game menu's policy keys.
 binding=attachBrowserIdleFileMenu(f.root,{i18n,uiConfiguration:{hidden:['command.61403']},pictureGallery:()=>{},localFiles:()=>calls.push('hidden')});
 assert.equal(open().some(row=>row.dataset.portCommand==='local-files'),false);binding.dispose();
 // A throw or a rejected promise in any row is reported, never thrown into the page, and the menu stays usable.
 binding=attachBrowserIdleFileMenu(f.root,{i18n,uiConfiguration:{},localFiles:()=>{throw Error('store closed');},pictureGallery:()=>Promise.reject(Error('gallery failed')),playerFiles:()=>{throw Error('backup failed');},onError:reason=>errors.push(reason.message)});
 for(const kind of ['local-files','picture-gallery','backup'])assert.doesNotThrow(()=>open().find(row=>row.dataset.portCommand===kind).fire('click'),kind);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(errors.sort(),['backup failed','gallery failed','store closed']);
 assert.ok(open().length>0,'the menu still opens');binding.dispose();
});

test('local file actions use literal catalog captions with stable dispatch and policy keys',()=>{
 const messages={'action.save':'Save & keep','action.backup':'Archive','action.restore':'Recover','menu.file.localFiles':'My <files>','picturePicker.gallery':'Photos & drawings'};
 const calls=[],f=fixture(false,{i18n:createBrowserI18n({messages}),playerFiles:kind=>calls.push(kind),
  optionsPanels:{localFiles:()=>calls.push('local-files'),pictureGallery:()=>calls.push('picture-gallery')},uiConfiguration:{disabled:['command.61401']}});
 for(const [kind,text,id,key] of [['save','Save & keep',61402,'save_petz'],['backup','Archive...',61400,'back_up'],['restore','Recover...',61401,'restore'],['local-files','My <files>',61403,'local_files'],['picture-gallery','Photos & drawings',61404,'picture_gallery']]){
  f.root.children.find(node=>node.dataset.uiControl==='menu.file').fire('click');
  const row=f.panel().children.find(node=>node.dataset.portCommand===kind);
  assert.equal(row.textContent,text);assert.equal(row.dataset.uiCommand,String(id));assert.equal(row.dataset.uiControl,'menu.file.'+key);
  assert.equal(row.disabled,kind==='restore');row.fire('click');
 }
 assert.deepEqual(calls,['save','backup','local-files','picture-gallery']);f.binding.dispose();
});

test('File Save Petz, Back Up and Restore close the menu, use page callbacks and retain legacy restrictions',()=>{
 for(const [kind,id,key,alias] of [['save',61402,'menu.file.save_petz','toolbar.save_pets'],['backup',61400,'menu.file.back_up','toolbar.back_up'],['restore',61401,'menu.file.restore','toolbar.restore']]){
  let calls=0;const setup=config=>{const f=fixture(true,{uiConfiguration:config,playerFiles:action=>{assert.equal(action,kind);calls++;}});f.root.children.find(n=>n.textContent==='File')?.fire('click');return[f,f.panel()?.children.find(n=>n.dataset.portCommand===kind)];};
  const[f,row]=setup({});assert.ok(row);assert.equal(row.textContent,{save:'Save Petz',backup:createBrowserI18n().t('action.backup')+'...',restore:'Restore...'}[kind]);row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.equal(f.sent.filter(([,m])=>m===0x212).length,1);assert.ok(!f.sent.some(([,m])=>m===0x111));
  for(const restriction of ['menu.file',key,alias,'command.'+id]){const[hidden,hiddenRow]=setup({hidden:[restriction]});assert.equal(hiddenRow,undefined);hidden.binding.dispose();const[disabled,disabledRow]=setup({disabled:[restriction]});if(disabledRow){assert.equal(disabledRow.disabled,true);disabledRow.fire('click');}assert.equal(calls,1);disabled.binding.dispose();}
 }
});

test('Options has only its own rows: the port Frame Rate submenu is gone (Presentation FPS is in General Options)',async()=>{
 const menuModule=await import('../../web/shared/browser-application-menu-platform.js');assert.equal(menuModule.BROWSER_FRAME_RATE_COMMANDS,undefined);
 const frameRate={fps:60,set:()=>assert.fail('the menu must not change the frame rate'),subscribe(){}};
 const f=fixture(false,{frameRate});f.root.children[1].fire('click');const rows=f.panel().children;
 assert.deepEqual(rows.map(n=>[n.tag,n.textContent]),[['button','Nested']]);assert.ok(!rows.some(n=>n.dataset.uiControl==='menu.options.frame_rate'||n.dataset.portCommand==='frame-rate'));
});

test('Editor File preserves Save Now and confirms deletion through its own command, without game backup rows',()=>{
 let eligible=true;const f=fixture(true,{editorFiles:{canDelete:()=>eligible},playerFiles:()=>assert.fail('game file action')},true);
 assert.deepEqual(f.root.children.map(n=>n.textContent),['Help','Options','File']);
 const open=()=>{f.root.children[2].fire('click');return f.panel().children.filter(n=>n.tag==='button');};
 let rows=open();assert.deepEqual(rows.map(n=>n.textContent),['Save Now','Delete...']);rows[0].fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,20054,0]);
 rows=open();rows[1].fire('click');assert.equal(f.panel(),undefined);assert.deepEqual(f.sent.at(-1).slice(1),[0x111,61500,0]);
 const count=f.sent.length;rows=open();eligible=false;rows[1].fire('click');assert.equal(f.sent.slice(count).filter(([,m])=>m===0x111).length,0);
 rows=open();assert.equal(rows[1].disabled,true);f.binding.dispose();
});
test('Editor Delete honors deployment restrictions and is unavailable without a saved custom scene',()=>{
 for(const key of ['menu.editor.file.delete','command.61500']){
  for(const mode of ['hidden','disabled']){
   const f=fixture(true,{editorFiles:{canDelete:()=>true},uiConfiguration:{[mode]:[key]}},true);f.root.children[2].fire('click');const row=f.panel().children.find(n=>n.dataset.portCommand==='delete-playscene');
   if(mode==='hidden')assert.equal(row,undefined);else{assert.equal(row.disabled,true);row.fire('click');assert.ok(!f.sent.some(([,m])=>m===0x111));}f.binding.dispose();
  }
 }
 const f=fixture(true,{},true);f.root.children[2].fire('click');assert.equal(f.panel().children.at(-1).disabled,true);
 const main=fixture(false,{editorFiles:{canDelete:()=>true}});main.root.children[2].fire('click');assert.ok(!main.panel().children.some(n=>n.dataset.portCommand==='delete-playscene'));
});

test('Editor labels can be translated without changing its File policy or Delete command',()=>{
 const f=fixture(true,{editorFiles:{canDelete:()=>true},i18n:{t:key=>({'editor.file':'Files translated','editor.delete':'Delete & remove'})[key]}},true);
 const file=f.root.children[2];assert.equal(file.textContent,'Files translated');assert.equal(file.dataset.uiControl,'menu.file');file.fire('click');
 const remove=f.panel().children.at(-1);assert.equal(remove.textContent,'Delete & remove');assert.equal(remove.dataset.uiControl,'menu.editor.file.delete');remove.fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,61500,0]);
});

test('authored Help and Licence captions preserve literal punctuation from the menu file',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[
  {key:'help',label:'Care & Feeding...',command:20020,page:'help.md'},
  {key:'licence',label:'Credits && Licences...',command:61311,action:'licence',page:'licence.md'}
 ]});
 const requests=[];
 const f=fixture(false,{helpMenu,onHelpMenuRequest:item=>requests.push(item)});
 f.open();
 assert.deepEqual(f.panel().children.map(row=>row.textContent),['Care & Feeding...','Credits && Licences...']);
 f.panel().children[1].fire('click');
 assert.deepEqual(requests,[helpMenu.items[1]]);
});

test('Licence uses its port callback, translated label and stable Help policy without native About',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'licence',label:'Licence...',command:61311,action:'licence',page:'licence.md'}]});let calls=0;
 const setup=uiConfiguration=>fixture(false,{helpMenu,uiConfiguration,i18n:{t:key=>key==='menu.help.licence'?'Licence label':key},onHelpMenuRequest:item=>{assert.equal(item,helpMenu.items[0]);calls++;}});
 const f=setup({});f.open();const row=f.panel().children[0];assert.equal(row.textContent,'Licence label');row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,message])=>message===0x111));
 for(const key of ['menu.help.licence','command.61311']){const hidden=setup({hidden:[key]});hidden.open();assert.equal(hidden.panel().children.length,0);const disabled=setup({disabled:[key]});disabled.open();const item=disabled.panel().children[0];assert.equal(item.disabled,true);item.fire('click');assert.equal(calls,1);}
});

test('Report a Bug asks the page for its dialog under its stable Help policy, without a native command',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'help',label:'Help...',command:20020,nativeCommand:20020},{key:'report_a_bug',label:'Report a Bug...',command:61312,action:'bug-report'}]});let calls=0;
 const setup=uiConfiguration=>fixture(false,{helpMenu,uiConfiguration,onHelpMenuRequest:item=>{assert.equal(item,helpMenu.items[1]);calls++;}});
 const f=setup({});f.open();assert.deepEqual(f.panel().children.map(n=>n.textContent),['Help...','Report a Bug...']);const row=f.panel().children[1];
 assert.equal(row.dataset.uiControl,'menu.help.report_a_bug');assert.equal(row.dataset.uiCommand,'61312');row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,message])=>message===0x111));
 for(const key of ['menu.help.report_a_bug','command.61312']){const hidden=setup({hidden:[key]});hidden.open();assert.deepEqual(hidden.panel().children.map(n=>n.textContent),['Help...']);const disabled=setup({disabled:[key]});disabled.open();const item=disabled.panel().children[1];assert.equal(item.disabled,true);item.fire('click');assert.equal(calls,1);assert.ok(!disabled.sent.some(([,message])=>message===0x111));}
});

test('Petz orders Options and separates only the visible groups',()=>{
 for(const desktopScreenSaver of [true,false]){
  const f=fixture();f.binding.dispose();
  const root={},options={},native=[['Cleanup',20011],['Screen Saver Options...',20012],['General Options...',20010]];
  const resources={menuItems:h=>h===root?[{text:'Options',children:options,flags:0}]:native.map(([text,id])=>({text,id,flags:0}))};
  const optionsPanels=Object.fromEntries(['hosts','sound','voice','behavior','mutation','hex','keybind','online','cheat','debug'].map(kind=>[kind,()=>{}]));
  const platform=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:{desktopScreenSaver},optionsPanels,sendMessage:()=>0});
  const binding=platform.attachMenu(root,f.root,{}, {main:true});
  f.root.children[0].fire('click');
  assert.deepEqual(f.panel().children.map(row=>row.tag==='hr'?'-':row.textContent),[
   'General Options...','Hosts Options...','Sound Options...','Voice Commands Options...','Behavior Options...','Mutation Options...','Hex Options...','Keybind Options...','Online Options...',
   ...(desktopScreenSaver?['-','Screen Saver Options...']:[]),'-','Debug Options...','-','Cleanup']);
  binding.dispose();
 }
});

test('Help shows Startup Screens only in the browser and collapses its separators on desktop',()=>{
 const item=(key,label,command)=>({key,label,command,nativeCommand:command});
 const helpMenu=validateBrowserHelpMenu({version:1,items:[item('help','Help...',20020),{separator:true},item('startup_screens','Startup Screens...',20022),{separator:true},item('about','About...',20024)]});
 for(const desktopBuild of [false,true]){
  const f=fixture(false,{helpMenu,uiConfiguration:{desktopBuild},onHelpMenuRequest(){}});
  f.open();
  assert.deepEqual(f.panel().children.map(n=>n.tag==='hr'?'-':n.textContent),desktopBuild?['Help...','-','About...','-','Check for Updates']:['Help...','-','Startup Screens...','-','About...']);
  f.binding.dispose();
 }
});

test('Petz opens Online Options from Options before and during play and honors deployment restrictions',()=>{
 for(const idle of [false,true])for(const uiConfiguration of [{},{hidden:['menu.online']},{hidden:['menu.options.online_options']},{disabled:['command.61210']}]){
  const calls=[],online=()=>calls.push('online'),f=fixture(false,{uiConfiguration,optionsPanels:{online}});
  if(idle){f.binding.dispose();f.binding=attachBrowserIdleFileMenu(f.root,{i18n:createBrowserI18n(),uiConfiguration,online});}
  assert.equal(f.root.children.some(e=>e.dataset.uiControl==='menu.online'),false);
  const heading=f.root.children.find(e=>e.dataset.uiControl==='menu.options');
  heading?.fire('click');
  const choice=f.panel()?.children.find(e=>e.dataset.uiControl==='menu.options.online_options');
  if(uiConfiguration.hidden)assert.equal(choice,undefined);
  else{assert.equal(choice.textContent,'Online Options...');assert.equal(choice.dataset.uiCommand,'61210');choice.fire('click');assert.deepEqual(calls,uiConfiguration.disabled?[]:['online']);}
  if(idle){
   const webHeading=f.root.children.find(e=>e.dataset.uiControl==='menu.web');
   assert.equal(webHeading.textContent,'Web');
   webHeading.fire('click');
   assert.deepEqual(f.panel().children.map(node=>node.textContent),['Reframed','GitHub','Discord']);
  }
  f.binding.dispose();
 }
});
