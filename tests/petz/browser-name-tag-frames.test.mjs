// Draw name tags on petz, the page's side: the frame presenter (web/petz/browser-frame-presenter.js) hands an overlay
// record that has tags to web/petz/browser-name-tag-frames.js, which moves each tag with the frame's in-between phases
// and draws them on a canvas of its own. Without such a record the presenter makes nothing and shows the game as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {createBrowserNameTagFrames,BROWSER_NAME_TAG_MAX_STEP} from '../../web/petz/browser-name-tag-frames.js';

// A page of one device pixel a CSS pixel showing the game's 640 by 480 canvas at its own size: a tag's pixels are the
// game's. made: the canvases the tags made; each keeps where it stroked a name ("Bo" is 12 pixels of letters, so a
// tag at head point (x, y) strokes at (x - 6, y - 11.5)) and each time it was cleared.
function fixture(){
 const frames=[],made=[],clock={now:1000};let next=1;
 const doc={createElement(tag){
  const calls=[],context={font:'',save(){},restore(){},measureText:name=>({width:name.length*6}),strokeText(name,x,y){calls.push([name,x,y]);},fillText(){},clearRect(){calls.push('clear');}};
  const node={tag,style:{},dataset:{},hidden:false,width:0,height:0,removed:false,calls,setAttribute(){},getContext:()=>context,remove(){node.removed=true;}};
  made.push(node);return node;}};
 const view={devicePixelRatio:1,performance:{now:()=>clock.now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const client={};
 const canvas=()=>{const draws=[],context={globalCompositeOperation:'source-over',drawImage:source=>draws.push(source)};
  return{width:640,height:480,draws,getContext:()=>context,ownerDocument:doc,parentNode:client,nextSibling:null,offsetLeft:0,offsetTop:0,offsetWidth:640,offsetHeight:480,getBoundingClientRect:()=>({width:640,height:480})};};
 const host=()=>({style:{},hidden:true,offsetLeft:0,offsetTop:0,children:[],insertBefore(node){this.children.push(node);}});
 const run=time=>{for(const f of frames.splice(0))f.callback(time);};
 const bitmap=name=>({name,width:640,height:480,close(){}});
 const strokes=node=>node.calls.filter(call=>call!=='clear'),at=(x,y)=>['Bo',x-6,y-11.5];
 return{frames,made,clock,view,canvas,host,run,bitmap,strokes,at};
}
const record=(seq,element,tags,extra={})=>({seq,element,x:0,y:0,hidden:false,dx:0,dy:0,styles:[],tags,...extra});

test('a tag follows its pet through the frame\'s in-between phases and ends exactly on the frame',()=>{
 const f=fixture(),presenter=createBrowserFramePresenter(f.view),visible=f.canvas(),element=f.host();presenter.setFrameRate(60);
 // The first frame with the tag: it is new, so it is at its place from the first phase.
 presenter.submit(visible,f.bitmap(1),null,1,[record(1,element,[{id:1,name:'Bo',x:100,y:100}])]);
 for(const time of [1000,1017,1034,1051])f.run(time);
 assert.equal(f.made.length,1);const [layer]=f.made;
 assert.deepEqual([layer.tag,layer.dataset.nameTags,element.children[0]===layer,element.hidden,layer.hidden],['canvas','true',true,false,false]);
 assert.deepEqual([layer.width,layer.height,layer.style.width,layer.style.height,layer.style.pointerEvents],[640,480,'640px','480px','none']);
 assert.deepEqual(f.strokes(layer),[f.at(100,100)]);assert.equal(layer.calls.filter(call=>call==='clear').length,1,'drawn once while nothing moves');
 // The next update moved the head 12 right and 6 up: one third, two thirds, then the frame's own place.
 f.clock.now=1050;presenter.submit(visible,f.bitmap(2),null,2,[record(2,element,[{id:1,name:'Bo',x:112,y:94}])]);
 for(const time of [1050,1067,1084,1101])f.run(time);
 assert.deepEqual(f.strokes(layer).slice(1),[f.at(104,98),f.at(108,96),f.at(112,94)]);
 // A step larger than the in-between poses' own limit is not walked: the tag is at its place at once.
 assert.equal(BROWSER_NAME_TAG_MAX_STEP,24);
 f.clock.now=1150;presenter.submit(visible,f.bitmap(3),null,3,[record(3,element,[{id:1,name:'Bo',x:200,y:94}])]);
 for(const time of [1150,1184,1217])f.run(time);
 assert.deepEqual(f.strokes(layer).slice(4),[f.at(200,94)]);
 // The next frame comes while that one still shows and has no list of its own (no head moved): the presenter passes
 // the last list on, and it is shown at rest through this frame's phases: nothing is drawn again.
 f.clock.now=1230;presenter.submit(visible,f.bitmap(4),null,4,null);
 for(const time of [1230,1257,1284,1311])f.run(time);
 assert.equal(f.strokes(layer).length,5);assert.equal(layer.calls.filter(call=>call==='clear').length,5);
 // The walk starts from where the tag rests, in both directions, a step of exactly the limit included. This update
 // came 170 ms after the last, and the time it is expected to stay is the median of the gaps so far (50, 100, 80 and
 // 170 ms): 90 ms, so each third lasts 30 ms.
 f.clock.now=1400;presenter.submit(visible,f.bitmap(5),null,5,[record(4,element,[{id:1,name:'Bo',x:176,y:118}])]);
 for(const time of [1400,1431,1461,1491])f.run(time);
 assert.deepEqual(f.strokes(layer).slice(5),[f.at(192,102),f.at(184,110),f.at(176,118)]);
 assert.equal(f.made.length,1,'one canvas for the window');
 // The game's own canvas got each frame's bitmap and nothing else.
 assert.deepEqual(visible.draws.map(source=>source.name),[1,2,3,4,5]);
});

test('each tag moves by its own step; a new tag is at its place at once; a hidden list hides the canvas',()=>{
 const f=fixture(),presenter=createBrowserFramePresenter(f.view),visible=f.canvas(),element=f.host();presenter.setFrameRate(60);
 presenter.submit(visible,f.bitmap(1),null,1,[record(1,element,[{id:1,name:'Bo',x:100,y:100},{id:2,name:'Bo',x:300,y:200}])]);
 for(const time of [1000,1017,1034,1051])f.run(time);
 const [layer]=f.made;assert.deepEqual(f.strokes(layer),[f.at(100,100),f.at(300,200)]);
 f.clock.now=1050;presenter.submit(visible,f.bitmap(2),null,2,[record(2,element,[{id:1,name:'Bo',x:109,y:100},{id:2,name:'Bo',x:300,y:182},{id:3,name:'Bo',x:500,y:300}])]);
 f.run(1050);assert.deepEqual(f.strokes(layer).slice(2),[f.at(103,100),f.at(300,194),f.at(500,300)]);
 f.run(1067);assert.deepEqual(f.strokes(layer).slice(5),[f.at(106,100),f.at(300,188),f.at(500,300)]);
 f.run(1084);assert.deepEqual(f.strokes(layer).slice(8),[f.at(109,100),f.at(300,182),f.at(500,300)]);
 // The option is turned off: the game sends a hidden, empty list.
 f.clock.now=1150;presenter.submit(visible,f.bitmap(3),null,3,[record(3,element,[],{hidden:true})]);f.run(1150);
 assert.deepEqual([element.hidden,layer.hidden],[true,true]);assert.equal(f.strokes(layer).length,11);
 // On again: the same canvas, shown again.
 f.clock.now=1250;presenter.submit(visible,f.bitmap(4),null,4,[record(4,element,[{id:1,name:'Bo',x:109,y:100}])]);f.run(1250);
 assert.deepEqual([element.hidden,layer.hidden,f.made.length],[false,false,1]);assert.deepEqual(f.strokes(layer).at(-1),f.at(109,100));
});

test('at the original 20 frames a second a tag is at its frame\'s place with the frame',()=>{
 const f=fixture(),presenter=createBrowserFramePresenter(f.view),visible=f.canvas(),element=f.host();presenter.setFrameRate(20);
 presenter.submit(visible,f.bitmap(1),null,1,[record(1,element,[{id:1,name:'Bo',x:100,y:100}])]);f.run(1000);
 f.clock.now=1050;presenter.submit(visible,f.bitmap(2),null,2,[record(2,element,[{id:1,name:'Bo',x:112,y:94}])]);f.run(1050);
 assert.deepEqual(f.strokes(f.made[0]),[f.at(100,100),f.at(112,94)]);
 // The main-thread runtime's own path for a record (no in-between frames): shown at the next animation frame, at rest.
 const g=fixture(),direct=createBrowserFramePresenter(g.view),backing={width:640,height:480},shown=g.canvas(),host=g.host();
 direct.bind(backing,shown);g.run(1000);
 direct.overlay(backing,record(1,host,[{id:1,name:'Bo',x:100,y:100}]));assert.deepEqual(g.made,[],'nothing before the animation frame');g.run(1016);
 direct.overlay(backing,record(2,host,[{id:1,name:'Bo',x:112,y:94}]));g.run(1033);
 assert.deepEqual(g.strokes(g.made[0]),[g.at(100,100),g.at(112,94)]);
});

test('name tag interpolation copies only phases with visibly different coordinates',()=>{
 const f=fixture(),show=createBrowserNameTagFrames(f.view),element=f.host(),visible=f.canvas(),copies=[];
 class ObservedTags extends Array{
  static get [Symbol.species](){return function(length){const copy=new Array(length);copies.push(copy);return copy;};}
 }
 const bo=Object.freeze({id:1,name:'Bo',x:100,y:100});
 const peer=Object.freeze({id:2,name:'Bo',x:300,y:200});
 const arrived=Object.freeze(new ObservedTags(bo));
 const unchanged=Object.freeze(new ObservedTags(bo,peer));
 const moving=Object.freeze({...bo,x:101});
 const published=Object.freeze(new ObservedTags(moving,peer));
 show(record(1,element,arrived),1/3,visible,1);
 show(record(2,element,unchanged),1/3,visible,2);
 assert.deepEqual(copies,[],'new and stationary tags use the published list');
 assert.deepEqual(f.strokes(f.made[0]),[f.at(100,100),f.at(100,100),f.at(300,200)]);

 const frame=record(3,element,published);
 show(frame,1/3,visible,3);
 assert.equal(copies.length,1);
 assert.deepEqual(copies[0][0],{name:'Bo',x:100,y:100});
 assert.equal(copies[0][1],peer,'stationary peer keeps the published tag object');
 show(frame,2/3,visible,3);
 show(frame,1,visible,3);
 assert.equal(copies.length,1,'the rounded endpoint and final phase both reuse the published list');
 assert.deepEqual(f.strokes(f.made[0]).slice(3),[f.at(101,100),f.at(300,200)]);
 assert.deepEqual([published[0],published[1]],[moving,peer]);
});

test('two moving phases reuse their tag list and position object without retaining stale peer coordinates',()=>{
 const f=fixture(),show=createBrowserNameTagFrames(f.view),element=f.host(),visible=f.canvas(),copies=[];
 class Tags extends Array{
  static get [Symbol.species](){return function(length){const copy=new Array(length);copies.push(copy);return copy;};}
 }
 const tag=(id,x)=>Object.freeze({id,name:'Bo',x,y:100});
 show(record(1,element,[tag(1,100),tag(2,300)]),1,visible,1);
 const tags=Object.freeze(new Tags(tag(1,112),tag(2,301))),frame=record(2,element,tags);
 show(frame,1/3,visible,2);
 const position=copies[0][0];
 assert.equal(position.x,104);
 assert.equal(copies[0][1].x,300);
 show(frame,2/3,visible,2);
 assert.equal(copies.length,1);
 assert.equal(copies[0][0],position);
 assert.equal(position.x,108);
 assert.equal(copies[0][1],tags[1]);
 show(frame,1,visible,2);
 assert.deepEqual(f.strokes(f.made[0]).slice(-6),[f.at(104,100),f.at(300,100),f.at(108,100),f.at(301,100),f.at(112,100),f.at(301,100)]);
});

test('name tag history reuses two indices and forgets tags absent from the previous frame',()=>{
 const f=fixture(),show=createBrowserNameTagFrames(f.view),element=f.host(),visible=f.canvas(),replacement=f.canvas();
 const tag=(id,x,y)=>({id,name:'Bo',x,y});
 const OriginalMap=globalThis.Map;
 let allocations=0,firstCanvasAllocations;
 globalThis.Map=class extends OriginalMap{constructor(...args){super(...args);allocations++;}};
 try{
  show(record(1,element,[tag(1,100,100),tag(2,300,200)]),1/3,visible,1);
  show(record(2,element,[tag(1,112,100)]),1/3,visible,2);
  show(record(3,element,[tag(1,124,100)]),1/3,visible,3);
  show(record(4,element,[tag(1,136,100),tag(2,312,200)]),1/3,visible,4);
  firstCanvasAllocations=allocations;
  show(record(5,element,[tag(1,148,100)]),1/3,replacement,5);
 }finally{globalThis.Map=OriginalMap;}
 assert.equal(firstCanvasAllocations,2);
 assert.equal(allocations,4,'another canvas takes its own pair of indices');
 assert.ok(f.made[0].removed);
 assert.deepEqual(f.strokes(f.made[0]),[
  f.at(100,100),f.at(300,200),f.at(104,100),f.at(116,100),f.at(128,100),f.at(312,200),
 ]);
 assert.deepEqual(f.strokes(f.made[1]),[f.at(148,100)]);
});

test('with no tag record the presenter makes no canvas and the game\'s canvas is shown exactly as with one',()=>{
 const feed=tagged=>{
  const f=fixture(),presenter=createBrowserFramePresenter(f.view),visible=f.canvas(),element=f.host();presenter.setFrameRate(60);
  const seen=[];
  for(const [frame,x] of [[1,100],[2,112],[3,118]]){
   f.clock.now=950+frame*50;
   presenter.submit(visible,f.bitmap(frame),null,frame,tagged?[record(frame,element,[{id:1,name:'Bo',x,y:100}])]:null);
   for(const step of [0,17,34,51]){f.run(f.clock.now+step);seen.push([visible.draws.length,visible.width,visible.height,presenter.frames(),presenter.pending()]);}
  }
  return{f,visible,seen,stats:presenter.stats()};
 };
 const off=feed(false),on=feed(true);
 assert.deepEqual(off.f.made,[],'option off: nothing made, nothing drawn');
 assert.equal(on.f.made.length,1);assert.ok(on.f.strokes(on.f.made[0]).length>=3);
 assert.deepEqual(on.visible.draws.map(source=>source.name),off.visible.draws.map(source=>source.name));assert.deepEqual(on.visible.draws.map(source=>source.name),[1,2,3]);
 assert.deepEqual([on.stats.published,on.stats.presented,on.stats.skipped],[off.stats.published,off.stats.presented,off.stats.skipped]);
 assert.deepEqual(on.seen.map(row=>row.slice(0,3)),off.seen.map(row=>row.slice(0,3)));
 // The tags are never drawn on the game's canvas: its context is asked for bitmaps only (drawImage is all it has).
 const source=readFileSync(new URL('../../web/petz/browser-name-tag-frames.js',import.meta.url),'utf8');assert.doesNotMatch(source,/visible\.getContext|putImageData|drawImage/);
});

test('the frames of one element belong to the canvas they are shown on; a list crosses from the game\'s worker as plain data',()=>{
 const f=fixture(),show=createBrowserNameTagFrames(f.view),element=f.host(),first=f.canvas(),second=f.canvas();
 show(record(1,element,[{id:1,name:'Bo',x:100,y:100}]),1,first,undefined);
 show(record(2,element,[{id:1,name:'Bo',x:112,y:94}]),1/3,first,7);
 assert.deepEqual(f.strokes(f.made[0]),[f.at(100,100),f.at(104,98)]);
 // The same record again for another frame (it was carried on): at rest.
 show(record(2,element,[{id:1,name:'Bo',x:112,y:94}]),1/3,first,8);assert.deepEqual(f.strokes(f.made[0]).at(-1),f.at(112,94));
 // No canvas to show on (the window is gone): nothing happens.
 show(record(3,element,[{id:1,name:'Bo',x:1,y:1}]),1,undefined,9);assert.equal(f.made.length,1);
 // The window's canvas was replaced: the old tag canvas goes and a new one is made over the new canvas.
 show(record(4,element,[{id:1,name:'Bo',x:112,y:94}]),1,second,10);
 assert.deepEqual([f.made.length,f.made[0].removed,f.made[1].removed],[2,true,false]);assert.deepEqual(f.strokes(f.made[1]),[f.at(112,94)]);
 const bridge=readFileSync(new URL('../../web/petz/browser-worker-bridge.js',import.meta.url),'utf8'),host=readFileSync(new URL('../../web/petz/browser-native-application-host.js',import.meta.url),'utf8');
 assert.ok(bridge.includes('if(o.tags)record.tags=o.tags;'),'the worker sends the list with its frame\'s record');
 assert.ok(host.includes('return {...record,element,styles:'),'and the page keeps every field of a record');
});
