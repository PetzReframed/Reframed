import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserAudioUnlock} from '../../web/petz/browser-audio-unlock.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('failed audio activation retries on later gestures and recovers subsequent interruptions',async()=>{
 const target=new EventTarget();let calls=0;const audio={state:'suspended',resume(){calls++;if(calls===1)return Promise.reject(Error('denied'));this.state='running';return Promise.resolve();}},unlock=createBrowserAudioUnlock({audio,target});
 target.dispatchEvent(new Event('pointerdown'));await settle();assert.equal(calls,1);assert.equal(audio.state,'suspended');target.dispatchEvent(new Event('pointerdown'));await settle();assert.equal(calls,2);assert.equal(audio.state,'running');target.dispatchEvent(new Event('keydown'));assert.equal(calls,2);
 audio.state='interrupted';target.dispatchEvent(new Event('pointerdown'));await settle();assert.equal(calls,3);unlock.dispose();audio.state='suspended';target.dispatchEvent(new Event('pointerdown'));await settle();assert.equal(calls,3);
});
test('audio unlock coalesces pending gestures, catches sync failure, and does not resume after disposal',async()=>{
 const target=new EventTarget();let finish,calls=0;const audio={state:'suspended',resume(){calls++;return new Promise(resolve=>finish=resolve);}},unlock=createBrowserAudioUnlock({audio,target});
 target.dispatchEvent(new Event('pointerdown'));target.dispatchEvent(new Event('keydown'));assert.equal(calls,1);finish();await settle();audio.resume=()=>{throw Error('denied');};assert.equal(await unlock.resume(),false);unlock.dispose();assert.equal(await unlock.resume(),false);
});


test('startup waits for actual running audio without attempting automatic activation',async()=>{
 const target=new EventTarget(),audio=new EventTarget();let calls=0;
 Object.assign(audio,{state:'suspended',resume(){calls++;this.state='running';this.dispatchEvent(new Event('statechange'));return Promise.resolve();}});
 const unlock=createBrowserAudioUnlock({audio,target});let continued=false;const waiting=unlock.waitUntilRunning().then(ok=>{continued=ok;return ok;});
 await settle();assert.equal(calls,0);assert.equal(continued,false);
 target.dispatchEvent(new Event('pointerdown'));assert.equal(calls,1,'resume is called in the gesture stack');assert.equal(await waiting,true);assert.equal(await unlock.waitUntilRunning(),true);unlock.dispose();
});
test('failed resume keeps startup waiting and disposal or closed state resolves waiters safely',async()=>{
 for(const stop of ['retry','dispose','closed']){
  const target=new EventTarget(),audio=new EventTarget();Object.assign(audio,{state:'suspended',resume:()=>Promise.reject(Error('denied'))});const unlock=createBrowserAudioUnlock({audio,target});let settled=false;
  const waiting=unlock.waitUntilRunning().then(ok=>{settled=true;return ok;});assert.equal(await unlock.resume(),false);await settle();assert.equal(settled,false);
  if(stop==='retry'){audio.resume=()=>{audio.state='running';return Promise.resolve();};assert.equal(await unlock.resume(),true);}else if(stop==='dispose')unlock.dispose();else{audio.state='closed';audio.dispatchEvent(new Event('statechange'));}
  assert.equal(await waiting,stop==='retry');unlock.dispose();assert.equal(await unlock.waitUntilRunning(),false);
 }
});

test('a pending unactivated resume cannot block a later activated touch release',async()=>{
 const target=new EventTarget();target.navigator={userActivation:{isActive:false}};let calls=0;const resolvers=[];
 const audio={state:'suspended',resume(){calls++;return new Promise(resolve=>resolvers.push(resolve));}},unlock=createBrowserAudioUnlock({audio,target});
 target.dispatchEvent(new Event('pointerdown'));assert.equal(calls,1);
 target.navigator.userActivation.isActive=true;target.dispatchEvent(new Event('pointerup'));assert.equal(calls,2);
 resolvers[0]();await settle();target.dispatchEvent(new Event('keydown'));assert.equal(calls,2,'old completion cannot discard the newer pending activated attempt');
 audio.state='running';resolvers[1]();await settle();assert.equal(await unlock.waitUntilRunning(),true);unlock.dispose();
});
