// The playpen's mixing output: 1018:1580 through the mounted sound service and
// the Web Audio device behind its HMI calls. The audio context is a recording
// stand-in; no audio device is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createOddballzPlaypenWaveOutput,createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';

// Unsigned 8-bit mono PCM behind one 44-byte header.
function wav(dataBytes,rate=22050){
 const bytes=new Uint8Array(44+dataBytes),view=new DataView(bytes.buffer);
 bytes.set([82,73,70,70],0);view.setUint32(4,36+dataBytes,true);bytes.set([87,65,86,69,102,109,116,32],8);
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate,true);view.setUint16(32,1,true);view.setUint16(34,8,true);
 bytes.set([100,97,116,97],36);view.setUint32(40,dataBytes,true);
 for(let i=0;i<dataBytes;i++)bytes[44+i]=(i*7)&255;
 return bytes;
}
// 11c8:057e keeps the data length less 0x2c: 2200 bytes, 100 ms on 1580's clock.
const tone=wav(2244),toneFrames=2200,toneSeconds=toneFrames/22050,audioTime=5;

function mount({resources,mixing=true,replace=[]}={}){
 const sources=[],listeners=new Map();
 class Audio{
  state='running';destination={};currentTime=audioTime;
  createBuffer(channels,frames,rate){
   const rows=Array.from({length:channels},()=>new Float32Array(frames));
   return {frames,rate,getChannelData:n=>rows[n]};
  }
  createBufferSource(){
   const source={events:[],connect(){},start(){this.events.push('start');},
    stop(when){this.events.push(when===undefined?'stop':['stop',when]);},disconnect(){this.events.push('disconnect');}};
   sources.push(source);return source;
  }
 }
 const device=createOddballzPlaypenWaveOutput({AudioContext:Audio,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener(){}});
 listeners.get('pointerdown')({type:'pointerdown',pointerType:'mouse',isTrusted:true});
 // Without the mixing services the output is a machine whose HMI driver does not open.
 const output=mixing?device:{get running(){return device.running;},playWave:(bytes,flags)=>device.playWave(bytes,flags)};
 const names=Array.from({length:45},(_,i)=>'S'+i+'.WAV'),bytes=new Map(names.map(name=>[name,tone]));
 for(const [name,data] of replace){if(data)bytes.set(name,data);else bytes.delete(name);}
 const table=new TextEncoder().encode('Sounds root path=Sounds\n'+names.join('\n')+'\n\n');
 const f={sources,device,clock:100,draws:0};
 const random={next(){f.draws++;return 11;}};
 const service=createOddballzShelfSound(resources??{table,bytes},output,random,()=>f.clock);
 const shell=service.bindShell({active:true}),shared=service.soundContext.shared;
 // Owners are made before any sound: their setup clears the shared row IDs.
 const owner=()=>{const made=createOddballzSoundOwner(shared,{...service.soundContext,random});made.setup(table,'');return made;};
 const play=(from,id,loop=0)=>from.admit({loop,pan:0,pitch:100,volume:100,id,filenameFlag:0},shell);
 return Object.assign(f,{service,shell,shared,owner,play});
}

test('two owners and one owner twice sound together, each from the bytes the HMI loader selects',()=>{
 const f=mount(),a=f.owner(),b=f.owner();
 assert.equal(f.play(a,0),0);assert.equal(f.play(b,1),0);assert.equal(f.play(a,2),0);
 assert.equal(f.sources.length,3);
 for(const source of f.sources)assert.deepEqual(source.events,['start'],'no sound was cut');
 assert.equal(f.device.samplesPlaying(),3);
 assert.deepEqual([f.shared.field0d92,f.shared.field0d94,f.shared.field6a74],[0,1,1],'the first sound opened the mixer');
 assert.deepEqual([a.secondaryId,b.secondaryId,a.secondaryDeadline],[2,1,100+100-57]);
 assert.deepEqual(f.shared.cache.slice(0,3).map(row=>row.field0),[0,1,2]);
 const {buffer}=f.sources[0];
 assert.deepEqual([buffer.frames,buffer.rate],[toneFrames,22050]);
 assert.deepEqual([...buffer.getChannelData(0).subarray(0,2)],[-1,Math.fround((7-128)/128)]);
});

test('the eighth simultaneous sample is dropped and a later one is admitted once a sample has ended',()=>{
 const f=mount(),a=f.owner();
 for(let id=0;id<7;id++)assert.equal(f.play(a,id),0);
 assert.equal(f.play(a,7),5);
 assert.equal(f.sources.length,7);assert.equal(a.secondaryId,6,'a dropped sound leaves the owner unchanged');
 f.sources[0].onended();
 assert.deepEqual(f.sources[0].events,['start','disconnect']);
 assert.equal(f.play(a,7),0);assert.equal(f.sources.length,8);
});

test('26 active rows drop a new sound until a finished row has been counted for two seconds',()=>{
 const f=mount(),a=f.owner();
 for(let id=0;id<26;id++){assert.equal(f.play(a,id),0);f.sources[id].onended();}
 assert.equal(f.device.samplesPlaying(),0);assert.equal(f.shared.field6a5c,26);
 assert.equal(f.play(a,26),5);
 f.clock=2100;assert.equal(f.play(a,26),5);
 f.clock=2101;assert.equal(f.play(a,26),0);
 assert.equal(f.shared.field6a5c,1);assert.equal(f.sources.length,27);
});

test('a sound is dropped when none of the 40 rows is free',()=>{
 // The 26-row limit normally comes first. Hold every row as playing while the count stays low.
 const f=mount(),a=f.owner();
 for(let i=0;i<40;i++){f.shared.cache[i].field0=0;f.shared.callbacks.incrementCallbackCount(i);}
 assert.equal(f.play(a,0),5);
 assert.equal(f.sources.length,0);assert.equal(a.secondaryId,-1);
});

test('a loop count repeats the sample that many times after the first playing, capped at 100',()=>{
 const f=mount(),a=f.owner(),{shell}=f;
 assert.equal(f.play(a,0,3),0);
 // 1580's own end time is (loop+1) lengths: loop 3 is four playings in all.
 assert.equal(f.sources[0].loop,true);
 assert.deepEqual(f.sources[0].events,['start',['stop',audioTime+4*toneSeconds]]);
 assert.equal(a.secondaryDeadline,100+4*100-57);
 const long={loop:500,pan:0,pitch:100,volume:100,id:1,filenameFlag:0};
 assert.equal(a.admit(long,shell),0);
 assert.equal(long.loop,100);
 assert.deepEqual(f.sources[1].events,['start',['stop',audioTime+101*toneSeconds]]);
 assert.equal(a.secondaryDeadline,100+101*100-57);
 assert.equal(f.play(a,2),0);
 assert.equal(f.sources[2].loop,undefined);assert.deepEqual(f.sources[2].events,['start']);
 assert.equal(f.shared.callbacks.getCallbackCount(0),1);
 f.sources[0].onended();
 assert.equal(f.shared.callbacks.getCallbackCount(0),0,'the completion callback ran once, after the last repeat');
 assert.equal(f.device.samplesPlaying(),2);
});

test('stop silences every owner\'s samples, releases their callbacks and lets new sounds start',()=>{
 const f=mount(),a=f.owner(),b=f.owner();
 assert.equal(f.play(a,0),0);assert.equal(f.play(b,1),0);assert.equal(f.play(b,2,3),0);
 a.stop();
 assert.deepEqual(f.sources.map(source=>source.events.slice(-2)),Array(3).fill(['stop','disconnect']));
 assert.equal(f.device.samplesPlaying(),0);assert.equal(f.shared.callbacks.getNumSamplesPlaying(),0);
 assert.deepEqual([f.draws,f.shared.epoch],[1,11]);
 b.expire();assert.equal(b.secondaryId,-1,'the other owner forgets its stopped sounds');
 for(const source of f.sources)source.onended?.();
 assert.equal(f.shared.callbacks.getNumSamplesPlaying(),0,'a stopped sample completes once');
 assert.equal(f.play(b,3),0);assert.deepEqual(f.sources[3].events,['start']);
});

test('with "Want Sound Mixing" off the playpen keeps the one cutting Wave slot and ignores loop counts',()=>{
 const f=mount(),a=f.owner(),b=f.owner();
 f.shell.field444=0;
 assert.equal(f.play(a,0,3),0);assert.equal(f.play(b,1),0);
 assert.deepEqual(f.sources.map(source=>source.events),[['start','stop','disconnect'],['start']]);
 assert.equal(f.sources[0].loop,undefined);assert.equal(f.sources[0].buffer.frames,2244,'the Wave slot plays the whole data chunk');
 assert.equal(f.device.samplesPlaying(),0);
 assert.deepEqual([f.shared.field0d92,f.shared.field0d94,f.shared.field6a74],[0,0,0]);
 a.stop();assert.deepEqual(f.sources[1].events,['start','stop','disconnect']);
});

test('an output without a mixer disables mixing for the session and cuts through the Wave slot',()=>{
 const f=mount({mixing:false}),a=f.owner(),b=f.owner();
 assert.equal(f.play(a,0),0);
 assert.deepEqual([f.shared.field0d92,f.shared.field0d94,f.shared.field6a74],[1,1,0]);
 assert.equal(f.play(b,1),0);
 assert.deepEqual(f.sources.map(source=>source.events),[['start','stop','disconnect'],['start']]);
 assert.equal(f.shared.field0d94,1,'a disabled mixer is not opened again');
});

test('the HMI loader returns the original statuses and holds an odd header to the file',()=>{
 const text=wav(2244);text.set([74,85,78,75],0);
 const coded=wav(2244);new DataView(coded.buffer).setUint16(20,2,true);
 // An extra chunk before "data" puts another number at 0x28; the length falls back to the file size less 0x36.
 const chunked=wav(2244);new DataView(chunked.buffer).setUint32(40,4,true);
 const f=mount({replace:[['S0.WAV',null],['S1.WAV',text],['S2.WAV',coded],['S3.WAV',chunked]]}),a=f.owner();
 assert.deepEqual([0,1,2].map(id=>f.play(a,id)),[1,2,3]);
 assert.equal(f.sources.length,0);assert.equal(f.shared.field6a5c,0);
 assert.equal(f.play(a,3),0);
 assert.equal(f.sources[0].buffer.frames,chunked.length-0x36);
 assert.equal(f.shared.cache[0].field12,chunked.length+0xfe);
});

const stockManifest=new URL('../../resources/oddballz/common/base/module.json',import.meta.url);
test('the original funnel recordings overlap through the mixer',
 {skip:!existsSync(stockManifest)&&'Original Oddballz assets are unavailable'},async()=>{
 const resources=await loadOddballzShelfWaves(stockSharedWaveBundle([]).bundle);
 const f=mount({resources});
 const loaded=name=>{
  const bytes=resources.bytes.get(name),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const length=(view.getUint32(0x28,true)-0x2c)>>>0,limit=(bytes.length-0x36)>>>0;
  return {frames:limit<=length?limit:length,first:Math.fround((bytes[0x2c]-128)/128)};
 };
 f.service.open();f.clock+=60000;f.service.busy();
 assert.deepEqual(f.sources.map(source=>source.events),[['start'],['start']]);
 for(const [at,name] of [[0,'EC_OPEN1.WAV'],[1,'EC_SUCK1.WAV']]){
  const {buffer}=f.sources[at],expected=loaded(name);
  assert.equal(buffer.frames,expected.frames,name);assert.equal(buffer.getChannelData(0)[0],expected.first,name);
 }
 f.service.close();
 assert.deepEqual(f.sources.map(source=>source.events.slice(0,3)),[['start','stop','disconnect'],['start','stop','disconnect'],['start']]);
});
