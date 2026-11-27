import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';

const ansi=text=>Buffer.from(text,'latin1');
const programStrings=new URL('../../resources/oddballz/program/strings.json',import.meta.url);
test('original egg INI maps the shipped resource labels and decodes the ANSI name',{skip:!existsSync(programStrings)},()=>{
 const labels=JSON.parse(readFileSync(programStrings,'utf8'));
 const expected=Array.from({length:15},(_,i)=>[i+6,i+1]).concat([[55,19],[56,11],[57,126],[99,0],[137,0]]);
 const lines=expected.map(([id,value])=>labels[1000+id]+'='+value);
 const file=ansi('[OTHER]\r\nAge=invalid\r\n[oddballz]\r\n; comment\r\n'+lines.join('\r\n')+
  '\r\n'+labels[1045]+'=André\x92s Oddball\r\nUnrelated=other\r\n[Other]\r\nFear=99');
 assert.deepEqual(readOddballzEggProfile(file),{values:expected,name:'André’s Oddball'});
});
