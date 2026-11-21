// Options > Sound Options... in Oddballz: Petz 5's panel and output levels (web/shared), with the kinds of sound the
// playpen has. The audio context and the page are recording stand-ins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import * as sharedOutput from '../../web/shared/browser-sound-output.js';
import * as sharedPanels from '../../web/shared/browser-options-panels.js';
import * as sharedWheel from '../../web/shared/browser-trackbar-wheel.js';
import * as petzSound from '../../web/petz/browser-sound-options.js';
import * as petzWheel from '../../web/petz/browser-trackbar-wheel.js';
import {createOddballzPlaypenWaveOutput,createOddballzShelfSound,ODDBALLZ_SOUND_CHANNELS} from '../../web/oddballz/shelf-sound.js';
import {bindOddballzSoundOptions,retireOddballzSoundEffectsChoice,ODDBALLZ_MENU} from '../../web/oddballz/app.js';
import {oddballzPreferenceStorage} from '../../web/oddballz/storage.js';

const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
// Unsigned 8-bit mono PCM behind one 44-byte header.
function wav(dataBytes,rate=22050){
 const bytes=new Uint8Array(44+dataBytes),view=new DataView(bytes.buffer);
 bytes.set([82,73,70,70],0);view.setUint32(4,36+dataBytes,true);bytes.set([87,65,86,69,102,109,116,32],8);
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate,true);view.setUint16(32,1,true);view.setUint16(34,8,true);
 bytes.set([100,97,116,97],36);view.setUint32(40,dataBytes,true);
 return bytes;
}
function storage(){const rows=new Map();return{rows,getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)};}
// A window whose AudioContext records its gains and where each source is connected.
function audio(){
 const contexts=[],listeners=new Map();
 class Audio{
  state='running';destination={speaker:true};currentTime=0;gains=[];sources=[];
  constructor(){contexts.push(this);}
  createGain(){const node={gain:{value:1},to:null,connect(to){this.to=to;},disconnect(){}};this.gains.push(node);return node;}
  createBuffer(channels,frames,rate){const rows=Array.from({length:channels},()=>new Float32Array(frames));return{frames,rate,getChannelData:n=>rows[n]};}
  createBufferSource(){const source={to:null,connect(to){this.to=to;},start(){},stop(){},disconnect(){}};this.sources.push(source);return source;}
  async close(){this.state='closed';}
 }
 const win={AudioContext:Audio,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener(){}};
 return{win,contexts,press:()=>listeners.get('pointerdown')({type:'pointerdown',pointerType:'mouse',isTrusted:true})};
}
const defaults={volume:100,muted:false,petsVolume:100,effectsVolume:100,musicVolume:100};

test('Oddballz uses the sound levels, panel and trackbar wheel of Petz 5: one module each, in web/shared',()=>{
 assert.equal(petzSound.createBrowserBackgroundMute,sharedOutput.createBrowserBackgroundMute);
 assert.equal(petzSound.BROWSER_BACKGROUND_MUTE_KEY,sharedOutput.BROWSER_BACKGROUND_MUTE_KEY);
 assert.equal(petzWheel.trackbarWheelLines,sharedWheel.trackbarWheelLines);assert.equal(petzWheel.browserWheelDelta,sharedWheel.browserWheelDelta);
 // Petz 5's modules are the shared ones with its own categories, key and panels.
 assert.match(source('petz/browser-sound-options.js'),/return createSoundOutput\(audioContext,\{storage,key,channels:BROWSER_SOUND_CHANNELS\}\);/);
 assert.match(source('petz/browser-options-panels.js'),/return createOptionsPanels\(\{container,sound,soundChannels:BROWSER_SOUND_CHANNELS,panels,i18n,onError\}\);/);
 assert.equal(typeof sharedPanels.createBrowserOptionsPanels,'function');
 // The Oddballz page builds no slider, check box or panel of its own, and keeps its levels through storage.js.
 const app=source('oddballz/app.js'),binder=app.slice(app.indexOf('export function bindOddballzSoundOptions'),app.indexOf('export function bindOddballzCleanup'));
 assert.match(binder,/createBrowserOptionsPanels\(\{container,i18n:\{t\},soundChannels:ODDBALLZ_SOUND_CHANNELS,/);assert.doesNotMatch(binder,/createElement/);
 assert.match(source('oddballz/shelf-sound.js'),/import \{createBrowserSoundOutput\} from '\.\.\/shared\/browser-sound-output\.js';/);
 // Its kinds of sound are three of Petz 5's categories, under the same keys; the first has its own name in Oddballz.
 assert.deepEqual(ODDBALLZ_SOUND_CHANNELS,[{id:'pets',key:'petsVolume',labelKey:'oddballz.sound.creatures'},{id:'effects',key:'effectsVolume'},{id:'music',key:'musicVolume'}]);
 for(const {id,key} of ODDBALLZ_SOUND_CHANNELS)assert.equal(petzSound.BROWSER_SOUND_CHANNELS.find(channel=>channel.id===id).key,key,id);
 // The row follows General Options, as in Petz 5's Options menu.
 const options=ODDBALLZ_MENU.find(menu=>menu.text==='&Options').rows;
 assert.deepEqual(options.slice(0,3),[[111,'&General Options...','oddballz-general'],[61603,'&Sound Options...','oddballz-sound'],[112,'&Toy Options...','oddballz-toys']]);
 assert.match(source('oddballz/index.html'),/<button type="button" id="oddballz-sound" aria-haspopup="dialog" data-i18n="menu\.options\.sound" hidden>Sound Options\.\.\.<\/button>/);
});

test('the playpen output puts a master, the three kinds and the background mute between its sounds and the speaker, and keeps the levels',()=>{
 const f=audio(),kept=storage(),muteStage=[];
 const backgroundMute={attach(context){const stage=context.createGain();stage.connect(context.destination);muteStage.push(stage);
  return new Proxy(context,{get:(target,name)=>name==='destination'?stage:typeof target[name]==='function'?target[name].bind(target):target[name]});}};
 const output=createOddballzPlaypenWaveOutput(f.win,{storage:kept,backgroundMute});
 // Before any press there is no context: the levels are read and kept all the same.
 assert.deepEqual(output.soundOptions.snapshot(),defaults);
 assert.deepEqual(output.soundOptions.apply({musicVolume:40}),{...defaults,musicVolume:40});
 assert.deepEqual(JSON.parse(kept.rows.get('sound-output')),{version:2,...defaults,musicVolume:40});assert.equal(f.contexts.length,0);
 f.press();
 const [context]=f.contexts,[stage,master,pets,effects,music]=context.gains;
 assert.equal(context.gains.length,5);assert.deepEqual(muteStage,[stage]);
 assert.equal(stage.to,context.destination);assert.equal(master.to,stage);for(const node of [pets,effects,music])assert.equal(node.to,master);
 assert.deepEqual([master,pets,effects,music].map(node=>node.gain.value),[1,1,1,.4],'the kept levels are those of the new context');
 // A mixed sample sounds through the gain of its kind; one without a kind is a toy or the shelf.
 const sample=category=>({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category});
 for(const category of ['pets','effects','music',undefined])assert.ok(output.startSample(sample(category),()=>{})>=0);
 assert.deepEqual(context.sources.map(node=>node.to),[pets,effects,music,effects]);
 // The single Wave slot has the master alone.
 assert.equal(output.playWave(wav(64),7),1);assert.equal(context.sources.at(-1).to,master);
 // A change sounds at once and is kept; Mute silences the master and leaves the levels.
 assert.deepEqual(output.soundOptions.apply({volume:50,petsVolume:20,muted:false}),{volume:50,muted:false,petsVolume:20,effectsVolume:100,musicVolume:40});
 assert.deepEqual([master,pets,effects,music].map(node=>node.gain.value),[.5,.2,1,.4]);
 output.soundOptions.apply({muted:true});assert.deepEqual([master.gain.value,pets.gain.value],[0,.2]);
 assert.deepEqual(JSON.parse(kept.rows.get('sound-output')),{version:2,volume:50,muted:true,petsVolume:20,effectsVolume:100,musicVolume:40});
 assert.throws(()=>output.soundOptions.apply({ambienceVolume:10}),/Unsupported sound setting/,'a Petz 5 category Oddballz has no sounds for');
 assert.equal(output.samplesPlaying(),4,'no sound was stopped by a level');
 output.dispose();
 // A new playpen reads them again.
 const next=audio(),again=createOddballzPlaypenWaveOutput(next.win,{storage:kept});
 assert.deepEqual(again.soundOptions.snapshot(),{volume:50,muted:true,petsVolume:20,effectsVolume:100,musicVolume:40});
 next.press();assert.deepEqual(next.contexts[0].gains.map(node=>node.gain.value),[0,.2,1,.4]);again.dispose();
});

test('without kept levels the output is as before: every sound straight to the speaker, and no Sound Options',()=>{
 const f=audio(),output=createOddballzPlaypenWaveOutput(f.win);
 assert.equal(output.soundOptions,null);f.press();
 assert.ok(output.startSample({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category:'pets'},()=>{})>=0);
 assert.equal(f.contexts[0].sources[0].to,f.contexts[0].destination);assert.deepEqual(f.contexts[0].gains,[]);
 // A page without Web Audio has no sound to set.
 assert.equal(createOddballzPlaypenWaveOutput({},{storage:storage()}).soundOptions,null);
 output.dispose();
});

test('the kind of a sound is the place of its file: the own table of an egg, the songs of the Pop Box, or the shelf, toys and food',()=>{
 const started=[],output={running:true,playWave:()=>1,samplesPlaying:()=>0,startSample(sample){started.push(sample.category);return started.length;},stopAllSamples(){}};
 const tone=wav(2244),table=new TextEncoder().encode('Sounds root path=Sounds\n'+Array.from({length:45},(_,i)=>'S'+i+'.WAV').join('\n')+'\n\n');
 const service=createOddballzShelfSound({table,bytes:new Map([['S0.WAV',tone],['GR\\GR_FEAR1.WAV',tone]]),sharedCatWaves:new Map([['THUD1',tone]]),
  eggWaves:new Map([['WA',new Map([['WA_LAFF1',tone],['MUTATE9',tone]])]]),popBoxSongs:new Map([['\\songs\\JB_TUNE1.WAV',tone]])},output,{next:()=>0},()=>100);
 service.selectEgg('WA');service.registerPopBoxTune('\\songs\\Mine.wav',tone);
 const {platform}=service.soundContext,kind=path=>{const row={};assert.equal(platform.loadSample(path,row),0,path);platform.startSample(row,row.sample);return row.sample.category;};
 assert.equal(kind('\\Sounds\\S0.WAV'),'effects');assert.equal(kind('\\Sounds\\GR\\GR_FEAR1.WAV'),'effects');
 assert.equal(kind('\\.\\SOUNDS\\THUD1.WAV'),'pets');assert.equal(kind('\\.\\PTZFILES\\ODD\\WA\\SOUNDS\\WA_LAFF1.WAV'),'pets');assert.equal(kind('\\.\\SOUNDS\\MUTATE9.WAV'),'pets');
 assert.equal(kind('\\songs\\JB_TUNE1.WAV'),'music');assert.equal(kind('\\songs\\Mine.wav'),'music');
 assert.deepEqual(started,['effects','effects','pets','pets','pets','music','music'],'the output is told the kind of each sample');
});

test('the storage a shared module is given keeps under the names of Oddballz and survives a browser that denies access',()=>{
 const rows=new Map(),kept=oddballzPreferenceStorage({localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)}});
 kept.setItem('sound-output','x');assert.deepEqual([...rows],[['oddballz.sound-output','x']]);assert.equal(kept.getItem('sound-output'),'x');assert.equal(kept.getItem('petz-port.background-mute'),null);
 const denied=oddballzPreferenceStorage({get localStorage(){throw Error('denied');}});
 assert.equal(denied.getItem('sound-output'),null);denied.setItem('sound-output','x');
 // The levels still apply for the visit.
 const f=audio(),output=createOddballzPlaypenWaveOutput(f.win,{storage:denied});f.press();
 assert.deepEqual(output.soundOptions.apply({volume:30}),{...defaults,volume:30});assert.equal(f.contexts[0].gains[0].gain.value,.3);output.dispose();
});

// A small document for the panel, as tests/petz/browser-options-panels.test.mjs has it.
function page(){
 const doc={activeElement:null,adoptedStyleSheets:[],ids:new Map(),defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}}},getElementById:id=>doc.ids.get(id)??null};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,hidden:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{};event.stopPropagation??=()=>{};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('div');
 const game=doc.createElement('div'),control=doc.createElement('button');doc.root.appendChild(game);control.hidden=true;
 doc.ids.set('oddballz-window',game);doc.ids.set('oddballz-sound',control);
 const overlay=()=>doc.root.children.find(node=>node.dataset.browserOptions),all=()=>overlay()?.children[0].querySelectorAll('button,input,select,textarea')??[];
 return{doc,control,overlay,all,button:name=>all().find(node=>node.tag==='button'&&node.textContent===name),input:name=>all().find(node=>node.getAttribute('aria-label')===name)};
}

test('Sound Options is the panel of Petz 5 in the game area with the levels of Oddballz; a change is at once, Cancel puts back, Close keeps',async()=>{
 const f=page(),kept=storage(),a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:kept});a.press();
 const mute=(()=>{let on=false;return{get enabled(){return on;},set(value){on=value;}};})(),abort=new AbortController();
 const {t}=createBrowserI18n();
 assert.equal(bindOddballzSoundOptions(f.doc,t,null),null,'a page without sound keeps the row out of the menu');assert.equal(f.control.hidden,true);
 assert.ok(bindOddballzSoundOptions(f.doc,t,output.soundOptions,mute,abort.signal));assert.equal(f.control.hidden,false);
 f.control.fire('click');await settle();
 assert.equal(f.overlay().dataset.browserOptions,'sound');assert.equal(f.overlay().style.inset,'26px 0 0');
 assert.equal(f.overlay().children[0].getAttribute('aria-label'),'Sound Options');
 assert.deepEqual(f.all().filter(node=>node.tag==='input').map(node=>[node.type,node.getAttribute('aria-label')]),
  [['range','Master volume'],['range','Oddballz volume'],['range','Toys and effects volume'],['range','Music volume'],['checkbox','Mute'],['checkbox','Mute when the game is in the background']]);
 const [master,pets,,music]=a.contexts[0].gains;
 f.input('Oddballz volume').value='25';f.input('Oddballz volume').fire('input');await settle();assert.equal(pets.gain.value,.25);
 f.input('Mute when the game is in the background').checked=true;f.input('Mute when the game is in the background').fire('change');assert.equal(mute.enabled,true);
 f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.equal(pets.gain.value,1);assert.equal(mute.enabled,false);assert.deepEqual(output.soundOptions.snapshot(),defaults);
 f.control.fire('click');await settle();
 f.input('Music volume').value='60';f.input('Music volume').fire('input');f.input('Mute').checked=true;f.input('Mute').fire('change');await settle();
 assert.deepEqual([master.gain.value,music.gain.value],[0,.6]);
 f.button('Close').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual(JSON.parse(kept.rows.get('sound-output')),{version:2,...defaults,musicVolume:60,muted:true});
 // A stopped playpen takes its panel away.
 f.control.fire('click');await settle();assert.ok(f.overlay());abort.abort();assert.equal(f.overlay(),undefined);
 output.dispose();
});

test('Mute when the game is in the background: the shared stage silences both Oddballz outputs while the page is hidden or its window is not in front, and the choice is kept',()=>{
 const rows=new Map(),win=Object.assign(new EventTarget(),{localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)}});
 let focused=true;const doc=Object.assign(new EventTarget(),{visibilityState:'visible',hasFocus:()=>focused});
 const a=audio();Object.assign(win,{AudioContext:a.win.AudioContext});
 const gestures=new Map(),listen=win.addEventListener.bind(win);win.addEventListener=(type,fn,capture)=>{if(capture===true)gestures.set(type,fn);else listen(type,fn);};win.removeEventListener=()=>{};
 const backgroundMute=sharedOutput.createBrowserBackgroundMute({view:win,doc,storage:oddballzPreferenceStorage(win)});
 const output=createOddballzPlaypenWaveOutput(win,{storage:oddballzPreferenceStorage(win),backgroundMute});
 gestures.get('pointerdown')({type:'pointerdown',pointerType:'mouse',isTrusted:true});
 const [context]=a.contexts,[stage,master]=context.gains;
 // Every sound of the playpen passes the stage: the mixer through its kind and the master, the Wave slot through the master.
 assert.ok(output.startSample({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category:'music'},()=>{})>=0);assert.equal(output.playWave(wav(64),7),1);
 assert.equal(context.sources[0].to.to,master);assert.equal(context.sources[1].to,master);assert.equal(master.to,stage);assert.equal(stage.to,context.destination);
 const away=()=>{focused=false;win.dispatchEvent(new Event('blur'));},back=()=>{focused=true;win.dispatchEvent(new Event('focus'));};
 const hide=state=>{doc.visibilityState=state;doc.dispatchEvent(new Event('visibilitychange'));};
 // Unticked (as at first): what is sounding goes on while the window is behind another or the page is hidden.
 assert.equal(backgroundMute.enabled,false);away();assert.equal(stage.gain.value,1);hide('hidden');assert.equal(stage.gain.value,1);hide('visible');back();
 // Ticked: silent behind another window and while hidden, sounding again in front; nothing is stopped.
 backgroundMute.set(true);assert.deepEqual([...rows],[['oddballz.petz-port.background-mute','true']]);assert.equal(stage.gain.value,1);
 away();assert.equal(stage.gain.value,0);back();assert.equal(stage.gain.value,1);
 hide('hidden');assert.equal(stage.gain.value,0);hide('visible');assert.equal(stage.gain.value,1);
 away();backgroundMute.set(false);assert.equal(stage.gain.value,1,'unticking while behind sounds at once');backgroundMute.set(true);assert.equal(stage.gain.value,0);back();
 assert.equal(output.samplesPlaying(),1);assert.equal(master.gain.value,1,'the kept levels are untouched');
 output.dispose();
 // The next visit starts with the kept choice, also when it starts behind another window.
 focused=false;const next=sharedOutput.createBrowserBackgroundMute({view:win,doc,storage:oddballzPreferenceStorage(win)});
 assert.equal(next.enabled,true);const later=audio(),muted=next.attach(new later.win.AudioContext());
 assert.equal(later.contexts[0].gains[0].gain.value,0);assert.equal(muted.destination,later.contexts[0].gains[0]);focused=true;
});

test('Play Sound Effects is no box of Sound Options: the Shell word stays set, and a kept "off" (profile row 43) becomes Mute once',async()=>{
 const {t}=createBrowserI18n();
 // The panel has the levels alone: Master first, Mute and the background mute last, no Play Sound Effects.
 const f=page(),kept=storage(),a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:kept});a.press();
 assert.ok(bindOddballzSoundOptions(f.doc,t,output.soundOptions,{enabled:false,set(){}}));
 f.control.fire('click');await settle();
 const inputs=f.all().filter(node=>node.tag==='input').map(node=>[node.type,node.getAttribute('aria-label')]);
 assert.equal(f.input('Play Sound Effects'),undefined);assert.equal(inputs[0][0],'range');assert.equal(inputs.filter(([type])=>type==='range').length,4);
 assert.deepEqual(inputs.filter(([type])=>type==='checkbox').map(([,label])=>label)[0],'Mute');
 assert.doesNotMatch(source('shared/browser-options-panels.js'),/soundChecks/,'the shared panel has no game-owned check boxes');
 f.button('Cancel').fire('click');await settle();
 // A player who had Play Sound Effects off: read once, the choice is Mute in the kept levels, and the row is on again.
 const writes=[],options=new Map([[43,0],[47,1]]),scene={creatureProfiles:{toyOptions:options},writeToyOptions:async rows=>{writes.push([...rows]);return true;}};
 assert.equal(output.soundOptions.snapshot().muted,false);
 assert.equal(retireOddballzSoundEffectsChoice(scene,output.soundOptions),true);
 assert.equal(output.soundOptions.snapshot().muted,true);assert.equal(a.contexts[0].gains[0].gain.value,0);
 assert.equal(JSON.parse(kept.rows.get('sound-output')).muted,true,'Mute is kept for the next visit');
 assert.deepEqual([options.get(43),options.get(47)],[1,1]);await settle();assert.deepEqual(writes,[[[43,1]]]);
 // The visible switch is the player's from then on: unmuting is kept, and nothing mutes again.
 output.soundOptions.apply({muted:false});
 assert.equal(retireOddballzSoundEffectsChoice(scene,output.soundOptions),false);
 assert.equal(output.soundOptions.snapshot().muted,false);await settle();assert.equal(writes.length,1);
 // A row that says on, no row, no profiles and no sound output: nothing to do, nothing thrown.
 for(const rows of [new Map([[43,1]]),new Map(),undefined])assert.equal(retireOddballzSoundEffectsChoice({creatureProfiles:rows&&{toyOptions:rows}},output.soundOptions),false);
 const silent={creatureProfiles:{toyOptions:new Map([[43,0]])}};
 assert.equal(retireOddballzSoundEffectsChoice(silent,null),true);assert.equal(silent.creatureProfiles.toyOptions.get(43),1);await settle();
 output.dispose();
 // The world no longer reads the row: the program's word +432 stays set (input.js), so the game starts its sounds.
 assert.doesNotMatch(source('oddballz/world.js').replace(/^\s*\/\/.*$/gm,''),/field432/);
 assert.match(source('oddballz/input.js'),/field432:1/);
});
