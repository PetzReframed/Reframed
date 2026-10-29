import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserApplicationMenuPlatform,BROWSER_FRAME_RATE_COMMANDS} from '../web/browser-application-menu-platform.js';
import {createBrowserFrameRateSetting,BROWSER_FRAME_RATE_KEY} from '../web/browser-frame-rate-setting.js';

// Minimal DOM: the operations the menu platform performs.
function element(doc,tag){
 const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],attributes:{},listeners:{},disabled:false,offsetLeft:0,parent:null,textContent:'',
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},
  appendChild(c){c.parent=this;this.children.push(c);return c;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},
  replaceWith(n){const i=this.parent.children.indexOf(this);n.parent=this.parent;this.parent.children[i]=n;},
  addEventListener(type,fn){this.listeners[type]=fn;},removeEventListener(){},focus(){},
  querySelector(){return null;},click(){this.listeners.click?.();}};
 return e;
}
function harness({config={},stored=null,defaultFps=60}={}){
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){}},createElement:tag=>element(doc,tag)},root=element(doc,'div');root.parentElement={clientHeight:500};
 const storage=new Map(stored===null?[]:[[BROWSER_FRAME_RATE_KEY,String(stored)]]),store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
 const frameRate=createBrowserFrameRateSetting({storage:store,defaultFps}),sent=[],options={},handle={};
 const trees=new Map([[handle,[{text:'&Options',id:null,flags:0,children:options}]],[options,[{text:'&Sound',id:40001,flags:0}]]]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>trees.get(h)},{uiConfiguration:config,frameRate,sendMessage:(...a)=>sent.push(a)});
 platform.attachMenu(handle,root,{});
 const open=()=>{root.children[0].click();return root.children.at(-1);};
 const rates=panel=>{const sub=panel.children.find(c=>c.dataset?.uiControl==='menu.options.frame_rate');if(!sub)return null;sub.click();return panel.children.find(c=>c.tag==='div').children;};
 return {root,sent,frameRate,storage,open,rates};
}

test('Options gains a port-only Frame Rate submenu with a checked current rate',()=>{
 const h=harness(),panel=h.open();
 assert.ok(panel.children.some(c=>c.textContent==='Sound'),'original items are kept');
 const items=h.rates(panel);
 assert.deepEqual(items.map(i=>i.dataset.uiCommand),BROWSER_FRAME_RATE_COMMANDS.map(([id])=>String(id)));
 assert.deepEqual(items.map(i=>i.getAttribute('aria-checked')),['false','false','true']);
 assert.equal(items[2].textContent,'✓ 60');assert.equal(items[0].textContent,'20 (Original)');
 assert.ok(items.every(i=>i.getAttribute('role')==='menuitemradio'));
});

test('choosing a rate switches it live, persists it per browser and never reaches the native window',()=>{
 const h=harness(),seen=[];h.frameRate.subscribe(fps=>seen.push(fps));
 const before=h.sent.length;h.rates(h.open())[0].click();
 assert.equal(h.frameRate.fps,20);assert.deepEqual(seen,[20]);assert.equal(h.storage.get(BROWSER_FRAME_RATE_KEY),'20');
 assert.ok(h.sent.slice(before).every(([,message])=>message!==0x111),'no WM_COMMAND for port commands');
 // A new page with the same browser storage starts from the stored choice, not PETZ_FPS.
 assert.equal(harness({stored:20,defaultFps:60}).frameRate.fps,20);
 assert.equal(harness({stored:null,defaultFps:40}).frameRate.fps,40,'PETZ_FPS is the default without a choice');
 assert.equal(harness({stored:30,defaultFps:40}).frameRate.fps,40,'an invalid stored value is ignored');
});

test('Frame Rate items follow PETZ_UI_HIDDEN and PETZ_UI_DISABLED',()=>{
 assert.equal(harness({config:{hidden:['menu.options.frame_rate']}}).rates(harness({config:{hidden:['menu.options.frame_rate']}}).open()),null,'the submenu can be hidden');
 const hidden=harness({config:{hidden:['command.61040']}});
 assert.deepEqual(hidden.rates(hidden.open()).map(i=>i.dataset.uiCommand),['61020','61060']);
 const disabled=harness({config:{disabled:['command.61020']}}),items=disabled.rates(disabled.open());
 assert.equal(items[0].disabled,true);items[0].click();assert.equal(disabled.frameRate.fps,60,'a disabled rate cannot be chosen');
});
