import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileControls} from '../web/browser-mobile-controls.js';
function dom(view){const doc=new EventTarget();Object.assign(doc,{defaultView:view,createElement(){const e=new EventTarget();Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(child){this.children.push(child);child.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);}});return e;}});return{doc,container:doc.createElement(),controls:doc.createElement()};}
const press=(doc,pointerType)=>{const e=new Event('pointerdown');e.pointerType=pointerType;doc.dispatchEvent(e);};
test('touch toolbar exposes explicit modes, accessible pressed state and reversible disposal',()=>{
 const {container,controls}=dom();
 const api=createBrowserMobileControls({container,controls}),group=controls.children[0],[interact,lift]=group.children;
 assert.equal(group.hidden,true,'mouse-only toolbar stays unchanged');assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(interact.attrs.get('aria-pressed'),'true');assert.equal(lift.style.minHeight,'44px');
 lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'lift');assert.equal(container.attrs.get('data-touch-mode'),'lift');assert.equal(interact.attrs.get('aria-pressed'),'false');assert.equal(lift.attrs.get('aria-pressed'),'true');
 assert.throws(()=>api.setMode('unknown'));assert.equal(api.mode,'lift');api.dispose();assert.equal(controls.children.length,0);assert.equal(container.attrs.has('data-touch-mode'),false);
});
test('toolbar shows for a coarse primary pointer or after a touch press, not for a desktop touchscreen alone',()=>{
 const queries=[],media=matches=>query=>{queries.push(query);return{matches,addEventListener(){},removeEventListener(){}};};
 const phone=dom({navigator:{maxTouchPoints:5},matchMedia:media(true)}),onPhone=createBrowserMobileControls(phone);
 assert.deepEqual(queries,['(pointer: coarse)']);assert.equal(phone.controls.children[0].hidden,false,'phones and tablets show the controls');onPhone.dispose();
 // A Windows desktop or laptop with a touchscreen: fine primary pointer, maxTouchPoints above zero.
 const desktop=dom({navigator:{maxTouchPoints:10},matchMedia:media(false)}),api=createBrowserMobileControls(desktop),group=desktop.controls.children[0];
 assert.equal(group.hidden,true);assert.equal(group.style.display,'none');
 press(desktop.doc,'mouse');press(desktop.doc,'pen');assert.equal(group.hidden,true,'mouse and pen presses do not show them');
 press(desktop.doc,'touch');assert.equal(group.hidden,false,'a touch press shows them');assert.equal(group.style.display,'flex');
 press(desktop.doc,'mouse');assert.equal(group.hidden,false);api.dispose();
 const later=dom({navigator:{maxTouchPoints:10},matchMedia:media(false)}),disposed=createBrowserMobileControls(later),kept=later.controls.children[0];
 disposed.dispose();press(later.doc,'touch');assert.equal(kept.hidden,true,'disposal stops observing');
});
test('toolbar takes presses only on its own buttons and its labels cannot be selected',()=>{
 const {container,controls}=dom(),api=createBrowserMobileControls({container,controls}),group=controls.children[0];
 assert.equal(group.style.pointerEvents,'auto');assert.equal(group.style.width,'fit-content');assert.equal(group.style.maxWidth,'100%');
 assert.equal(group.style.userSelect,'none');assert.equal(group.style.webkitUserSelect,'none');assert.equal(group.style.webkitTouchCallout,'none');api.dispose();
});
