import test from 'node:test';import assert from 'node:assert/strict';
import {readPeerRelationships} from './native-two-pet-relationships.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetNewInfo} from '../../web/petz/native-pet-new-info.js';
import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
test('peer observer reads native identity/category intersections without changing manager ownership',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>100},manager=createNativePetNewInfo(null,world).constructRelationships(),api=createNativeRelationshipManager(world),peer={id:1001,guid:new Uint8Array(16).fill(7)},other={id:1001,guid:new Uint8Array(16).fill(8)},dispatch={isPet:()=>true,guid:p=>p.guid,identifier:p=>p.id,equal:(a,b)=>a.every((x,i)=>x===b[i])};
 const add=(target,category,value)=>{const ref=constructNativeSpriteReference({});ref.fieldc=target;api.add(manager,ref,category,value,dispatch);};
 add(peer,21,2);add(other,21,70);add(peer,22,-4);const before=heap.diagnostics();assert.deepEqual(readPeerRelationships(heap,manager,1001,peer.guid),[{category:21,value:2},{category:22,value:-4}]);assert.deepEqual(readPeerRelationships(heap,manager,1001,other.guid),[{category:21,value:70}]);assert.deepEqual(readPeerRelationships(heap,manager,3001,peer.guid),[]);assert.deepEqual(heap.diagnostics(),before);
 add(peer,21,3);assert.deepEqual(readPeerRelationships(heap,manager,1001,peer.guid),[{category:21,value:5},{category:22,value:-4}]);api.destroy(manager);world.freeNativePetConstruction(manager);assert.equal(heap.diagnostics().heapAllocations,0);
});
