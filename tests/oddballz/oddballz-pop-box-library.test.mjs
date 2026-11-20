import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {bindOddballzPopBoxTunes} from '../../web/oddballz/pop-box-tunes.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzWaveDevice} from '../../web/oddballz/sound-wave.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

// One unsigned 8-bit PCM sample followed by the RIFF pad byte.
const tone=Uint8Array.from([82,73,70,70,38,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,
 1,0,1,0,68,172,0,0,68,172,0,0,1,0,8,0,100,97,116,97,1,0,0,0,160,0]);
const stock='\\songs\\JB_TUNE1.WAV',added='\\songs\\Bell.wav';
async function openLibrary(indexedDB){
 const scene={popBoxTunes:[stock]},files=new Map(),previews=[];
 const close=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
 const world={scene,shell:{},shelfSound:{registerPopBoxTune:(name,data)=>files.set(name,data),
  previewPopBoxTune:name=>previews.push(name)}};
 bindOddballzPopBoxTunes(world);
 return {chooser:world.openPopBoxTuneSelection(),files,previews,scene,close};
}
test('imported Pop Box WAV and excluded stock filename survive reopening in the same browser',async()=>{
 const {indexedDB}=memoryOrigin();
 const first=await openLibrary(indexedDB);
 assert.equal(await first.chooser.addSong(new File([tone],'Bell.wav')),added);
 assert.deepEqual(first.files.get(added),tone);
 first.chooser.preview(added);assert.deepEqual(first.previews,[added]);
 await first.chooser.accept([added]);first.close();
 const second=await openLibrary(indexedDB);
 assert.deepEqual(second.chooser.songs,[{filename:stock,selected:false},{filename:added,selected:true}]);
 assert.deepEqual(second.files.get(added),tone);
 await assert.rejects(second.chooser.addSong(new File([tone],'BELL.WAV')),/already exists/);
 await assert.rejects(second.chooser.addSong(new File([tone],'folder/new.wav')),/filename/);
 await assert.rejects(second.chooser.addSong(new File(['other format'],'No.wav')),/PCM WAV/);
 second.scene.writePopBoxSelection=async()=>{throw Error('storage unavailable');};
 await assert.rejects(second.chooser.accept([]),/storage unavailable/);
 assert.equal(second.chooser.songs[1].selected,true);
 second.close();
});

test('Pop Box previews a low-rate imported WAV immediately at its authored speed and replaces it on repeat',async()=>{
 const requests=[],sources=[];
 const context={sampleRate:48000,destination:{},createBuffer(channels,frames,rate){
  requests.push(rate);
  if(rate===4000)throw new DOMException('Unsupported buffer sample rate','NotSupportedError');
  assert.equal(channels,1);const samples=new Float32Array(frames);
  return{sampleRate:rate,getChannelData:()=>samples};
 },createBufferSource(){
  const source={playbackRate:{value:1},events:[],connect(){},start(){this.events.push('start');},
   stop(){this.events.push('stop');},disconnect(){this.events.push('disconnect');}};sources.push(source);return source;
 }};
 const device=createOddballzWaveDevice(context),shelfSound=createOddballzShelfSound({
  table:new TextEncoder().encode('Sounds root path=Sounds\nONE.WAV\n\n'),bytes:new Map()
 },{running:true,playWave:device.playWave},{next:()=>0},()=>0);
 const world={shelfSound,scene:{popBoxTunes:[],addPopBoxSong:async()=>{}},shell:{}};
 bindOddballzPopBoxTunes(world);
 const wav=tone.slice(),header=new DataView(wav.buffer);
 header.setUint32(24,4000,true);header.setUint32(28,4000,true);
 const chooser=world.openPopBoxTuneSelection(),name=await chooser.addSong(new File([wav],'Slow.wav'));
 chooser.preview(name);chooser.preview(name);
 assert.deepEqual(requests,[4000,48000,4000,48000]);
 assert.deepEqual(sources.map(s=>s.events),[['start','stop','disconnect'],['start']]);
 for(const s of sources){
  assert.equal(s.buffer.getChannelData(0)[0],0.25);
  assert.equal(s.buffer.sampleRate*s.playbackRate.value,4000);
 }
});

test('the Pop Box import transaction preserves earlier songs at its byte and song limits',async()=>{
 const {indexedDB}=memoryOrigin();
 const store=await openOddballzStorage({indexedDB});
 // Only size is used for admission. Represent a full library without allocating audio buffers.
 const mib=1024*1024;
 await store.addPopBoxSong('first.wav',{size:40*mib},4);
 await store.addPopBoxSong('second.wav',{size:24*mib},4);
 await assert.rejects(store.addPopBoxSong('third.wav',{size:1},4),/64 MiB/);
 await assert.rejects(store.addPopBoxSong('FIRST.WAV',{size:1},4),/already exists/);
 await assert.rejects(store.addPopBoxSong('third.wav',{size:1},29),/list is full/);
 const {popBoxFiles}=await store.readCreatureProfiles();
 assert.deepEqual([...popBoxFiles],[['first.wav',{size:40*mib}],['second.wav',{size:24*mib}]]);
 store.close();
});

test('an older Pop Box chooser preserves another tab’s excluded imported WAV on OK and on editing a stock tune',async()=>{
 const {indexedDB}=memoryOrigin(),older=await openLibrary(indexedDB),newer=await openLibrary(indexedDB);
 async function selections(){
  const reopened=await openLibrary(indexedDB);
  try{return reopened.chooser.songs.map(song=>[song.filename,song.selected]);}finally{reopened.close();}
 }
 try{
  await newer.chooser.addSong(new File([tone],'Bell.wav'));
  await newer.chooser.accept([stock]);
  assert.deepEqual(older.chooser.songs,[{filename:stock,selected:true}]);
  await older.chooser.accept([stock]);
  assert.deepEqual(await selections(),[[stock,true],[added,false]]);
  await older.chooser.accept([]);
  assert.deepEqual(await selections(),[[stock,false],[added,false]]);
  await newer.chooser.accept([stock,added]);
  assert.deepEqual(await selections(),[[stock,false],[added,true]]);
 }finally{older.close();newer.close();}
});
