import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';

function fixture(interpolation='translation'){
 const callbacks=new Map(),snapshots=[],draws=[],compositions=[];let next=0;
 const view={performance:{now:()=>0},requestAnimationFrame:f=>{callbacks.set(++next,f);return next;},cancelAnimationFrame:id=>callbacks.delete(id),ImageData:class{constructor(data){this.data=data;}},
  createImageBitmap(backing){const image={value:backing.value,closed:false,close(){this.closed=true;}};let resolve;const promise=new Promise(r=>resolve=r);snapshots.push({image,resolve:()=>resolve(image)});return promise;}};
 const canvas=()=>({width:2,height:2,value:0,getContext:()=>({drawImage:image=>draws.push(image.value),putImageData:image=>compositions.push(image.data)})});
 const presenter=createBrowserFramePresenter(view,{interpolation}),backing=canvas(),visible=canvas();
 presenter.setFrameRate(60);const motion=presenter.motion({});
 const run=time=>{for(const f of [...callbacks.values()]){callbacks.clear();f(time);}};
 return{presenter,backing,visible,motion,snapshots,draws,compositions,run};
}
const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve();};

test('main producer holds the native frame gate until an immutable snapshot is shown',async()=>{
 const f=fixture();f.backing.value=7;f.presenter.bind(f.backing,f.visible);assert.equal(f.presenter.unshown(),true);
 await flush();assert.equal(f.snapshots.length,1);f.backing.value=99;f.run(0);assert.deepEqual(f.draws,[]);
 f.snapshots[0].resolve();await flush();assert.equal(f.presenter.unshown(),true);f.run(0);assert.deepEqual(f.draws,[7]);assert.equal(f.snapshots[0].image.closed,true);assert.equal(f.presenter.unshown(),false);f.presenter.unbind(f.backing);
});
test('20 FPS keeps direct native presentation and does not capture or create snapshots',async()=>{
 const f=fixture('pose');f.presenter.setFrameRate(20);const poses=f.presenter.poses({world:{},heap:{},surface:{}});assert.equal(poses.capturing,false);
 // Inactive capture must not attempt to resolve the deliberately absent native surface.
 f.motion.before({},null,{});f.motion.after({},null,{},{});
 for(let i=0;i<500;i++){const actor={};poses.observe(actor,null,null,null,null,null);poses.drawn(actor);}assert.deepEqual(poses.drawnActors(),[],'capture-off draws retain no observed actors');
 f.backing.value=3;f.presenter.bind(f.backing,f.visible);await flush();f.run(0);assert.deepEqual(f.draws,[3]);assert.deepEqual(f.snapshots,[]);f.presenter.unbind(f.backing);
});
test('unbind/rebind closes late snapshots and clears already submitted frames',async()=>{
 const f=fixture();f.presenter.bind(f.backing,f.visible);await flush();f.presenter.unbind(f.backing);assert.equal(f.presenter.unshown(),false);
 f.backing.value=2;f.presenter.bind(f.backing,f.visible);await flush();f.snapshots[0].resolve();await flush();assert.equal(f.snapshots[0].image.closed,true);assert.deepEqual(f.draws,[]);
 f.snapshots[1].resolve();await flush();f.presenter.unbind(f.backing);assert.equal(f.snapshots[1].image.closed,true);f.run(0);assert.deepEqual(f.draws,[]);
});
test('stale pose packets cannot replace the current frame or revive an unbound canvas',async()=>{
 const f=fixture();f.presenter.bind(f.backing,f.visible);await flush();f.snapshots[0].resolve();await flush();
 const packet=frame=>({frame,x:0,y:0,width:1,height:1,base:new Uint8ClampedArray(4),pets:[]});
 f.presenter.submitPoses(f.visible,packet(999));f.run(0);assert.equal(f.compositions.length,0);
 f.presenter.submitPoses(f.visible,packet(1));f.run(1);assert.equal(f.compositions.length,1);
 f.presenter.unbind(f.backing);f.presenter.submitPoses(f.visible,packet(1));f.run(2);assert.equal(f.compositions.length,1);
});
test('switching to 20 FPS rejects an in-flight interpolated snapshot',async()=>{
 const f=fixture();f.presenter.bind(f.backing,f.visible);await flush();f.presenter.setFrameRate(20);f.backing.value=4;f.presenter.invalidate(f.backing);f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(f.draws,[4]);assert.equal(f.snapshots[0].image.closed,true);f.presenter.unbind(f.backing);
});
test('a late older snapshot cannot replace a newer submitted main frame',async()=>{
 const f=fixture();f.backing.value=1;f.presenter.bind(f.backing,f.visible);await flush();f.backing.value=2;f.presenter.invalidate(f.backing);await flush();
 assert.deepEqual(f.presenter.stats(),{published:2,presented:0,skipped:1,intervals:[]});assert.equal(f.presenter.unshown(),true);
 f.snapshots[1].resolve();await flush();f.snapshots[0].resolve();await flush();assert.equal(f.presenter.unshown(),true);f.run(0);assert.deepEqual(f.draws,[2]);assert.equal(f.snapshots[0].image.closed,true);
 assert.deepEqual(f.presenter.stats(),{published:2,presented:1,skipped:1,intervals:[]});assert.equal(f.presenter.unshown(),false);f.presenter.unbind(f.backing);
});
test('a submitted frame shown while a newer snapshot is pending is not skipped',async()=>{
 const f=fixture();f.backing.value=1;f.presenter.bind(f.backing,f.visible);await flush();f.snapshots[0].resolve();await flush();
 f.backing.value=2;f.presenter.invalidate(f.backing);await flush();f.run(0);assert.deepEqual(f.draws,[1]);assert.equal(f.presenter.unshown(),true);
 assert.deepEqual(f.presenter.stats(),{published:2,presented:1,skipped:0,intervals:[]});
 f.snapshots[1].resolve();await flush();f.run(17);assert.deepEqual(f.draws,[1,2]);assert.equal(f.presenter.stats().skipped,0);assert.equal(f.presenter.stats().presented,2);f.presenter.unbind(f.backing);
});
test('direct-to-interpolated publication replaces the mutable pending backing once',async()=>{
 const f=fixture();f.presenter.setFrameRate(20);f.backing.value=1;f.presenter.bind(f.backing,f.visible);await flush();f.presenter.setFrameRate(60);f.backing.value=2;f.presenter.invalidate(f.backing);await flush();f.run(0);assert.deepEqual(f.draws,[]);
 f.snapshots[0].resolve();await flush();f.run(17);assert.deepEqual(f.draws,[2]);assert.deepEqual(f.presenter.stats(),{published:2,presented:1,skipped:1,intervals:[]});f.presenter.unbind(f.backing);
});
test('interpolated-to-direct publication cannot be overwritten by an old submitted image',async()=>{
 const f=fixture();f.backing.value=1;f.presenter.bind(f.backing,f.visible);await flush();f.snapshots[0].resolve();await flush();f.presenter.setFrameRate(20);f.backing.value=2;f.presenter.invalidate(f.backing);await flush();f.run(0);assert.deepEqual(f.draws,[2]);assert.equal(f.snapshots[0].image.closed,true);assert.deepEqual(f.presenter.stats(),{published:2,presented:1,skipped:1,intervals:[]});f.presenter.unbind(f.backing);
});
test('interpolation off installs no capture and preserves direct presentation at 60 FPS',async()=>{
 const f=fixture('off');assert.equal(f.motion,undefined);assert.equal(f.presenter.poses({}),undefined);f.presenter.bind(f.backing,f.visible);await flush();f.run(0);assert.deepEqual(f.snapshots,[]);assert.equal(f.draws.length,1);f.presenter.unbind(f.backing);
});
test('main producer keeps overlay styles and position with their immutable frame',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();assert.deepEqual(element.style,{});
 f.snapshots[0].resolve();await flush();assert.deepEqual(element.style,{});f.run(0);assert.deepEqual(element.style,{width:'5px',left:'12px',top:'8px'});assert.equal(element.hidden,false);f.presenter.unbind(f.backing);
});
for(const nextRate of [60,20])test(`an overwritten snapshot carries Case-like styles to the next ${nextRate} FPS frame`,async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();
 f.presenter.setFrameRate(nextRate);f.presenter.invalidate(f.backing);await flush();
 if(nextRate===60){f.snapshots[1].resolve();await flush();}
 f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(element.style,{width:'5px',left:'12px',top:'8px'});assert.equal(element.hidden,false);f.presenter.unbind(f.backing);
});
test('superseded main-thread bitmaps reuse settled Case controls until their frame is displayed',async()=>{
 const f=fixture(),elements=[{style:{}},{style:{}}],records=[];let copies=0;
 f.presenter.bind(f.backing,f.visible);
 for(const [i,element] of elements.entries()){
  const record={seq:1,element,x:i+3,y:i+8,hidden:false,actor:null,styles:[[element,'width','5px']]};
  records.push(record);
  f.presenter.overlay(f.backing,record);
 }
 await flush();
 const map=Array.prototype.map;
 for(let i=0;i<3;i++){
  f.backing.value=i+1;
  Array.prototype.map=function(...args){
   if(this.length===2&&this[0]?.element===elements[0]&&this[1]?.element===elements[1])copies+=this.length;
   return map.apply(this,args);
  };
  try{f.presenter.invalidate(f.backing);}finally{Array.prototype.map=map;}
  if(i===0)records[0].x=90;
  await flush();
 }
 for(const i of [2,0,3,1]){f.snapshots[i].resolve();await flush();}
 f.run(0);
 assert.deepEqual(f.draws,[3]);
 assert.deepEqual(elements.map(e=>e.style),[{width:'5px',left:'3px',top:'8px'},{width:'5px',left:'4px',top:'9px'}]);
 assert.ok(f.snapshots.every(s=>s.image.closed));assert.equal(copies,2);
 f.presenter.unbind(f.backing);
});
test('discarded snapshot styles precede a newer position-only overlay record',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();
 f.presenter.invalidate(f.backing);f.presenter.overlay(f.backing,{seq:2,element,x:30,y:20,hidden:false,actor:null,styles:[]});await flush();f.snapshots[1].resolve();await flush();f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(element.style,{width:'5px',left:'30px',top:'20px'});f.presenter.unbind(f.backing);
});
test('new Case controls retain caller ownership until their own bitmap is superseded',async()=>{
 const f=fixture(),old={style:{}},next={style:{}};
 const first={seq:1,element:old,x:4,y:5,hidden:false,actor:null,styles:[]};
 const second={seq:2,element:next,x:10,y:11,hidden:false,actor:null,styles:[]};
 f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,first);await flush();
 f.presenter.invalidate(f.backing);first.x=99;f.presenter.overlay(f.backing,second);await flush();
 second.x=12;f.presenter.invalidate(f.backing);second.x=100;await flush();
 f.snapshots[2].resolve();await flush();f.run(0);
 assert.deepEqual([old.style.left,next.style.left],['4px','12px']);
 for(const s of f.snapshots.slice(0,2))s.resolve();await flush();
 assert.ok(f.snapshots.every(s=>s.image.closed));f.presenter.unbind(f.backing);
});
test('unbinding discards retained snapshot overlay styles instead of leaking them into a new binding',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();
 f.presenter.invalidate(f.backing);f.presenter.unbind(f.backing);f.presenter.bind(f.backing,f.visible);await flush();f.snapshots.at(-1).resolve();await flush();f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(element.style,{});assert.equal(element.hidden,true);f.presenter.unbind(f.backing);
});
test('switching to direct presentation preserves submitted styles before a newer pending position',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();f.snapshots[0].resolve();await flush();
 f.presenter.invalidate(f.backing);f.presenter.overlay(f.backing,{seq:2,element,x:30,y:20,hidden:false,actor:null,styles:[]});await flush();f.presenter.setFrameRate(20);f.presenter.invalidate(f.backing);f.snapshots[1].resolve();await flush();f.run(0);assert.deepEqual(element.style,{width:'5px',left:'30px',top:'20px'});f.presenter.unbind(f.backing);
});
test('switching to interpolation carries pending direct styles before a newer position-only snapshot',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.setFrameRate(20);f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();
 f.presenter.setFrameRate(60);f.presenter.invalidate(f.backing);f.presenter.overlay(f.backing,{seq:2,element,x:30,y:20,hidden:false,actor:null,styles:[]});await flush();f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(element.style,{width:'5px',left:'30px',top:'20px'});f.presenter.unbind(f.backing);
});
test('Case overlay-before-invalidate order retains old snapshot styles when switching to direct presentation',async()=>{
 const f=fixture(),element={style:{},hidden:true};f.presenter.bind(f.backing,f.visible);f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,actor:null,styles:[[element,'width','5px']]});await flush();
 f.presenter.setFrameRate(20);f.presenter.overlay(f.backing,{seq:2,element,x:30,y:20,hidden:false,actor:null,styles:[]});f.presenter.invalidate(f.backing);f.snapshots[0].resolve();await flush();f.run(0);assert.deepEqual(element.style,{width:'5px',left:'30px',top:'20px'});f.presenter.unbind(f.backing);
});
test('unbinding discards direct overlay records for that backing only',async()=>{
 const f=fixture(),element={style:{},hidden:true},other={style:{},hidden:true},otherBacking={...f.backing,value:6},otherVisible={...f.visible};f.presenter.setFrameRate(20);f.presenter.bind(f.backing,f.visible);f.presenter.bind(otherBacking,otherVisible);
 f.presenter.overlay(f.backing,{seq:1,element,x:12,y:8,hidden:false,styles:[[element,'width','5px']]});f.presenter.overlay(otherBacking,{seq:1,element:other,x:20,y:10,hidden:false,styles:[]});f.presenter.unbind(f.backing);
 f.run(0);assert.deepEqual(element.style,{});assert.deepEqual(other.style,{left:'20px',top:'10px'});assert.equal(element.hidden,true);assert.equal(other.hidden,false);f.presenter.unbind(otherBacking);
});
