import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserNeglectOfflineSetting,createBrowserNeglectPutAwaySetting,BROWSER_NEGLECT_OFFLINE_KEY,BROWSER_NEGLECT_PUT_AWAY_KEY} from '../../web/petz/browser-general-options-extension.js';

for(const [name,createSetting,key] of [['offline',createBrowserNeglectOfflineSetting,BROWSER_NEGLECT_OFFLINE_KEY],['put away',createBrowserNeglectPutAwaySetting,BROWSER_NEGLECT_PUT_AWAY_KEY]]){
test(name+' neglect protection defaults off; a saved choice overrides the deployment default without writing on read',()=>{
 assert.equal(createSetting().enabled,false);
 for(const fallback of[false,true])for(const stored of[null,'true','false','invalid']){
  const setting=createSetting({fallback,storage:{getItem(requested){assert.equal(requested,key);return stored;},setItem(){assert.fail('reading must not write');}}});
  assert.equal(setting.enabled,stored==='true'?true:stored==='false'?false:fallback);
 }
});
test(name+' changes persist and notify once, and unsubscribe stops notifications',()=>{
 const writes=[],events=[],setting=createSetting({storage:{getItem:()=>null,setItem:(...args)=>writes.push(args)}}),stop=setting.subscribe(value=>events.push(value));
 setting.set(true);setting.set(true);setting.set(false);stop();setting.set(true);
 assert.deepEqual(events,[true,false]);assert.deepEqual(writes,[[key,'true'],[key,'false'],[key,'true']]);assert.equal(setting.enabled,true);
});
test(name+' unavailable browser storage retains the choice for the session',()=>{
 const setting=createSetting({fallback:true,storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}}});
 assert.equal(setting.enabled,true);setting.set(false);assert.equal(setting.enabled,false);
});
}
test('the two persisted preferences remain independent',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},offline=createBrowserNeglectOfflineSetting({storage}),putAway=createBrowserNeglectPutAwaySetting({storage});
 offline.set(true);assert.equal(putAway.enabled,false);assert.equal(createBrowserNeglectPutAwaySetting({storage}).enabled,false);
 putAway.set(true);offline.set(false);assert.equal(createBrowserNeglectOfflineSetting({storage}).enabled,false);assert.equal(createBrowserNeglectPutAwaySetting({storage}).enabled,true);
});
