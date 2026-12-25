import assert from 'node:assert/strict';
import test from 'node:test';
import {penColorButton} from '../src/editor-pen-color.js';

function fakeDom(){
 class Element{
  constructor(tag){
   this.tag=tag;this.children=[];this.style={setProperty(k,v){this[k]=v;}};
   this.dataset={};this.events={};this.attributes={};this.validity={valid:true};
   this.classList={add(...names){this.names.push(...names);},names:[]};
   this.connected=true;
  }
  get ownerDocument(){return doc;}
  get childNodes(){return this.children;}
  get isConnected(){return this.connected;}
  getRootNode(){return {host:null};}
  closest(){return null;}
  setAttribute(name,value){this.attributes[name]=String(value);}
  append(...nodes){for(const node of nodes){if(node.parent)node.remove();node.parent=this;this.children.push(node);}}
  prepend(...nodes){for(const node of nodes.reverse()){if(node.parent)node.remove();node.parent=this;this.children.unshift(node);}}
  appendChild(node){this.append(node);return node;}
  insertBefore(node,ref){const i=this.children.indexOf(ref);if(i<0)this.append(node);else{node.parent=this;this.children.splice(i,0,node);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  dispatch(type,event={}){for(const fn of this.events[type]??[])fn(event);}
  setCustomValidity(message){this.customValidity=message;this.validity={valid:!message};}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  showModal(){this.open=true;}
  close(){if(this.open){this.open=false;this.dispatch('close');}}
  reportValidity(){return true;}
  querySelector(){return null;}
  get valueAsNumber(){return Number(this.value);}
  get firstChild(){return this.children[0]??null;}
 }
 const created=[],doc=new Element('document');
 doc.defaultView={CSSStyleSheet:class{replaceSync(){}},addEventListener(){}};
 doc.adoptedStyleSheets=[];
 doc.createElement=tag=>{const node=new Element(tag);created.push(node);return node;};
 const parent=new Element('div');
 return {doc,parent,created};
}

test('Test Pen Background defaults to transparent, switches to solid colors and resets to transparent',async()=>{
 const {parent,created}=fakeDom(),applied=[];
 const button=penColorButton(parent,'transparent',async color=>{applied.push(color);});
 const chip=button.children[0];
 assert.match(chip.style.background,/repeating-conic-gradient/);

 // Opening while transparent shows Transparent checked and checkerboard preview.
 button.onclick();
 const dialog=parent.children.find(c=>c.tag==='dialog');
 const find=predicate=>created.find(predicate);
 const transparentBox=find(e=>e.tag==='input'&&e.type==='checkbox');
 const hex=find(e=>e.tag==='input'&&e.type==='text');
 const preview=find(e=>e.className==='case-color-preview');
 const wheel=find(e=>e.className==='case-color-wheel');
 const marker=wheel.children[0];
 const form=find(e=>e.tag==='form');
 const defaultButton=created.find(e=>e.tag==='button'&&e.textContent==='Default');
 assert.equal(dialog.open,true);
 assert.equal(transparentBox.checked,true);
 assert.equal(preview.dataset.transparent,'true');
 assert.equal(marker.hidden,true);
 assert.equal(hex.value,'9BC8BC');

 // Submitting immediately keeps transparent.
 const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
 form.dispatch('submit',{preventDefault(){}});
 await settle();
 assert.deepEqual(applied,['transparent']);
 assert.equal(dialog.open,false);

 // Re-opening and entering a hex color clears Transparent automatically.
 created.length=0;
 button.onclick();
 const box2=created.find(e=>e.tag==='input'&&e.type==='checkbox');
 const hex2=created.find(e=>e.tag==='input'&&e.type==='text');
 const preview2=created.find(e=>e.className==='case-color-preview');
 const marker2=created.find(e=>e.className==='case-color-wheel').children[0];
 const form2=created.find(e=>e.tag==='form');
 hex2.value='314B63';
 hex2.dispatch('input');
 assert.equal(box2.checked,false);
 assert.equal(preview2.dataset.transparent,'false');
 assert.equal(preview2.style.backgroundColor,'#314B63');
 assert.equal(marker2.hidden,false);
 form2.dispatch('submit',{preventDefault(){}});
 await settle();
 assert.deepEqual(applied,['transparent','#314B63']);
 assert.equal(chip.style.background,'#314B63');

 // Re-opening from a solid color: toggling Transparent and pressing Default both return to transparent.
 created.length=0;
 button.onclick();
 const box3=created.find(e=>e.tag==='input'&&e.type==='checkbox');
 const preview3=created.find(e=>e.className==='case-color-preview');
 const default3=created.find(e=>e.tag==='button'&&e.textContent==='Default');
 const form3=created.find(e=>e.tag==='form');
 assert.equal(box3.checked,false);
 assert.equal(preview3.style.backgroundColor,'#314B63');
 box3.checked=true;
 box3.dispatch('change');
 assert.equal(preview3.dataset.transparent,'true');
 box3.checked=false;
 box3.dispatch('change');
 assert.equal(preview3.dataset.transparent,'false');
 assert.equal(preview3.style.backgroundColor,'#314B63');
 default3.dispatch('click');
 assert.equal(box3.checked,true);
 assert.equal(preview3.dataset.transparent,'true');
 form3.dispatch('submit',{preventDefault(){}});
 await settle();
 assert.deepEqual(applied,['transparent','#314B63','transparent']);
 assert.match(chip.style.background,/repeating-conic-gradient/);
 assert.ok(defaultButton);
});
