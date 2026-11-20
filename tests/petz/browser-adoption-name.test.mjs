import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserAdoptionNameExtension,browserAdoptionNameLayout} from '../../web/petz/browser-adoption-name.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

function fixture(suggest,options={}){
 const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},value:'Typed name',disabled:false,
  setAttribute(k,v){this.attributes[k]=v;},appendChild(n){n.parentNode=this;this.children.push(n);},insertBefore(n,b){n.parentNode=this;this.children.splice(this.children.indexOf(b),0,n);},addEventListener(k,f){this.listeners[k]=f;},focus(){this.focused=true;},select(){this.selected=true;}})};
 const input=doc.createElement('input'),parent=doc.createElement('div');Object.assign(input.style,{left:'100px',top:'50px',width:'200px',height:'22px'});parent.appendChild(input);
 let active=true;const changes=[],requests=[];
 const panel=createBrowserAdoptionNameExtension(doc,{suggest:async request=>{requests.push(request);return suggest(request);},breed:()=> 'Pig',...options});
 panel.mount({control:id=>{assert.equal(id,1102);return input;},change:id=>changes.push([id,input.value]),interactive:()=>active});
 const button=panel.focusable()[0];return{panel,input,button,changes,requests,close:()=>{active=false;panel.finish();},click:async()=>{assert.equal(button.listeners.click(),undefined);await new Promise(resolve=>setImmediate(resolve));}};
}

test('dice updates only the native name edit on click and leaves it editable',async()=>{
 const f=fixture(()=> 'Truffle');assert.equal(f.input.value,'Typed name');assert.equal(f.requests.length,0);
 assert.equal(f.button.type,'button');assert.equal(f.button.attributes['aria-label'],'Suggest a random name');
 await f.click();assert.deepEqual(f.requests,[{breed:'Pig',currentName:'Typed name'}]);assert.equal(f.input.value,'Truffle');
 assert.deepEqual(f.changes,[[1102,'Truffle']]);assert.ok(f.input.focused&&f.input.selected);assert.equal(f.button.disabled,false);
 f.input.value='My own name';assert.equal(f.input.value,'My own name');
});

test('pending suggestions neither race clicks nor overwrite newer typing',async()=>{
 let resolve;const f=fixture(()=>new Promise(r=>{resolve=r;}));const first=f.click();await f.click();assert.equal(f.requests.length,1);
 f.input.value='User changed it';resolve('Truffle');await first;assert.equal(f.input.value,'User changed it');assert.deepEqual(f.changes,[]);
});

test('closing discards an outstanding suggestion',async()=>{
 let resolve;const f=fixture(()=>new Promise(r=>{resolve=r;}));const first=f.click();f.close();resolve('Truffle');await first;
 assert.equal(f.input.value,'Typed name');assert.deepEqual(f.changes,[]);assert.deepEqual(f.panel.focusable(),[]);
});

test('failed or unsafe suggestions preserve the typed name and allow retry',async()=>{
 for(const value of [null,'','Bad/name','Bad&name','\u0000','A'.repeat(256)]){
  const f=fixture(()=>value);await f.click();assert.equal(f.input.value,'Typed name');assert.deepEqual(f.changes,[]);assert.equal(f.button.disabled,false);assert.match(f.button.title,/unavailable/);
 }
 const f=fixture(()=>{throw Error('offline');});await f.click();assert.equal(f.input.value,'Typed name');assert.equal(f.button.disabled,false);
});

test('dice labels use the browser message catalog',()=>{
 const i18n=createBrowserI18n({messages:{'adoption.randomName':'Roll a name'}}),f=fixture(()=> 'Truffle',{i18n});
 assert.equal(f.button.title,'Roll a name');assert.equal(f.button.attributes['aria-label'],'Roll a name');
});

test('presentation template reserves dice space without modifying source controls',()=>{
 const original={width:300,controls:[{id:1102,x:80,width:180},{id:1103,x:80,width:180}]};
 const result=browserAdoptionNameLayout(original);assert.equal(result.controls[0].width,160);assert.equal(original.controls[0].width,180);
 assert.equal(result.controls[1],original.controls[1]);assert.equal(result.width,original.width);
 const f=fixture(()=> 'Truffle');assert.equal(f.button.style.left,'304px');assert.equal(f.input.style.width,'200px');
});
