// Pig and bunny sound rows (port addition; web/petz/native-pig-bunny-sounds.js). With the
// switch on, a pig's or bunny's young rows play the closest adult row of its own list,
// pitched up, a pig's dog-voice rows play its own recordings, and a bunny's voice and
// eating rows play its own rabbit recordings (port assets). The row tables are checked
// against the installed sound lists in tests/petz/test_native_pig_bunny_sounds.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gameFiles,gameFilesAvailable} from './game-files.mjs';
import {createNativeSoundPlayback} from '../../web/petz/native-sound-playback.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {nativePigBunnySoundRow,NATIVE_PIG_BUNNY_YOUNG_PITCH,NATIVE_BUNNY_SOUND_FILES} from '../../web/petz/native-pig-bunny-sounds.js';

test('the row tables: young rows pitched up, pig dog-voice rows at their own pitch, other breeds untouched',()=>{
 assert.deepEqual(nativePigBunnySoundRow('Pig.dog',296),{row:424,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH}); //ps_newborncry02 -> pg_squeal02
 assert.deepEqual(nativePigBunnySoundRow('Pig.dog',229),{row:447,pitch:1}); //gd_growlbark01 -> pg_angry01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',483),{row:116,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH}); //ca_burp01 (kitten band) -> adult ca_burp01
 assert.equal(nativePigBunnySoundRow('Pig.dog',219),null); //pgfleei1: never shipped, stays silent
 assert.equal(nativePigBunnySoundRow('Pig.dog',467),null); //pg_oinklow01: already the pig's own
 assert.equal(nativePigBunnySoundRow('Bunny.cat',463),null); //bw_grunts01: another breed's, stays silent
 assert.equal(nativePigBunnySoundRow('Bunny.cat',234),null); //ct_lickgroom01: a body sound, stays the cat recording
 assert.equal(nativePigBunnySoundRow(null,296),null);
 assert.equal(nativePigBunnySoundRow('Tabby.cat',296),null);
});

test('bunny voice rows play its own rabbit recordings: adult at their pitch, baby pitched up',()=>{
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',203),{row:203,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH,file:'BN_OINK01'}); //ks_infant01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',240),{row:240,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH,file:'BN_SQUEAK01'}); //ks_newborncry01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',146),{row:146,pitch:1,file:'BN_OINK03'}); //lowcat_cooing01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',358),{row:358,pitch:1,file:'BN_SQUEAK01'}); //ca_whimper01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',465),{row:465,pitch:1,file:'BN_GRUNT01'}); //ca_grunts01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',290),{row:290,pitch:1,file:'BN_PURR01'}); //purrfdin
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',227),{row:227,pitch:1,file:'BN_DRINK01'}); //ct_lapwater01
 const pins=NATIVE_BUNNY_SOUND_FILES['8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a'];
 assert.equal(pins[0],'Catz/Bunny.cat');
 for(let row=0;row<625;row++){const target=nativePigBunnySoundRow('Bunny.cat',row);if(target?.file)assert.ok(pins[1][target.file],target.file);}
});

function play(table,on,row,{frequency=0,line='sharedsnd\\all\\x.WAV'}={}){
 const memory={field8:4},mixer={},seen={};
 const actor={execution:{field0:table,flag18:1,field24:memory,field28:mixer,field8:100,fieldc:0,field10:frequency,flag14:0}};
 const world={nativePigsBunnies:on,
  getSoundShlGlobals:()=>({flag2b:0,flag2e:0,flag3ec:1,flag3ee:0,flag28:1,field274:0}),getSoundSSvGlobals:()=>({flag8:1}),
  getSoundName:(_a,id)=>{seen.row=id;return{value:`ptzfiles\\cat\\${line}`};},
  playCachedSound:(_a,_m,n,fx)=>{seen.name=n.value;seen.frequency=fx.field8;return[0,0,1,0,0];},isSoundHandleValid:()=>1};
 createNativeSoundPlayback(actor,world).play(Array(5).fill(0),row,actor.execution,0);return seen;}
const original={skip:!process.env.PETZ_GAME_DIR&&!gameFilesAvailable&&'Set PETZ_GAME_DIR or provide the tracked Petz assets and PETZ_TEST_PYTHON.'};
const breeds=['Dogz/Pig.dog','Catz/Bunny.cat','Catz/Tabby.cat'];
let tracked;
function bytes(name){
 if(process.env.PETZ_GAME_DIR)return readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name));
 tracked??=gameFiles(...breeds.map(file=>'Resource/'+file));
 return tracked[breeds.indexOf(name)];
}

test('XSoundPlay plays the mapped row with the raised frequency only for a pig or bunny with the switch on',original,async()=>{
 const pig=(await createNativeBreedStartupValues({},bytes('Dogz/Pig.dog'),{})).vtable,tabby=(await createNativeBreedStartupValues({},bytes('Catz/Tabby.cat'),{})).vtable;
 const name='ptzfiles\\cat\\sharedsnd\\all\\x.WAV';
 assert.deepEqual(play(pig,true,296),{row:424,name,frequency:Math.round(22050*NATIVE_PIG_BUNNY_YOUNG_PITCH)});
 assert.deepEqual(play(pig,true,296,{frequency:2000}),{row:424,name,frequency:Math.round(20000*NATIVE_PIG_BUNNY_YOUNG_PITCH)});
 assert.deepEqual(play(pig,true,229),{row:447,name,frequency:0});
 assert.deepEqual(play(pig,false,296),{row:296,name,frequency:0});
 assert.deepEqual(play(tabby,true,296),{row:296,name,frequency:0});
});

test('XSoundPlay plays a bunny its own rabbit recording with the switch on, the cat recording with it off',original,async()=>{
 const bunny=(await createNativeBreedStartupValues({},bytes('Catz/Bunny.cat'),{})).vtable,tabby=(await createNativeBreedStartupValues({},bytes('Catz/Tabby.cat'),{})).vtable;
 const kitten={line:'sharedsnd\\kitten\\ks_infant01.WAV'},cooing={line:'sharedsnd\\all\\lowcat_cooing01.WAV'};
 assert.deepEqual(play(bunny,true,203,kitten),{row:203,name:'ptzfiles\\cat\\sharedsnd\\kitten\\BN_OINK01.wav',frequency:Math.round(22050*NATIVE_PIG_BUNNY_YOUNG_PITCH)});
 assert.deepEqual(play(bunny,true,146,cooing),{row:146,name:'ptzfiles\\cat\\sharedsnd\\all\\BN_OINK03.wav',frequency:0});
 assert.deepEqual(play(bunny,false,203,kitten),{row:203,name:'ptzfiles\\cat\\sharedsnd\\kitten\\ks_infant01.WAV',frequency:0});
 assert.deepEqual(play(bunny,false,146,cooing),{row:146,name:'ptzfiles\\cat\\sharedsnd\\all\\lowcat_cooing01.WAV',frequency:0});
 assert.deepEqual(play(tabby,true,146,cooing),{row:146,name:'ptzfiles\\cat\\sharedsnd\\all\\lowcat_cooing01.WAV',frequency:0});
});
