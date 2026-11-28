// Draw name tags on petz (General Options; port addition, off by default): the per-browser setting, its box in General
// Options (applies at once, Cancel puts it back), the deployment default and control key, Reset Game and Back Up, and
// its way between the page and the game's worker. The tags themselves: browser-pet-name-tags.test.mjs,
// browser-name-tag-frames.test.mjs and tests/shared/browser-name-tags.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout,createBrowserNameTagsSetting,BROWSER_NAME_TAGS_KEY,BROWSER_NAME_TAGS_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {BROWSER_PHOTO_NAME_TAGS_KEY} from '../../web/petz/browser-photo-format-settings.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const LABEL='Draw name tags on petz';

test('the setting is off by default; a stored choice overrides the deployment default; reading never writes',()=>{
 assert.equal(BROWSER_NAME_TAGS_KEY,'petz-port.name-tags');assert.equal(BROWSER_NAME_TAGS_CONTROL,'menu.options.general_options.name_tags');
 assert.equal(createBrowserNameTagsSetting().enabled,false);
 for(const fallback of[false,true])for(const stored of[null,'true','false','invalid']){
  const setting=createBrowserNameTagsSetting({fallback,storage:{getItem(key){assert.equal(key,BROWSER_NAME_TAGS_KEY);return stored;},setItem(){assert.fail('reading must not write');}}});
  assert.equal(setting.enabled,stored==='true'?true:stored==='false'?false:fallback);
 }
 const writes=[],events=[],setting=createBrowserNameTagsSetting({storage:{getItem:()=>null,setItem:(...a)=>writes.push(a)}}),stop=setting.subscribe(v=>events.push(v));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false],'a change is told at once, an unchanged value is not');assert.deepEqual(writes,[[BROWSER_NAME_TAGS_KEY,'true'],[BROWSER_NAME_TAGS_KEY,'false'],[BROWSER_NAME_TAGS_KEY,'true']]);
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};createBrowserNameTagsSetting({storage}).set(true);
 assert.equal(createBrowserNameTagsSetting({storage}).enabled,true,'kept for the next start');
});

test('General Options has the box in a Name Tags group under Day-Night Effects; ticking applies at once and Cancel puts it back',()=>{
 const t=createBrowserI18n().t;assert.equal(t('general.nameTags'),LABEL);assert.equal(t('general.nameTags.title'),'Name Tags');
 assert.equal(createBrowserGeneralOptionsExtension({})(doc),null);
 const setting=createBrowserNameTagsSetting(),heard=[];setting.subscribe(value=>heard.push(value));
 const node=createBrowserGeneralOptionsExtension({nameTags:setting})(doc),box=find(node,LABEL);
 assert.deepEqual([box.type,box.checked,box.disabled],['checkbox',false,false]);
 const group=node.children.find(c=>c.dataset.optionsGroup==='nameTags'&&c.getAttribute('role')==='group'),row=rowOf(node,box);
 assert.deepEqual([group.getAttribute('aria-label'),group.style.left,group.style.top,group.style.width,group.style.height],['Name Tags','182px','146px','170px','26px']);
 assert.deepEqual([row.dataset.optionsGroup,row.style.left,row.style.top,row.style.width,row.children[1].textContent],['nameTags','190px','156px','154px',LABEL]);
 assert.deepEqual(node.focusable(),[box]);
 // In the right column with Backups, which ends it above the dialog's buttons (266).
 const both=createBrowserGeneralOptionsExtension({nameTags:createBrowserNameTagsSetting(),backupReminders:createBrowserNameTagsSetting()})(doc);
 const tops=Object.fromEntries(both.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,[c.style.left,c.style.top,c.style.height]]));
 assert.deepEqual(tops,{backups:['182px','236px','26px'],nameTags:['182px','146px','26px']});
 assert.equal(browserGeneralOptionsLayout({controls:[{id:2}]}).controls[0].y,266,'the dialog is no taller for it');
 box.checked=true;box.fire('change');assert.equal(setting.enabled,true);assert.deepEqual(heard,[true],'applies at once');
 node.finish(2,null,{commandId:2});assert.equal(setting.enabled,false,'Cancel puts back what the dialog opened with');assert.deepEqual(heard,[true,false]);
 // The close box, Escape and Enter (IDOK here; the window has no OK button) keep the change.
 const kept=createBrowserNameTagsSetting(),again=createBrowserGeneralOptionsExtension({nameTags:kept})(doc),tick=find(again,LABEL);
 tick.checked=true;tick.fire('change');again.finish(1,null,{commandId:1});assert.equal(kept.enabled,true);
 // A setting that is on shows ticked, and a change made elsewhere while the dialog is open shows too.
 const on=createBrowserNameTagsSetting({fallback:true}),shown=createBrowserGeneralOptionsExtension({nameTags:on})(doc);
 assert.equal(find(shown,LABEL).checked,true);on.set(false);assert.equal(find(shown,LABEL).checked,false);
});

test('a deployment hides or locks the box with its control key',()=>{
 const setting=createBrowserNameTagsSetting();
 assert.equal(createBrowserGeneralOptionsExtension({nameTags:setting,uiConfiguration:{hidden:[BROWSER_NAME_TAGS_CONTROL]}})(doc),null);
 assert.equal(createBrowserGeneralOptionsExtension({nameTags:setting,uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null);
 const locked=find(createBrowserGeneralOptionsExtension({nameTags:setting,uiConfiguration:{disabled:[BROWSER_NAME_TAGS_CONTROL]}})(doc),LABEL);
 assert.equal(locked.disabled,true);locked.checked=true;locked.fire('change');assert.equal(setting.enabled,false);assert.equal(locked.checked,false);
});

test('the deployment default is an optional boolean',async()=>{
 const load=value=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],nameTags:value})}));
 for(const value of[undefined,true,false])assert.equal((await load(value)).nameTags,value);
 for(const value of['true',null,1])await assert.rejects(load(value),/name tags setting/);
});

test('Reset Game removes both stored choices and Back Up carries them',async()=>{
 const map=new Map([[BROWSER_NAME_TAGS_KEY,'true'],[BROWSER_PHOTO_NAME_TAGS_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);
 assert.equal(browserSettingsBackupKey(BROWSER_NAME_TAGS_KEY),true);assert.equal(browserSettingsBackupKey(BROWSER_PHOTO_NAME_TAGS_KEY),true);
});

test('the page makes the setting from its storage and the deployment default and hands it to either runtime',()=>{
 const page=read('native-application-page.js');
 assert.ok(page.includes("const nameTagsSetting=createBrowserNameTagsSetting({storage:optionStorage,fallback:uiConfiguration.nameTags===true});"));
 assert.ok(page.includes('growWhileAway:growWhileAwaySetting,nameTags:nameTagsSetting,'));
 // The worker's copy starts from the page's value and posts each change; the page's owner stores it.
 const host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js');
 assert.ok(host.includes("nameTags:nameTags?nameTags.enabled===true:uiConfiguration.nameTags===true});"));
 assert.ok(host.includes("case 'nameTags':nameTags?.set(data.v);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const nameTags=createBrowserNameTagsSetting('));assert.ok(line);
 for(const start of [false,true]){
  const posts=[],pageSetting=createBrowserNameTagsSetting({fallback:start}),make=new Function('createBrowserNameTagsSetting','tagsOn','post',line+String.fromCharCode(10)+'return nameTags;');
  const inWorker=make(createBrowserNameTagsSetting,pageSetting.enabled,message=>{posts.push(message);pageSetting.set(message.v);});
  assert.equal(inWorker.enabled,start);inWorker.set(!start);
  assert.deepEqual(posts,[{k:'nameTags',v:!start}]);assert.equal(pageSetting.enabled,!start);
 }
 assert.ok(worker.includes('catsEatMice,growWhileAway,nameTags,framePresenter:'),'the game in the worker gets the setting');
 // The game's General Options gets the setting, and the game shows or hides the tags when it changes.
 const game=read('browser-native-application.js');
 assert.ok(game.includes('generalOptionsExtension=createBrowserGeneralOptionsExtension({uiConfiguration,roomDownloads,frameRate,rateOverlay,gpuDrawing,nameTags,'));
 assert.ok(game.includes('useNameTags=()=>petNameTags.use({on:nameTags?nameTags.enabled===true:uiConfiguration.nameTags===true,photos:photoFormat?.nameTags===true});useNameTags();nameTags?.subscribe(useNameTags);photoFormat?.subscribe?.(useNameTags);'));
});
