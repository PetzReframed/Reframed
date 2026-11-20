import test from 'node:test';import assert from 'node:assert/strict';
import {browserCaptionDrag,moveBrowserNativeWindow} from '../../web/shared/browser-caption-drag.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

// A DOM element stand-in: a page rectangle, listeners and pointer capture.
function node({left=0,top=0,width=0,height=0,offsetWidth=width}={}){
 const listeners=new Map(),e={style:{},offsetWidth,captured:null,
  getBoundingClientRect:()=>({left,top,right:left+width,bottom:top+height,width,height}),
  addEventListener(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);},
  removeEventListener(name,fn){listeners.get(name)?.delete(fn);},
  setPointerCapture(id){e.captured=id;},
  count:name=>listeners.get(name)?.size??0,
  fire(type,props={}){const event={type,button:0,pointerId:1,clientX:0,clientY:0,target:e,prevented:false,stopped:false,preventDefault(){event.prevented=true;},stopPropagation(){event.stopped=true;},...props};for(const fn of [...(listeners.get(type)??[])])fn(event);return event;}};
 return e;
}
function setup({scale=1,allowed=()=>true}={}){
 // The 1024x768 game area at page (50,40), shown at 1/scale; the window at game (100,100) 200x100.
 const area=node({left:50,top:40,width:1024/scale,height:768/scale,offsetWidth:1024}),caption=node(),close=node(),win=node({left:50+100/scale,top:40+100/scale,width:200/scale,height:100/scale}),log=[];
 browserCaptionDrag(caption,{area:()=>area,parts:()=>[win],buttons:[close],allowed,begin:()=>log.push(['begin']),move:(dx,dy)=>log.push(['move',dx,dy]),end:()=>log.push(['end'])});
 return{area,caption,close,win,log};
}

test('only a left press on the caption itself starts a move; the caption buttons and other buttons do not',()=>{
 const f=setup();assert.equal(f.caption.style.userSelect,'none');assert.equal(f.caption.style.touchAction,'none');
 const onClose=f.caption.fire('pointerdown',{target:f.close});assert.equal(onClose.prevented,false);
 const right=f.caption.fire('pointerdown',{button:2});assert.equal(right.prevented,false);
 assert.deepEqual(f.log,[]);assert.equal(f.caption.count('pointermove'),0);assert.equal(f.caption.captured,null);
 const blocked=setup({allowed:()=>false}),denied=blocked.caption.fire('pointerdown');assert.equal(denied.prevented,false);assert.deepEqual(blocked.log,[]);
 const press=f.caption.fire('pointerdown',{pointerId:7,clientX:200,clientY:150});
 assert.equal(press.prevented,true);assert.equal(press.stopped,true);assert.equal(f.caption.captured,7);assert.deepEqual(f.log,[['begin']]);
 // The press keeps focus: its compatibility mousedown is cancelled while the move runs.
 assert.equal(f.caption.fire('mousedown').prevented,true);
 assert.equal(f.caption.fire('pointerdown',{clientX:0}).prevented,false,'a second press during the move is ignored');
});

test('the window follows the pointer and stays wholly inside the game area; release ends the move once',()=>{
 const f=setup();f.caption.fire('pointerdown',{clientX:200,clientY:150});
 f.caption.fire('pointermove',{clientX:230,clientY:140});
 f.caption.fire('pointermove',{clientX:230,clientY:140}); // no change: no step
 f.caption.fire('pointermove',{clientX:2000,clientY:2000}); // right/bottom edges: 1024-300, 768-200 from (100,100)
 f.caption.fire('pointermove',{clientX:-2000,clientY:-2000}); // left/top edges
 f.caption.fire('pointerup');f.caption.fire('lostpointercapture');
 assert.deepEqual(f.log,[['begin'],['move',30,-10],['move',724,568],['move',-100,-100],['end']]);
 for(const name of ['pointermove','pointerup','pointercancel','lostpointercapture'])assert.equal(f.caption.count(name),0,name);
 f.caption.fire('pointermove',{clientX:300,clientY:300});assert.equal(f.log.length,5,'nothing runs between moves');
 assert.equal(f.caption.fire('mousedown').prevented,false);
});

test('a scaled game area converts page pixels to game pixels; cancel and lost capture end the move',()=>{
 const f=setup({scale:2});f.caption.fire('pointerdown',{clientX:100,clientY:100});
 f.caption.fire('pointermove',{clientX:110.4,clientY:95});f.caption.fire('pointermove',{clientX:1000,clientY:100});
 f.caption.fire('pointercancel');
 assert.deepEqual(f.log,[['begin'],['move',21,-10],['move',724,0],['end']]);
 const g=setup();g.caption.fire('pointerdown');g.caption.fire('lostpointercapture');assert.deepEqual(g.log,[['begin'],['end']]);
});

test('inside the page\'s game view a window stays below the view\'s top edge, the first row of the game area it shows',()=>{
 // The page shows the game area from row 26 (browser-game-area.js): the view's top is 26 game pixels below the area's.
 const f=setup(),view=node({left:50,top:40+26,width:1024,height:742});f.area.closest=selector=>selector==='[data-game-view]'?view:null;
 f.caption.fire('pointerdown',{clientX:200,clientY:150});f.caption.fire('pointermove',{clientX:-2000,clientY:-2000});f.caption.fire('pointerup');
 assert.deepEqual(f.log,[['begin'],['move',-100,-74],['end']]);
 const g=setup({scale:2}),shown=node({left:50,top:40+13,width:512,height:371});g.area.closest=()=>shown;
 g.caption.fire('pointerdown',{clientX:100,clientY:100});g.caption.fire('pointermove',{clientX:100,clientY:-2000});g.caption.fire('pointerup');
 assert.deepEqual(g.log,[['begin'],['move',0,-74],['end']]);
});

test('a window larger than the game area keeps its left and top edges inside',()=>{
 const area=node({width:1024,height:768}),caption=node(),win=node({left:-50,top:-20,width:1200,height:900}),log=[];
 browserCaptionDrag(caption,{area:()=>area,parts:()=>[win,node({left:0,top:0,width:10,height:10})],move:(dx,dy)=>log.push([dx,dy])});
 caption.fire('pointerdown');caption.fire('pointermove',{clientX:-500,clientY:500});
 assert.deepEqual(log,[[50,20]]);
});

test('a native move step sends WM_MOVING with the proposed screen rectangle, moves the window and sends WM_MOVE with the client origin',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),windows=createBrowserWindowPlatform(heap),hwnd={},element={style:{}},messages=[];
 windows.bindWindow(hwnd,{element,rect:{left:300,top:200,right:500,bottom:300},viewport:()=>({left:0,top:0,right:1024,bottom:768}),repaint:()=>{},clientInsets:()=>({left:3,top:22,right:3,bottom:3})});
 const send=(message,wp,lp)=>{if(message===0x216){const d=new DataView(lp.buffer,lp.byteOffset,16);messages.push([message,wp,[0,4,8,12].map(o=>d.getInt32(o,true))]);if(d.getInt32(0,true)<0){d.setInt32(0,0,true);d.setInt32(8,200,true);}}else messages.push([message,wp,lp]);return 0;};
 moveBrowserNativeWindow(heap,windows.hostServices,hwnd,send,{left:310,top:190,right:510,bottom:290});
 const rect=heap.registerStackStorage(new Uint8Array(16));windows.hostServices.getWindowRect(hwnd,rect);
 assert.deepEqual([...new Int32Array(rect.buffer,rect.byteOffset,4)],[310,190,510,290]);heap.releaseStackStorage(rect);
 assert.deepEqual(messages,[[0x216,0,[310,190,510,290]],[3,0,((190+22)<<16)|(310+3)]]);
 assert.equal(element.style.left,'310px');assert.equal(element.style.top,'190px');assert.equal(element.style.width,'200px');
 // The procedure may change the proposed rectangle; the window takes its position (size kept).
 messages.length=0;moveBrowserNativeWindow(heap,windows.hostServices,hwnd,send,{left:-5,top:10,right:195,bottom:110});
 assert.deepEqual(messages[1],[3,0,((10+22)<<16)|3]);assert.equal(element.style.left,'0px');assert.equal(element.style.width,'200px');
});


test('caption drag ignores secondary contacts and ends only for its captured pointer',()=>{
 const f=setup();f.caption.fire('pointerdown',{pointerId:7,pointerType:'touch',clientX:100,clientY:100});
 f.caption.fire('pointermove',{pointerId:8,clientX:400,clientY:400});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])f.caption.fire(type,{pointerId:8});
 assert.deepEqual(f.log,[['begin']]);
 f.caption.fire('pointermove',{pointerId:7,clientX:110,clientY:120});
 f.caption.fire('pointercancel',{pointerId:7});
 assert.deepEqual(f.log,[['begin'],['move',10,20],['end']]);
 const g=setup();g.caption.fire('pointerdown',{pointerId:8,pointerType:'touch',isPrimary:false});assert.deepEqual(g.log,[]);
});
