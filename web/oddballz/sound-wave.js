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
 if(!format)return null;
 const {channels,rate,bits,data,align,frames}=format;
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
// One SNDPLAYSOUND playback slot is shared by all owners on the device. The
// three native shared.channels retain file memory independently of playback.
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
