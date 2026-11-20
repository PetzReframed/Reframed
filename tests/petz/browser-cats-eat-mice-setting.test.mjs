import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,createBrowserCatsEatMiceSetting,BROWSER_CATS_EAT_MICE_KEY,BROWSER_CATS_EAT_MICE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';

// Cats hunt and eat mice (port addition, off by default): the per-browser
// setting, its General Options box in the Pets group, the deployment default's
// validation, and the two places that handle stored settings by key (Reset
// Game, Back Up).
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const service=(enabled=false)=>{const listeners=new Set();return{enabled,set(v){this.enabled=v;for(const f of listeners)f(v);},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};};
const LABEL='Cats hunt and eat mice';

test('the setting is off by default; a stored choice overrides the deployment default; reading never writes',()=>{
 assert.equal(BROWSER_CATS_EAT_MICE_KEY,'petz-port.cats-eat-mice');assert.equal(BROWSER_CATS_EAT_MICE_CONTROL,'menu.options.general_options.cats_eat_mice');
 assert.equal(createBrowserCatsEatMiceSetting().enabled,false);
 for(const fallback of[false,true])for(const stored of[null,'true','false','invalid']){
  const setting=createBrowserCatsEatMiceSetting({fallback,storage:{getItem(key){assert.equal(key,BROWSER_CATS_EAT_MICE_KEY);return stored;},setItem(){assert.fail('reading must not write');}}});
  assert.equal(setting.enabled,stored==='true'?true:stored==='false'?false:fallback);
 }
 const writes=[],events=[],setting=createBrowserCatsEatMiceSetting({storage:{getItem:()=>null,setItem:(...a)=>writes.push(a)}}),stop=setting.subscribe(v=>events.push(v));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false]);assert.deepEqual(writes,[[BROWSER_CATS_EAT_MICE_KEY,'true'],[BROWSER_CATS_EAT_MICE_KEY,'false'],[BROWSER_CATS_EAT_MICE_KEY,'true']]);
 const denied=createBrowserCatsEatMiceSetting({storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}}});denied.set(true);assert.equal(denied.enabled,true,'kept for the session without storage');
});

test('General Options > Pets shows the box as a third row; Cancel restores it and OK keeps it',()=>{
 assert.equal(JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))['general.catsEatMice'],LABEL);
 const mice=service(),node=createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:mice})(doc),box=find(node,LABEL);
 assert.equal(box.type,'checkbox');assert.equal(box.checked,false);assert.equal(box.disabled,false);assert.equal(rowOf(node,box).dataset.optionsGroup,'pets');
 const group=node.children.find(c=>c.dataset.optionsGroup==='pets'&&c.getAttribute('role')==='group');assert.deepEqual([group.style.top,group.style.height],['189px','52px']);
 assert.deepEqual(['Prevent neglect while put away','Prevent neglect while game is closed',LABEL].map(label=>rowOf(node,find(node,label)).style.top),['200px','213px','226px']);
 box.checked=true;box.fire('change');assert.equal(mice.enabled,true,'a change applies at once');
 mice.set(false);assert.equal(box.checked,false,'the box follows the setting');box.checked=true;box.fire('change');
 node.finish(2);assert.equal(mice.enabled,false,'Cancel restores the opening choice');
 const kept=createBrowserGeneralOptionsExtension({catsEatMice:mice})(doc);find(kept,LABEL).checked=true;find(kept,LABEL).fire('change');kept.finish(0,null,{commandId:1});assert.equal(mice.enabled,true,'OK keeps it');
 const failed=createBrowserGeneralOptionsExtension({catsEatMice:mice})(doc);find(failed,LABEL).checked=false;find(failed,LABEL).fire('change');failed.finish(0,Error('closed'),{commandId:1});assert.equal(mice.enabled,true,'an error restores it');
});

test('without the box the Pets group and Pet autosave keep their two-row layout',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const tops=options=>{const node=createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),petAutosave:createBrowserPetAutosaveSettings(),...options})(doc),groups=Object.fromEntries(node.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,[c.style.top,c.style.height]]));
  return{groups,rows:['Prevent neglect while put away','Prevent neglect while game is closed','Automatically save active pets','Save every'].map(label=>rowOf(node,find(node,label)).style.top),box:find(node,LABEL)};};
 const original={groups:{pets:['189px','47px'],'pet autosave':['240px','46px']},rows:['201px','219px','251px','269px']};
 const absent=tops({});assert.deepEqual({groups:absent.groups,rows:absent.rows},original);assert.equal(absent.box,undefined);
 const hidden=tops({catsEatMice:service(),uiConfiguration:{hidden:[BROWSER_CATS_EAT_MICE_CONTROL]}});assert.deepEqual({groups:hidden.groups,rows:hidden.rows},original,'a hidden box changes nothing');assert.equal(hidden.box,undefined);
 const shown=tops({catsEatMice:service()});assert.deepEqual(shown.groups,{pets:['189px','52px'],'pet autosave':['245px','46px']});assert.deepEqual(shown.rows,['200px','213px','256px','274px']);
 assert.ok(245+46<294,'Pet autosave still ends above the OK, Cancel and Help buttons (y 294)');
});

test('the policy key hides or disables the box',()=>{
 assert.equal(createBrowserGeneralOptionsExtension({catsEatMice:service(),uiConfiguration:{hidden:[BROWSER_CATS_EAT_MICE_CONTROL]}})(doc),null,'hidden and alone: no extension');
 assert.equal(createBrowserGeneralOptionsExtension({catsEatMice:service(),uiConfiguration:{hidden:['menu.options.general_options']}})(doc),null,'a parent key hides it too');
 const mice=service(),node=createBrowserGeneralOptionsExtension({catsEatMice:mice,uiConfiguration:{disabled:[BROWSER_CATS_EAT_MICE_CONTROL]}})(doc),box=find(node,LABEL);
 assert.equal(box.disabled,true);box.checked=true;box.fire('change');assert.equal(mice.enabled,false);assert.equal(box.checked,false,'a disabled box cannot change the setting');
 assert.equal(node.focusable().includes(box),false);
});

test('the deployment default is an optional boolean',async()=>{
 const load=value=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],catsEatMice:value})}));
 for(const value of[undefined,true,false])assert.equal((await load(value)).catsEatMice,value);
 for(const value of['true',null,1])await assert.rejects(load(value),/cats eat mice setting/);
});

test('Reset Game removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[BROWSER_CATS_EAT_MICE_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);
 assert.equal(browserSettingsBackupKey(BROWSER_CATS_EAT_MICE_KEY),true);
});
