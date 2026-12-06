import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserGeneralOptionsExtension,createBrowserCatsEatMiceSetting,BROWSER_CATS_EAT_MICE_KEY,BROWSER_CATS_EAT_MICE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';

// Cats hunt and eat mice (port addition, off by default): the per-browser
// setting, startup and worker transport, and the two places that handle stored
// settings by key (Reset Game, Back Up). browser-behavior-panel.test.mjs covers
// its checkbox in Behavior Options' Catz tab.
const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const rowOf=(node,box)=>all(node).find(c=>c.children.includes(box));
const service=(enabled=false)=>{const listeners=new Set();return{enabled,set(v){this.enabled=v;for(const f of listeners)f(v);},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};};
const LABEL='Cats Hunt And Eat Mice';

test('the setting is off by default and uses only the stored player choice; reading never writes',()=>{
 assert.equal(BROWSER_CATS_EAT_MICE_KEY,'petz-port.cats-eat-mice');assert.equal(BROWSER_CATS_EAT_MICE_CONTROL,'menu.options.behavior_options.cats_eat_mice');
 assert.equal(createBrowserCatsEatMiceSetting().enabled,false);
 for(const fallback of[false,true])for(const stored of[null,'true','false','invalid']){
  const setting=createBrowserCatsEatMiceSetting({fallback,storage:{getItem(key){assert.equal(key,BROWSER_CATS_EAT_MICE_KEY);return stored;},setItem(){assert.fail('reading must not write');}}});
  assert.equal(setting.enabled,stored==='true');
 }
 const writes=[],events=[],setting=createBrowserCatsEatMiceSetting({storage:{getItem:()=>null,setItem:(...a)=>writes.push(a)}}),stop=setting.subscribe(v=>events.push(v));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false]);assert.deepEqual(writes,[[BROWSER_CATS_EAT_MICE_KEY,'true'],[BROWSER_CATS_EAT_MICE_KEY,'false'],[BROWSER_CATS_EAT_MICE_KEY,'true']]);
 const denied=createBrowserCatsEatMiceSetting({storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}}});denied.set(true);assert.equal(denied.enabled,true,'kept for the session without storage');
});

test('General Options no longer has the box: given the service it shows nothing for it, and its text is unchanged',()=>{
 assert.equal(JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))['general.catsEatMice'],LABEL);
 const mice=service();assert.equal(createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:mice,growWhileAway:service()})(doc),null,'the moved services alone give no extension');
 const node=createBrowserGeneralOptionsExtension({catsEatMice:mice,rateOverlay:service(true)})(doc);assert.equal(find(node,LABEL),undefined);assert.ok(find(node,'Show FPS / TPS Overlay'));
 assert.equal(all(node).some(c=>c.dataset.optionsGroup==='pets'),false,'no Pets group');
 node.finish(2);assert.equal(mice.enabled,false,'closing the dialog does not touch the setting');
});

test('General Options keeps autosave in Backups and the pet behavior rules in Behavior Options',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const node=createBrowserGeneralOptionsExtension({neglectPutAway:service(),neglectOffline:service(),catsEatMice:service(),growWhileAway:service(),petAutosave:createBrowserPetAutosaveSettings()})(doc);
 for(const label of ['Automatically Save Active Pets','Save Every'])assert.equal(rowOf(node,find(node,label)).dataset.optionsGroup,'backups');
 for(const label of ['Prevent Neglect While Put Away','Prevent Neglect While Game Is Closed',LABEL,'Petz Grow Up While Game Is Closed'])assert.equal(find(node,label),undefined,label);
});

test('page startup ignores a retired deployment default and preserves the stored player choice',async()=>{
 const line=read('native-application-page.js').split('\n').find(line=>line.includes('const catsEatMiceSetting='));assert.ok(line);
 const create=new Function('createBrowserCatsEatMiceSetting','optionStorage','uiConfiguration',line+'\nreturn catsEatMiceSetting;');
 for(const catsEatMice of[undefined,true,false,'true',null,1]){
  const config=await loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],catsEatMice})}));
  for(const stored of[null,'true','false']){
   const setting=create(createBrowserCatsEatMiceSetting,{getItem:()=>stored,setItem(){assert.fail('startup must not write');}},config);
   assert.equal(setting.enabled,stored==='true');
  }
 }
});

test('the main-thread runtime follows live player changes and has no deployment fallback',()=>{
 const property=read('browser-native-application.js').match(/Object\.defineProperty\(world,'nativeCatsEatMice',.*?\);/);assert.ok(property);
 const attach=new Function('world','catsEatMice','uiConfiguration',property[0]);
 const setting=createBrowserCatsEatMiceSetting(),world={};attach(world,setting,{catsEatMice:true});
 assert.equal(world.nativeCatsEatMice,false);setting.set(true);assert.equal(world.nativeCatsEatMice,true);setting.set(false);assert.equal(world.nativeCatsEatMice,false);
 const absent={};attach(absent,null,{catsEatMice:true});assert.equal(absent.nativeCatsEatMice,false);
});

test('worker startup uses the player choice and checkbox changes return to its saved owner',async()=>{
 const host=read('browser-native-application-host.js'),source=host.slice(host.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 const workerLine=read('browser-native-application-worker.js').split('\n').find(line=>line.includes('const catsEatMice=createBrowserCatsEatMiceSetting('));assert.ok(workerLine);
 const makeWorkerSetting=new Function('createBrowserCatsEatMiceSetting','mice','post',workerLine+'\nreturn catsEatMice;');
 for(const initial of[null,false,true]){
  let receive,payload;const writes=[],setting=initial===null?null:createBrowserCatsEatMiceSetting({storage:{getItem:()=>String(initial),setItem:(...args)=>writes.push(args)}});
  const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',source+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{}};});
  class Worker{postMessage(message){if(message.name==='create')payload=message.args[0];queueMicrotask(()=>receive({k:'result',i:message.i,v:true}));}terminate(){}}
  await factory({container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),catsEatMice:setting,uiConfiguration:{catsEatMice:initial!==true}});
  assert.equal(payload.catsEatMice,initial===true);
  const workerSetting=makeWorkerSetting(createBrowserCatsEatMiceSetting,payload.catsEatMice,message=>receive(message));
  assert.equal(workerSetting.enabled,initial===true);assert.deepEqual(writes,[]);
  if(setting){workerSetting.set(!initial);assert.equal(setting.enabled,!initial);assert.deepEqual(writes,[[BROWSER_CATS_EAT_MICE_KEY,String(!initial)]]);}
 }
});

test('Reset Game removes the stored choice and Back Up carries it',async()=>{
 const map=new Map([[BROWSER_CATS_EAT_MICE_KEY,'true'],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);
 assert.equal(browserSettingsBackupKey(BROWSER_CATS_EAT_MICE_KEY),true);
});
