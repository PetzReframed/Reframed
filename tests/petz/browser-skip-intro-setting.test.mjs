// General Options > Skip the intro (port addition, off by default): the per-browser setting, its box in the port's
// part of General Options (applies to the next start; Cancel puts it back), its control key, Reset Game and Back Up,
// its way between the page and the game's worker, and the start's decision (native-application-initialization.js):
// no Intro pages while it is on, whatever First Time Run, PETZ_INTRO_ALWAYS and the species say.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,createBrowserSkipIntroSetting,createBrowserNameTagsSetting,BROWSER_SKIP_INTRO_KEY,BROWSER_SKIP_INTRO_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const LABEL='Skip the intro';

test('the setting is off by default, kept under its own key and told to its listeners',()=>{
 assert.equal(BROWSER_SKIP_INTRO_KEY,'petz-port.skip-intro');assert.equal(BROWSER_SKIP_INTRO_CONTROL,'menu.options.general_options.skip_intro');
 assert.equal(createBrowserSkipIntroSetting().enabled,false);
 for(const stored of[null,'true','false','invalid'])assert.equal(createBrowserSkipIntroSetting({storage:{getItem(key){assert.equal(key,BROWSER_SKIP_INTRO_KEY);return stored;},setItem(){assert.fail('reading must not write');}}}).enabled,stored==='true');
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},events=[],setting=createBrowserSkipIntroSetting({storage});setting.subscribe(v=>events.push(v));
 setting.set(true);setting.set(true);assert.deepEqual(events,[true]);assert.equal(map.get(BROWSER_SKIP_INTRO_KEY),'true');
 assert.equal(createBrowserSkipIntroSetting({storage}).enabled,true,'kept for the next start');
});

test('desktop skips by default and remembers both restoring and skipping Welcome across launches',()=>{
 const data=new Map(),storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
 const launch=()=>createBrowserSkipIntroSetting({storage,fallback:true});
 assert.equal(launch().enabled,true);
 launch().set(false);assert.equal(launch().enabled,false);
 launch().set(true);assert.equal(launch().enabled,true);
});

test('General Options has the box in an Intro group under Pet autosave; Cancel puts it back and OK keeps it',()=>{
 const t=createBrowserI18n().t;assert.equal(t('general.skipIntro'),LABEL);assert.equal(t('general.intro.title'),'Intro');
 const setting=createBrowserSkipIntroSetting(),node=createBrowserGeneralOptionsExtension({skipIntro:setting})(doc),box=find(node,LABEL);
 assert.deepEqual([box.type,box.checked,box.disabled],['checkbox',false,false]);
 const group=node.children.find(c=>c.dataset.optionsGroup==='intro'&&c.getAttribute('role')==='group'),row=rowOf(node,box);
 assert.deepEqual([group.getAttribute('aria-label'),group.style.left,group.style.top,group.style.width,group.style.height],['Intro','182px','237px','170px','25px']);
 assert.deepEqual([row.dataset.optionsGroup,row.style.left,row.style.top,row.style.width,row.children[1].textContent],['intro','190px','247px','154px',LABEL]);
 assert.deepEqual(node.focusable(),[box]);
 // Between Pet autosave (189 to 235) and Name Tags (264) in the right column.
 const both=createBrowserGeneralOptionsExtension({skipIntro:createBrowserSkipIntroSetting(),nameTags:createBrowserNameTagsSetting()})(doc);
 const groups=Object.fromEntries(both.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,[parseInt(c.style.top),parseInt(c.style.height)]]));
 assert.ok(groups.intro[0]>=235&&groups.intro[0]+groups.intro[1]<groups.nameTags[0],JSON.stringify(groups));
 box.checked=true;box.fire('change');assert.equal(setting.enabled,true);
 node.finish(2,null,{commandId:2});assert.equal(setting.enabled,false,'Cancel puts back what the dialog opened with');
 const kept=createBrowserSkipIntroSetting(),again=createBrowserGeneralOptionsExtension({skipIntro:kept})(doc),tick=find(again,LABEL);
 tick.checked=true;tick.fire('change');again.finish(1,null,{commandId:1});assert.equal(kept.enabled,true);
});

test('a deployment hides or locks the box with its control key',()=>{
 const setting=createBrowserSkipIntroSetting();
 assert.equal(createBrowserGeneralOptionsExtension({skipIntro:setting,uiConfiguration:{hidden:[BROWSER_SKIP_INTRO_CONTROL]}})(doc),null);
 assert.equal(createBrowserGeneralOptionsExtension({skipIntro:setting,uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null);
 const locked=find(createBrowserGeneralOptionsExtension({skipIntro:setting,uiConfiguration:{disabled:[BROWSER_SKIP_INTRO_CONTROL]}})(doc),LABEL);
 assert.equal(locked.disabled,true);locked.checked=true;locked.fire('change');assert.equal(setting.enabled,false);
});

test('Reset Game removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[BROWSER_SKIP_INTRO_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(browserSettingsBackupKey(BROWSER_SKIP_INTRO_KEY),true);
});

test('the page owns the setting and hands it to either runtime; the worker sends a change back',()=>{
 const page=read('native-application-page.js'),host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js'),game=read('browser-native-application.js');
 assert.ok(page.includes('const skipIntroSetting=createBrowserSkipIntroSetting({storage:optionStorage,fallback:uiConfiguration.desktopBuild});'));
 assert.ok(page.includes('if(uiConfiguration.desktopBuild)uiConfiguration={...uiConfiguration,introAlways:true,skipPregame:false};'));
 assert.ok(page.includes('nameTags:nameTagsSetting,skipIntro:skipIntroSetting,'));
 assert.ok(host.includes('skipIntro:skipIntro?.enabled===true,'));assert.ok(host.includes("case 'skipIntro':skipIntro?.set(data.v);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const skipIntro=createBrowserSkipIntroSetting('));assert.ok(line);
 for(const start of [false,true]){
  const posts=[],pageSetting=createBrowserSkipIntroSetting(),make=new Function('createBrowserSkipIntroSetting','skip','post',line+String.fromCharCode(10)+'return skipIntro;');
  pageSetting.set(start);const inWorker=make(createBrowserSkipIntroSetting,pageSetting.enabled,message=>{posts.push(message);pageSetting.set(message.v);});
  assert.equal(inWorker.enabled,start);inWorker.set(!start);assert.deepEqual(posts,[{k:'skipIntro',v:!start}]);assert.equal(pageSetting.enabled,!start);
 }
 const runtimeOptions=worker.split('return createBrowserNativeApplication({')[1].split('framePresenter:')[0];
 assert.match(runtimeOptions,/,skipIntro,/,'the game in the worker gets the setting');
 // The game reads it when it starts, and its General Options gets the box.
 assert.ok(game.includes('world.nativeIntroSkipped=skipIntro?.enabled===true;'));
 assert.ok(game.includes('createBrowserGeneralOptionsExtension({uiConfiguration,roomDownloads,frameRate,rateOverlay,gpuDrawing,nameTags,skipIntro,'));
});

test('a start shows the Intro pages on First Time Run, with PETZ_INTRO_ALWAYS or a changed species, and never while Skip the intro is on',()=>{
 // The decision as native-application-initialization.js (402570) makes it, run with a stand-in Shell and world.
 const source=read('native-application-initialization.js'),from=source.indexOf('let displayOptions='),to=source.indexOf('if(displayOptions){',from);
 assert.ok(from>0&&to>from);
 const decide=new Function('shell','world',source.slice(from,to)+String.fromCharCode(10)+'return displayOptions;');
 for(const firstRun of[0,1])for(const always of[false,true])for(const species of[2,1])for(const skipped of[false,true]){
  const shell=()=>({flag1d:firstRun,field278:2,field27c:species}),world={nativeIntroAlways:always,nativeIntroSkipped:skipped};
  assert.equal(decide(shell,world),!skipped&&(firstRun===1||always||species!==2),JSON.stringify({firstRun,always,species,skipped}));
 }
});
