// General Options > Gameplay (port addition, docs petz/interface/options-windows.md): its toggles from one descriptor list
// (BROWSER_GAMEPLAY_TOGGLES), the first "Don't show the Happy Pet Certificate": the per-browser setting with its
// deployment default and control key, the group at the upper left and on a phone, Cancel, Reset rooms and settings,
// Back Up, the way between the page and the game's worker, and what the game reads. The game's side is in
// native-happy-pet-certificate.test.mjs and native-happy-pet-certificate-original.test.mjs.
// The list also carries switches whose check boxes are rows of the Scene menu (menu:'scene'): kept, carried and
// read like the others, with no row in the Gameplay group.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BROWSER_GAMEPLAY_TOGGLES,createBrowserGameplaySettings,browserGameplayValues,browserGameplayWorldFlags,createBrowserGeneralOptionsExtension,createBrowserSkipIntroSetting,BROWSER_SKIP_INTRO_KEY} from '../../web/petz/browser-general-options-extension.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {BROWSER_PET_LIMIT_CONTROL,createBrowserPetLimitSetting} from '../../web/shared/browser-pet-limit-setting.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';
import {BROWSER_SCENE_ROWS,browserSceneRowKeys} from '../../web/shared/browser-application-menu-platform.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',title:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const t=createBrowserI18n().t,LABEL="Don't Show The Happy Pet Certificate";
const KEY='petz-port.hide-happy-pet-certificate',CONTROL='menu.options.general_options.hide_happy_pet_certificate';
const TRAVEL_KEY='petz-port.skip-travel-intros',TRAVEL_CONTROL='menu.options.general_options.skip_travel_intros',TRAVEL_LABEL='Skip Travel Intros';
const ANTS_KEY='petz-port.disable-ants',COCKROACHES_KEY='petz-port.disable-cockroaches',FAUCET_KEY='petz-port.leaking-faucet',FRIDGE_HUM_KEY='petz-port.disable-refrigerator-hum',MOSQUITO_KEY='petz-port.disable-mosquito',SHIP_KEY='petz-port.disable-ship';

test('the Gameplay group is one descriptor a toggle; the certificate toggle has its keys, its default and plain words',()=>{
 assert.deepEqual(BROWSER_GAMEPLAY_TOGGLES.map(toggle=>({...toggle})),[
  {key:'hideCertificate',label:'general.gameplay.hideCertificate',help:'general.gameplay.hideCertificate.help',storage:KEY,control:CONTROL,config:'hideHappyPetCertificate',fallback:true,applies:'now'},
  {key:'skipTravelIntros',label:'general.gameplay.skipTravelIntros',help:'general.gameplay.skipTravelIntros.help',storage:TRAVEL_KEY,control:TRAVEL_CONTROL,fallback:false,applies:'now'},
  {key:'familiesInAllRooms',label:'general.gameplay.familiesInAllRooms',help:'general.gameplay.familiesInAllRooms.help',storage:'petz-port.families-in-all-rooms',control:'menu.options.general_options.families_in_all_rooms',fallback:false,applies:'now'},
  {key:'disableAnts',label:'menu.scene.disableAnts',storage:ANTS_KEY,control:'menu.scene.disable_ants',fallback:false,applies:'now',menu:'scene'},
  {key:'disableCockroaches',label:'menu.scene.disableCockroaches',storage:COCKROACHES_KEY,control:'menu.scene.disable_cockroaches',fallback:false,applies:'now',menu:'scene'},
  {key:'leakingFaucet',label:'menu.scene.leakingFaucet',storage:FAUCET_KEY,control:'menu.scene.leaking_faucet',fallback:true,applies:'now',menu:'scene'},
  {key:'disableRefrigeratorHum',label:'menu.scene.disableRefrigeratorHum',storage:FRIDGE_HUM_KEY,control:'menu.scene.disable_refrigerator_hum',fallback:false,applies:'now',menu:'scene'},
  {key:'disableMosquito',label:'menu.scene.disableMosquito',storage:MOSQUITO_KEY,control:'menu.scene.disable_mosquito',fallback:false,applies:'now',menu:'scene'},
  {key:'disableShip',label:'menu.scene.disableShip',storage:SHIP_KEY,control:'menu.scene.disable_ship',fallback:false,applies:'now',menu:'scene'},
 ]);
 assert.ok(Object.isFrozen(BROWSER_GAMEPLAY_TOGGLES)&&BROWSER_GAMEPLAY_TOGGLES.every(toggle=>Object.isFrozen(toggle)));
 for(const toggle of BROWSER_GAMEPLAY_TOGGLES){
  assert.match(toggle.storage,/^petz-port\./,'Back Up carries every petz-port. key');
  assert.ok(['now','start'].includes(toggle.applies));assert.notEqual(t(toggle.label),toggle.label);
  // A row of the Scene menu is keyed as that menu's row (browserSceneRowKeys) and has no tooltip.
  if(toggle.menu==='scene'){assert.deepEqual([browserSceneRowKeys(BROWSER_SCENE_ROWS.find(row=>row.caption===toggle.label).kind)[1],toggle.help],[toggle.control,undefined]);continue;}
  assert.match(toggle.control,/^menu\.options\.general_options\./);assert.notEqual(t(toggle.help),toggle.help);
 }
 assert.equal(t('general.gameplay.title'),'Gameplay');assert.equal(t('general.gameplay.hideCertificate'),LABEL);
 assert.match(t('general.gameplay.hideCertificate.help'),/still earns the Happy Pet Certificate/);
 assert.equal(t('general.gameplay.skipTravelIntros'),TRAVEL_LABEL);assert.match(t('general.gameplay.skipTravelIntros.help'),/panoramic travel scene/);
});

test('the setting is on by default, takes the deployment default, keeps a choice under its key and tells its listeners',()=>{
 assert.equal(createBrowserGameplaySettings().hideCertificate.enabled,true);
 assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:false}}).hideCertificate.enabled,false,'PETZ_HIDE_HAPPY_PET_CERTIFICATE=false');
 assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:'false'}}).hideCertificate.enabled,true,'only a boolean is a default');
 for(const stored of[null,'true','false','invalid'])assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:false},storage:{getItem:key=>key===KEY?stored:null,setItem(){assert.fail('reading must not write');}}}).hideCertificate.enabled,stored==='true',String(stored));
 for(const stored of[null,'true','false','invalid'])assert.equal(createBrowserGameplaySettings({uiConfiguration:{hideHappyPetCertificate:true},storage:{getItem:key=>key===KEY?stored:null,setItem(){assert.fail('reading must not write');}}}).hideCertificate.enabled,stored!=='false',String(stored));
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},events=[],settings=createBrowserGameplaySettings({storage});settings.hideCertificate.subscribe(v=>events.push(v));
 settings.hideCertificate.set(false);settings.hideCertificate.set(false);assert.deepEqual(events,[false]);assert.equal(map.get(KEY),'false');
 assert.equal(createBrowserGameplaySettings({storage}).hideCertificate.enabled,false,'kept for the next start');
 assert.deepEqual(browserGameplayValues(settings),{hideCertificate:false,skipTravelIntros:false,familiesInAllRooms:false,disableAnts:false,disableCockroaches:false,leakingFaucet:true,disableRefrigeratorHum:false,disableMosquito:false,disableShip:false});assert.deepEqual(browserGameplayValues(null),{hideCertificate:true,skipTravelIntros:false,familiesInAllRooms:false,disableAnts:false,disableCockroaches:false,leakingFaucet:true,disableRefrigeratorHum:false,disableMosquito:false,disableShip:false});
 for(const initial of [{},{disableAnts:true}])assert.equal(createBrowserGameplaySettings({initial}).hideCertificate.enabled,true,'missing initial value retains the default');
 assert.equal(createBrowserGameplaySettings({initial:{hideCertificate:false}}).hideCertificate.enabled,false,'an explicit worker value overrides the default');
 assert.ok(Object.isFrozen(settings));
});

test('the game reads the toggle live, so a change applies at once',()=>{
 const settings=createBrowserGameplaySettings(),flags=browserGameplayWorldFlags(settings);
 assert.equal(flags.hideCertificate,true);settings.hideCertificate.set(false);assert.equal(flags.hideCertificate,false);settings.hideCertificate.set(true);assert.equal(flags.hideCertificate,true);
 assert.equal(browserGameplayWorldFlags(null).hideCertificate,true);assert.ok(Object.isFrozen(flags));
});

test('travel intros default on and the saved skip choice is live and independent of startup Intro pages',()=>{
 for(const stored of [null,'false','invalid','true']){
  const settings=createBrowserGameplaySettings({storage:{getItem:key=>key===TRAVEL_KEY?stored:null}});
  assert.equal(settings.skipTravelIntros.enabled,stored==='true');
 }
 const map=new Map([[BROWSER_SKIP_INTRO_KEY,'true']]),storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 const settings=createBrowserGameplaySettings({storage}),startup=createBrowserSkipIntroSetting({storage}),flags=browserGameplayWorldFlags(settings),events=[];
 settings.skipTravelIntros.subscribe(value=>events.push(value));
 assert.equal(flags.skipTravelIntros,false);assert.equal(startup.enabled,true);
 settings.skipTravelIntros.set(true);settings.skipTravelIntros.set(true);
 assert.equal(flags.skipTravelIntros,true);assert.deepEqual(events,[true]);assert.equal(map.get(TRAVEL_KEY),'true');
 assert.equal(createBrowserGameplaySettings({storage}).skipTravelIntros.enabled,true);
 startup.set(false);assert.equal(flags.skipTravelIntros,true);settings.skipTravelIntros.set(false);
 assert.equal(flags.skipTravelIntros,false);assert.equal(startup.enabled,false);assert.equal(settings.hideCertificate.enabled,true);
});

test('Gameplay stands at the upper left, with the certificate toggle below the other gameplay choices',()=>{
 const open=hidden=>createBrowserGeneralOptionsExtension({gameplay:createBrowserGameplaySettings(),petLimit:createBrowserPetLimitSetting(),uiConfiguration:{hidden}})(doc);
 const node=open([]),box=find(node,LABEL),limit=find(node,'Maximum Pets Out'),without=open([BROWSER_PET_LIMIT_CONTROL]);
 const group=node.children.find(c=>c.dataset.optionsGroup==='gameplay'&&c.getAttribute('role')==='group'),row=rowOf(node,box);
 assert.deepEqual([group.getAttribute('aria-label'),group.style.left,group.style.top,group.style.width,group.style.height],['Gameplay','4px','4px','170px','91px']);
 assert.deepEqual([row.dataset.optionsGroup,row.style.left,row.style.top,row.style.width,row.style.height,row.children[1].textContent],['gameplay','12px','53px','154px','12px',LABEL]);
 assert.equal(find(without,'Gameplay').style.height,'78px');assert.equal(rowOf(without,find(without,LABEL)).style.top,'40px');
 assert.deepEqual([box.type,box.checked,box.disabled],['checkbox',true,false]);
 assert.equal(box.title,t('general.gameplay.hideCertificate.help'));assert.equal(row.children[1].title,box.title,'its help is the row\'s tooltip');
 assert.deepEqual(node.focusable(),[limit,box,find(node,TRAVEL_LABEL),find(node,'Parents And Babies In Every Room')]);
 for(const name of ['Disable Ants','Disable Cockroaches','Disable Leaking Faucet','Disable Refrigerator Hum'])assert.equal(find(node,name),undefined,name+' is a row of the Scene menu');
});

test('the two Scene switches are off by default, kept under their keys and read live by the game',()=>{
 const map=new Map(),storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)},settings=createBrowserGameplaySettings({storage}),flags=browserGameplayWorldFlags(settings);
 for(const [key,stored] of [['disableAnts',ANTS_KEY],['disableCockroaches',COCKROACHES_KEY],['disableRefrigeratorHum',FRIDGE_HUM_KEY],['disableMosquito',MOSQUITO_KEY],['disableShip',SHIP_KEY]]){
  assert.equal(flags[key],false);settings[key].set(true);assert.equal(flags[key],true);assert.equal(map.get(stored),'true');
  assert.equal(createBrowserGameplaySettings({storage})[key].enabled,true,'kept for the next start');
  settings[key].set(false);assert.equal(flags[key],false);
 }
});

test('Leaking Faucet defaults on and a saved off choice survives reload and missing worker initial values',()=>{
 for(const stored of [null,'true','false','invalid']){
  const settings=createBrowserGameplaySettings({storage:{getItem:key=>key===FAUCET_KEY?stored:null}});
  assert.equal(settings.leakingFaucet.enabled,stored!=='false',String(stored));
 }
 const map=new Map(),storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 const settings=createBrowserGameplaySettings({storage}),flags=browserGameplayWorldFlags(settings),heard=[];
 settings.leakingFaucet.subscribe(value=>heard.push(value));
 assert.equal(flags.leakingFaucet,true);settings.leakingFaucet.set(false);settings.leakingFaucet.set(false);
 assert.equal(flags.leakingFaucet,false);assert.equal(map.get(FAUCET_KEY),'false');assert.deepEqual(heard,[false]);
 assert.equal(createBrowserGameplaySettings({storage}).leakingFaucet.enabled,false);
 settings.leakingFaucet.set(true);assert.equal(flags.leakingFaucet,true);
 assert.equal(browserGameplayWorldFlags(null).leakingFaucet,true);
 for(const initial of [{},{disableAnts:true}])assert.equal(createBrowserGameplaySettings({initial}).leakingFaucet.enabled,true,'missing initial value retains the default');
 assert.equal(createBrowserGameplaySettings({initial:{leakingFaucet:false}}).leakingFaucet.enabled,false,'an explicit worker value overrides the default');
});

test('a change applies at once; Cancel puts back what the window opened with, a close that keeps leaves it; the deployment hides or locks the box',()=>{
 const settings=createBrowserGameplaySettings(),node=createBrowserGeneralOptionsExtension({gameplay:settings})(doc),box=find(node,LABEL);
 box.checked=false;box.fire('change');assert.equal(settings.hideCertificate.enabled,false,'at once');
 node.finish(2,null,{commandId:2});assert.equal(settings.hideCertificate.enabled,true,'Cancel');
 const kept=createBrowserGameplaySettings(),again=createBrowserGeneralOptionsExtension({gameplay:kept})(doc),tick=find(again,LABEL);
 tick.checked=false;tick.fire('change');again.finish(1,null,{commandId:1});assert.equal(kept.hideCertificate.enabled,false,'the X, Escape and Enter keep it');
 const hidden=createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{hidden:[CONTROL]}})(doc);
 assert.equal(find(hidden,LABEL),undefined);assert.ok(find(hidden,TRAVEL_LABEL));
 assert.equal(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{hidden:[CONTROL,TRAVEL_CONTROL,'menu.options.general_options.families_in_all_rooms']}})(doc),null);
 assert.equal(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null);
 const locked=find(createBrowserGeneralOptionsExtension({gameplay:settings,uiConfiguration:{disabled:[CONTROL]}})(doc),LABEL);
 assert.equal(locked.disabled,true);locked.checked=false;locked.fire('change');assert.equal(settings.hideCertificate.enabled,true);
 assert.equal(createBrowserGeneralOptionsExtension({})(doc),null,'no settings, no group');
});

test('the localized travel-intro checkbox applies immediately, rolls back on Cancel, and obeys its own policy key',()=>{
 const settings=createBrowserGameplaySettings(),flags=browserGameplayWorldFlags(settings);
 const i18n=createBrowserI18n({messages:{'general.gameplay.skipTravelIntros':'Direct travel','general.gameplay.skipTravelIntros.help':'Omit panoramic scenes.'}});
 const open=uiConfiguration=>createBrowserGeneralOptionsExtension({gameplay:settings,i18n,uiConfiguration})(doc);
 const node=open(),box=find(node,'Direct travel');assert.equal(box.title,'Omit panoramic scenes.');
 box.checked=true;box.fire('change');assert.equal(flags.skipTravelIntros,true);node.finish(2,null,{commandId:2});assert.equal(flags.skipTravelIntros,false);
 const kept=open(),choice=find(kept,'Direct travel');choice.checked=true;choice.fire('change');kept.finish(1,null,{commandId:1});assert.equal(flags.skipTravelIntros,true);
 const hidden=open({hidden:[TRAVEL_CONTROL]});assert.equal(find(hidden,'Direct travel'),undefined);assert.ok(find(hidden,LABEL));
 const locked=find(open({disabled:[TRAVEL_CONTROL]}),'Direct travel');assert.equal(locked.disabled,true);
 locked.checked=false;locked.fire('change');assert.equal(flags.skipTravelIntros,true);assert.equal(locked.checked,true);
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

test('on a phone Gameplay opens the scrolling column with Room Set, Maximum Pets Out and the four port toggles; the hidden native mouse holes box takes no row',()=>{
 const p=fakePhone(412,732),extension=createBrowserGeneralOptionsExtension({gameplay:createBrowserGameplaySettings(),petLimit:createBrowserPetLimitSetting(),nameTags:{enabled:false,set(){}},uiConfiguration:{roomSet:'restored'},onOptionsRequest(){}})(p.page);
 const client=p.page.createElement('div'),dialog=p.page.createElement('div'),ok=p.page.createElement('button');
 const mouse=p.page.createElement('button');mouse.dataset.nativeControlId=String(0x3fb);
 Object.assign(mouse.style,{left:'12px',top:'27px',width:'154px',height:'12px',display:'none'}); //as the layout hides it (browserGeneralOptionsLayout)
 client.appendChild(mouse);client.appendChild(extension);ok.dataset.nativeControlId='1';client.appendChild(ok);
 dialog.dataset.nativeDialogId='128';dialog.querySelector=selector=>selector==='[data-port-general-options]'?extension:null;
 p.workspace.querySelectorAll=selector=>selector==='[data-native-dialog-id]'?[dialog]:[];
 const layout=createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar});
 try{
  const group=extension.children.find(el=>el.className==='nd-group');
  const rows=extension.children.filter(el=>el.tagName==='LABEL');
  assert.deepEqual(rows.map(row=>row.children[1].textContent),['Room Set','Maximum Pets Out','Draw Name Tags On Petz',LABEL,TRAVEL_LABEL,'Parents And Babies In Every Room']);
  assert.equal(client.style.overflow,'auto','one scrolling column');
  assert.deepEqual([group.style.left,group.style.top,group.style.height],['2px','4px','314px']);
  for(const [i,row] of rows.entries()){
   assert.deepEqual([row.style.left,row.style.top,row.style.height],['12px',(30+i*48)+'px','44px']);
  }
  assert.deepEqual([mouse.style.display,mouse.style.top],['none','27px']);
  assert.equal(ok.style.top,'330px');
 }finally{layout.dispose();}
});

test('Reset rooms and settings removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[KEY,'false'],[TRAVEL_KEY,'true'],[ANTS_KEY,'true'],[COCKROACHES_KEY,'true'],[FAUCET_KEY,'false'],[FRIDGE_HUM_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);for(const key of [KEY,TRAVEL_KEY,ANTS_KEY,COCKROACHES_KEY,FAUCET_KEY,FRIDGE_HUM_KEY])assert.equal(browserSettingsBackupKey(key),true,key);
 assert.equal(createBrowserGameplaySettings({storage}).hideCertificate.enabled,true,'Reset restores the enabled hide-certificate default');
 assert.equal(createBrowserGameplaySettings({storage}).leakingFaucet.enabled,true,'Reset restores the enabled faucet default');
});

test('the page owns the settings and hands them to either runtime; the worker sends a change back; the game reads them',()=>{
 const page=read('native-application-page.js'),host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js'),game=read('browser-native-application.js');
 assert.ok(page.includes('const gameplaySettings=createBrowserGameplaySettings({storage:optionStorage,uiConfiguration});'));assert.ok(page.includes('owners.gameplay=gameplaySettings;'));
 assert.ok(host.includes('gameplay:gameplay?browserGameplayValues(gameplay):null'));assert.ok(host.includes("case 'gameplay':gameplay?.[data.v?.key]?.set(data.v.value===true);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const gameplay=createBrowserGameplaySettings('));assert.ok(line);
 for(const key of ['hideCertificate','skipTravelIntros','familiesInAllRooms','disableAnts','disableCockroaches','leakingFaucet','disableRefrigeratorHum','disableMosquito','disableShip'])for(const start of [false,true]){
  const posts=[],pageSettings=createBrowserGameplaySettings();pageSettings[key].set(start);
  const make=new Function('createBrowserGameplaySettings','gameplayValues','uiConfiguration','post',line+String.fromCharCode(10)+'return gameplay;');
  const inWorker=make(createBrowserGameplaySettings,browserGameplayValues(pageSettings),{},message=>{posts.push(message);pageSettings[message.v.key].set(message.v.value);});
  assert.equal(inWorker[key].enabled,start);inWorker[key].set(!start);
  assert.deepEqual(posts,[{k:'gameplay',v:{key,value:!start}}]);assert.equal(pageSettings[key].enabled,!start);
 }
 const runtimeOptions=worker.split('return createBrowserNativeApplication({')[1].split('framePresenter:')[0];
 assert.match(runtimeOptions,/,gameplay,/,'the game in the worker gets the settings');
 assert.ok(game.includes('world.nativeGameplay=browserGameplayWorldFlags(gameplay);'));
 const generalOptions=game.match(/\bgeneralOptionsExtension\s*=\s*createBrowserGeneralOptionsExtension\s*\(\s*\{([^{}]*)\}\s*\)/);
 assert.ok(generalOptions,'the runtime constructs the General Options extension');
 const optionKeys=generalOptions[1].split(',').map(property=>property.split(':')[0].trim());
 for(const key of ['skipIntro','gameplay','voiceFeedback'])assert.ok(optionKeys.includes(key),key+' reaches General Options');
});
