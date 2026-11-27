// Petz 5's report of an error the game recovered from (web/petz/browser-recovered-error-report.js): each window is the
// crash window's calm form made for its report (code ERR-), with Copy, Download and Send acting on that report, and the
// shared rules decide when one opens (tests/shared/browser-recovered-errors.test.mjs). The page's wiring: the source
// checks at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserRecoveredErrorReporter} from '../../web/petz/browser-recovered-error-report.js';

function dom(){
 const doc={adoptedStyleSheets:[],activeElement:null,defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}},navigator:{}},querySelector:()=>null};
 doc.createElement=tag=>({tag,style:{},dataset:{},children:[],listeners:{},attributes:{},open:false,checked:false,disabled:false,hidden:false,parentNode:null,
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},
  append(...children){for(const child of children){child.parentNode=this;this.children.push(child);}},
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},
  click(){return Promise.all((this.listeners.click??[]).map(fn=>fn({preventDefault(){},stopPropagation(){}})));},
  show(){this.open=true;},showModal(){this.open=true;this.modal=true;},close(){this.open=false;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},
  remove(){this.removed=true;if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}},
  contains(node){for(let n=node;n;n=n.parentNode)if(n===this)return true;return false;}});
 doc.body=doc.createElement('body');return doc;
}
const all=node=>[node,...node.children.flatMap(all)];
const button=(dialog,text)=>all(dialog).find(n=>n.tag==='button'&&n.textContent===text);
const shown=doc=>doc.body.children.filter(n=>n.tag==='dialog'&&n.open);

function fixture({configuration={enabled:true,maxBytes:65536,screenshotEnabled:true,savedDataEnabled:true},crashed=()=>false}={}){
 const doc=dom(),downloads=[],posts=[],evidence={captured:0,disposed:0,prepared:[]};
 const reporter=createBrowserRecoveredErrorReporter({document:doc,t:(key,values)=>values?key+' '+JSON.stringify(values):key,configuration,area:{},crashed,
  context:()=>({phase:'playing',runtime:'worker',now:new Date('2000-01-01T00:00:00Z')}),download:file=>downloads.push(file),
  attachments:()=>({capture(){evidence.captured++;return{available:true};},prepare:async selected=>{evidence.prepared.push(selected);return{};},dispose(){evidence.disposed++;}}),
  fetch:async(_url,options)=>{const body=JSON.parse(options.body);posts.push(body);return{status:201,json:async()=>({id:'receipt-'+posts.length})};},setTimeout:()=>1,clearTimeout(){},AbortController:globalThis.AbortController});
 return{doc,reporter,downloads,posts,evidence};
}

test('a recovered error opens a calm window with its own ERR report, its message and a picture of that moment',()=>{
 const f=fixture();assert.equal(f.reporter.report(Error('The list could not be read'),'Local Files window'),true);
 const [dialog]=shown(f.doc);assert.ok(dialog);assert.equal(dialog.dataset.recoveredError,'true');assert.equal(dialog.modal,undefined,'not modal');
 const text=all(dialog).find(n=>n.tag==='textarea').value;
 assert.match(text,/^Petz 5 Reframed recovered error report\nCode: ERR-[0-9A-F]{8}\nTime: 2000-01-01T00:00:00\.000Z\nKind: error the game recovered from; the game did not stop\nCaught: Local Files window\nError: Error: The list could not be read\n/);
 const code=text.split('\n')[1].slice(6),message=all(dialog).find(n=>n.tag==='p');
 assert.equal(message.textContent,'error.recovered '+JSON.stringify({code,message:'The list could not be read'}));
 assert.equal(f.evidence.captured,1);
});

test('Copy, Download and Send act on that report; Send is only where the server takes reports',async()=>{
 const f=fixture();f.reporter.report(Error('first failure'),'Mods window');
 const [dialog]=shown(f.doc),text=all(dialog).find(n=>n.tag==='textarea').value,code=text.split('\n')[1].slice(6);
 await button(dialog,'error.download').click();assert.deepEqual(f.downloads.map(file=>[file.name,new TextDecoder().decode(file.bytes)]),[[`petz-error-${code}.log`,text]]);
 const boxes=all(dialog).filter(n=>n.tag==='input');boxes[0].checked=true;
 const send=button(dialog,'error.send');assert.equal(send.hidden,false);await send.click();
 assert.deepEqual(f.posts,[{code,report:text}]);assert.deepEqual(f.evidence.prepared,[{screenshot:true,savedData:false}]);assert.equal(send.disabled,true,'a sent report is not sent again');
 // Copy without a clipboard selects the text for the player's own copy.
 await button(dialog,'error.copy').click();assert.equal(all(dialog).find(n=>n.tag==='details').open,true);assert.equal(f.doc.activeElement,all(dialog).find(n=>n.tag==='textarea'));
 const off=fixture({configuration:{enabled:false}});off.reporter.report(Error('x'),'w');const [plain]=shown(off.doc);
 assert.equal(button(plain,'error.send').hidden,true);assert.equal(all(plain).filter(n=>n.tag==='input').length,0);assert.equal(off.evidence.captured,0);
});

test('the X closes the window and lets its picture go; the next kind of error gets a window of its own',async()=>{
 const f=fixture();f.reporter.report(Error('one'),'w');const [first]=shown(f.doc);
 await button(first,'error.send').click();assert.equal(button(first,'error.send').disabled,true);
 for(const fn of all(first).find(n=>n.className==='nd-close').listeners.click)fn();
 assert.deepEqual([first.open,first.removed,f.evidence.disposed],[false,true,1]);assert.equal(shown(f.doc).length,0);
 assert.equal(f.reporter.report(Error('two'),'w'),true);const [second]=shown(f.doc);assert.notEqual(second,first);
 assert.equal(button(second,'error.send').disabled,false,'its own Send');
 f.reporter.close();assert.equal(shown(f.doc).length,0);assert.equal(f.evidence.disposed,2);
});

test('nothing opens once the page has failed',()=>{
 let failed=true;const f=fixture({crashed:()=>failed});assert.equal(f.reporter.report(Error('late'),'w'),false);assert.equal(shown(f.doc).length,0);
 failed=false;assert.equal(f.reporter.report(Error('later'),'w'),true);
});

test('the page sends the errors it recovered from to the reporter and closes its window when it fails',()=>{
 const page=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8');
 assert.ok(page.includes("const recoveredErrors=createBrowserRecoveredErrorReporter({document:doc,t,configuration:uiConfiguration.crashReports,area:workspace,context:()=>reportContext(phase),crashed:()=>phase==='failed',"));
 const failure=page.split(' function failed(reason){')[1].split('\n function ')[0];
 assert.ok(failure.includes("if(phase==='failed')return;recoveredErrors.close();"));
 // An uncaught error stops a game that plays and is recovered from otherwise; an error event without an error opens nothing.
 assert.ok(page.includes("if(phase==='playing')runtimeFailed(reason);else if(event.error!=null)recoveredErrors.report(reason,'page error');"));
 assert.ok(page.includes("if(phase==='playing')runtimeFailed(event.reason);else recoveredErrors.report(event.reason,'unhandled rejection');"));
 for(const where of ['Mods window','Picture Gallery window','Local Files window','touch bar arrow','save on leaving the page','Local Files at the start'])assert.ok(page.includes(`recovered(reason,'${where}')`)||page.includes(`recovered(error,'${where}')`),where);
});
