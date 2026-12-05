import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserCatsEatFishSetting,BROWSER_CATS_EAT_FISH_KEY,BROWSER_CATS_EAT_FISH_CONTROL} from '../../web/petz/browser-general-options-extension.js';
import {loadUiConfiguration} from '../../web/shared/ui-availability.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';

const source=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');

test('fish eating is off by default and the stored choice overrides the deployment default without writing on read',()=>{
 assert.equal(BROWSER_CATS_EAT_FISH_KEY,'petz-port.cats-eat-fish');
 assert.equal(BROWSER_CATS_EAT_FISH_CONTROL,'menu.options.behavior_options.cats_eat_fish');
 assert.equal(createBrowserCatsEatFishSetting().enabled,false);
 for(const fallback of [false,true])for(const stored of [null,'true','false','invalid']){
  const setting=createBrowserCatsEatFishSetting({fallback,storage:{getItem:key=>{assert.equal(key,BROWSER_CATS_EAT_FISH_KEY);return stored;},setItem:()=>assert.fail('reading must not write')}});
  assert.equal(setting.enabled,stored==='true'?true:stored==='false'?false:fallback);
 }
 const writes=[],events=[],setting=createBrowserCatsEatFishSetting({storage:{getItem:()=>null,setItem:(...args)=>writes.push(args)}}),stop=setting.subscribe(value=>events.push(value));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false]);assert.deepEqual(writes,[[BROWSER_CATS_EAT_FISH_KEY,'true'],[BROWSER_CATS_EAT_FISH_KEY,'false'],[BROWSER_CATS_EAT_FISH_KEY,'true']]);
});

test('fish eating accepts only boolean deployment defaults',async()=>{
 const load=value=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],catsEatFish:value})}));
 for(const value of [undefined,true,false])assert.equal((await load(value)).catsEatFish,value);
 for(const value of ['true',null,1])await assert.rejects(load(value),/cats eat fish setting/);
});

test('fish eating persists worker changes and the game reads the live service in either runtime',()=>{
 const host=source('browser-native-application-host.js'),worker=source('browser-native-application-worker.js'),game=source('browser-native-application.js'),page=source('native-application-page.js');
 assert.ok(host.includes('catsEatFish:catsEatFish?catsEatFish.enabled===true:uiConfiguration.catsEatFish===true,'));
 assert.ok(host.includes("case 'catsEatFish':catsEatFish?.set(data.v);break;"));
 assert.ok(worker.includes('rehome,catsEatMice,catsEatFish,growWhileAway,nameTags,framePresenter:'));
 assert.ok(page.includes('catsEatFish:catsEatFishSetting,'));
 assert.ok(game.includes('const behaviorSwitches={catsEatMice,catsEatFish,neglectPutAway,neglectOffline,growWhileAway};'));
 const line=worker.split(/\r?\n/).find(value=>value.includes('const catsEatFish=createBrowserCatsEatFishSetting('));assert.ok(line);
 const definition=game.match(/Object\.defineProperty\(world,'nativeCatsEatFish',.*?\);/)?.[0];assert.ok(definition);
 for(const start of [false,true]){
  const stored=new Map(),setting=createBrowserCatsEatFishSetting({fallback:start,storage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)}}),posts=[];
  const inWorker=new Function('createBrowserCatsEatFishSetting','fish','post',line+'\nreturn catsEatFish;')(createBrowserCatsEatFishSetting,setting.enabled,message=>{posts.push(message);setting.set(message.v);});
  const live=new Function('catsEatFish','uiConfiguration','const world={};'+definition+'return world;')(inWorker,{});
  assert.equal(live.nativeCatsEatFish,start);inWorker.set(!start);
  assert.equal(live.nativeCatsEatFish,!start);assert.equal(setting.enabled,!start);assert.deepEqual(posts,[{k:'catsEatFish',v:!start}]);
  assert.equal(stored.get(BROWSER_CATS_EAT_FISH_KEY),String(!start));
  const fallback=new Function('catsEatFish','uiConfiguration','const world={};'+definition+'return world;')(null,{catsEatFish:start});
  assert.equal(fallback.nativeCatsEatFish,start);
 }
});

test('Reset Game removes the fish rule and backups carry it',async()=>{
 const values=new Map([[BROWSER_CATS_EAT_FISH_KEY,'true'],['unrelated','kept']]),storage={get length(){return values.size;},key:index=>[...values.keys()][index]??null,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
 assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload(){}}),true);
 assert.deepEqual([...values],[['unrelated','kept']]);assert.equal(browserSettingsBackupKey(BROWSER_CATS_EAT_FISH_KEY),true);
});
