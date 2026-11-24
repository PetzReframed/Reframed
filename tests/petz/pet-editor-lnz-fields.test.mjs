import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeLnzText,encodeLnzText,findBytes} from '../../web/petz/editor/lnz-text.js';
import {inspectLnzFields,changeLnzNumbers,overrideColorIndex,lnzRecordAt} from '../../web/petz/editor/lnz-fields.js';
// Tools > Editor: the exact LNZ text codec (lnz-text.js) and the numbers of a definition with their byte positions
// (lnz-fields.js), on a small definition written here: three base balls, one added ball, a line and a colour
// override, with Windows line endings and comments. A guided edit changes one number and keeps every other byte.
const CRLF='\r\n';
const DEFINITION=['; a definition for the editor\'s tests',
 '[Ballz Info]','12 0 0 0 0 30 0 -1 0 0 ; head','14 0 0 0 0 +20 0 2 0 0','16 0 0 0 0 10 0 -1 0 0',
 '[Add Ball]','0 0 -20 0 40 -1 -1 0 0 -1 12 0 0 1 -1',
 '[Linez]','0 1 0 -1 -1 -1 100 100',
 '[Color Info Override]','1 9 0 -1',
 '[Texture List]','\\art\\textures\\one.bmp 1','\\art\\textures\\two.bmp 1',''].join(CRLF);
const bytes=encodeLnzText(DEFINITION);

test('the codec gives back every byte but NUL, and refuses what Windows-1252 cannot hold',()=>{
 const all=Uint8Array.from({length:255},(_,i)=>i+1);
 assert.deepEqual(encodeLnzText(decodeLnzText(all)),all);
 assert.throws(()=>encodeLnzText('Ā'),/U\+100/);assert.throws(()=>encodeLnzText('a\0b'),/NUL/);assert.throws(()=>decodeLnzText(Uint8Array.of(65,0)),/NUL/);
 assert.equal(findBytes(Uint8Array.of(1,1,1,2,1,1,2),Uint8Array.of(1,1,2)),1);assert.equal(findBytes(Uint8Array.of(1,1,1,2,1,1,2),Uint8Array.of(1,1,2),2),4);
 assert.equal(findBytes(Uint8Array.of(1,2),Uint8Array.of(3)),-1);assert.throws(()=>findBytes(Uint8Array.of(1),new Uint8Array(0)),/1 to 64/);
});

test('balls, added balls and overrides are read with their positions; an override wins over the ball\'s own field',()=>{
 const fields=inspectLnzFields(bytes);
 assert.equal(fields.balls.length,4);assert.deepEqual(fields.balls.map(ball=>ball.section),['ballz info','ballz info','ballz info','add ball']);
 assert.equal(fields.ballToken(0,'color').value,12);assert.equal(fields.ballToken(1,'size').text,'+20');assert.equal(fields.ballToken(3,'color').value,40);
 assert.equal(fields.ballToken(3,'texture').value,1);assert.equal(fields.ballToken(3,'size').value,12);
 // Ball 1's colour and texture are in [Color Info Override]; the override row is the one edited.
 assert.equal(fields.ballToken(1,'color').value,9);assert.equal(fields.overrideToken(1,'color').value,9);assert.equal(fields.ballToken(1,'texture').value,-1);
 assert.equal(fields.ballToken(0,'texture').value,-1);assert.equal(fields.overrideToken(0,'color'),undefined);
 const token=fields.ballToken(2,'size');assert.equal(DEFINITION.slice(token.start,token.end),'10');
 assert.equal(fields.sections.get('linez')[0].tokens.length,8);assert.equal(fields.sections.get('texture list')[0].tokens.length,0);
 assert.deepEqual([0,255,8,9,5,244].map(overrideColorIndex),[244,245,248,7,5,244]);
});

test('a guided edit changes only its numbers; an unchanged value keeps its spelling; a stale or overlapping edit is refused',()=>{
 const fields=inspectLnzFields(bytes);
 const changed=changeLnzNumbers(bytes,[{token:fields.ballToken(0,'color'),value:13},{token:fields.ballToken(2,'size'),value:-4}]);
 assert.equal(decodeLnzText(changed),DEFINITION.replace('12 0 0 0 0 30','13 0 0 0 0 30').replace('16 0 0 0 0 10','16 0 0 0 0 -4'));
 assert.deepEqual(changeLnzNumbers(bytes,[{token:fields.ballToken(1,'size'),value:20}]),bytes,'+20 stays +20');
 assert.throws(()=>changeLnzNumbers(changed,[{token:fields.ballToken(2,'size'),value:5}]),/stale/);
 assert.throws(()=>changeLnzNumbers(bytes,[{token:fields.ballToken(0,'color'),value:1},{token:fields.ballToken(0,'color'),value:2}]),/overlap/);
 assert.throws(()=>changeLnzNumbers(bytes,[{token:fields.ballToken(0,'color'),value:1.5}]),/32-bit/);
});

test('random variation blocks need the explicit allowance; a repeated section is refused',()=>{
 const varied=encodeLnzText(['[Ballz Info]','1 0 0 0 0 5 0 -1','[Move]','#1','0 1 2 3','##',''].join(CRLF));
 assert.throws(()=>inspectLnzFields(varied),/random variation/);
 const fields=inspectLnzFields(varied,{allowVariations:true});assert.equal(fields.hasVariations,true);assert.ok(fields.conditionalSections.has('move'));
 assert.equal(fields.sections.get('move').length,0,'rows inside a branch are not common rows');
 assert.throws(()=>inspectLnzFields(encodeLnzText('[Linez]\n0 1\n[linez]\n1 2\n')),/Repeated/);
});

test('a position in the text as the editor shows it (lines ending in LF) finds the record under it',()=>{
 const fields=inspectLnzFields(bytes),shown=DEFINITION.replace(/\r\n/g,'\n');
 const at=text=>lnzRecordAt(fields,shown.indexOf(text)+1);
 assert.deepEqual((({section,index})=>({section,index}))(at('16 0 0 0 0 10')),{section:'ballz info',index:2});
 assert.deepEqual((({section,index})=>({section,index}))(at('0 1 0 -1')),{section:'linez',index:0});
 assert.throws(()=>lnzRecordAt(fields,shown.indexOf('[Linez]')+1),/heading/);
});
