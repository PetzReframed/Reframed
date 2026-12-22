import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserSoundOutput,createBrowserSoundOptions,createBrowserBackgroundMute,BROWSER_SOUND_CHANNELS,BROWSER_BACKGROUND_MUTE_KEY,BROWSER_BACKGROUND_MUTE_CONTROL} from '../../web/petz/browser-sound-options.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserRemoteAudioContext} from '../../web/petz/browser-remote-audio.js';
import {setupAudio} from './browser-audio-fixture.mjs';

const categoryDefaults=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key})=>[key,100]));
function context(){
 const nodes=[],ctx={state:'running',currentTime:0,destination:{speaker:true},nodes,createBuffer(channels,frames,rate){assert.equal(this,ctx);const data=Array.from({length:channels},()=>new Float32Array(frames));return{numberOfChannels:channels,sampleRate:rate,length:frames,copyToChannel:(a,i)=>data[i].set(a),getChannelData:i=>data[i]};}};
 for(const name of ['createBufferSource','createGain','createChannelSplitter','createChannelMerger'])ctx[name]=function(){assert.equal(this,ctx);const n={kind:name,connections:[],gain:{value:1},playbackRate:{value:1},connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;},start(){},stop(){}};nodes.push(n);return n;};
 return ctx;
}
function storage(){const rows=new Map();return{rows,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};}
function fixture(){
 const saved=storage(),ctx=context(),output=createBrowserSoundOutput(ctx,{storage:saved,key:'sound'}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:saved,namespace:'options'}),world={...heap.hostServices,...platform.hostServices},owner=heap.registerStaticStorage(new Uint8Array(0x600));owner.fill(1,0x3ec,0x3ef);world.getShlGlobals=()=>owner;world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));return{saved,ctx,output,heap,platform,world,owner,options:createBrowserSoundOptions(world,output)};
}

for(const worker of [false,true])test(`master gain routes actual DirectSound buffers through ${worker?'remote worker':'main'} context without overwriting native volume`,()=>{
 const ctx=context(),saved=storage(),output=createBrowserSoundOutput(worker?createBrowserRemoteAudioContext(ctx):ctx,{storage:saved}),master=ctx.nodes[0],f=setupAudio(output.context);
 f.invoke(f.buffer,0x3c,-2000);f.invoke(f.buffer,0x30,0,0,1);
 const merge=ctx.nodes.find(n=>n.kind==='createChannelMerger'),channels=ctx.nodes.filter(n=>n.kind==='createGain').slice(1+BROWSER_SOUND_CHANNELS.length);
 assert.deepEqual(merge.connections,[master]);assert.deepEqual(master.connections,[ctx.destination]);assert.deepEqual(channels.map(n=>n.gain.value),[.1,.1]);
 output.setMaster({volume:25});assert.equal(master.gain.value,.25);output.setMaster({muted:true});assert.equal(master.gain.value,0);assert.equal(f.platform.inspect(f.buffer).playing,true);
 output.setMaster({muted:false});assert.equal(master.gain.value,.25);assert.deepEqual(channels.map(n=>n.gain.value),[.1,.1]);f.cleanup();output.dispose();output.dispose();assert.equal(master.disconnected,true);assert.equal(f.heap.diagnostics().allocatedBytes,0);assert.throws(()=>output.setMaster({volume:20}),/disposed/);
});

test('master preference reload, muted volume adjustment and failed persistence preserve real output state',()=>{
 const saved=storage(),first=createBrowserSoundOutput(context(),{storage:saved,key:'sound'});first.setMaster({volume:31,muted:true});first.setMaster({volume:72});first.dispose();const ctx=context(),next=createBrowserSoundOutput(ctx,{storage:saved,key:'sound'});assert.deepEqual(next.snapshot(),{...categoryDefaults,volume:72,muted:true});assert.equal(ctx.nodes[0].gain.value,0);
 saved.setItem=()=>{throw Error('quota');};assert.throws(()=>next.setMaster({muted:false}),/quota/);assert.deepEqual(next.snapshot(),{...categoryDefaults,volume:72,muted:true});assert.equal(ctx.nodes[0].gain.value,0);next.dispose();
});

test('native effects/area/focus options use actual Shell bytes and persisted original keys, reflecting General Options changes live',()=>{
 const f=fixture();assert.deepEqual(f.options.snapshot(),{...categoryDefaults,volume:100,muted:false,soundEffects:true,areaSounds:true,onlyWhenActive:true});
 f.options.apply({soundEffects:false,areaSounds:false,onlyWhenActive:false,volume:40});assert.deepEqual([...f.owner.subarray(0x3ec,0x3ef)],[0,0,0]);
 const fresh=createBrowserOptionPlatform({storage:f.saved,namespace:'options'}),reader=createNativeOptionStorage(fresh.hostServices);
 for(const name of ['Play Sound Effects','Play Area Sounds','Only Sound in Front']){const byte=Uint8Array.of(9);assert.equal(reader.read(f.world.global6658d0,name,byte,1,3,1),true);assert.equal(byte[0],0);}
 // General Options owns the same bytes and writer; no duplicate cached flags.
 f.owner[0x3ec]=1;new Uint8Array(f.owner.buffer)[0x3ee]=1;createNativeOptionWriting(f.world).write(f.world.global6658d0,'Play Sound Effects',f.owner.subarray(0x3ec,0x3ed),1,3);
 assert.deepEqual(f.options.snapshot(),{...categoryDefaults,volume:40,muted:false,soundEffects:true,areaSounds:false,onlyWhenActive:true});assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);assert.equal(fresh.diagnostics().openKeys,0);f.output.dispose();
});

test('invalid or unsupported controls reject before native preferences, persistence or gain changes',()=>{
 const f=fixture();for(const bad of [{music:false},{volume:101,soundEffects:false},{volume:NaN},{muted:1},{areaSounds:'false'},null,[]])assert.throws(()=>f.options.apply(bad));
 assert.equal(f.saved.rows.size,0);assert.deepEqual([...f.owner.subarray(0x3ec,0x3ef)],[1,1,1]);assert.equal(f.ctx.nodes[0].gain.value,1);f.output.dispose();
});

test('malformed browser-only master preference falls back without changing native options',()=>{
 for(const raw of ['{','null','{"version":1,"volume":-3,"muted":false}','{"version":1,"volume":20,"muted":"false"}']){const saved=storage();saved.setItem('sound',raw);const output=createBrowserSoundOutput(context(),{storage:saved,key:'sound'});assert.deepEqual(output.snapshot(),{...categoryDefaults,volume:100,muted:false});assert.equal(saved.getItem('sound'),raw);output.dispose();}
});

for(const worker of[false,true])test(`independent category levels update connected output, persist and dispose in ${worker?'remote':'main'} context`,()=>{
 const saved=storage(),ctx=context(),output=createBrowserSoundOutput(worker?createBrowserRemoteAudioContext(ctx):ctx,{storage:saved});
 const master=ctx.nodes[0],settings=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key},i)=>[key,i*17]));
 output.setMaster({volume:80,...settings});
 for(const {id,key}of BROWSER_SOUND_CHANNELS){const channel=output.destinationFor(id);assert.equal(channel.gain.value,settings[key]/100);assert.deepEqual(channel.connections,[master]);}
 const music=output.destinationFor('music'),effects=output.destinationFor('effects');output.setMaster({musicVolume:0});assert.equal(music.gain.value,0);assert.equal(effects.gain.value,.17);assert.equal(master.gain.value,.8);
 output.setMaster({muted:true,petsVolume:32});assert.equal(master.gain.value,0);assert.equal(output.destinationFor('pets').gain.value,.32);output.setMaster({muted:false});assert.equal(master.gain.value,.8);
 const next=createBrowserSoundOutput(context(),{storage:saved});assert.deepEqual(next.snapshot(),output.snapshot());
 const before=output.snapshot();saved.setItem=()=>{throw Error('quota');};assert.throws(()=>output.setMaster({miniGamesVolume:1}),/quota/);assert.deepEqual(output.snapshot(),before);assert.equal(output.destinationFor('miniGames').gain.value,.85);
 assert.throws(()=>output.destinationFor('unknown'),/Unknown sound category/);for(const {key}of BROWSER_SOUND_CHANNELS)for(const value of[-1,101,NaN,Infinity,'50'])assert.throws(()=>output.setMaster({[key]:value}));
 output.dispose();assert.ok(ctx.nodes.every(node=>node.disconnected));next.dispose();
});

test('version1 master preferences migrate with every category at full level',()=>{
 const saved=storage();saved.setItem('sound',JSON.stringify({version:1,volume:37,muted:true}));
 const output=createBrowserSoundOutput(context(),{storage:saved,key:'sound'});assert.deepEqual(output.snapshot(),{...categoryDefaults,volume:37,muted:true});output.setMaster({miniGamesVolume:23});
 assert.deepEqual(JSON.parse(saved.getItem('sound')),{version:2,...categoryDefaults,volume:37,muted:true,miniGamesVolume:23});output.dispose();
});

test('sound service applies category levels without changing native flags',()=>{
 const f=fixture(),before=[...f.owner.subarray(0x3ec,0x3ef)];const levels=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key},i)=>[key,10+i*10]));
 assert.deepEqual(f.options.apply(levels),{volume:100,muted:false,...levels,soundEffects:true,areaSounds:true,onlyWhenActive:true});assert.deepEqual([...f.owner.subarray(0x3ec,0x3ef)],before);assert.equal(f.platform.diagnostics().openKeys,0);f.output.dispose();
});

test('Mute when the game is in the background silences a page gain stage while hidden or unfocused, off by default and kept per browser',()=>{
 const listeners=t=>{const map=new Map();return Object.assign(t,{addEventListener(type,fn){map.set(type,[...(map.get(type)??[]),fn]);},fire(type){for(const fn of map.get(type)??[])fn();}});};
 const doc=listeners({visibilityState:'visible',hasFocus:()=>true}),view=listeners({document:doc}),rows=storage();
 const destination={kind:'destination'},ctx={destination,sampleRate:22050,createGain(){return{gain:{value:1},connect(to){this.to=to;}};},createBuffer(){return this;}};
 assert.equal(BROWSER_BACKGROUND_MUTE_KEY,'petz-port.background-mute');assert.equal(BROWSER_BACKGROUND_MUTE_CONTROL,'menu.options.sound_options.background_mute');
 const mute=createBrowserBackgroundMute({view,storage:rows}),wrapped=mute.attach(ctx),stage=wrapped.destination;
 assert.notEqual(stage,destination);assert.equal(stage.to,destination,'the stage feeds the real destination');assert.equal(wrapped.sampleRate,22050);assert.equal(wrapped.createBuffer(),ctx,'methods run on the real context');
 assert.equal(mute.enabled,false);view.fire('blur');assert.equal(stage.gain.value,1,'off: no change');assert.equal(rows.rows.size,0);view.fire('focus');
 mute.setTransientMute(true);view.fire('blur');view.fire('focus');
 assert.equal(stage.gain.value,0,'a temporary mute survives focus changes');
 assert.equal(mute.enabled,false);assert.equal(rows.rows.size,0);
 mute.setTransientMute(false);assert.equal(stage.gain.value,1);
 mute.set(true);assert.equal(rows.rows.get(BROWSER_BACKGROUND_MUTE_KEY),'true');assert.equal(stage.gain.value,1,'in front: audible');
 view.fire('blur');assert.equal(stage.gain.value,0,'window lost focus');
 mute.setTransientMute(true);mute.setTransientMute(false);
 assert.equal(stage.gain.value,0,'unmuting the pen respects background mute');view.fire('focus');assert.equal(stage.gain.value,1);
 doc.visibilityState='hidden';doc.fire('visibilitychange');assert.equal(stage.gain.value,0,'page hidden');doc.visibilityState='visible';doc.fire('visibilitychange');assert.equal(stage.gain.value,1);
 view.fire('blur');mute.set(false);assert.equal(stage.gain.value,1,'switching it off restores sound at once');assert.equal(rows.rows.get(BROWSER_BACKGROUND_MUTE_KEY),'false');
 assert.equal(createBrowserBackgroundMute({view,storage:rows}).enabled,false);rows.setItem(BROWSER_BACKGROUND_MUTE_KEY,'true');assert.equal(createBrowserBackgroundMute({view,storage:rows}).enabled,true,'a new page reads the stored choice');
 const hidden=createBrowserBackgroundMute({view,storage:rows,active:()=>false}),hiddenStage=hidden.attach(ctx).destination;view.fire('blur');assert.equal(hiddenStage.gain.value,1,'a hidden control never mutes');
 assert.deepEqual(hidden.snapshot(),{enabled:true,background:true,silent:false,gain:1});
});
