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
import {bindOddballzSoundOptions,createOddballzIntroMute,createOddballzNoCreatureMute,retireOddballzSoundEffectsChoice,ODDBALLZ_MENU} from '../../web/oddballz/app.js';
import {initializeOddballzTrayVoices,tickOddballzTrayVoices} from '../../web/oddballz/cat-sound.js';
import {ODDBALLZ_STATE,oddballzCatInEgg} from '../../web/oddballz/states.js';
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
 assert.match(source('petz/browser-options-panels.js'),/return createOptionsPanels\(\{container,sound,soundChannels:BROWSER_SOUND_CHANNELS,panels,i18n,onError,help\}\);/);
 assert.equal(typeof sharedPanels.createBrowserOptionsPanels,'function');
 // The Oddballz page builds no slider, check box or panel of its own, and keeps its levels through storage.js.
 const app=source('oddballz/app.js'),binder=app.slice(app.indexOf('export function bindOddballzSoundOptions'),app.indexOf('export function bindOddballzCleanup'));
 assert.match(binder,/createBrowserOptionsPanels\(\{container,i18n:\{t\},soundChannels:ODDBALLZ_SOUND_CHANNELS,/);assert.doesNotMatch(binder,/createElement/);
 assert.match(source('oddballz/shelf-sound.js'),/import \{createBrowserSoundOutput,createBrowserSoundLevels\} from '\.\.\/shared\/browser-sound-output\.js';/);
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
 // Automatic startup creates the context before any press and wakes it on the first trusted gesture when suspended.
 let resumes=0,allowResume=false;
 const auto=audio();
 auto.win.AudioContext=class extends auto.win.AudioContext{
  state='suspended';
  resume(){resumes++;if(!allowResume)return new Promise(()=>{});this.state='running';return Promise.resolve();}
 };
 const autoOut=createOddballzPlaypenWaveOutput(auto.win,{storage:kept});
 assert.equal(auto.contexts.length,0);
 autoOut.activate(null);
 assert.equal(auto.contexts.length,1);assert.equal(resumes,1);assert.equal(autoOut.running,false);
 allowResume=true;auto.press();
 assert.equal(auto.contexts.length,1);assert.equal(resumes,2);assert.equal(autoOut.running,true);
 autoOut.dispose();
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
  [['range','Master Volume'],['range','Oddballz Volume'],['range','Toys And Effects Volume'],['range','Music Volume'],['checkbox','Mute'],['checkbox','Mute When The Game Is In The Background']]);
 const [master,pets,,music]=a.contexts[0].gains;
 f.input('Oddballz Volume').value='25';f.input('Oddballz Volume').fire('input');await settle();assert.equal(pets.gain.value,.25);
 f.input('Mute When The Game Is In The Background').checked=true;f.input('Mute When The Game Is In The Background').fire('change');assert.equal(mute.enabled,true);
 f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.equal(pets.gain.value,1);assert.equal(mute.enabled,false);assert.deepEqual(output.soundOptions.snapshot(),defaults);
 f.control.fire('click');await settle();
 // The Pop Box panel's Music Volume writes the same levels: the open Sound Options shows it at once (the page test
 // of both windows is tests/petz/browser-music-volume-sync.test.mjs).
 assert.equal(output.soundOptions.apply({musicVolume:35}).musicVolume,35);assert.equal(f.input('Music Volume').value,'35');assert.equal(music.gain.value,.35);
 f.input('Music Volume').value='60';f.input('Music Volume').fire('input');f.input('Mute').checked=true;f.input('Mute').fire('change');await settle();
 assert.deepEqual([master.gain.value,music.gain.value],[0,.6]);
 // No Close button: the caption's X keeps the levels and closes.
 assert.equal(f.button('Close'),undefined);f.all().find(node=>node.className==='nd-close').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual(JSON.parse(kept.rows.get('sound-output')),{version:2,...defaults,musicVolume:60,muted:true});
 // A write carries only the level that was moved, and Cancel puts back only what was changed in the panel:
 // a level another window set meanwhile (the Pop Box panel's Music Volume) is kept.
 const written=[];
 f.control.fire('click');await settle();
 output.soundOptions.apply({musicVolume:45});assert.equal(f.input('Music Volume').value,'45');
 kept.setItem=(key,value)=>{written.push(JSON.parse(value));kept.rows.set(key,value);};
 f.input('Master Volume').value='80';f.input('Master Volume').fire('input');await settle();
 f.input('Mute').checked=false;f.input('Mute').fire('change');await settle();
 assert.deepEqual(written,[{version:2,...defaults,volume:80,musicVolume:45,muted:true},{version:2,...defaults,volume:80,musicVolume:45,muted:false}],'each alone, kept with the rest as it stands');
 assert.equal(master.gain.value,.8);
 f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual(output.soundOptions.snapshot(),{...defaults,musicVolume:45,muted:true});assert.deepEqual([master.gain.value,music.gain.value],[0,.45]);
 assert.deepEqual(JSON.parse(kept.rows.get('sound-output')),{version:2,...defaults,musicVolume:45,muted:true});
 // A stopped playpen takes its panel away.
 f.control.fire('click');await settle();assert.ok(f.overlay());abort.abort();assert.equal(f.overlay(),undefined);
 output.dispose();
});

test('Mute When The Game Is In The Background: the shared stage silences both Oddballz outputs while the page is hidden or its window is not in front, and the choice is kept',()=>{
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
 // A game's own check boxes come through the panel's checks (Oddballz: "Mute Oddballz In Their Eggs", below); Petz 5 gives none.
 assert.doesNotMatch(source('petz/browser-options-panels.js'),/checks/);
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

test('Mute Oddballz In Their Eggs: only an Oddball sound that starts while the creature is in its egg is silenced; the shelf, the toys, the tunes and a creature that is out are heard',()=>{
 const rows=new Map(),win={localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)}};
 const cat={sm:{state:ODDBALLZ_STATE.inEgg}};let made=null,started=0;
 const eggVoices=createOddballzNoCreatureMute(oddballzPreferenceStorage(win),()=>made);
 const a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:oddballzPreferenceStorage(win),eggVoices});a.press();
 const [context]=a.contexts,[master,pets,effects,music,inEgg]=context.gains;
 // One more gain, in front of the Oddball kind's alone; the master and the other kinds are as without the box.
 assert.equal(context.gains.length,5);assert.equal(inEgg.to,pets);assert.equal(master.to,context.destination);for(const node of [pets,effects,music])assert.equal(node.to,master);
 const start=category=>{assert.ok(output.startSample({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category},()=>{})>=0);started++;return context.sources.at(-1).to;};
 // Unticked (as at first): an egg's voice from the tray takes the in-egg gain, which is 1. Before there is a playpen nothing does.
 assert.deepEqual([eggVoices.enabled,inEgg.gain.value],[false,1]);assert.equal(start('pets'),pets);
 made={cat};assert.equal(start('pets'),inEgg);
 // Ticked: at once (a voice already sounding from the tray falls silent), and kept.
 eggVoices.set(true);assert.deepEqual([...rows],[['oddballz.sound-no-creature-mute','true']]);assert.equal(inEgg.gain.value,0);
 // With the creature in its egg: the Oddball kind is silent; a toy or the shelf, a tune and a sound without a kind are heard.
 assert.deepEqual([start('pets'),start('effects'),start('music'),start(undefined)],[inEgg,effects,music,effects]);
 assert.deepEqual([master,pets,effects,music].map(node=>node.gain.value),[1,1,1,1],'no level is changed');
 // From the hatch (exitEgg) until it is back in its egg (through enterEgg or the funnel) its sounds are heard.
 for(const [state,to] of [[ODDBALLZ_STATE.exitEgg,pets],[ODDBALLZ_STATE.passTheTime,pets],[ODDBALLZ_STATE.dangling,pets],[ODDBALLZ_STATE.enterEgg,pets],
  [ODDBALLZ_STATE.inEgg,inEgg],[ODDBALLZ_STATE.exitEgg,pets],[ODDBALLZ_STATE.suckedIntoFunnel,pets],[ODDBALLZ_STATE.jumpInFunnel,pets],[ODDBALLZ_STATE.inEgg,inEgg]]){
  cat.sm.state=state;assert.equal(start('pets'),to,'state '+state.toString(16));assert.equal(oddballzCatInEgg(cat),to===inEgg);
  assert.equal(start('effects'),effects);assert.equal(start('music'),music);
 }
 // Nothing is stopped or refused, and the kept levels are untouched.
 assert.equal(output.samplesPlaying(),started);assert.deepEqual(output.soundOptions.snapshot(),defaults);
 eggVoices.set(false);assert.equal(inEgg.gain.value,1,'unticking sounds at once');assert.equal(rows.get('oddballz.sound-no-creature-mute'),'false');eggVoices.set(true);
 // A playpen without a creature has no egg to be in.
 made={};assert.equal(start('pets'),pets);made={cat};
 output.dispose();
 // The next visit starts with the kept choice; the background mute keeps its place before the speaker.
 const next=createOddballzNoCreatureMute(oddballzPreferenceStorage(win),()=>({cat}));assert.equal(next.enabled,true);
 const backgroundMute={attach(audioContext){const node=audioContext.createGain();node.connect(audioContext.destination);
  return new Proxy(audioContext,{get:(target,name)=>name==='destination'?node:typeof target[name]==='function'?target[name].bind(target):target[name]});}};
 const b=audio(),again=createOddballzPlaypenWaveOutput(b.win,{storage:oddballzPreferenceStorage(win),backgroundMute,eggVoices:next});b.press();
 const [stage,levels,kind,,,quiet]=b.contexts[0].gains;
 assert.equal(b.contexts[0].gains.length,6);assert.deepEqual([quiet.gain.value,quiet.to,levels.to,stage.to],[0,kind,stage,b.contexts[0].destination]);
 again.dispose();
 // The shared output has no stage of its own for this: the whole output is never silenced by the box.
 assert.doesNotMatch(source('shared/browser-sound-output.js'),/createBrowserSoundGate/);
});

test('Mute Oddballz In Their Eggs on the single Wave slot: an Oddball sound that would start in the egg is not sounded, every other file is',()=>{
 const kept=storage(),cat={sm:{state:ODDBALLZ_STATE.inEgg}},eggVoices=createOddballzNoCreatureMute(kept,()=>({cat}));
 const a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:kept,eggVoices});a.press();
 const [context]=a.contexts,[master]=context.gains,sounded=()=>context.sources.length;
 // Unticked: every kind sounds through the master.
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(sounded(),1);assert.equal(context.sources[0].to,master);
 eggVoices.set(true);
 // Ticked, in the egg: the slot takes the Oddball sound as silence (the answer is the same); the others sound.
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(sounded(),1);
 assert.equal(output.playWave(wav(64),7,'effects'),1);assert.equal(output.playWave(wav(64),7,'music'),1);assert.equal(output.playWave(wav(64),7),1);assert.equal(sounded(),4);
 // Out of the egg its sounds are heard.
 cat.sm.state=ODDBALLZ_STATE.exitEgg;assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(sounded(),5);
 output.dispose();
 // The program's Wave branch (1018:1580: open, read into a locked block, play) tells the output the kind of the file it read.
 const played=[],fake={running:true,playWave(bytes,flags,category){played.push([bytes===null?null:bytes.length,flags,category]);return 1;},samplesPlaying:()=>0,startSample:()=>-1,stopAllSamples(){}};
 const tone=wav(100),table=new TextEncoder().encode('Sounds root path=Sounds\n'+Array.from({length:45},(_,i)=>'S'+i+'.WAV').join('\n')+'\n\n');
 const service=createOddballzShelfSound({table,bytes:new Map([['S0.WAV',tone]]),sharedCatWaves:new Map([['THUD1',tone]]),popBoxSongs:new Map([['\\songs\\JB_TUNE1.WAV',tone]])},fake,{next:()=>0},()=>100);
 const {platform}=service.soundContext;
 for(const path of ['\\Sounds\\S0.WAV','\\.\\SOUNDS\\THUD1.WAV','\\songs\\JB_TUNE1.WAV']){
  const size={},handle=platform.openFile(path,0,size),block=platform.lockGlobal(platform.allocateGlobal(2,size.value));
  platform.readFile(handle,block,size.value);platform.closeFile(handle);platform.playWave(block,7);
 }
 platform.playWave(null,0);
 assert.deepEqual(played,[[144,7,'effects'],[144,7,'pets'],[144,7,'music'],[null,0,undefined]]);
});

test('Mute Oddballz In Their Eggs with several creatures: the ones that are out are heard while another, the first one too, is back in its egg',()=>{
 // The case: with the box ticked, the first creature back in its egg while others are out. The box asked the first
 // creature alone, so every creature's voice was silent until the first was out again.
 const kept=storage(),inEgg=()=>({sm:{state:ODDBALLZ_STATE.inEgg}}),first=inEgg(),second=inEgg(),third=inEgg();
 // The world as world.js makes it: the first creature is the world's own, and allUnits lists every creature made.
 const world={cat:first,allUnits:[{cat:first},{cat:second},{cat:third}]},eggVoices=createOddballzNoCreatureMute(kept,()=>world);
 const a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:kept,eggVoices});a.press();
 const [context]=a.contexts,[,pets,effects,,quiet]=context.gains;
 const start=category=>{assert.ok(output.startSample({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category},()=>{})>=0);return context.sources.at(-1).to;};
 eggVoices.set(true);assert.equal(quiet.gain.value,0);
 const heard=()=>start('pets')===pets;
 // Everyone in an egg: the eggs' voices from the tray are the silenced ones.
 assert.deepEqual([eggVoices.inEgg(),heard()],[true,false]);
 // The first creature out, then the others beside it: heard.
 first.sm.state=ODDBALLZ_STATE.exitEgg;assert.deepEqual([eggVoices.inEgg(),heard()],[false,true]);
 first.sm.state=ODDBALLZ_STATE.passTheTime;second.sm.state=third.sm.state=ODDBALLZ_STATE.passTheTime;assert.equal(heard(),true);
 // The first one back in its egg while the others play: they are still heard (they were silent before the fix).
 first.sm.state=ODDBALLZ_STATE.enterEgg;assert.equal(heard(),true);
 first.sm.state=ODDBALLZ_STATE.inEgg;assert.deepEqual([eggVoices.inEgg(),heard()],[false,true]);
 // Its egg taken out again and wobbling (still in the egg), then hatched: heard throughout.
 assert.equal(heard(),true);first.sm.state=ODDBALLZ_STATE.exitEgg;assert.equal(heard(),true);
 // The mirror: another one home while the first stays out; then only one left out; then nobody.
 first.sm.state=ODDBALLZ_STATE.passTheTime;second.sm.state=ODDBALLZ_STATE.inEgg;assert.equal(heard(),true);
 first.sm.state=ODDBALLZ_STATE.inEgg;assert.equal(heard(),true,'the third is still out');
 third.sm.state=ODDBALLZ_STATE.jumpInFunnel;assert.equal(heard(),true);
 third.sm.state=ODDBALLZ_STATE.inEgg;assert.deepEqual([eggVoices.inEgg(),heard()],[true,false]);
 // The shelf and the toys never pass that gain.
 assert.equal(start('effects'),effects);
 // The single Wave slot follows the same answer.
 second.sm.state=ODDBALLZ_STATE.passTheTime;const sounded=context.sources.length;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,sounded+1,'sounded: a creature is out');
 second.sm.state=ODDBALLZ_STATE.inEgg;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,sounded+1,'not sounded: everyone is in an egg');
 // One creature, as the playpen starts (allUnits is the world itself): as before.
 const alone={cat:inEgg()};alone.allUnits=[alone];
 const single=createOddballzNoCreatureMute(kept,()=>alone);
 assert.equal(single.inEgg(),true);alone.cat.sm.state=ODDBALLZ_STATE.dangling;assert.equal(single.inEgg(),false);
 output.dispose();
});

test('Mute Oddballz In Their Eggs is the third check box of Sound Options, after the background mute: set at once, put back by Cancel, kept by Close, Escape and the caption X',async()=>{
 const f=page(),kept=storage(),a=audio(),cat={sm:{state:ODDBALLZ_STATE.inEgg}};
 const eggVoices=createOddballzNoCreatureMute(kept,()=>({cat})),output=createOddballzPlaypenWaveOutput(a.win,{storage:kept,eggVoices});a.press();
 const background=(()=>{let on=false;return{get enabled(){return on;},set(value){on=value;}};})(),{t}=createBrowserI18n(),[master,,,,inEgg]=a.contexts[0].gains;
 assert.ok(bindOddballzSoundOptions(f.doc,t,output.soundOptions,background,null,eggVoices));
 f.control.fire('click');await settle();
 assert.deepEqual(f.all().filter(node=>node.tag==='input'&&node.type==='checkbox').map(node=>node.getAttribute('aria-label')),
  ['Mute','Mute When The Game Is In The Background','Mute Oddballz In Their Eggs']);
 const box=()=>f.input('Mute Oddballz In Their Eggs');
 assert.deepEqual([box().checked,box().disabled,eggVoices.enabled,inEgg.gain.value],[false,false,false,1],'off by default');
 // Ticked: at once. Cancel puts back what the panel opened with.
 box().checked=true;box().fire('change');assert.deepEqual([eggVoices.enabled,inEgg.gain.value,master.gain.value,kept.rows.get('sound-no-creature-mute')],[true,0,1,'true']);
 f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual([eggVoices.enabled,inEgg.gain.value,kept.rows.get('sound-no-creature-mute')],[false,1,'false']);
 // The caption's X keeps it, and the panel opens with it the next time.
 f.control.fire('click');await settle();box().checked=true;box().fire('change');f.all().find(node=>node.className==='nd-close').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual([eggVoices.enabled,inEgg.gain.value],[true,0]);
 f.control.fire('click');await settle();assert.equal(box().checked,true);
 // Escape and the caption's X keep a change too; only Cancel puts it back.
 box().checked=false;box().fire('change');f.overlay().fire('keydown',{key:'Escape'});await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual([eggVoices.enabled,inEgg.gain.value,kept.rows.get('sound-no-creature-mute')],[false,1,'false']);
 f.control.fire('click');await settle();assert.equal(box().checked,false);
 box().checked=true;box().fire('change');f.all().find(node=>node.className==='nd-close').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual([eggVoices.enabled,inEgg.gain.value],[true,0]);
 f.control.fire('click');await settle();assert.equal(box().checked,true);
 // The other controls are as they were: the box changes no level and no other choice.
 assert.deepEqual(output.soundOptions.snapshot(),defaults);assert.equal(background.enabled,false);
 f.all().find(node=>node.className==='nd-close').fire('click');await settle();assert.equal(eggVoices.enabled,true);
 output.dispose();
 // Without it (a caller that gives none) the panel has Petz 5's two boxes alone.
 const plain=page(),c=audio(),other=createOddballzPlaypenWaveOutput(c.win,{storage:storage()});c.press();
 assert.ok(bindOddballzSoundOptions(plain.doc,t,other.soundOptions,background));plain.control.fire('click');await settle();
 assert.deepEqual(plain.all().filter(node=>node.tag==='input'&&node.type==='checkbox').map(node=>node.getAttribute('aria-label')),['Mute','Mute When The Game Is In The Background']);
 other.dispose();
});

test('Mute Intro is on by default and split out from Mute Oddballz In Their Eggs across the startup tray greeting and Welcome window',()=>{
 const rows=new Map(),win={localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value)}};
 const preferences=oddballzPreferenceStorage(win);
 let welcome=true;
 const rolls=[],w={
  cat:{sm:{state:ODDBALLZ_STATE.inEgg}},
  crate:{tray:1,eggs:[{tray:1,slot:1,code:'WA'}],out:[]},
  random:{next:()=>rolls.length?rolls.shift():0},
  shelfSound:{hasTrayVoice:()=>true},
  scene:{catSoundTables:new Map([['\\ptzfiles\\odd\\wa\\wa_snd.txt',new Uint8Array(0)]])}
 };
 initializeOddballzTrayVoices(w);
 assert.equal(w.crate.startupVoices,true);
 const introVoices=createOddballzIntroMute(preferences,()=>w,()=>welcome);
 const eggVoices=createOddballzNoCreatureMute(preferences,()=>w);
 // Defaults: Mute Intro is on, Mute Oddballz In Their Eggs is off.
 assert.deepEqual([introVoices.enabled,eggVoices.enabled],[true,false]);
 const a=audio(),output=createOddballzPlaypenWaveOutput(a.win,{storage:preferences,introVoices,eggVoices});a.press();
 const [context]=a.contexts,[master,pets,effects,music,introGain,inEggGain]=context.gains;
 assert.equal(context.gains.length,6);
 assert.deepEqual([introGain.to,inEggGain.to,introGain.gain.value,inEggGain.gain.value],[pets,pets,0,1]);
 const start=category=>{assert.ok(output.startSample({bytes:wav(2244),channels:1,field10:2200,field38:22050,field3c:8,category},()=>{})>=0);return context.sources.at(-1).to;};
 const audible=node=>node===pets?1:node.gain.value;
 // 1. Startup tray greeting + Welcome open: in-egg voice goes to introGain (silent by default); effects and music unaffected.
 assert.equal(introVoices.inIntro(),true);
 assert.deepEqual([start('pets'),start('effects'),start('music')],[introGain,effects,music]);
 assert.equal(audible(start('pets')),0);
 // 2. Welcome closed while the twelve-slot startup walk is still running: still in intro.
 welcome=false;
 assert.equal(introVoices.inIntro(),true);
 assert.equal(start('pets'),introGain);
 // Split check while still in startup walk: Mute Intro OFF + Mute Oddballz In Their Eggs ON -> intro is HEARD!
 introVoices.set(false);eggVoices.set(true);
 assert.deepEqual([rows.get('oddballz.sound-intro-mute'),rows.get('oddballz.sound-no-creature-mute')],['false','true']);
 assert.deepEqual([introGain.gain.value,inEggGain.gain.value],[1,0]);
 assert.equal(start('pets'),introGain);
 assert.equal(audible(start('pets')),1,'intro voice stays heard when Mute Intro is off even with Mute Oddballz In Their Eggs on');
 // Single Wave slot matches during intro: heard with (Mute Intro off, Mute Eggs on), silent with (Mute Intro on, Mute Eggs off).
 let waveCount=context.sources.length;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,waveCount+1);
 introVoices.set(true);eggVoices.set(false);
 waveCount=context.sources.length;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,waveCount,'muted on Wave slot during intro');
 // 3. Finish the twelve-slot startup walk: startupVoices clears at slot 12, leaving normal gameplay.
 while(w.cat.field9259!==-2)tickOddballzTrayVoices(w);
 assert.equal(w.crate.startupVoices,false);
 assert.equal(introVoices.inIntro(),false);
 // Default (Mute Intro on, Mute Eggs off): post-intro in-egg voices go to inEggGain (heard!).
 assert.equal(start('pets'),inEggGain);
 assert.equal(audible(start('pets')),1);
 waveCount=context.sources.length;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,waveCount+1,'heard on Wave slot after intro');
 // Swap to (Mute Intro off, Mute Eggs on): post-intro in-egg voices are silenced!
 introVoices.set(false);eggVoices.set(true);
 assert.equal(audible(start('pets')),0);
 waveCount=context.sources.length;
 assert.equal(output.playWave(wav(64),7,'pets'),1);assert.equal(context.sources.length,waveCount,'muted on Wave slot after intro when Mute Eggs is on');
 // 4. While the Welcome window is open, even after startupVoices ended, in-egg voices belong to Mute Intro.
 welcome=true;
 assert.equal(introVoices.inIntro(),true);
 assert.equal(start('pets'),introGain);
 assert.equal(audible(start('pets')),1,'Mute Intro is off, so Welcome-open voices are heard despite Mute Eggs being on');
 introVoices.set(true);eggVoices.set(false);
 assert.equal(audible(start('pets')),0,'Mute Intro is on, so Welcome-open voices are muted despite Mute Eggs being off');
 // A hatched creature out on the floor is heard even if Welcome remained open.
 w.cat.sm.state=ODDBALLZ_STATE.passTheTime;
 assert.equal(introVoices.inIntro(),false);
 assert.equal(start('pets'),pets);
 w.cat.sm.state=ODDBALLZ_STATE.inEgg;welcome=false;
 // 5. Taking an egg out early during startup immediately leaves intro for the pickup voice (with Welcome closed) and clears startupVoices.
 initializeOddballzTrayVoices(w);assert.equal(w.crate.startupVoices,true);
 w.crate.out=[{tray:1,slot:0}];
 assert.equal(introVoices.inIntro(),false,'egg pickup voice with crate.out non-empty is not treated as startup tray greeting');
 assert.equal(start('pets'),inEggGain);
 tickOddballzTrayVoices(w);
 assert.equal(w.crate.startupVoices,false);
 w.crate.out=[];
 assert.equal(introVoices.inIntro(),false,'later tray turns after an early egg pickup do not re-enter startup intro');
 assert.equal(master.gain.value,1);
 output.dispose();
 // Kept preference persists across restarts when turned off.
 introVoices.set(false);
 assert.equal(createOddballzIntroMute(preferences,()=>w).enabled,false);
});

test('Sound Options shows Mute Intro (ticked by default) before Mute Oddballz In Their Eggs (unticked by default), with live preview and Cancel rollback',async()=>{
 const f=page(),kept=storage(),a=audio(),cat={sm:{state:ODDBALLZ_STATE.inEgg}},world={cat,crate:{startupVoices:true,out:[]}};
 const introVoices=createOddballzIntroMute(kept,()=>world),eggVoices=createOddballzNoCreatureMute(kept,()=>world);
 const output=createOddballzPlaypenWaveOutput(a.win,{storage:kept,introVoices,eggVoices});a.press();
 const background=(()=>{let on=false;return{get enabled(){return on;},set(value){on=value;}};})(),{t}=createBrowserI18n();
 const [,,,,introGain,inEggGain]=a.contexts[0].gains;
 assert.ok(bindOddballzSoundOptions(f.doc,t,output.soundOptions,background,null,eggVoices,null,introVoices));
 f.control.fire('click');await settle();
 assert.deepEqual(f.all().filter(node=>node.tag==='input'&&node.type==='checkbox').map(node=>node.getAttribute('aria-label')),
  ['Mute','Mute When The Game Is In The Background','Mute Intro','Mute Oddballz In Their Eggs']);
 const introBox=()=>f.input('Mute Intro'),eggBox=()=>f.input('Mute Oddballz In Their Eggs');
 assert.deepEqual([introBox().checked,eggBox().checked,introGain.gain.value,inEggGain.gain.value],[true,false,0,1]);
 // Untick Mute Intro and tick Mute Oddballz In Their Eggs: takes effect at once; Cancel puts both back.
 introBox().checked=false;introBox().fire('change');
 eggBox().checked=true;eggBox().fire('change');
 assert.deepEqual([introVoices.enabled,eggVoices.enabled,introGain.gain.value,inEggGain.gain.value,kept.rows.get('sound-intro-mute'),kept.rows.get('sound-no-creature-mute')],
  [false,true,1,0,'false','true']);
 f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);
 assert.deepEqual([introVoices.enabled,eggVoices.enabled,introGain.gain.value,inEggGain.gain.value,kept.rows.get('sound-intro-mute'),kept.rows.get('sound-no-creature-mute')],
  [true,false,0,1,'true','false']);
 // Reopen, untick Mute Intro and keep via Escape.
 f.control.fire('click');await settle();
 assert.deepEqual([introBox().checked,eggBox().checked],[true,false]);
 introBox().checked=false;introBox().fire('change');
 f.overlay().fire('keydown',{key:'Escape'});await settle();
 assert.equal(f.overlay(),undefined);
 assert.deepEqual([introVoices.enabled,eggVoices.enabled,introGain.gain.value,inEggGain.gain.value,kept.rows.get('sound-intro-mute')],[false,false,1,1,'false']);
 output.dispose();
});
