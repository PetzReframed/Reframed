import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserVoiceMatcher,normalizeVoiceText,voicePhoneticKey,voiceEditDistance,voiceMatchScore} from '../web/browser-voice-matcher.js';
// Synthetic vocabulary (ids are base-list indices; names are 1000 + i).
const words=['sit','sit down','beg','come','here','stay','ball','get the ball','wheres the ball','get','good','no','roll over','speak','hide','dead'].map((text,id)=>({id,text}));
const id=text=>words.find(w=>w.text===text).id;
const names=[{id:1000,text:'Scrappy'},{id:1001,text:'Zorbix'},{id:1002,text:'Siobhan',soundsLike:['shivawn']}];
const matcher=createBrowserVoiceMatcher({words,names});
const ids=t=>matcher.match(t).ids;
test('normalization folds case, punctuation, apostrophes, accents and small numbers',()=>{
 assert.equal(normalizeVoiceText("  Where's   the BALL?! "),'wheres the ball');assert.equal(normalizeVoiceText('Café 2 go'),'cafe two go');assert.equal(normalizeVoiceText('…'),'');
});
test('phonetic keys and edit distance',()=>{
 assert.equal(voicePhoneticKey('phone'),voicePhoneticKey('fone'));assert.equal(voicePhoneticKey('Knight'),voicePhoneticKey('night'));
 assert.equal(voicePhoneticKey('sit'),voicePhoneticKey('set'));assert.notEqual(voicePhoneticKey('sit'),voicePhoneticKey('hit'));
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
