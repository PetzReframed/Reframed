import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserVoiceMatcher,normalizeVoiceText,voicePhonemes,voiceSoundDistance,voiceEditDistance,voiceMatchScore,validateBrowserVoiceAliases} from '../web/browser-voice-matcher.js';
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
 assert.deepEqual(createBrowserVoiceMatcher({names:[{id:1000,text:'Jeep'}]}).match('Jeeb').ids,[1000],'voiced and voiceless stops fold');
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
