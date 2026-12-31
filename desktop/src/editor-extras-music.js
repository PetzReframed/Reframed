import {cleanLocalWave,localWaveFile} from '../../web/shared/browser-local-files-core.js';

export const musicProperties={
 wavBase64:{type:'string',maxLength:900000,description:'Base64 PCM WAV. For larger recordings supply uploadId instead.'},
 tempo:{type:'integer',minimum:30,maximum:240,description:'Beats per minute. Defaults to 120.'},
 notes:{type:'array',minItems:1,maxItems:4096,items:{
  type:'object',additionalProperties:false,required:['pitch','beats'],properties:{
   pitch:{type:'integer',minimum:-1,maximum:119,description:'MIDI note number. Use 69 for A440 and -1 for a rest.'},
   beats:{type:'number',minimum:0.0625,maximum:16},
   volume:{type:'integer',minimum:0,maximum:100}
  }
 }}
};

// One 16-bit PCM channel. Round the running position to avoid accumulating a
// timing error over a long melody, with a short fade at each note boundary.
function melody(notes,tempo=120){
 const rate=22050;
 let beats=0;
 const ends=notes.map(note=>Math.round((beats+=note.beats)*60*rate/tempo));
 const count=ends.at(-1);
 if(count>rate*120)throw Error('Keep generated melodies under two minutes.');
 const bytes=new Uint8Array(44+count*2),view=new DataView(bytes.buffer);
 const word=(offset,value)=>view.setUint16(offset,value,true),long=(offset,value)=>view.setUint32(offset,value,true);
 long(0,0x46464952);long(4,bytes.length-8);long(8,0x45564157);long(12,0x20746d66);long(16,16);
 word(20,1);word(22,1);long(24,rate);long(28,2*rate);word(32,2);word(34,16);long(36,0x61746164);long(40,count*2);
 notes.forEach(({pitch,volume=60},index)=>{
  if(pitch===-1)return;
  const start=ends[index-1]??0,length=ends[index]-start;
  const step=2*Math.PI*440*2**((pitch-69)/12)/rate;
  for(let i=0;i<length;i++){
   const fade=Math.min(1,i/110,(length-i-1)/220);
   view.setInt16(44+2*(start+i),Math.round(32767*volume/100*fade*Math.sin(i*step)),true);
  }
 });
 return bytes;
}

export function buildMusic({notes,tempo,uploadId,wavBase64},context){
 if([notes,uploadId,wavBase64].filter(x=>x!==undefined).length!==1)
  throw Error('Choose notes, a WAV upload or base64 WAV data.');
 if(notes)return melody(notes,tempo);
 if(tempo!==undefined)throw Error('Tempo applies only to a melody.');
 let bytes;
 if(uploadId)bytes=context.upload(uploadId);
 else{
  if(!wavBase64||wavBase64.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(wavBase64))throw Error('Invalid WAV base64.');
  bytes=Uint8Array.from(atob(wavBase64),c=>c.charCodeAt(0));
 }
 if(!localWaveFile(bytes))throw Error('Expected RIFF/WAVE audio.');
 return cleanLocalWave(bytes).bytes;
}
