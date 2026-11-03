// Pig and bunny sound rows (port addition; web/native-pig-bunny-sounds.js). With the
// switch on, a pig's or bunny's young rows play the closest adult row of its own list,
// pitched up, and a pig's dog-voice rows play its own recordings. The row tables are
// checked against the installed sound lists in tests/test_native_pig_bunny_sounds.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeSoundPlayback} from '../web/native-sound-playback.js';
import {createNativeBreedStartupValues} from '../web/native-breed-startup-values.js';
import {nativePigBunnySoundRow,NATIVE_PIG_BUNNY_YOUNG_PITCH} from '../web/native-pig-bunny-sounds.js';

test('the row tables: young rows pitched up, pig dog-voice rows at their own pitch, other breeds untouched',()=>{
 assert.deepEqual(nativePigBunnySoundRow('Pig.dog',296),{row:424,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH}); //ps_newborncry02 -> pg_squeal02
 assert.deepEqual(nativePigBunnySoundRow('Pig.dog',229),{row:447,pitch:1}); //gd_growlbark01 -> pg_angry01
 assert.deepEqual(nativePigBunnySoundRow('Bunny.cat',203),{row:146,pitch:NATIVE_PIG_BUNNY_YOUNG_PITCH}); //ks_infant01 -> lowcat_cooing01
 assert.equal(nativePigBunnySoundRow('Pig.dog',219),null); //pgfleei1: never shipped, stays silent
 assert.equal(nativePigBunnySoundRow('Pig.dog',467),null); //pg_oinklow01: already the pig's own
 assert.equal(nativePigBunnySoundRow('Bunny.cat',463),null); //bw_grunts01: another breed's, stays silent
 assert.equal(nativePigBunnySoundRow(null,296),null);
 assert.equal(nativePigBunnySoundRow('Tabby.cat',296),null);
});

test('XSoundPlay plays the mapped row with the raised frequency only for a pig or bunny with the switch on',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const bytes=name=>readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name));
 const pig=(await createNativeBreedStartupValues({},bytes('Dogz/Pig.dog'),{})).vtable,tabby=(await createNativeBreedStartupValues({},bytes('Catz/Tabby.cat'),{})).vtable;
 function play(table,on,row,frequency=0){
  const memory={field8:4},mixer={},seen={};
  const actor={execution:{field0:table,flag18:1,field24:memory,field28:mixer,field8:100,fieldc:0,field10:frequency,flag14:0}};
  const world={nativePigsBunnies:on,
   getSoundShlGlobals:()=>({flag2b:0,flag2e:0,flag3ec:1,flag3ee:0,flag28:1,field274:0}),getSoundSSvGlobals:()=>({flag8:1}),
   getSoundName:(_a,id)=>{seen.row=id;return{value:'x.wav'};},
   playCachedSound:(_a,_m,_n,fx)=>{seen.frequency=fx.field8;return[0,0,1,0,0];},isSoundHandleValid:()=>1};
  createNativeSoundPlayback(actor,world).play(Array(5).fill(0),row,actor.execution,0);return seen;}
 assert.deepEqual(play(pig,true,296),{row:424,frequency:Math.round(22050*NATIVE_PIG_BUNNY_YOUNG_PITCH)});
 assert.deepEqual(play(pig,true,296,2000),{row:424,frequency:Math.round(20000*NATIVE_PIG_BUNNY_YOUNG_PITCH)});
 assert.deepEqual(play(pig,true,229),{row:447,frequency:0});
 assert.deepEqual(play(pig,false,296),{row:296,frequency:0});
 assert.deepEqual(play(tabby,true,296),{row:296,frequency:0});
});
