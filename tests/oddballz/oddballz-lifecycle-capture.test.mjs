// Native idle leave10e8:0097, raw pointer11b0:286e and base-size captures
//10c0:0000/10d8:0626. Real isolated controllers, explicit published snapshots.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';

test('physical pointer samples remain independent of the mutable cursor history',()=>{
 const s=createOddballzShell({width:640,height:480}),p=createOddballzPointer();
 p.moveTo(10,20);sampleOddballzShell(s,p);assert.ok(s.physicalPointer);
 assert.notEqual(s.physicalPointer.x,s.x);assert.notEqual(s.physicalPointer.y,s.y);
 s.x[0]=111;s.y[0]=222;p.moveTo(30,40);sampleOddballzShell(s,p);
 assert.deepEqual([...s.x.slice(0,3)],[30,111,0]);assert.deepEqual([...s.physicalPointer.x.slice(0,3)],[30,10,0]);
 assert.deepEqual([...s.y.slice(0,3)],[40,222,0]);assert.deepEqual([...s.physicalPointer.y.slice(0,3)],[40,20,0]);
 s.physicalPointer.x[0]=77;assert.equal(s.x[0],30);
});

test('raw pointer histories narrow signed words, retain ten samples and continue sampling while inactive',()=>{
 const s=createOddballzShell({width:10,height:10}),p=createOddballzPointer();
 for(let i=0;i<12;i++){p.moveTo(i,-i);sampleOddballzShell(s,p);}
 assert.deepEqual([...s.physicalPointer.x],[11,10,9,8,7,6,5,4,3,2]);
 p.active=false;p.rightDown();p.moveTo(32768,-32769);sampleOddballzShell(s,p);
 assert.deepEqual([s.physicalPointer.x[0],s.physicalPointer.y[0],s.right[0]],[-32768,32767,0]);
 assert.equal(p.right,1,'native inactive sampling preserves the message latch');
});

test('the world exposes the same shell-owned physical record without starting creature pickup',()=>{
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()},{width:640,height:480},{next:()=>100});
 assert.ok(w.physicalPointer);assert.equal(w.physicalPointer,w.shell.physicalPointer);assert.equal(w.cat.being,null);assert.equal(w.cat.sm.state,0x54);
});

function captured(){
 const cat=states.createOddballzCat();cat.gs.state=9;cat.sm.state=0x15;
 cat.being={scriptBounds:{left:-3,top:-5,right:17,bottom:25},rect:{left:0,top:0,right:900,bottom:800},poseOf(){throw Error('must not pose during transition');}};
 return{cat,egg:{takeable:0}};
}

test('changing global state captures the last published bounds before leave, never the current rectangle or a fresh pose',()=>{
 const w=captured();states.setOddballzGlobal(w,5);assert.deepEqual(w.cat.baseSize,{width:20,height:30});
 assert.equal(w.cat.gs.state,5);assert.equal(w.cat.sm.state,0x15);
 w.cat.being.scriptBounds={left:-32760,top:32760,right:32760,bottom:-32760};states.setOddballzGlobal(w,9);
 assert.deepEqual(w.cat.baseSize,{width:-16,height:16});
});

test('reentering the same global preserves captured size, but exitEgg leave recaptures before restoring pickup',()=>{
 const w=captured();w.cat.gs.state=5;w.cat.baseSize={width:7,height:9};states.setOddballzGlobal(w,5);assert.deepEqual(w.cat.baseSize,{width:7,height:9});
 w.cat.sm.state=0x53;Object.defineProperty(w.egg,'takeable',{set(value){assert.deepEqual(w.cat.baseSize,{width:20,height:30});assert.equal(value,1);}});
 states.setOddballzGlobal(w,5);assert.deepEqual(w.cat.baseSize,{width:20,height:30});
});

test('a loaded creature without published bounds fails instead of replacing native capture with live pose geometry',()=>{
 const w=captured();delete w.cat.being.scriptBounds;assert.throws(()=>states.setOddballzGlobal(w,5),/published.*bounds.*not ported/i);
 assert.equal(w.cat.gs.state,9);assert.equal(w.cat.sm.state,0x15);
 const beforeLoad={cat:states.createOddballzCat()};states.setOddballzGlobal(beforeLoad,5);assert.equal(beforeLoad.cat.sm.state,0x15);
});

function controllers(){
 const calls=[],fudgers=Array.from({length:76},(_,i)=>createOddballzFudger({defaultTarget:i,rate:1000+i,damping:90}));
 for(const [i,f] of fudgers.entries())for(const method of ['setDrift','setTarget','reset']){
  const original=f[method];f[method]=function(...args){calls.push([i,method,...args]);return original.apply(this,args);};
 }
 const body={state:new Int16Array(0x5cc)},sprite={fudgers,acuteness:90,acutenessDefault:7,targetSprite:42};
 body.state[0x20]=6;body.state[0x2f]=9;
 return{w:{cat:{being:{sprite,body}}},sprite,body,calls};
}

test('standalone idle leave performs all native controller resets and look/target changes in exact order',()=>{
 const f=controllers();states.leaveOddballzIdle(f.w);
 const expected=[[0,'setDrift',0],[13,'setDrift',0],...[30,31,32,33,34,36,37].map(i=>[i,'setTarget',0])];
 for(const i of [...Array.from({length:9},(_,n)=>40+n),...Array.from({length:23},(_,n)=>52+n),6,7,8,9])expected.push([i,'reset'],[i,'setTarget',i]);
 expected.push([7,'setTarget',20],[6,'setTarget',20],[9,'setTarget',0],[8,'setTarget',0]);
 for(const i of [3,4,10,11])expected.push([i,'setTarget',0]);
 for(const i of [3,4])expected.push([i,'reset'],[i,'setTarget',i]);
 assert.deepEqual(f.calls,expected);assert.deepEqual([f.sprite.targetSprite,f.sprite.lookSprite,f.sprite.acuteness,f.body.state[0x20],f.body.state[0x2f]],[42,0,7,0,1]);
 assert.equal(f.sprite.fudgers[0].mode,2);assert.equal(f.sprite.fudgers[13].mode,2);
 for(const i of [1,2,5,12,14,17,18,35,38,39,49,50,51,75])assert.equal(f.sprite.fudgers[i].target,i,`unrelated bank${i}`);
});

test('idle leave requires the actual supplied controller bank and does not silently reset a partial subset',()=>{
 const f=controllers();delete f.sprite.fudgers[13];assert.throws(()=>states.leaveOddballzIdle(f.w),/Cat fudger 13 is not ported/);
});

const prefixFields=['field917f','field9737','field9739','field973b','field973d'];
function prefixFixture(onTransition){
 const w=captured(),events=[],values=Object.fromEntries(prefixFields.map((name,i)=>[name,i+10]));
 for(const name of prefixFields)Object.defineProperty(w.cat,name,{get(){return values[name];},set(value){events.push([name,value]);values[name]=value;},configurable:true});
 const dimensions={width:7,height:9},size=new Proxy(dimensions,{set(owner,name,value){events.push([name,value]);owner[name]=value;return true;}});
 w.cat.baseSize=size;
 const raw={left:-3,top:-5,right:17,bottom:25},bounds={};
 for(const name of ['left','top','right','bottom'])Object.defineProperty(bounds,name,{get(){events.push(name);return raw[name];},configurable:true});
 w.cat.being.scriptBounds=bounds;
 let next=w.cat.gs.next;Object.defineProperty(w.cat.gs,'next',{get(){return next;},set(value){events.push(['transition',value]);next=value;onTransition?.(value);}});
 return{w,events,values,dimensions,size,bounds};
}

test('global change clears917f, stores width thenheight in the same owner, then clears14d0 slots before transition',()=>{
 const f=prefixFixture();states.setOddballzGlobal(f.w,5);
 assert.equal(f.w.cat.baseSize,f.size);assert.deepEqual(f.dimensions,{width:20,height:30});
 assert.deepEqual(f.events,[['field917f',0],'right','left',['width',20],'bottom','top',['height',30],
  ['field9737',0],['field9739',0],['field973b',0],['field973d',0],['transition',5]]);
 assert.equal(f.w.cat.gs.state,5);assert.equal(f.w.cat.sm.state,0x15);
});

test('global prefix retains each completed write if a later bound read or field store fails',()=>{
 const f=prefixFixture(),failure=Error('height read failed');
 Object.defineProperty(f.bounds,'bottom',{get(){f.events.push('bottom failed');throw failure;}});
 assert.throws(()=>states.setOddballzGlobal(f.w,5),error=>error===failure);
 assert.equal(f.w.cat.baseSize,f.size);assert.deepEqual(f.dimensions,{width:20,height:9});
 assert.deepEqual(f.events,[['field917f',0],'right','left',['width',20],'bottom failed']);assert.equal(f.w.cat.gs.state,9);
 const g=prefixFixture();Object.defineProperty(g.w.cat,'field973b',{get(){return g.values.field973b;},set(){g.events.push('973b failed');throw failure;}});
 assert.throws(()=>states.setOddballzGlobal(g.w,5),error=>error===failure);
 assert.deepEqual(g.dimensions,{width:20,height:30});assert.deepEqual(g.values,{field917f:0,field9737:0,field9739:0,field973b:13,field973d:14});
 assert.equal(g.w.cat.gs.state,9);assert.deepEqual(g.events.slice(-3),[['field9737',0],['field9739',0],'973b failed']);
});

test('917f clear precedes missing published bounds, and a failing917f store prevents any bound reads',()=>{
 const f=prefixFixture();delete f.w.cat.being.scriptBounds;
 assert.throws(()=>states.setOddballzGlobal(f.w,5),/published.*bounds.*not ported/i);
 assert.deepEqual(f.events,[['field917f',0]]);assert.deepEqual(f.dimensions,{width:7,height:9});assert.equal(f.w.cat.gs.state,9);
 const g=prefixFixture(),failure=Error('917f failed');Object.defineProperty(g.w.cat,'field917f',{set(){throw failure;}});
 assert.throws(()=>states.setOddballzGlobal(g.w,5),error=>error===failure);assert.deepEqual(g.events,[]);assert.equal(g.w.cat.gs.state,9);
});

test('same global state skips the entire prefix while retaining real state-machine reentry',()=>{
 const f=prefixFixture();f.w.cat.gs.history.fill(-1);states.setOddballzGlobal(f.w,9);
 assert.deepEqual(f.events,[['transition',9]]);assert.equal(f.w.cat.baseSize,f.size);assert.deepEqual(f.dimensions,{width:7,height:9});
 assert.deepEqual(Object.values(f.values),[10,11,12,13,14]);assert.equal(f.w.cat.gs.history[0],9);assert.equal(f.w.cat.gs.history[1],-1);
});

test('targets17 and18 still clear917f and capture signed dimensions but preserve all four14d0 fields',()=>{
 for(const target of [17,18]){
  // Observe the +1c prefix as it hands off to +14. Fear and spray have
  // independent activity handlers that can immediately request another state.
  const handoff=Error('global machine received the destination');
  const f=prefixFixture(next=>{assert.equal(next,target);throw handoff;});
  assert.throws(()=>states.setOddballzGlobal(f.w,target),error=>error===handoff);
  assert.equal(f.w.cat.baseSize,f.size);assert.deepEqual(f.dimensions,{width:20,height:30});
  assert.deepEqual(f.events,[['field917f',0],'right','left',['width',20],'bottom','top',['height',30],['transition',target]]);
  assert.deepEqual(Object.values(f.values),[0,11,12,13,14]);assert.equal(f.w.cat.gs.next,target);
 }
});

test('exitEgg leave shares the same inline captured-size owner and completes before restoring pickup',()=>{
 const f=prefixFixture();f.w.cat.gs.state=5;f.w.cat.sm.state=0x53;
 Object.defineProperty(f.w.egg,'takeable',{set(value){assert.equal(f.w.cat.baseSize,f.size);assert.deepEqual(f.dimensions,{width:20,height:30});f.events.push(['pickup',value]);}});
 states.setOddballzGlobal(f.w,5);
 assert.deepEqual(f.events,[['transition',5],'right','left',['width',20],'bottom','top',['height',30],['pickup',1]]);
 assert.deepEqual(Object.values(f.values),[10,11,12,13,14],'same-global reentry does not add global-prefix writes during local leave');
});
