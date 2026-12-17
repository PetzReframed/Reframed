import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {python} from './game-files.mjs';
import {createBrowserVoiceMatcher,parseVoiceDictionary} from '../../web/shared/browser-voice-matcher.js';
import {buildNativeVoiceDictionary,nativeVoiceVocabularySummary} from '../../web/petz/native-voice-vocabulary.js';
// Generated clips exercise capture even in the source checkout. Transcription
// also needs Moonshine and the converted or installed voice vocabulary.
const root=fileURLToPath(new URL('../..',import.meta.url)),engine=`${root}/resources/petz/voice/engine`,model=`${root}/resources/petz/voice/model/base-en`,fixtures=`${root}/tests/petz/fixtures/voice`;
// A name the fixtures speak, as their generator (tools/petz/generate_voice_fixtures.mjs) recorded it in provenance.json.
const {clips}=JSON.parse(readFileSync(`${fixtures}/provenance.json`,'utf8'));
const spokenName=file=>clips.find(clip=>clip.file===file).text.replace(/\W+$/,'');
function wav(name){const b=readFileSync(`${fixtures}/${name}`);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt32LE(24),16000);const n=b.readUInt32LE(40)/2,out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=b.readInt16LE(44+i*2)/32768;return out;}
async function worklet(){
 let Processor=null;globalThis.sampleRate=16000;globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage:m=>this.sent.push(m),onmessage:null};this.sent=[];}};globalThis.registerProcessor=(_name,cls)=>{Processor=cls;};
 await import(pathToFileURL(`${root}/web/shared/browser-voice-capture-worklet.js`).href+'?'+Math.random());
 return samples=>{const p=new Processor();p.sent=[];for(let i=0;i<samples.length;i+=128)p.process([[samples.subarray(i,i+128)]]);p.finish();return{segments:p.sent.filter(m=>m.type==='segment').map(m=>m.audio),levels:p.sent.filter(m=>m.type==='level').map(m=>m.level)};};
}
test('voice capture separates generated speech, reports levels and ignores silence',async()=>{
 const capture=await worklet(),speech=clips.filter(clip=>clip.text);
 assert.equal(speech.length,16);
 for(const {file} of speech){
  const {segments,levels}=capture(wav(file));
  assert.equal(segments.length,1,`${file}: one speech segment`);
  assert.ok(Math.max(...levels)>=3,`${file}: loud while speaking`);
  assert.equal(levels.at(-1),0,`${file}: quiet after speech`);
 }
 const silence=capture(wav('silence.wav'));
 assert.deepEqual(silence.segments,[]);
 assert.deepEqual(silence.levels,Array(30).fill(0),'three seconds of silence');
 const first=wav('name.wav'),second=wav('sit-down.wav'),pair=new Float32Array(first.length+second.length);
 pair.set(first);pair.set(second,first.length);
 assert.equal(capture(pair).segments.length,2,'a pause separates two utterances');
});
function vocabulary(){
 const game=process.env.PETZ_GAME_DIR;
 if(!game){
  const assets=`${root}/resources/petz`;
  if(!existsSync(`${assets}/index.json`))return null;
  const files=['common/text/VOICEREC_GLOBAL.txt','toys/Milk Bottle/text/VOICEREC_MILK_X1.txt'];
  return nativeVoiceVocabularySummary(buildNativeVoiceDictionary(files.map(file=>readFileSync(`${assets}/${file}`))));
 }
 const result=spawnSync(python,['-c','import json,sys;from pathlib import Path;from server.petz.native_voice_resources import native_voice_resources;print(json.dumps(native_voice_resources(Path(sys.argv[1])/"Resource")))',game],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 return nativeVoiceVocabularySummary(buildNativeVoiceDictionary(JSON.parse(result.stdout).map(r=>Uint8Array.from(Buffer.from(r.bytes,'base64')))));
}
test('fixtures: segmentation, Moonshine transcription and matching to Petz 4 concepts',async context=>{
 if(!existsSync(`${engine}/transcriber.js`)||!existsSync(`${model}/encoder_model.ort`)){context.skip('Install Moonshine with python -m tools.petz.fetch_voice_engine --engine moonshine');return;}
 const words=vocabulary();
 if(!words){context.skip('Provide the tracked Petz assets or set PETZ_GAME_DIR.');return;}
 globalThis.navigator??={hardwareConcurrency:4,userAgent:'node'};
 const {Transcriber}=await import(pathToFileURL(`${engine}/transcriber.js`).href),{ModelArch}=await import(pathToFileURL(`${engine}/enums.js`).href);
 const transcriber=await Transcriber.load({files:{'encoder_model.ort':readFileSync(`${model}/encoder_model.ort`),'decoder_model_merged.ort':readFileSync(`${model}/decoder_model_merged.ort`),'tokenizer.bin':readFileSync(`${model}/tokenizer.bin`)},modelArch:ModelArch.Base});
 const capture=await worklet(),dictionaryPath=`${root}/resources/petz/voice/dictionary/cmudict-sounds.txt.gz`;
 // The installed CMU dictionary table, as the recognizer worker loads it.
 const dictionary=existsSync(dictionaryPath)?parseVoiceDictionary(gunzipSync(readFileSync(dictionaryPath)).toString()):null;
 const matcher=createBrowserVoiceMatcher({words:words.words,names:[{id:1000,text:spokenName('name.wav')},{id:1001,text:spokenName('name-two.wav')}],dictionary});
 const concept=id=>id===-2?'generalSound':id>=1000?(id===1000?'name':'name2'):words.words[id].concept,results={};
 // Single words are the hard case for a small model; "Sit." spoken alone is a
 // known miss with these voices (reported, and it must not become another command).
 const misses=new Set(['sit.wav']);
 for(const [file,expected] of [['sit-down.wav',['sit']],['good-boy.wav',['positiveFeedback']],['no.wav',['negativeFeedback']],['come-here.wav',['comeHere','comeHere']],['roll-over.wav',['rollover']],['get-the-ball.wav',['ball']],['name.wav',['name']],['name-sit-down.wav',['name','sit']],['chatter.wav',['generalSound']],
  ['sit.wav',['sit']],['hold.wav',['hold']],['speak.wav',['speak']],['beg.wav',['beg']],['stay.wav',['hold']],['name-two.wav',['name2']],['name-two-sit.wav',['name2','sit']]]){
  const {segments,levels}=capture(wav(file));assert.equal(segments.length,1,`${file}: one speech segment`);assert.ok(Math.max(...levels)>=3,`${file}: loud while speaking`);
  const started=performance.now(),text=transcriber.transcribe(segments[0],{sampleRate:16000}).lines.map(l=>l.text).join(' '),milliseconds=Math.round(performance.now()-started),{ids}=matcher.match(text);
  results[file]={text,concepts:ids.map(concept),milliseconds};
  if(misses.has(file)&&JSON.stringify(ids.map(concept))!==JSON.stringify(expected)){assert.ok(ids.every(i=>i===-2),`${file}: a miss must stay a general sound, not "${text}"`);continue;}
  assert.deepEqual(ids.map(concept),expected,`${file}: "${text}"`);
 }
 assert.deepEqual(capture(wav('silence.wav')).segments,[],'silence makes no segment');
 const noise=capture(wav('noise.wav'));const heard=noise.segments.map(s=>transcriber.transcribe(s,{sampleRate:16000}).lines.map(l=>l.text).join(' '));
 results['noise.wav']={segments:noise.segments.length,heard,ids:heard.flatMap(t=>matcher.match(t).ids)};
 context.diagnostic(JSON.stringify(results));
 assert.deepEqual(results['noise.wav'].ids,[],'steady noise gives no command');
});
