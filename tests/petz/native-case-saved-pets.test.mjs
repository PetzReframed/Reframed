import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {createNativeCaseSavedPets} from '../../web/petz/native-case-saved-pets.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(capacity=8){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices};
 world.resolveReferenceLinkHead=a=>a.head;
 const rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world),output={field0:world.allocateNativePetConstruction(Math.max(capacity*16,1)),field4:0,field8:capacity};
 function target(){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return {field130:{field4:0},head};}
 const a=target(),b=target(),actor={execution:{field3da4:a,field3db4:b}};
 return {heap,world,rows,links,output,a,b,actor,save:()=>createNativeCaseSavedPets(world).save(actor,output)};
}
test('two retained Case slots replace prior rows without freeing reserved storage',()=>{
 const f=fixture(),old=f.output.field0;f.rows.constructRows(old,0,3);f.output.field4=3;
 f.links.assign(f.rows.refAt(old,2),f.a);f.save();
 assert.equal(f.output.field0,old);assert.equal(f.output.field4,2);assert.equal(f.output.field8,8);
 assert.equal(f.a.head.field4,f.rows.refAt(old,0));assert.equal(f.a.head.field4.field4,f.a.head);
 assert.equal(f.b.head.field4,f.rows.refAt(old,1));
 f.actor.execution.field3da4=null;f.actor.execution.field3db4=null;f.save();
 assert.equal(f.a.head.field4,f.a.head);assert.equal(f.b.head.field4,f.b.head);
 assert.equal(f.rows.refAt(old,0).fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,1);
});
test('insufficient capacity uses shared SpriteReference reserve and retires old backing',()=>{
 const f=fixture(0),old=f.output.field0;f.save();
 assert.equal(f.output.field8,2);assert.throws(()=>f.heap.bytes(old),/freed/);
 assert.equal(f.rows.refAt(f.output.field0,0).fieldc,f.a);assert.equal(f.rows.refAt(f.output.field0,1).fieldc,f.b);
});
test('destruction captures old count and backing; linking reloads backing and second Case slot',()=>{
 const f=fixture(),old=f.output.field0,second=f.world.allocateNativePetConstruction(128),foreign={address:123};
 f.rows.constructRows(old,0,2);f.output.field4=2;f.rows.refAt(old,0).field0=foreign;f.links.assign(f.rows.refAt(old,1),f.a);
 f.world.invokeNativeSocialCandidateReferenceVirtual=(ref,table,slot,flag)=>{
  assert.equal(table,foreign);assert.equal(slot,8);assert.equal(flag,0);f.links.destroy(ref,0);f.output.field4=0;
 };
 f.world.resolveReferenceLinkHead=actor=>{
  if(actor===f.a){f.rows.constructRows(second,0,2);f.output.field0=second;f.actor.execution.field3db4=null;}
  return actor.head;
 };
 f.save();assert.equal(f.rows.refAt(old,0).fieldc,f.a);assert.equal(f.a.head.field4,f.rows.refAt(old,0));
 assert.equal(f.rows.refAt(second,1).fieldc,null);assert.equal(f.b.head.field4,f.b.head);
});
test('native link failure retains the completed first row and exact second-row write prefix',()=>{
 const f=fixture(),error=Object.assign(Error('link'),{nativeCode:5});
 f.world.resolveReferenceLinkHead=a=>{if(a===f.b)throw error;return a.head;};
 assert.throws(f.save,e=>e===error);assert.equal(f.output.field4,2);
 assert.equal(f.a.head.field4,f.rows.refAt(f.output.field0,0));
 const failed=f.rows.refAt(f.output.field0,1);assert.equal(failed.fieldc,f.b);assert.equal(failed.field4,failed);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
