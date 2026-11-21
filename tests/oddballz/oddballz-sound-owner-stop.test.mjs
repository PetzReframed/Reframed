//1018:1f02 only: loaded-table backend stop, then rand→shared WORD0d96.
//Real parsed table/queue/RNG; no audio device, WAV or complete sound owner.
import test from 'node:test';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as sound from '../../web/oddballz/sound-queue.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {readOddballzSoundTable} from '../../web/oddballz/sound-table.js';
import {createOddballzSoundQueue} from '../../web/oddballz/sound-queue.js';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
const api=()=>import('../../web/oddballz/sound-queue.js');
const table=()=>readOddballzSoundTable(new TextEncoder().encode('Sounds root path=Sounds\nvoice.wav\n\n'),'Stage');
const next=state=>(Math.imul(state,0x015a4e35)+1)>>>0;
const record=()=>new Uint8Array(272).fill(7);
test('public Shelf clears and queues the busy cue against the Wave deadline, then stops before close',async()=>{
 const {createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const names=Array.from({length:47},(_,i)=>'N'+i);
 const bytes=new Map();for(const [id,stem] of [[38,'EC_CLOS1'],[43,'EC_OPEN1'],[46,'EC_SUCK1']]){
  names[id]=stem+'.WAV';const wav=new Uint8Array(22000);wav[0]=id;bytes.set(names[id],wav);
 }
 const resources={table:new TextEncoder().encode('Sounds root path=Sounds\n'+names.join('\n')+'\n\n'),bytes};
 const events=[];let time=100;
 const output={get running(){return true;},playWave(data,flags){events.push([data?.[0]??null,flags]);return 1;}};
 const random={next(){events.push('rand');return 11;}};
 const shelf=createOddballzShelfSound(resources,output,random,()=>time);
 shelf.open();shelf.busy();time=850;shelf.busy();
 assert.deepEqual(events,[[43,7]]);
 time=851;shelf.busy();assert.deepEqual(events,[[43,7],[46,7]]);
 shelf.close();assert.deepEqual(events,[[43,7],[46,7],[null,0],'rand',[38,7]]);
});

test('a replaced playpen audio context resumes even while its predecessor is still pending',async()=>{
 const {createOddballzPlaypenWaveOutput}=await import('../../web/oddballz/shelf-sound.js');
 const contexts=[],listeners=new Map(),win={addEventListener:(type,fn)=>listeners.set(type,fn)};
 win.AudioContext=class{
  constructor(){this.state='suspended';this.destination={};this.resumes=0;contexts.push(this);}
  createBuffer(){} createBufferSource(){}
  resume(){this.resumes++;return new Promise(resolve=>{this.finishResume=resolve;});}
 };
 const output=createOddballzPlaypenWaveOutput(win);
 const tap=()=>listeners.get('pointerup')({isTrusted:true,pointerType:'touch'});
 tap();
 contexts[0].state='closed';
 tap();
 assert.deepEqual(contexts.map(context=>context.resumes),[1,1]);
 contexts[0].finishResume();await Promise.resolve();
 tap();
 assert.equal(contexts[1].resumes,1);
 contexts[1].state='running';contexts[1].finishResume();await Promise.resolve();
 assert.equal(output.running,true);
});

test('playpen Wave output opens only inside a trusted gesture, retries interruption and releases on pagehide',async()=>{
 const {createOddballzPlaypenWaveOutput}=await import('../../web/oddballz/shelf-sound.js');
 const events=new Map(),log=[],win={navigator:{userActivation:{isActive:false}},addEventListener(type,fn){events.set(type,fn);},removeEventListener(type){events.delete(type);}};
 let context;
 win.AudioContext=class{
  constructor(){log.push('opened');context=this;this.state='suspended';this.destination={};}
  createBuffer(){} createBufferSource(){} resume(){log.push('resume');this.state='running';return Promise.resolve();}
  close(){log.push('close');this.state='closed';return Promise.resolve();}
 };
 const output=createOddballzPlaypenWaveOutput(win);
 assert.equal(output.running,false);output.playWave(null,0);assert.deepEqual(log,[]);
 events.get('pointerdown')({isTrusted:true});win.navigator.userActivation.isActive=true;
 events.get('pointerup')({isTrusted:false});assert.deepEqual(log,[]);
 events.get('pointerup')({isTrusted:true});assert.equal(output.running,true);assert.deepEqual(log,['opened','resume']);
 await Promise.resolve();context.state='interrupted';events.get('keydown')({isTrusted:true});assert.equal(output.running,true);
 events.get('pagehide')({persisted:false});assert.equal(output.running,false);assert.deepEqual(log,['opened','resume','resume','close']);assert.equal(events.size,0);
});

test('shared Wave context admits each owner through its own table, active shell and queue deadlines',async()=>{
 const {createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const {createOddballzGrubJar}=await import('../../web/oddballz/physical-owner.js');
 const {createOddballzSprite}=await import('../../web/oddballz/egg.js');
 const {createOddballzShell}=await import('../../web/oddballz/input.js');
 const encode=names=>new TextEncoder().encode('Sounds root path=Sounds\n'+names.join('\n')+'\n\n');
 const defaults=Array(47).fill('MISSING.WAV');defaults[43]='EC_OPEN1.WAV';
 const grub='GR\\GR_FEAR1.WAV',waves=new Map();
 for(const [name,id] of [['EC_OPEN1.WAV',43],[grub,147]]){
  const bytes=new Uint8Array(22000);bytes[0]=id;waves.set(name,bytes);
 }
 const events=[],output={running:false,playWave(data,flags){events.push([data?.[0]??null,flags]);return 1;}},random={next:()=>12};
 const service=createOddballzShelfSound({table:encode(defaults),bytes:waves},output,random,()=>100);
 const shell=createOddballzShell({width:400,height:300});assert.equal(service.bindShell(shell),shell);
 const shelf=createOddballzSprite(1);
 const jar=createOddballzGrubJar({defaultSounds:encode(defaults)},{stageRoot:'',shelf,resolveSprite:()=>shelf,random,soundContext:service.soundContext});
 const grubSound=sound.createOddballzSoundOwner(service.soundContext.shared,{...service.soundContext,random});
 grubSound.setup(encode([...Array(147).fill('MISSING.WAV'),grub]),'');
 const request={loop:0,pan:0,pitch:100,volume:100,id:147,filenameFlag:0};
 assert.equal(grubSound.admit(request,shell),4);output.running=true;shell.active=false;
 // Port rule (owner, 2026-11-21): the sound's word +214 no longer follows the pointer's focus word, so a page that
 // is not in front still starts its sounds; the minimised word +216 still refuses them.
 assert.equal(shell.field214,1);shell.field216=1;
 assert.equal(grubSound.admit(request,shell),4);service.open();assert.deepEqual(events,[]);
 shell.active=true;assert.equal(grubSound.admit(request,shell),4);shell.field216=0;
 const packet=new Uint8Array(272),view=new DataView(packet.buffer);
 view.setInt16(14,147,true);grubSound.enqueue(packet);
 view.setInt16(14,43,true);jar.sound.enqueue(packet);
 assert.deepEqual(events,[[147,7],[43,7]]);assert.equal(grubSound.secondaryId,147);assert.equal(jar.sound.secondaryId,43);
 assert.equal(service.soundContext.shared.field6a72,2);
 grubSound.stop();assert.deepEqual(events.at(-1),[null,0]);assert.equal(service.soundContext.shared.epoch,12);
 jar.sound.expire();assert.equal(jar.sound.secondaryId,-1);assert.equal(jar.sound.epoch,12);
 packet.fill(0);packet.set(new TextEncoder().encode('\\Sounds\\'+grub),16);jar.sound.enqueue(packet);
 assert.deepEqual(events.at(-1),[147,7]);assert.equal(service.soundContext.shared.field6a72,0);
});
function loadedOwner(shared,platform,log){
 const owner=sound.createOddballzSoundOwner(shared,{platform,random:{next(){log.push('rand');return 11;}},readTicks:()=>0,play(){},onOverflow(){}});
 owner.table=table();return owner;
}

const stereoWave=()=>Uint8Array.from([82,73,70,70,40,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,2,0,17,43,0,0,34,86,0,0,2,0,8,0,100,97,116,97,4,0,0,0,0,255,128,64]);

function funnelPcmFixture(){
 const names=Array(47).fill('MISSING.WAV'),bytes=new Map();
 for(const [id,name] of [[38,'EC_CLOS1.WAV'],[43,'EC_OPEN1.WAV'],[46,'EC_SUCK1.WAV']]){
  names[id]=name;
  // The original Wave deadline uses file size / 22 minus 250 milliseconds.
  // Supply enough stereo PCM for a positive duration on that clock.
  const pcm=new Uint8Array(44+8192);
  pcm.set(stereoWave());
  const header=new DataView(pcm.buffer);
  header.setUint32(4,pcm.length-8,true);
  header.setUint32(40,pcm.length-44,true);
  pcm[44]=id;
  bytes.set(name,pcm);
 }
 return {table:new TextEncoder().encode('Sounds root path=Sounds\n'+names.join('\n')+'\n\n'),bytes};
}

const stockSoundManifest=new URL('../../resources/oddballz/common/base/module.json',import.meta.url);
for(const stock of [false,true])
test('mounted Wave output reuses decoded PCM across fresh native funnel admissions'+(stock?' with original waves':''),
 {skip:stock&&!existsSync(stockSoundManifest)&&'Original Oddballz assets are unavailable'},async()=>{
 const {createOddballzPlaypenWaveOutput,createOddballzShelfSound,loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const resources=stock?await loadOddballzShelfWaves(stockSharedWaveBundle([]).bundle):funnelPcmFixture();
 const buffers=[],sources=[],inputs=[],listeners=new Map(),contexts=[];
 class Audio{
  state='running';destination={};
  constructor(){contexts.push(this);}
  createBuffer(channels,frames){
   const rows=Array.from({length:channels},()=>new Float32Array(frames));
   const buffer={getChannelData:n=>rows[n]};buffers.push(buffer);return buffer;
  }
  createBufferSource(){
   const source={connect(){},start(){},stop(){this.stopped=true;},disconnect(){this.disconnected=true;}};
   sources.push(source);return source;
  }
 }
 const output=createOddballzPlaypenWaveOutput({AudioContext:Audio,addEventListener:(n,f)=>listeners.set(n,f),removeEventListener(){}});
 listeners.get('pointerdown')({type:'pointerdown',pointerType:'mouse',isTrusted:true});
 let clock=100;
 const shelf=createOddballzShelfSound(resources,{get running(){return output.running;},playWave(bytes,flags){
  if(bytes)inputs.push(bytes);return output.playWave(bytes,flags);
 }},{next:()=>11},()=>clock);
 shelf.open();
 for(let i=0;i<3;i++){clock+=60000;shelf.busy();}
 assert.equal(sources.length,4);assert.equal(new Set(inputs).size,4);
 for(const raw of inputs.slice(1))assert.equal(Buffer.compare(raw,resources.bytes.get('EC_SUCK1.WAV')),0);
 for(const source of sources.slice(0,3))assert.ok(source.stopped&&source.disconnected);
 assert.deepEqual(sources[1].buffer.getChannelData(0),sources[3].buffer.getChannelData(0));
 assert.equal(buffers.length,2,'one decode for open and one for the repeated busy sound');
 contexts[0].state='closed';
 listeners.get('pointerdown')({type:'pointerdown',pointerType:'mouse',isTrusted:true});
 clock+=60000;shelf.busy();
 assert.equal(contexts.length,2);assert.equal(buffers.length,3);
 assert.notEqual(sources[4].buffer,sources[3].buffer);
});

test('small PCM reuse observes mutations, failed starts and ineligible Wave storage',async()=>{
 const {createOddballzWaveDevice}=await import('../../web/oddballz/sound-wave.js');
 const sources=[];let startHook;
 const device=createOddballzWaveDevice({destination:{},createBuffer(channels,frames){
  const rows=Array.from({length:channels},()=>new Float32Array(frames));return {getChannelData:n=>rows[n]};
 },createBufferSource(){
  const source={connect(){},disconnect(){this.disconnected=true;},stop(){this.stopped=true;},start(){startHook?.();}};
  sources.push(source);return source;
 }},{cacheSmallPcm:true});
 const play=bytes=>{assert.equal(device.playWave(bytes,7),1);return sources.at(-1).buffer;};
 const old=stereoWave(),change=()=>{old[44]=128;};
 startHook=change;const first=play(old);startHook=null;
 assert.equal(first.getChannelData(0)[0],-1);
 const changed=play(old);assert.notEqual(changed,first);assert.equal(changed.getChannelData(0)[0],0);
 assert.equal(device.playWave(new Uint8Array(12),7),0);assert.ok(!sources.at(-1).stopped);
 assert.equal(device.playWave(null,0),1);assert.equal(play(old.slice()),changed);
 startHook=()=>{throw Error('audio start failed');};
 assert.throws(()=>play(stereoWave()),/audio start failed/);
 assert.ok(sources.at(-1).disconnected);startHook=null;assert.equal(play(old),changed);
 const large=new Uint8Array(32769);large.set(old);
 const shadow=old.slice();Object.defineProperty(shadow,'length',{value:old.length});
 const cases=[large,shadow];
 if(typeof SharedArrayBuffer==='function')cases.push(new Uint8Array(new SharedArrayBuffer(old.length)));
 if('resizable' in ArrayBuffer.prototype)cases.push(new Uint8Array(new ArrayBuffer(old.length,{maxByteLength:old.length+1})));
 for(const view of cases){view.set(old);assert.notEqual(play(view),play(view));}
 assert.notEqual(play(old),changed,'playing a different uncached input retires the old entry');
});

test('small PCM reuse reapplies the original playback rate on every replacement source',async()=>{
 const {createOddballzWaveDevice}=await import('../../web/oddballz/sound-wave.js');
 const rates=[],sources=[];
 const device=createOddballzWaveDevice({destination:{},sampleRate:48000,createBuffer(channels,frames,rate){
  rates.push(rate);
  if(rate===11025)throw Object.assign(Error('unsupported rate'),{name:'NotSupportedError'});
  const channelsData=Array.from({length:channels},()=>new Float32Array(frames));
  return {getChannelData:n=>channelsData[n]};
 },createBufferSource(){
  const source={playbackRate:{value:1},connect(){},start(){},stop(){},disconnect(){}};
  sources.push(source);return source;
 }},{cacheSmallPcm:true});
 for(let i=0;i<2;i++)assert.equal(device.playWave(stereoWave(),7),1);
 assert.deepEqual(rates,[11025,48000]);assert.deepEqual(sources.map(s=>s.playbackRate.value),[11025/48000,11025/48000]);
});

test('browser Wave device plays PCM bytes, replaces its one source and releases completed or stopped playback',async()=>{
 const {createOddballzWaveDevice}=await import('../../web/oddballz/sound-wave.js');
 const sources=[],context={
  destination:{},createBuffer(channels,length,rate){
   assert.deepEqual([channels,length,rate],[2,2,11025]);const rows=[new Float32Array(2),new Float32Array(2)];
   return {getChannelData:i=>rows[i],rows};
  },
  createBufferSource(){const s={events:[],connect(target){assert.equal(target,context.destination);this.events.push('connect');},start(){this.events.push('start');},stop(){this.events.push('stop');},disconnect(){this.events.push('disconnect');}};sources.push(s);return s;}
 };
 const bytes=stereoWave();
 const device=createOddballzWaveDevice(context);
 device.playWave(null,0);assert.deepEqual(sources,[]);
 device.playWave(bytes,7);const first=sources[0],stale=first.onended;
 assert.deepEqual(first.buffer.rows.map(row=>Array.from(row)),[[-1,0],[127/128,-0.5]]);
 device.playWave(bytes,7);const second=sources[1];
 assert.deepEqual(first.events,['connect','start','stop','disconnect']);stale();
 device.playWave(null,0);device.playWave(null,0);assert.deepEqual(second.events,['connect','start','stop','disconnect']);
 device.playWave(bytes,7);sources[2].onended();device.playWave(null,0);
 assert.deepEqual(sources[2].events,['connect','start','disconnect']);
});

test('browser Wave device disconnects a connected source after start failure and a later playback owns the slot',async()=>{
 const {createOddballzWaveDevice}=await import('../../web/oddballz/sound-wave.js');
 const failure=new DOMException('Cannot start','InvalidStateError'),sources=[],bytes=stereoWave();
 let lateEnded;
 const device=createOddballzWaveDevice({destination:{},createBuffer:()=>({getChannelData:()=>new Float32Array(2)}),
  createBufferSource(){
   const source={events:[],connect(){this.events.push('connect');},
    start(){this.events.push('start');if(sources.length===2){lateEnded=this.onended;throw failure;}},
    stop(){this.events.push('stop');},disconnect(){this.events.push('disconnect');}};
   sources.push(source);return source;
  }});
 device.playWave(bytes,7);
 assert.throws(()=>device.playWave(bytes,7),error=>error===failure);
 assert.equal(sources[1].onended,null);
 device.playWave(null,0);
 device.playWave(bytes,7);lateEnded();device.playWave(null,0);
 assert.deepEqual(sources.map(source=>source.events),[
  ['connect','start','stop','disconnect'],['connect','start','disconnect'],['connect','start','stop','disconnect']
 ]);
});

test('browser Wave device handles padded chunks and little-endian signed PCM in a resource view',async()=>{
 const {createOddballzWaveDevice}=await import('../../web/oddballz/sound-wave.js');
 const samples=new Float32Array(2),source={connect(){},start(){},disconnect(){}};
 const device=createOddballzWaveDevice({createBuffer(channels,frames,rate){
  assert.deepEqual([channels,frames,rate],[1,2,22050]);return {getChannelData:()=>samples};
 },createBufferSource:()=>source,destination:{}});
 const wav=Uint8Array.from([82,73,70,70,50,0,0,0,87,65,86,69,74,85,78,75,1,0,0,0,123,0,
  102,109,116,32,16,0,0,0,1,0,1,0,34,86,0,0,68,172,0,0,2,0,16,0,100,97,116,97,4,0,0,0,0,128,255,127]);
 const backing=new Uint8Array(wav.length+9);backing.set(wav,3);const view=backing.subarray(3,3+wav.length);
 assert.equal(device.playWave(view,7),1);view.fill(0);assert.deepEqual([...samples],[-1,32767/32768]);
 source.onended();assert.equal(device.playWave(view,7),0);
});

test('loaded owner selects the live Wave or HMI service before changing the shared epoch',()=>{
 for(const [disabled,ready,initialized,expected] of [
  [1,1,1,['wave']], [0,0,1,['ready','wave']], [0,1,0,['ready','wave']], [0,-1,1,['ready','handle','stopAll']]
 ]){
  const shared=sound.createOddballzSoundSharedState(),log=[];
  shared.field0d92=disabled;
  Object.defineProperty(shared,'field6a74',{get(){assert.ok(!disabled&&ready);return initialized;}});
  const platform={
   hmiDriverReady(){assert.equal(this,platform);log.push('ready');return ready;},
   hmiDriverHandle(){log.push('handle');return 0xfffe;},
   stopAllSamples(handle){assert.equal(this,platform);assert.equal(handle,0xfffe);log.push('stopAll');},
   playWave(pointer,flags){assert.equal(this,platform);assert.deepEqual([pointer,flags],[null,0]);log.push('wave');}
  };
  loadedOwner(shared,platform,log).stop();assert.deepEqual(log,[...expected,'rand']);assert.equal(shared.epoch,11);
 }
});

test('missing or asynchronous selected sound device operation fails before RNG',()=>{
 const shared=sound.createOddballzSoundSharedState(),log=[];
 shared.field0d92=0;shared.field6a74=1;
 const platform={hmiDriverReady:()=>1,hmiDriverHandle(){log.push('handle');return 2;}};
 const owner=loadedOwner(shared,platform,log);
 assert.throws(()=>owner.stop(),/stopAllSamples/);assert.deepEqual(log,['handle']);
 platform.stopAllSamples=()=>Promise.resolve();assert.throws(()=>owner.stop(),/synchronous/);assert.equal(shared.epoch,0);
});
function fixture(epoch=1){
 const shared=new Int16Array([epoch]),q=createOddballzSoundQueue({readTicks(){assert.fail('unexpected clock');},readEpoch:()=>shared[0],play(){assert.fail('unexpected playback');},onOverflow(){assert.fail('unexpected overflow');}});
 q.epoch=epoch;q.primaryId=7;q.secondaryId=8;q.enqueue(record());return{shared,q};
}

test('unloaded stop skips all backend access but consumes one real RNG draw and writes shared epoch',async()=>{
 const {stopOddballzSound:stop}=await api(),random=createOddballzRandom(1),events=[];
 stop(null,{get stopBackend(){assert.fail('unloaded table must not inspect backend');},random,writeEpoch(value){events.push([value,random.state]);}});
 const state=next(1);assert.deepEqual(events,[[(state>>>16)&0x7fff,state]]);assert.equal(random.next(),(next(state)>>>16)&0x7fff);
});

test('loaded stop invokes backend before the live RNG draw and shared epoch write',async()=>{
 const {stopOddballzSound:stop}=await api(),loaded=table(),random=createOddballzRandom(1),events=[],before=structuredClone(loaded);
 stop(loaded,{stopBackend(){events.push(['backend',random.state]);random.next();},random,writeEpoch(value){events.push(['epoch',value,random.state]);}});
 assert.deepEqual(events,[['backend',1],['epoch',(next(next(1))>>>16)&0x7fff,next(next(1))]]);
 assert.deepEqual(loaded,before);
});

test('stop leaves queue, admission IDs, deadlines and local epoch until existing expiry observes shared change',async()=>{
 const {stopOddballzSound:stop}=await api(),{shared,q}=fixture(),loaded=table();
 q.primaryDeadline=90;q.secondaryDeadline=80;
 stop(loaded,{stopBackend(){},random:createOddballzRandom(1),writeEpoch:value=>{shared[0]=value;}});
 assert.deepEqual([q.count,q.primaryId,q.secondaryId,q.primaryDeadline,q.secondaryDeadline,q.epoch],[1,7,8,90,80,1]);
 q.expire();assert.deepEqual([q.count,q.primaryId,q.secondaryId,q.primaryDeadline,q.secondaryDeadline,q.epoch],[1,-1,-1,90,80,shared[0]]);
 assert.equal(loaded.names[0],'voice.wav');
});

test('native clear then stop remains two operations and an epoch collision does not eagerly invalidate admission',async()=>{
 const {stopOddballzSound:stop}=await api(),first=(next(1)>>>16)&0x7fff,{shared,q}=fixture(first),seen=[];
 q.clear();stop(table(),{stopBackend(){seen.push([q.count,q.primaryId,q.secondaryId,q.epoch]);},random:createOddballzRandom(1),writeEpoch:value=>{shared[0]=value;}});
 q.expire();assert.deepEqual(seen,[[0,7,8,first]]);assert.deepEqual([q.count,q.primaryId,q.secondaryId,q.epoch],[0,7,8,first]);
});

test('backend failure preserves the original exception and skips RNG and shared epoch mutation',async()=>{
 const {stopOddballzSound:stop}=await api(),failure=Error('backend'),random=createOddballzRandom(1),{shared,q}=fixture();
 assert.throws(()=>stop(table(),{stopBackend(){throw failure;},random,writeEpoch:value=>{shared[0]=value;}}),error=>error===failure);
 assert.equal(random.state,1);assert.equal(shared[0],1);assert.equal(q.count,1);assert.equal(q.primaryId,7);
});

test('RNG and epoch writer failures retain preceding stop effects and original error identity',async()=>{
 const {stopOddballzSound:stop}=await api(),failure=Error('rng'),events=[];
 assert.throws(()=>stop(table(),{stopBackend(){events.push('backend');},random:{next(){events.push('rng');throw failure;}},writeEpoch(){assert.fail('RNG failed');}}),error=>error===failure);
 assert.deepEqual(events,['backend','rng']);
 const random=createOddballzRandom(1),writeFailure=Error('epoch');
 assert.throws(()=>stop(table(),{stopBackend(){events.push('backend2');},random,writeEpoch(){events.push('write');throw writeFailure;}}),error=>error===writeFailure);
 assert.equal(random.state,next(1));assert.deepEqual(events,['backend','rng','backend2','write']);
});

test('required callbacks are checked at their native operation boundary, not before earlier work',async()=>{
 const {stopOddballzSound:stop}=await api(),events=[],random=createOddballzRandom(1);
 assert.throws(()=>stop(table(),{random,writeEpoch(){}}),/stopBackend/);assert.equal(random.state,1);
 assert.throws(()=>stop(table(),{stopBackend(){events.push('backend');},writeEpoch(){}}),/random|RNG/);assert.deepEqual(events,['backend']);
 assert.throws(()=>stop(null,{random}),/writeEpoch/);assert.equal(random.state,next(1));
});

test('even an empty loaded table stops the backend and asynchronous callbacks remain an explicit boundary',async()=>{
 const {stopOddballzSound:stop}=await api(),empty=readOddballzSoundTable(new TextEncoder().encode('Sounds root path=Sounds\n\n'),'Stage'),events=[];
 stop(empty,{stopBackend(){events.push('backend');},random:{next:()=>0xffff},writeEpoch:value=>events.push(value)});
 assert.deepEqual(events,['backend',-1]);
 const random=createOddballzRandom(1);
 assert.throws(()=>stop(table(),{stopBackend(){return Promise.resolve();},random,writeEpoch(){assert.fail('async backend not supported');}}),/synchronous/);
 assert.equal(random.state,1);
});

test('stop preserves service method receivers and rejects an omitted table before callback access',async()=>{
 const {stopOddballzSound:stop}=await api(),live=createOddballzRandom(1),events=[];
 const random={next(){assert.equal(this,random);events.push('rng');return live.next();}};
 const context={random,stopBackend(){assert.equal(this,context);events.push('backend');},writeEpoch(value){assert.equal(this,context);events.push(value);}};
 stop(table(),context);assert.deepEqual(events,['backend','rng',(next(1)>>>16)&0x7fff]);
 assert.throws(()=>stop(undefined,{get stopBackend(){assert.fail('invalid table');},get random(){assert.fail('invalid table');}}),
  error=>error.name==='Error'&&/explicit table or null/.test(error.message));
});
