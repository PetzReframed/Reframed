// General Options > Gameplay (port addition, docs petz/interface/options-windows.md): its toggles from one descriptor list
// (BROWSER_GAMEPLAY_TOGGLES), the first "Don't show the Happy Pet Certificate": the per-browser setting with its
// deployment default and control key, the group in the third column and on a phone, Cancel, Reset rooms and settings,
// Back Up, the way between the page and the game's worker, and what the game reads. The game's side is in
// native-happy-pet-certificate.test.mjs and native-happy-pet-certificate-original.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BROWSER_GAMEPLAY_TOGGLES,createBrowserGameplaySettings,browserGameplayValues,browserGameplayWorldFlags,createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout} from '../../web/petz/browser-general-options-extension.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',title:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const t=createBrowserI18n().t,LABEL="Don't show the Happy Pet Certificate";
const KEY='petz-port.hide-happy-pet-certificate',CONTROL='menu.options.general_options.hide_happy_pet_certificate';

test('the Gameplay group is one descriptor a toggle; the certificate toggle has its keys, its default and plain words',()=>{
 assert.deepEqual(BROWSER_GAMEPLAY_TOGGLES.map(toggle=>({...toggle})),[{key:'hideCertificate',label:'general.gameplay.hideCertificate',help:'general.gameplay.hideCertificate.help',storage:KEY,control:CONTROL,config:'hideHappyPetCertificate',fallback:false,applies:'now'}]);
 assert.ok(Object.isFrozen(BROWSER_GAMEPLAY_TOGGLES)&&BROWSER_GAMEPLAY_TOGGLES.every(toggle=>Object.isFrozen(toggle)));
 for(const toggle of BROWSER_GAMEPLAY_TOGGLES){
  assert.match(toggle.storage,/^petz-port\./,'Back Up carries every petz-port. key');assert.match(toggle.control,/^menu\.options\.general_options\./);
  assert.ok(['now','start'].includes(toggle.applies));assert.notEqual(t(toggle.label),toggle.label);assert.notEqual(t(toggle.help),toggle.help);
 }
 assert.equal(t('general.gameplay.title'),'Gameplay');assert.equal(t('general.gameplay.hideCertificate'),LABEL);
 assert.match(t('general.gameplay.hideCertificate.help'),/still earns the Happy Pet Certificate/);
});

test('the setting is off by default, takes the deployment default, keeps a choice under its key and tells its listeners',()=>{
 assert.equal(createBrowserGameplaySettings().hideCertificate.enabled,false);
 assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:true}}).hideCertificate.enabled,true,'PETZ_HIDE_HAPPY_PET_CERTIFICATE=true');
 assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:'true'}}).hideCertificate.enabled,false,'only a boolean is a default');
 for(const stored of[null,'true','false','invalid'])assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:true},storage:{getItem(key){assert.equal(key,KEY);return stored;},setItem(){assert.fail('reading must not write');}}}).hideCertificate.enabled,stored==='true'||stored===null||stored==='invalid',String(stored));
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},events=[],settings=createBrowserGameplaySettings({storage});settings.hideCertificate.subscribe(v=>events.push(v));
 settings.hideCertificate.set(true);settings.hideCertificate.set(true);assert.deepEqual(events,[true]);assert.equal(map.get(KEY),'true');
 assert.equal(createBrowserGameplaySettings({storage}).hideCertificate.enabled,true,'kept for the next start');
 assert.deepEqual(browserGameplayValues(settings),{hideCertificate:true});assert.deepEqual(browserGameplayValues(null),{hideCertificate:false});
 assert.ok(Object.isFrozen(settings));
});

test('the game reads the toggle live, so a change applies at once',()=>{
 const settings=createBrowserGameplaySettings(),flags=browserGameplayWorldFlags(settings);
 assert.equal(flags.hideCertificate,false);settings.hideCertificate.set(true);assert.equal(flags.hideCertificate,true);settings.hideCertificate.set(false);assert.equal(flags.hideCertificate,false);
 assert.equal(browserGameplayWorldFlags(null).hideCertificate,false);assert.ok(Object.isFrozen(flags));
});

test('Gameplay stands in the third column under Playpen Wallpaper: the window is 530 units wide, no taller, and 452 without it',()=>{
 const template={controls:[{id:1},{id:2},{id:9},{id:0x52f}]},layout=browserGeneralOptionsLayout(template),at=id=>layout.controls.find(c=>c.id===id);
 assert.deepEqual([layout.width,layout.height],[530,289]);
 assert.deepEqual([2,9].map(id=>[at(id).x,at(id).y,at(id).width,at(id).height]),[[380,266,70,15],[456,266,70,15]],'Cancel and Help at the right end');
 assert.deepEqual([at(0x52f).x,at(0x52f).y,at(0x52f).width,at(0x52f).height],[356,4,92,114],'Playpen Wallpaper keeps its place');
 const without=browserGeneralOptionsLayout(template,{uiConfiguration:{hidden:[CONTROL]}});
 assert.deepEqual([without.width,without.controls.find(c=>c.id===9).x],[452,378],'hidden by the deployment: no group, the narrower window');
 const settings=createBrowserGameplaySettings(),node=createBrowserGeneralOptionsExtension({gameplay:settings})(doc),box=find(node,LABEL);
 const group=node.children.find(c=>c.dataset.optionsGroup==='gameplay'&&c.getAttribute('role')==='group'),row=rowOf(node,box);
 assert.deepEqual([group.getAttribute('aria-label'),group.style.left,group.style.top,group.style.width,group.style.height],['Gameplay','356px','122px','170px','26px']);
 assert.deepEqual([row.dataset.optionsGroup,row.style.left,row.style.top,row.style.width,row.style.height,row.children[1].textContent],['gameplay','364px','132px','154px','12px',LABEL]);
 assert.deepEqual([box.type,box.checked,box.disabled],['checkbox',false,false]);
 assert.equal(box.title,t('general.gameplay.hideCertificate.help'));assert.equal(row.children[1].title,box.title,'its help is the row\'s tooltip');
 assert.deepEqual(node.focusable(),[box]);
});

test('a tick applies at once; Cancel puts back what the window opened with, a close that keeps leaves it; the deployment hides or locks the box',()=>{
 const settings=createBrowserGameplaySettings(),node=createBrowserGeneralOptionsExtension({gameplay:settings})(doc),box=find(node,LABEL);
 box.checked=true;box.fire('change');assert.equal(settings.hideCertificate.enabled,true,'at once');
 node.finish(2,null,{commandId:2});assert.equal(settings.hideCertificate.enabled,false,'Cancel');
 const kept=createBrowserGameplaySettings(),again=createBrowserGeneralOptionsExtension({gameplay:kept})(doc),tick=find(again,LABEL);
 tick.checked=true;tick.fire('change');again.finish(1,null,{commandId:1});assert.equal(kept.hideCertificate.enabled,true,'the X, Escape and Enter keep it');
 assert.equal(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{hidden:[CONTROL]}})(doc),null);
 assert.equal(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null);
 const locked=find(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{disabled:[CONTROL]}})(doc),LABEL);
 assert.equal(locked.disabled,true);locked.checked=true;locked.fire('change');assert.equal(settings.hideCertificate.enabled,false);
 assert.equal(createBrowserGeneralOptionsExtension({})(doc),null,'no settings, no group');
});

// A phone (as browser-mobile-layout-arrange.test.mjs lays one out): General Options is one scrolling column.
function fakePhone(width,height){
 const frames=[];
 const view=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height,requestAnimationFrame(callback){frames.push(callback);return callback;},
  cancelAnimationFrame(callback){const i=frames.indexOf(callback);if(i>=0)frames.splice(i,1);},
  MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},PointerEvent:class extends Event{}});
 view.visualViewport=Object.assign(new EventTarget(),{width,height,scale:1});
 const page=Object.assign(new EventTarget(),{defaultView:view,activeElement:null,documentElement:{style:{}}});
 const box=()=>({left:8,top:8,right:view.innerWidth-8,bottom:view.innerHeight-8,width:view.innerWidth-16,height:view.innerHeight-16});
 const element=(extra={})=>Object.defineProperties(Object.assign(new EventTarget(),{ownerDocument:page,style:{},querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){},removeAttribute(){},getBoundingClientRect:box}),Object.getOwnPropertyDescriptors(extra));
 const main=element(),viewport=element({get clientWidth(){return view.innerWidth-16;}}),bar=element({offsetHeight:52});
 page.createElement=tag=>{
  const el=Object.assign(new EventTarget(),{tagName:tag.toUpperCase(),style:{},dataset:{},children:[],offsetLeft:0,offsetTop:0,
   appendChild(child){this.children.push(child);child.parentElement=this;return child;},setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[]});
  el.classList={contains:token=>el.className?.split(' ').includes(token)===true};return el;
 };
 return{page,main,viewport,workspace:element(),touchBar:{element:bar,capable:()=>true}};
}

test('on a phone the Gameplay row is a 44-pixel touch row in its group, in the one scrolling column',()=>{
 const p=fakePhone(412,732),extension=createBrowserGeneralOptionsExtension({gameplay:createBrowserGameplaySettings()})(p.page);
 const client=p.page.createElement('div'),dialog=p.page.createElement('div'),ok=p.page.createElement('button');
 client.appendChild(extension);ok.dataset.nativeControlId='1';client.appendChild(ok);
 dialog.dataset.nativeDialogId='128';dialog.querySelector=selector=>selector==='[data-port-general-options]'?extension:null;
 p.workspace.querySelectorAll=selector=>selector==='[data-native-dialog-id]'?[dialog]:[];
 const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar});
 try{
  const group=extension.children.find(el=>el.className==='nd-group'),row=extension.children.find(el=>el.tagName==='LABEL');
  assert.equal(client.style.overflow,'auto','one scrolling column');
  assert.deepEqual([group.style.left,group.style.top,group.style.height],['2px','4px','74px']);
  assert.deepEqual([row.style.left,row.style.top,row.style.height],['12px','30px','44px']);
  assert.equal(ok.style.top,'90px','the window\'s buttons under the groups');
 }finally{layout.dispose();}
});

test('Reset rooms and settings removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(browserSettingsBackupKey(KEY),true);
});

test('the page owns the settings and hands them to either runtime; the worker sends a change back; the game reads them',()=>{
 const page=read('native-application-page.js'),host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js'),game=read('browser-native-application.js');
 assert.ok(page.includes('const gameplaySettings=createBrowserGameplaySettings({storage:optionStorage,uiConfiguration});'));assert.ok(page.includes('owners.gameplay=gameplaySettings;'));
 assert.ok(host.includes('gameplay:gameplay?browserGameplayValues(gameplay):null'));assert.ok(host.includes("case 'gameplay':gameplay?.[data.v?.key]?.set(data.v.value===true);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const gameplay=createBrowserGameplaySettings('));assert.ok(line);
 for(const start of [false,true]){
  const posts=[],pageSettings=createBrowserGameplaySettings();pageSettings.hideCertificate.set(start);
  const make=new Function('createBrowserGameplaySettings','gameplayValues','uiConfiguration','post',line+String.fromCharCode(10)+'return gameplay;');
  const inWorker=make(createBrowserGameplaySettings,browserGameplayValues(pageSettings),{},message=>{posts.push(message);pageSettings[message.v.key].set(message.v.value);});
  assert.equal(inWorker.hideCertificate.enabled,start);inWorker.hideCertificate.set(!start);
  assert.deepEqual(posts,[{k:'gameplay',v:{key:'hideCertificate',value:!start}}]);assert.equal(pageSettings.hideCertificate.enabled,!start);
 }
 const runtimeOptions=worker.split('return createBrowserNativeApplication({')[1].split('framePresenter:')[0];
 assert.match(runtimeOptions,/,gameplay,/,'the game in the worker gets the settings');
 assert.ok(game.includes('world.nativeGameplay=browserGameplayWorldFlags(gameplay);'));assert.ok(game.includes(',skipIntro,gameplay,voiceFeedback,'));
});
