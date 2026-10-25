import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserNativePetPersistence} from '../web/browser-native-pet-persistence.js';
const prior={key:'pouncer.pet',name:'Pouncer.pet',path:'C:\\Petz\\Adopted Petz\\Pouncer.pet',id:'old',stat:{ctime:10,mtime:20},bytes:Uint8Array.of(1)};
function* save(){const first=yield{kind:'write',name:'Pouncer',relativePath:'\\Adopted Petz\\Pouncer.pet',bytes:Uint8Array.of(2)};if(first)return true;const retry=yield{kind:'retry-dialog',args:[0x33]};if(retry!==4)return false;return yield{kind:'write',name:'Pouncer',relativePath:'\\Adopted Petz\\Pouncer.pet',bytes:Uint8Array.of(3)};}
test('mounts restored bytes and publishes new filesystem contents only after durable commit',async()=>{
 const mounted=[];let finish,request;const store={loadFiles:async()=>[prior],commit:args=>{request=args;return new Promise(resolve=>finish=resolve);}},p=await createBrowserNativePetPersistence({store,filesystem:{mountFile:f=>mounted.push(f)},now:()=>30000});
 const saving=p.save(save());await Promise.resolve();assert.equal(mounted.length,1);assert.equal(request.expectedId,'old');assert.deepEqual(request.stat,{ctime:10,mtime:30});finish({...prior,id:'new',stat:request.stat});assert.equal(await saving,true);assert.equal(mounted.length,2);assert.deepEqual([...mounted[1].bytes],[2]);
});
test('failed commit preserves mounted bytes and retry uses new native framing',async()=>{
 const mounted=[],writes=[],failure=Error('quota');let calls=0;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],commit:async args=>{writes.push(args);if(++calls===1)throw failure;return{...prior,id:'new',stat:args.stat};}},filesystem:{mountFile:f=>mounted.push(f)},now:()=>30000});
 assert.equal(await p.save(save(),{resolveRetry:async(intent,error)=>{assert.equal(intent.kind,'retry-dialog');assert.equal(error,failure);assert.equal(mounted.length,1);return 4;}}),true);assert.deepEqual(writes.map(w=>[...w.bytes]),[[2],[3]]);assert.deepEqual(writes.map(w=>w.expectedId),['old','old']);assert.equal(mounted.length,2);assert.deepEqual([...mounted[1].bytes],[3]);
});
test('explicit failed-write cancellation leaves prior namespace intact',async()=>{const mounted=[],p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[prior],commit:async()=>{throw Error('conflict');}},filesystem:{mountFile:f=>mounted.push(f)}});assert.equal(await p.save(save(),{resolveRetry:async()=>2}),false);assert.equal(mounted.length,1);});


test('shutdown dialog continuation follows durable commit without treating pending UI as success',async()=>{
 const events=[];let dismiss;const p=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:async()=>{events.push('commit');return prior;}},filesystem:{mountFile:()=>events.push('mount')}});
 function* shutdown(){assert.equal(yield{kind:'write',name:'Pouncer',relativePath:'\\Adopted Petz\\Pouncer.pet',bytes:Uint8Array.of(2)},true);assert.equal(yield{kind:'message-box',flags:0x10},1);events.push('destroy');return 17;}
 const pending=p.save(shutdown(),{resolveMessageBox:()=>{events.push('dialog');return new Promise(resolve=>dismiss=resolve);}});
 await new Promise(resolve=>setTimeout(resolve,0));assert.deepEqual(events,['commit','mount','dialog']);dismiss(1);assert.equal(await pending,17);assert.deepEqual(events,['commit','mount','dialog','destroy']);
});
