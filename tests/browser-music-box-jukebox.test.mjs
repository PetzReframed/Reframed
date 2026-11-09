import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMusicBoxJukebox} from '../web/browser-music-box-jukebox.js';
function dom(){
 const timers=new Map();let serial=0;const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id),navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},append(...items){for(const item of items)this.appendChild(item);},replaceChildren(...items){this.children=[];this.append(...items);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior,timers};
}

const settle=()=>new Promise(r=>setImmediate(r));
function setup({read,apply}={}){const f=dom(),calls=[],state={session:1,available:true,tracks:['<Real & song>','Second'],index:0,state:'playing'},messages={'jukebox.title':'Translated player','jukebox.play':'Listen','soundOptions.channel.music':'Music volume','soundOptions.percent':'{value}%'};
 const api=createBrowserMusicBoxJukebox({container:f.container,i18n:{t:(key,v)=>String(messages[key]??key).replace('{value}',v?.value)},runtime:()=>({snapshot:read??(async()=>state),command:async(...a)=>{calls.push(a);return state;}}),sound:()=>({snapshot:async()=>({musicVolume:71}),apply:async value=>{calls.push(value);return apply?apply(value):value;}})});
 return{...f,api,calls,state,all:()=>f.container.querySelectorAll('button,input,select,option,p,section')};}
test('actual filename text, translated controls, explicit transport command and existing music-only setting',async()=>{
 const f=setup();f.api.open(f.state);await settle();
 const select=f.all().find(n=>n.tag==='select');assert.equal(select.className,'nd-list nd-sunken');assert.equal(select.style.borderRadius,'0');
 const options=f.all().filter(n=>n.tag==='option');assert.deepEqual(options.map(n=>n.textContent),['<Real & song>','Second']);
 f.all().find(n=>n.textContent==='Listen').fire('click');await settle();assert.deepEqual(f.calls[0],[1,'play',undefined]);
 const volume=f.all().find(n=>n.tag==='input');assert.equal(volume.value,'71');assert.equal(volume.parentElement.style.gap,'6px');volume.value='23';volume.fire('input');await settle();assert.deepEqual(f.calls[1],{musicVolume:23});
 f.api.close();assert.equal(f.timers.size,0);assert.equal(f.doc.activeElement,f.prior);assert.equal(f.calls.length,2,'closing does not stop song');
});
test('Escape contains game input and stale snapshot closes only its panel',async()=>{
 const f=setup();f.api.open(f.state);await settle();const overlay=f.container.children.at(-1),event=overlay.fire('keydown',{key:'Escape'});assert.equal(event.prevented,true);assert.equal(event.stopped,true);assert.equal(f.timers.size,0);
 f.api.open(f.state);await settle();f.state.available=false;await [...f.timers.values()][0]();assert.equal(f.timers.size,0);assert.equal(f.container.children.length,1);
});

test('slow poll never disables commands or overwrites a newer command; drag applies latest value live',async()=>{
 let releaseRead;const volumeReplies=[];
 const f=setup({read:()=>new Promise(r=>releaseRead=r),apply:value=>new Promise(r=>volumeReplies.push(()=>r(value)))});
 f.api.open(f.state);await settle();const read=[...f.timers.values()][0]();
 const play=f.all().find(n=>n.textContent==='Listen');assert.equal(play.disabled,false);play.fire('click');await settle();assert.deepEqual(f.calls[0],[1,'play',undefined]);
 const volume=f.all().find(n=>n.tag==='input');volume.value='10';volume.fire('input');volume.value='20';volume.fire('input');volume.value='30';volume.fire('input');
 assert.equal(volume.disabled,false);assert.deepEqual(f.calls.slice(1),[{musicVolume:10}]);volumeReplies.shift()();await settle();assert.deepEqual(f.calls.slice(1),[{musicVolume:10},{musicVolume:30}]);
 volumeReplies.shift()();await settle();assert.equal(volume.value,'30');releaseRead({...f.state,available:false});await read;assert.equal(f.container.children.length,2,'stale poll cannot close newer active panel');f.api.close();
});
test('panel fits visible viewport intersection instead of full offscreen native workspace',()=>{
 const f=setup();f.container.getBoundingClientRect=()=>({left:-50,top:70,right:950,bottom:838});Object.assign(f.doc.defaultView,{innerWidth:640,innerHeight:360});
 f.api.open(f.state);const overlay=f.container.children.at(-1);assert.equal(overlay.style.position,'fixed');assert.equal(overlay.style.left,'0px');assert.equal(overlay.style.top,'70px');assert.equal(overlay.style.width,'640px');assert.equal(overlay.style.height,'290px');f.api.close();
});

test('volume writes coalesce across close/reopen so older panel pending value cannot overwrite newer intent',async()=>{
 const replies=[],f=setup({apply:value=>new Promise(r=>replies.push(()=>r(value)))});
 f.api.open(f.state);await settle();let volume=f.all().find(n=>n.tag==='input');volume.value='10';volume.fire('input');volume.value='20';volume.fire('input');
 f.api.close();f.api.open(f.state);await settle();volume=f.all().find(n=>n.tag==='input');volume.value='30';volume.fire('input');assert.deepEqual(f.calls,[{musicVolume:10}]);
 replies.shift()();await settle();assert.deepEqual(f.calls,[{musicVolume:10},{musicVolume:30}]);replies.shift()();await settle();assert.equal(volume.value,'30');f.api.close();
});
