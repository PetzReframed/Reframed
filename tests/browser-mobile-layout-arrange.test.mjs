import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileLayout} from '../web/browser-mobile-layout.js';
// A game page with no window open: just enough DOM for the phone layout to arrange it. The page's style records what it
// is given; every layout read (the browser computing styles) records the page's display and flex direction then.
function fakePage({width=844,height=390,touch=true}={}){
 const frames=[],reads=[],writes=[];
 const view=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height,requestAnimationFrame:callback=>frames.push(callback),
  MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},PointerEvent:class extends Event{}});
 view.visualViewport=Object.assign(new EventTarget(),{width,height,scale:1});
 const doc=Object.assign(new EventTarget(),{defaultView:view,activeElement:null,documentElement:{style:{}}});
 const box=()=>({left:8,top:8,right:view.innerWidth-8,bottom:view.innerHeight-8,width:view.innerWidth-16,height:view.innerHeight-16});
 const element=(extra={})=>Object.defineProperties(Object.assign(new EventTarget(),{ownerDocument:doc,style:{},querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){},removeAttribute(){},getBoundingClientRect:box}),Object.getOwnPropertyDescriptors(extra));
 const read=()=>reads.push([main.style.display,main.style.flexDirection]);
 const main=element({style:new Proxy({},{set(style,key,value){writes.push([key,value]);style[key]=value;return true;}}),getBoundingClientRect(){read();return box();}});
 const viewport=element({get clientWidth(){read();return view.innerWidth-16;},getBoundingClientRect(){read();return box();}});
 const bar=element({offsetHeight:52});
 return{view,main,viewport,workspace:element(),bar,frames,reads,touchBar:{element:bar,capable:()=>touch},
  arrangements:()=>writes.filter(([key,value])=>key==='padding'&&value==='8px').length,
  resize(w,h){Object.assign(view,{innerWidth:w,innerHeight:h});Object.assign(view.visualViewport,{width:w,height:h});},
  fire(){view.visualViewport.dispatchEvent(new Event('resize'));view.dispatchEvent(new Event('resize'));},
  frame(){for(const callback of frames.splice(0))callback(0);}};
}
const layoutOf=p=>createBrowserMobileLayout({page:p.main,viewport:p.viewport,workspace:p.workspace,touchBar:p.touchBar});
test('a resize arranges the page again only when the viewport is not the size it was arranged for',()=>{
 const p=fakePage(),layout=layoutOf(p);assert.equal(p.arrangements(),1);assert.equal(layout.snapshot().side,true);
 // Arranging measures the desktop styles for a moment; where scroll bars take room the page's scroll bar comes and goes,
 // and the browser reports a resize of the visual viewport on the next frame. Answered, the page would be arranged on
 // every frame.
 p.fire();assert.equal(p.frames.length,0,'nothing is queued');p.frame();assert.equal(p.arrangements(),1);
 // Turned upright: arranged once, on the next frame.
 p.resize(390,844);p.fire();assert.equal(p.frames.length,1);p.frame();assert.equal(p.arrangements(),2);assert.equal(layout.snapshot().side,false);
 p.fire();p.frame();assert.equal(p.arrangements(),2);
 // The on-screen keyboard shortens the visual viewport alone: arranged again.
 p.view.visualViewport.height=500;p.view.visualViewport.dispatchEvent(new Event('resize'));p.frame();assert.equal(p.arrangements(),3);
 // Browser pinch zoom keeps the layout viewport and does not refit; its end is no new size either.
 Object.assign(p.view.visualViewport,{width:195,height:250,scale:2});p.fire();p.frame();Object.assign(p.view.visualViewport,{width:390,height:500,scale:1});p.fire();p.frame();assert.equal(p.arrangements(),3);
 layout.dispose();p.resize(844,390);p.fire();assert.equal(p.frames.length,0,'disposed, it no longer listens');
});
test('in phone mode the page stays a flex box at every layout read, so arranging it does not rebuild its layout',()=>{
 const p=fakePage();layoutOf(p);p.resize(390,844);p.fire();p.frame();p.resize(844,390);p.fire();p.frame();assert.equal(p.arrangements(),3);
 // Measured as a column, which places the game where the desktop's block does; then a row beside the bar, or a column.
 assert.ok(p.reads.length>=6);assert.deepEqual([...new Set(p.reads.map(([display])=>display))],['flex'],'a block page, even for a moment, makes the browser rebuild the page');
 assert.ok(p.reads.some(([,direction])=>direction==='column'));assert.equal(p.main.style.display,'flex');assert.equal(p.main.style.flexDirection,'row');
 p.resize(390,844);p.fire();p.frame();assert.equal(p.main.style.flexDirection,'column');
});
test('without a touch bar the narrow page stays a block, and a wide page is the desktop page again',()=>{
 const p=fakePage({touch:false}),layout=layoutOf(p);assert.equal(layout.snapshot().mobile,true);assert.deepEqual([...new Set(p.reads.map(([display])=>display??''))],[''],'never a flex box');
 const phone=fakePage(),wide=layoutOf(phone);assert.equal(phone.main.style.display,'flex');phone.resize(1200,900);phone.fire();phone.frame();
 assert.equal(wide.snapshot().mobile,false);assert.equal(phone.main.style.display??'','');assert.equal(phone.main.style.flexDirection??'','');
});
