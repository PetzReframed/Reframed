import test from 'node:test';
import assert from 'node:assert/strict';
import {resetBrowserGame} from '../web/browser-game-reset.js';
function fixture(){
 const values=new Map([['petz-native.application.v1:80000002:OPTIONS','registry'],['petz-native.application.v1-files:lkv:room.lkv','room'],['petz-native.application.v1:sound-output','sound'],['petz-port.frame-rate','40'],['petz-port.fps-overlay','true'],['petz-port.voice-feedback','false'],['petz-port.background-mute','true'],['petz-port.weather-fast','false'],['petz-port.neglect-offline','true'],['petz-port.neglect-put-away','true'],['unrelated','keep'],['petz-native.application.v10:OPTIONS','keep']]);
 return {values,storage:{get length(){return values.size;},key:i=>[...values.keys()][i],removeItem:key=>values.delete(key)}};
}
test('reset waits for successful native close, including teardown writes, and removes only game settings',async()=>{
 const f=fixture();let finish,reloaded=0;const closing=new Promise(resolve=>finish=resolve);
 const result=resetBrowserGame({...f,close:()=>closing,reload:()=>reloaded++});
 assert.equal(f.values.size,12);assert.equal(reloaded,0);
 f.values.set('petz-native.application.v1-files:lkv:late.lkv','close saved this');finish(true);
 assert.equal(await result,true);assert.equal(reloaded,1);assert.deepEqual([...f.values],[['unrelated','keep'],['petz-native.application.v10:OPTIONS','keep']]);
});
test('cancelled or failed native close preserves settings and never reloads',async()=>{
 for(const failed of [false,true]){
  const f=fixture(),before=[...f.values];const result=resetBrowserGame({...f,close:async()=>{if(failed)throw Error('save failed');return false;},reload:()=>assert.fail('unexpected reload')});
  if(failed)await assert.rejects(result,/save failed/);else assert.equal(await result,false);
  assert.deepEqual([...f.values],before);
 }
});
test('reset rooms keeps protected care time with pets but resets the future offline policy',async()=>{
 const f=fixture(),key='petz-native.application.v1:neglect-timing',record={version:1,checkpoint:1000,offline:true,pets:{pet:{spans:[[100,500]]}}};
 f.values.set(key,JSON.stringify(record));f.storage.getItem=k=>f.values.get(k)??null;f.storage.setItem=(k,v)=>f.values.set(k,v);
 assert.equal(await resetBrowserGame({...f,close:async()=>true,reload(){}}),true);
 assert.deepEqual(JSON.parse(f.values.get(key)),{...record,offline:false});assert.equal(f.values.has('petz-port.neglect-offline'),false);assert.equal(f.values.has('petz-port.neglect-put-away'),false);
});
test('reset all removes timing records along with pets',async()=>{
 const f=fixture(),key='petz-native.application.v1:neglect-timing';f.values.set(key,'care');
 const indexedDB={open(){const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));return request;}};
 assert.equal(await resetBrowserGame({...f,scope:'all',indexedDB,close:async()=>true,reload(){}}),true);assert.equal(f.values.has(key),false);
});

test('storage failure does not reload and hide an incomplete reset',async()=>{
 await assert.rejects(resetBrowserGame({storage:{length:1,key:()=> 'petz-port.frame-rate',removeItem(){throw Error('storage denied');}},close:async()=>true,reload:()=>assert.fail('unexpected reload')}),/storage denied/);
});

test('invalid reset scope cannot close the game or access storage',async()=>{
 await assert.rejects(resetBrowserGame({scope:'everything',close:()=>assert.fail('unexpected close'),storage:null,reload:()=>assert.fail('unexpected reload')}),/Choose what to reset/);
});
