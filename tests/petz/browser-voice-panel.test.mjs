import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserVoicePanel} from '../../web/shared/browser-voice-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {TEST_PETS} from './test-pets.js';

function fixture(messages){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(){}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,value:'',parentElement:null,_text:'',
  set textContent(v){this._text=String(v);this.children=[];},get textContent(){return this._text+this.children.map(c=>c.textContent).join('');},
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},
  appendChild(c){c.parentElement=this;this.children.push(c);return c;},
  append(...items){for(const item of items)this.appendChild(typeof item==='string'?Object.assign(doc.createElement('#text'),{textContent:item}):item);},
  prepend(c){c.parentElement=this;this.children.unshift(c);},
  remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,extra={}){const event={preventDefault(){},stopPropagation(){},...extra};for(const fn of this.listeners.get(type)??[])fn(event);},
  focus(){doc.activeElement=this;},
 });
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.append(prior);prior.focus();
 const calls=[];let listener=null,unsubscribed=0;
 const state={enabled:false,engine:'off',mic:'off',level:0,engines:[{id:'vosk',available:true},{id:'moonshine',available:true}],speechEngine:'vosk',transcript:'',matches:[],practice:null,error:''};
 const voice={snapshot:()=>state,subscribe(fn){listener=fn;return()=>{listener=null;unsubscribed++;};}};
 for(const method of ['enable','disable','micOn','micOff','practice','useEngine'])voice[method]=(...args)=>{calls.push([method,...args]);};
 const api=createBrowserVoicePanel({container:doc.root,voice,...(messages?{i18n:createBrowserI18n({messages})}:{})});api.open();
 const elements=()=>{const all=[];function walk(n){for(const c of n.children){all.push(c);walk(c);}}walk(doc.root);return all;};
 const find=(tag,text)=>elements().find(e=>e.tag===tag&&e.textContent===text);
 return{api,doc,prior,calls,state,find,elements,get unsubscribed(){return unsubscribed;},update(value){Object.assign(state,value);listener(state);},button(text){return find('button',text);},status(){return elements().find(e=>e.attributes.role==='status').textContent;}};
}

test('Voice translated controls preserve engine IDs, exact actions and gates',()=>{
 const f=fixture({'voice.title':'Speech controls','voice.enable':'Enable speech','voice.engine.vosk':'Restricted speech','voice.engine.moonshine':'Free speech','voice.micOn':'Listen','voice.micOff':'Stop listening','voice.practice':'Rehearse','voice.stopPractice':'Stop rehearsal','voice.levelLabel':'Input level'});
 assert.equal(f.elements().find(e=>e.attributes.role==='dialog').attributes['aria-label'],'Speech controls');
 const enable=f.elements().find(e=>e.attributes['aria-label']==='Enable speech');assert.ok(enable);enable.checked=true;enable.fire('change');enable.checked=false;enable.fire('change');
 assert.equal(f.button('Listen').disabled,true);f.button('Listen').fire('click');assert.deepEqual(f.calls,[['enable'],['disable']]);
 f.update({enabled:true,engine:'ready'});f.button('Listen').fire('click');f.button('Rehearse').fire('click');
 f.update({mic:'on',practice:{target:{text:'sit'}}});f.button('Stop listening').fire('click');f.button('Stop rehearsal').fire('click');
 for(const [id,label]of [['vosk','Restricted speech'],['moonshine','Free speech']]){const radio=f.find('label',label).children[0];assert.equal(radio.value,id);radio.checked=true;radio.fire('change');}
 assert.deepEqual(f.calls,[['enable'],['disable'],['micOn'],['practice',true],['micOff'],['practice',false],['useEngine','vosk'],['useEngine','moonshine']]);
 assert.equal(f.elements().find(e=>e.attributes['aria-label']==='Input level').value,0);
 f.elements().find(e=>e.attributes['aria-label']==='Close window').fire('click');assert.equal(f.unsubscribed,1);assert.equal(f.doc.activeElement,f.prior);assert.equal(f.elements().filter(e=>e.attributes.role==='dialog').length,0);f.api.dispose();assert.equal(f.unsubscribed,1);
});

test('Voice status catalog covers startup, progress, unavailable and microphone states',()=>{
 const f=fixture({'voice.starting':'Starting','voice.off':'Off','voice.loading':'Loading','voice.loadingProgress':'Loading {percent} percent','voice.unavailable':'Unavailable','voice.listening':'Listening now','voice.listeningFocus':'Focus: {focus}','voice.openingMic':'Opening','voice.micOffStatus':'Stopped'});
 assert.equal(f.status(),'Off');f.update({engine:'loading'});assert.equal(f.status(),'Starting');
 f.update({enabled:true,progress:null});assert.equal(f.status(),'Loading');
 for(const [progress,expected]of [[0,0],[0.376,38],[1,100]]){f.update({progress});assert.equal(f.status(),`Loading ${expected} percent`);}
 f.update({engine:'failed'});assert.equal(f.status(),'Unavailable');f.update({engine:'ready',mic:'starting'});assert.equal(f.status(),'Opening');
 f.update({mic:'on'});assert.equal(f.status(),'Listening now');f.update({focus:`${TEST_PETS.maleCat.name} {percent} <pet>`});assert.equal(f.status(),`Focus: ${TEST_PETS.maleCat.name} {percent} <pet>`);
 f.update({mic:'off'});assert.equal(f.status(),'Stopped');f.api.dispose();
});

test('Voice translated transcript and practice preserve literal data, timing and backend errors',()=>{
 const f=fixture({'voice.heard':'Speech: {transcript}{matches}{timing}','voice.matches':' commands={matches}','voice.noCommand':' none','voice.timing':' seconds={seconds}','voice.practicePrompt':'Word={word}{message}','voice.noPracticeWord':'empty','list.separator':' | '});
 f.update({transcript:`${TEST_PETS.maleCat.name} <b>{matches}</b>`,matches:[{text:'sit'},{text:'{timing}'}],milliseconds:1234,practice:{target:{text:'{word}<sit>'},message:'<b>{message}</b>'},error:'literal <error> {seconds}'});
 assert.ok(f.find('p',`Speech: ${TEST_PETS.maleCat.name} <b>{matches}</b> commands=sit | {timing} seconds=1.23`));
 assert.ok(f.find('p','Word={word}<sit>\n<b>{message}</b>'));assert.ok(f.find('p','literal <error> {seconds}'));
 assert.equal(f.elements().filter(e=>['b','sit','error'].includes(e.tag)).length,0);
 f.update({matches:[],milliseconds:0,practice:{}});assert.ok(f.find('p',`Speech: ${TEST_PETS.maleCat.name} <b>{matches}</b> none seconds=0.00`));assert.ok(f.find('p','Word=empty'));
 f.update({milliseconds:null});assert.ok(f.find('p',`Speech: ${TEST_PETS.maleCat.name} <b>{matches}</b> none`));f.api.dispose();
});

test('Voice partial catalog retains English defaults and subscription/keyboard behavior',()=>{
 const f=fixture({'voice.micOn':'Listen'});assert.ok(f.button('Listen'));assert.ok(f.button('Mic Off'),'missing translations fall back to English');assert.equal(f.status(),'Voice commands are off.');
 f.update({enabled:true,engine:'loading'});for(const e of f.elements().filter(e=>e.type==='radio'))assert.equal(e.disabled,true);
 f.update({engine:'ready',engines:[{id:'vosk',available:true},{id:'moonshine',available:false}],level:7});
 assert.equal(f.elements().find(e=>e.value==='moonshine').disabled,true);assert.equal(f.elements().find(e=>e.tag==='meter').value,7);
 assert.ok(f.find('span','=======---'));const overlay=f.elements().find(e=>e.dataset.browserOptions==='voice');overlay.fire('keydown',{key:'Escape'});assert.equal(f.unsubscribed,1);assert.equal(f.doc.activeElement,f.prior);
 f.api.open();f.elements().find(e=>e.className==='nd-close').fire('click');assert.equal(f.unsubscribed,2);
});

test('Voice standalone English output keeps original words and optional suffixes',()=>{
 // Close and the caption X both keep the active settings.
 const f=fixture();assert.equal(f.status(),'Voice commands are off.');assert.ok(f.button('Close'));assert.ok(f.button('Help'));
 f.update({enabled:true,engine:'ready',mic:'on',focus:TEST_PETS.maleCat.name,transcript:'sit',matches:[{text:'sit'}],milliseconds:500,practice:{target:{text:'come'},message:'Again'}});
 assert.equal(f.status(),`Listening. Voice focus: ${TEST_PETS.maleCat.name}.`);assert.ok(f.find('p','Heard “sit” → sit (0.50 s)'));assert.ok(f.find('p','Try speaking the word: come\nAgain'));f.api.dispose();
});

test('Voice caption uses catalog text and preserves Close subscription and focus',()=>{
 const f=fixture({'dialog.closeWindow':'Dismiss <speech>'});const close=f.elements().find(e=>e.className==='nd-close');
 assert.equal(close.getAttribute('aria-label'),'Dismiss <speech>');close.fire('click');assert.equal(f.unsubscribed,1);assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});

test('Voice status counts the engine download apart from its loading, and says why the engine could not be kept',()=>{
 const f=fixture({'voice.loadingProgress':'Loading {percent}','voice.downloadingProgress':'Downloading {percent}','voice.error.storage':'No room','voice.error.download':'No download: {detail}','voice.error.other':'Other: {detail}'});
 const error=()=>f.elements().find(e=>e.attributes.role==='alert').textContent;
 f.update({enabled:true,engine:'loading',progress:0.42,phase:'download'});assert.equal(f.status(),'Downloading 42');
 f.update({progress:0.5,phase:null});assert.equal(f.status(),'Loading 50');
 f.update({enabled:false,engine:'unknown',progress:null,errorCode:'storage',errorDetail:'QuotaExceededError'});assert.equal(error(),'No room');
 f.update({errorCode:'download',errorDetail:'vosk/model/x <b>{detail}</b>'});assert.equal(error(),'No download: vosk/model/x <b>{detail}</b>');
 f.update({errorCode:'something-new',errorDetail:'x'});assert.equal(error(),'Other: x');
 f.update({errorCode:null,error:'plain text'});assert.equal(error(),'plain text');f.api.dispose();
 // The English catalog has a sentence for every reason.
 const english=fixture();for(const code of ['missing','unavailable','storage','download','mismatch','other']){english.update({errorCode:code,errorDetail:'detail'});assert.ok(english.elements().find(e=>e.attributes.role==='alert').textContent.length>40,code);}
 english.update({errorCode:'missing'});assert.match(english.elements().find(e=>e.attributes.role==='alert').textContent,/not installed on this server/);english.api.dispose();
});
