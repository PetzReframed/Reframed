// The page AudioContext seen from the game worker. Graph nodes, parameters,
// state and currentTime are the live page objects (synchronous remote calls).
// AudioBuffer sample data is written in the worker, then copied once into a page
// AudioBuffer when a buffer source first receives it.
// With the page's sound helpers (createBrowserPageSound, passed as `sound`),
// a playback graph is built and started in one page call and torn down in one
// more, instead of about 24 and 10 (browser-audio-platform.js).
// With later (the worker objects' later), the page buffer, its samples, the
// graph start and the teardown are queued in order with the property writes
// instead of waiting for the page: their results are page objects the worker
// names in advance, and the start time is read from the page when first used.
// With state (a shared word that mirrorBrowserAudioState keeps on the page),
// `state` reads the page's AudioContext state without calling the page.
import {BROWSER_SOUND_GRAPH,BROWSER_SOUND_DISCONNECT,startBrowserSoundGraph,disconnectBrowserSoundNodes} from './browser-audio-platform.js';
import {browserRemoteCopy} from './browser-remote-objects.js';
const LOCAL=Symbol('worker audio buffer');
// Samples cross to the page as text in one shared slot of 16 MiB (browser-remote-channel.js). A channel of at most
// this many samples crosses in one call, as every sound of the game does; a longer one (a player's song, File >
// Local Files... or a mod) crosses in pieces of this size, each delivered (flush) before the next is queued, so no
// message outgrows the slot. The page writes each piece at its place (copyToChannel's start offset).
export const BROWSER_REMOTE_AUDIO_CHUNK=1<<20;
// The shared state word: an index here, or -1 for a state not listed.
const STATES=['suspended','running','closed','interrupted'];
export function mirrorBrowserAudioState(context,word){const refresh=()=>word.write(STATES.indexOf(context.state));refresh();context.addEventListener('statechange',refresh);return refresh;}
export function createBrowserRemoteAudioContext(remote,sound,{later=null,state=null,flush=null}={}){
 const pageBuffers=new WeakMap(),CHUNK=BROWSER_REMOTE_AUDIO_CHUNK;
 const copyLater=(page,samples,channel)=>{if(samples.length<=CHUNK||!flush){later(page,'copyToChannel',[samples,channel]);return;}for(let at=0;at<samples.length;at+=CHUNK){flush();later(page,'copyToChannel',[samples.subarray(at,at+CHUNK),channel,at]);}flush();};
 const copyNow=(page,samples,channel)=>{if(samples.length<=CHUNK){page.copyToChannel(samples,channel);return;}for(let at=0;at<samples.length;at+=CHUNK)page.copyToChannel(samples.subarray(at,at+CHUNK),channel,at);};
 function localBuffer(numberOfChannels,length,sampleRate){
  if(!Number.isInteger(numberOfChannels)||numberOfChannels<1||!Number.isInteger(length)||length<1)throw RangeError('AudioBuffer requires positive channel and frame counts.');
  const channels=Array.from({length:numberOfChannels},()=>new Float32Array(length));
  return Object.freeze({[LOCAL]:channels,numberOfChannels,length,sampleRate,duration:length/sampleRate,getChannelData(channel){if(!Number.isInteger(channel)||channel<0||channel>=numberOfChannels)throw RangeError('AudioBuffer channel is out of range.');return channels[channel];}});
 }
 function pageBuffer(buffer){
  let page=pageBuffers.get(buffer);
  if(!page&&later){page=later(remote,'createBuffer',[buffer.numberOfChannels,buffer.length,buffer.sampleRate],1);buffer[LOCAL].forEach((samples,channel)=>copyLater(page,samples,channel));pageBuffers.set(buffer,page);}
  if(!page){page=remote.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);buffer[LOCAL].forEach((samples,channel)=>copyNow(page,samples,channel));pageBuffers.set(buffer,page);}
  return page;
 }
 function bufferSource(){
  const source=remote.createBufferSource();
  return new Proxy(source,{
   get(target,k){const value=Reflect.get(target,k);return typeof value==='function'?value.bind(target):value;},
   set(target,k,value){target[k]=k==='buffer'&&value?.[LOCAL]?pageBuffer(value):value;return true;},
  });
 }
 // The graph's nodes come back as plain page proxies; the buffer is converted
 // as a buffer source's `buffer` write would convert it.
 // A queued start's time is a page object {started}; the platform only
 // subtracts it from currentTime, which reads it then.
 const startedAt=clock=>{let value;return {valueOf:()=>value??=clock.started};};
 const startGraph=sound&&(later?(audio,...args)=>{const graph=later(sound,'begin',[remote,audio?.[LOCAL]?pageBuffer(audio):audio,...args],6);graph[5]=startedAt(graph[5]);return graph;}:(audio,...args)=>sound.start(remote,audio?.[LOCAL]?pageBuffer(audio):audio,...args));
 const disconnectNodes=sound&&(later?nodes=>later(sound,'disconnect',[nodes]):nodes=>sound.disconnect(nodes));
 // The target is a local object: V8 checks each trap result against the
 // target's own property, and reading the remote one is a page call (three
 // per context read once the sound output's proxy wraps this one). Like a
 // page AudioContext, the context reports no own properties.
 return new Proxy({},{
  get(_target,k){
   if(k==='createBuffer')return localBuffer;
   if(k==='createBufferSource')return bufferSource;
   if(sound&&k===BROWSER_SOUND_GRAPH)return startGraph;
   if(sound&&k===BROWSER_SOUND_DISCONNECT)return disconnectNodes;
   if(k==='state'&&state){const value=STATES[state.read()];if(value!==undefined)return value;}
   const value=Reflect.get(remote,k);return typeof value==='function'?value.bind(remote):value;
  },
  set:(_target,k,value)=>Reflect.set(remote,k,value),
  has:(_target,k)=>Reflect.has(remote,k),
  deleteProperty:(_target,k)=>Reflect.deleteProperty(remote,k),
 });
}
// Page side: the helpers the worker reaches as `sound` (one call each). begin
// is start for a queued call: its start time is held in a page object.
export function createBrowserPageSound(){
 return {start:(...args)=>browserRemoteCopy(startBrowserSoundGraph(...args)),begin:(...args)=>{const graph=startBrowserSoundGraph(...args);graph[5]={started:graph[5]};return graph;},disconnect:nodes=>disconnectBrowserSoundNodes(nodes)};
}
