import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {nativeVoiceResourceText,nativeVoiceToken,createNativeVoiceDictionary,nativeVoiceBaseWords,nativeVoiceDictionaryHasConcept} from '../../web/shared/native-voice-dictionary.js';
import {parseNativeVoiceVocabulary,nativeVoiceWordConcept,buildNativeVoiceDictionary,nativeVoiceVocabularySummary,NATIVE_VOICE_CONCEPT_NAMES,NATIVE_VOICE_CONCEPTS} from '../../web/petz/native-voice-vocabulary.js';
// Synthetic files exercise the Petz 4 rules (4b5d30/4b5e70/4b5960/4b6750);
// the original resources are read from the player's installation and only
// counted and hashed here, never copied into the repository.
const bytes=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),str=b=>String.fromCharCode(...b);
const parse=text=>{const d=createNativeVoiceDictionary();parseNativeVoiceVocabulary(d,nativeVoiceResourceText(bytes(text)));return d;};
const words=d=>nativeVoiceBaseWords(d).map(w=>[NATIVE_VOICE_CONCEPT_NAMES[w.concept],str(w.text),w.id]);
test('resource text drops every CR and is NUL terminated',()=>{const t=nativeVoiceResourceText(bytes('a\r\nb\r'));assert.deepEqual([...t],[97,10,98,0]);});
test('tokenizer skips separators and comments and reads quoted and bare tokens',()=>{
 const t=nativeVoiceResourceText(bytes(' ,\t; comment "x"\n bare,"two words" "" next'));const out=[];let r=nativeVoiceToken(t,0);while(r){out.push(str(r.token));r=nativeVoiceToken(t,r.next);}
 assert.deepEqual(out,['bare','two words','','next']);
 // A quoted token also ends at a tab or line feed; the original then skips that character.
 const open=nativeVoiceResourceText(bytes('"abc\nz'));const first=nativeVoiceToken(open,0);assert.equal(str(first.token),'abc');assert.equal(str(nativeVoiceToken(open,first.next).token),'z');
 // Bare tokens keep quotes and semicolons; only space, comma, tab and line feed end them.
 const bare=nativeVoiceResourceText(bytes('a"b;c d'));assert.equal(str(nativeVoiceToken(bare,0).token),'a"b;c');
});
test('tags must match exactly; an unknown tag ignores the rest of the file',()=>{
 const d=parse('eWordConceptIndex_sit "sit" "sit down" ""\neWordConceptIndex_Sit "x" ""\neWordConceptIndex_beg "beg" ""');
 assert.deepEqual(words(d),[['sit','sit',0],['sit','sit down',1]]);
});
test('a repeated tag adds a group; flattening follows concept order, ids follow parse order',()=>{
 const d=parse('eWordConceptIndex_sit "a" ""\neWordConceptIndex_beg "b" ""\neWordConceptIndex_sit "c", "d" ""');
 assert.equal(d.concepts[0].groups.length,2);
 assert.deepEqual(nativeVoiceBaseWords(d).map(w=>[w.index,w.id,str(w.text)]),[[0,0,'a'],[1,2,'c'],[2,3,'d'],[3,1,'b']]);
 // The recognizer reports base-list indices; 4b6750 searches token ids, so a
 // repeated tag after another tag maps indices to the wrong concept, as in Petz 4.
 assert.equal(nativeVoiceWordConcept(d,1,bytes('x\0'),()=>null),NATIVE_VOICE_CONCEPTS.beg);
});
test('words run to the end of the file without a terminator and reject 52-byte words',()=>{
 assert.deepEqual(words(parse('eWordConceptIndex_hold "wait" stay')),[['hold','wait',0],['hold','stay',1]]);
 assert.throws(()=>parse('eWordConceptIndex_hold "'+'x'.repeat(52)+'" ""'),/shorter than 52/);
 assert.equal(words(parse('eWordConceptIndex_hold "'+'x'.repeat(51)+'" ""')).length,1);
});
test('word ids map to concepts, names and unknown words',()=>{
 const d=parse('eWordConceptIndex_ball "ball" ""'),names=[bytes('Rex\0'),bytes('Tom\0')];
 const at=i=>names[i]??null;
 assert.equal(nativeVoiceWordConcept(d,-2,bytes('Rex\0'),at),0);
 assert.equal(nativeVoiceWordConcept(d,0,bytes('Rex\0'),at),NATIVE_VOICE_CONCEPTS.ball);
 assert.equal(nativeVoiceWordConcept(d,7,bytes('Rex\0'),at),-1);
 assert.equal(nativeVoiceWordConcept(d,1000,bytes('Rex\0'),at),1);
 assert.equal(nativeVoiceWordConcept(d,1001,bytes('Rex\0'),at),2);
 assert.equal(nativeVoiceWordConcept(d,1000,bytes('rex\0'),at),2,'case-sensitive strcmp');
 assert.equal(nativeVoiceWordConcept(d,1005,bytes('Rex\0'),at),-1,'past the adopted list');
 assert.equal(nativeVoiceDictionaryHasConcept(d,NATIVE_VOICE_CONCEPTS.ball),true);assert.equal(nativeVoiceDictionaryHasConcept(d,NATIVE_VOICE_CONCEPTS.stick),false);
});
test('77 concept names',()=>{assert.equal(NATIVE_VOICE_CONCEPT_NAMES.length,77);assert.equal(NATIVE_VOICE_CONCEPT_NAMES[27],'shell');assert.equal(NATIVE_VOICE_CONCEPT_NAMES[76],'future49');});
test('original Petz 5 vocabulary resources parse into the Petz 4 dictionary',context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'';
 if(!existsSync(python)||!existsSync(`${game}/Resource/Petz 5 Rez.dll`)){context.skip('Petz 5 installation and project Python required');return;}
 const result=spawnSync(python,['-c','import json,sys;from pathlib import Path;from server.petz.native_voice_resources import native_voice_resources;print(json.dumps(native_voice_resources(Path(sys.argv[1])/"Resource")))',game],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const rows=JSON.parse(result.stdout);assert.deepEqual(rows.map(r=>[r.module,r.resource]),[['Petz 5 Rez.dll','VOICEREC_GLOBAL'],['Toyz/Milk Bottle.toy','VOICEREC_MILK_X1']]);
 const resources=rows.map(r=>Uint8Array.from(Buffer.from(r.bytes,'base64')));
 assert.deepEqual(resources.map(b=>createHash('sha256').update(b).digest('hex')),['3fcf02ed135027ad1cd05e58857847bfd5e8e22e958390580244c8446bcd6b1e','af9718501c839c59ed44919f2ac328f923b48e94ee5a9d52727094a9dbf0b1a3']);
 const d=buildNativeVoiceDictionary(resources),base=nativeVoiceBaseWords(d);
 assert.equal(base.length,130);assert.equal(d.nextId,130);assert.ok(base.every(w=>w.index===w.id),'no repeated tag: base indices equal token ids');
 assert.deepEqual(d.concepts.map(c=>[NATIVE_VOICE_CONCEPT_NAMES[c.concept],c.groups.map(g=>g.length)]),[['userName',[8]],['positiveFeedback',[12]],['negativeFeedback',[8]],['comeHere',[4]],['fetchPrefix',[11]],['sit',[2]],['rollover',[4]],['playDead',[2]],['hold',[4]],['speak',[4]],['up',[4]],['down',[9]],['hide',[3]],['beg',[1]],['ball',[7]],['stick',[7]],['tossToy',[1]],['foodBowl',[8]],['brush',[7]],['chewMan',[8]],['clothes',[8]],['shell',[1]],['milkBottle',[7]]]);
 assert.equal(createHash('sha256').update(base.map(w=>NATIVE_VOICE_CONCEPT_NAMES[w.concept]+'='+str(w.text)).join('\n')).digest('hex'),'6ec69b62c82f9c6f362ad7d7f7079647629a03d5134d338973b10aa4d5ab69b0');
 const summary=nativeVoiceVocabularySummary(d);assert.equal(summary.words.length,130);assert.ok(summary.words.every((w,i)=>w.id===i&&typeof w.text==='string'));
 for(const name of ['getAttention','beQuiet'])assert.ok(!nativeVoiceDictionaryHasConcept(d,NATIVE_VOICE_CONCEPTS[name]),`${name} has no words`);
});
