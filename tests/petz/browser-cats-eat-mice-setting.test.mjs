import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,createBrowserCatsEatMiceSetting,BROWSER_CATS_EAT_MICE_KEY,BROWSER_CATS_EAT_MICE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';

// Cats hunt and eat mice (port addition, off by default): the per-browser
// setting, the deployment default's validation, and the two places that handle
// stored settings by key (Reset Game, Back Up). Its box moved from General
// Options' Pets group to Behavior Options' Catz tab on 2026-11-22
// (browser-behavior-panel.test.mjs tests it there); here: General Options no
// longer has it, and has no Pets group.
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const service=(enabled=false)=>{const listeners=new Set();return{enabled,set(v){this.enabled=v;for(const f of listeners)f(v);},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};};
const LABEL='Cats hunt and eat mice';

test('the setting is off by default; a stored choice overrides the deployment default; reading never writes',()=>{
 assert.equal(BROWSER_CATS_EAT_MICE_KEY,'petz-port.cats-eat-mice');assert.equal(BROWSER_CATS_EAT_MICE_CONTROL,'menu.options.behavior_options.cats_eat_mice');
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

test('General Options no longer has the box: given the service it shows nothing for it, and its text is unchanged',()=>{
 assert.equal(JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))['general.catsEatMice'],LABEL);
 const mice=service();assert.equal(createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:mice,growWhileAway:service()})(doc),null,'the moved services alone give no extension');
 const node=createBrowserGeneralOptionsExtension({catsEatMice:mice,rateOverlay:service(true)})(doc);assert.equal(find(node,LABEL),undefined);assert.ok(find(node,'Show FPS / TPS overlay'));
 assert.equal(all(node).some(c=>c.dataset.optionsGroup==='pets'),false,'no Pets group');
 node.finish(2);assert.equal(mice.enabled,false,'closing the dialog does not touch the setting');
});

test('without the Pets group Pet autosave ends the left column, under Warnings and Confirmations',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const node=createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:service(),growWhileAway:service(),petAutosave:createBrowserPetAutosaveSettings()})(doc),groups=Object.fromEntries(node.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,[c.style.top,c.style.height]]));
 assert.deepEqual(groups,{'pet autosave':['223px','39px']});
 assert.deepEqual(['Automatically save active pets','Save every'].map(label=>rowOf(node,find(node,label)).style.top),['233px','246px']);
 for(const label of ['Prevent neglect while put away','Prevent neglect while game is closed',LABEL,'Petz grow up while game is closed'])assert.equal(find(node,label),undefined,label);
 assert.ok(223+39<266,'Pet autosave ends above the Cancel and Help buttons (y 266)');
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
