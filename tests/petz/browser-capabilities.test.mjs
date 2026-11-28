// The start-up capability check (web/petz/browser-capabilities.js): what counts as required, what only the worker runtime
// needs, the one-line summary for reports, and the record of where a start in this tab ended.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../../web/petz/browser-capabilities.js';
import {createBrowserErrorReport} from '../../web/shared/browser-error-report.js';
const api=globalThis.petzBrowserCapabilities;
const bootstrapSource=readFileSync(new URL('../../web/petz/browser-capabilities.js',import.meta.url),'utf8');
test('a diagnostics refresh keeps one active memory test and reports its final result in the visible controls',()=>{
 const nodes=new Map(),steps=[],storage=new Map();
 function element(){
  const e={style:{},children:[],listeners:{},appendChild(child){this.children.push(child);},
   removeChild(child){this.children.splice(this.children.indexOf(child),1);},
   addEventListener(name,fn){this.listeners[name]=fn;},setAttribute(){},get firstChild(){return this.children[0];},
   set id(value){nodes.set(value,this);}};
  return e;
 }
 const head=element(),doc={head,body:element(),createElement:element,getElementById:id=>nodes.get(id)};
 nodes.set('diagnostics',element());
 const view=fullView();view.document=doc;view.petzBrowserCapabilities=api;
 view.sessionStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
 view.setTimeout=(fn,delay)=>{if(delay===150)steps.push(fn);};view.addEventListener=()=>{};
 let allocations=0;
 function MemoryBlock(size){
  assert.equal(size,64*1048576);
  if(++allocations===3)throw new RangeError('simulated tab limit');
  this.length=1;
 }
 runInNewContext(readFileSync(new URL('../../web/petz/diagnostics.js',import.meta.url),'utf8'),
  {window:view,document:doc,navigator:view.navigator,Uint8Array:MemoryBlock});
 const button=()=>nodes.get('diagnostics-memory'),report=()=>nodes.get('diagnostics-report').value;
 const first=button();first.listeners.click();assert.equal(allocations,1);
 view.petzSyntaxProbe=true;head.firstChild.onload();
 assert.notEqual(button(),first);assert.equal(button().disabled,true);
 assert.match(report(),/64 MB held/);assert.doesNotMatch(report(),/ended by the browser/);
 button().listeners.click();assert.equal(steps.length,1);assert.equal(allocations,1);
 steps.shift()();assert.match(nodes.get('diagnostics-memory-result').textContent,/128 MB held/);
 steps.shift()();assert.equal(button().disabled,false);
 assert.match(report(),/refused more memory at 128 MB/);
 assert.deepEqual(JSON.parse(storage.get('petz-port.memory-test')),{mb:128,state:'refused'});
});
function bootstrap(entryPath='/petz/app.js'){
 const status={role:'status',textContent:'Loading Petz 5 Reframed…',getAttribute(k){return this[k];},setAttribute(k,v){this[k]=v;},appendChild(){}},entry={tagName:'SCRIPT',src:'https://game.test'+entryPath};
 let mounted=false;const listeners={},view=fullView();view.document={...view.document,getElementById:id=>id==='game-entry'?entry:id==='bootstrap-status'&&!mounted?status:null,createElement:()=>({set href(value){this.url=new URL(value,'https://game.test');},get href(){return this.url.href;},get protocol(){return this.url.protocol;},get host(){return this.url.host;},get pathname(){return this.url.pathname;}})};
 view.addEventListener=(name,fn)=>{listeners[name]=fn;};view.fetch=()=>Promise.resolve({ok:false});runInNewContext(bootstrapSource,{self:view});
 return{status,entry,view,error:event=>listeners.error(event),mounted:()=>{mounted=true;}};
}

test('a slow successful bootstrap never becomes a compatibility alert for unrelated scripts or extension errors',()=>{
 for(const path of ['/petz/app.js','/releases/abc123/app.js']){
  const f=bootstrap(path);assert.equal(f.status.role,'status');
  f.error({target:{tagName:'SCRIPT',src:'https://analytics.test/beacon.js'}});
  f.error({target:{tagName:'SCRIPT',src:'https://game.test/cdn-cgi/scripts/beacon.js'}});
  for(const filename of ['moz-extension://addon/page.js','chrome-extension://addon/page.js','https://analytics.test/module.js','https://game.test/cdn-cgi/scripts/module.js',''])f.error({target:f.view,message:'SyntaxError: Unexpected token in module',filename});
  assert.equal(f.status.role,'status');assert.equal(f.status.textContent,'Loading Petz 5 Reframed…');
 }
});

test('actual entry fetch and same-directory game module syntax failures keep the startup alert',()=>{
 for(const path of ['/petz/app.js','/releases/abc123/app.js']){
  for(const kind of ['fetch','syntax']){
   const f=bootstrap(path);f.error(kind==='fetch'?{target:f.entry}:{target:f.view,message:'SyntaxError: Unexpected token',filename:f.entry.src.replace('app.js','chunk.js')});
   assert.equal(f.status.role,'alert');assert.match(f.status.textContent,/scripts did not load/);
  }
  const f=bootstrap(path);f.mounted();f.error({target:f.entry});assert.equal(f.status.role,'status','a later script failure does not resurrect bootstrap UI');
 }
});
// A stand-in window with everything the list asks for.
function fullView(){
 class CSSStyleSheet{replaceSync(){}}class HTMLDialogElement{showModal(){}}
 const fn=()=>function(){};
 return{AudioContext:fn(),indexedDB:{open(){}},localStorage:{getItem(){return null;}},crypto:{subtle:{digest(){}}},fetch(){},XMLHttpRequest:fn(),AbortController:fn(),structuredClone(){},Object,Array,
  document:{adoptedStyleSheets:[],fullscreenEnabled:true},CSSStyleSheet,HTMLDialogElement,PointerEvent:fn(),createImageBitmap(){},CanvasRenderingContext2D:fn(),
  crossOriginIsolated:true,SharedArrayBuffer:fn(),Atomics:{wait(){},waitAsync(){}},Worker:fn(),OffscreenCanvas:fn(),OffscreenCanvasRenderingContext2D:fn(),
  WebAssembly:{instantiate(){}},WebGL2RenderingContext:fn(),caches:{open(){}},navigator:{storage:{estimate(){}},clipboard:{writeText(){}},userActivation:{},locks:{},mediaDevices:{getUserMedia(){}},userAgent:'Test/1.0',platform:'Test',maxTouchPoints:5,hardwareConcurrency:6,deviceMemory:8},
  WeakRef:fn(),FinalizationRegistry:fn(),ResizeObserver:fn(),visualViewport:{},BroadcastChannel:fn(),DecompressionStream:fn(),AudioWorkletNode:fn(),
  isSecureContext:true,innerWidth:390,innerHeight:844,devicePixelRatio:3,screen:{width:430,height:932},performance:{}};
}
const missing=result=>result.items.filter(item=>!item.present).map(item=>item.key);

test('a browser with everything starts the worker runtime, and every listed capability is present',()=>{
 const result=api.probe(fullView());
 assert.equal(result.runtime,'worker');assert.deepEqual(missing(result),[]);assert.deepEqual(result.missing,{required:[],worker:[]});
 assert.deepEqual(result.items.map(item=>item.key),api.list.map(item=>item.key));assert.ok(api.list.every(item=>['required','worker','optional'].includes(item.need)&&item.label));
 assert.equal(new Set(api.list.map(item=>item.key)).size,api.list.length);
});
test('each required capability, removed alone, stops every runtime and is named',()=>{
 const remove={webAudio:v=>delete v.AudioContext,indexedDB:v=>{v.indexedDB=undefined;},localStorage:v=>Object.defineProperty(v,'localStorage',{get(){throw Error('denied');}}),webCrypto:v=>{v.crypto={};},
  transport:v=>delete v.XMLHttpRequest,structuredClone:v=>delete v.structuredClone,library:v=>{v.Object={};},styleSheets:v=>{v.CSSStyleSheet=class{};},dialog:v=>{v.HTMLDialogElement=class{};},pointerEvents:v=>delete v.PointerEvent,canvas:v=>delete v.createImageBitmap,webAssembly:v=>delete v.WebAssembly};
 assert.deepEqual(Object.keys(remove).sort(),api.list.filter(item=>item.need==='required').map(item=>item.key).sort());
 for(const [key,change]of Object.entries(remove)){
  const view=fullView();change(view);const result=api.probe(view),label=api.list.find(item=>item.key===key).label;
  assert.equal(result.runtime,'none',key);assert.deepEqual(missing(result),[key]);assert.deepEqual(result.missing,{required:[label],worker:[]});
 }
});
test('what only the worker runtime needs, removed alone, leaves the main-thread runtime',()=>{
 const remove={isolation:v=>{v.crossOriginIsolated=false;},sharedMemory:v=>delete v.SharedArrayBuffer,workers:v=>delete v.Worker,offscreenCanvas:v=>delete v.OffscreenCanvasRenderingContext2D};
 assert.deepEqual(Object.keys(remove).sort(),api.list.filter(item=>item.need==='worker').map(item=>item.key).sort());
 for(const [key,change]of Object.entries(remove)){
  const view=fullView();change(view);const result=api.probe(view);
  assert.equal(result.runtime,'main',key);assert.deepEqual(missing(result),[key]);assert.equal(result.missing.required.length,0);assert.equal(result.missing.worker.length,1);
 }
 const noWait=fullView();delete noWait.Atomics.wait;assert.equal(api.probe(noWait).runtime,'main'); //the worker blocks on Atomics.wait
});
test('optional capabilities never change the runtime',()=>{
 const view=fullView();delete view.Atomics.waitAsync;delete view.WebGL2RenderingContext;delete view.caches;view.navigator={userAgent:'x'};view.document.fullscreenEnabled=false;
 for(const name of ['WeakRef','ResizeObserver','visualViewport','BroadcastChannel','DecompressionStream','AudioWorkletNode'])delete view[name];
 const result=api.probe(view);assert.equal(result.runtime,'worker');
 assert.deepEqual(missing(result).sort(),api.list.filter(item=>item.need==='optional').map(item=>item.key).sort());
});
test('the check never throws: an empty window lacks everything, and a throwing getter counts as missing',()=>{
 const empty=api.probe({});assert.equal(empty.runtime,'none');assert.equal(missing(empty).length,api.list.length);
 const hostile=new Proxy({},{get(){throw Error('no');},has(){throw Error('no');}});assert.equal(api.probe(hostile).runtime,'none');
});
test('the summary is one line of key=1 or key=0 behind the runtime, and passes the report cleaning unchanged',()=>{
 const view=fullView();delete view.AudioContext;delete view.SharedArrayBuffer;const text=api.summary(api.probe(view));
 assert.match(text,/^runtime=none (?:[a-zA-Z0-9]+=[01] ?)+$/);assert.ok(text.includes(' webAudio=0 ')&&text.includes(' sharedMemory=0 ')&&text.includes(' indexedDB=1 '));
 const report=createBrowserErrorReport(Error('x'),{environment:{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',capabilities:text,previousStart:'verify bytes 9 of 53',deviceMemory:8}});
 const rows=report.text.split('\n');
 assert.ok(rows.includes('capabilities: '+text));assert.ok(rows.includes('previousStart: verify bytes 9 of 53'));assert.ok(rows.includes('deviceMemory: 8'));
 // The user agent keeps its product versions (they were turned into "[path]").
 assert.ok(rows.includes('userAgent: Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'));
 const odd=createBrowserErrorReport(Error('x'),{environment:{userAgent:'A‮<b>"\n\tB https://example.test/?q=1 '+'z'.repeat(900)}}).text.split('\n').find(row=>row.startsWith('userAgent: '));
 assert.ok(odd.startsWith('userAgent: AbB https://example.test/q1 zzz'));assert.equal(odd.length,'userAgent: '.length+400);
});
test('the start record says where an earlier start in the tab ended, until a start finishes',()=>{
 const values=new Map(),storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};let clock=1000;
 const first=api.startRecord(storage,()=>clock);assert.equal(first.previous,null);
 first.step('start');first.step('verify bytes 3 of 53');assert.deepEqual(JSON.parse(values.get(api.startKey)),{step:'verify bytes 3 of 53',time:1000});
 clock=5000;const second=api.startRecord(storage,()=>clock);assert.deepEqual(second.previous,{step:'verify bytes 3 of 53',time:1000}); //the tab was ended and loaded again
 assert.deepEqual([...values.keys()],[api.endedKey],'the unfinished start becomes the kept note');
 // The player leaves for the diagnostics page while the new start loads: that start is forgotten, the note stays.
 second.step('download bytes 2 of 53');second.leave();assert.deepEqual([...values.keys()],[api.endedKey]);
 const third=api.startRecord(storage,()=>clock);assert.deepEqual(third.previous,{step:'verify bytes 3 of 53',time:1000});
 third.step('prepare');third.finish();assert.equal(values.size,0);assert.equal(api.startRecord(storage).previous,null);
 // A start ended again before the note was cleared: the newer end is the one told.
 const fourth=api.startRecord(storage,()=>clock);fourth.step('initialize');values.set(api.endedKey,JSON.stringify({step:'old',time:1}));assert.deepEqual(api.startRecord(storage).previous,{step:'initialize',time:5000});fourth.finish();
 assert.deepEqual(second.previous,{step:'verify bytes 3 of 53',time:1000},'what was read at creation stays');
 first.step('x'.repeat(200));assert.equal(JSON.parse(values.get(api.startKey)).step.length,80);
});
test('the start record works without storage, with storage that throws and with a damaged note',()=>{
 for(const storage of [null,undefined,{getItem(){throw Error('denied');},setItem(){throw Error('full');},removeItem(){throw Error('denied');}}]){
  const record=api.startRecord(storage);assert.equal(record.previous,null);record.step('prepare');record.leave();record.finish();
 }
 for(const text of ['{','[]','{"step":5}','{"step":""}','null','"prepare"']){assert.equal(api.startRecord({getItem:()=>text}).previous,null,text);}
 assert.deepEqual(api.startRecord({getItem:()=>'{"step":"prepare","time":"soon"}'}).previous,{step:'prepare',time:0});
});
test('device figures are those the browser reports; a missing one is absent, not invented',()=>{
 const device=api.device(fullView());
 assert.deepEqual(device,{userAgent:'Test/1.0',platform:'Test',touchPoints:5,cores:6,deviceMemoryGB:8,screen:'430 x 932',viewport:'390 x 844',pixelRatio:3,secureContext:true,crossOriginIsolated:true,jsHeapLimitMB:undefined});
 const phone=fullView();delete phone.navigator.deviceMemory;assert.equal(api.device(phone).deviceMemoryGB,undefined);
});
