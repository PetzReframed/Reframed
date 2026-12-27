import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSIC_SCROLL_BAR,classicMulDiv,classicScrollBarParts,classicScrollBarValue,classicScrollBarHit,classicScrollBarWheelDelta,createClassicScrollBar} from '../../web/shared/browser-classic-scroll-bar.js';
// The classic scroll bar of the dialog platform (browser-classic-scroll-bar.js; docs petz/world/playpen.md, "The
// classic scroll bar"), on a small layout double: a horizontal bar 124 pixels long and 17 high, as General Options'
// Playpen Wallpaper bar is on a desktop page, with the range of its 61 rows.
const WALLPAPERS={min:0,max:60,page:0};
function el(tag){
 const node={tag,style:{},attributes:{},children:[],listeners:new Map(),classes:new Set(),focused:0,
  setAttribute(k,v){this.attributes[k]=String(v);},appendChild(child){this.children.push(child);return child;},
  addEventListener(type,fn){const list=this.listeners.get(type)??[];list.push(fn);this.listeners.set(type,list);},
  removeEventListener(type,fn){const list=this.listeners.get(type);if(!list)return;const next=list.filter(f=>f!==fn);if(next.length)this.listeners.set(type,next);else this.listeners.delete(type);},
  fire(type,event){for(const fn of [...this.listeners.get(type)??[]])fn(event);},
  focus(){this.focused++;},setPointerCapture(){},releasePointerCapture(){},
  classList:{toggle:(name,on)=>{if(on)node.classes.add(name);else node.classes.delete(name);}}};
 return node;
}
function fixture({vertical=false,allowed=()=>true}={}){
 const timers=[],sent=[],view={setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length;},clearTimeout:id=>{if(timers[id-1])timers[id-1].cleared=true;}};
 const doc={defaultView:view,createElement:el},node=el('div');node.offsetWidth=vertical?17:124;node.offsetHeight=vertical?124:17;node.getBoundingClientRect=()=>({left:0,top:0,width:node.offsetWidth,height:node.offsetHeight});
 const bar=createClassicScrollBar(doc,node,{vertical,width:node.offsetWidth,height:node.offsetHeight,send:(code,pos)=>sent.push([code,pos]),allowed});
 const pointer=(type,x,y=8)=>node.fire(type,{button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y,preventDefault(){}});
 const key=name=>{let prevented=false;node.fire('keydown',{key:name,preventDefault(){prevented=true;}});return prevented;};
 const wheel=(event={},target=node)=>{let prevented=false;target.fire('wheel',{deltaMode:0,deltaX:0,deltaY:0,ctrlKey:false,...event,preventDefault(){prevented=true;}});return prevented;};
 const part=name=>node.children.find(c=>c.className==='nd-sb-part nd-sb-'+name);
 return{node,bar,sent,timers,pointer,key,wheel,part};
}

test('MulDiv rounds the product to the nearest integer, halves away from zero, and answers -1 for a zero divisor',()=>{
 assert.deepEqual([classicMulDiv(76,30,60),classicMulDiv(5,1,2),classicMulDiv(-5,1,2),classicMulDiv(7,3,4),classicMulDiv(1,1,0)],[38,3,-3,5,-1]);
});

test('the parts along the bar: 16-pixel arrows, a 16-pixel thumb without a page, a thumb of the page with one',()=>{
 // Without a page the thumb runs over the 76 pixels between the arrows, less its own 16.
 for(const [pos,at] of [[0,16],[30,54],[60,92]])assert.deepEqual(classicScrollBarParts(124,{...WALLPAPERS,pos}),{arrow:16,thumbPos:at,thumbSize:16},String(pos));
 assert.deepEqual(classicScrollBarParts(124,{min:0,max:0,page:0,pos:0}),{arrow:16,thumbPos:16,thumbSize:16},'a range of one value');
 // With a page: track * page / (range + 1), and the top position is max - (page - 1).
 assert.deepEqual(classicScrollBarParts(200,{min:0,max:99,page:10,pos:90}),{arrow:16,thumbPos:167,thumbSize:17});
 assert.equal(classicScrollBarParts(200,{min:0,max:9999,page:1,pos:0}).thumbSize,CLASSIC_SCROLL_BAR.minimumThumb,'at least 6 pixels');
 // A bar shorter than two arrows and 4 pixels has smaller arrows and no thumb, and a disabled bar has no thumb.
 assert.deepEqual(classicScrollBarParts(30,{...WALLPAPERS,pos:0}),{arrow:13,thumbPos:0,thumbSize:0});
 assert.deepEqual(classicScrollBarParts(4,{...WALLPAPERS,pos:0}),{arrow:0,thumbPos:0,thumbSize:0});
 assert.deepEqual(classicScrollBarParts(124,{...WALLPAPERS,pos:30},false),{arrow:16,thumbPos:0,thumbSize:0});
});

test('a thumb\'s place gives its value, and a point gives the part it is on',()=>{
 assert.deepEqual([0,16,54,92,200].map(at=>classicScrollBarValue(124,WALLPAPERS,at)),[0,0,30,60,60]);
 const parts=classicScrollBarParts(124,{...WALLPAPERS,pos:30});
 assert.deepEqual([5,30,60,80,120].map(at=>classicScrollBarHit(124,parts,at)),['back','pageBack','thumb','pageForward','forward']);
 assert.equal(classicScrollBarHit(124,{arrow:16,thumbPos:0,thumbSize:0},90),'pageBack','without a thumb the whole track pages back');
});

test('SetScrollInfo keeps the position inside the range, and the bar tells its range and value',()=>{
 const f=fixture();
 assert.equal(f.bar.set({mask:5,min:0,max:60,page:0,pos:75}),60);assert.equal(f.bar.set({mask:4,pos:-3}),0);assert.equal(f.bar.set({mask:4,pos:59}),59);
 assert.deepEqual([f.node.attributes['aria-valuemin'],f.node.attributes['aria-valuemax'],f.node.attributes['aria-valuenow']],['0','60','59']);
 assert.equal(f.part('thumb').style.left,'91px');assert.equal(f.part('right').style.left,'108px');
 assert.deepEqual(f.sent,[],'the control never scrolls itself');
});

test('an arrow sends a line at once, again after 200 ms and then every 50 ms, and its release ends the scroll',()=>{
 const f=fixture();f.bar.set({mask:5,...WALLPAPERS,pos:60});
 f.pointer('pointerdown',5);assert.equal(f.node.focused,1,'a press takes the keyboard');assert.deepEqual(f.sent,[[0,0]]);
 assert.ok(f.part('left').classes.has('nd-sb-pressed'));assert.equal(f.timers.at(-1).delay,200);
 f.timers.at(-1).fn();assert.deepEqual(f.sent,[[0,0],[0,0]]);assert.equal(f.timers.at(-1).delay,50);
 f.pointer('pointerup',5);assert.deepEqual(f.sent,[[0,0],[0,0],[8,0]]);assert.ok(f.timers.at(-1).cleared);assert.ok(!f.part('left').classes.has('nd-sb-pressed'));
 f.sent.length=0;f.pointer('pointerdown',120);f.pointer('pointerup',120);assert.deepEqual(f.sent,[[1,0],[8,0]],'the right arrow');
 f.sent.length=0;f.bar.set({mask:4,pos:30});f.pointer('pointerdown',30);f.pointer('pointerup',30);f.pointer('pointerdown',80);f.pointer('pointerup',80);
 assert.deepEqual(f.sent,[[2,0],[8,0],[3,0],[8,0]],'the track either side of the thumb pages');
});

test('dragging the thumb sends each new value, then the last one and the end of the scroll',()=>{
 const f=fixture();f.bar.set({mask:5,...WALLPAPERS,pos:55});
 const at=classicScrollBarParts(124,{...WALLPAPERS,pos:55}).thumbPos;
 f.pointer('pointerdown',at+8);assert.deepEqual(f.sent,[],'a press on the thumb sends nothing yet');
 f.pointer('pointermove',at+8);assert.deepEqual(f.sent,[],'nor does a move that keeps the value');
 f.pointer('pointermove',-10);assert.deepEqual(f.sent,[[5,0]],'past the left end: the first row');
 f.pointer('pointerup',-10);assert.deepEqual(f.sent,[[5,0],[4,0],[8,0]]);
 // A pointer taken far from the bar puts the thumb back where the drag began.
 f.sent.length=0;f.bar.set({mask:4,pos:30});f.pointer('pointerdown',62);f.pointer('pointermove',20);f.pointer('pointermove',20,200);
 assert.deepEqual(f.sent.map(s=>s[0]),[5,5]);assert.equal(f.sent.at(-1)[1],30);
});

test('with the keyboard the arrows send lines, Page Up and Page Down pages, Home and End the ends; other keys pass',()=>{
 const f=fixture();f.bar.set({mask:5,...WALLPAPERS,pos:30});
 for(const name of ['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','PageUp','PageDown','Home','End'])assert.ok(f.key(name),name);
 assert.deepEqual(f.sent.map(s=>s[0]),[0,0,1,1,2,3,6,7]);
 assert.equal(f.key('Escape'),false,'Escape reaches the dialog');assert.equal(f.sent.length,8);
});

test('a disabled bar has no thumb and takes no input',()=>{
 const f=fixture();f.bar.set({mask:5,...WALLPAPERS,pos:30});f.bar.enable(false);
 assert.equal(f.part('thumb').style.display,'none');assert.equal(f.node.attributes['aria-disabled'],'true');
 f.pointer('pointerdown',5);f.key('PageUp');assert.equal(f.wheel({deltaY:100}),false);assert.deepEqual(f.sent,[]);
 f.bar.enable(true);assert.equal(f.part('thumb').style.display,'');f.key('PageUp');assert.deepEqual(f.sent,[[2,0]]);
});

test('the mouse wheel moves a classic scroll bar by whole notches, accumulates partial deltas, accepts horizontal wheel on a horizontal bar and shares companion targets',()=>{
 assert.equal(classicScrollBarWheelDelta({deltaY:100,deltaMode:0},false),-120);
 assert.equal(classicScrollBarWheelDelta({wheelDeltaY:120,deltaY:-100,deltaMode:0},false),120);
 assert.equal(classicScrollBarWheelDelta({deltaY:3,deltaMode:1},false),-120,'line mode');
 assert.equal(classicScrollBarWheelDelta({deltaX:100,deltaY:0,deltaMode:0},false),-120,'horizontal wheel on horizontal bar');
 assert.equal(classicScrollBarWheelDelta({deltaX:-40,deltaY:2,deltaMode:0},false),48,'larger horizontal axis wins on horizontal bar');
 assert.equal(classicScrollBarWheelDelta({deltaX:100,deltaY:0,deltaMode:0},true),0,'horizontal wheel ignored on vertical bar');
 const f=fixture();f.bar.set({mask:5,...WALLPAPERS,pos:30});
 assert.equal(f.wheel({wheelDeltaY:-120,deltaY:100}),true);assert.deepEqual(f.sent,[[1,0]],'wheel down moves forward');
 assert.equal(f.wheel({wheelDeltaY:120,deltaY:-100}),true);assert.deepEqual(f.sent,[[1,0],[0,0]],'wheel up moves back');
 f.sent.length=0;assert.equal(f.wheel({wheelDeltaX:-120,deltaX:100}),true);assert.equal(f.wheel({wheelDeltaX:120,deltaX:-100}),true);
 assert.deepEqual(f.sent,[[1,0],[0,0]],'horizontal wheel moves a horizontal bar');
 // Partial deltas accumulate across companion targets bound via bindWheel until a whole 120-unit notch completes.
 const preview=el('div');f.bar.bindWheel(preview);f.bar.bindWheel(preview);assert.equal(preview.listeners.get('wheel').length,1,'binding the same target twice adds one listener');
 f.sent.length=0;assert.equal(f.wheel({wheelDeltaY:-60,deltaY:50},preview),true);assert.deepEqual(f.sent,[],'partial delta held');
 assert.equal(f.wheel({wheelDeltaY:-60,deltaY:50}),true);assert.deepEqual(f.sent,[[1,0]],'completed on the bar');
 f.sent.length=0;assert.equal(f.wheel({wheelDeltaY:240,deltaY:-200},preview),true);assert.deepEqual(f.sent,[[0,0],[0,0]],'two notches send two lines');
 // Ctrl+wheel, active thumb drag, and a disabled bar ignore the wheel; disabling also clears held partial deltas.
 f.sent.length=0;assert.equal(f.wheel({wheelDeltaY:-120,deltaY:100,ctrlKey:true}),false);assert.deepEqual(f.sent,[]);
 const at=classicScrollBarParts(124,{...WALLPAPERS,pos:30}).thumbPos;
 f.pointer('pointerdown',at+8);assert.equal(f.wheel({wheelDeltaY:-120,deltaY:100}),false);assert.deepEqual(f.sent,[]);f.pointer('pointerup',at+8);
 f.sent.length=0;assert.equal(f.wheel({wheelDeltaY:-60,deltaY:50},preview),true);f.bar.enable(false);f.bar.enable(true);
 assert.equal(f.wheel({wheelDeltaY:-60,deltaY:50},preview),true);assert.deepEqual(f.sent,[],'disabling cleared the earlier partial delta');
 f.bar.dispose();assert.equal(f.node.listeners.has('wheel'),false);assert.equal(preview.listeners.has('wheel'),false);
});
