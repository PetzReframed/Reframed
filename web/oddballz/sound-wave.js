// The extracted Oddballz WAV resources contain RIFF PCM. Build an AudioBuffer
// synchronously while the native Wave call still owns its input byte view.
export function readOddballzWaveFormat(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u32=at=>view.getUint32(at,true),u16=at=>view.getUint16(at,true);
 const end=u32(4)+8;
 if(u32(0)!==0x46464952||u32(8)!==0x45564157||end>bytes.length)return null;
 let format=0,data=0,size=0;
 for(let at=12;at+8<=end;){
  const tag=u32(at),length=u32(at+4),start=at+8;
  if(start+length>end)return null;
  if(tag===0x20746d66){
   if(length<16)return null;
   format=start;
  }else if(tag===0x61746164){data=start;size=length;}
  if(format&&data)break;
  at=start+length+(length&1);
 }
 if(!format||!data||!size||u16(format)!==1)return null;
 const channels=u16(format+2),rate=u32(format+4),align=u16(format+12),bits=u16(format+14);
 if((channels!==1&&channels!==2)||(bits!==8&&bits!==16)||!rate||align!==channels*bits/8||size%align)return null;
 return {channels,rate,bits,data,align,frames:size/align};
}
function decodeWave(context,bytes){
 const format=readOddballzWaveFormat(bytes);
 return format?decodePcm(context,bytes,format):null;
}
function decodePcm(context,bytes,{channels,rate,bits,data,align,frames}){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let buffer,playbackRate=1;
 try{buffer=context.createBuffer(channels,frames,rate);}
 catch(error){
  // Some devices refuse the file's PCM rate. Keep every source sample,
  // using the device's own buffer rate and the corresponding playback speed.
  if(error?.name!=='NotSupportedError'||!Number.isFinite(context.sampleRate)||context.sampleRate<=0||rate===context.sampleRate)throw error;
  buffer=context.createBuffer(channels,frames,context.sampleRate);
  playbackRate=rate/context.sampleRate;
 }
 for(let channel=0;channel<channels;channel++){
  const output=buffer.getChannelData(channel);
  let at=data+channel*(bits/8);
  for(let i=0;i<frames;i++,at+=align)output[i]=bits===8?(bytes[at]-128)/128:view.getInt16(at,true)/32768;
 }
 return {buffer,playbackRate};
}

const maxCachedBytes=32*1024;
const resizable=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const bufferSize=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get;
function cacheableWave(bytes){
 if(!ArrayBuffer.isView(bytes)||Object.getPrototypeOf(bytes)!==Uint8Array.prototype||
    Object.hasOwn(bytes,'length')||Object.hasOwn(bytes,'buffer')||Object.hasOwn(bytes,'byteOffset')||Object.hasOwn(bytes,'byteLength'))return false;
 if(bytes.length<12||bytes.length>maxCachedBytes)return false;
 const buffer=bytes.buffer;
 if(Object.getPrototypeOf(buffer)!==ArrayBuffer.prototype)return false;
 try{return resizable?!resizable.call(buffer):bufferSize.call(buffer)>0;}catch{return false;}
}
function sameWave(a,b){
 if(a.length!==b.length)return false;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}
// The HMI digital driver as 1018:1580 and 1018:1f02 call it: SOSDIGISTARTSAMPLE
// adds a sample to those already sounding, SOSDIGISAMPLESPLAYING counts them
// and SOSDIGISTOPALLSAMPLES silences them all. The limits (7 samples, 26 and
// 40 rows) belong to the program, not to this device. SOSLIBOD.DLL was not
// read. Chosen here: every sample is its own source at the file's rate, added
// to the others by the audio graph at full level; a sample handle is the
// lowest unused number; the sample's completion callback runs once when its
// last repeat ends, and also when a stop silences it (otherwise the program
// could never release that sample's cache row).
// destinationFor(sample): where the sample sounds (port addition: Sound Options' level for its kind, shelf-sound.js).
function decodeHmiSample(context,sample){
 // 11c8:057e points the sample at file offset 0x2c for field10 bytes.
 const {bytes,channels,field3c:bits,field38:rate}=sample;
 if((channels!==1&&channels!==2)||(bits!==8&&bits!==16)||!rate)return null;
 const align=channels*bits/8,frames=Math.floor(Math.min(sample.field10,bytes.length-0x2c)/align);
 if(!(frames>0))return null;
 return {...decodePcm(context,bytes,{channels,rate,bits,data:0x2c,align,frames}),seconds:frames/rate};
}
export function createOddballzMixerDevice(context,destinationFor=()=>context.destination){
 if(typeof context?.createBuffer!=='function'||typeof context.createBufferSource!=='function'||!context.destination)
  throw Error('Oddballz sound mixing requires an AudioContext with an output destination.');
 const playing=new Map(),decoded=new WeakMap();
 function finish(handle){
  const {source,done}=playing.get(handle);
  playing.delete(handle);source.onended=null;source.disconnect();done();
 }
 return {
  samplesPlaying:()=>playing.size,
  // Returns the new sample handle, or -1 when the sample did not start.
  startSample(sample,done){
   let pcm=decoded.get(sample);
   if(pcm===undefined){pcm=decodeHmiSample(context,sample);decoded.set(sample,pcm);}
   if(!pcm)return -1;
   let handle=0;while(playing.has(handle))handle++;
   const source=context.createBufferSource();
   source.buffer=pcm.buffer;
   if(pcm.playbackRate!==1)source.playbackRate.value=pcm.playbackRate;
   source.connect(destinationFor(sample));
   source.onended=()=>{if(playing.get(handle)?.source===source)finish(handle);};
   playing.set(handle,{source,done,sample});
   try{
    // field34 is the loop count 1580 writes: that many repeats after the
    // first playing, as its own end-time arithmetic (loop+1) assumes.
    const repeats=sample.field34;
    if(repeats>0)source.loop=true;
    source.start();
    if(repeats>0)source.stop(context.currentTime+(repeats+1)*pcm.seconds);
   }catch{
    // 1580 treats a sample without a handle as not started (status 5).
    playing.delete(handle);source.onended=null;source.disconnect();return -1;
   }
   return handle;
  },
  // Port addition (sound-queue.js: one owner's stop): the sample with that handle, while it is still that sample.
  stopSample(handle,sample){
   const entry=playing.get(handle);
   if(!entry||entry.sample!==sample)return;
   try{entry.source.stop();}catch{/* A closed context can refuse; the sample is released all the same. */}
   finish(handle);
  },
  stopAllSamples(){
   for(const handle of [...playing.keys()]){
    try{playing.get(handle).source.stop();}catch{/* A closed context can refuse; the sample is released all the same. */}
    finish(handle);
   }
  }
 };
}

// One SNDPLAYSOUND playback slot is shared by all owners on the device: the
// output of the screen saver, and of the playpen when mixing is off or the
// mixer did not open. The three native shared.channels are a ring that keeps
// the last three files in memory; they are not three playback channels.
export function createOddballzWaveDevice(context,{cacheSmallPcm=false}={}){
 if(typeof context?.createBuffer!=='function'||typeof context.createBufferSource!=='function'||!context.destination)
  throw Error('Oddballz Wave playback requires an AudioContext with an output destination.');
 let active=null,last=null;
 function stop(){
  if(!active)return;
  const source=active;active=null;source.onended=null;
  try{source.stop();}finally{source.disconnect();}
 }
 return {playWave(bytes,flags){
  if(bytes===null&&flags===0){stop();return 1;}
  if(flags!==7)throw Error('Unsupported Oddballz Wave playback flags.');
  // Native Wave admissions rotate three writable buffers. Only compare to a
  // private snapshot, including when the same caller view is passed twice.
  const eligible=cacheSmallPcm&&cacheableWave(bytes);
  const repeat=eligible&&last&&sameWave(last.bytes,bytes);
  const input=eligible&&!repeat?new Uint8Array(bytes):bytes;
  const decoded=repeat?last.decoded:decodeWave(context,input);
  if(!decoded)return 0;
  stop();
  const source=context.createBufferSource();
  try{
   source.buffer=decoded.buffer;
   if(decoded.playbackRate!==1)source.playbackRate.value=decoded.playbackRate;
   source.connect(context.destination);
   source.onended=()=>{
    if(active!==source)return;
    active=null;source.onended=null;source.disconnect();
   };
   active=source;
   source.start();
   if(active===source&&!repeat)last=eligible?{bytes:input,decoded}:null;
  }catch(error){
   active=null;source.onended=null;source.disconnect();throw error;
  }
  return 1;
 }};
}
