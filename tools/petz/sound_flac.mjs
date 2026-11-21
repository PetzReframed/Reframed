// FLAC sounds of the asset tree for tools/petz/assets/sounds_flac.py, through the module the game itself uses
// (web/shared/browser-sound-flac.js): Python has no FLAC decoder, and one code packs and unpacks.
//
//   node tools/petz/sound_flac.mjs JOB.json
//
// JOB.json is {"tasks": [...]}; the answer, one JSON line on stdout, is {"results": [...]} in the same order, each
// {"ok": true, ...} or {"error": reason}. Paths are absolute.
//   {"op": "unpack", "flac": FILE, "recipe": {...}, "out": FILE}
//       writes the WAV file the stream and its recipe rebuild (checked against the recipe's SHA-256) to out.
//   {"op": "pack", "wav": FILE, "flac": FILE, "tool": PROGRAM or null}
//       answers the recipe that rebuilds wav from a FLAC stream of its samples, and writes that stream to flac. With
//       tool (the reference flac program) the stream is `flac -8 --no-padding --no-seektable` of a plain WAV of the
//       sound's whole sample frames (44-byte header; written beside flac and removed); without it the project's own
//       encoder's, which only a test asks for. The pair is unpacked again and compared with wav before it is
//       answered. A file the packer does not take (ADPCM, another depth, damaged) answers "pack".
//   {"op": "wave", "flac": FILE, "out": FILE}
//       writes the samples of any FLAC stream the project's decoder reads (a file an audio editor saved) as a plain
//       WAV file: the 44-byte header and the samples. 8 or 16 bits and one or two channels, else "format".
import {spawnSync} from 'node:child_process';
import {readFileSync,rmSync,writeFileSync} from 'node:fs';
import {browserFlacInfo,browserSoundFlacPack,browserSoundFlacUnpack,decodeBrowserFlac} from '../../web/shared/browser-sound-flac.js';

const bytes=file=>new Uint8Array(readFileSync(file)),fail=(reason,message)=>{throw Object.assign(Error(message??reason),{reason});};
const same=(a,b)=>a.length===b.length&&Buffer.from(a.buffer,a.byteOffset,a.length).equals(Buffer.from(b.buffer,b.byteOffset,b.length));
const u16=x=>[x&255,x>>>8&255],u32=x=>[...u16(x&65535),...u16(x>>>16)],ascii=text=>[...Buffer.from(text)];
// A plain WAV file of PCM bytes: the 44-byte header and whole sample frames (a pad byte after an odd length).
function plainWav(pcm,{rate,channels,bits}){
 const align=channels*bits/8,head=Uint8Array.from([...ascii('RIFF'),...u32(36+pcm.length+(pcm.length&1)),...ascii('WAVEfmt '),...u32(16),...u16(1),...u16(channels),...u32(rate),...u32(rate*align),...u16(align),...u16(bits),...ascii('data'),...u32(pcm.length)]);
 const out=new Uint8Array(44+pcm.length+(pcm.length&1));out.set(head);out.set(pcm,44);return out;
}
function run(task){
 if(task.op==='unpack'){writeFileSync(task.out,browserSoundFlacUnpack({recipe:task.recipe,flac:bytes(task.flac)}));return{ok:true};}
 if(task.op==='pack'){
  const wav=bytes(task.wav),made=browserSoundFlacPack(wav);if(!made)fail('pack');
  let flac=made.flac;
  if(task.tool){
   const info=browserFlacInfo(made.flac),start=made.recipe.head.length/2,source=`${task.flac}.plain.wav`;
   writeFileSync(source,plainWav(wav.subarray(start,start+info.samples*info.channels*info.bits/8),info));
   const done=spawnSync(task.tool,['-8','--no-padding','--no-seektable','-s','-f','-o',task.flac,source],{encoding:'utf8',windowsHide:true});
   rmSync(source,{force:true});
   if(done.status!==0)fail('encoder',`flac did not encode it: ${`${done.error?.message??''}${done.stderr??''}`.trim().slice(-300)}`);
   flac=bytes(task.flac);
  }
  if(!same(browserSoundFlacUnpack({recipe:made.recipe,flac}),wav))fail('checksum');
  if(!task.tool)writeFileSync(task.flac,flac);
  return{ok:true,recipe:made.recipe};
 }
 if(task.op==='wave'){
  const {rate,bits,data}=decodeBrowserFlac(bytes(task.flac)),channels=data.length,samples=data[0].length;
  if(bits!==8&&bits!==16||channels>2)fail('format');
  const pcm=new Uint8Array(samples*channels*bits/8);
  for(let i=0,p=0;i<samples;i++)for(const x of data){if(bits===8)pcm[p++]=x[i]+128;else{pcm[p++]=x[i];pcm[p++]=x[i]>>8;}}
  writeFileSync(task.out,plainWav(pcm,{rate,channels,bits}));return{ok:true};
 }
 throw Error(`Unknown task: ${task.op}`);
}
const job=JSON.parse(readFileSync(process.argv[2],'utf8')),results=[];
for(const task of job.tasks){
 try{results.push(run(task));}catch(error){results.push({error:error.reason&&error.reason!=='encoder'?error.reason:String(error.message??error)});}
}
process.stdout.write(JSON.stringify({results})+'\n');
