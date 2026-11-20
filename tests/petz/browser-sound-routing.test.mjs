import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyBrowserSound,createBrowserSoundRouting} from '../../web/petz/browser-sound-routing.js';
import {createNativeSoundCache} from '../../web/petz/native-sound-cache.js';
import {setupAudio} from './browser-audio-fixture.mjs';

test('source sound directories classify narrowly with slash/case/NUL normalization',()=>{
 for(const [path,category] of [
  ['.\\Art\\Sprites\\MiniGames\\Sounds\\FC_jinglewin.wav','miniGames'],
  ['C:\\Petz\\Ptzfiles\\Cat\\Sharedsnd\\all\\newcatfoot1.wav','pets'],
  ['Ptzfiles/dog/Sharedsnd/all/bark.wav','pets'],
  ['Art/Sprites/Area/Kitchen/Sounds/env_sinkon1.wav','ambience'],
  ['Resource/Songz/a.wav','music'],['Art/Sprites/Sounds/BirthMusic.wav','music'],
  ['Art/Sprites/Case/Sounds/CaseButt01.wav','interface'],
  ['Art/Sprites/Adpt/Sounds/AdptButt01.wav\0trailing','interface'],
  ['Art/Sprites/Sounds/camera.wav','interface'],
  ['Art/Sprites/MiniGames/Salon/Shower.wav','effects'],
  ['Art/Sprites/Toyz/MBox_H1/Sounds/lid1.wav','effects'],
  ['custom/birthmusic.wav','effects'],['unknown.wav','effects']])assert.equal(classifyBrowserSound(path),category,path);
});
test('cached replay routes before each Play with current mixer provenance, including shared mini-game assets',()=>{
 const buffer={},mixer={},gameMixer={},calls=[],world={global66bf70:{field28:gameMixer}};
 const router=createBrowserSoundRouting(world,{audio:{setDestination:(b,node)=>{assert.equal(b,buffer);calls.push(node);}},output:{destinationFor:category=>category}});
 Object.assign(world,router.hostServices,{enterSoundCache(){},leaveSoundCache(){},getSoundCache:()=>({count:1,slots:[slot]}),playSoundBuffer(){calls.push('play');return 0;}});
 const name={value:'Art/Sprites/Sounds/dropplain.wav'},slot={field0:name.value,field120:buffer,field124:0,field128:0,field12c:0,field134:0,handle:[0,1,1,0,0],field14c:0,flag150:0},fx={field0:0,field4:0,field8:0,flagc:0},cache=createNativeSoundCache({},world);
 cache.playCachedSound(mixer,name,fx,0);cache.playCachedSound(gameMixer,name,fx,0);
 assert.deepEqual(calls,['effects','play','miniGames','play']);
 assert.deepEqual(slot.handle,[0,1,1,0,0]);
});
test('cache routes selected audio bytes even if a later FX observation mutates the shared name buffer',()=>{
 const name={value:'Ptzfiles/cat/Sharedsnd/all/meow.wav'},buffer={},slot={field0:name.value,field120:buffer,field124:0,field128:0,field12c:0,field134:0,handle:[0,1,1,0,0],field14c:0,flag150:0},seen=[];
 const world={getSoundCache:()=>({count:1,slots:[slot]}),enterSoundCache(){},leaveSoundCache(){},routeNativeSoundBuffer(_b,meta){seen.push(classifyBrowserSound(meta.name));},playSoundBuffer(){return 0;}};
 const fx={field0:0,field4:0,field8:0,get flagc(){name.value='Art/Sprites/Case/Sounds/CaseButt01.wav';return 0;}};
 createNativeSoundCache({},world).playCachedSound({},name,fx,0);
 assert.deepEqual(seen,['pets']);
});
function context(){const nodes=[],ctx={state:'running',currentTime:0,destination:{master:true},nodes,createBuffer(channels,frames,rate){const data=Array.from({length:channels},()=>new Float32Array(frames));return {numberOfChannels:channels,sampleRate:rate,getChannelData:i=>data[i]};}};for(const name of ['createBufferSource','createGain','createChannelSplitter','createChannelMerger'])ctx[name]=()=>{const n={gain:{value:1},playbackRate:{value:1},connections:[],connect(target){this.connections.push(target);},disconnect(){this.connections=[];},start(){},stop(){}};nodes.push(n);return n;};return ctx;}
test('live buffer reroute preserves source/rate/native attenuation and destination survives a playing seek',()=>{
 const ctx=context(),f=setupAudio(ctx),a={bus:'pets'},b={bus:'miniGames'};
 f.platform.setDestination(f.buffer,a);f.invoke(f.buffer,0x3c,-2000);f.invoke(f.buffer,0x40,2000);f.invoke(f.buffer,0x44,44100);f.invoke(f.buffer,0x30,0,0,1);
 assert.deepEqual(ctx.nodes[4].connections,[a]);const source=ctx.nodes[0];
 f.platform.setDestination(f.buffer,b);assert.equal(ctx.nodes.length,5);assert.deepEqual(ctx.nodes[4].connections,[b]);assert.equal(source.playbackRate.value,2);assert.equal(ctx.nodes[3].gain.value,.1);assert.ok(Math.abs(ctx.nodes[2].gain.value-.01)<1e-12);
 f.invoke(f.buffer,0x34,2);assert.deepEqual(ctx.nodes[9].connections,[b]);assert.equal(ctx.nodes[5].loop,true);
 f.cleanup();assert.equal(f.heap.diagnostics().allocatedBytes,0);assert.throws(()=>f.platform.setDestination(f.buffer,a),/live owned/);
});
