// What the game needs from a browser, checked before the heavy load (port addition; setup/browser-dependencies.md has the
// table). One file serves three callers, so it is a plain script in old syntax (no modules, no optional chaining):
// index.html loads it before the game's modules, so that a browser which cannot even read those modules still gets a
// message instead of an endless "Loading"; the game page imports it for the check at Run; diagnostics.html lists it.
// Everything hangs off one global, petzBrowserCapabilities. Nothing here reads storage contents or pet data.
//
// need: 'required' - no runtime starts without it; 'worker' - only the worker runtime needs it, and the page starts
// the main-thread runtime instead; 'optional' - a feature is switched off or a slower path is taken.
(function(root){
 'use strict';
 if(root.petzBrowserCapabilities)return;
 function attempt(read){try{return read();}catch(error){return undefined;}}
 var LIST=[
  ['webAudio','required','AudioContext (Web Audio)',function(v){return typeof v.AudioContext==='function';}],
  ['indexedDB','required','IndexedDB',function(v){return !!v.indexedDB&&typeof v.indexedDB.open==='function';}],
  ['localStorage','required','localStorage (site data allowed)',function(v){var s=v.localStorage;return !!s&&typeof s.getItem==='function';}],
  ['webCrypto','required','crypto.subtle (the page must be served over HTTPS or from localhost)',function(v){return !!v.crypto&&!!v.crypto.subtle&&typeof v.crypto.subtle.digest==='function';}],
  ['transport','required','fetch, XMLHttpRequest and AbortController',function(v){return typeof v.fetch==='function'&&typeof v.XMLHttpRequest==='function'&&typeof v.AbortController==='function';}],
  ['structuredClone','required','structuredClone',function(v){return typeof v.structuredClone==='function';}],
  ['library','required','Object.hasOwn, Array.prototype.at and findLast',function(v){return typeof v.Object.hasOwn==='function'&&typeof v.Array.prototype.at==='function'&&typeof v.Array.prototype.findLast==='function';}],
  ['styleSheets','required','constructed style sheets (document.adoptedStyleSheets)',function(v){return 'adoptedStyleSheets' in v.document&&typeof v.CSSStyleSheet==='function'&&typeof v.CSSStyleSheet.prototype.replaceSync==='function';}],
  ['dialog','required','the dialog element (showModal)',function(v){return typeof v.HTMLDialogElement==='function'&&typeof v.HTMLDialogElement.prototype.showModal==='function';}],
  ['pointerEvents','required','pointer events',function(v){return typeof v.PointerEvent==='function';}],
  ['canvas','required','2D canvas and createImageBitmap',function(v){return typeof v.createImageBitmap==='function'&&typeof v.CanvasRenderingContext2D==='function';}],
  ['isolation','worker','cross-origin isolation (COOP and COEP headers, HTTPS or localhost)',function(v){return v.crossOriginIsolated===true;}],
  ['sharedMemory','worker','SharedArrayBuffer and Atomics.wait',function(v){return typeof v.SharedArrayBuffer==='function'&&typeof v.Atomics==='object'&&typeof v.Atomics.wait==='function';}],
  ['workers','worker','Web Workers',function(v){return typeof v.Worker==='function';}],
  ['offscreenCanvas','worker','OffscreenCanvas with a 2D context',function(v){return typeof v.OffscreenCanvas==='function'&&typeof v.OffscreenCanvasRenderingContext2D==='function';}],
  ['waitAsync','optional','Atomics.waitAsync',function(v){return typeof v.Atomics==='object'&&typeof v.Atomics.waitAsync==='function';}],
  ['webAssembly','required','WebAssembly (JPEG XL pictures)',function(v){return typeof v.WebAssembly==='object'&&typeof v.WebAssembly.instantiate==='function';}],
  ['webgl2','optional','WebGL2 (GPU drawing)',function(v){return typeof v.WebGL2RenderingContext==='function';}],
  ['cacheStorage','optional','Cache storage (keeps the downloaded game files)',function(v){return !!v.caches&&typeof v.caches.open==='function';}],
  ['storageEstimate','optional','navigator.storage.estimate',function(v){return !!v.navigator.storage&&typeof v.navigator.storage.estimate==='function';}],
  ['clipboard','optional','clipboard writing',function(v){return !!v.navigator.clipboard&&typeof v.navigator.clipboard.writeText==='function';}],
  ['fullscreen','optional','full screen',function(v){return v.document.fullscreenEnabled===true;}],
  ['weakRefs','optional','WeakRef and FinalizationRegistry',function(v){return typeof v.WeakRef==='function'&&typeof v.FinalizationRegistry==='function';}],
  ['resizeObserver','optional','ResizeObserver',function(v){return typeof v.ResizeObserver==='function';}],
  ['visualViewport','optional','visualViewport',function(v){return !!v.visualViewport;}],
  ['userActivation','optional','navigator.userActivation',function(v){return !!v.navigator.userActivation;}],
  ['broadcastChannel','optional','BroadcastChannel and Web Locks (Mods)',function(v){return typeof v.BroadcastChannel==='function'&&!!v.navigator.locks;}],
  ['decompression','optional','DecompressionStream (voice commands)',function(v){return typeof v.DecompressionStream==='function';}],
  ['audioWorklet','optional','AudioWorklet and microphone (voice commands)',function(v){return typeof v.AudioWorkletNode==='function'&&!!v.navigator.mediaDevices&&typeof v.navigator.mediaDevices.getUserMedia==='function';}]
 ];
 // Never throws: a capability whose test throws counts as missing.
 function probe(view){
  var items=[],required=[],worker=[],i,row,present;
  for(i=0;i<LIST.length;i++){row=LIST[i];present=attempt(function(){return row[3](view);})===true;items.push({key:row[0],need:row[1],label:row[2],present:present});if(!present&&row[1]==='required')required.push(row[2]);if(!present&&row[1]==='worker')worker.push(row[2]);}
  return {items:items,missing:{required:required,worker:worker},runtime:required.length?'none':worker.length?'main':'worker'};
 }
 // One line for an error report: the runtime this browser can start and every capability as key=1 or key=0.
 function summary(result){
  var parts=['runtime='+result.runtime],i;
  for(i=0;i<result.items.length;i++)parts.push(result.items[i].key+'='+(result.items[i].present?1:0));
  return parts.join(' ');
 }
 // What a start in this tab last reached, kept in the tab's session storage: a tab the browser ended and reloaded
 // (an iPhone does that to a page that holds too much memory) can say so on its next load. step(name) records,
 // leave() forgets the running start (the player left or reloaded the page: it did not end by itself). A start
 // found unfinished at the next load is moved to a second note, ENDED, which stays through reloads and a visit to
 // the diagnostics page until finish() (the game began, or a failure opened its own report). previous is that note,
 // read once here.
 var KEY='petz-port.start-attempt',ENDED='petz-port.start-ended';
 function startRecord(storage,now){
  now=now||function(){return Date.now();};
  var read=function(key){return attempt(function(){var value=JSON.parse(storage.getItem(key)||'null');return value&&typeof value.step==='string'&&value.step?{step:value.step.slice(0,80),time:typeof value.time==='number'?value.time:0}:null;})||null;};
  var unfinished=read(KEY),previous=unfinished||read(ENDED);
  if(unfinished)attempt(function(){storage.setItem(ENDED,JSON.stringify(unfinished));storage.removeItem(KEY);});
  return {previous:previous,
   step:function(step){attempt(function(){storage.setItem(KEY,JSON.stringify({step:String(step).slice(0,80),time:now()}));});},
   leave:function(){attempt(function(){storage.removeItem(KEY);});},
   finish:function(){attempt(function(){storage.removeItem(KEY);});attempt(function(){storage.removeItem(ENDED);});}};
 }
 // Device figures a browser may report; each is absent where it does not (an iPhone reports no memory size).
 function device(view){
  var n=view.navigator||{},out={userAgent:String(n.userAgent||''),platform:String(n.platform||''),touchPoints:n.maxTouchPoints,cores:n.hardwareConcurrency,deviceMemoryGB:n.deviceMemory,
   screen:attempt(function(){return view.screen.width+' x '+view.screen.height;}),viewport:view.innerWidth+' x '+view.innerHeight,pixelRatio:view.devicePixelRatio,
   secureContext:view.isSecureContext===true,crossOriginIsolated:view.crossOriginIsolated===true,
   jsHeapLimitMB:attempt(function(){return Math.round(view.performance.memory.jsHeapSizeLimit/1048576);})};
  return out;
 }
 // Whether this is an iPhone's or iPad's browser (every browser there is the system's WebKit), and whether the page
 // runs as a Home Screen app. Two things must agree, so that a desktop browser imitating a phone is not taken for one:
 // the platform name ("iPhone", "iPod", "iPad"; an iPad since iPadOS 13 says "MacIntel" and differs from a Mac by
 // having touch points), and something only WebKit on those devices has (navigator.standalone as a boolean, or the
 // -webkit-touch-callout style property). evidence names what was found, for the diagnostics report.
 function platform(view){
  var n=attempt(function(){return view.navigator;})||{},name=String(attempt(function(){return n.platform;})||''),evidence=[];
  var model=/^(iPhone|iPod|iPad)/.test(name)?name:name==='MacIntel'&&attempt(function(){return n.maxTouchPoints;})>1?'MacIntel with touch':'';
  if(model)evidence.push('platform '+model);
  if(typeof attempt(function(){return n.standalone;})==='boolean')evidence.push('navigator.standalone');
  if(attempt(function(){return view.CSS.supports('-webkit-touch-callout','none');})===true)evidence.push('-webkit-touch-callout');
  var standalone=attempt(function(){return n.standalone;})===true||attempt(function(){return view.matchMedia('(display-mode: standalone)').matches;})===true;
  return {ios:!!model&&evidence.length>1,standalone:standalone,evidence:evidence};
 }
 // What the browser says about the site's stored data: 'persistent' (it agreed to keep it), 'temporary' (not kept and
 // room for under 1 GiB: a private window or a browser that keeps nothing; a normal profile offers many times that),
 // 'best-effort' (kept until the browser decides otherwise) or 'unknown' (it says nothing).
 var TEMPORARY_QUOTA=1073741824;
 function storageKind(persisted,quota){
  if(persisted===true)return 'persistent';
  if(typeof quota==='number'&&quota>0&&quota<TEMPORARY_QUOTA)return 'temporary';
  return persisted===false?'best-effort':'unknown';
 }
 var api={list:LIST.map(function(row){return {key:row[0],need:row[1],label:row[2]};}),probe:probe,summary:summary,startRecord:startRecord,device:device,platform:platform,storageKind:storageKind,startKey:KEY,endedKey:ENDED,persistKey:'petz-port.storage-persist'};
 root.petzBrowserCapabilities=api;
 // The game page only (it has the bootstrap line): until the page's modules have replaced that line, a script that
 // cannot be loaded or read (an older browser meets syntax it does not know) is reported in it, with what is missing.
 // Only game scripts own this message. Analytics, proxy-injected scripts and browser extensions can fail while the
 // game still starts successfully; reporting their errors here would flash an incorrect compatibility warning.
 // (This script runs in the head, before that line exists, so the line is looked for when something fails.)
 var doc=root.document;
 if(!doc||typeof doc.getElementById!=='function'||typeof root.addEventListener!=='function')return;
 var shown=false;
 function report(detail){
  var line=doc.getElementById('bootstrap-status');
  if(shown||!line||line.getAttribute('role')==='alert')return;shown=true;
  var result=probe(root),missing=result.missing.required;
  var text=function(catalog){
   var t=function(key,fallback){return catalog&&typeof catalog[key]==='string'?catalog[key]:fallback;};
   line.setAttribute('role','alert');line.textContent=t('capability.scripts','The game could not start in this browser: its scripts did not load. A newer browser is needed (on an iPhone or iPad: iOS 16.4 or later).')+(missing.length?' '+t('capability.unsupported','This browser cannot run the game. Missing: {names}.').replace('{names}',missing.join(', ')):'')+(detail?' ('+detail+')':'')+' ';
   var link=doc.createElement('a');link.href='/petz/diagnostics.html';link.textContent=t('capability.diagnostics','Browser diagnostics');line.appendChild(link);
  };
  text(null);
  attempt(function(){root.fetch('/content/ui-en.json').then(function(r){return r.ok?r.json():null;}).then(function(catalog){if(catalog&&doc.getElementById('bootstrap-status')===line)text(catalog);},function(){});});
 }
 function gameModule(filename){
  var entry=doc.getElementById('game-entry');
  if(!entry||!filename)return false;
  return attempt(function(){
   // Anchor URL parsing also works in the older browsers this plain script diagnoses. Both source modules and
   // compiled release chunks live beside their entry script; proxy and extension paths do not.
   var base=doc.createElement('a'),file=doc.createElement('a');base.href=entry.src;file.href=filename;
   return base.protocol===file.protocol&&base.host===file.host&&base.pathname.slice(0,base.pathname.lastIndexOf('/')+1)===file.pathname.slice(0,file.pathname.lastIndexOf('/')+1)&&/\.js$/.test(file.pathname);
  })===true;
 }
 root.addEventListener('error',function(event){
  var target=event&&event.target;
  if(target&&target!==root&&target.tagName==='SCRIPT'){if(target===doc.getElementById('game-entry'))report('');return;}
  if(event&&gameModule(event.filename)&&typeof event.message==='string'&&/SyntaxError|Unexpected|import|module/i.test(event.message))report(event.message.slice(0,160));
 },true);
})(typeof self!=='undefined'?self:globalThis);
