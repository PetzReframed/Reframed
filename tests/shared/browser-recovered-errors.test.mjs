// The calm report window for an error the game recovered from (port addition): the crash window's calm form
// (web/shared/browser-crash-dialog.js, calm) and its rules (web/shared/browser-recovered-errors.js), shared by both games.
// The crash form itself: tests/petz/browser-crash-dialog.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCrashDialog} from '../../web/shared/browser-crash-dialog.js';
import {createBrowserRecoveredErrors,browserRecoveredErrorKind,BROWSER_RECOVERED_ERROR_IGNORED} from '../../web/shared/browser-recovered-errors.js';

// A document with what the window uses: elements with several listeners per event, show() and showModal(), focus and
// containment. fire(type, fields) runs an element's listeners with an event that records preventDefault and stopPropagation.
function dom(){
 const doc={adoptedStyleSheets:[],activeElement:null,defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}}},querySelector:()=>null};
 doc.createElement=tag=>({tag,style:{},dataset:{},children:[],listeners:{},attributes:{},open:false,checked:false,disabled:false,hidden:false,parentNode:null,
  setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},
  append(...children){for(const child of children){child.parentNode=this;this.children.push(child);}},
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},
  fire(type,fields={}){const event={defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...fields};for(const fn of this.listeners[type]??[])fn(event);return event;},
  show(){this.open=true;},showModal(){this.open=true;this.modal=true;},close(){this.open=false;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},
  remove(){this.removed=true;if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}},
  contains(node){for(let n=node;n;n=n.parentNode)if(n===this)return true;return false;}});
 doc.body=doc.createElement('body');return doc;
}
const all=node=>[node,...node.children.flatMap(all)];
const calm=(doc=dom(),options={})=>createBrowserCrashDialog({document:doc,t:k=>k,calm:true,...options});

test('the calm form has the report choices without Reload, a caption X, and opens without being modal or taking the keyboard',()=>{
 const doc=dom(),game=doc.createElement('canvas');doc.body.append(game);game.focus();
 const m=calm(doc,{configuration:{enabled:true,screenshotEnabled:true,savedDataEnabled:true}});
 assert.equal(m.dialog.className,'petz-crash-dialog petz-crash-calm nd-window nd-frame3');assert.equal(m.dialog.dataset.recoveredError,'true');
 assert.equal(m.dialog.attributes['aria-label'],'aria.errorPanel');assert.equal(m.dialog.attributes['aria-modal'],undefined);assert.equal(m.dialog.attributes.closedby,undefined);
 const caption=m.dialog.children[0];assert.equal(caption.className,'nd-caption nd-has-close');assert.equal(caption.textContent,'error.recovered.title');
 assert.equal(caption.children[0],m.closer);assert.deepEqual([m.closer.className,m.closer.type,m.closer.tabIndex,m.closer.attributes['aria-label']],['nd-close','button',-1,'dialog.closeWindow']);
 assert.equal(m.reload,null,'no Reload: the game goes on');
 assert.deepEqual(all(m.dialog).filter(n=>n.tag==='button'&&n!==m.closer).map(n=>n.textContent),['error.copy','error.download','error.send'],'no Close button either: the X closes it');
 assert.equal(all(m.dialog).filter(n=>n.tag==='input').length,2,'the screenshot and saved-data boxes, as the crash window has them');
 m.show({text:'the report'},'the game went on');
 assert.equal(m.dialog.open,true);assert.equal(m.dialog.modal,undefined,'shown, not modal');assert.ok(doc.body.children.includes(m.dialog));
 assert.equal(doc.activeElement,game,'the game keeps the keyboard');assert.equal(m.text.value,'the report');assert.deepEqual(m.selections(),{screenshot:false,savedData:false});
});

test('the X and Escape close it once and remove it; keys and presses inside it stay in it',()=>{
 let closed=0;const m=calm(dom(),{onClose:()=>closed++});m.show({text:'r'},'d');
 const typed=m.dialog.fire('keydown',{key:'a'});assert.equal(typed.stopped,true);assert.equal(typed.defaultPrevented,false);assert.equal(m.dialog.open,true);
 for(const type of ['keyup','keypress','pointerdown','pointerup','pointermove','mousedown','click','dblclick','contextmenu','wheel'])assert.equal(m.dialog.fire(type).stopped,true,type);
 const escape=m.dialog.fire('keydown',{key:'Escape'});assert.equal(escape.defaultPrevented,true);
 assert.deepEqual([m.dialog.open,m.dialog.removed,closed],[false,true,1]);
 m.close();m.dialog.fire('keydown',{key:'Escape'});assert.equal(closed,1,'closed once');
 m.open();assert.equal(m.dialog.open,false,'a closed calm window does not open again');
 const x=calm();x.show({text:'r'},'d');for(const fn of x.closer.listeners.click)fn();assert.deepEqual([x.dialog.open,x.dialog.removed],[false,true]);
 const composing=calm();composing.show({text:'r'},'d');composing.dialog.fire('keydown',{key:'Escape',isComposing:true});assert.equal(composing.dialog.open,true,'Escape that ends a composition is the text field\'s');
 const cancelled=calm();cancelled.show({text:'r'},'d');assert.equal(cancelled.dialog.fire('cancel').defaultPrevented,true);assert.equal(cancelled.dialog.open,false,'a close request closes it too');
});

test('closing gives the keyboard back to where it was when the window had it',()=>{
 const doc=dom(),game=doc.createElement('canvas');doc.body.append(game);game.focus();
 const m=calm(doc);m.show({text:'r'},'d');m.copy.focus();m.close();assert.equal(doc.activeElement,game);
 const other=dom(),field=other.createElement('input');other.body.append(field);field.focus();const n=calm(other);n.show({text:'r'},'d');n.close();assert.equal(other.activeElement,field,'untouched when the window did not have it');
});

test('the crash form is not changed by the calm one: modal, Reload, no X and Escape refused',()=>{
 const m=createBrowserCrashDialog({document:dom(),t:k=>k});
 assert.equal(m.closer,null);assert.equal(m.close,null);assert.ok(m.reload);
 assert.deepEqual([m.dialog.attributes['aria-modal'],m.dialog.attributes.closedby],['true','none']);
 m.show({text:'r'},'d');assert.equal(m.dialog.modal,true);assert.equal(m.dialog.fire('cancel').defaultPrevented,true);assert.equal(m.dialog.open,true);
});

// A stand-in for the page's open(): a window that is open until its close().
function windows(){
 const made=[];
 return{made,open:(reason,where)=>{const shown={reason,where,dialog:{open:true},close(){this.dialog.open=false;}};made.push(shown);return shown;}};
}

test('one window per kind of error: the same error again does not open it, and one that came while a window was open can open later',()=>{
 const w=windows(),errors=createBrowserRecoveredErrors({open:w.open}),same=()=>Error('the same failure');
 const first=same();assert.equal(errors.report(first,'page error'),true);assert.equal(errors.shown,true);
 assert.equal(errors.report(Error('another failure'),'page error'),false,'never two at a time');assert.equal(w.made.length,1);
 w.made[0].close();assert.equal(errors.shown,false);
 assert.equal(errors.report(same(),'page error'),false,'the same error, thrown again at the same place');
 assert.equal(errors.report(first,'page error'),false);
 assert.equal(errors.report(Error('another failure'),'page error'),true,'not counted while the other window was open');
 w.made[1].close();assert.equal(errors.report(first,'File Manager window'),true,'the same error caught elsewhere is another kind');
 assert.deepEqual(w.made.map(x=>x.where),['page error','page error','File Manager window']);
});

test('never over the crash window: not while the page has failed or a crash window is open, and close() takes it away',()=>{
 let failed=false;const w=windows(),errors=createBrowserRecoveredErrors({open:w.open,crashed:()=>failed});
 failed=true;assert.equal(errors.report(Error('x'),'w'),false);failed=false;assert.equal(w.made.length,0);
 assert.equal(errors.report(Error('y'),'w'),true);errors.close();assert.equal(w.made[0].dialog.open,false);assert.equal(errors.shown,false);
 let asked=null;const document={querySelector(selector){asked=selector;return {};}},v=windows(),beside=createBrowserRecoveredErrors({open:v.open,document});
 assert.equal(beside.report(Error('z'),'w'),false);assert.equal(v.made.length,0);assert.equal(asked,'dialog.petz-crash-dialog[open]:not([data-recovered-error])');
});

test('a cancelled operation and full storage are no defects; a report never throws',()=>{
 assert.deepEqual([...BROWSER_RECOVERED_ERROR_IGNORED],['AbortError','QuotaExceededError']);
 const w=windows(),errors=createBrowserRecoveredErrors({open:w.open});
 for(const name of BROWSER_RECOVERED_ERROR_IGNORED)assert.equal(errors.report(Object.assign(Error('x'),{name}),'w'),false,name);
 assert.equal(w.made.length,0);
 let calls=0;const broken=createBrowserRecoveredErrors({open:()=>{calls++;throw Error('cannot open');}});
 assert.equal(broken.report('plain text','w'),false);assert.equal(broken.report(undefined,'w'),false);assert.equal(calls,2);
 const hostile={get name(){throw Error('getter');},get stack(){throw Error('getter');},get message(){throw Error('getter');}};
 assert.equal(createBrowserRecoveredErrors({open:w.open}).report(hostile,'w'),true,'a reason whose fields throw still has a kind');
});

test('a kind is where it was caught, the name and the first stack frame, else the message',()=>{
 const thrown=(()=>{try{null.x;}catch(error){return error;}})(),kind=browserRecoveredErrorKind(thrown,'page error').split('\n');
 assert.deepEqual(kind.slice(0,2),['page error','TypeError']);assert.ok(kind[2].startsWith('at '),kind[2]);
 assert.equal(browserRecoveredErrorKind({name:'Error',message:'m',stack:'load@https://example.test/a.js:1:2\n'},'w'),'w\nError\nload@https://example.test/a.js:1:2');
 assert.equal(browserRecoveredErrorKind({name:'Error',message:'first 12',stack:'Error: first 12\n    at f (a.js:3:4)'},'w'),browserRecoveredErrorKind({name:'Error',message:'first 13',stack:'Error: first 13\n    at f (a.js:3:4)'},'w'),'a message that varies is the same kind');
 assert.equal(browserRecoveredErrorKind('plain text','w'),'w\nError\nplain text');
 assert.equal(browserRecoveredErrorKind({name:'NotFoundError',message:'gone'},'w'),'w\nNotFoundError\ngone');
});
