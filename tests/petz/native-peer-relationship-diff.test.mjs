import test from 'node:test';
import assert from 'node:assert/strict';
import {diffPeerRelationships,persistentPeerRelationshipChanges} from './native-peer-relationship-diff.js';
const pair=(owner,peer,values)=>({owner,peer,values:values.map(([category,value])=>({category,value}))});
test('persisted differences match the latest journaled value across multiple native changes',()=>{
 const before=[pair(1,2,[[20,5]])],after=[pair(1,2,[[20,9]])],journal=[{owner:1,peer:2,category:20,previous:5,value:7},{owner:1,peer:2,category:20,previous:7,value:9}];
 assert.deepEqual(persistentPeerRelationshipChanges(before,after,journal),[{owner:1,peer:2,category:20,previous:5,value:9}]);
 assert.deepEqual(persistentPeerRelationshipChanges(before,after,[...journal,{owner:1,peer:2,category:20,previous:9,value:7}]),[]);
});
test('unrelated or reverted journal changes cannot satisfy a persistent outcome',()=>{
 const before=[pair(1,2,[[20,5],[21,3]])],after=[pair(1,2,[[20,5],[21,4]])],journal=[{owner:1,peer:2,category:20,previous:5,value:6},{owner:1,peer:2,category:20,previous:6,value:5}];
 assert.deepEqual(persistentPeerRelationshipChanges(before,after,journal),[]);
 assert.deepEqual(persistentPeerRelationshipChanges(before,after,[{owner:2,peer:1,category:21,value:4}]),[]);
});
test('logged removal to zero is accepted as a persisted numerical change',()=>{
 assert.deepEqual(persistentPeerRelationshipChanges([pair(1,2,[[20,-5]])],[pair(1,2,[])],[{owner:1,peer:2,category:20,previous:-5,value:0}]),[{owner:1,peer:2,category:20,previous:-5,value:0}]);
});
test('nonzero category removals count as positive and negative changes to zero',()=>{
 assert.deepEqual(diffPeerRelationships([pair(3004,3001,[[21,5],[22,-4]])],[pair(3004,3001,[])]),[
  {owner:3004,peer:3001,category:21,previous:5,value:0},
  {owner:3004,peer:3001,category:22,previous:-4,value:0},
 ]);
});
test('absent categories are numeric zero, including explicit zero insertion and removal',()=>{
 assert.deepEqual(diffPeerRelationships([pair(1,2,[[20,0]])],[pair(1,2,[[21,0]])]),[]);
 assert.deepEqual(diffPeerRelationships([pair(1,2,[])],[pair(1,2,[[21,-5]])]),[{owner:1,peer:2,category:21,previous:0,value:-5}]);
});
test('scalar increases and decreases retain signed values and sorted category order',()=>{
 assert.deepEqual(diffPeerRelationships([pair(1,2,[[30,100],[20,-100]])],[pair(1,2,[[20,-99],[30,99]])]),[
  {owner:1,peer:2,category:20,previous:-100,value:-99},
  {owner:1,peer:2,category:30,previous:100,value:99},
 ]);
});
test('owner and peer IDs identify rows independently of snapshot ordering',()=>{
 const before=[pair(3004,3001,[[21,2]]),pair(3001,3004,[[21,70]])];
 assert.deepEqual(diffPeerRelationships(before,[pair(3001,3004,[[21,71]]),pair(3004,3001,[[21,2]])]),[{owner:3001,peer:3004,category:21,previous:70,value:71}]);
 assert.deepEqual(diffPeerRelationships(before,before.toReversed()),[]);
});
test('comparison is read-only and does not mistake category row order for a change',()=>{
 const before=[pair(1,2,[[30,3],[20,2]])],after=[pair(1,2,[[20,2],[30,3]])];
 for(const snapshot of[before,after]){for(const owner of snapshot){owner.values.forEach(Object.freeze);Object.freeze(owner.values);Object.freeze(owner);}Object.freeze(snapshot);}
 assert.deepEqual(diffPeerRelationships(before,after),[]);
});
test('owner disappearance or changed peer identity cannot masquerade as removal of values',()=>{
 for(const after of[[],[pair(1,3,[])],[pair(2,1,[])]])assert.throws(()=>diffPeerRelationships([pair(1,2,[[21,3]])],after),/identities changed/);
});
test('ambiguous duplicate owners/categories and nonnumeric values fail explicitly',()=>{
 for(const snapshot of[[pair(1,2,[]),pair(1,2,[])],[pair(1,2,[[21,2],[21,3]])],[pair(1,2,[[21,NaN]])]])assert.throws(()=>diffPeerRelationships(snapshot,snapshot),/Duplicate|integer/);
});
test('a reverted transient journal event does not imply a persistent numeric diff',()=>{
 const initial=[pair(1,2,[[21,2]])],middle=[pair(1,2,[[21,3]])],saved=[pair(1,2,[[21,2]])];
 assert.equal(diffPeerRelationships(initial,middle).length,1);
 assert.deepEqual(diffPeerRelationships(initial,saved),[]);
});
