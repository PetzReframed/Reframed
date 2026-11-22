import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserMusicBoxJukebox,jukeboxListRows,jukeboxListKey,jukeboxAllowed,jukeboxRepeatMode,BROWSER_JUKEBOX_REPEAT_KEY} from '../../web/petz/browser-music-box-jukebox.js';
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
function setup({read,apply,state:initial='playing',command,storage}={}){const f=dom(),calls=[],state={session:1,available:true,tracks:['<Real & song>','Second','Third'],index:0,state:initial},messages={'jukebox.title':'Translated player','jukebox.play':'Listen','soundOptions.channel.music':'Music volume','soundOptions.percent':'{value}%'};
 const api=createBrowserMusicBoxJukebox({container:f.container,storage,i18n:{t:(key,v)=>String(messages[key]??key).replace('{value}',v?.value)},runtime:()=>({snapshot:read??(async()=>state),command:async(...a)=>{calls.push(a);return command&&a[1]!=='repeat'?command(...a):state;}}),sound:()=>({snapshot:async()=>({musicVolume:71}),apply:async value=>{calls.push(value);return apply?apply(value):value;}})});
 const walk=test=>{const out=[];const visit=n=>{for(const c of n.children){if(test(c))out.push(c);visit(c);}};visit(f.container);return out;};
 return{...f,api,calls,state,all:()=>f.container.querySelectorAll('button,input,select,option,p,section'),list:()=>walk(n=>n.attributes.role==='listbox')[0],rows:()=>walk(n=>n.attributes.role==='option'),button:text=>walk(n=>n.tag==='button'&&(n.attributes['aria-label']===text||n.textContent===text))[0],sent:()=>calls.filter(c=>Array.isArray(c)&&c[1]!=='repeat')};}
test('actual filename text, translated controls, explicit transport command and existing music-only setting',async()=>{
 const f=setup({state:'stopped'});f.api.open(f.state);await settle();
 const list=f.list();assert.equal(list.className,'nd-list nd-scroll');assert.equal(list.parentElement.className,'nd-sunken','the sunken edge is outside the scrolling rows');assert.equal(list.tabIndex,0);assert.equal(f.doc.activeElement,list);
 assert.deepEqual(f.rows().map(n=>n.textContent),['<Real & song>','Second','Third']);assert.deepEqual(f.rows().map(n=>n.attributes['aria-selected']),['true','false','false']);assert.equal(list.attributes['aria-activedescendant'],f.rows()[0].id);
 assert.equal(f.all().some(n=>n.tag==='select'),false,'no native select: its focus ring, colours and row height are the browser\'s');
 assert.deepEqual(f.calls[0],[1,'repeat',1],'the Repeat mode (all) reaches the game on opening');f.button('Listen').fire('click');await settle();assert.deepEqual(f.calls[1],[1,'play',undefined]);
 const volume=f.all().find(n=>n.tag==='input');assert.equal(volume.value,'71');assert.equal(volume.attributes['aria-label'],'Music volume');assert.deepEqual([volume.parentElement.tag,volume.parentElement.style.display,volume.parentElement.style.gap,volume.parentElement.children.at(-1).textContent],['label','grid','4px','71%'],'Sound Options\' level row');volume.value='23';volume.fire('input');await settle();assert.deepEqual(f.calls[2],{musicVolume:23});
 f.api.close();assert.equal(f.timers.size,0);assert.equal(f.doc.activeElement,f.prior);assert.equal(f.calls.length,3,'closing does not stop song');
});
test('Escape contains game input and stale snapshot closes only its panel',async()=>{
 const f=setup();f.api.open(f.state);await settle();const overlay=f.container.children.at(-1),event=overlay.fire('keydown',{key:'Escape'});assert.equal(event.prevented,true);assert.equal(event.stopped,true);assert.equal(f.timers.size,0);
 f.api.open(f.state);await settle();f.state.available=false;await [...f.timers.values()][0]();assert.equal(f.timers.size,0);assert.equal(f.container.children.length,1);
});

test('slow poll never disables commands or overwrites a newer command; drag applies latest value live',async()=>{
 let releaseRead;const volumeReplies=[];
 const f=setup({state:'stopped',read:()=>new Promise(r=>releaseRead=r),apply:value=>new Promise(r=>volumeReplies.push(()=>r(value)))});
 f.api.open(f.state);await settle();const read=[...f.timers.values()][0]();
 const play=f.button('Listen');assert.equal(play.disabled,false);play.fire('click');await settle();assert.deepEqual(f.calls.slice(0,2),[[1,'repeat',1],[1,'play',undefined]]);
 const volume=f.all().find(n=>n.tag==='input');volume.value='10';volume.fire('input');volume.value='20';volume.fire('input');volume.value='30';volume.fire('input');
 assert.equal(volume.disabled,false);assert.deepEqual(f.calls.slice(2),[{musicVolume:10}]);volumeReplies.shift()();await settle();assert.deepEqual(f.calls.slice(2),[{musicVolume:10},{musicVolume:30}]);
 volumeReplies.shift()();await settle();assert.equal(volume.value,'30');releaseRead({...f.state,available:false});await read;assert.equal(f.container.children.length,2,'stale poll cannot close newer active panel');f.api.close();
});
test('desktop panel fits the visible part of the game; phone widths use the whole window, refitted on resize',()=>{
 const f=setup(),listeners={};f.container.getBoundingClientRect=()=>({left:-50,top:70,right:974,bottom:838});Object.assign(f.doc.defaultView,{innerWidth:1200,innerHeight:600,addEventListener:(type,fn)=>{listeners[type]=fn;},removeEventListener:type=>{delete listeners[type];}});
 f.api.open(f.state);const overlay=f.container.children.at(-1);assert.equal(overlay.style.position,'fixed');assert.deepEqual([overlay.style.left,overlay.style.top,overlay.style.width,overlay.style.height,overlay.style.padding],['0px','70px','974px','530px','12px']);
 Object.assign(f.doc.defaultView,{innerWidth:640,innerHeight:360});listeners.resize();assert.deepEqual([overlay.style.left,overlay.style.top,overlay.style.width,overlay.style.height,overlay.style.padding],['0px','0px','640px','360px','8px']);
 f.api.close();assert.deepEqual(Object.keys(listeners),[]);
});

test('volume writes coalesce across close/reopen so older panel pending value cannot overwrite newer intent',async()=>{
 const replies=[],f=setup({apply:value=>new Promise(r=>replies.push(()=>r(value)))});
 f.api.open(f.state);await settle();let volume=f.all().find(n=>n.tag==='input');volume.value='10';volume.fire('input');volume.value='20';volume.fire('input');
 f.api.close();f.api.open(f.state);await settle();volume=f.all().find(n=>n.tag==='input');volume.value='30';volume.fire('input');const volumes=()=>f.calls.filter(c=>!Array.isArray(c));assert.deepEqual(volumes(),[{musicVolume:10}]);
 replies.shift()();await settle();assert.deepEqual(volumes(),[{musicVolume:10},{musicVolume:30}]);replies.shift()();await settle();assert.equal(volume.value,'30');f.api.close();
});
test('the wheel over the volume trackbar moves it one step a notch, toward the start when turned away',async()=>{
 const f=setup();f.api.open(f.state);await settle();const volume=f.all().find(n=>n.tag==='input');
 const e=volume.fire('wheel',{wheelDeltaY:120});assert.equal(e.prevented,true);assert.equal(volume.value,'70');await settle();assert.deepEqual(f.calls.at(-1),{musicVolume:70});
 volume.fire('wheel',{wheelDeltaY:-60});volume.fire('wheel',{wheelDeltaY:-60});await settle();assert.equal(volume.value,'71');f.api.close();
});

test('list rows: up to eight whole rows, fewer when the window is short, never under three',()=>{
 assert.equal(jukeboxListRows(500,13),8);assert.equal(jukeboxListRows(120,40),3);assert.equal(jukeboxListRows(239,40),5);assert.equal(jukeboxListRows(-20,40),3);
 assert.equal(jukeboxListRows(NaN,13),8);assert.equal(jukeboxListRows(100,0),8);
});
test('list keys: arrows and Home/End clamp, pages move a page less one row, a letter finds the next track',()=>{
 const names=['Blinky','Calypso','Circus','Country','Dance'],k=(key,index,page=3)=>jukeboxListKey(key,{index,count:names.length,page,names});
 assert.deepEqual([k('ArrowDown',0),k('ArrowDown',4),k('ArrowUp',0),k('ArrowUp',3),k('Home',3),k('End',1)],[1,4,0,2,0,4]);
 assert.deepEqual([k('PageDown',0),k('PageDown',3),k('PageUp',4),k('PageDown',0,1)],[2,4,2,1]);
 assert.deepEqual([k('c',0),k('C',1),k('c',3),k('z',2),k('b',0)],[1,2,1,2,0]);
 assert.deepEqual([k(' ',0),k('Enter',0),k('Tab',0)],[null,null,null]);assert.equal(jukeboxListKey('ArrowDown',{index:0,count:0,page:8,names:[]}),null);
});
test('Play acts unless playing, Pause only while playing',()=>{
 const row=state=>['play','pause','previous','next','select','repeat'].map(a=>jukeboxAllowed(a,state));
 assert.deepEqual(row('playing'),[false,true,true,true,true,true]);assert.deepEqual(row('paused'),[true,false,true,true,true,true]);assert.deepEqual(row('stopped'),[true,false,true,true,true,true]);
});

test('one Play/Pause toggle follows the engine state, including an end the game makes; there is no Stop',async()=>{
 const f=setup({command:(id,action)=>({...f.state,state:action==='pause'?'paused':'playing'})});f.api.open(f.state);await settle();
 const buttons=f.container.querySelectorAll('button').filter(b=>b.dataset.jukeboxControl);assert.deepEqual(buttons.map(b=>b.dataset.jukeboxControl),['previous','pause','next','repeat']);
 assert.equal(f.button('jukebox.stop'),undefined);for(const b of buttons){assert.equal(b.textContent,'','icons, not text');assert.match(b.innerHTML,/^<svg viewBox="0 0 16 16" aria-hidden="true"/);assert.equal(b.title,b.attributes['aria-label']);assert.equal(b.disabled,false);}
 const toggle=buttons[1];assert.equal(toggle.attributes['aria-label'],'jukebox.pause');toggle.fire('click');assert.equal(toggle.disabled,false,'controls stay enabled while the command runs');await settle();
 assert.deepEqual(f.sent(),[[1,'pause',undefined]]);assert.equal(toggle.attributes['aria-label'],'Listen');assert.equal(toggle.dataset.jukeboxControl,'play');
 toggle.fire('click');await settle();assert.deepEqual(f.sent().at(-1),[1,'play',undefined]);assert.equal(toggle.dataset.jukeboxControl,'pause');
 f.state.state='stopped';await [...f.timers.values()].at(-1)();assert.equal(toggle.dataset.jukeboxControl,'play','a song the box ended shows Play');f.api.close();
});
test('Repeat cycles all, one, off with a name and icon for each; it is remembered per browser and sent to the game',async()=>{
 const items=new Map(),storage={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,String(v))};
 const f=setup({storage});f.api.open(f.state);await settle();const repeat=f.button('jukebox.repeat.all');assert.ok(repeat,'Repeat all by default');assert.deepEqual(f.calls,[[1,'repeat',1]]);
 const looks=()=>[repeat.attributes['aria-label'],repeat.title,repeat.dataset.jukeboxRepeat,repeat.innerHTML.includes('<path d="M3 4h8'),repeat.attributes['aria-pressed']];
 assert.deepEqual(looks(),['jukebox.repeat.all','jukebox.repeat.all','all',true,undefined],'the name states the mode; no two-state pressed attribute');
 repeat.fire('click');await settle();assert.deepEqual(looks(),['jukebox.repeat.one','jukebox.repeat.one','one',true,undefined],'Repeat one: the same glyph, with a CSS 1 badge');assert.equal(items.get(BROWSER_JUKEBOX_REPEAT_KEY),'one');assert.deepEqual(f.calls.at(-1),[1,'repeat',2]);
 repeat.fire('click');await settle();assert.deepEqual(looks().slice(0,4),['jukebox.repeat.off','jukebox.repeat.off','off',true]);assert.equal(items.get(BROWSER_JUKEBOX_REPEAT_KEY),'off');assert.deepEqual(f.calls.at(-1),[1,'repeat',0]);
 f.api.close();f.api.open(f.state);await settle();assert.ok(f.button('jukebox.repeat.off'));assert.deepEqual(f.calls.at(-1),[1,'repeat',0]);f.button('jukebox.repeat.off').fire('click');await settle();assert.equal(items.get(BROWSER_JUKEBOX_REPEAT_KEY),'all');f.api.close();
 const g=setup({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}}});g.api.open(g.state);await settle();g.button('jukebox.repeat.all').fire('click');await settle();assert.deepEqual(g.calls.at(-1),[1,'repeat',2],'blocked storage still cycles');g.api.close();
});
test('a stored two-state Loop value migrates: true to Repeat all, false to Repeat off',async()=>{
 assert.deepEqual(['true','false','all','one','off',null,'junk'].map(jukeboxRepeatMode),['all','off','all','one','off','all','all']);
 const f=setup({storage:{getItem:()=>'false',setItem(){}}});f.api.open(f.state);await settle();assert.ok(f.button('jukebox.repeat.off'));assert.deepEqual(f.calls[0],[1,'repeat',0]);f.api.close();
});
test('a Repeat change waiting behind a command is not replaced by a track choice',async()=>{
 const replies=[],f=setup({state:'stopped',command:(id,action,index)=>new Promise(r=>replies.push(()=>r({...f.state,index:index??f.state.index,state:'playing'})))});f.api.open(f.state);await settle();
 const list=f.list(),rows=f.rows();list.fire('click',{target:rows[1]});f.button('jukebox.repeat.all').fire('click');list.fire('click',{target:rows[2]});
 replies.shift()();await settle();replies.shift()();await settle();assert.deepEqual(f.calls.slice(1),[[1,'select',1],[1,'repeat',2],[1,'select',2]]);f.api.close();
});
test('a click or key selects a track at once; rapid choices send the latest only; double-click plays a stopped track',async()=>{
 const replies=[],f=setup({state:'stopped',command:(id,action,index)=>new Promise(r=>replies.push(()=>r({...f.state,index:index??f.state.index,state:'playing'})))});f.api.open(f.state);await settle();
 const list=f.list(),rows=f.rows();list.fire('click',{target:rows[1]});assert.equal(rows[1].attributes['aria-selected'],'true');assert.deepEqual(f.sent(),[[1,'select',1]]);
 assert.equal(list.fire('keydown',{key:'ArrowDown'}).prevented,true);list.fire('keydown',{key:'ArrowUp'});list.fire('keydown',{key:'End'});assert.equal(rows[2].attributes['aria-selected'],'true');assert.equal(list.disabled,false);
 replies.shift()();await settle();assert.equal(rows[2].attributes['aria-selected'],'true','an older reply does not undo a newer choice');assert.deepEqual(f.sent().slice(1),[[1,'select',2]]);
 replies.shift()();await settle();list.fire('click',{target:rows[2]});assert.equal(f.sent().length,2,'the selected row is not sent again');
 list.fire('dblclick',{target:rows[2]});await settle();assert.equal(f.sent().length,2,'double-click does not restart a playing track');f.api.close();
 const g=setup({state:'stopped'});g.api.open(g.state);await settle();g.list().fire('dblclick',{target:g.rows()[0]});await settle();assert.deepEqual(g.sent(),[[1,'play',undefined]]);g.api.close();
});
test('a box that plays with the game sounds off is shown as silent, not as Playing; the toggle still offers Pause',async()=>{
 const f=setup(),status=()=>f.all().find(n=>n.attributes.role==='status').textContent;f.api.open(f.state);await settle();assert.equal(status(),'jukebox.playing','a snapshot without the field is audible');
 Object.assign(f.state,{audible:false});await [...f.timers.values()][0]();assert.equal(status(),'jukebox.silent');assert.ok(f.button('jukebox.pause'),'the box is playing for the game: Pause stops it');
 Object.assign(f.state,{audible:true});await [...f.timers.values()][0]();assert.equal(status(),'jukebox.playing');
 Object.assign(f.state,{state:'paused',audible:false});await [...f.timers.values()][0]();assert.equal(status(),'jukebox.paused','only a playing box can be silent');f.api.close();
});
test('Tab cycles inside the window, starting from the window itself; a press beside the window keeps the focus',async()=>{
 const f=setup();f.api.open(f.state);await settle();const overlay=f.container.children.at(-1),dialog=overlay.children[0];
 const outside=overlay.fire('mousedown',{target:overlay});assert.equal(outside.prevented,true);const inside=overlay.fire('mousedown',{target:dialog});assert.equal(inside.prevented,undefined);
 dialog.focus();overlay.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement.dataset.jukeboxControl,'previous','the fake DOM lists buttons and inputs only');f.api.close();
});
