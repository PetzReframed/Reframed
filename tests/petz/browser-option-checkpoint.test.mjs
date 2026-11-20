import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
function fixture(){const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)},namespace='game',key='game:80000002:OPTIONS',file='game-files:lkv:test';return{data,storage,namespace,key,file,open:()=>createBrowserOptionCheckpoint({storage,namespace})};}
test('confirmed Close async transaction rolls back normalization and awaited cleanup failures before final publication',async()=>{
 const f=fixture(),a=f.open();a.storage.setItem(f.key,'complete');a.commit();const before=f.data.get('game:world-checkpoint.v1');
 for(const where of ['cleanup','publication']){
  const failure=Error(where),set=f.storage.setItem;
  if(where==='publication')f.storage.setItem=()=>{throw failure;};
  await assert.rejects(a.transactionAsync(async()=>{a.storage.setItem(f.key,'reset counter');a.storage.setItem(f.file,'partial');await Promise.resolve();if(where==='cleanup')throw failure;a.commit();}),e=>e===failure);
  f.storage.setItem=set;assert.equal(a.storage.getItem(f.key),'complete');assert.equal(a.storage.getItem(f.file),null);assert.equal(a.dirty,false);assert.equal(f.data.get('game:world-checkpoint.v1'),before);
 }
 await a.transactionAsync(async()=>{a.storage.setItem(f.key,'native Close rebuilt');await Promise.resolve();a.commit();});
 assert.equal(f.open().storage.getItem(f.key),'native Close rebuilt');
});
test('refresh sees the previous complete registry/file generation while a new one is staged',()=>{
 const f=fixture(),a=f.open();a.storage.setItem(f.key,'count1');a.storage.setItem(f.file,'object1');assert.equal(f.open().storage.getItem(f.key),null);assert.equal(a.commit(),true);
 a.storage.setItem(f.key,'count2');const interrupted=f.open();assert.equal(interrupted.storage.getItem(f.key),'count1');assert.equal(interrupted.storage.getItem(f.file),'object1');
 a.storage.setItem(f.file,'object2');a.commit();const complete=f.open();assert.equal(complete.storage.getItem(f.key),'count2');assert.equal(complete.storage.getItem(f.file),'object2');assert.equal(a.commit(),false);
});
test('legacy values migrate lazily without mutating originals and committed deletion masks legacy fallback',()=>{
 const f=fixture();f.data.set(f.key,'legacy');const a=f.open();assert.equal(a.storage.getItem(f.key),'legacy');a.storage.setItem(f.file,'new');a.commit();assert.equal(f.data.get(f.key),'legacy');
 a.storage.removeItem(f.key);a.commit();assert.equal(f.open().storage.getItem(f.key),null);assert.equal(f.data.get(f.key),'legacy');
});
test('failed Storage publication and failed capture preserve the prior committed generation',()=>{
 const f=fixture(),a=f.open();a.storage.setItem(f.key,'good');a.commit();const before=f.data.get('game:world-checkpoint.v1'),error=Object.assign(Error('full'),{name:'QuotaExceededError'}),set=f.storage.setItem;f.storage.setItem=()=>{throw error;};
 assert.throws(()=>a.transaction(()=>{a.storage.setItem(f.key,'partial');a.storage.setItem(f.file,'partialfile');a.commit();}),e=>e===error);assert.equal(a.storage.getItem(f.key),'good');assert.equal(a.storage.getItem(f.file),null);assert.equal(a.dirty,false);assert.equal(f.data.get('game:world-checkpoint.v1'),before);
 f.storage.setItem=set;assert.throws(()=>a.transaction(()=>{a.storage.setItem(f.key,'partial');throw Error('capture');}),/capture/);assert.equal(f.open().storage.getItem(f.key),'good');
});
test('unrelated preferences and namespaces remain immediate and scoped',()=>{
 const f=fixture(),a=f.open();a.storage.setItem('game:sound-output','volume');a.storage.setItem('other:80000002:OPTIONS','other');assert.equal(f.data.get('game:sound-output'),'volume');assert.equal(f.data.get('other:80000002:OPTIONS'),'other');assert.equal(a.dirty,false);
});
test('checkpoint parsing rejects malformed or out-of-scope entries',()=>{
 const f=fixture();for(const record of[{version:2,entries:[]},{version:1,entries:[['unrelated','bad']]},{version:1,entries:[[f.key,1]]},{version:1,entries:[[f.key,'a'],[f.key,'b']]}]){f.data.set('game:world-checkpoint.v1',JSON.stringify(record));assert.throws(f.open,/Invalid world checkpoint/);}
});

test('native file truncation followed by identical contents does not republish a generation',()=>{
 const f=fixture();let writes=0;const set=f.storage.setItem;f.storage.setItem=(...args)=>{writes++;return set(...args);};
 const a=f.open();a.storage.setItem(f.key,'native-reference');a.storage.setItem(f.file,'[1,2,3]');assert.equal(a.commit(),true);assert.equal(writes,1);
 for(const owner of[a,f.open()]){owner.storage.setItem(f.file,'[]');owner.storage.setItem(f.file,'[1,2,3]');assert.equal(owner.dirty,true);assert.equal(owner.commit(),false);assert.equal(owner.dirty,false);assert.equal(writes,1);}
 a.storage.setItem(f.file,'[4,5,6]');assert.equal(a.commit(),true);assert.equal(writes,2);assert.equal(f.open().storage.getItem(f.file),'[4,5,6]');
});
