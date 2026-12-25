import test from 'node:test';
import assert from 'node:assert/strict';
import {mountBabyzLoader,BABYZ_STARTED_KEY} from '../../web/babyz/loader/app.js';

function createMockDoc({session=new Map()}={}){
 class MockEvent{
  constructor(type,init={}){this.type=type;this.bubbles=Boolean(init.bubbles);}
 }
 class MockSheet{replaceSync(css){this.css=css;}}
 const listeners=(target)=>({
  _listeners:new Map(),
  addEventListener(type,fn,opts){
   const list=this._listeners.get(type)??[];
   list.push({fn,once:Boolean(opts?.once)});
   this._listeners.set(type,list);
  },
  dispatchEvent(event){
   const list=[...(this._listeners.get(event.type)??[])];
   this._listeners.set(event.type,list.filter(entry=>!entry.once));
   for(const entry of list)entry.fn(event);
   return true;
  },
 });
 const events=[];
 const makeNode=(tag)=>{
  const props=new Map(),attrs=new Map();
  const node={
   tagName:tag.toUpperCase(),
   style:{
    setProperty(k,v){props.set(k,v);},
    removeProperty(k){props.delete(k);},
    getPropertyValue(k){return props.get(k)??'';},
   },
   dataset:{},
   children:[],
   get childNodes(){return this.children;},
   parentElement:null,
   hidden:false,
   disabled:false,
   textContent:'',
   ...listeners(),
   setAttribute(k,v){attrs.set(k,String(v));this[k]=String(v);},
   getAttribute(k){return attrs.get(k)??this[k]??null;},
   appendChild(child){
    child.parentElement=this;
    this.children.push(child);
    if(this===doc.head&&child.tagName==='LINK'&&child.rel==='stylesheet'){
     events.push('css:'+child.href);
     queueMicrotask(()=>child.dispatchEvent(new MockEvent('load')));
    }
    if(this===doc.body&&child.tagName==='SCRIPT'&&child.src){
     events.push((child.type==='module'?'module:':'script:')+child.src);
     queueMicrotask(()=>child.dispatchEvent(new MockEvent('load')));
    }
    return child;
   },
   append(...nodes){for(const n of nodes)this.appendChild(n);},
   insertBefore(child,ref){
    child.parentElement=this;
    const at=this.children.indexOf(ref);
    if(at<0)this.children.push(child);
    else this.children.splice(at,0,child);
    return child;
   },
   remove(){
    if(!this.parentElement)return;
    const at=this.parentElement.children.indexOf(this);
    if(at>=0)this.parentElement.children.splice(at,1);
    this.parentElement=null;
   },
   querySelectorAll(selector){
    const matches=[];
    const visit=n=>{
     if(selector==='link[data-babyz-loader="true"]'&&n.tagName==='LINK'&&n.getAttribute('data-babyz-loader')==='true')matches.push(n);
     if(selector==='link[rel="stylesheet"][href]'&&n.tagName==='LINK'&&n.getAttribute('rel')==='stylesheet'&&n.getAttribute('href'))matches.push(n);
     if(selector==='script'&&n.tagName==='SCRIPT')matches.push(n);
     for(const c of n.children)visit(c);
    };
    visit(this);
    return matches;
   },
  };
  return node;
 };
 const storage={
  getItem:k=>session.get(k)??null,
  setItem(k,v){session.set(k,String(v));},
  removeItem(k){session.delete(k);},
 };
 let reloaded=0;
 const win={
  Event:MockEvent,
  CSSStyleSheet:MockSheet,
  sessionStorage:storage,
  location:{reload(){reloaded++;}},
  ...listeners(),
 };
 const doc={
  title:'Babyz Reframed',
  defaultView:win,
  adoptedStyleSheets:[],
  head:makeNode('head'),
  body:makeNode('body'),
  createElement:makeNode,
  adoptNode:node=>node,
  querySelector(){return null;},
  ...listeners(),
 };
 const loaderCss=makeNode('link');
 loaderCss.setAttribute('rel','stylesheet');
 loaderCss.setAttribute('href','/babyz/loader/style.css');
 loaderCss.setAttribute('data-babyz-loader','true');
 doc.head.children.push(loaderCss);
 loaderCss.parentElement=doc.head;

 const makeParsed=()=>{
  const head=makeNode('head'),body=makeNode('body');
  const css=makeNode('link');css.setAttribute('rel','stylesheet');css.setAttribute('href','./assets/house.css');head.children.push(css);css.parentElement=head;
  const main=makeNode('main');main.setAttribute('id','babyz-house');body.children.push(main);main.parentElement=body;
  const data=makeNode('script');data.setAttribute('type','application/json');data.setAttribute('id','house-audio');data.textContent='{}';body.children.push(data);data.parentElement=body;
  const mod=makeNode('script');mod.setAttribute('type','module');mod.setAttribute('src','./assets/room.mjs');body.children.push(mod);mod.parentElement=body;
  const classic=makeNode('script');classic.setAttribute('src','./assets/foley.js');body.children.push(classic);classic.parentElement=body;
  return{title:'Babyz House',head,body};
 };

 return{doc,win,events,storage,makeParsed,get reloaded(){return reloaded;}};
}

function streamingResponse(chunks,{total=null,ok=true,status=200}={}){
 let index=0;
 const encoded=chunks.map(c=>new TextEncoder().encode(c));
 return{
  ok,status,
  headers:{get:name=>name==='X-Babyz-House-Bytes'&&total!==null?String(total):null},
  body:{getReader:()=>({read:async()=>index<encoded.length?{done:false,value:encoded[index++]}:{done:true,value:undefined}})},
 };
}

test('Babyz loader waits for Run, streams house HTML behind loading picture, runs scripts in order and cleans up',async()=>{
 const m=createMockDoc();
 const fetched=[],domEvents=[];
 m.doc.addEventListener('DOMContentLoaded',()=>domEvents.push('DOMContentLoaded'));
 m.win.addEventListener('babyz-house-loaded',()=>domEvents.push('babyz-house-loaded'));
 const fetch=async(url)=>{
  fetched.push(url);
  if(url==='/api/runtime-config')return{ok:true,json:async()=>({skipPregame:false})};
  return streamingResponse(['<html>','<body>house</body></html>'],{total:128});
 };
 const loader=mountBabyzLoader(m.doc,{win:m.win,fetch,parseHtml:()=>m.makeParsed()});
 await new Promise(r=>setImmediate(r));
 assert.equal(loader.snapshot().phase,'idle');
 assert.deepEqual(fetched,['/api/runtime-config']);
 assert.equal(m.doc.body.dataset.babyzLoaderPage,'true');

 const done=await loader.start();
 assert.equal(done,true);
 assert.equal(loader.snapshot().phase,'playing');
 assert.equal(m.storage.getItem(BABYZ_STARTED_KEY),'1');
 assert.equal(m.doc.title,'Babyz House');
 // Classic scripts execute before module scripts, after stylesheet load.
 assert.deepEqual(m.events,['css:./assets/house.css','script:./assets/foley.js','module:./assets/room.mjs']);
 assert.deepEqual(domEvents,['DOMContentLoaded','babyz-house-loaded']);
 // Loader overlay, stylesheet link and constructed stylesheet are cleaned up.
 assert.equal(m.doc.body.dataset.babyzLoading,undefined);
 assert.equal(m.doc.body.dataset.babyzLoaderPage,undefined);
 assert.equal(m.doc.body.children.some(n=>n.dataset?.babyzLoader==='true'),false);
 assert.equal(m.doc.head.querySelectorAll('link[data-babyz-loader="true"]').length,0);
 assert.equal(m.doc.adoptedStyleSheets.length,0);
 assert.equal(m.doc.body.children.some(n=>n.getAttribute('id')==='babyz-house'),true);
 assert.equal(m.doc.body.children.some(n=>n.getAttribute('id')==='house-audio'),true);
});

test('Babyz loader auto-starts on same-tab reload without waiting for Run',async()=>{
 const session=new Map([[BABYZ_STARTED_KEY,'1']]);
 const m=createMockDoc({session});
 const fetched=[];
 const fetch=async(url)=>{
  fetched.push(url);
  return streamingResponse(['<main id="babyz-house"></main>'],{total:32});
 };
 const loader=mountBabyzLoader(m.doc,{win:m.win,fetch,parseHtml:()=>m.makeParsed()});
 for(let i=0;i<10&&loader.snapshot().phase!=='playing';i++)await new Promise(r=>setImmediate(r));
 assert.equal(loader.snapshot().phase,'playing');
 assert.deepEqual(fetched,['./house.html']);
});

test('Babyz loader reports fetch failure with a Reload action and clears partial mounts',async()=>{
 const m=createMockDoc();
 const fetch=async(url)=>{
  if(url==='/api/runtime-config')return{ok:true,json:async()=>({})};
  return streamingResponse([],{ok:false,status:503});
 };
 const loader=mountBabyzLoader(m.doc,{win:m.win,fetch,parseHtml:()=>m.makeParsed()});
 const ok=await loader.start();
 assert.equal(ok,false);
 assert.equal(loader.snapshot().phase,'failed');
 assert.equal(m.storage.getItem(BABYZ_STARTED_KEY),null);
 assert.equal(m.doc.body.dataset.babyzLoading,undefined);
 const page=m.doc.body.children.find(n=>n.dataset?.babyzLoader==='true');
 const overlay=page.children[0].children[1];
 const alert=overlay.children.find(n=>n.className==='babyz-loader-error');
 assert.equal(alert.hidden,false);
 assert.match(alert.children[0].textContent,/503/);
 alert.children[1].dispatchEvent(new m.win.Event('click'));
 assert.equal(m.reloaded,1);
});
