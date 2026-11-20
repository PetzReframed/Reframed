// Proposed mod-only admission profile; does not replace native WAV parsing.
// Metadata is descriptive, not an installation or runtime capability grant.
export const MOD_MUSIC_PCM16_LIMITS=Object.freeze({maxFileBytes:64*1024*1024,maxDurationSeconds:600,maxDecodedBytes:128*1024*1024,minSampleRate:8000,maxSampleRate:48000});
export class ModMusicValidationError extends Error{constructor(code){super('Mod music validation failed: '+code);this.name='ModMusicValidationError';this.code=code;}}
const reject=code=>{throw new ModMusicValidationError(code);};
export function validateModMusicPcm16(input,limits={}){
 const policy={...MOD_MUSIC_PCM16_LIMITS};
 if(!limits||typeof limits!=='object'||Array.isArray(limits))reject('limits');
 for(const key of Object.keys(limits)){
  if(!['maxFileBytes','maxDurationSeconds','maxDecodedBytes'].includes(key)||!Number.isSafeInteger(limits[key])||limits[key]<1||limits[key]>policy[key])reject('limits');
  policy[key]=limits[key];
 }
 // No allocation proportional to advertised lengths, no async callback, no
 // sample conversion. Reject concurrently mutable/shared or resizable storage.
 if(!(input instanceof Uint8Array)||!(input.buffer instanceof ArrayBuffer)||input.buffer.resizable)reject('input');
 if(input.byteLength<46||input.byteLength>policy.maxFileBytes)reject('file-size');
 const view=new DataView(input.buffer,input.byteOffset,input.byteLength);
 const u16=offset=>view.getUint16(offset,true),u32=offset=>view.getUint32(offset,true);
 if(u32(0)!==0x46464952||u32(8)!==0x45564157)reject('riff-wave');
 if(u32(4)!==input.byteLength-8)reject('riff-size');
 // Canonical 44-byte PCM header only: fmt(16), then data. No metadata,
 // duplicate chunks, extensible formats, padding or trailing payload allowed.
 if(u32(12)!==0x20746d66||u32(16)!==16||u32(36)!==0x61746164)reject('chunk-layout');
 if(u16(20)!==1||u16(34)!==16)reject('pcm16');
 const channels=u16(22),sampleRate=u32(24),byteRate=u32(28),blockAlign=u16(32),dataBytes=u32(40);
 if(channels!==1&&channels!==2)reject('channels');
 if(sampleRate<policy.minSampleRate||sampleRate>policy.maxSampleRate)reject('sample-rate');
 if(blockAlign!==channels*2||byteRate!==sampleRate*blockAlign)reject('alignment-rate');
 if(!dataBytes||dataBytes!==input.byteLength-44||dataBytes%blockAlign)reject('data-size');
 // Original duration scalar may wrap; actual audio frame/cursor pipeline is independent.
 const frames=dataBytes/blockAlign,decodedBytes=frames*channels*4;
 if(frames>sampleRate*policy.maxDurationSeconds)reject('duration');
 if(decodedBytes>policy.maxDecodedBytes)reject('decoded-size');
 return Object.freeze({profile:'pcm16-wave-long-candidate',channels,sampleRate,bitsPerSample:16,blockAlign,byteRate,frames,durationSeconds:frames/sampleRate,fileBytes:input.byteLength,dataOffset:44,dataBytes,decodedBytes});
}
