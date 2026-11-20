import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {initializeOddballzTrayVoices,tickOddballzTrayVoices} from '../../web/oddballz/cat-sound.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

const ansi=text=>Buffer.from(text,'latin1');
const parse=body=>readOddballzEggProfile(ansi('[ODDBALLZ]\r\n'+body));

const programStrings=new URL('../../resources/oddballz/program/strings.json',import.meta.url);
test('original egg INI maps the shipped resource labels and decodes the ANSI name',{skip:!existsSync(programStrings)},()=>{
 const labels=JSON.parse(readFileSync(programStrings,'utf8'));
 const expected=Array.from({length:15},(_,i)=>[i+6,i+1]).concat([[55,19],[56,11],[57,126],[99,0],[137,0]]);
 const lines=expected.map(([id,value])=>labels[1000+id]+'='+value);
 const file=ansi('[OTHER]\r\nAge=invalid\r\n[oddballz]\r\n; comment\r\n'+lines.join('\r\n')+
  '\r\n'+labels[1045]+'=André\x92s Oddball\r\nUnrelated=other\r\n[Other]\r\nFear=99');
 assert.deepEqual(readOddballzEggProfile(file),{values:expected,name:'André’s Oddball'});
});

test('original egg INI preserves omitted rows and explicit empty names',()=>{
 assert.deepEqual(parse('  fEaR = +0010\n'),{values:[[13,10]]});
 assert.deepEqual(parse('Oddball Name='),{values:[],name:''});
 assert.deepEqual(parse('Oddball Name="A=B"'),{values:[],name:'A=B'});
 assert.deepEqual(parse('Oddball Name='+'n'.repeat(128)),{values:[],name:'n'.repeat(128)});
});

test('original egg INI validates a saved visit date before accepting the slot changes',()=>{
 for(const rows of ['Last Month=4\nLast Day=31','Last Day=30\nLast Month=2',
  'Last Day=29\nLast Month=2\nLast Year=0','Last Year=126\nLast Month=2\nLast Day=29']){
  assert.throws(()=>parse('Oddball Name=Replacement\nAge=90\n'+rows),/date/i,rows);
 }
 for(const year of [100,124])assert.deepEqual(parse('Last Day=29\nLast Month=2\nLast Year='+year),
  {values:[[55,29],[56,2],[57,year]]});
 assert.deepEqual(parse('Last Month=2\nLast Day=29'),{values:[[56,2],[55,29]]});
 assert.deepEqual(parse('Last Day=31'),{values:[[55,31]]});
});

test('partial egg INI validates the committed destination date before replacing its age and name',async()=>{
 const {indexedDB}=memoryOrigin();
 const open=()=>openOddballzStorage({indexedDB});
 const first=await open(),peer=await open(),slot={tray:1,slot:2};
 await first.readCreatureProfiles();
 await peer.importEggProfile({...slot,...parse('Age=37\nOddball Name=Wally\nLast Day=31\nLast Month=3\nLast Year=126')});
 peer.close();
 const edit=parse('Age=90\nOddball Name=Replacement\nLast Month=4');
 await assert.rejects(first.importEggProfile({...slot,...edit}),/date/i);
 await first.importEggProfile({tray:1,slot:3,...edit}); // No previous day.
 first.close();
 const restored=await open();
 const {integers,eggNames}=await restored.readCreatureProfiles();
 assert.deepEqual([20,55,56,57].map(id=>integers.get('1/2/'+id)),[37,31,3,126]);
 assert.equal(eggNames.get('1/2'),'Wally');
 assert.equal(integers.get('1/3/56'),4);assert.equal(eggNames.get('1/3'),'Replacement');
 await restored.importEggProfile({...slot,...parse('Last Day=30\nLast Month=4')});
 restored.close();
});

test('imported Brand New Egg controls the first tray greeting across profile reopens',async()=>{
 const {indexedDB}=memoryOrigin();
 async function importIni(body){
  const store=await openOddballzStorage({indexedDB});
  try{await store.importEggProfile({tray:1,slot:0,...parse(body)});}finally{store.close();}
 }
 async function hearTray(){
  const store=await openOddballzStorage({indexedDB});
  try{
   const creatureProfiles=await store.readCreatureProfiles(),voices=[],writes=[];
   const w={crate:{eggs:[{code:'WA',tray:1,slot:1}],tray:1,out:[]},random:{next:()=>50},
    cat:{sound:{requestDefaults:{},setup(){},admit(request){voices.push(request.id);}}},
    shelfSound:{hasTrayVoice:()=>true,selectEgg(){}},scene:{creatureProfiles,
     catSoundTables:new Map([['\\ptzfiles\\odd\\wa\\wa_snd.txt',{}]]),
     writeCreatureProfile:change=>writes.push(store.writeCreatureProfile(change))}};
   initializeOddballzTrayVoices(w);
   tickOddballzTrayVoices(w);
   await Promise.all(writes);
   assert.equal(creatureProfiles.integers.get('1/0/20'),37);
   return voices;
  }finally{store.close();}
 }
 await importIni('Age=37\nBrand New Egg=0');
 assert.deepEqual(await hearTray(),[]);
 await importIni('Brand New Egg=1');
 assert.deepEqual(await hearTray(),[216]);
 assert.deepEqual(await hearTray(),[]);
});

test('original egg INI rejects a malformed known field, ambiguous record or unsafe encoding as a whole',()=>{
 for(const invalid of ['Age=9x','Age=101','Energy=-1','Fear: 5','First Time=2','Brand New Egg=2','Last Day=0',
  'Last Month=13','Last Year=32768','Age=3\nAGE=4','Oddball Name='+'x'.repeat(129),
  'Oddball Name=x\x00y','Oddball Name=x\x01y']){
  assert.throws(()=>parse('Independence=50\n'+invalid),undefined,invalid);
 }
 for(const file of [ansi('[Other]\nAge=4'),ansi('[ODDBALLZ]\nOther=3'),new Uint8Array(65537),
  Buffer.from([0xff,0xfe,0x41,0]),Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),ansi('[ODDBALLZ]\nAge=3')])])
  assert.throws(()=>readOddballzEggProfile(file));
});
