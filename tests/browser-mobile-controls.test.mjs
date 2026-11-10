import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileControls} from '../web/browser-mobile-controls.js';
function dom(view){const doc=new EventTarget();Object.assign(doc,{defaultView:view,createElement(){const e=new EventTarget();Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(child){this.children.push(child);child.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);},contains(node){return node===this||this.children.some(c=>c.contains(node));},closest(){return null;}});return e;}});return{doc,container:doc.createElement(),controls:doc.createElement()};}
const fire=(doc,type,values={})=>{const e=new Event(type);const {target,...fields}=values;if(target)Object.defineProperty(e,'target',{value:target});Object.assign(e,fields);doc.dispatchEvent(e);};
const press=(doc,pointerType)=>fire(doc,'pointerdown',{pointerType});
test('touch toolbar exposes explicit modes, a visible and accessible pressed state and reversible disposal',()=>{
 const {container,controls}=dom();
 const api=createBrowserMobileControls({container,controls}),group=controls.children[0],[interact,lift]=group.children;
 assert.equal(group.hidden,true,'mouse-only toolbar stays unchanged');assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(interact.attrs.get('aria-pressed'),'true');assert.equal(lift.style.minHeight,'44px');
 assert.equal(interact.style.background,'#285b60');assert.equal(interact.style.color,'#fff');assert.equal(lift.style.background,'','only the selected mode is filled');
 lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'lift');assert.equal(container.attrs.get('data-touch-mode'),'lift');assert.equal(interact.attrs.get('aria-pressed'),'false');assert.equal(lift.attrs.get('aria-pressed'),'true');
 assert.equal(lift.style.background,'#285b60');assert.equal(interact.style.background,'');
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
 const {container,controls}=dom(),api=createBrowserMobileControls({container,controls,onArrow(){}}),group=controls.children[0],[interact,lift,toggle,pad]=group.children;
 assert.equal(group.style.width,'fit-content');assert.equal(group.style.maxWidth,'100%');assert.equal(group.style.flexWrap,'wrap');
 assert.equal(group.style.userSelect,'none');assert.equal(group.style.webkitUserSelect,'none');assert.equal(group.style.webkitTouchCallout,'none');
 for(const button of[interact,lift,toggle])assert.equal(button.style.flex,'1 1 auto');
 // The arrows are a cross of 44-pixel keys, in the DOM order up, down, left, right.
 assert.equal(pad.style.display,'none');toggle.dispatchEvent(new Event('click'));assert.equal(pad.style.display,'grid');assert.equal(pad.style.gridTemplateColumns,'repeat(3, 44px)');
 assert.deepEqual(pad.children.map(b=>[b.textContent,b.style.gridArea]),[['↑','1 / 2'],['↓','3 / 2'],['←','2 / 1'],['→','2 / 3']]);
 toggle.dispatchEvent(new Event('click'));assert.equal(pad.style.display,'none');api.dispose();
});
test('Lift lasts for one touch gesture in the game, then Interact returns',()=>{
 const {doc,container,controls}=dom(),api=createBrowserMobileControls({container,controls}),[interact,lift]=controls.children[0].children,canvas=doc.createElement(),menu=doc.createElement(),outside=doc.createElement();
 container.appendChild(canvas);container.appendChild(menu);menu.closest=()=>menu;
 const down=(target,id,values={})=>fire(doc,'pointerdown',{pointerType:'touch',pointerId:id,isPrimary:true,target,...values}),up=(id,type='pointerup')=>fire(doc,type,{pointerType:'touch',pointerId:id});
 lift.dispatchEvent(new Event('click'));
 // Touches that are not game input leave it armed: the bar itself, a menu in the game area, a mouse press.
 down(outside,1);up(1);down(menu,2);up(2);fire(doc,'pointerdown',{pointerType:'mouse',pointerId:3,target:canvas});fire(doc,'pointerup',{pointerType:'mouse',pointerId:3});
 assert.equal(api.mode,'lift');assert.equal(lift.attrs.get('aria-pressed'),'true');
 // The game gesture keeps it until its own release; another contact's release does not end it.
 down(canvas,4);assert.equal(api.mode,'lift','still the right button while the finger is down');down(canvas,5,{isPrimary:false});up(5);assert.equal(api.mode,'lift');
 up(4);assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(interact.attrs.get('aria-pressed'),'true');assert.equal(lift.style.background,'');
 down(canvas,6);up(6);assert.equal(api.mode,'interact');
 // A cancelled gesture also uses it up; so does one whose end was never seen, at the next touch.
 lift.dispatchEvent(new Event('click'));down(canvas,7);up(7,'pointercancel');assert.equal(api.mode,'interact');
 lift.dispatchEvent(new Event('click'));down(canvas,8);down(canvas,9);assert.equal(api.mode,'interact');
 // Choosing Lift again during a lift gesture starts over.
 lift.dispatchEvent(new Event('click'));down(canvas,10);lift.dispatchEvent(new Event('click'));up(10);assert.equal(api.mode,'lift');down(canvas,11);up(11);assert.equal(api.mode,'interact');
 api.dispose();lift.dispatchEvent(new Event('click'));
});
