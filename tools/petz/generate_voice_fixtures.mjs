// Writes the voice-command test fixtures (tests/petz/fixtures/voice/*.wav, 16 kHz
// mono PCM16) with the Kokoro-82M voices (Apache-2.0) through Moonshine Voice's
// text to speech (MIT code; @moonshine-ai/moonshine-wasm 0.1.5, as fetched by
// tools/petz/fetch_voice_engine.py). The Kokoro and English G2P assets are fetched
// separately from https://download.moonshine.ai/tts/ (see provenance.json);
// pass their directory. Usage:
//   node tools/petz/generate_voice_fixtures.mjs <tts-asset-dir> [resources/petz/voice/engine]
// Silence and noise are generated here. Each clip has 0.5 s of silence before
// and 1 s after the speech, so a looped clip still has clear gaps.
globalThis.navigator??={hardwareConcurrency:4,userAgent:'node'};
import {readFileSync,readdirSync,statSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,relative,sep,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url)),[assetsDir,engineDir=join(root,'resources','petz','voice','engine')]=process.argv.slice(2);
if(!assetsDir)throw Error('Pass the Kokoro/G2P asset directory.');
export const VOICE_FIXTURES=[
 ['sit-down.wav','kokoro_af_heart','Sit down.'],['good-boy.wav','kokoro_am_michael','Good boy!'],['no.wav','kokoro_am_michael','No!'],
 ['come-here.wav','kokoro_af_heart','Come here.'],['roll-over.wav','kokoro_af_heart','Roll over.'],['get-the-ball.wav','kokoro_am_michael','Get the ball.'],
 ['name.wav','kokoro_af_heart','Nibbler!'],['name-sit-down.wav','kokoro_am_michael','Nibbler, sit down.'],['chatter.wav','kokoro_af_heart','The weather is nice today.'],
 ['sit.wav','kokoro_af_heart','Sit.'],['hold.wav','kokoro_am_michael','Hold.'],['speak.wav','kokoro_af_heart','Speak!'],['beg.wav','kokoro_am_michael','Beg.'],['stay.wav','kokoro_af_heart','Stay.'],
 ['name-two.wav','kokoro_am_michael','Biscuit!'],['name-two-sit.wav','kokoro_af_heart','Biscuit, sit.']];
const {TextToSpeech}=await import(pathToFileURL(join(resolve(engineDir),'index.js')).href);
const walk=d=>readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?walk(p):[p];});
const assets=new Map(walk(assetsDir).map(p=>[relative(assetsDir,p).split(sep).join('/'),new Uint8Array(readFileSync(p))]));
function resample(audio,rate){const out=new Float32Array(Math.floor(audio.length*16000/rate));for(let i=0;i<out.length;i++){const x=i*rate/16000,j=Math.floor(x),f=x-j;out[i]=(audio[j]??0)*(1-f)+(audio[j+1]??0)*f;}return out;}
function wav(samples){const data=Buffer.alloc(44+samples.length*2);data.write('RIFF',0);data.writeUInt32LE(36+samples.length*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(16000,24);data.writeUInt32LE(32000,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(samples.length*2,40);samples.forEach((x,i)=>data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(x*32767))),44+i*2));return data;}
const pad=(speech)=>{const out=new Float32Array(8000+speech.length+16000);out.set(speech,8000);return out;};
const out=join(root,'tests','petz','fixtures','voice'),rows=[];mkdirSync(out,{recursive:true});
const voices=new Map();
for(const [file,voice,text] of VOICE_FIXTURES){
 if(!voices.has(voice)){const tts=new TextToSpeech().language('en_us').voice(voice).assets(assets);await tts.load();voices.set(voice,tts);}
 const spoken=voices.get(voice).synthesize(text),bytes=wav(pad(resample(spoken.audio,spoken.sampleRate)));
 writeFileSync(join(out,file),bytes);rows.push({file,voice,text,sha256:createHash('sha256').update(bytes).digest('hex')});
}
let seed=12345;const noise=new Float32Array(16000*3).map(()=>{seed=(seed*1103515245+12345)>>>0;return ((seed>>>16)/32768-1)*0.3;});
for(const [file,samples] of [['silence.wav',new Float32Array(16000*3)],['noise.wav',noise]]){const bytes=wav(samples);writeFileSync(join(out,file),bytes);rows.push({file,generated:file==='silence.wav'?'3 s of digital silence':'3 s of seeded uniform noise at 0.3 amplitude',sha256:createHash('sha256').update(bytes).digest('hex')});}
const assetHashes=Object.fromEntries([...assets].filter(([name])=>name.startsWith('kokoro/')||name.startsWith('en_us/')).map(([name,bytes])=>[name,createHash('sha256').update(bytes).digest('hex')]));
writeFileSync(join(out,'provenance.json'),JSON.stringify({generator:'tools/petz/generate_voice_fixtures.mjs',engine:'@moonshine-ai/moonshine-wasm 0.1.5 TextToSpeech (MIT)',voices:'Kokoro-82M v1.0 (Apache-2.0, hexgrad/Kokoro-82M) as packaged by Moonshine; English G2P: CMUdict-derived lexicon (BSD-style) and Moonshine OOV model',assetSource:'https://download.moonshine.ai/tts/',assets:assetHashes,format:'16 kHz mono PCM16, 0.5 s silence before and 1 s after the speech',clips:rows},null,1)+'\n');
console.log(rows.map(r=>r.file).join(' '));
