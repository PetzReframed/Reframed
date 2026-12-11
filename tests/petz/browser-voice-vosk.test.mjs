import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createBrowserVoiceMatcher,parseVoiceDictionary} from '../../web/shared/browser-voice-matcher.js';
import {voskWordSymbols,createVoskLexicon,voskNameSpellings,voskGrammar} from '../../web/shared/browser-voice-vosk.js';
import {buildNativeVoiceDictionary,nativeVoiceVocabularySummary} from '../../web/petz/native-voice-vocabulary.js';
// The closed-vocabulary engine: grammar building without the model, then the
// generated fixtures (tests/petz/fixtures/voice) through the capture worklet, the
// pinned Vosk engine and model (python -m tools.petz.fetch_voice_engine) and the
// matcher over the original vocabulary. The engine part skips when the engine,
// the Petz 5 installation or the fixtures are absent.
const root=fileURLToPath(new URL('../..',import.meta.url)),vosk=`${root}/resources/petz/voice/vosk`,model=`${vosk}/model/vosk-model-small-en-us-0.15`,fixtures=`${root}/tests/petz/fixtures/voice`;
// A name the fixtures speak, as their generator (tools/petz/generate_voice_fixtures.mjs) recorded it in provenance.json.
const spokenName=file=>JSON.parse(readFileSync(`${fixtures}/provenance.json`,'utf8')).clips.find(clip=>clip.file===file).text.replace(/\W+$/,'');
// A minimal OpenFst header with input and output symbol tables.
function fst(words){
 const parts=[],i32=v=>{const b=Buffer.alloc(4);b.writeInt32LE(v);parts.push(b);},i64=v=>{const b=Buffer.alloc(8);b.writeBigInt64LE(BigInt(v));parts.push(b);},text=s=>{const b=Buffer.from(s);i32(b.length);parts.push(b);};
 const table=list=>{i32(2125658996);text('words.txt');i64(list.length);i64(list.length);list.forEach((w,k)=>{text(w);i64(k);});};
 i32(2125659606);text('ngram');text('standard');i32(4);i32(3);i64(0);i64(0);i64(1);i64(0);table(['<eps>']);table(words);
 return new Uint8Array(Buffer.concat(parts));
}
test('word symbols come from the graph\'s output symbol table',()=>{
 assert.deepEqual(voskWordSymbols(fst(['<eps>','sit','nibble','er'])),['<eps>','sit','nibble','er']);
 assert.throws(()=>voskWordSymbols(new Uint8Array(64)),TypeError);
});
test('names the model knows are kept; others are spelled with the nearest model words',()=>{
 const lexicon=createVoskLexicon(['<eps>','sit','scrappy','nibble','er','her','kibble','zorb','bix','x']);
 assert.deepEqual(voskNameSpellings('Scrappy',lexicon),['scrappy']);
 assert.deepEqual(voskNameSpellings('Nibbler',lexicon),['nibble er']);
 assert.deepEqual(voskNameSpellings('Qwxyzzy',createVoskLexicon(['sit'])),[],'nothing near enough');
 const {grammar,names}=voskGrammar({words:[{id:43,text:'sit'},{id:44,text:'sit down'},{id:35,text:'wheres'}],names:[{id:1000,text:'Nibbler'},{id:1001,text:'Scrappy'}]},lexicon);
 const phrases=JSON.parse(grammar);
 assert.ok(phrases.includes('sit')&&phrases.includes('nibble er')&&phrases.includes('scrappy'));
 assert.ok(!phrases.includes('sit down'),'phrases with words the model lacks are left out');
 assert.equal(phrases.at(-1),'[unk]');
 assert.deepEqual(names.map(n=>n.soundsLike),[['nibble er'],['scrappy']]);
 assert.deepEqual(createBrowserVoiceMatcher({words:[{id:43,text:'sit'}],names}).match('nibble er sit').ids,[1000,43]);
});
test('with the CMU dictionary, model words and names are compared by their dictionary sounds',()=>{
 const dictionary=parseVoiceDictionary('0bug BUG\n0noodle Nud@L\n0nude Nud\n0sit SIT\n');
 const lexicon=createVoskLexicon(['<eps>','sit','noodle','nude','bug','x'],dictionary);
 assert.equal(lexicon.soundsOf('noodle'),'Nud@L');assert.equal(lexicon.soundsOf('noodlebug'),'Nud@LBUG');
 assert.deepEqual(voskNameSpellings('Noodlebug',lexicon),['noodle bug']);
});
// The installed dictionary table (python -m tools.petz.fetch_voice_engine), as the recognizer worker loads it.
const dictionaryPath=`${root}/resources/petz/voice/dictionary/cmudict-sounds.txt.gz`;
const installedDictionary=()=>existsSync(dictionaryPath)?parseVoiceDictionary(gunzipSync(readFileSync(dictionaryPath)).toString()):null;
function wav(name){const b=readFileSync(`${fixtures}/${name}`);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt32LE(24),16000);const n=b.readUInt32LE(40)/2,out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=b.readInt16LE(44+i*2)/32768;return out;}
async function worklet(){
 let Processor=null;globalThis.sampleRate=16000;globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage:m=>this.sent.push(m),onmessage:null};this.sent=[];}};globalThis.registerProcessor=(_name,cls)=>{Processor=cls;};
 await import(pathToFileURL(`${root}/web/shared/browser-voice-capture-worklet.js`).href+'?'+Math.random());
 return samples=>{const p=new Processor();p.sent=[];for(let i=0;i<samples.length;i+=128)p.process([[samples.subarray(i,i+128)]]);p.finish();return p.sent.filter(m=>m.type==='segment').map(m=>m.audio);};
}
function vocabulary(){
 const python=`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'';
 if(!existsSync(python)||!existsSync(`${game}/Resource/Petz 5 Rez.dll`))return null;
 const result=spawnSync(python,['-c','import json,sys;from pathlib import Path;from server.petz.native_voice_resources import native_voice_resources;print(json.dumps(native_voice_resources(Path(sys.argv[1])/"Resource")))',game],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 return nativeVoiceVocabularySummary(buildNativeVoiceDictionary(JSON.parse(result.stdout).map(r=>Uint8Array.from(Buffer.from(r.bytes,'base64')))));
}
test('fixtures: segmentation, Vosk grammar decoding and matching to Petz 4 concepts',async context=>{
 const words=existsSync(`${vosk}/engine/vosk-engine.mjs`)&&existsSync(`${model}/graph/Gr.fst`)&&existsSync(`${fixtures}/provenance.json`)?vocabulary():null;
 if(!words){context.skip('Vosk engine (tools.petz.fetch_voice_engine), fixtures and Petz 5 installation required');return;}
 globalThis.self??=globalThis;globalThis.location??={href:pathToFileURL(`${vosk}/engine/`).href};
 const {default:LoadVosk}=await import(pathToFileURL(`${vosk}/engine/vosk-engine.mjs`).href),engine=await LoadVosk();engine.SetLogLevel(-1);
 const {VOSK_FILES}=JSON.parse(spawnSync(`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,['-c','import json;from server.petz.voice_engine import VOSK_MODEL_FILES;print(json.dumps({"VOSK_FILES":list(VOSK_MODEL_FILES)}))'],{cwd:root,encoding:'utf8'}).stdout);
 let lexicon=null;const dictionary=installedDictionary();
 for(const name of VOSK_FILES){const bytes=new Uint8Array(readFileSync(`${model}/${name}`)),path='/model/'+name;engine.FS.mkdirTree(path.slice(0,path.lastIndexOf('/')));engine.FS.writeFile(path,bytes);if(name==='graph/Gr.fst')lexicon=createVoskLexicon(voskWordSymbols(bytes),dictionary);}
 const built=voskGrammar({words:words.words,names:[{id:1000,text:spokenName('name.wav')},{id:1001,text:spokenName('name-two.wav')}]},lexicon),matcher=createBrowserVoiceMatcher({words:words.words,names:built.names,dictionary});
 const recognizer=new engine.Recognizer(new engine.Model('/model'),16000,built.grammar);recognizer.SetWords(true);
 const buffer=engine._malloc(16000*4*5),capture=await worklet(),results={};
 const decode=audio=>{engine.HEAPF32.set(audio.map(x=>x*32768),buffer/4);recognizer.AcceptWaveform(buffer,audio.length);return (JSON.parse(recognizer.FinalResult()).result??[]).map(w=>w.word!=='[unk]'&&w.conf>=0.7?w.word:null);};
 const concept=id=>id===-2?'generalSound':id>=1000?(id===1000?'name':'name2'):words.words[id].concept;
 for(const [file,expected] of [['sit-down.wav',['sit']],['good-boy.wav',['positiveFeedback']],['no.wav',['negativeFeedback']],['come-here.wav',['comeHere','comeHere']],['roll-over.wav',['rollover']],['get-the-ball.wav',['ball']],['name.wav',['name']],['name-sit-down.wav',['name','sit']],['chatter.wav',['generalSound']],
  ['sit.wav',['sit']],['hold.wav',['hold']],['speak.wav',['speak']],['beg.wav',['beg']],['stay.wav',['hold']],['name-two.wav',['name2']],['name-two-sit.wav',['name2','sit']]]){
  const segments=capture(wav(file));assert.equal(segments.length,1,`${file}: one speech segment`);
  const started=performance.now(),heard=decode(segments[0]),milliseconds=Math.round(performance.now()-started),text=heard.filter(Boolean).join(' ');
  const ids=text?matcher.match(text).ids:heard.length?[-2]:[];results[file]={heard:heard.map(w=>w??'…').join(' '),concepts:ids.map(concept),milliseconds};
  assert.deepEqual(ids.map(concept),expected,`${file}: "${results[file].heard}"`);
 }
 assert.deepEqual(capture(wav('silence.wav')),[],'silence makes no segment');
 const noise=capture(wav('noise.wav')).map(decode);results['noise.wav']={heard:noise.map(h=>h.map(w=>w??'…').join(' '))};
 assert.ok(noise.every(h=>h.every(w=>w===null)),'steady noise gives no command');
 context.diagnostic(JSON.stringify({dictionary:dictionary?.size??0,...results}));
 engine._free(buffer);recognizer.delete();
});
