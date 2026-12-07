import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/shared/browser-options-panels.js';
import {classicTabs} from '../../web/shared/browser-classic-dialog-style.js';
import {browserWindowOffset} from '../../web/shared/browser-window-resize.js';

const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const px=value=>Number.parseFloat(value)||0;
function events(){
 const listeners=new Map();
 return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
  fire(type,event={}){event.preventDefault??=()=>{};event.stopPropagation??=()=>{};for(const fn of [...listeners.get(type)??[]])fn(event);},
  count(type){return listeners.get(type)?.size??0;}};
}
// A flex-centered panel with real tabs. The layout double applies only declared
// CSS dimensions/maxima and translate, independently of the bounds fitter.
function fixture({area=rect(0,0,1000,700),clip=area,scale=1,width=1000,height=700,kind='cheats',fixedHeight=null}={}){
 const frames=new Map(),observers=[];let nextFrame=0,panel,tabs;
 const visual=Object.assign(events(),{offsetLeft:0,offsetTop:0,width,height});
 const view=Object.assign(events(),{innerWidth:width,innerHeight:height,visualViewport:visual,
  CSSStyleSheet:class{replaceSync(text){this.text=text;}},getComputedStyle:e=>e.style,
  requestAnimationFrame(fn){frames.set(++nextFrame,fn);return nextFrame;},cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{
   constructor(callback){this.callback=callback;this.elements=new Set();this.disconnected=false;observers.push(this);}
   observe(element){this.elements.add(element);}
   disconnect(){this.disconnected=true;this.elements.clear();}
  }});
 const doc={defaultView:view,adoptedStyleSheets:[],activeElement:null};
 const size={area,clip,scale};
 function element(tag){
  const style={setProperty(name,value){this[name]=String(value);},getPropertyValue(name){return this[name]??'';},removeProperty(name){delete this[name];}};
  const e=Object.assign(events(),{tag,ownerDocument:doc,style,dataset:{},attributes:{},children:[],parentElement:null,hidden:false,tabIndex:0,
   setAttribute(name,value){this.attributes[name]=String(value);},getAttribute(name){return this.attributes[name];},
   appendChild(child){child.parentElement=this;this.children.push(child);return child;},
   remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);this.parentElement=null;},
   focus(){doc.activeElement=this;},setPointerCapture(){},
   closest(selector){for(let node=this;node;node=node.parentElement)if(selector==='[data-game-view]'&&node.dataset.gameView!==undefined)return node;return null;},
   querySelectorAll(selector){const found=[],key=/^\[data-([a-z-]+)\]$/.exec(selector)?.[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
    const walk=node=>{for(const child of node.children){if(key?child.dataset[key]!==undefined:selector.split(',').includes(child.tag))found.push(child);walk(child);}};walk(this);return found;},
   querySelector(selector){return this.querySelectorAll(selector)[0]??null;},
  });
  const dialogSize=axis=>{
   const requested=axis==='width'?px(e.style.width)||480:px(e.style.height)||({short:220,tall:500}[selected()]??220);
   const maximum=e.style[axis==='width'?'maxWidth':'maxHeight']??'',available=size.area[axis]/size.scale-24;
   let limit=maximum.includes('100%')?available:maximum.endsWith('px')?px(maximum):Infinity;
   const variable=/var\((--[a-z-]+)/.exec(maximum)?.[1];
   if(variable&&e.style.getPropertyValue(variable))limit=Math.min(limit,px(e.style.getPropertyValue(variable)));
   return Math.min(requested,limit);
  };
  Object.defineProperties(e,{
   isConnected:{get:()=>e===doc.root||Boolean(e.parentElement?.isConnected)},
   offsetWidth:{get:()=>e.dataset.browserOptions!==undefined?size.area.width/size.scale:e.dataset.portPanel?dialogSize('width'):0},
   offsetHeight:{get:()=>e.dataset.browserOptions!==undefined?size.area.height/size.scale:e.dataset.portPanel?dialogSize('height'):0},
  });
  e.getBoundingClientRect=()=>{
   if(e.dataset.gameView!==undefined)return size.clip;
   if(e.dataset.browserOptions!==undefined)return size.area;
   if(e.dataset.portPanel){const [x,y]=browserWindowOffset(e),w=e.offsetWidth*size.scale,h=e.offsetHeight*size.scale;
    return rect(size.area.left+(size.area.width-w)/2+x*size.scale,size.area.top+(size.area.height-h)/2+y*size.scale,w,h);}
   return rect(0,0,0,0);
  };
  return e;
 }
 const selected=()=>Object.keys(tabs?.panels??{}).find(key=>!tabs.panels[key].hidden);
 doc.createElement=element;const game=element('main');game.dataset.gameView='true';doc.root=game;
 const container=game.appendChild(element('div'));doc.activeElement=container;
 const panels={[kind]:{title:()=>kind==='behavior'?'Behavior Options':'Cheat Options',build(p,tools){
  panel=p;tabs=classicTabs(tools.node,p.body,{name:'bounds',label:'Categories',keys:['short','tall'],text:key=>key});tabs.select('short');
  if(fixedHeight!==null)p.dialog.style.height=fixedHeight+'px';
 }}};
 const api=createBrowserOptionsPanels({container,panels});
 const notify=target=>{for(const observer of observers)if(observer.elements.has(target))observer.callback([{target}]);};
 function flush(){let count=0;while(frames.size){assert.ok(++count<8,'fit frames settle');const pending=[...frames.values()];frames.clear();for(const run of pending)run();}}
 return{api,view,visual,size,game,frames,observers,notify,flush,
  get panel(){return panel;},get dialog(){return panel.dialog;},get overlay(){return panel.overlay;},
  async open(){await api.open(kind);flush();},
  tab(key){tabs.buttons[key].fire('click');notify(panel.dialog);},
 };
}
function inside(f,bounds){
 const actual=f.dialog.getBoundingClientRect(),epsilon=0.001;
 assert.ok(actual.left>=bounds.left-epsilon&&actual.top>=bounds.top-epsilon&&actual.right<=bounds.right+epsilon&&actual.bottom<=bounds.bottom+epsilon,
  `panel ${JSON.stringify(actual)} stays inside ${JSON.stringify(bounds)}`);
}

test('a taller tab stays visible after the short tab was moved near either vertical edge',async()=>{
 for(const y of [-220,220]){
  const f=fixture();await f.open();
  try{
   f.dialog.style.translate=`37px ${y}px`;inside(f,rect(0,0,1000,700));
   f.tab('tall');assert.equal(f.frames.size,1);f.flush();inside(f,rect(0,0,1000,700));
   assert.equal(browserWindowOffset(f.dialog)[0],37);assert.notEqual(browserWindowOffset(f.dialog)[1],y);
   const fitted=f.dialog.style.translate;f.tab('short');f.flush();inside(f,rect(0,0,1000,700));
   assert.equal(f.dialog.style.translate,fitted,'shrinking does not recenter an already visible panel');
  }finally{f.api.dispose();}
 }
});

test('width growth near the right edge moves only as far as needed and preserves the vertical offset',async()=>{
 const f=fixture();await f.open();
 try{
  f.dialog.style.translate='240px 31px';inside(f,rect(0,0,1000,700));
  f.dialog.style.width='900px';f.notify(f.dialog);f.flush();inside(f,rect(0,0,1000,700));
  assert.equal(browserWindowOffset(f.dialog)[1],31);assert.equal(f.dialog.getBoundingClientRect().right,1000);
  assert.equal(f.dialog.offsetWidth,900,'fitting retains a width that fits');
 }finally{f.api.dispose();}
});

test('the 690-pixel Behavior panel fits a short visible viewport while keeping its scrollable body',async()=>{
 const f=fixture({kind:'behavior',fixedHeight:690,height:360});await f.open();
 try{
  inside(f,rect(0,0,1000,360));assert.equal(f.dialog.style.height,'690px');
  assert.equal(f.dialog.offsetHeight,360);assert.equal(f.panel.body.style.overflow,'auto');
  assert.match(f.dialog.style.maxHeight,/var\(--nd-options-height/);assert.match(f.dialog.style.maxWidth,/var\(--nd-options-width/);
 }finally{f.api.dispose();}
});

test('clipped scaled games cap in logical pixels and place the panel inside the visible game frame',async()=>{
 const f=fixture({area:rect(-100,-80,1000,700),clip:rect(50,40,400,250),scale:0.5,width:600,height:400,fixedHeight:690});
 await f.open();
 try{
  f.dialog.style.width='1200px';f.dialog.style.translate='100px -100px';f.notify(f.dialog);f.flush();
  inside(f,rect(50,40,400,250));assert.equal(f.dialog.offsetWidth,800);assert.equal(f.dialog.offsetHeight,500);
  assert.deepEqual([f.dialog.getBoundingClientRect().width,f.dialog.getBoundingClientRect().height],[400,250]);
 }finally{f.api.dispose();}
});

test('an in-bounds panel retains its dragged offset when content changes without reaching an edge',async()=>{
 const f=fixture();await f.open();
 try{
  f.dialog.style.translate='37.5px -23.25px';f.tab('tall');f.flush();inside(f,rect(0,0,1000,700));
  assert.equal(f.dialog.style.translate,'37.5px -23.25px');
 }finally{f.api.dispose();}
});

test('window and visual viewport changes refit the panel through one queued animation frame',async()=>{
 const f=fixture();await f.open();
 try{
  Object.assign(f.visual,{offsetLeft:100,offsetTop:120,width:600,height:300});
  f.visual.fire('resize');f.visual.fire('scroll');f.view.fire('scroll');assert.equal(f.frames.size,1);
  f.flush();inside(f,rect(100,120,600,300));
  Object.assign(f.view,{innerWidth:500,innerHeight:400});Object.assign(f.visual,{offsetLeft:0,offsetTop:0,width:500,height:400});
  f.view.fire('resize');assert.equal(f.frames.size,1);f.flush();inside(f,rect(0,0,500,400));
 }finally{f.api.dispose();}
});

test('translate-only dragging and game-view scrolling refit without a resize notification',async()=>{
 const f=fixture({height:360});await f.open();const dialog=f.dialog;
 try{
  dialog.style.translate='300px 200px';dialog.fire('pointermove');dialog.fire('pointerup');
  assert.equal(f.frames.size,1);f.flush();inside(f,rect(0,0,1000,360));
  f.size.clip=rect(120,60,700,260);f.game.fire('scroll');
  assert.equal(f.frames.size,1);f.flush();inside(f,f.size.clip);
  dialog.fire('pointermove');assert.equal(f.frames.size,1);
 }finally{f.api.dispose();}
 assert.equal(f.frames.size,0);
 for(const event of ['pointermove','pointerup'])assert.equal(dialog.count(event),0);
 assert.equal(f.game.count('scroll'),0);
 dialog.fire('pointermove');f.game.fire('scroll');assert.equal(f.frames.size,0);
});

test('overlay and game clipping changes are observed and closing retires all fitting work',async()=>{
 const f=fixture();await f.open();
 const observer=f.observers[0];assert.equal(f.observers.length,1);
 for(const element of [f.dialog,f.overlay,f.game])assert.ok(observer.elements.has(element));
 f.size.clip=rect(200,100,500,400);f.notify(f.game);f.notify(f.overlay);f.notify(f.dialog);
 assert.equal(f.frames.size,1);f.flush();inside(f,f.size.clip);
 f.notify(f.dialog);assert.equal(f.frames.size,1);const old=f.dialog,translation=old.style.translate;
 assert.equal(f.api.close(),true);assert.equal(f.frames.size,0);assert.equal(observer.disconnected,true);
 for(const target of [f.view,f.visual])for(const event of ['resize','scroll'])assert.equal(target.count(event),0);
 f.view.fire('resize');f.visual.fire('scroll');f.notify(old);f.flush();assert.equal(old.style.translate,translation);
 await f.open();assert.equal(f.observers.length,2);assert.equal(f.observers[1].disconnected,false);
 f.api.dispose();assert.equal(f.observers[1].disconnected,true);assert.equal(f.frames.size,0);
});
