import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGameFrame,browserOptionsKept,suppressBrowserContextMenu} from '../../web/shared/browser-game-page.js';

function documentModel(){
 const node=tag=>{
  const props=new Map();
  return{
   tag,
   style:{
    setProperty(k,v){props.set(k,v);},
    removeProperty(k){props.delete(k);},
    getPropertyValue(k){return props.get(k)??'';},
   },
   dataset:{},
   children:[],
   setAttribute(k,v){this[k]=v;},
   append(...nodes){this.children.push(...nodes);},
  };
 };
 return{defaultView:{},createElement:node};
}
const t=key=>key;

test('installed menus retain the classic web row spacing at narrow desktop window sizes',()=>{
 for(const desktop of [true,false]){
  const doc=documentModel();
  doc.adoptedStyleSheets=[];
  doc.defaultView.__REFRAMED_DESKTOP__=desktop;
  doc.defaultView.CSSStyleSheet=class{replaceSync(css){this.css=css;}};
  createBrowserGameFrame(doc,{t,gameLabel:'Petz'});
  assert.equal(doc.adoptedStyleSheets[0].css.includes('[role^=menuitem]{min-height:44px}'),!desktop);
 }
});

test('the game frame is Petz 5\'s fixed game area unless it is asked to fill the window',()=>{
 const {page,viewport,workspace}=createBrowserGameFrame(documentModel(),{t,gameLabel:'Game'});
 assert.deepEqual([page.style.maxWidth,page.style.padding,page.style.margin,page.style.height],['1056px','16px','0 auto',undefined]);
 assert.deepEqual([viewport.style.overflow,viewport.style.marginBottom,viewport.style.height],['auto','8px',undefined]);
 assert.deepEqual([workspace.style.width,workspace.style.height,workspace.style.marginTop],['1024px','768px','-26px']);
});

test('a filling game frame is the whole browser window, its game area still starting above the game view',()=>{
 const {page,viewport,workspace,overlay,start,progress}=createBrowserGameFrame(documentModel(),{t,gameLabel:'Game',fill:true});
 assert.deepEqual([page.style.maxWidth,page.style.padding,page.style.margin,page.style.height],['none','0','0','100dvh']);
 assert.deepEqual([viewport.style.overflow,viewport.style.width,viewport.style.height,viewport.style.marginBottom,viewport.style.position],['hidden','100%','100%','0','relative']);
 // The rows above the game view stay out of sight: what is placed from row 26 down is placed as in Petz 5.
 assert.deepEqual([workspace.style.width,workspace.style.height,workspace.style.marginTop,workspace.style.position],['100%','calc(100% + 26px)','-26px','relative']);
 // The start button and the loading line lie over the game and take no room in it.
 assert.deepEqual([overlay.style.position,overlay.style.inset],['absolute','0']);assert.deepEqual(overlay.children,[start,progress]);
 assert.deepEqual(viewport.children,[workspace,overlay]);
});

// Both games ask this once at a start, and say storage.optionsNotKept over the game when the answer is no.
test('a game\'s options are kept where the site\'s storage takes a write, and the probe leaves nothing behind',()=>{
 const values=new Map([['petz-port.fps','60']]),calls=[];
 const storage={getItem:key=>values.get(key)??null,setItem(key,value){calls.push(['set',key,value]);values.set(key,String(value));},removeItem(key){calls.push(['remove',key]);values.delete(key);}};
 assert.equal(browserOptionsKept(()=>storage,'petz-port.storage-probe'),true);
 assert.deepEqual(calls,[['set','petz-port.storage-probe','1'],['remove','petz-port.storage-probe']]);
 assert.deepEqual([...values],[['petz-port.fps','60']]);
 // Site data blocked: the access throws. Storage switched off: there is none. Storage full: the write throws.
 assert.equal(browserOptionsKept(()=>{throw Object.assign(Error('denied'),{name:'SecurityError'});},'k'),false);
 assert.equal(browserOptionsKept(()=>null,'k'),false);
 assert.equal(browserOptionsKept(()=>undefined,'k'),false);
 assert.equal(browserOptionsKept(()=>({...storage,setItem(){throw Object.assign(Error('full'),{name:'QuotaExceededError'});}}),'k'),false);
 // A storage that took the write keeps options, whatever becomes of the probe's removal.
 assert.equal(browserOptionsKept(()=>({...storage,removeItem(){throw Error('no');}}),'k'),true);
});

test('a game frame with a loading picture keeps spinner and label first and switches between splash and compact modes',()=>{
 const doc=documentModel();
 doc.adoptedStyleSheets=[];
 doc.defaultView.CSSStyleSheet=class{replaceSync(css){this.css=css;}};
 const frame=createBrowserGameFrame(doc,{t,gameLabel:'Game',loadingPicture:'/petz/loading.jxl',loadingBarBottom:'5.8%',loadingBarInset:'6.5%'});
 assert.equal(frame.start.dataset.runSplash,'true');
 assert.equal(frame.start.dataset.runBarLabel,'Load');
 assert.equal(frame.start['aria-label'],'action.run');
 assert.equal(frame.start.children.length,0);
 assert.equal(frame.start.style.getPropertyValue('--loading-bar-bottom'),'5.8%');
 assert.equal(frame.start.style.getPropertyValue('--loading-bar-inset'),'6.5%');
 const [spinner,label,picture,bar]=frame.progress.children;
 assert.equal(spinner,frame.spinner);
 assert.equal(label,frame.label);
 assert.equal(picture.tag,'canvas');
 assert.equal(picture.dataset.loadingSrc,'/petz/loading.jxl');
 assert.equal(bar.className,'petz-loading-bar');
 assert.equal(frame.progress.style.getPropertyValue('--loading-bar-bottom'),'5.8%');
 assert.equal(frame.progress.style.getPropertyValue('--loading-bar-inset'),'6.5%');
 assert.equal(frame.overlay.style.zIndex,'1');
 frame.setLoading('Loading…',{splash:true,fraction:0.42});
 assert.equal(frame.progress.hidden,false);
 assert.equal(frame.label.textContent,'Loading…');
 assert.equal(frame.progress.dataset.loadingMode,'splash');
 assert.equal(frame.progress.dataset.loadingProgress,'determinate');
 assert.equal(frame.progress.style.getPropertyValue('--loading-progress'),'0.42');
 assert.equal(frame.overlay.style.zIndex,'1');
 assert.equal(frame.overlay.style.justifyContent,'center');
 frame.setLoading('Starting…',{splash:true,fraction:null});
 assert.equal(frame.progress.dataset.loadingProgress,'indeterminate');
 assert.equal(frame.progress.style.getPropertyValue('--loading-progress'),'');
 frame.setLoading('Building Family Room…',{splash:false,bottom:true});
 assert.equal(frame.progress.dataset.loadingMode,'compact');
 assert.equal(frame.overlay.style.zIndex,'20');
 assert.equal(frame.overlay.style.justifyContent,'flex-end');
 frame.runFace();
 assert.equal(frame.overlay.style.zIndex,'1');
});

test('decoded loading pictures are cached by source ETag in CacheStorage so reloads skip the JXL codec',async()=>{
 const store=new Map();
 const cache={
  async match(url){return store.get(url);},
  async put(url,resp){store.set(url,resp);},
 };
 const makeDoc=(etag)=>{
  const doc=documentModel();
  let drawn=0,put=0,blobUrls=[];
  const origCreate=doc.createElement;
  doc.createElement=tag=>{
   const el=origCreate(tag);
   if(tag==='canvas')el.getContext=()=>({putImageData(){put++;},drawImage(){drawn++;}});
   return el;
  };
  doc.defaultView={
   fetch:async()=>new Response(new Uint8Array([1,2,3,4]),{status:200,headers:{etag}}),
   caches:{async open(){return cache;}},
   Blob,Response,ImageData:class{constructor(d,w,h){this.data=d;this.width=w;this.height=h;}},
   URL:{createObjectURL:blob=>{const u=`blob:test-${blobUrls.length}-${blob.type}`;blobUrls.push(u);return u;},revokeObjectURL(){}},
   Image:class{
    set src(v){this._src=v;this.naturalWidth=2;this.naturalHeight=2;queueMicrotask(()=>this.onload?.());}
    decode(){return Promise.resolve();}
   },
  };
  return{doc,stats:()=>({drawn,put,blobUrls})};
 };
 let keeperCalls=0;
 const keeper=async()=>({chosen:async()=>{keeperCalls++;return{width:2,height:2,rgba:new Uint8Array(16).fill(255)};}});
 const url1='/test-cache-a/loading.jxl';
 const a=makeDoc('"etag-v1"');
 const f1=createBrowserGameFrame(a.doc,{t,gameLabel:'Game',loadingPicture:url1,loadPictureKeeper:keeper});
 for(let i=0;i<20&&f1.start.dataset.runSplashLoaded!=='true';i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f1.start.dataset.runSplashLoaded,'true');
 assert.equal(keeperCalls,1);
 assert.equal(a.stats().put,1);
 assert.ok(store.has(url1));
 assert.equal(store.get(url1).headers.get('X-Reframed-Source-Tag'),'"etag-v1"');
 // Simulate a fresh reload by seeding the cache entry under a fresh URL not in decodedLoadingPictures Map.
 const url2='/test-cache-b/loading.jxl';
 store.set(url2,store.get(url1));
 const b=makeDoc('"etag-v1"');
 const f2=createBrowserGameFrame(b.doc,{t,gameLabel:'Game',loadingPicture:url2,loadPictureKeeper:keeper});
 for(let i=0;i<20&&f2.start.dataset.runSplashLoaded!=='true';i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f2.start.dataset.runSplashLoaded,'true');
 assert.equal(keeperCalls,1,'warm CacheStorage hit must not invoke the JXL codec worker');
 assert.equal(b.stats().drawn,1);
 // Changing the ETag must invalidate the cached BMP and re-decode the updated JXL.
 const url3='/test-cache-c/loading.jxl';
 store.set(url3,store.get(url1));
 const c=makeDoc('"etag-v2"');
 const f3=createBrowserGameFrame(c.doc,{t,gameLabel:'Game',loadingPicture:url3,loadPictureKeeper:keeper});
 for(let i=0;i<20&&f3.start.dataset.runSplashLoaded!=='true';i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(f3.start.dataset.runSplashLoaded,'true');
 assert.equal(keeperCalls,2,'ETag change must re-decode the updated JXL');
});

test('suppressBrowserContextMenu registers one capture listener per window without stopping propagation',()=>{
 const added=[];
 const doc=documentModel();
 doc.defaultView.addEventListener=(type,fn,options)=>added.push({type,fn,options});
 createBrowserGameFrame(doc,{t,gameLabel:'Game'});
 suppressBrowserContextMenu(doc);
 suppressBrowserContextMenu(doc.defaultView);
 const listeners=added.filter(row=>row.type==='contextmenu');
 assert.equal(listeners.length,1);
 assert.deepEqual(listeners[0].options,{capture:true});
 let prevented=false,stopped=false;
 listeners[0].fn({preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
 assert.equal(prevented,true);
 assert.equal(stopped,false);
});
