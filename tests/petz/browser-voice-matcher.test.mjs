import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {fileURLToPath} from 'node:url';
import {createBrowserVoiceMatcher,normalizeVoiceText,voicePhonemes,voiceSoundDistance,voiceEditDistance,voiceMatchScore,validateBrowserVoiceAliases,parseVoiceDictionary,voiceWordSounds} from '../../web/shared/browser-voice-matcher.js';
// Synthetic vocabulary (ids are base-list indices; names are 1000 + i).
const words=['sit','sit down','beg','come','here','stay','ball','get the ball','wheres the ball','get','good','no','roll over','speak','hide','dead'].map((text,id)=>({id,text}));
const id=text=>words.find(w=>w.text===text).id;
const names=[{id:1000,text:'Scrappy'},{id:1001,text:'Zorbix'},{id:1002,text:'Siobhan',soundsLike:['shivawn']}];
const matcher=createBrowserVoiceMatcher({words,names});
const ids=t=>matcher.match(t).ids;
test('normalization folds case, punctuation, apostrophes, accents and small numbers',()=>{
 assert.equal(normalizeVoiceText("  Where's   the BALL?! "),'wheres the ball');assert.equal(normalizeVoiceText('Café 2 go'),'cafe two go');assert.equal(normalizeVoiceText('…'),'');
});
test('letter-to-sound rules, sound distance and edit distance',()=>{
 assert.equal(voicePhonemes('phone'),voicePhonemes('fone'));assert.equal(voicePhonemes('Knight'),voicePhonemes('night'));
 assert.equal(voicePhonemes('know'),voicePhonemes('no'));assert.equal(voicePhonemes('weight'),voicePhonemes('wait'));assert.equal(voicePhonemes('hear'),voicePhonemes('here'));
 assert.equal(voicePhonemes('ball'),'BOL');assert.equal(voicePhonemes('bowl'),'BoL');assert.equal(voicePhonemes('down'),'D2N');assert.equal(voicePhonemes('hide'),'H1D');
 assert.ok(voiceSoundDistance('SiT','SIT')<voiceSoundDistance('HIT','SIT'),'a vowel change costs less than another consonant');
 assert.ok(voiceSoundDistance('BIG','BEG')<voiceSoundDistance('BIT','BEG'),'and less than a changed final consonant');
 assert.equal(voiceEditDistance('kitten','sitting'),3);assert.equal(voiceEditDistance('',''),0);
 assert.equal(voiceMatchScore('Sit!','sit'),1);assert.ok(voiceMatchScore('what','sit')<0.6);
});
test('commands, longest phrase first, in spoken order',()=>{
 assert.deepEqual(ids('Sit!'),[id('sit')]);
 assert.deepEqual(ids('sit down'),[id('sit down')]);
 assert.deepEqual(ids("Where's the ball?"),[id('wheres the ball')]);
 assert.deepEqual(ids('get the ball'),[id('get the ball')]);
 assert.deepEqual(ids('come here'),[id('come'),id('here')]);
 assert.deepEqual(ids('good, good'),[id('good'),id('good')]);
});
test('disfluent and mis-transcribed commands',()=>{
 assert.deepEqual(ids('um, sit, uh'),[id('sit')]);
 assert.deepEqual(ids('set'),[id('sit')],'a near homophone still matches');
 assert.deepEqual(ids('rollover'),[id('roll over')],'joined words match a phrase');
 assert.deepEqual(ids('speek'),[id('speak')]);
});
test('sound-alike words: vowels and voiced pairs are near, other consonants are not',()=>{
 for(const heard of ['seat','set','sat','Sit.','zit'])assert.deepEqual(ids(heard),[id('sit')],heard);
 assert.deepEqual(ids('stey'),[id('stay')]);assert.deepEqual(ids('stay'),[id('stay')],'stay is not sit');
 assert.deepEqual(ids('seat down'),[id('sit down')]);assert.deepEqual(ids('big'),[id('beg')]);
 for(const chatter of ['hit','sick','kit','it','is it','what time is it','did you see it','the kids are at school'])assert.deepEqual(ids(chatter),[-2],chatter);
 assert.ok(voiceMatchScore('seat','sit')>voiceMatchScore('seat','stay'));
});
test('owner aliases rewrite heard words before matching',()=>{
 const strict=createBrowserVoiceMatcher({words,names,aliases:{seat:'sit','where is':'wheres',zib:'sit'}},{wordThreshold:1,nameThreshold:1});
 assert.deepEqual(strict.match('Seat!').ids,[id('sit')],'an alias matches even with sound-alikes off');
 assert.deepEqual(strict.match('Where is the ball?').ids,[id('wheres the ball')],'a multi-word alias joins a phrase');
 assert.deepEqual(strict.match('Scrappy, zib').ids,[1000,id('sit')]);
 assert.equal(strict.aliases,3);assert.deepEqual(strict.match('set').ids,[-2]);
 assert.deepEqual(validateBrowserVoiceAliases({version:1,aliases:{seat:'sit'}}),{seat:'sit'});
 for(const bad of [null,{aliases:{}},{version:2,aliases:{}},{version:1,aliases:[]},{version:1,aliases:{seat:3}},{version:1,aliases:{'…':'sit'}},{version:1,aliases:{seat:' '}}])
  assert.throws(()=>validateBrowserVoiceAliases(bad),TypeError,JSON.stringify(bad));
});
test('pet names: fuzzy, non-dictionary and sounds-like spellings',()=>{
 assert.deepEqual(ids('Scrappy, sit'),[1000,id('sit')]);
 assert.deepEqual(ids('scrappie sit down'),[1000,id('sit down')]);
 assert.deepEqual(ids('Zorbics'),[1001]);
 assert.deepEqual(createBrowserVoiceMatcher({names:[{id:1000,text:'Pip'}]}).match('Pib').ids,[1000],'voiced and voiceless stops fold');
 assert.deepEqual(ids('shivon come'),[1002,id('come')]);
 assert.deepEqual(ids('Siobhan'),[1002]);
});
test('unrelated speech is a general sound (-2), as Petz 4 reported an unknown firm word',()=>{
 for(const chatter of ['what a lovely day today','the weather is nice','turn the television off please','I am going to the shop'])
  assert.deepEqual(ids(chatter),[-2],chatter);
 assert.deepEqual(matcher.match('the weather is nice').matches.map(m=>m.kind),['unknown']);
 assert.deepEqual(ids(''),[],'no speech, no word');assert.deepEqual(ids(' … '),[]);
 assert.deepEqual(ids('the weather sit'),[id('sit')],'only a wholly unmatched utterance is a general sound');
 assert.deepEqual(createBrowserVoiceMatcher({words},{unknownWord:null}).match('the weather').ids,[]);
});
test('at most four words per utterance and validated ids',()=>{
 assert.equal(ids('sit sit sit sit sit sit').length,4);
 assert.throws(()=>createBrowserVoiceMatcher({words:[{id:'x',text:'sit'}]}),TypeError);
 assert.deepEqual(createBrowserVoiceMatcher({words},{wordThreshold:1}).match('set').ids,[-2],'threshold is configurable');
});
// A few CMU Pronouncing Dictionary words, front-coded as in the table that
// tools/petz/fetch_voice_engine.py builds (resources/petz/voice/dictionary).
const table=pairs=>{let previous='';return pairs.sort(([a],[b])=>a<b?-1:1).map(([word,sounds])=>{let k=0;while(k<Math.min(9,word.length-1,previous.length)&&word[k]===previous[k])k++;previous=word;return`${k}${word.slice(k)} ${sounds}`;}).join('\n')+'\n';};
const DICTIONARY=parseVoiceDictionary(table(Object.entries({sit:'SIT',seat:'SiT',set:'SET',sat:'SaT',stay:'STe',beg:'BEG',big:'BIG',come:'KUM',here:'HIR',ball:'BOL',the:'8@',get:'GET',good:'G5D',no:'No',roll:'RoL',over:'oV3',speak:'SPiK',hide:'H1D',dead:'DED',down:'D2N',wheres:'WERZ',scrappy:'SKRaPi',
 hit:'HIT',sick:'SIK',kit:'KIT',it:'IT',is:'IZ',what:'WUT',time:'T1M',did:'DID',you:'Yu',see:'Si',kids:'KIDZ',are:'AR',at:'aT',school:'SKuL',noodle:'Nud@L',bug:'BUG'})));
test('the dictionary table is read back word for word',()=>{
 assert.deepEqual([...parseVoiceDictionary('0sit SIT\n3ter SIT3\n0the 8@\n')],[['sit','SIT'],['sitter','SIT3'],['the','8@']]);
 assert.equal(DICTIONARY.get('wheres'),'WERZ');assert.equal(DICTIONARY.size,38);
});
test('word sounds: dictionary, then two dictionary words, then the letter-to-sound rules',()=>{
 assert.equal(voiceWordSounds('seat',DICTIONARY),'SiT');
 assert.equal(voiceWordSounds('noodlebug',DICTIONARY),'Nud@LBUG','a compound name');
 assert.equal(voiceWordSounds('zorbix',DICTIONARY),voicePhonemes('zorbix'));
 assert.equal(voiceWordSounds('seat'),voicePhonemes('seat'),'no dictionary: the rules');
 assert.ok(voiceMatchScore('seat','sit',undefined,DICTIONARY)>voiceMatchScore('seat','stay',undefined,DICTIONARY));
});
test('with the dictionary, sound-alikes match without aliases and chatter stays out',()=>{
 const cmu=createBrowserVoiceMatcher({words,names,dictionary:DICTIONARY}),heard=t=>cmu.match(t).ids;
 for(const said of ['seat','set','sat','Sit.'])assert.deepEqual(heard(said),[id('sit')],said);
 assert.deepEqual(heard('stay'),[id('stay')]);assert.deepEqual(heard('seat down'),[id('sit down')]);assert.deepEqual(heard('big'),[id('beg')]);
 assert.deepEqual(heard("Where's the ball?"),[id('wheres the ball')]);
 for(const chatter of ['hit','sick','kit','it','is it','what time is it','did you see it','the kids are at school'])assert.deepEqual(heard(chatter),[-2],chatter);
});
test('names with the dictionary: in it, made of two of its words, or by the rules, never worse than the rules',()=>{
 const pets=[...names,{id:1003,text:'Noodlebug'}],cmu=createBrowserVoiceMatcher({words,names:pets,dictionary:DICTIONARY}),rules=createBrowserVoiceMatcher({words,names:pets});
 for(const [said,expected] of [['Scrappy, sit',[1000,id('sit')]],['scrappie sit down',[1000,id('sit down')]],['Zorbics',[1001]],['shivon come',[1002,id('come')]],['noodle bug',[1003]],['Noodlebug, stay',[1003,id('stay')]]]){
  assert.deepEqual(cmu.match(said).ids,expected,said);
  for(const m of rules.match(said).matches.filter(m=>m.kind==='name'))assert.ok(cmu.match(said).matches.find(x=>x.id===m.id).score>=m.score-1e-9,`${said}: ${m.text}`);
 }
});
// The installed table (python -m tools.petz.fetch_voice_engine), when present.
test('installed CMU dictionary: sound-alikes of game words and test names',async context=>{
 const path=fileURLToPath(new URL('../../resources/petz/voice/dictionary/cmudict-sounds.txt.gz',import.meta.url));
 if(!existsSync(path)){context.skip('dictionary not installed (python -m tools.petz.fetch_voice_engine)');return;}
 const dictionary=parseVoiceDictionary(gunzipSync(readFileSync(path)).toString());assert.ok(dictionary.size>100000);
 // The names the voice fixtures speak, as their generator (tools/petz/generate_voice_fixtures.mjs) recorded them.
 const clips=JSON.parse(readFileSync(new URL('./fixtures/voice/provenance.json',import.meta.url),'utf8')).clips,spoken=file=>clips.find(clip=>clip.file===file).text.replace(/\W+$/,'');
 const [one,two]=[spoken('name.wav'),spoken('name-two.wav')];
 const cmu=createBrowserVoiceMatcher({words,names:[{id:1000,text:one},{id:1001,text:two}],dictionary}),heard=t=>cmu.match(t).ids;
 for(const said of ['seat','set','sat','sit'])assert.deepEqual(heard(said),[id('sit')],said);
 assert.deepEqual(heard(`${two}, sit down`),[1001,id('sit down')]);assert.deepEqual(heard(`${one.toLowerCase()} come here`),[1000,id('come'),id('here')]);
 for(const chatter of ['what time is it','the kids are at school','turn the television off please'])assert.deepEqual(heard(chatter),[-2],chatter);
 for(const said of ['Dead','dad','dab'])assert.ok(cmu.practice(said,'dad'),`practice: ${said} for dad`);assert.equal(cmu.practice('sit','dad'),null);
});
test('Practice asks only whether the target was said: "dead", "dad" or "dab" count as "dad"',()=>{
 const vocabulary=[...words,{id:100,text:'dad'},{id:101,text:'bad'}],rules=createBrowserVoiceMatcher({words:vocabulary}),cmu=createBrowserVoiceMatcher({words:vocabulary,dictionary:DICTIONARY});
 for(const m of [rules,cmu]){
  for(const heard of ['Dead.','dad','dab','Dad!','um dead'])assert.ok(m.practice(heard,'dad'),heard);
  for(const heard of ['sit','the weather is nice','hello','come here',''])assert.equal(m.practice(heard,'dad'),null,heard);
  assert.deepEqual(m.match('dead').ids,[id('dead')],'commands keep their rules: "dead" heard is the command "dead"');
  assert.equal(m.practice('Dead.','dad').heard,'dead');assert.equal(m.practice('where is the ball','wheres the ball').heard,'where is the ball');
 }
 assert.equal(createBrowserVoiceMatcher({words:vocabulary},{practiceThreshold:0.9}).practice('dab','dad'),null,'threshold is configurable');
});
