import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateBrowserHelpMenu,loadBrowserHelpMenu,createBrowserHelpContentViewer} from '../web/browser-help-content.js';
const item={key:'help',label:'Help...',command:20020,page:'help.md'};
const config=items=>({version:1,items});
function dom(){
 const doc={activeElement:null,defaultView:{open:(...args)=>doc.opened.push(args)},opened:[]};
 doc.createElement=tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),ownerDocument:doc,textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);c.parentElement=this;return c;},replaceChildren(){this.children=[];},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},focus(){doc.activeElement=this;},addEventListener(type,fn){this.listeners.set(type,fn);},
  fire(type,e={}){e.preventDefault??=()=>{e.prevented=true;};e.stopPropagation??=()=>{e.stopped=true;};this.listeners.get(type)?.(e);return e;},
  querySelectorAll(selector){const out=[],tags=selector.split(',');const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
const contents=n=>n.textContent+n.children.map(contents).join('');
const response=text=>({ok:true,text:async()=>text});
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('shipped menu and content files validate, retain every original action and stable IDs',async()=>{
 const menu=validateBrowserHelpMenu(JSON.parse(await readFile(new URL('../web/content/help-menu.json',import.meta.url),'utf8')));
 assert.deepEqual(menu.items.filter(x=>x.nativeCommand).map(x=>x.nativeCommand).sort(),[20020,20021,20022,20024,20025]);
 assert.equal(menu.items.find(x=>x.key==='about').page,'about.md');
 for(const entry of menu.items.filter(x=>x.page))assert.ok((await readFile(new URL(`../web/content/${entry.page}`,import.meta.url),'utf8')).startsWith('# '));
 assert.equal(Object.isFrozen(menu.items[0]),true);
});

test('menu rejects ambiguous actions, ID collisions, native bypasses, paths and unsafe URLs',()=>{
 for(const patch of [{command:1},{command:6101},{command:61399.1},{key:'Bad'},{page:'../help.md'},{page:'%2e%2e.md'},{page:'help.md?x'},{page:'Help.md'},{label:'\n'},{url:'https://example.test'},{nativeCommand:20020},{extra:true}])assert.throws(()=>validateBrowserHelpMenu(config([{...item,...patch}])));
 for(const url of ['javascript:alert(1)','data:text/html,hello','//example.test','https://user:pass@example.test'])assert.throws(()=>validateBrowserHelpMenu(config([{key:'link',label:'Link',command:61302,url}])));
 assert.throws(()=>validateBrowserHelpMenu(config([item,{...item,key:'other'}])));assert.throws(()=>validateBrowserHelpMenu(config([item,{...item,command:61302}])));
 assert.throws(()=>validateBrowserHelpMenu(config([{separator:true,page:'help.md'}])));
 assert.throws(()=>validateBrowserHelpMenu(config([{key:'native',label:'Native',command:61302,nativeCommand:1}])));
 assert.equal(validateBrowserHelpMenu(config([{key:'link',label:'Link',command:61399,url:'https://example.test/a'}])).items.length,1);
});

test('menu loader reads current JSON without cache and reports invalid or missing data',async()=>{
 const calls=[],fetch=async(...args)=>{calls.push(args);return{ok:true,json:async()=>config([item])};};
 await loadBrowserHelpMenu(fetch);await loadBrowserHelpMenu(fetch);assert.deepEqual(calls,Array(2).fill(['/content/help-menu.json',{cache:'no-store'}]));
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:false,status:404})),/HTTP 404/);
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:true,json:async()=>({version:2,items:[]})})),/version 1/);
});

test('Markdown renders supported structures as text nodes and never creates executable HTML or unsafe anchors',async()=>{
 const f=dom(),calls=[],viewer=createBrowserHelpContentViewer({container:f.container,fetchImpl:async(...args)=>{calls.push(args);return response('# Title\n\nHello **bold** and *emphasis* `code`.\n\n- One\n- Two\n\n1. First\n2. Second\n\n```js\n<script>alert(1)</script>\n```\n\n<img src=x onerror=alert(1)> [bad](javascript:alert) [relative](../secret) [site](https://example.test) [About](about.md)');}});
 await viewer.open(item);const overlay=f.container.children.at(-1),dialog=overlay.children[0],body=dialog.children[1];
 assert.equal(body.querySelectorAll('h1').length,1);assert.equal(body.querySelectorAll('ul').length,1);assert.equal(body.querySelectorAll('ol').length,1);assert.equal(body.querySelectorAll('strong,em,pre').length,3);assert.equal(body.querySelectorAll('script,img').length,0);
 assert.match(contents(body),/<img src=x onerror=alert\(1\)>/);const links=body.querySelectorAll('a');assert.equal(links.length,2);assert.equal(links[0].rel,'noopener noreferrer');assert.equal(links[0].target,'_blank');
 links[1].fire('click');await settle();assert.deepEqual(calls.at(-1),['/content/about.md',{cache:'no-store'}]);viewer.dispose();
});

test('page opens reread files, failures stay local, and stale asynchronous loads cannot replace or resurrect a panel',async()=>{
 const f=dom(),calls=[];let finish;const viewer=createBrowserHelpContentViewer({container:f.container,fetchImpl:async url=>{calls.push(url);if(calls.length===1)return new Promise(resolve=>{finish=resolve;});return response('Fresh content');}});
 const old=viewer.open(item);viewer.close();await viewer.open({...item,page:'about.md'});const current=f.container.children.at(-1);finish(response('Old content'));await old;assert.equal(f.container.children.at(-1),current);assert.match(contents(current),/Fresh content/);
 viewer.close();await viewer.open({...item,page:'about.md'});assert.equal(calls.filter(x=>x.endsWith('about.md')).length,2);viewer.dispose();await viewer.open(item);assert.equal(f.container.children.length,1);
 const failed=createBrowserHelpContentViewer({container:f.container,fetchImpl:async()=>({ok:false,status:404})});await failed.open(item);const message=f.container.children.at(-1).children[0].children[1].children[0];assert.equal(message.getAttribute('role'),'alert');assert.match(message.textContent,/HTTP 404/);failed.dispose();
});

test('viewer contains keyboard input, restores focus, and external menu URLs use a separate protected tab',async()=>{
 const f=dom(),viewer=createBrowserHelpContentViewer({container:f.container,fetchImpl:async()=>response('[site](https://example.test)')});await viewer.open(item);const overlay=f.container.children.at(-1),dialog=overlay.children[0],first=dialog.querySelectorAll('a')[0],last=dialog.querySelectorAll('button')[0];
 last.focus();const tab=overlay.fire('keydown',{key:'Tab'});assert.equal(tab.prevented,true);assert.equal(tab.stopped,true);assert.equal(f.doc.activeElement,first);first.focus();overlay.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,last);
 assert.equal(overlay.fire('pointerdown').stopped,true);overlay.fire('keydown',{key:'Escape'});assert.equal(f.doc.activeElement,f.prior);
 await viewer.open({key:'site',label:'Site',command:61302,url:'https://example.test'});assert.deepEqual(f.doc.opened,[['https://example.test','_blank','noopener,noreferrer']]);assert.equal(f.container.children.length,1);viewer.dispose();
});
