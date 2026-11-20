import test from 'node:test';import assert from 'node:assert/strict';
import{installGeneralHandleObserver}from'./browser-native-resource-label-observer.mjs';
test('passive observer delegates exact receiver/args/result once and restores original',()=>{
 const seen=[],result={},world={getDlgItem(...args){seen.push([this,args]);return result;}},original=world.getDlgItem,probe=installGeneralHandleObserver(world),receiver={},args=[{},4,'extra'];
 probe.begin();assert.equal(world.getDlgItem.apply(receiver,args),result);assert.deepEqual(seen,[[receiver,args]]);assert.deepEqual(probe.end(),{calls:1,captured:true});probe.restore();assert.equal(world.getDlgItem,original);probe.restore();
});
test('native exception identity survives without captured success or additional reads',()=>{
 const fault={},world={getDlgItem(){throw fault;},getDlgItemTextA(){throw Error('Unexpected callback read');}},original=world.getDlgItem,probe=installGeneralHandleObserver(world);probe.begin();assert.throws(()=>world.getDlgItem({},1),e=>e===fault);assert.deepEqual(probe.end(),{calls:0,captured:false});assert.throws(()=>probe.read(),/Completed public/);probe.restore();assert.equal(world.getDlgItem,original);
});

test('explicit native text probe retains original handle, exact bytes and later callback errors',()=>{
 const handle={},calls=[],world={getDlgItem(){return{};},getDlgItemTextA(h,id,out){assert.equal(h,handle);assert.equal(id,1019);out.set([38,65,0]);return 2;},setDlgItemTextA(...args){calls.push(args);return 7;}};
 const probe=installGeneralHandleObserver(world);assert.throws(()=>probe.setCheckboxText('x'),/Completed public/);probe.begin();world.getDlgItem(handle,1019);probe.end();
 assert.deepEqual(probe.read([1019]),[{id:1019,length:2,bytes:[38,65,0]}]);assert.equal(probe.setCheckboxText('Later && {literal}'),7);assert.deepEqual(calls,[[handle,1019,'Later && {literal}']]);
 const fault={};world.setDlgItemTextA=()=>{throw fault;};assert.throws(()=>probe.setCheckboxText('x'),e=>e===fault);probe.restore();assert.throws(()=>probe.setCheckboxText('x'),/Completed public/);
});
