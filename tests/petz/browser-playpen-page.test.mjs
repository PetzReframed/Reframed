import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileLayout,browserMobilePlacement} from '../../web/shared/browser-mobile-layout.js';

// The Petz Playpen's page (docs interface/page-and-windows.md#the-playpen-page): a game page with no window open,
// just enough DOM for the layout to arrange it (as tests/petz/browser-mobile-layout-arrange.test.mjs builds one).
function fakePage({width=1280,height=720,touch=false}={}){
 const frames=[],requests=[],observers=[];let notify=()=>{};
 const view=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height,requestAnimationFrame(callback){frames.push(callback);return callback;},
  cancelAnimationFrame(callback){const i=frames.indexOf(callback);if(i>=0)frames.splice(i,1);},
  MutationObserver:class{constructor(callback){notify=callback;}observe(){}disconnect(){}},
  ResizeObserver:class{constructor(callback){this.callback=callback;this.elements=new Set();observers.push(this);}observe(element){this.elements.add(element);}disconnect(){this.elements.clear();}},
  PointerEvent:class extends Event{},location:{assign:path=>requests.push(path)}});
 view.visualViewport=Object.assign(new EventTarget(),{width,height,scale:1});
 const doc=Object.assign(new EventTarget(),{defaultView:view,activeElement:null,documentElement:{style:{}}});
 const box=()=>({left:8,top:8,right:view.innerWidth-8,bottom:view.innerHeight-8,width:view.innerWidth-16,height:view.innerHeight-16});
 const element=(extra={})=>Object.defineProperties(Object.assign(new EventTarget(),{ownerDocument:doc,style:{},querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){},removeAttribute(){},getBoundingClientRect:box}),Object.getOwnPropertyDescriptors(extra));
 // The game window's menu bar: its switch's state (data-room-menu-hidden) and its box, 22 rows shown and none hidden.
 const menuBar={dataset:{roomMenuHidden:'false'},offsetHeight:22};
 const workspace=element({querySelector:selector=>selector==='[data-room-menu-hidden]'?menuBar:selector==='[data-room-menu-hidden="true"]'&&menuBar.dataset.roomMenuHidden==='true'?menuBar:null});
 const p={view,page:element(),viewport:element({get clientWidth(){return view.innerWidth-16;}}),workspace,bar:element({offsetHeight:52}),menuBar,requests,notices:0,
  resize(w,h){Object.assign(view,{innerWidth:w,innerHeight:h});Object.assign(view.visualViewport,{width:w,height:h});view.dispatchEvent(new Event('resize'));p.frame();},
  hideMenu(hidden){menuBar.dataset.roomMenuHidden=String(hidden);menuBar.offsetHeight=hidden?0:22;notify();p.frame();},
  // What the page's ResizeObserver reports when an element it watches gets another box.
  observed(target){for(const o of observers)if(o.elements.has(target))o.callback([{target}]);},
  frame(){for(const callback of frames.splice(0))callback(0);}};
 p.layout=()=>createBrowserMobileLayout({page:p.page,viewport:p.viewport,workspace,touchBar:{element:p.bar,capable:()=>touch},onStage:()=>p.notices++});
 return p;
}
const stage=layout=>{const r=layout.playpenStage();return{width:r.right-r.left,height:r.bottom-r.top};};
const shown=p=>({width:p.workspace.style.width,height:p.workspace.style.height,marginTop:p.workspace.style.marginTop,marginLeft:p.workspace.style.marginLeft,transform:p.workspace.style.transform});
test('a large page is the whole Playpen at one game pixel per CSS pixel, with the menu bar across its top; the room comes back on leaving',()=>{
 const p=fakePage({width:1280,height:720}),layout=p.layout();
 try{
  assert.equal(layout.snapshot().width,1024,'a room keeps its 1024 by 768 desktop');
  assert.deepEqual(stage(layout),{width:1280,height:746});
  layout.setPlaypen(stage(layout));
  // The fill page of shared/browser-game-page.js: the page is the browser window, the game view all of it.
  assert.deepEqual([p.page.style.maxWidth,p.page.style.padding,p.page.style.margin,p.page.style.height],['none','0','0','100dvh']);
  assert.deepEqual([p.viewport.style.overflow,p.viewport.style.height,p.viewport.style.marginBottom],['hidden','100%','0']);
  assert.deepEqual(shown(p),{width:'1280px',height:'746px',marginTop:'-26px',marginLeft:'0px',transform:undefined});
  assert.deepEqual([layout.snapshot().playpen,layout.snapshot().scale],[true,1]);assert.equal(p.notices,0);
  // 1920 by 1080, then 2560 by 1300: the page asks the game for the larger stage (no zoom, however large).
  p.resize(1920,1080);assert.equal(p.notices,1);assert.deepEqual(stage(layout),{width:1920,height:1106});
  layout.setPlaypen(stage(layout));assert.deepEqual(shown(p).width,'1920px');assert.equal(p.notices,1,'the stage asked for is the stage shown');
  p.resize(2560,1300);assert.deepEqual(stage(layout),{width:2560,height:1326});layout.setPlaypen(stage(layout));
  assert.deepEqual(shown(p),{width:'2560px',height:'1326px',marginTop:'-26px',marginLeft:'0px',transform:undefined});
  // A width between two steps of 4 leaves the stage centred.
  p.resize(1283,720);layout.setPlaypen(stage(layout));assert.deepEqual([shown(p).width,shown(p).marginLeft],['1280px','1px']);
  // Leaving for a room: the page's own styles and the room's 1024 by 768 desktop.
  layout.setPlaypen(null);
  assert.deepEqual([p.page.style.maxWidth,p.page.style.height,shown(p).width,shown(p).marginTop],[undefined,undefined,undefined,undefined]);
  assert.deepEqual(layout.snapshot(),{mobile:false,scale:1,width:1024,height:768});
  assert.deepEqual(p.requests,[],'a browser page sends the desktop app nothing');
 }finally{layout.dispose();}
});
test("at Petz 4's smallest window the Playpen is one to one; a smaller page shows that stage scaled down from the top",()=>{
 const p=fakePage({width:560,height:414}),layout=p.layout();
 try{
  assert.deepEqual(stage(layout),{width:560,height:440});layout.setPlaypen(stage(layout));
  assert.deepEqual([shown(p).marginTop,shown(p).transform,layout.snapshot().scale],['-26px',undefined,1]);
  p.resize(480,360);
  assert.equal(p.notices,0,'below the minimum the stage keeps its size');assert.deepEqual(stage(layout),{width:560,height:440});
  const scale=480/560;
  assert.deepEqual(shown(p),{width:'560px',height:'440px',marginTop:'0',marginLeft:'0px',transform:`scale(${scale}) translateY(-26px)`});
  assert.deepEqual([layout.snapshot().width,layout.snapshot().height],[560*scale,414*scale]);
 }finally{layout.dispose();}
});
test('the Test Pen uses the menu rows and restores the original Playpen menu on exit',()=>{
 for(const hidden of [false,true]){
  const p=fakePage(),display=hidden?'none':'flex';
  p.menuBar.style={display};
  p.page.ownerDocument.querySelector=()=>({getBoundingClientRect:()=>({width:300})});
  const layout=p.layout();
  try{
   p.hideMenu(hidden);
   const home=stage(layout);
   layout.setPlaypen(home);
   const enter=()=>{
    const {right:width,bottom:height}=layout.playpenStage(true);
    layout.setPlaypen({mode:'trial',width,height});
    assert.equal(p.menuBar.style.display,'none');
    assert.equal(p.menuBar.dataset.roomMenuHidden,String(hidden));
    assert.equal(shown(p).marginTop,'-48px');
    assert.equal(layout.snapshot().height,p.view.innerHeight);
   };
   enter();
   assert.equal(shown(p).width,'980px');
   p.resize(960,640);
   enter();
   layout.setPlaypen(stage(layout));
   assert.equal(p.menuBar.style.display,display);
   assert.equal(shown(p).marginTop,hidden?'-48px':'-26px');
   assert.deepEqual(p.requests,[]);
  }finally{layout.dispose();}
 }
});
test('with the menu bar hidden the stage is 22 rows taller for the same page',()=>{
 const p=fakePage({width:1280,height:720}),layout=p.layout();
 try{
  layout.setPlaypen(stage(layout));p.hideMenu(true);
  assert.equal(p.notices,1);assert.deepEqual(stage(layout),{width:1280,height:768});
  layout.setPlaypen(stage(layout));assert.deepEqual([shown(p).height,shown(p).marginTop],['768px','-48px']);
 }finally{layout.dispose();}
});
// The bar's rows count as hidden only while the bar has no box: a bar seen first with no box (hidden, or not laid out
// yet) and then with its 22 rows, the switch's state unchanged, ends the stage without them, with one more change sent.
test("a bar measured with no box and then with its 22 rows ends the stage without the bar's rows, one change later",()=>{
 const p=fakePage({width:1280,height:720}),layout=p.layout();
 try{
  p.menuBar.dataset.roomMenuHidden='true';p.menuBar.offsetHeight=0;
  assert.deepEqual(stage(layout),{width:1280,height:768});layout.setPlaypen(stage(layout));
  assert.deepEqual([shown(p).height,shown(p).marginTop],['768px','-48px']);
  const sent=p.notices;
  // The bar gets its box back (the page watches it, ResizeObserver); the switch's state still says hidden.
  p.menuBar.offsetHeight=22;p.observed(p.menuBar);p.frame();
  assert.equal(p.notices,sent+1);assert.deepEqual(stage(layout),{width:1280,height:746});
  layout.setPlaypen(stage(layout));p.frame();
  assert.equal(p.notices,sent+1,'the stage asked for is the stage shown: nothing more is sent');
  assert.deepEqual([shown(p).height,shown(p).marginTop,shown(p).transform],['746px','-26px',undefined]);
  // A size seen again in the next frame that differs from the stage applied is asked for once, not at every frame.
  p.view.visualViewport.width=1300;p.view.innerWidth=1300;layout.refresh();p.frame();p.frame();
  assert.equal(p.notices,sent+2);
 }finally{layout.dispose();}
});
test("a phone fits the Playpen's stage into the space its touch bar leaves, as it fits a room",()=>{
 const p=fakePage({width:390,height:844,touch:true}),layout=p.layout();
 try{
  // The page's 8-pixel margin: 374 by 836 below the viewport's top, the bar's 64 rows below the game.
  assert.deepEqual(stage(layout),{width:560,height:798});layout.setPlaypen(stage(layout));
  const fit=browserMobilePlacement(374,836,{bar:true,shownHeight:772,stageWidth:560});
  assert.equal(fit.side,false);assert.equal(fit.scale,374/560);
  assert.deepEqual([shown(p).width,shown(p).height,shown(p).transform],['560px','798px',`scale(${fit.scale}) translateY(-26px)`]);
  assert.equal(p.notices,0);
 }finally{layout.dispose();}
});
test("the desktop app keeps its window through the Playpen: entry and exit are told, the menu bar's switch resizes nothing there",()=>{
 const p=fakePage({width:1024,height:742});
 Object.assign(p.view,{__REFRAMED_DESKTOP_PETZ__:true,__REFRAMED_PETZ_MENU_RESIZE__:true,__REFRAMED_PETZ_PLAYPEN_WINDOW__:true});
 const layout=p.layout();
 try{
  layout.setPlaypen(stage(layout));
  assert.deepEqual(p.requests,['/__desktop/playpen/enter']);assert.deepEqual(shown(p).width,'1024px');
  p.hideMenu(true);
  assert.deepEqual(p.requests,['/__desktop/playpen/enter'],'no window resize for the menu bar in the Playpen');assert.equal(p.notices,1);
  // Leaving says how the menu bar is, and the room's window takes that size; the room does not ask again.
  layout.setPlaypen(null);
  assert.deepEqual(p.requests,['/__desktop/playpen/enter','/__desktop/playpen/leave?menu=hidden']);
  p.hideMenu(false);assert.deepEqual(p.requests.at(-1),'/__desktop/menu/visible','in a room the switch resizes the window again');
 }finally{layout.dispose();}
});
