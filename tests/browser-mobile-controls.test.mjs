import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMobileControls} from '../web/browser-mobile-controls.js';
test('touch toolbar exposes explicit modes, accessible pressed state and reversible disposal',()=>{
 const doc={createElement(){const e=new EventTarget();Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(child){this.children.push(child);child.parent=this;},remove(){this.parent.children=this.parent.children.filter(c=>c!==this);}});return e;}},container=doc.createElement(),controls=doc.createElement();
 const api=createBrowserMobileControls({container,controls}),group=controls.children[0],[interact,lift]=group.children;
 assert.equal(group.hidden,true,'mouse-only toolbar stays unchanged');assert.equal(api.mode,'interact');assert.equal(container.attrs.get('data-touch-mode'),'interact');assert.equal(interact.attrs.get('aria-pressed'),'true');assert.equal(lift.style.minHeight,'44px');
 lift.dispatchEvent(new Event('click'));assert.equal(api.mode,'lift');assert.equal(container.attrs.get('data-touch-mode'),'lift');assert.equal(interact.attrs.get('aria-pressed'),'false');assert.equal(lift.attrs.get('aria-pressed'),'true');
 assert.throws(()=>api.setMode('unknown'));assert.equal(api.mode,'lift');api.dispose();assert.equal(controls.children.length,0);assert.equal(container.attrs.has('data-touch-mode'),false);doc.defaultView={navigator:{maxTouchPoints:2}};const touch=createBrowserMobileControls({container,controls});assert.equal(controls.children[0].hidden,false,'touch-capable devices show controls');touch.dispose();
});
