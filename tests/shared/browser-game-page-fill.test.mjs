import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGameFrame,browserOptionsKept} from '../../web/shared/browser-game-page.js';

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
