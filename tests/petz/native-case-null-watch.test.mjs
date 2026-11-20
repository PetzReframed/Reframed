import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeReferenceLink,NATIVE_CASE_REFERENCE_TABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {installNativeCaseNullWatch} from '../../web/petz/native-case-null-watch.js';
// g_Case is the Case global reference's +c; its ring head here is a plain self-linked record.
function fixture(){
 const box={execution:{field0:NATIVE_CASE_TABLES.root}},global={field0:NATIVE_CASE_REFERENCE_TABLE,fieldc:box};global.field4=global;global.field8=global;
 const world={global66a820:{field32a:Uint8Array.from([...'Snow Scene\0'].map(c=>c.charCodeAt(0)))},getShlGlobals:()=>({field368:6835})};
 Object.defineProperty(world,'global66ab54',{get:()=>global.fieldc});
 return{box,global,world,links:createNativeReferenceLink(world),watch:installNativeCaseNullWatch(world)};
}
test('a reference unlink that takes g_Case to null while the Case keeps its table records update, scene and clearing stack',()=>{
 const f=fixture();f.links.unlink(f.global);
 assert.equal(f.global.fieldc,null);assert.equal(f.watch.last.tick,6835);assert.equal(f.watch.last.scene,'Snow Scene');assert.match(f.watch.last.stack,/unlink/);
});
test('assigning null records the same way; Case destruction (table already replaced) and other Case references do not',()=>{
 const f=fixture();f.links.assign(f.global,null);assert.match(f.watch.last.stack,/assign/);
 const g=fixture();g.box.execution.field0={address:0x5aa31c};g.links.unlink(g.global);assert.equal(g.watch.last,null);
 const h=fixture(),local={field0:NATIVE_CASE_REFERENCE_TABLE,fieldc:h.box};local.field4=local;local.field8=local;h.links.unlink(local);assert.equal(h.watch.last,null);assert.equal(h.global.fieldc,h.box);
});
test('without the watch installed a Case reference unlink reads no world global',()=>{
 const world={},global={field0:NATIVE_CASE_REFERENCE_TABLE,fieldc:{}};global.field4=global;global.field8=global;
 Object.defineProperty(world,'global66ab54',{get:()=>{throw Error('read');}});createNativeReferenceLink(world).unlink(global);assert.equal(global.fieldc,null);
});
