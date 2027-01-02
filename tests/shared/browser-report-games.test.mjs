// The report code both games share (web/shared: browser-error-report.js, browser-report-server.js,
// browser-report-attachments.js, browser-recovered-error-report.js, browser-bug-report-dialog.js), with each game's
// part: Petz 5's reports as before, Oddballz's naming their game in the first line, on a line after the code and in
// their file names. Petz 5's own windows: tests/petz/browser-error-report.test.mjs and the tests beside it. Oddballz's
// page: tests/oddballz/oddballz-reports.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserErrorReport,bindBrowserErrorReportUpload,BROWSER_REPORT_GAMES,BROWSER_REPORT_KINDS} from '../../web/shared/browser-error-report.js';
import {createBrowserReportServer,browserReportServerOf} from '../../web/shared/browser-report-server.js';
import {createBrowserReportAttachments} from '../../web/shared/browser-report-attachments.js';
import {openBrowserReportWindow,createBrowserRecoveredErrorReporter} from '../../web/shared/browser-recovered-error-report.js';
import {createBrowserBugReportDialog} from '../../web/shared/browser-bug-report-dialog.js';
import {createBrowserReportSetting,REPORTS_KEY} from '../../web/shared/browser-online-options.js';

const failure=()=>({name:'Error',message:'The playpen could not draw',stack:'Error: The playpen could not draw\n    at draw (http://127.0.0.1:8000/oddballz/playpen.js:12:3)'});
const NOW=new Date('2000-01-01T00:00:00Z');
const UPLOADS=Object.freeze({enabled:true,maxBytes:65536,maxRequestBytes:16777216,screenshotEnabled:true,savedDataEnabled:true,maxScreenshotBytes:2097152,maxSavedDataBytes:8388608});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const t=(key,values)=>values?key+' '+JSON.stringify(values):key;

test('each game names itself in its reports: the first line, Oddballz\'s and Babyz\'s Game line after the code, the same codes',()=>{
 assert.deepEqual(Object.keys(BROWSER_REPORT_GAMES),['petz','oddballz','babyz']);
 assert.deepEqual([BROWSER_REPORT_GAMES.petz.file,BROWSER_REPORT_GAMES.petz.line,BROWSER_REPORT_GAMES.oddballz.file,BROWSER_REPORT_GAMES.oddballz.line,BROWSER_REPORT_GAMES.babyz.file,BROWSER_REPORT_GAMES.babyz.line],['petz',null,'oddballz','Game: Oddballz','babyz','Game: Babyz']);
 assert.equal(BROWSER_REPORT_KINDS,BROWSER_REPORT_GAMES.petz.kinds,'the kinds as they were are Petz 5\'s');
 assert.deepEqual(JSON.parse(JSON.stringify(BROWSER_REPORT_GAMES.oddballz.kinds)),{crash:{prefix:'RF',title:'Oddballz Reframed error report'},bug:{prefix:'BUG',title:'Oddballz Reframed bug report'},recovered:{prefix:'ERR',title:'Oddballz Reframed recovered error report'}});
 assert.deepEqual(JSON.parse(JSON.stringify(BROWSER_REPORT_GAMES.babyz.kinds)),{crash:{prefix:'RF',title:'Babyz Reframed error report'},bug:{prefix:'BUG',title:'Babyz Reframed bug report'},recovered:{prefix:'ERR',title:'Babyz Reframed recovered error report'}});
 const petz=createBrowserErrorReport(failure(),{now:NOW}),odd=createBrowserErrorReport(failure(),{game:'oddballz',now:NOW}),babyz=createBrowserErrorReport(failure(),{game:'babyz',now:NOW});
 assert.ok(petz.text.startsWith(`Petz Reframed error report\nCode: ${petz.code}\nTime: 2000-01-01T00:00:00.000Z\nError: `),petz.text);
 assert.ok(odd.text.startsWith(`Oddballz Reframed error report\nCode: ${odd.code}\nGame: Oddballz\nTime: 2000-01-01T00:00:00.000Z\nError: `),odd.text);
 assert.ok(babyz.text.startsWith(`Babyz Reframed error report\nCode: ${babyz.code}\nGame: Babyz\nTime: 2000-01-01T00:00:00.000Z\nError: `),babyz.text);
 assert.equal(odd.code,petz.code,'the code names the failure, whichever game reports it');assert.equal(babyz.code,petz.code);assert.equal(odd.kind,'crash');
 assert.ok(!petz.text.includes('Game:'),'Petz 5\'s report has no Game line');
 const bug=createBrowserErrorReport(null,{game:'oddballz',kind:'bug',bug:{happened:'The egg rolled off the shelf.'},now:NOW});
 assert.match(bug.code,/^BUG-[0-9A-F]{8}$/);
 assert.ok(bug.text.startsWith(`Oddballz Reframed bug report\nCode: ${bug.code}\nGame: Oddballz\nTime: 2000-01-01T00:00:00.000Z\nKind: bug report written by the player; the game did not stop\n`),bug.text);
 assert.ok(bug.text.includes('\nWhat happened:\n  The egg rolled off the shelf.\n'));assert.ok(!bug.text.includes('\nRoom:'),'no scene, no Room line');
 const recovered=createBrowserErrorReport(failure(),{game:'oddballz',kind:'recovered',caught:'page error',now:NOW});
 assert.ok(recovered.text.startsWith(`Oddballz Reframed recovered error report\nCode: ${recovered.code}\nGame: Oddballz\nTime: 2000-01-01T00:00:00.000Z\nKind: error the game recovered from; the game did not stop\nCaught: page error\nError: Error: The playpen could not draw\n`),recovered.text);
 assert.equal(recovered.code.slice(4),odd.code.slice(3));
 for(const game of ['unknown','toString',''])assert.throws(()=>createBrowserErrorReport(null,{game}),/Unknown report game/);
 assert.throws(()=>createBrowserErrorReport(null,{game:'oddballz',kind:'unknown'}),/Unknown report kind/);
});

test('Send takes a report of either game, and refuses a code and first line that are not one kind of one game',async()=>{
 const setup=report=>{const button={hidden:false,disabled:false,addEventListener(type,fn){this[type]=fn;}},status={},posts=[];
  bindBrowserErrorReportUpload({button,status,t,configuration:{enabled:true,maxBytes:65536},getReport:()=>report,fetch:async(_url,options)=>{posts.push(JSON.parse(options.body));return{status:201,json:async()=>({id:'receipt-'+posts.length})};},setTimeout:()=>1,clearTimeout(){}});
  return{button,status,posts};};
 for(const kind of ['crash','bug','recovered'])for(const game of ['petz','oddballz','babyz']){
  const report=createBrowserErrorReport(failure(),{game,kind,bug:{happened:'x'},now:NOW}),f=setup(report);
  await f.button.click();assert.deepEqual(f.posts,[{code:report.code,report:report.text}],game+' '+kind);
 }
 for(const forged of [{code:'RF-1234ABCD',text:'Oddballz Reframed bug report\nCode: RF-1234ABCD\n'},{code:'BUG-1234ABCD',text:'Oddballz Reframed error report\nCode: BUG-1234ABCD\n'},
  {code:'ERR-1234ABCD',text:'Oddballz error report\nCode: ERR-1234ABCD\n'},{code:'ODD-1234ABCD',text:'Oddballz Reframed error report\nCode: ODD-1234ABCD\n'}]){
  const f=setup(forged);await f.button.click();assert.deepEqual(f.posts,[],forged.text);assert.equal(f.status.textContent,'error.sendRejected');
 }
});

// Oddballz reads its runtime configuration after its page is made: the page's own server is then a promise of its
// settings, given to each window once it is read.
test('the page\'s own server may be a promise of its settings: given once read, none where it cannot be read',async()=>{
 const setting=(stored={})=>createBrowserReportSetting({storage:{getItem:key=>stored[key]??null,setItem(){},removeItem(){}},defaultServer:'https://game.example'});
 const fetch=async()=>({status:201}),nothing=()=>assert.fail('no other server is asked');
 // Each promise is made when its case runs: a rejected one made earlier would be unhandled while the others are awaited.
 for(const [settings,expected] of [[()=>Promise.resolve(UPLOADS),UPLOADS],[()=>Promise.resolve(undefined),null],[()=>Promise.reject(Error('no settings')),null]]){
  const taken=[];createBrowserReportServer({setting:setting(),configuration:settings(),fetch,t,transport:nothing}).lookup(target=>taken.push(target));
  assert.deepEqual(taken,[],'not before the settings are read');await settle();
  assert.equal(taken.length,1);assert.equal(taken[0].configuration,expected);assert.equal(taken[0].fetch,fetch);
 }
 // Switched off, nothing waits for the settings.
 const off=[];createBrowserReportServer({setting:setting({[REPORTS_KEY]:'false'}),configuration:new Promise(()=>{}),fetch,t,transport:nothing}).lookup(target=>off.push(target));
 assert.equal(off.length,1);assert.equal(off[0].off,true);
});

test('the shared attachments take the game\'s own saved data when Send asks for it, and refuse saved data where the game gives none',async()=>{
 const asked=[],zip=new Blob([Uint8Array.of(80,75,5,6)]);
 const api=createBrowserReportAttachments({configuration:{savedDataEnabled:true,maxSavedDataBytes:99},backup:async options=>{asked.push(options.maxBytes);return zip;}});
 assert.deepEqual(await api.prepare(),{});assert.deepEqual(asked,[],'nothing is made unasked');
 assert.deepEqual(await api.prepare({savedData:true}),{savedData:btoa(String.fromCharCode(80,75,5,6))});assert.deepEqual(asked,[99]);
 const large=createBrowserReportAttachments({configuration:{savedDataEnabled:true,maxSavedDataBytes:3},backup:async()=>zip});
 await assert.rejects(large.prepare({savedData:true}),/The saved game ZIP is 4 bytes\. The attachment size limit is 3 bytes\./);
 for(const configuration of [{savedDataEnabled:true},{savedDataEnabled:false}])await assert.rejects(createBrowserReportAttachments({configuration,...(configuration.savedDataEnabled?{}:{backup:async()=>zip})}).prepare({savedData:true}),/Saved game attachments are disabled\./);
});

// A document with what the windows use: elements with listeners, show() and showModal(), focus and containment.
function listeners(){
 const map=new Map();
 return{map,addEventListener(type,fn){if(!map.has(type))map.set(type,[]);map.get(type).push(fn);},removeEventListener(type,fn){const rows=map.get(type)??[],at=rows.indexOf(fn);if(at>=0)rows.splice(at,1);},
  fire(type,event={}){const e={type,target:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...event};for(const fn of [...(map.get(type)??[])])fn(e);return e;}};
}
function dom(){
 const view={...listeners(),innerWidth:1200,innerHeight:900,CSSStyleSheet:class{replaceSync(text){this.text=text;}},navigator:{},AbortController,location:{reload(){view.reloads=(view.reloads??0)+1;}}};
 const doc={adoptedStyleSheets:[],defaultView:view,activeElement:null};
 doc.createElement=tag=>({...listeners(),tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],parentElement:null,className:'',textContent:'',value:'',checked:false,disabled:false,hidden:false,readOnly:false,open:false,scrollTop:0,isConnected:true,
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},removeAttribute(k){delete this.attributes[k];},
  append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}},appendChild(n){this.append(n);return n;},
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;this.removed=true;},
  contains(n){for(let x=n;x;x=x.parentElement)if(x===this)return true;return false;},matches(selector){return selector.split(',').includes(this.tag);},
  getBoundingClientRect(){return{left:0,top:0,right:0,bottom:0,width:0,height:0};},get offsetWidth(){return 0;},get offsetHeight(){return 0;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},show(){this.open=true;},showModal(){this.open=true;this.modal=true;},close(){this.open=false;},
  getContext(){return{drawImage(){}};},setPointerCapture(){}});
 doc.body=doc.createElement('body');doc.documentElement=doc.createElement('html');return doc;
}
const all=node=>[node,...node.children.flatMap(all)];
const click=element=>Promise.all((element.map.get('click')??[]).map(fn=>fn({type:'click',target:element,stopPropagation(){},preventDefault(){}})));
const receipt=body=>'20000101T000000.000000Z-'+JSON.parse(body).code+'-'+'a'.repeat(24);

test('Oddballz\'s crash popup: its report, Reload game, Download named for the game, and Send for that report',async()=>{
 const doc=dom(),downloads=[],posts=[],report=createBrowserErrorReport(failure(),{game:'oddballz',now:NOW});
 const fetch=async(url,options)=>{posts.push({url,body:JSON.parse(options.body)});return{status:201,json:async()=>({id:receipt(options.body)})};};
 const popup=openBrowserReportWindow({document:doc,t,report,description:'The playpen stopped.',game:'oddballz',reports:browserReportServerOf(UPLOADS,fetch),area:doc.createElement('div'),download:file=>downloads.push(file),setTimeout:()=>1,clearTimeout(){}});
 assert.equal(popup.dialog.open,true);assert.equal(popup.dialog.modal,true,'the crash form is modal');assert.ok(popup.reload,'with Reload game');assert.equal(popup.close,null);
 assert.equal(popup.text.value,report.text);assert.equal(all(popup.dialog).find(n=>n.tag==='p').textContent,'The playpen stopped.');
 assert.equal(popup.send.hidden,false);assert.deepEqual(all(popup.dialog).filter(n=>n.tag==='input').map(n=>n.checked),[false,false],'both attachment boxes, unticked');
 await click(popup.download);assert.equal(downloads[0].name,`oddballz-error-${report.code}.log`);assert.equal(new TextDecoder().decode(downloads[0].bytes),report.text);
 assert.deepEqual(posts,[],'nothing is sent before Send');
 await click(popup.send);assert.deepEqual(posts,[{url:'/api/crash-reports',body:{code:report.code,report:report.text}}]);assert.equal(popup.send.disabled,true);
 await click(popup.reload);assert.equal(doc.defaultView.reloads,1);
});

test('the calm window of Oddballz: an ERR report that names the game, its file named for it',async()=>{
 const doc=dom(),downloads=[],made=[];
 const reporter=createBrowserRecoveredErrorReporter({document:doc,t,game:'oddballz',configuration:{enabled:true,maxBytes:65536,screenshotEnabled:true},area:doc.createElement('div'),context:()=>({phase:'playing',runtime:'main',now:NOW}),download:file=>downloads.push(file),
  attachments:settings=>{made.push(settings);return{capture(){return{available:false};},prepare:async()=>({}),dispose(){}};},fetch:async()=>assert.fail('nothing is sent'),setTimeout:()=>1,clearTimeout(){}});
 assert.equal(reporter.report(failure(),'page error'),true);
 const [dialog]=doc.body.children,text=all(dialog).find(n=>n.tag==='textarea').value,code=text.split('\n')[1].slice(6);
 assert.equal(dialog.dataset.recoveredError,'true');assert.equal(dialog.modal,undefined,'not modal');
 assert.match(text,/^Oddballz Reframed recovered error report\nCode: ERR-[0-9A-F]{8}\nGame: Oddballz\nTime: 2000-01-01T00:00:00\.000Z\nKind: error the game recovered from; the game did not stop\nCaught: page error\n/);
 assert.equal(all(dialog).find(n=>n.tag==='p').textContent,'error.recovered '+JSON.stringify({code,message:'The playpen could not draw'}));
 assert.deepEqual(made,[{enabled:true,maxBytes:65536,screenshotEnabled:true}],'the game\'s attachments owner, for that server\'s settings');
 await click(all(dialog).find(n=>n.tag==='button'&&n.textContent==='error.download'));assert.equal(downloads[0].name,`oddballz-error-${code}.log`);
 // A reporter that names no game is Petz 5's, as before.
 const other=dom(),petz=createBrowserRecoveredErrorReporter({document:other,t,context:()=>({now:NOW}),download:file=>downloads.push(file)});
 assert.equal(petz.report(failure(),'Mods window'),true);
 const [own]=other.body.children,ownText=all(own).find(n=>n.tag==='textarea').value;
 assert.match(ownText,/^Petz Reframed recovered error report\nCode: ERR-[0-9A-F]{8}\nTime: /);
 await click(all(own).find(n=>n.tag==='button'&&n.textContent==='error.download'));assert.match(downloads[1].name,/^petz-error-ERR-[0-9A-F]{8}\.log$/);
});

test('Report a Bug... of Oddballz: its own introduction, its report naming the game, and its file; Petz 5\'s is unchanged',async()=>{
 const context={phase:'playing',runtime:'main',snapshot:{tick:120},now:NOW};
 for(const [options,intro,title,file] of [[{game:'oddballz',intro:'oddballz.bugReport.intro'},'oddballz.bugReport.intro','Oddballz Reframed bug report','oddballz-bug-'],[{},'bugReport.intro','Petz Reframed bug report','petz-bug-']]){
  const doc=dom(),downloads=[],api=createBrowserBugReportDialog({document:doc,i18n:{t},...options,download:file=>downloads.push(file)}),s=api.open(context);
  assert.equal(all(s.dialog).find(n=>n.tag==='p').textContent,intro);
  s.happened.value='The egg rolled off the shelf.';s.happened.fire('input');
  assert.ok(s.text.value.startsWith(`${title}\nCode: BUG-`),s.text.value);
  assert.equal(s.text.value.split('\n')[2]==='Game: Oddballz',title.startsWith('Oddballz'));assert.ok(s.text.value.split('\n').includes('Tick: 120'));
  await click(s.download);assert.match(downloads[0].name,new RegExp(`^${file}BUG-[0-9A-F]{8}\\.log$`));
  api.close();
 }
});
