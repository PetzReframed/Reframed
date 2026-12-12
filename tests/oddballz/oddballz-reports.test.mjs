// Oddballz's reports (web/oddballz/reports-page.js): the crash popup, the calm window, Help > Report a Bug... and
// Options > Online Options... on the Oddballz page, by the code Petz 5 has (web/shared: its tests are
// tests/shared/browser-report-games.test.mjs and Petz 5's beside them). Stand-ins for the page: a small document with the
// command buttons and the playpen's canvas, and a window whose fetch answers the runtime configuration, the report
// endpoint and the installed game's own routes. No browser, server or game file.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzReports,bindOddballzReportRows,ODDBALLZ_ONLINE_KEYS,ODDBALLZ_REPORT_BUG_KEYS} from '../../web/oddballz/reports-page.js';
import {showOddballzStartFailure} from '../../web/oddballz/app.js';
import {oddballzPreferenceStorage,oddballzSettingsKey,oddballzSettingsBackupStore,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {createBrowserReportSetting,PUBLIC_REHOME_ORIGIN} from '../../web/shared/browser-online-options.js';
import {createBackupSettingsStore} from '../../web/shared/browser-backup-core.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {unzipSync} from '../../web/vendor/fflate.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';

const {t}=createBrowserI18n();
// The settings a server with reports on publishes (its runtime configuration's crashReports).
const UPLOADS=Object.freeze({enabled:true,maxBytes:65536,buildId:'test-build',screenshotEnabled:true,savedDataEnabled:true,maxScreenshotBytes:2097152,maxSavedDataBytes:8388608,maxRequestBytes:16777216});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let turn=0;turn<200;turn++){const value=check();if(value)return value;await settle();}assert.fail('it never came');}
const memoryStorage=()=>{const rows=new Map();return{rows,getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,String(value)),removeItem:key=>rows.delete(key)};};

function listeners(){
 const map=new Map();
 return{map,addEventListener(type,fn){if(!map.has(type))map.set(type,[]);map.get(type).push(fn);},removeEventListener(type,fn){const rows=map.get(type)??[],at=rows.indexOf(fn);if(at>=0)rows.splice(at,1);},
  fire(type,event={}){const e={type,target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...event};for(const fn of [...(map.get(type)??[])])fn(e);return e;}};
}
// The page: its command buttons (hidden, as index.html has them), the playpen's canvas after 120 updates and the game
// area, in a document whose elements do what the windows ask of them. The window's fetch is the server's and, with
// desktop, the installed game's own routes (the forwarder, the update settings).
function page({desktop=false,policy={},crashReports=UPLOADS,extra={}}={}){
 const asked=[],posts=[];
 const view={...listeners(),innerWidth:1280,innerHeight:800,devicePixelRatio:2,crossOriginIsolated:true,WebAssembly:{},navigator:{userAgent:'Test browser',platform:'Test platform'},
  CSSStyleSheet:class{replaceSync(text){this.text=text;}},AbortController,setTimeout:()=>1,clearTimeout(){},reloads:0,location:{origin:'https://game.example',reload(){view.reloads++;}},
  ...(desktop?{__REFRAMED_DESKTOP__:true}:{}),...extra,
  async fetch(url,options={}){
   asked.push([url,options]);
   if(url==='/api/runtime-config')return Response.json({hidden:[],disabled:[],...policy,buildId:'test-build',...(crashReports?{crashReports}:{})});
   if(url==='/api/crash-reports'&&options.method==='POST'){const body=JSON.parse(options.body);posts.push(body);return{status:201,json:async()=>({id:`20000101T000000.000000Z-${body.code}-${'a'.repeat(24)}`})};}
   if(url==='/api/crash-reports')return Response.json(crashReports);
   if(url==='/__desktop/reports/origin')return{ok:true,status:200};
   if(url==='/__desktop/update-settings')return Response.json({autoUpdate:true,server:'https://updates.example'});
   throw Error('An unexpected request: '+url);
  }};
 const doc={...listeners(),adoptedStyleSheets:[],defaultView:view,activeElement:null},ids=new Map();
 const element=tag=>({...listeners(),tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],parentElement:null,className:'',textContent:'',value:'',checked:false,disabled:false,hidden:false,readOnly:false,open:false,scrollTop:0,tabIndex:0,
  get isConnected(){return this===doc.body||Boolean(this.parentElement?.isConnected);},
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},removeAttribute(k){delete this.attributes[k];},
  append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}},appendChild(n){this.append(n);return n;},
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;this.removed=true;},
  contains(n){for(let x=n;x;x=x.parentElement)if(x===this)return true;return false;},
  matches(selector){return selector.split(',').some(part=>part===this.tag||part==='[data-ui-command]'&&this.dataset.uiCommand!==undefined);},
  closest(selector){for(let x=this;x;x=x.parentElement)if(x.matches?.(selector))return x;return null;},
  querySelectorAll(selector){const out=[],visit=n=>{for(const c of n.children){if(c.matches(selector))out.push(c);visit(c);}};visit(this);return out;},
  getBoundingClientRect(){return{left:0,top:0,right:0,bottom:0,width:0,height:0};},get offsetWidth(){return 0;},get offsetHeight(){return 0;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},click(){if(!this.disabled)this.fire('click',{target:this});},
  show(){this.open=true;},showModal(){this.open=true;this.modal=true;},close(){this.open=false;},getContext(){return{drawImage(){}};},setPointerCapture(){}});
 doc.createElement=element;doc.body=element('body');doc.documentElement=element('html');doc.getElementById=id=>ids.get(id)??null;
 const add=(id,tag='button')=>{const e=element(tag);e.id=id;e.hidden=true;ids.set(id,e);doc.body.append(e);return e;};
 const canvas=add('oddballz-playpen','canvas');canvas.hidden=false;canvas.dataset.updates='120';
 const online=add('oddballz-online'),bug=add('oddballz-report-bug'),area=element('div');doc.body.append(area);
 return{doc,view,area,online,bug,asked,posts};
}
const all=node=>[node,...node.children.flatMap(all)];
const find=(root,tag,text)=>all(root).find(n=>n.tag===tag&&n.textContent===text);
const field=(root,label)=>all(root).find(n=>n.tag==='input'&&n.getAttribute('aria-label')===label);
const shownDialogs=doc=>doc.body.children.filter(n=>n.tag==='dialog'&&n.open);
const press=element=>Promise.all((element.map.get('click')??[]).map(fn=>fn({type:'click',target:element,stopPropagation(){},preventDefault(){}})));
const change=element=>Promise.all((element.map.get('change')??[]).map(fn=>fn({type:'change',target:element})));
const options=f=>f.area.children.find(n=>n.dataset.browserOptions==='online');

test('the crash popup over a stopped playpen: Oddballz\'s report, its file, and Send through the page\'s own server once its settings are read',async()=>{
 const f=page(),downloads=[],measured=[];
 const reports=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area,phase:()=>'playing',now:()=>1000,download:file=>downloads.push(file),
  backup:async({maxBytes})=>{measured.push(maxBytes);return new Blob(['zip']);}});
 // What the player last did: a press on the game area and a menu command.
 f.area.fire('pointerdown',{clientX:40,clientY:30});
 const row=f.doc.createElement('button');row.dataset.uiCommand='61603';f.area.append(row);f.area.fire('click',{target:row});
 // The runtime configuration, read at mount: its build is the report's.
 await reports.configuration;
 const popup=reports.fail(Error('The playpen could not draw'),t('oddballz.playpenStopped',{reason:'The playpen could not draw'}));
 assert.deepEqual(shownDialogs(f.doc),[popup.dialog]);assert.equal(popup.dialog.modal,true);assert.ok(popup.reload,'Reload game');
 const text=popup.text.value;
 assert.match(text,/^Oddballz Reframed error report\nCode: RF-[0-9A-F]{8}\nGame: Oddballz\nTime: \d{4}-/);
 for(const line of ['Error: Error: The playpen could not draw','Phase: playing','Runtime: main','Build: test-build','Elapsed ms: 0','Tick: 120','Browser viewport: 1280 x 800','userAgent: Test browser',
  'platform: Test platform','pixelRatio: 2','crossOriginIsolated: true','wasm: true','Action: pointer ms=0 x=40 y=30','Action: command ms=0 command=61603'])assert.ok(text.split('\n').includes(line),line);
 assert.equal(all(popup.dialog).find(n=>n.tag==='p').textContent,'The playpen stopped. Reload the page to play again. The playpen could not draw');
 // The page's own server: Send and the boxes come once the runtime configuration is read; nothing is sent before Send.
 await settle();
 assert.equal(popup.send.hidden,false);const boxes=all(popup.dialog).filter(n=>n.tag==='input');assert.deepEqual(boxes.map(box=>box.checked),[false,false]);
 assert.deepEqual([f.posts,measured],[[],[]]);
 await press(popup.download);assert.match(downloads[0].name,/^oddballz-error-RF-[0-9A-F]{8}\.log$/);assert.equal(new TextDecoder().decode(downloads[0].bytes),text);
 // The saved game data box sends Oddballz's own backup ZIP, made when Send asks for it.
 boxes[1].checked=true;await press(popup.send);
 assert.deepEqual(measured,[8388608]);assert.equal(f.posts.length,1);
 assert.deepEqual(f.posts[0],{code:text.split('\n')[1].slice(6),report:text,attachments:{savedData:btoa('zip')}});
 assert.match(popup.status.textContent,/^Report sent\. Reference: \d{8}T\d{6}\.\d{6}Z-RF-[0-9A-F]{8}-a{24}$/);assert.equal(popup.send.disabled,true);
 await press(popup.reload);assert.equal(f.view.reloads,1);
 // The first failure is the one reported.
 assert.equal(reports.fail(Error('Another'),'Later'),null);assert.equal(shownDialogs(f.doc).length,1);
});

test('the calm window of an error the page went on after: an ERR report naming Oddballz, once for each kind, none over the crash popup',async()=>{
 const f=page(),reports=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area,phase:()=>'playing',now:()=>1000});
 await reports.configuration;
 assert.equal(reports.recovered(Error('A help picture did not rebuild'),'Help viewer'),true);
 const [calm]=shownDialogs(f.doc),text=all(calm).find(n=>n.tag==='textarea').value,code=text.split('\n')[1].slice(6);
 assert.equal(calm.dataset.recoveredError,'true');assert.equal(calm.modal,undefined,'not modal: the playpen keeps its input');
 assert.match(text,/^Oddballz Reframed recovered error report\nCode: ERR-[0-9A-F]{8}\nGame: Oddballz\nTime: [^\n]+\nKind: error the game recovered from; the game did not stop\nCaught: Help viewer\nError: Error: A help picture did not rebuild\n/);
 assert.equal(all(calm).find(n=>n.tag==='p').textContent,t('error.recovered',{code,message:'A help picture did not rebuild'}));
 await settle();assert.equal(find(calm,'button','Send report').hidden,false,'Send, as the page\'s server takes reports');
 assert.equal(reports.recovered(Error('A help picture did not rebuild'),'Help viewer'),false,'one at a time');
 reports.fail(Error('The playpen stopped'),'The playpen stopped.');
 assert.equal(calm.open,false,'the crash popup closes it');assert.equal(reports.recovered(Error('Another'),'page error'),false,'none after a failure');
});

test('Help > Report a Bug... while the playpen runs: the shared dialog with Oddballz\'s introduction, report and file',async()=>{
 const f=page(),downloads=[],changes=[];let phase='loading';
 const reports=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area,phase:()=>phase,now:()=>1000,download:file=>downloads.push(file),backup:async()=>new Blob(['zip'])});
 const rows=bindOddballzReportRows(f.doc,reports,{changed:()=>changes.push([f.online.hidden,f.bug.hidden])});
 assert.deepEqual([f.online.hidden,f.bug.hidden],[true,true],'nothing before the deployment\'s settings are read');
 await reports.configuration;assert.deepEqual(changes,[[false,true]],'Online Options at once, Report a Bug... only while the playpen runs');
 reports.reportBug();await settle();assert.equal(shownDialogs(f.doc).length,0,'no bug report before the playpen runs');
 phase='playing';rows.playing();assert.deepEqual(changes.at(-1),[false,false]);
 f.bug.click();const dialog=await until(()=>shownDialogs(f.doc).find(n=>n.dataset.bugReport==='true'));
 assert.equal(dialog.modal,true);assert.equal(all(dialog).find(n=>n.tag==='p').textContent,t('oddballz.bugReport.intro'));
 const happened=all(dialog).find(n=>n.dataset.bugAnswer==='happened'),report=all(dialog).find(n=>n.tag==='textarea'&&n.readOnly);
 happened.value='The egg rolled off the shelf.';happened.fire('input');
 assert.match(report.value,/^Oddballz Reframed bug report\nCode: BUG-[0-9A-F]{8}\nGame: Oddballz\nTime: [^\n]+\nKind: bug report written by the player; the game did not stop\n/);
 for(const line of ['What happened:','  The egg rolled off the shelf.','Phase: playing','Runtime: main','Tick: 120'])assert.ok(report.value.split('\n').includes(line),line);
 await until(()=>!find(dialog,'button','Send report').hidden);assert.deepEqual(f.posts,[],'nothing is sent before Send');
 await press(find(dialog,'button','Download report (.log)'));assert.match(downloads[0].name,/^oddballz-bug-BUG-[0-9A-F]{8}\.log$/);
 await press(find(dialog,'button','Send report'));assert.deepEqual(f.posts.map(body=>body.code),[report.value.split('\n')[1].slice(6)]);
 // A failure takes the dialog away: the crash popup is the page's last window.
 reports.fail(Error('The playpen stopped'),'The playpen stopped.');await settle();assert.equal(dialog.removed,true);
});

test('Options > Online Options...: the Crash and bug reports section and Disable Online without Rehome, kept in Oddballz\'s preferences',async()=>{
 const origin=memoryOrigin(),storage=oddballzPreferenceStorage({localStorage:origin.storage});
 const f=page(),reports=createOddballzReports(f.doc,{t,win:f.view,storage,area:f.area,phase:()=>'playing'});
 reports.openOnline();const panel=await until(()=>options(f));
 assert.equal(field(panel,'Allow Sending Reports').checked,true);assert.equal(field(panel,'Report Server').value,'https://game.example','the page\'s own origin by default');
 assert.equal(field(panel,'Enable Rehome'),undefined,'Oddballz has no rehoming');assert.equal(field(panel,'Update Server'),undefined,'no update settings in a browser');
 {const off=field(panel,'Disable Online');assert.equal(off.type,'checkbox');off.checked=true;await change(off);}await settle();assert.equal(field(panel,'Allow Sending Reports').checked,false);
 assert.deepEqual(origin.snapshot().keys,[['oddballz.petz-port.reports-enabled','false']],'Disable Online applies at once');
 for(const control of [field(panel,'Allow Sending Reports'),field(panel,'Report Server'),find(panel,'button','Reset')])assert.equal(control.disabled,true);
 const master=field(panel,'Disable Online');master.checked=false;await change(master);
 assert.equal(field(panel,'Report Server').disabled,false);
 field(panel,'Report Server').value='https://reports.example/';await change(field(panel,'Report Server'));await settle();
 master.checked=true;await change(master);
 assert.equal(find(panel,'button','OK'),undefined,'no OK: each change applies as it is made');await press(find(panel,'button','Close'));await settle();
 assert.equal(options(f),undefined,'Close closes the window');
 assert.deepEqual(origin.snapshot().keys,[['oddballz.petz-port.reports-enabled','false'],['oddballz.petz-port.reports-server','https://reports.example']]);
 // Oddballz's backups carry them as its other settings, and its reset clears them.
 for(const [key] of origin.snapshot().keys)assert.equal(oddballzSettingsKey(key),true,key);
 assert.deepEqual(oddballzSettingsBackupStore(createBackupSettingsStore,{storage:origin.storage}).loadEntries(),origin.snapshot().keys);
 // A report window opened now offers no Send and asks no server.
 const asked=f.asked.length,popup=reports.fail(Error('The playpen stopped'),'The playpen stopped.');
 assert.equal(popup.send.hidden,true);assert.equal(all(popup.dialog).filter(n=>n.tag==='input').length,0);assert.equal(f.asked.length,asked);
 await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage});
 assert.deepEqual(origin.snapshot().keys,[]);
 const again=createBrowserReportSetting({storage,defaultServer:'https://game.example'});assert.deepEqual([again.enabled,again.serverUrl],[true,'https://game.example']);
});

test('the installed game: Online Options adds its update settings, and Send report reaches the public site through the forwarder',async()=>{
 const f=page({desktop:true}),reports=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area,phase:()=>'playing',now:()=>1000});
 reports.openOnline();const panel=await until(()=>options(f)&&field(options(f),'Update Server')&&options(f));
 await until(()=>field(panel,'Update Server').value);
 assert.deepEqual([field(panel,'Check For Updates Automatically').checked,field(panel,'Update Server').value],[true,'https://updates.example']);
 assert.equal(field(panel,'Report Server').value,PUBLIC_REHOME_ORIGIN,'the public site by default');assert.equal(field(panel,'Enable Rehome'),undefined);
 assert.equal(field(panel,'Disable Online').type,'checkbox');await press(find(panel,'button','Close'));
 const popup=reports.fail(Error('The playpen stopped'),'The playpen stopped.');
 assert.equal(popup.status.textContent,t('error.reportServerAsking',{server:PUBLIC_REHOME_ORIGIN}));assert.equal(popup.send.hidden,true);
 await until(()=>!popup.send.hidden);assert.equal(popup.status.textContent,'');
 await press(popup.send);
 const reached=f.asked.filter(([url])=>!['/api/runtime-config','/__desktop/update-settings'].includes(url)).map(([url,options])=>[url,options.method??'GET',options.headers?.['X-Reframed-Report-Origin']??null]);
 assert.deepEqual(reached,[['/__desktop/reports/origin','POST',null],['/api/crash-reports','GET',PUBLIC_REHOME_ORIGIN],['/api/crash-reports','POST',PUBLIC_REHOME_ORIGIN]]);
 assert.equal(JSON.parse(f.asked.find(([url])=>url==='/__desktop/reports/origin')[1].body).origin,PUBLIC_REHOME_ORIGIN);assert.equal(f.posts.length,1);
});

test('the deployment keys of the two rows are Petz 5\'s: a hidden key takes a row away, a disabled one greys it',async()=>{
 assert.deepEqual([...ODDBALLZ_ONLINE_KEYS],['menu.options','menu.options.online_options','menu.online','menu.online.online_options','command.61210']);
 assert.deepEqual([...ODDBALLZ_REPORT_BUG_KEYS],['menu.help.report_a_bug','command.61312']);
 for(const [policy,online,bug] of [[{},[false,false],[false,false]],[{hidden:['command.61312']},[false,false],[true,true]],[{disabled:['menu.help.report_a_bug']},[false,false],[false,true]],
  [{hidden:['menu.online']},[true,true],[false,false]],[{disabled:['menu.options.online_options']},[false,true],[false,false]],[{hidden:['menu.options']},[true,true],[false,false]]]){
  const f=page({policy}),reports=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area,phase:()=>'playing',backup:async()=>new Blob(['zip'])});
  bindOddballzReportRows(f.doc,reports).playing();await reports.configuration;
  assert.deepEqual([[f.online.hidden,f.online.disabled],[f.bug.hidden,f.bug.disabled]],[online,bug],JSON.stringify(policy));
  f.online.click();f.bug.click();
  assert.equal(Boolean(options(f)),!online[0]&&!online[1],'Online Options opens only from a row that can be used');
  // Report a Bug... likewise (its dialog's module loads at the first opening).
  if(!bug[0]&&!bug[1])await until(()=>shownDialogs(f.doc).length===1);else{await settle();assert.equal(shownDialogs(f.doc).length,0,JSON.stringify(policy));}
 }
 // Settings that cannot be read leave both rows away.
 const f=page();f.view.fetch=async()=>({ok:false,status:500});
 const none=createOddballzReports(f.doc,{t,win:f.view,storage:memoryStorage(),area:f.area});
 bindOddballzReportRows(f.doc,none).playing();await none.configuration;
 assert.deepEqual([f.online.hidden,f.bug.hidden],[true,true]);
});

test('the saved game data a report carries is the ZIP of File > Back Up..., of what this browser stores',async()=>{
 const origin=localFilesOrigin();origin.storage.setItem('oddballz.game-speed','double');
 const f=page({extra:{indexedDB:origin.indexedDB,localStorage:origin.storage}});
 const reports=createOddballzReports(f.doc,{t,win:f.view,storage:oddballzPreferenceStorage(f.view),area:f.area,phase:()=>'playing'});
 const popup=reports.fail(Error('The playpen stopped'),'The playpen stopped.');await until(()=>!popup.send.hidden);
 all(popup.dialog).filter(n=>n.tag==='input')[1].checked=true;await press(popup.send);
 assert.equal(f.posts.length,1,popup.status.textContent);
 const zip=Uint8Array.from(atob(f.posts[0].attachments.savedData),c=>c.charCodeAt(0)),members=unzipSync(zip);
 assert.equal(JSON.parse(new TextDecoder().decode(members['backup.json'])).format,'oddballz-player-backup');
 assert.ok(members['Oddballz/Settings/storage.json'],'with the settings it carries');
});

test('a start that fails before the page is up opens the crash popup with Oddballz\'s report and its Send',async()=>{
 const f=page(),said=[],error=console.error;console.error=(...args)=>said.push(args);
 const reason=Error('the menu bar has no File menu');
 try{showOddballzStartFailure(f.doc,reason,{t,win:f.view});}finally{console.error=error;}
 assert.deepEqual(said,[[reason]],'the console has it too');
 const [popup]=shownDialogs(f.doc),text=all(popup).find(n=>n.tag==='textarea').value;
 assert.match(text,/^Oddballz Reframed error report\nCode: RF-[0-9A-F]{8}\nGame: Oddballz\n/);assert.ok(text.split('\n').includes('Phase: starting'));
 assert.equal(all(popup).find(n=>n.tag==='p').textContent,t('oddballz.playpenError')+' the menu bar has no File menu');
 await until(()=>!find(popup,'button','Send report').hidden);
});
