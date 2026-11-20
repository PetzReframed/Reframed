import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,prepareCabinet,saveHost,loadSavedHost} from './fixtures/tree-host-persistence.mjs';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeXmasTree} from '../../web/petz/native-xmas-tree.js';
import {withTreeRestore,legacyOrdinalFor,decodeLegacyClaims} from '../../web/petz/native-tree-host-payload.js';
import {readBlob,claimsKey,treeHostKey} from '../../web/petz/native-tree-host-options.js';

const word=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n,true);return b;};
function restart(saved){
 const f=fixture();for(const [k,v] of saved)f.saved.set(k,v);
 f.journal=createBrowserOptionCheckpoint({storage:f.durable,namespace:'xmas'});
 const platform=createBrowserOptionPlatform({storage:f.journal.storage,namespace:'xmas'});
 const files=createBrowserOptionFilePlatform({storage:f.journal.storage,namespace:'xmas-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 Object.assign(f.world,platform.hostServices,files.hostServices);
 createNativeOptionStorage(f.world).initialize(f.world.global6658d0);
 return f;
}
const write=(f,k,b)=>createNativeOptionWriting(f.world).write(f.world.global6658d0,k,b,b.length,3);
const loadLegacy=f=>withTreeRestore(f.actor,null,()=>createNativeXmasTree(f.world).loadState(f.actor));
const rows=f=>f.heap.bytes(f.s.field3c68,0,f.s.field3c6c*24).slice();

test('Host migration commits claims with payload, survives restart and leaves the next legacy Tree available',()=>{
 const seed=fixture(),state=new Uint8Array(257);state[0]=1; // Selected packed state: no decoration actors are recreated.
 const first=rows(seed);seed.setRows(3,9);const second=rows(seed);
 seed.journal.transaction(()=>{for(const [k,b] of [
  ['Tree IDCurrent Key',word(0)],['Tree IDTotal Key',word(2)],
  ["Tree 0's OrnamentListSizeKey",word(2)],["Tree 0's TreeInfoKey",state],["Tree 0's OrnamentInfoKey",first],
  ["Tree 1's OrnamentListSizeKey",word(3)],["Tree 1's TreeInfoKey",state],["Tree 1's OrnamentInfoKey",second],
 ])write(seed,k,b);seed.journal.commit();});
 const before=new Map(seed.saved),failed=restart(before),badHost=prepareCabinet(failed).host;
 const originalSet=failed.durable.setItem;failed.durable.setItem=()=>{throw Error('selected durable commit failure');};
 assert.throws(()=>failed.journal.transaction(()=>{loadLegacy(failed);assert.equal(legacyOrdinalFor(failed.actor),0);saveHost(failed,badHost);assert.deepEqual([...decodeLegacyClaims(readBlob(failed.world,claimsKey))],[0]);failed.journal.commit();}),/selected durable commit failure/);
 failed.durable.setItem=originalSet;
 assert.deepEqual(failed.saved,before);assert.equal(failed.read('Tree IDCurrent Key'),0);
 assert.equal(readBlob(failed.world,claimsKey),null);assert.equal(readBlob(failed.world,treeHostKey('Kitchen_Cabinet A 5000')),null);
 const migrated=restart(failed.saved),host=prepareCabinet(migrated).host;
 migrated.journal.transaction(()=>{loadLegacy(migrated);assert.deepEqual(rows(migrated),first);saveHost(migrated,host);migrated.journal.commit();});
 const fresh=restart(migrated.saved),freshHost=prepareCabinet(fresh).host;
 assert.deepEqual([...decodeLegacyClaims(readBlob(fresh.world,claimsKey))],[0]);
 const current=fresh.read('Tree IDCurrent Key');assert.equal(current,1);
 const restored=loadSavedHost(fresh,freshHost,{onInitialize:a=>createNativeXmasTree(fresh.world).loadState(a)}).actors;
 assert.equal(restored.length,1);assert.equal(legacyOrdinalFor(restored[0]),null);
 assert.deepEqual(fresh.heap.bytes(restored[0].execution.field3c68,0,48),first);
 assert.equal(fresh.read('Tree IDCurrent Key'),current);
 // Native startup may restart the ordinal cursor; committed claims must skip the migrated row.
 write(fresh,'Tree IDCurrent Key',word(0));loadLegacy(fresh);
 assert.equal(legacyOrdinalFor(fresh.actor),1);assert.deepEqual(rows(fresh),second);
 assert.equal(fresh.read('Tree IDCurrent Key'),2);assert.equal(fresh.read('Tree IDTotal Key'),-1);
 assert.deepEqual([...decodeLegacyClaims(readBlob(fresh.world,claimsKey))],[0]);
 for(const [key,expected] of [["Tree 0's OrnamentInfoKey",first],["Tree 1's OrnamentInfoKey",second]]){
  const actual=new Uint8Array(expected.length);assert.ok(createNativeOptionStorage(fresh.world).read(fresh.world.global6658d0,key,actual,actual.length,3,0));assert.deepEqual(actual,expected);
 }
});
