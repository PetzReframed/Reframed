// Development check of web/shared/browser-sound-flac.js against the reference FLAC encoder (not a CI test: CI has no
// encoder and no assets). Never run by a build.
//
//   node tools/petz/sound_flac_reference.mjs [--flac-tools DIR] [--oddballz] [--fixtures]
//
// DIR is the folder holding the reference flac program (default: PETZ_FLAC_TOOLS), as PETZ_JXL_TOOLS names cjxl's.
// For every different PCM sound under resources/petz (with --oddballz, resources/oddballz too) that the project packs,
// a .wav file or the .wav that one of the tree's .flac files rebuilds with its record (formats/asset-layout.md, Sounds):
//   1. `flac -8 --no-padding --no-seektable` encodes the sound's samples (a plain WAV of them in a temporary folder);
//      the project's unpacker must rebuild the .wav byte for byte from that stream and the project's recipe;
//   2. `flac -t` must accept the stream the project's own encoder wrote.
// For each of the tree's .flac files also: a record names it and rebuilds a .wav from it (treeFailed counts the others),
// and its bytes are the stream this flac program writes of that sound (treeDiffers; another flac version writes
// another vendor string, so every file then differs).
// It prints the counts, the bytes of the files, of the reference streams and of the project's streams, and the first
// ten failures of each kind. The exit status is 1 when anything failed.
// With --fixtures it instead writes tests/shared/fixtures/flac/: small reference streams of signals made here (sweeps,
// noise, steps: no game sound), and index.json naming each with the SHA-256 of its samples as PCM bytes, computed from
// the signal, not from a decoder. tests/shared/browser-sound-flac.test.mjs decodes them against those hashes. What
// each stream holds (subframe types, stereo forms, wasted bits, partition orders) is read from `flac -a` and recorded.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BROWSER_SOUND_FLAC_FORMAT,browserFlacInfo,browserSoundFlacPack,browserSoundFlacUnpack,decodeBrowserFlac} from '../../web/shared/browser-sound-flac.js';

const ROOT=fileURLToPath(new URL('../..',import.meta.url)),args=process.argv.slice(2),option=name=>{const at=args.indexOf(name);return at<0?undefined:args[at+1];};
const folder=option('--flac-tools')??process.env.PETZ_FLAC_TOOLS;
if(!folder){console.error('Give the folder of the reference flac program: --flac-tools DIR or PETZ_FLAC_TOOLS.');process.exit(2);}
const flac=path.join(folder,process.platform==='win32'?'flac.exe':'flac');
if(!existsSync(flac)){console.error(`${flac} is not there.`);process.exit(2);}
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const run=list=>{const done=spawnSync(flac,list,{encoding:'utf8',windowsHide:true});return{ok:done.status===0,text:`${done.error?.message??''}${done.stderr??''}`.trim().slice(-300)};};
const u16=x=>[x&255,x>>>8&255],u32=x=>[...u16(x&65535),...u16(x>>>16)],ascii=text=>[...Buffer.from(text)];
// A plain WAV file of PCM bytes: the 44-byte header and whole sample frames.
function plainWav(pcm,{rate,channels,bits}){
 const align=channels*bits/8,head=Uint8Array.from([...ascii('RIFF'),...u32(36+pcm.length+(pcm.length&1)),...ascii('WAVEfmt '),...u32(16),...u16(1),...u16(channels),...u32(rate),...u32(rate*align),...u16(align),...u16(bits),...ascii('data'),...u32(pcm.length)]);
 const out=new Uint8Array(44+pcm.length+(pcm.length&1));out.set(head);out.set(pcm,44);return out;
}
const temp=mkdtempSync(path.join(os.tmpdir(),'petz-flac-reference-'));
const encode=(wav,name)=>{const source=path.join(temp,'in.wav'),target=path.join(temp,name);writeFileSync(source,wav);const done=run(['-8','--no-padding','--no-seektable','-s','-f','-o',target,source]);return done.ok?{bytes:new Uint8Array(readFileSync(target))}:done;};

// {tree path of a .flac file: its full recipe} from a tree's records (index.json "files" and each module.json).
function records(base){
 const found=new Map(),file=path.join(base,'index.json');if(!existsSync(file))return found;
 const index=JSON.parse(readFileSync(file,'utf8'));
 for(const row of index.modules??[]){
  const doc=typeof row.tree==='string'?path.join(base,row.tree,'module.json'):'';if(!existsSync(doc))continue;
  for(const entry of JSON.parse(readFileSync(doc,'utf8')).entries??[])if(entry.sound)found.set(`${row.tree}/${entry.file}`,{format:BROWSER_SOUND_FLAC_FORMAT,...entry.sound});
 }
 for(const row of index.files??[])if(row.sound)found.set(row.tree,{format:BROWSER_SOUND_FLAC_FORMAT,...row.sound});
 return found;
}
function sounds(){
 const trees=['petz',...(args.includes('--oddballz')?['oddballz']:[])],seen=new Map(),failures={reference:[],own:[],tree:[]};
 const totals={files:0,treeFlac:0,different:0,notPacked:0,wavBytes:0,referenceBytes:0,ownBytes:0,referenceFailed:0,ownFailed:0,treeFailed:0,treeDiffers:0};
 const fault=(name,text)=>{if(failures.tree.length<10)failures.tree.push(`${name}: ${text}`);};
 for(const tree of trees){
  const base=path.join(ROOT,'resources',tree);if(!existsSync(base)){console.error(`${base} is not there.`);continue;}
  const recipes=records(base);
  for(const entry of readdirSync(base,{recursive:true}).sort()){
   const lower=entry.toLowerCase(),stream=lower.endsWith('.flac'),name=`${tree}/${entry.split(path.sep).join('/')}`;
   if(!stream&&!lower.endsWith('.wav')||entry.includes('.preview.'))continue;
   let wav=new Uint8Array(readFileSync(path.join(base,entry))),stored=null;
   if(stream){
    // The tree's own stream: its record must rebuild a .wav, which is then checked as a .wav file is.
    const recipe=recipes.get(entry.split(path.sep).join('/'));stored=wav;
    if(!recipe){totals.treeFailed++;fault(name,'no record names it');continue;}
    try{wav=browserSoundFlacUnpack({recipe,flac:stored});}catch(error){totals.treeFailed++;fault(name,`its record does not rebuild it (${error.reason??error.message})`);continue;}
    totals.treeFlac++;
   }
   const made=browserSoundFlacPack(wav);totals.files++;
   if(!made){totals.notPacked++;continue;}
   if(!seen.has(made.recipe.sha256)){
    seen.set(made.recipe.sha256,null);
    totals.different++;totals.wavBytes+=wav.length;totals.ownBytes+=made.flac.length;
    const info=browserFlacInfo(made.flac),start=made.recipe.head.length/2;
    const reference=encode(plainWav(wav.subarray(start,start+info.samples*info.channels*info.bits/8),info),'reference.flac');
    let problem=null;
    if(!reference.bytes)problem=`flac did not encode it: ${reference.text}`;
    else{
     totals.referenceBytes+=reference.bytes.length;seen.set(made.recipe.sha256,reference.bytes);
     try{const back=browserSoundFlacUnpack({recipe:made.recipe,flac:reference.bytes});if(Buffer.compare(back,wav))problem='the rebuilt file differs';}
     catch(error){problem=`unpack refused it (${error.reason??error.message})`;}
    }
    if(problem){totals.referenceFailed++;if(failures.reference.length<10)failures.reference.push(`${name}: ${problem} [${info.bits}-bit, ${info.channels} ch, ${info.rate} Hz, ${info.samples} samples]`);}
    const own=path.join(temp,'own.flac');writeFileSync(own,made.flac);const tested=run(['-t','-s',own]);
    if(!tested.ok){totals.ownFailed++;if(failures.own.length<10)failures.own.push(`${name}: ${tested.text}`);}
   }
   // The tree's stream is the reference encoder's of this machine: the same sound gives the same file.
   const reference=seen.get(made.recipe.sha256);
   if(stored&&reference&&Buffer.compare(reference,stored)){totals.treeDiffers++;fault(name,"the tree's stream is not the one this flac program writes");}
  }
 }
 console.log(JSON.stringify(totals,null,1));
 for(const line of failures.reference)console.log('reference stream:',line);
 for(const line of failures.own)console.log('own stream, flac -t:',line);
 for(const line of failures.tree)console.log("the tree's stream:",line);
 return totals.referenceFailed+totals.ownFailed+totals.treeFailed+totals.treeDiffers===0&&totals.different>0;
}

// The fixtures' signals: whole numbers from a generator of their own, the same on every machine.
function fixtures(){
 let seed=20261121;const random=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return(seed>>>8)%n;},noise=a=>random(2*a+1)-a;
 // A sine sweep without floating-point library calls that could differ between machines: a rotation in whole numbers.
 const sweep=(n,top)=>{let x=top,y=0;return Array.from({length:n},(_,i)=>{const k=40+(i>>4);x-=y*k>>12;y+=x*k>>12;return Math.max(-top,Math.min(top,y));});};
 const n=6000,tone=sweep(n,12000),slow=tone.map(v=>v>>7),bursts=Array.from({length:8192},(_,i)=>noise((i>>8)%4===3?9000:3)+(tone[i%n]>>6));
 const list=[
  {name:'sweep-mono-16',rate:22050,bits:16,data:[tone]},
  {name:'sweep-odd-length-8',rate:11025,bits:8,data:[slow.slice(0,4096+123)]},
  {name:'stereo-near-16',rate:22050,bits:16,data:[tone,tone.map(v=>v+noise(2))]},
  {name:'stereo-left-quiet-16',rate:44100,bits:16,data:[tone.map(v=>v>>3),tone.map((v,i)=>(v>>3)+noise(40)+(i&64?300:0))]},
  {name:'stereo-apart-16',rate:22050,bits:16,data:[tone,Array.from({length:n},()=>noise(2000))]},
  {name:'stereo-opposite-8',rate:22255,bits:8,data:[slow,slow.map(v=>-v+noise(1))]},
  {name:'wasted-bits-16',rate:22050,bits:16,data:[tone.map(v=>(v>>4)*16)]},
  {name:'steps-silence-noise-16',rate:22050,bits:16,data:[Array.from({length:3*4096},(_,i)=>i<4096?0:i<8192?(i>>9)*700-9000:noise(32000))]},
  {name:'bursts-16',rate:22050,bits:16,data:[bursts]},
 ];
 const target=path.join(ROOT,'tests','shared','fixtures','flac'),index=[];let good=true;mkdirSync(target,{recursive:true});
 for(const {name,rate,bits,data} of list){
  const channels=data.length,samples=data[0].length,pcm=new Uint8Array(samples*channels*bits/8);
  for(let i=0,p=0;i<samples;i++)for(const x of data){if(bits===8)pcm[p++]=x[i]+128;else{pcm[p++]=x[i];pcm[p++]=x[i]>>8;}}
  const made=encode(plainWav(pcm,{rate,channels,bits}),`${name}.flac`);
  if(!made.bytes){console.log(`${name}: flac did not encode it: ${made.text}`);good=false;continue;}
  // What the reference encoder used, from its analysis text.
  const analysis=path.join(temp,`${name}.ana`),features={};
  if(run(['-a','-s','-f','-o',analysis,path.join(temp,`${name}.flac`)]).ok&&existsSync(analysis)){
   for(const [,key,value] of readFileSync(analysis,'utf8').matchAll(/\b(channel_assignment|type|wasted_bits|partition_order|order|residual_type)=(\S+)/g))(features[key]??={})[value]=(features[key][value]??0)+1;
  }
  let state='decodes';
  try{const back=decodeBrowserFlac(made.bytes);if(back.rate!==rate||back.bits!==bits||back.data.length!==channels||back.data.some((x,c)=>x.length!==samples||x.some((v,i)=>v!==data[c][i]))){state='DECODES TO OTHER SAMPLES';good=false;}}
  catch(error){state=`REFUSED (${error.reason??error.message})`;good=false;}
  writeFileSync(path.join(target,`${name}.flac`),made.bytes);
  index.push({file:`${name}.flac`,rate,channels,bits,samples,sha256:sha256(pcm),features});
  console.log(`${name}: ${made.bytes.length} bytes, ${state}, ${JSON.stringify(features)}`);
 }
 writeFileSync(path.join(target,'index.json'),JSON.stringify(index,null,1)+'\n');
 console.log(`${index.length} streams and index.json in ${target}`);
 return good;
}
let good=false;
try{good=args.includes('--fixtures')?fixtures():sounds();}finally{rmSync(temp,{recursive:true,force:true});}
process.exit(good?0:1);
