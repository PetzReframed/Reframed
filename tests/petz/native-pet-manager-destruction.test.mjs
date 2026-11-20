import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativePetManagerDestruction} from '../../web/petz/native-pet-manager-destruction.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {bindNativePetManagerStorage} from '../../web/petz/native-pet-manager-storage.js';
import {setNativeGoalHistory,nativeGoalHistoryArray} from '../../web/petz/native-goal-history.js';
import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123};
 const build=createNativePetManagers({},world),destroy=createNativePetManagerDestruction(world);
 return{heap,world,build,destroy};
}
test('constructed thirty-token emotion manager releases live reference rings and its allocation',()=>{
 const f=fixture(),m=f.build.constructEmotionManager(f.world.allocateNativePetConstruction(24));
 const head={};head.field4=head;head.field8=head;
 const links=createNativeReferenceLink(f.world);
 for(const token of m.field4){links.link(token.field8,head);links.link(token.field18,head);}
 assert.notEqual(head.field4,head);assert.equal(m.field8,30);
 f.destroy.deleteEmotion(m,1);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('GoalManager releases history, embedded goal, allocated goals and pending request references',()=>{
 const f=fixture(),m=f.build.constructGoalManager(f.world.allocateNativePetConstruction(0x174));
 setNativeGoalHistory(m,7,123,f.world);setNativeGoalHistory(m,8,456,f.world);
 const pending=createNativeGoalManagerCandidates(f.world);pending.reserve(m,2);pending.constructRows(m.field4,0,2);m.field8=2;
 const head={};head.field4=head;head.field8=head;const links=createNativeReferenceLink(f.world);
 for(const r of [m.field24.field8,m.field24.field40.fielde4,m.field14[9].field18,nativeGoalRequestRow(m.field4,1).field8])links.link(r,head);
 f.destroy.deleteGoal(m,1);assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('GoalManager native history failure unwinds later members but preserves failed history and outer allocation',()=>{
 for(const nativeCode of [undefined,19]){
  const f=fixture(),m=f.build.constructGoalManager(f.world.allocateNativePetConstruction(0x174));
  setNativeGoalHistory(m,7,123,f.world);const history=m.field168,rows=m.field14;
  nativeGoalHistoryArray(history)[0].field0={address:123};
  const error=Object.assign(Error('history'),{nativeCode});f.world.invokeUnknownNativePetManagerDestructor=()=>{throw error;};
  assert.throws(()=>f.destroy.deleteGoal(m,1),e=>e===error);assert.equal(m.field168,history);
  if(nativeCode){assert.equal(m.field14,null);assert.equal(m.field4,null);assert.throws(()=>f.heap.bytes(rows),/freed/);assert.equal(f.heap.diagnostics().heapAllocations,2);}
  else {assert.equal(m.field14,rows);assert.equal(f.heap.diagnostics().heapAllocations,4);}
 }
});
test('emotion destructor snapshots row traversal but reloads vector allocation after virtual children',()=>{
 const f=fixture(),m=f.build.constructEmotionManager(f.world.allocateNativePetConstruction(24));
 const original=m.field4,replacement=f.world.allocateNativePetConstruction(4),seen=[];
 m.field8=2;original[0].field0={address:123};original[1].field0={address:124};
 f.world.invokeUnknownNativePetManagerDestructor=(row,table,slot,flags)=>{
  seen.push(table.address);assert.equal(slot,0);assert.equal(flags,0);m.field4=replacement;m.field8=0;
 };
 f.destroy.destroyEmotion(m);assert.deepEqual(seen,[123,124]);assert.equal(m.field4,null);
 assert.throws(()=>f.heap.bytes(replacement),/freed/);assert.equal(f.heap.bytes(original).length,0x5a0);
});
test('failed emotion child preserves later rows, vector and outer owner without fabricated unwind',()=>{
 const f=fixture(),m=f.build.constructEmotionManager(f.world.allocateNativePetConstruction(24)),rows=m.field4;
 rows[0].field0={address:123};const error=Object.assign(Error('native'),{nativeCode:9});
 f.world.invokeUnknownNativePetManagerDestructor=()=>{throw error;};
 assert.throws(()=>f.destroy.deleteEmotion(m,1),e=>e===error);
 assert.equal(m.field4,rows);assert.equal(rows[1].field0.address,0x5be06c);
 assert.equal(f.heap.diagnostics().heapAllocations,2);
});
test('stochastic vector and debug wrappers honor scalar deleting flag without clearing unrelated fields',()=>{
 for(const flags of [0,1,2,3]){
  const f=fixture(),m=f.build.constructStochasticsManager(f.world.allocateNativePetConstruction(16));
  m.field8=12;m.fieldc=34;f.destroy.deleteStochastics(m,flags);
  if(!(flags&1)){assert.equal(m.field4,null);assert.deepEqual([m.field8,m.fieldc],[12,34]);f.world.freeNativePetConstruction(m);}
  const debug=bindNativePetManagerStorage(f.world.allocateNativePetConstruction(8),'debug');f.destroy.deleteDebug(debug,flags);
  if(!(flags&1))f.world.freeNativePetConstruction(debug);
  assert.equal(f.heap.diagnostics().heapAllocations,0);
 }
});
