import test from 'node:test';
import assert from 'node:assert/strict';
import {resetBrowserGame} from '../web/browser-game-reset.js';
function fixture(){
 const values=new Map([['petz-native.application.v1:80000002:OPTIONS','registry'],['petz-native.application.v1-files:lkv:room.lkv','room'],['petz-native.application.v1:sound-output','sound'],['petz-port.frame-rate','40'],['petz-port.fps-overlay','true'],['petz-port.voice-feedback','false'],['petz-port.background-mute','true'],['petz-port.weather-fast','false'],['unrelated','keep'],['petz-native.application.v10:OPTIONS','keep']]);
 return {values,storage:{get length(){return values.size;},key:i=>[...values.keys()][i],removeItem:key=>values.delete(key)}};
}
test('reset waits for successful native close, including teardown writes, and removes only game settings',async()=>{
 const f=fixture();let finish,reloaded=0;const closing=new Promise(resolve=>finish=resolve);
 const result=resetBrowserGame({...f,close:()=>closing,reload:()=>reloaded++});
 assert.equal(f.values.size,10);assert.equal(reloaded,0);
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
test('storage failure does not reload and hide an incomplete reset',async()=>{
 await assert.rejects(resetBrowserGame({storage:{length:1,key:()=> 'petz-port.frame-rate',removeItem(){throw Error('storage denied');}},close:async()=>true,reload:()=>assert.fail('unexpected reload')}),/storage denied/);
});

test('invalid reset scope cannot close the game or access storage',async()=>{
 await assert.rejects(resetBrowserGame({scope:'everything',close:()=>assert.fail('unexpected close'),storage:null,reload:()=>assert.fail('unexpected reload')}),/Choose what to reset/);
});
