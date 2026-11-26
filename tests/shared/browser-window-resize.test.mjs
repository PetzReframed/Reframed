import test from 'node:test';
import assert from 'node:assert/strict';
import {browserWindowGrip,browserWindowOffset} from '../../web/shared/browser-window-resize.js';
import {classicPortPanel} from '../../web/shared/browser-classic-dialog-style.js';
// The size grip of the port's windows and the Help viewer (browser-window-resize.js), on a small layout double: a
// window centred in a 1000 by 700 game area, as an options panel is in its overlay, with a caption, a body (padding
// 7 above and 10 below), content above an optional growing list (100 pixels) and a footer row (23 pixels, 10 above it).
// The window opens at 480 by 300 with no room to spare.
const px=value=>Number.parseFloat(value)||0;
function el(doc,tag){
 const node={tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],parentElement:null,listeners:new Map(),captured:null,isConnected:true,
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k];},
  appendChild(child){child.parentElement=this;this.children.push(child);return child;},append(...children){for(const child of children)this.appendChild(child);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);},removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of [...this.listeners.get(type)??[]])fn(event);return event;},
  setPointerCapture(id){this.captured=id;},
  querySelectorAll(selector){const out=[],name=/^\[data-([a-z-]+)\]$/.exec(selector)?.[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());const visit=n=>{for(const c of n.children){if(name?c.dataset[name]!==undefined:selector.split(',').includes(c.tag))out.push(c);visit(c);}};visit(this);return out;},
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;},
  get classList(){return{add:()=>{}};}};
 return node;
}
// resize(win, width, height) and allowed(), when given, are the grip's own options.
function scene({grow=true,minimum=null,resize=null,allowed=undefined}={}){
 const doc={adoptedStyleSheets:[],defaultView:{getComputedStyle:e=>e.computed??{},addEventListener(){},removeEventListener(){}}};doc.createElement=tag=>el(doc,tag);
 const area={width:1000,height:700},game=el(doc,'div'),win=el(doc,'section'),body=el(doc,'div'),list=el(doc,'div'),footer=el(doc,'div');
 game.appendChild(win);win.appendChild(body);if(grow)body.appendChild(list);body.appendChild(footer);
 const W=()=>px(win.style.width)||480,H=()=>px(win.style.height)||300;
 Object.defineProperty(game,'offsetWidth',{get:()=>area.width});game.getBoundingClientRect=()=>({left:0,top:0,right:area.width,bottom:area.height,width:area.width,height:area.height});
 Object.defineProperties(win,{offsetWidth:{get:W},offsetHeight:{get:H}});
 win.getBoundingClientRect=()=>{const [x,y]=browserWindowOffset(win),left=(area.width-W())/2+x,top=(area.height-H())/2+y;return{left,top,right:left+W(),bottom:top+H(),width:W(),height:H()};};
 body.getBoundingClientRect=()=>{const r=win.getBoundingClientRect();return{left:r.left+3,top:r.top+22,right:r.right-3,bottom:r.bottom-3};};
 body.computed={paddingBottom:'10px',borderBottomWidth:'0px'};footer.computed={marginBottom:'0px'};
 list.dataset.windowGrow='true';footer.dataset.windowFooter='true';footer.style.marginTop='10px';
 const listHeight=()=>px(list.style.height)||100,other=grow?125:225; //the content above the footer: the window opens full
 Object.defineProperty(list,'offsetHeight',{get:listHeight});
 footer.getBoundingClientRect=()=>{const b=body.getBoundingClientRect(),top=b.top+7+other+(grow?listHeight():0)+px(footer.style.marginTop);return{top,bottom:top+23};};
 const grip=browserWindowGrip(win,{area:()=>game,minimum,resize:resize&&((width,height)=>resize(win,width,height)),allowed});
 const drag=(dx,dy,{button=0,id=1}={})=>{grip.fire('pointerdown',{button,pointerId:id,isPrimary:true,clientX:500,clientY:400});grip.fire('pointermove',{pointerId:id,clientX:500+dx,clientY:400+dy});grip.fire('pointerup',{pointerId:id});};
 const corner=()=>{const r=win.getBoundingClientRect();return[r.left,r.top];};
 return{doc,win,body,list,footer,grip,drag,corner,size:()=>[win.offsetWidth,win.offsetHeight]};
}

test('the grip is a picture in the window\'s corner, without a name',()=>{
 const f=scene();assert.equal(f.win.children.at(-1),f.grip);
 assert.deepEqual([f.grip.className,f.grip.dataset.windowGrip,f.grip.attributes['aria-hidden']],['nd-grip','true','true']);
});

test('dragging the grip resizes the window with its top-left corner in place; the list takes the added height',()=>{
 const f=scene(),[left,top]=f.corner();assert.deepEqual([left,top],[260,200]);
 f.drag(100,80);
 assert.deepEqual(f.size(),[580,380]);assert.deepEqual(f.corner(),[260,200],'a centred window is offset back to its corner');
 assert.equal(f.win.style.translate,'50px 40px');
 assert.deepEqual([f.list.style.height,f.list.style.maxHeight],['180px','180px']);assert.equal(f.footer.style.marginTop,'10px','the list fills the room: the footer is at the bottom');
 // A second drag goes on from there; the list's starting height stays the one it opened with.
 f.drag(-50,-30);assert.deepEqual(f.size(),[530,350]);assert.equal(f.list.style.height,'150px');assert.deepEqual(f.corner(),[260,200]);
});

test('the window is never smaller than its opening size, nor larger than the area right and below it',()=>{
 const f=scene();
 f.drag(-300,-300);assert.deepEqual(f.size(),[480,300]);assert.equal(f.list.style.height,'100px');assert.equal(f.win.style.translate,'0px 0px');
 f.drag(2000,2000);assert.deepEqual(f.size(),[740,500],'up to the area\'s right and bottom edges');
 const r=f.win.getBoundingClientRect();assert.deepEqual([r.left,r.top,r.right,r.bottom],[260,200,1000,700]);assert.equal(f.list.style.height,'300px');
});

test('without a growing list the footer is pushed down to the window\'s bottom, and back',()=>{
 const f=scene({grow:false});
 f.drag(0,80);assert.equal(f.footer.style.marginTop,'90px');
 const b=f.body.getBoundingClientRect(),r=f.footer.getBoundingClientRect();assert.equal(b.bottom-10-r.bottom,0,'the footer ends where the body\'s padding begins');
 f.drag(0,-80);assert.equal(f.footer.style.marginTop,'10px');assert.equal(f.footer.dataset.windowMargin,'10','its own margin is kept from the first press');
});

test('a given minimum lets the window shrink below its opening size, the list keeping its height',()=>{
 const f=scene({minimum:()=>({width:320,height:240})});
 f.drag(-500,-500);assert.deepEqual(f.size(),[320,240]);assert.equal(f.list.style.height,'100px');
});

test('only the primary button\'s own pointer drags, until it is released',()=>{
 const f=scene();
 f.drag(100,100,{button:2});assert.deepEqual(f.size(),[480,300]);assert.equal(f.grip.captured,null);
 const down=f.grip.fire('pointerdown',{button:0,pointerId:7,isPrimary:true,clientX:0,clientY:0});assert.equal(down.prevented,true);assert.equal(down.stopped,true);assert.equal(f.grip.captured,7);
 assert.equal(f.grip.fire('mousedown').prevented,true,'no focus change or text selection while dragging');
 f.grip.fire('pointermove',{pointerId:8,clientX:90,clientY:90});assert.deepEqual(f.size(),[480,300],'another pointer');
 f.grip.fire('pointermove',{pointerId:7,clientX:20,clientY:10});assert.deepEqual(f.size(),[500,310]);
 f.grip.fire('lostpointercapture',{pointerId:7});f.grip.fire('pointermove',{pointerId:7,clientX:90,clientY:90});assert.deepEqual(f.size(),[500,310],'ended');
});

test('a port addition in a template window\'s bottom row keeps its distance from the bottom edge',()=>{
 // A port button standing in the bottom row of a window laid out from a template (the Welcome page's Discord button).
 const f=scene({grow:false}),row=el(f.doc,'a');row.dataset.windowBottom='true';row.style.top='250px';f.win.appendChild(row);
 f.drag(0,80);assert.equal(row.style.top,'330px');assert.equal(row.dataset.windowTop,'250','its top is kept from the first press');
 f.drag(0,-80);assert.equal(row.style.top,'250px');
});

test('resize() gives the window its size instead of its style, the marked elements following; allowed() can refuse a press',()=>{
 // A template window or a native dialog sizes itself (its controls, its window rectangle).
 const sizes=[],f=scene({resize:(win,width,height)=>{sizes.push([width,height]);Object.assign(win.style,{width:width+'px',height:height+'px'});}});
 f.drag(100,80);assert.deepEqual(sizes,[[580,380]]);assert.deepEqual(f.size(),[580,380]);assert.equal(f.list.style.height,'180px');assert.deepEqual(f.corner(),[260,200]);
 // A native dialog that takes no input (a dialog above it, its own command running) refuses the press.
 const g=scene({allowed:()=>false}),down=g.grip.fire('pointerdown',{button:0,pointerId:3,isPrimary:true,clientX:0,clientY:0});
 assert.equal(down.prevented,undefined);assert.equal(g.grip.captured,null);g.grip.fire('pointermove',{pointerId:3,clientX:100,clientY:100});assert.deepEqual(g.size(),[480,300]);
});

test('a window\'s offset is read from its translate',()=>{
 for(const [translate,offset]of [['',[0,0]],['12px 34px',[12,34]],['5px',[5,0]],['none',[0,0]],[' -3.5px 7px ',[-3.5,7]]])assert.deepEqual(browserWindowOffset({style:{translate}}),offset,translate);
 assert.deepEqual(browserWindowOffset({style:{}}),[0,0]);
});

test('a port panel has the grip unless it is a message, and its caption moves it on from where the grip left it',()=>{
 const doc={adoptedStyleSheets:[],activeElement:null,defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}},getComputedStyle:()=>({}),addEventListener(){},removeEventListener(){}}};doc.createElement=tag=>el(doc,tag);
 const {dialog}=classicPortPanel(doc,'Panel',()=>{},'Close window');assert.equal(dialog.children.at(-1).dataset.windowGrip,'true');
 assert.equal(classicPortPanel(doc,'Message',()=>{},'Close window',{resizable:false}).dialog.children.some(c=>c.dataset.windowGrip),false);
 assert.match(doc.adoptedStyleSheets[0].text,/\.nd-window \.nd-grip\{[^}]*cursor:nwse-resize/);assert.match(doc.adoptedStyleSheets[0].text,/@media\(max-width:1055\.98px\)\{\.nd-window \.nd-grip\{display:none\}\}/);
 const overlay=el(doc,'div');overlay.appendChild(dialog);Object.defineProperty(overlay,'offsetWidth',{get:()=>1000});
 overlay.getBoundingClientRect=()=>({left:0,top:0,right:1000,bottom:700,width:1000,height:700});dialog.getBoundingClientRect=()=>({left:300,top:200,right:780,bottom:500,width:480,height:300});
 dialog.style.translate='30px 40px'; //where a resize by the grip left it
 const caption=dialog.children[0];caption.fire('pointerdown',{button:0,pointerId:1,isPrimary:true,clientX:400,clientY:210,target:caption});caption.fire('pointermove',{pointerId:1,clientX:410,clientY:215});
 assert.equal(dialog.style.translate,'40px 45px');
});
