import test from 'node:test';
import assert from 'node:assert/strict';
import {browserTrackbarPointerRelease,browserDialogTouchRight} from '../../web/petz/browser-intro-dialog-platform.js';
import {browserWindowPointerGesture} from '../../web/petz/browser-application-window-platform.js';
function node(){const listeners=new Map();return{captured:null,addEventListener(n,f){if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n).add(f);},removeEventListener(n,f){listeners.get(n)?.delete(f);},setPointerCapture(id){this.captured=id;},hasPointerCapture(id){return this.captured===id;},releasePointerCapture(){this.captured=null;},fire(type,props={}){const e={type,pointerType:'touch',pointerId:1,isPrimary:true,button:0,preventDefault(){this.prevented=true;},...props};for(const f of [...(listeners.get(type)??[])])f(e);return e;},count(n){return listeners.get(n)?.size??0;}};}
function range(){const input=node(),doc=node();doc.defaultView=node();const seen=[];const dispose=browserTrackbarPointerRelease(input,doc,e=>seen.push(e));return{input,doc,seen,dispose};}
test('trackbar release is matched, ordered and removed before callback',()=>{
 const f=range();f.input.fire('pointerdown',{pointerId:7});f.input.fire('pointerdown',{pointerId:8,isPrimary:false});f.doc.fire('pointerup',{pointerId:8});assert.equal(f.seen.length,0);
 const e=f.doc.fire('pointerup',{pointerId:7});assert.equal(e.nativeTrackbarRelease,true);assert.deepEqual(f.seen,[e]);assert.equal(f.doc.count('pointerup'),0);f.dispose();
});
test('trackbar cancellation, blur and disposal never release a later unrelated tap',()=>{
 for(const cause of ['pointercancel','blur','dispose']){const f=range();f.input.fire('pointerdown');if(cause==='dispose')f.dispose();else if(cause==='blur')f.doc.defaultView.fire('blur');else f.doc.fire(cause);
 f.doc.fire('pointerup');assert.deepEqual(f.seen,[],cause);assert.equal(f.doc.count('pointerup'),0);assert.equal(f.doc.count('pointercancel'),0);f.dispose();}
});
test('subclassed list Lift dispatches one right press and suppresses compatibility mouse until next primary press',()=>{
 const n=node(),seen=[];let mode='lift',allowed=true;const h=browserDialogTouchRight(n,{mode:()=>mode,allowed:()=>allowed,press:e=>seen.push(e.pointerId)});
 const first=n.fire('pointerdown');assert.equal(first.prevented,true);assert.deepEqual(seen,[1]);assert.equal(h.suppressed,true);
 n.fire('pointerdown',{pointerId:2,isPrimary:false});assert.deepEqual(seen,[1]);assert.equal(h.suppressed,true);
 mode='interact';const left=n.fire('pointerdown');assert.equal(left.prevented,undefined);assert.equal(h.suppressed,false);
 mode='lift';allowed=false;n.fire('pointerdown');assert.deepEqual(seen,[1]);allowed=true;n.fire('pointerdown');n.fire('pointerdown',{pointerType:'mouse'});assert.equal(h.suppressed,false);h.dispose();assert.equal(n.count('pointerdown'),0);
});
test('resize and scrollbar gesture isolates contacts and releases capture once',()=>{
 const n=node(),view=node(),seen=[];n.ownerDocument={defaultView:view};const dispose=browserWindowPointerGesture(n,e=>{seen.push(['start',e.pointerId]);return{move:e=>seen.push(['move',e.pointerId]),end:()=>seen.push(['end'])};});
 n.fire('pointerdown',{pointerId:2,isPrimary:false});assert.deepEqual(seen,[]);n.fire('pointerdown',{pointerId:7});n.fire('pointerdown',{pointerId:8});n.fire('pointermove',{pointerId:8});n.fire('pointerup',{pointerId:8});assert.deepEqual(seen,[['start',7]]);
 n.fire('pointermove',{pointerId:7});n.fire('pointercancel',{pointerId:7});n.fire('lostpointercapture',{pointerId:7});assert.deepEqual(seen,[['start',7],['move',7],['end']]);assert.equal(n.captured,null);dispose();
});
test('active resize/scroll repeat cleanup runs on blur and teardown, preserving normal mouse gestures',()=>{
 for(const cause of ['blur','dispose']){const n=node(),view=node();n.ownerDocument={defaultView:view};let ends=0;const dispose=browserWindowPointerGesture(n,()=>({end:()=>ends++}));n.fire('pointerdown',{pointerType:'mouse'});if(cause==='blur')view.fire('blur');else dispose();assert.equal(ends,1);dispose();assert.equal(ends,1);assert.equal(view.count('blur'),0);assert.equal(n.count('pointermove'),0);}
});
