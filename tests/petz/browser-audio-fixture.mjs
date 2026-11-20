import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserAudioPlatform} from '../../web/petz/browser-audio-platform.js';
export function setupAudio(context,{channels=1,bits=16,rate=22050,samples=[32767,-32768,16384,-16384]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserAudioPlatform(heap,context),s=platform.hostServices,invoke=(h,slot,...args)=>s.invokeNativeSoundBuffer(h,h.field0,slot,...args),cell=()=>({value:null});
 s.coInitialize(null);const deviceOut=cell();if(s.coCreateInstance([0x46,0xd9,0xd4,0x47,0xe8,0x62,0xcf,0x11,0x93,0xbc,0x44,0x45,0x53,0x54,0,0],null,1,[0x83,0xfa,0x9a,0x27,0x81,0x49,0xce,0x11,0xa5,0x21,0,0x20,0xaf,0x0b,0xe5,0x60],deviceOut)!==0)throw Error('device');
 const device=deviceOut.value;invoke(device,0x28,null);invoke(device,0x18,{},2);
 const format=new Uint8Array(18),d=new DataView(format.buffer);d.setUint16(0,1,true);d.setUint16(2,channels,true);d.setUint32(4,rate,true);d.setUint32(8,rate*channels*bits/8,true);d.setUint16(12,channels*bits/8,true);d.setUint16(14,bits,true);
 const out=cell();invoke(device,12,{field0:20,field4:0x181e2,field8:samples.length*bits/8,fieldc:0,field10:format},out,null);const buffer=out.value,p1=cell(),n1=cell(),p2=cell(),n2=cell();invoke(buffer,0x2c,0,samples.length*bits/8,p1,n1,p2,n2,0);
 const raw=heap.bytes(p1.value),v=new DataView(raw.buffer,raw.byteOffset,raw.length);for(let i=0;i<samples.length;i++)bits===16?v.setInt16(i*2,samples[i],true):v.setUint8(i,samples[i]);invoke(buffer,0x4c,p1.value,n1.value,p2.value,n2.value);
 return {heap,platform,s,invoke,device,buffer,cell,cleanup(){invoke(buffer,8);invoke(device,8);s.coUninitialize();}};
}
export async function renderAudioCase(context,options={}){
 const f=setupAudio(context,options),{invoke,buffer,platform,s,cell}=f;
 if(options.destination!==undefined)platform.setDestination(buffer,options.destination);
 invoke(buffer,0x3c,options.volume??0);invoke(buffer,0x40,options.pan??0);invoke(buffer,0x44,options.frequency??0);
 const notify=cell(),event=s.createEvent(null,true,false,null);invoke(buffer,0,[0x83,0x07,0x21,0xb0,0xcd,0x89,0xd0,0x11,0xaf,0x08,0,0xa0,0xc9,0x25,0xcd,0x16],notify);invoke(notify.value,12,1,{field0:-1,field4:event});
 invoke(buffer,0x30,0,0,options.loop?1:0);const pcm=platform.inspect(buffer).audioBuffer,decoded=Array.from({length:pcm.numberOfChannels},(_,i)=>Array.from(pcm.getChannelData(i)));const rendered=await context.startRendering();await new Promise(resolve=>setTimeout(resolve,0));
 const result={decoded,rendered:[...Array(2)].map((_,i)=>Array.from(rendered.getChannelData(i))),playing:platform.inspect(buffer).playing,notification:s.waitForMultipleObjects(1,[event],false,0)};
 invoke(buffer,0x48);invoke(notify.value,8);f.cleanup();s.closeHandle(event);result.diagnostics=platform.diagnostics();return result;
}
import {createNativeSoundMixer,createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {createNativeSoundStartup} from '../../web/petz/native-sound-startup.js';
import {createNativeSoundWavePlayback} from '../../web/petz/native-sound-wave-playback.js';
import {createNativeWaveMixer} from '../../web/petz/native-wave-mixer.js';
import {nativeStackWords} from '../../web/petz/native-stack-storage.js';
export async function renderNativeMixer(context){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),platform=createBrowserAudioPlatform(heap,context),poolRaw=heap.registerStaticStorage(new Uint8Array(80*0x15c)),g={field662060:0,field65b390:0,field6620b0:null,field662058:null,field662070:{},field65b4c0:createNativeSoundBufferPool(poolRaw)},world={...heap.hostServices,...platform.hostServices,getNativeSoundMixerGlobals:()=>g,getNativeSoundMixerCapsScratch:()=>new Uint8Array(96)},api=createNativeSoundMixer(world),mixer=createNativeSoundStartup({},world).constructMixer(alloc(0x29c));
 if(!api.initialize(mixer,{},2))throw Error('actual mixer initialization');
 const waves=createNativeSoundWavePlayback(world),wave=waves.construct(alloc(0x128));wave.field0=alloc(18);const format=new DataView(wave.field0.buffer,wave.field0.byteOffset,18);format.setUint16(0,1,true);format.setUint16(2,1,true);format.setUint32(4,22050,true);format.setUint32(8,44100,true);format.setUint16(12,2,true);format.setUint16(14,16,true);wave.field118=alloc(128);wave.field11c=128;wave.field120=2;const samples=new DataView(wave.field118.buffer,wave.field118.byteOffset,128);for(let i=0;i<64;i++)samples.setInt16(i*2,16384,true);heap.bytes(wave).set([112,99,109,0],8);
 const handle=nativeStackWords(alloc(20)),fx={field0:-2000,field4:2000,field8:22050,fieldc:0},result=createNativeWaveMixer(world).play(mixer,handle,wave,fx,7,0),valid=result[2]&255;const rendered=await context.startRendering();await new Promise(resolve=>setTimeout(resolve,0));const output={valid,count:g.field65b390,channels:[...Array(2)].map((_,i)=>Array.from(rendered.getChannelData(i)))};api.deleteMixer(mixer);waves.destroy(wave);output.diagnostics=platform.diagnostics();output.stack=heap.stackDiagnostics().frames;return output;
}
