// Sound Options' Music bar and the Music Box / Pop Box panel's volume bar are the same bar and stay in step. The Music
// volume of the Music Box / Pop Box panel and Sound Options' levels are one row (soundLevelRow), and the page's levels
// (createBrowserSoundLevels) tell every open bar of each write. The page is a recording stand-in.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserSoundLevels} from '../../web/shared/browser-sound-output.js';
import {soundLevelRow} from '../../web/shared/browser-trackbar-wheel.js';
import {createBrowserOptionsPanels} from '../../web/shared/browser-options-panels.js';
import {createBrowserMusicBoxJukebox} from '../../web/shared/browser-music-box-jukebox.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const timers=new Map();let serial=0;const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id),CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},append(...items){for(const item of items)this.appendChild(item);},replaceChildren(...items){this.children=[];this.append(...items);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');return{doc,container:doc.root,timers};
}
// mode: how the game answers a write. 'async' as Petz 5's worker, 'sync' as Oddballz's output, 'deferred' when the
// test lets each answer through (replies, in the order of the writes).
function setup(mode='async'){
 const f=dom(),writes=[],replies=[],live=new Set(),i18n=createBrowserI18n();let state={volume:72,musicVolume:71,muted:false};
 const keep=values=>({...(state={...state,...values})});
 const levels=createBrowserSoundLevels({snapshot:async()=>({...state}),apply:values=>{writes.push({...values});return mode==='sync'?keep(values):mode==='deferred'?new Promise(resolve=>replies.push(()=>resolve(keep(values)))):Promise.resolve().then(()=>keep(values));}});
 // What each game hands its two windows: the same levels (native-application-page.js, oddballz/app.js).
 const sound={snapshot:()=>levels.snapshot(),apply:values=>levels.apply(values),subscribe:listener=>{const stop=levels.subscribe(listener);live.add(listener);return()=>{live.delete(listener);stop();};}};
 const options=createBrowserOptionsPanels({container:f.container,i18n,sound,soundChannels:[{id:'music',key:'musicVolume'}]});
 const track={session:1,available:true,tracks:['Song'],index:0,state:'stopped'};
 const panel=createBrowserMusicBoxJukebox({container:f.container,i18n,runtime:()=>({snapshot:async()=>track,command:async()=>track}),sound:()=>sound});
 const layer=name=>f.container.children.find(node=>name in node.dataset),find=(name,test)=>layer(name)?.querySelectorAll('button,input').find(test);
 const bar=(name,label='Music Volume')=>find(name,node=>node.type==='range'&&node.attributes['aria-label']===label),text=node=>node.parentElement.children.at(-1).textContent;
 const move=(node,value)=>{node.value=String(value);node.fire('input');};
 return{...f,levels,writes,replies,live,options,panel,track,layer,text,move,optionsBar:label=>bar('browserOptions',label),panelBar:()=>bar('jukebox'),mute:()=>find('browserOptions',node=>node.type==='checkbox'&&node.attributes['aria-label']==='Mute'),button:label=>find('browserOptions',node=>node.tag==='button'&&node.textContent===label),
  async openBoth(){await options.open('sound');panel.open(track);await settle();}};
}

test('the Music volume of the Music Box / Pop Box panel is Sound Options\' own level row, built by one builder',async()=>{
 const f=setup();await f.openBoth();const look=bar=>{const row=bar.parentElement;return{row:[row.tag,{...row.style,marginTop:undefined}],parts:row.children.map(part=>[part.tag,{...part.style}]),name:bar.attributes['aria-label'],range:[bar.type,bar.min,bar.max,bar.step],value:bar.value,texts:[row.children[0].textContent,f.text(bar)]};};
 assert.deepEqual(look(f.panelBar()),look(f.optionsBar()));
 assert.deepEqual(look(f.optionsBar()),{row:['label',{display:'grid',gridTemplateColumns:'minmax(0, 1.2fr) minmax(0, 1fr) 40px',alignItems:'center',gap:'4px',margin:'6px 0',marginTop:undefined}],
  parts:[['span',{}],['input',{font:'inherit',width:'100%'}],['output',{textAlign:'right',fontVariantNumeric:'tabular-nums'}]],name:'Music Volume',range:['range','0','100','1'],value:'71',texts:['Music Volume','71%']});
 const moved=[],made=soundLevelRow(f.doc,'Music Volume',value=>value+'%',value=>moved.push(value));made.show(71);assert.deepEqual(look(made.control),look(f.optionsBar()),'the builder\'s row');assert.deepEqual(moved,[],'show tells nobody');
 // Neither window builds a trackbar of its own.
 for(const name of ['browser-options-panels.js','browser-music-box-jukebox.js']){const source=readFileSync(new URL('../../web/shared/'+name,import.meta.url),'utf8');assert.match(source,/soundLevelRow\(doc,/,name);assert.doesNotMatch(source,/'range'|trackbarWheelLines|browserWheelDelta/,name);}
 f.panel.close();f.options.dispose();
});

for(const mode of ['async','sync'])test(`with both windows open each Music volume bar follows the other, Cancel included, one write a move (${mode} levels)`,async()=>{
 const f=setup(mode);await f.openBoth();const inPanel=f.panelBar(),inOptions=f.optionsBar();
 f.move(inPanel,23);await settle();assert.deepEqual([inOptions.value,f.text(inOptions)],['23','23%'],'Sound Options follows the panel');assert.deepEqual(f.writes,[{musicVolume:23}]);
 f.move(inOptions,55);await settle();assert.deepEqual([inPanel.value,f.text(inPanel)],['55','55%'],'the panel follows Sound Options');assert.deepEqual(f.writes.slice(1),[{musicVolume:55}],'the moved level alone');
 assert.equal(inPanel.fire('wheel',{wheelDeltaY:120}).prevented,true);await settle();assert.deepEqual([inPanel.value,inOptions.value,f.text(inOptions)],['54','54','54%'],'the wheel too');assert.equal(f.writes.length,3);
 f.move(f.optionsBar('Master Volume'),40);await settle();assert.deepEqual([inPanel.value,f.writes.length],['54',4],'another level leaves the Music volume');assert.deepEqual(f.writes[3],{volume:40});
 f.button('Cancel').fire('click');await settle();assert.equal(f.layer('browserOptions'),undefined);
 assert.deepEqual(f.writes.slice(4),[{volume:72,musicVolume:71}],'Cancel puts back the levels changed in Sound Options, the Music volume too although the panel moved it after');assert.deepEqual([inPanel.value,f.text(inPanel)],['71','71%'],'and the panel follows');
 assert.equal(f.writes.length,5,'no write answers a write');f.panel.close();
});

test('a level moved in one window alone is written once and heard by nobody',async()=>{
 const f=setup();f.panel.open(f.track);await settle();assert.equal(f.live.size,1);f.move(f.panelBar(),12);await settle();assert.deepEqual(f.writes,[{musicVolume:12}]);assert.equal(f.panelBar().value,'12');f.panel.close();assert.equal(f.live.size,0);
 await f.options.open('sound');assert.equal(f.live.size,1);assert.equal(f.optionsBar().value,'12');f.move(f.optionsBar(),34);await settle();assert.deepEqual(f.writes.slice(1),[{musicVolume:34}]);
 f.layer('browserOptions').querySelectorAll('button,input').find(node=>node.className==='nd-close').fire('click');await settle();assert.equal(f.live.size,0);assert.equal(f.writes.length,2);
});

test('no way out of either window leaves a listener behind',async()=>{
 const f=setup();
 for(const leave of [()=>f.button('Cancel').fire('click'),()=>f.layer('browserOptions').fire('keydown',{key:'Escape'}),()=>f.layer('browserOptions').querySelectorAll('button,input').find(node=>node.className==='nd-close').fire('click'),()=>f.options.close()]){
  await f.options.open('sound');assert.equal(f.live.size,1);f.move(f.optionsBar(),50);await settle();leave();await settle();assert.equal(f.layer('browserOptions'),undefined);assert.equal(f.live.size,0);
 }
 await f.options.open('sound');await f.options.open('sound');assert.equal(f.live.size,1,'a panel opened again replaces its listener');f.options.dispose();assert.equal(f.live.size,0);
 f.panel.open(f.track);await settle();f.panel.open(f.track);await settle();assert.equal(f.live.size,1,'so does the Music Box panel');
 f.layer('jukebox').fire('keydown',{key:'Escape'});assert.equal(f.live.size,0);f.panel.open(f.track);await settle();f.panel.dispose();assert.equal(f.live.size,0);assert.equal(f.timers.size,0);
 // A write after both are gone reaches no bar.
 const before=f.writes.length;await f.levels.apply({musicVolume:5});assert.equal(f.writes.length,before+1);
});

test('a bar being dragged is not moved by the answers to its own earlier writes',async()=>{
 const f=setup('deferred');await f.openBoth();const inPanel=f.panelBar(),inOptions=f.optionsBar(),master=f.optionsBar('Master Volume'),answer=async()=>{f.replies.shift()();await settle();};
 f.move(inPanel,10);f.move(inPanel,20);f.move(inPanel,30);assert.deepEqual(f.writes,[{musicVolume:10}]);
 await answer();assert.deepEqual([inPanel.value,f.text(inPanel)],['30','30%'],'the answer for 10 leaves the bar at 30');assert.equal(inOptions.value,'10','Sound Options shows what is kept so far');assert.deepEqual(f.writes.slice(1),[{musicVolume:30}]);
 await answer();assert.deepEqual([inPanel.value,inOptions.value],['30','30']);assert.equal(f.replies.length,0);
 f.move(master,20);await settle();f.move(master,30);f.move(master,40);assert.equal(f.writes.length,3);
 await answer();assert.deepEqual([master.value,f.text(master)],['40','40%'],'the answer for 20 leaves the bar at 40');assert.deepEqual(f.writes.slice(3),[{volume:40}]);
 await answer();assert.deepEqual([master.value,inOptions.value,inPanel.value],['40','30','30']);assert.equal(f.writes.length,4);assert.equal(f.replies.length,0,'no write answers a write');
 f.panel.close();f.options.dispose();
});

// Sound Options writes only the level that was moved, so it cannot write over one it
// did not touch, whatever the order of the answers.
test('Sound Options never writes over a Music volume the panel wrote while its own writes wait',async()=>{
 const f=setup('deferred');await f.options.open('sound');const master=f.optionsBar('Master Volume'),music=f.optionsBar(),answer=async()=>{f.replies.shift()();await settle();};
 f.move(master,20);await settle();f.move(master,30);void f.levels.apply({musicVolume:5});assert.deepEqual(f.writes,[{volume:20},{musicVolume:5}]);
 await answer();assert.deepEqual(f.writes.slice(2),[{volume:30}]);f.move(master,40);
 await answer();assert.deepEqual([music.value,f.text(music),master.value],['5','5%','40'],'the panel\'s level shows; the dragged bar stays');
 await answer();assert.deepEqual(f.writes.slice(3),[{volume:40}]);
 await answer();assert.deepEqual([music.value,master.value],['5','40']);assert.deepEqual(await f.levels.snapshot(),{volume:40,musicVolume:5,muted:false});assert.equal(f.replies.length,0);f.options.dispose();
});

test('two different sliders moved while a write is under way both land, in one write',async()=>{
 const f=setup('deferred');await f.options.open('sound');const master=f.optionsBar('Master Volume'),music=f.optionsBar(),answer=async()=>{f.replies.shift()();await settle();};
 f.move(master,20);await settle();f.move(music,30);f.move(master,40);f.move(music,35);assert.deepEqual(f.writes,[{volume:20}]);
 await answer();assert.deepEqual(f.writes.slice(1),[{musicVolume:35,volume:40}],'the newest value of each');assert.deepEqual([master.value,music.value],['40','35']);
 await answer();assert.deepEqual(await f.levels.snapshot(),{volume:40,musicVolume:35,muted:false});assert.equal(f.replies.length,0);
 f.button('Cancel').fire('click');await settle();assert.deepEqual(f.writes.slice(2),[{volume:72,musicVolume:71}]);await answer();assert.equal(f.layer('browserOptions'),undefined);
});

for(const mode of ['async','sync'])test(`Cancel puts back only what was changed in Sound Options; a level set in the panel alone is kept (${mode} levels)`,async()=>{
 const f=setup(mode);await f.openBoth();const inPanel=f.panelBar();
 // Only the panel moved a level: Cancel writes nothing.
 f.move(inPanel,23);await settle();f.button('Cancel').fire('click');await settle();assert.equal(f.layer('browserOptions'),undefined);assert.deepEqual(f.writes,[{musicVolume:23}]);assert.equal(inPanel.value,'23');
 // Another level and Mute changed here, the Music volume in the panel: Cancel puts those two back and leaves the Music volume.
 await f.options.open('sound');f.move(f.optionsBar('Master Volume'),40);await settle();f.mute().checked=true;f.mute().fire('change');await settle();assert.deepEqual(f.writes.slice(1),[{volume:40},{muted:true}],'Mute alone');
 f.move(inPanel,9);await settle();assert.equal(f.optionsBar().value,'9');f.button('Cancel').fire('click');await settle();
 assert.deepEqual(f.writes.slice(4),[{volume:72,muted:false}]);assert.deepEqual(await f.levels.snapshot(),{volume:72,musicVolume:9,muted:false});assert.deepEqual([inPanel.value,f.text(inPanel)],['9','9%']);
 // The same level changed here and then in the panel: it was changed here, so Cancel puts it back and the panel follows.
 await f.options.open('sound');f.move(f.optionsBar(),55);await settle();f.move(inPanel,31);await settle();assert.equal(f.optionsBar().value,'31');f.button('Cancel').fire('click');await settle();
 assert.deepEqual(f.writes.slice(-1),[{musicVolume:9}]);assert.deepEqual([inPanel.value,f.text(inPanel)],['9','9%']);assert.equal(f.writes.length,8);
 // The caption's X keeps (Sound Options has no Close button).
 await f.options.open('sound');f.move(f.optionsBar(),64);await settle();f.layer('browserOptions').querySelectorAll('button,input').find(node=>node.className==='nd-close').fire('click');await settle();assert.equal(f.writes.length,9);assert.deepEqual(await f.levels.snapshot(),{volume:72,musicVolume:64,muted:false});assert.equal(inPanel.value,'64');f.panel.close();assert.equal(f.live.size,0);
});
