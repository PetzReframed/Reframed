// Reference copy of web/petz/browser-remote-audio.js before the tenth speed pass (no page sound helpers).
// The page AudioContext seen from the game worker. Graph nodes, parameters,
// state and currentTime are the live page objects (synchronous remote calls).
// AudioBuffer sample data is written in the worker, then copied once into a page
// AudioBuffer when a buffer source first receives it.
const LOCAL=Symbol('worker audio buffer');
export function createBrowserRemoteAudioContext(remote){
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
 return new Proxy(remote,{
  get(target,k){
   if(k==='createBuffer')return localBuffer;
   if(k==='createBufferSource')return bufferSource;
   const value=Reflect.get(target,k);return typeof value==='function'?value.bind(target):value;
  },
 });
}
