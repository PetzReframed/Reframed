// Native model2477/2479/247b/247d,1058:01ea and2787..282f.
// First-line sscanf %d%s%d writes each converted WORD into the inherited model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
const bytes=text=>new TextEncoder().encode(text+'\n\0');
const inherited=()=>readOddballzLnzModel(bytes('[Head Rotation Limits]\n-63, 62\n[Head Tilt Limits]\n-43, 42'));

test('native head limits default to rotation plus/minus80 and tilt plus/minus75 with independent owners',()=>{
 const a=emptyOddballzLnzModel(),b=emptyOddballzLnzModel();
 assert.deepEqual(a.headLimits,{rotation:[-80,80],tilt:[-75,75]});assert.notEqual(a.headLimits,b.headLimits);
 assert.notEqual(a.headLimits.rotation,b.headLimits.rotation);assert.notEqual(a.headLimits.tilt,b.headLimits.tilt);
 a.headLimits.rotation[0]=4;assert.equal(b.headLimits.rotation[0],-80);
});
for(const [section,kind] of [['Head Rotation Limits','rotation'],['Head Tilt Limits','tilt']])test(`${section} overrides only its pair and retains inherited model/array identity`,()=>{
 const model=inherited(),limits=model.headLimits,pair=limits?.[kind];
 const result=readOddballzLnzModel(bytes(`[${section}]\n-12, 13\n-99, 99`),model);
 const expected={rotation:[-63,62],tilt:[-43,42]};expected[kind]=[-12,13];
 assert.deepEqual(result.headLimits,expected);assert.equal(result,model);assert.equal(result.headLimits,limits);assert.equal(result.headLimits[kind],pair);
});
test('head limit separator is a scanf string token, not a comma parser or a whitespace-separated pair',()=>{
 for(const [line,want] of [['-12, 13',[-12,13]],['-12 ; 13',[-12,13]],['-12,13',[-12,62]],['-12 13',[-12,62]],['-12',[-12,62]],['-12 , no',[-12,62]]]){
  const model=inherited();readOddballzLnzModel(bytes('[Head Rotation Limits]\n'+line),model);assert.deepEqual(model.headLimits?.rotation,want,line);
 }
});
test('blank/comment/failed first lines retain old words and later lines/duplicate sections do not override them',()=>{
 const model=inherited();readOddballzLnzModel(bytes('[Head Rotation Limits]\n;comment\n-1, 1\n[Head Rotation Limits]\n-2, 2\n[Head Tilt Limits]\n\n-3, 3'),model);
 assert.deepEqual(model.headLimits,{rotation:[-63,62],tilt:[-43,42]});
 readOddballzLnzModel(bytes('[Default Scales]\n110\n120'),model);assert.deepEqual(model.headLimits,{rotation:[-63,62],tilt:[-43,42]});
});
test('head limits keep signed16 scan wrapping and reversed ranges without normalization',()=>{
 const model=readOddballzLnzModel(bytes('[Head Rotation Limits]\n65535, 32768\n[Head Tilt Limits]\n70000, -65537'));
 assert.deepEqual(model.headLimits,{rotation:[-1,-32768],tilt:[4464,-1]});
});
test('separately inherited species do not share head-limit pairs or rewrite source bytes',()=>{
 const source=bytes('[Head Rotation Limits]\n-32, 31'),before=Uint8Array.from(source),a=readOddballzLnzModel(source),b=readOddballzLnzModel(source);
 readOddballzLnzModel(bytes('[Head Rotation Limits]\n-3, 3'),a);
 assert.deepEqual(a.headLimits,{rotation:[-3,3],tilt:[-75,75]});assert.deepEqual(b.headLimits,{rotation:[-32,31],tilt:[-75,75]});assert.deepEqual(source,before);
});
