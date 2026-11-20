// Reference copy of web/petz/browser-remote-audio.js before the eighteenth speed pass (every graph start and
// teardown, page buffer and state read waits for the page).
// The page AudioContext seen from the game worker. Graph nodes, parameters,
// state and currentTime are the live page objects (synchronous remote calls).
// AudioBuffer sample data is written in the worker, then copied once into a page
// AudioBuffer when a buffer source first receives it.
// With the page's sound helpers (createBrowserPageSound, passed as `sound`),
// a playback graph is built and started in one page call and torn down in one
// more, instead of about 24 and 10 (browser-audio-platform.js).
import {BROWSER_SOUND_GRAPH,BROWSER_SOUND_DISCONNECT,startBrowserSoundGraph,disconnectBrowserSoundNodes} from './browser-audio-platform-eighteenth-reference.js';
import {browserRemoteCopy} from './browser-remote-objects-eighteenth-reference.js';
const LOCAL=Symbol('worker audio buffer');
export function createBrowserRemoteAudioContext(remote,sound){
 const pageBuffers=new WeakMap();
 function localBuffer(numberOfChannels,length,sampleRate){
  if(!Number.isInteger(numberOfChannels)||numberOfChannels<1||!Number.isInteger(length)||length<1)throw RangeError('AudioBuffer requires positive channel and frame counts.');
  const channels=Array.from({length:numberOfChannels},()=>new Float32Array(length));
  return Object.freeze({[LOCAL]:channels,numberOfChannels,length,sampleRate,duration:length/sampleRate,getChannelData(channel){if(!Number.isInteger(channel)||channel<0||channel>=numberOfChannels)throw RangeError('AudioBuffer channel is out of range.');return channels[channel];}});
 }
 function pageBuffer(buffer){
  let page=pageBuffers.get(buffer);
  if(!page){page=remote.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);buffer[LOCAL].forEach((samples,channel)=>page.copyToChannel(samples,channel));pageBuffers.set(buffer,page);}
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
 const startGraph=sound&&((audio,...args)=>sound.start(remote,audio?.[LOCAL]?pageBuffer(audio):audio,...args));
 const disconnectNodes=sound&&(nodes=>sound.disconnect(nodes));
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
   const value=Reflect.get(remote,k);return typeof value==='function'?value.bind(remote):value;
  },
  set:(_target,k,value)=>Reflect.set(remote,k,value),
  has:(_target,k)=>Reflect.has(remote,k),
  deleteProperty:(_target,k)=>Reflect.deleteProperty(remote,k),
 });
}
// Page side: the helpers the worker reaches as `sound` (one call each).
export function createBrowserPageSound(){
 return {start:(...args)=>browserRemoteCopy(startBrowserSoundGraph(...args)),disconnect:nodes=>disconnectBrowserSoundNodes(nodes)};
}
