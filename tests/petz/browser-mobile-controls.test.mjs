import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileControls} from '../../web/petz/browser-mobile-controls.js';
function dom(view){const doc=new EventTarget();Object.assign(doc,{defaultView:view,createElement(){const e=new EventTarget();Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(child){this.children.push(child);child.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);},contains(node){return node===this||this.children.some(c=>c.contains(node));},closest(){return null;}});return e;}});return{doc,container:doc.createElement(),controls:doc.createElement()};}
const fire=(doc,type,values={})=>{const e=new Event(type);const {target,...fields}=values;if(target)Object.defineProperty(e,'target',{value:target});Object.assign(e,fields);doc.dispatchEvent(e);};
const press=(doc,pointerType)=>fire(doc,'pointerdown',{pointerType});

test('phone room mode and zoom buttons show current state and offer bounded levels',()=>{
 const p=dom(),modes=[],levels=[],api=createBrowserMobileControls({...p,onRoomMode:value=>modes.push(value),onZoomLevel:value=>levels.push(value)});
 const group=p.controls.children[0],mode=group.children.find(e=>e.dataset.phoneRoomMode),row=group.children.find(e=>e.dataset.phoneZoom),[out,reset,up]=row.children;
 assert.equal(mode.hidden,true);api.setPhoneView({mode:'fit',zoom:1});
 assert.equal(mode.textContent,'Scale to Screen');assert.equal(out.disabled,true);assert.equal(reset.textContent,'100%');
 mode.dispatchEvent(new Event('click'));up.dispatchEvent(new Event('click'));
 api.setPhoneView({mode:'native',zoom:1.5});assert.equal(mode.attrs.get('aria-pressed'),'true');assert.equal(reset.textContent,'150%');
 out.dispatchEvent(new Event('click'));up.dispatchEvent(new Event('click'));reset.dispatchEvent(new Event('click'));mode.dispatchEvent(new Event('click'));
 assert.deepEqual(modes,['native','fit']);assert.deepEqual(levels,[1.25,1.25,2,1]);
 api.setPhoneView({mode:'native',zoom:4});assert.equal(up.disabled,true);
 api.setPhoneView({mode:'native',zoom:1,room:false});assert.equal(mode.hidden,true);assert.equal(row.hidden,false,'Playpen retains zoom controls');
 api.setPhoneView(null);assert.equal(row.hidden,true);api.dispose();
});
test('the one Lift button arms and disarms the right button with a visible and accessible pressed state; disposal is reversible',()=>{
 const {container,controls}=dom();
 const api=createBrowserMobileControls({container,controls}),group=controls.children[0],[lift]=group.children;
 assert.equal(group.hidden,true,'mouse-only toolbar stays unchanged');assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(group.children.length,1,'there is no Interact button');assert.equal(lift.attrs.get('aria-pressed'),'false');assert.equal(lift.style.minHeight,'44px');
 assert.equal(lift.style.background,'','released: a touch is the left button');
 lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'lift');assert.equal(container.attrs.get('data-touch-mode'),'lift');assert.equal(lift.attrs.get('aria-pressed'),'true');
 assert.equal(lift.style.background,'#285b60');assert.equal(lift.style.color,'#fff');lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'interact','a second press disarms it');assert.equal(lift.attrs.get('aria-pressed'),'false');lift.dispatchEvent(new Event('click'));
 assert.throws(()=>api.setMode('unknown'));assert.equal(api.mode,'lift');api.dispose();assert.equal(controls.children.length,0);assert.equal(container.attrs.has('data-touch-mode'),false);
});
test('toolbar shows for a coarse primary pointer or after a touch press, not for a desktop touchscreen alone',()=>{
 const queries=[],media=matches=>query=>{queries.push(query);return{matches,addEventListener(){},removeEventListener(){}};};
 const phone=dom({navigator:{maxTouchPoints:5},matchMedia:media(true)}),onPhone=createBrowserMobileControls(phone);
 assert.deepEqual(queries,['(pointer: coarse)']);assert.equal(phone.controls.children[0].hidden,false,'phones and tablets show the controls');assert.equal(onPhone.capable,true);onPhone.dispose();
 // A Windows desktop or laptop with a touchscreen: fine primary pointer, maxTouchPoints above zero.
 let changes=0;const desktop=dom({navigator:{maxTouchPoints:10},matchMedia:media(false)}),api=createBrowserMobileControls({...desktop,onChange:()=>changes++}),group=desktop.controls.children[0];
 assert.equal(group.hidden,true);assert.equal(group.style.display,'none');assert.equal(api.capable,true,'the page still keeps room for a bar that a touch would show');
 press(desktop.doc,'mouse');press(desktop.doc,'pen');assert.equal(group.hidden,true,'mouse and pen presses do not show them');
 const before=changes;press(desktop.doc,'touch');assert.equal(group.hidden,false,'a touch press shows them');assert.equal(group.style.display,'flex');assert.equal(changes,before+1,'the page is told once');
 press(desktop.doc,'touch');press(desktop.doc,'mouse');assert.equal(group.hidden,false);assert.equal(changes,before+1);api.dispose();
 const mouseOnly=dom({navigator:{maxTouchPoints:0},matchMedia:media(false)}),plain=createBrowserMobileControls(mouseOnly);assert.equal(plain.capable,false);
 plain.dispose();press(mouseOnly.doc,'touch');assert.equal(mouseOnly.controls.children[0]??null,null,'disposal removes the bar and stops observing');
});
test('the bar is as wide as its buttons in a row and fills a narrow column; its labels cannot be selected',()=>{
 const {container,controls}=dom(),api=createBrowserMobileControls({container,controls,onArrow(){}}),group=controls.children[0],[lift,toggle,pad]=group.children;
 assert.equal(group.style.width,'fit-content');assert.equal(group.style.maxWidth,'100%');assert.equal(group.style.flexWrap,'wrap');
 assert.equal(group.style.userSelect,'none');assert.equal(group.style.webkitUserSelect,'none');assert.equal(group.style.webkitTouchCallout,'none');
 for(const button of[lift,toggle])assert.equal(button.style.flex,'1 1 auto');
 // The arrows are a cross of 44-pixel keys, in the DOM order up, down, left, right.
 assert.equal(pad.style.display,'none');toggle.dispatchEvent(new Event('click'));assert.equal(pad.style.display,'grid');assert.equal(pad.style.gridTemplateColumns,'repeat(3, 44px)');
 assert.deepEqual(pad.children.map(b=>[b.textContent,b.style.gridArea]),[['↑','1 / 2'],['↓','3 / 2'],['←','2 / 1'],['→','2 / 3']]);
 toggle.dispatchEvent(new Event('click'));assert.equal(pad.style.display,'none');api.dispose();
});
test('Lift lasts for one touch gesture in the game, then is released',()=>{
 const {doc,container,controls}=dom(),api=createBrowserMobileControls({container,controls}),[lift]=controls.children[0].children,canvas=doc.createElement(),menu=doc.createElement(),outside=doc.createElement();
 container.appendChild(canvas);container.appendChild(menu);menu.closest=()=>menu;
 const down=(target,id,values={})=>fire(doc,'pointerdown',{pointerType:'touch',pointerId:id,isPrimary:true,target,...values}),up=(id,type='pointerup')=>fire(doc,type,{pointerType:'touch',pointerId:id});
 lift.dispatchEvent(new Event('click'));
 // Touches that are not game input leave it armed: the bar itself, a menu in the game area, a mouse press.
 down(outside,1);up(1);down(menu,2);up(2);fire(doc,'pointerdown',{pointerType:'mouse',pointerId:3,target:canvas});fire(doc,'pointerup',{pointerType:'mouse',pointerId:3});
 assert.equal(api.mode,'lift');assert.equal(lift.attrs.get('aria-pressed'),'true');
 // The game gesture keeps it until its own release; another contact's release does not end it.
 down(canvas,4);assert.equal(api.mode,'lift','still the right button while the finger is down');down(canvas,5,{isPrimary:false});up(5);assert.equal(api.mode,'lift');
 up(4);assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(lift.attrs.get('aria-pressed'),'false');assert.equal(lift.style.background,'');
 down(canvas,6);up(6);assert.equal(api.mode,'interact');
 // A cancelled gesture also uses it up; so does one whose end was never seen, at the next touch.
 lift.dispatchEvent(new Event('click'));down(canvas,7);up(7,'pointercancel');assert.equal(api.mode,'interact');
 lift.dispatchEvent(new Event('click'));down(canvas,8);down(canvas,9);assert.equal(api.mode,'interact');
 // Pressing the button during a lift gesture disarms it.
 lift.dispatchEvent(new Event('click'));down(canvas,10);lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'interact');up(10);assert.equal(api.mode,'interact');
 // A touch the layout takes for its two-finger zoom does not use Lift up; the next game touch does.
 lift.dispatchEvent(new Event('click'));down(canvas,12);fire(doc,'pointercancel',{pointerType:'touch',pointerId:12,viewGesture:true});assert.equal(api.mode,'lift');up(12);assert.equal(api.mode,'lift');down(canvas,13);up(13);assert.equal(api.mode,'interact');
 api.dispose();lift.dispatchEvent(new Event('click'));
});
test('pagehide clears the touch driving pad and active Lift before a cached page returns',()=>{
 const view=new EventTarget(),f=dom(view),keys=[];
 const api=createBrowserMobileControls({...f,onArrow:(code,on)=>keys.push([code,on])});
 const [lift,toggle,pad]=f.controls.children[0].children,up=pad.children[0];
 const game=f.doc.createElement();f.container.appendChild(game);
 try{
  api.setArrows(true);toggle.dispatchEvent(new Event('click'));
  fire(up,'pointerdown',{button:0,pointerId:1});
  lift.dispatchEvent(new Event('click'));fire(f.doc,'pointerdown',{target:game,pointerType:'touch',pointerId:7});
  view.dispatchEvent(new Event('pagehide'));
  assert.equal(api.mode,'interact');assert.deepEqual(keys,[[38,true],[38,false]]);
  f.doc.hidden=true;fire(f.doc,'visibilitychange');
  f.doc.hidden=false;view.dispatchEvent(new Event('pageshow'));
  fire(up,'pointerdown',{button:0,pointerId:1});fire(up,'pointerup',{pointerId:1});
  assert.deepEqual(keys,[[38,true],[38,false],[38,true],[38,false]]);
 }finally{api.dispose();}
});
test('backgrounding a phone releases held car arrows and consumes an active Lift without a window blur',()=>{
 const f=dom(new EventTarget()),keys=[];
 const api=createBrowserMobileControls({...f,onArrow:(code,on)=>keys.push([code,on])});
 const [lift,toggle,pad]=f.controls.children[0].children,up=pad.children[0];
 const game=f.doc.createElement();f.container.appendChild(game);
 api.setArrows(true);toggle.dispatchEvent(new Event('click'));
 fire(up,'pointerdown',{button:0,pointerId:9});
 lift.dispatchEvent(new Event('click'));fire(f.doc,'pointerdown',{target:game,pointerType:'touch',pointerId:10});
 f.doc.hidden=false;fire(f.doc,'visibilitychange');
 assert.equal(api.mode,'lift');assert.deepEqual(keys,[[38,true]]);
 f.doc.hidden=true;fire(f.doc,'visibilitychange');
 assert.equal(api.mode,'interact');assert.equal(up.attrs.get('aria-pressed'),'false');
 fire(up,'lostpointercapture',{pointerId:9});fire(f.doc,'pointercancel',{pointerId:10});
 f.doc.hidden=false;fire(f.doc,'visibilitychange');
 fire(up,'pointerdown',{button:0,pointerId:9});fire(up,'pointerup',{pointerId:9});
 assert.deepEqual(keys,[[38,true],[38,false],[38,true],[38,false]]);
 api.dispose();
});
test('setVisible forces the bar shown or hidden whatever the device reports, and null returns to the device rule',()=>{
 let changes=0;const mouseOnly=dom({navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}})}),held=[],api=createBrowserMobileControls({...mouseOnly,onChange:()=>changes++,onArrow:(code,on)=>held.push([code,on])}),group=mouseOnly.controls.children[0];
 assert.equal(api.visible,false);assert.equal(api.capable,false);const before=changes;
 api.setVisible(true);assert.equal(group.hidden,false);assert.equal(group.style.display,'flex');assert.equal(api.visible,true);assert.equal(api.capable,true,'the page reserves room for a forced bar');assert.equal(changes,before+1);
 api.setMode('lift');const up=group.children[2].children[0];up.dispatchEvent(Object.assign(new Event('pointerdown'),{button:0,pointerId:1}));assert.deepEqual(held,[[38,true]]);
 api.setVisible(false);assert.equal(group.hidden,true);assert.equal(api.capable,false);assert.equal(api.mode,'interact','a hidden bar leaves no Lift selected');assert.deepEqual(held,[[38,true],[38,false]],'and no arrow held');
 press(mouseOnly.doc,'touch');assert.equal(group.hidden,true,'a touch does not bring back a bar that was turned off');
 api.setVisible(null);assert.equal(group.hidden,false,'the device rule applies again: the screen has been touched');api.dispose();
});
test('setArrows takes the Arrow keys button and pad away, releasing held arrows, and brings an open pad back',()=>{
 let changes=0;const {container,controls}=dom(),held=[],api=createBrowserMobileControls({container,controls,onChange:()=>changes++,onArrow:(code,on)=>held.push([code,on])}),[,toggle,pad]=controls.children[0].children;
 toggle.dispatchEvent(new Event('click'));assert.equal(pad.style.display,'grid');pad.children[0].dispatchEvent(Object.assign(new Event('pointerdown'),{button:0,pointerId:1}));assert.deepEqual(held,[[38,true]]);
 const before=changes;api.setArrows(false);assert.equal(toggle.hidden,true);assert.equal(toggle.style.display,'none');assert.equal(pad.hidden,true);assert.equal(pad.style.display,'none');assert.deepEqual(held,[[38,true],[38,false]]);assert.equal(changes,before+1,'the page is told the bar changed size');
 api.setArrows(false);assert.equal(changes,before+1,'an unchanged answer does nothing');
 api.setArrows(true);assert.equal(toggle.hidden,false);assert.equal(toggle.style.display,'');assert.equal(pad.style.display,'grid','the pad the player had open is open again');assert.equal(changes,before+2);
 toggle.dispatchEvent(new Event('click'));api.setArrows(false);api.setArrows(true);assert.equal(pad.style.display,'none','a closed pad stays closed');api.dispose();
 const plain=dom(),none=createBrowserMobileControls(plain);none.setArrows(false);none.setArrows(true);none.dispose();
});
test('the Zoom button is offered and pressed as the layout says, and asks the layout to step the zoom',()=>{
 let changes=0,asked=0;const {container,controls}=dom(),api=createBrowserMobileControls({container,controls,onChange:()=>changes++,onZoom:()=>asked++}),[lift,zoom]=controls.children[0].children;
 assert.equal(zoom.textContent,'Zoom');assert.equal(zoom.hidden,true,'not offered until the small-screen layout says so');assert.equal(zoom.style.display,'none');const before=changes;
 api.setZoom(false);assert.equal(zoom.hidden,false);assert.equal(zoom.attrs.get('aria-pressed'),'false');assert.equal(changes,before+1,'the bar changed size');
 api.setZoom(true);assert.equal(zoom.attrs.get('aria-pressed'),'true');assert.equal(zoom.style.background,'#285b60');assert.equal(changes,before+1);api.setZoom(true);
 zoom.dispatchEvent(new Event('click'));assert.equal(asked,1);assert.equal(api.mode,'interact','zooming is not a touch mode');
 api.setZoom(null);assert.equal(zoom.hidden,true);assert.equal(changes,before+2);api.dispose();
 const plain=dom(),none=createBrowserMobileControls(plain);assert.equal(plain.controls.children[0].children.length,1);none.setZoom(true);none.dispose();
});
test('Full screen is offered only where the browser allows it, and follows the document',async()=>{
 const f=dom();let entered=0,left=0;f.doc.fullscreenEnabled=true;f.doc.fullscreenElement=null;f.doc.documentElement={requestFullscreen(options){entered++;assert.deepEqual(options,{navigationUI:'hide'});return Promise.resolve();}};f.doc.exitFullscreen=()=>{left++;return Promise.resolve();};
 const api=createBrowserMobileControls(f),[lift,full]=f.controls.children[0].children;assert.equal(full.textContent,'Full screen');assert.equal(full.attrs.get('aria-pressed'),'false');
 full.dispatchEvent(new Event('click'));assert.equal(entered,1);f.doc.fullscreenElement={};f.doc.dispatchEvent(new Event('fullscreenchange'));assert.equal(full.attrs.get('aria-pressed'),'true');
 full.dispatchEvent(new Event('click'));assert.equal(left,1);f.doc.fullscreenElement=null;f.doc.dispatchEvent(new Event('fullscreenchange'));assert.equal(full.attrs.get('aria-pressed'),'false');
 f.doc.documentElement.requestFullscreen=()=>Promise.reject(Error('denied'));full.dispatchEvent(new Event('click'));await new Promise(resolve=>setTimeout(resolve));api.dispose();
 const refused=dom();refused.doc.fullscreenEnabled=false;refused.doc.documentElement={requestFullscreen(){}};createBrowserMobileControls(refused);assert.equal(refused.controls.children[0].children.length,1,'an iPhone browser offers no button');
});
