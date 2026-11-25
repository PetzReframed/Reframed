import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserHostAbout} from '../../web/petz/browser-host-about.js';
import {nativeRoomHostInfo} from '../../web/petz/native-room-hosts.js';
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}

test('host information follows room and mode; empty rooms never open a panel',()=>{
 const f=dom();let room=nativeRoomHostInfo('wildWest','none');
 const api=createBrowserHostAbout({container:f.container,info:()=>room});assert.equal(api.available(),true);assert.equal(api.open(),true);
 const overlay=f.container.children.find(n=>n.dataset.hostAbout),dialog=overlay.children[0],text=dialog.querySelectorAll('p,h2,legend').map(n=>n.textContent).join(' ');
 assert.match(text,/Wild West/);assert.match(text,/Chihuahua/);assert.match(text,/Alley Cat/);assert.match(text,/disabled/);assert.equal(dialog.getAttribute('aria-modal'),'true');
 const event=overlay.fire('keydown',{key:'Escape'});assert.equal(event.prevented,true);assert.equal(event.stopped,true);assert.equal(f.doc.activeElement,f.prior);assert.equal(f.container.children.length,1);
 for(const key of ['fantasyCastle','asianTemple','hauntedMansion','adoptionCenter']){room=nativeRoomHostInfo(key,'all');assert.equal(api.available(),false);assert.equal(api.open(),false);}
 api.dispose();
});
test('the caption X restores focus, Tab stays in the panel, and replacement does not leave overlays',()=>{
 const f=dom(),api=createBrowserHostAbout({container:f.container,info:()=>nativeRoomHostInfo('southSeas','original')});
 api.open();api.open();assert.equal(f.container.children.filter(n=>n.dataset.hostAbout).length,1);
 // No Close button: the window has no control of its own, so the dialog keeps the focus.
 const overlay=f.container.children.find(n=>n.dataset.hostAbout),dialog=overlay.children[0],buttons=overlay.querySelectorAll('button');
 assert.deepEqual(buttons.map(n=>n.className),['nd-close']);assert.equal(f.doc.activeElement,dialog);
 f.prior.focus();overlay.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,dialog);
 buttons[0].fire('click');assert.equal(f.doc.activeElement,f.prior);assert.equal(f.container.children.length,1);api.dispose();
});

test('About Host caption translates without altering host data or dismissal',()=>{
 const f=dom(),room=nativeRoomHostInfo('wildWest','original'),before=structuredClone(room);
 const api=createBrowserHostAbout({container:f.container,info:()=>room,i18n:createBrowserI18n({messages:{'dialog.closeWindow':'Dismiss <host>'}})});api.open();
 const overlay=f.container.children.find(n=>n.dataset.hostAbout),close=overlay.querySelectorAll('button').find(e=>e.className==='nd-close');
 assert.equal(close.getAttribute('aria-label'),'Dismiss <host>');close.fire('click');assert.equal(f.doc.activeElement,f.prior);assert.equal(f.container.children.length,1);assert.deepEqual(room,before);api.dispose();
});
test('a host switched off in Local Files says so in its own group; the others do not',()=>{
 const f=dom(),api=createBrowserHostAbout({container:f.container,info:()=>({...nativeRoomHostInfo('arabia','original'),off:['si-arabhost.lnz']})});api.open();
 const groups=f.container.children.find(n=>n.dataset.hostAbout).querySelectorAll('fieldset').map(g=>g.querySelectorAll('legend,p').map(n=>n.textContent));
 assert.equal(groups.length,2);assert.equal(groups[0].some(text=>text.includes('Switched off')),false);assert.equal(groups[1].at(-1),'Switched off in File > Local Files (the Hosts folder): it does not visit.');api.dispose();
});
