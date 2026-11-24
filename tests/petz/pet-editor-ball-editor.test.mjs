import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {inspectLnzFields} from '../../web/petz/editor/lnz-fields.js';
import {appendBall,positionBall,omitBalls,connectBalls,editLine,removeLine} from '../../web/petz/editor/ball-editor.js';
import {cameraBasis,viewPoint} from '../../web/petz/editor/view-basis.js';
import {projectModel} from '../../web/petz/renderer.js';
// Tools > Editor: the edits of a definition's ball and line tables (ball-editor.js) on a small definition written
// here (three base balls, one added ball, one line, Windows line endings). Added balls keep every existing ID, an
// omission is a native [Omissions] row and is restored by commenting it out, a removed line is commented out, and
// every other byte stays as it was.
const CRLF='\r\n';
const lines=['[Ballz Info]','12 0 0 0 0 30 0 -1 0 0','14 0 0 0 0 20 0 2 0 0','16 0 0 0 0 10 0 -1 0 0',
 '[Add Ball]','0 0 -20 0 40 -1 -1 0 0 -1 12 0 0 -1 -1','[Linez]','0 1 0 -1 -1 -1 100 100',''];
const DEFINITION=lines.join(CRLF),bytes=encodeLnzText(DEFINITION),BASE=3,BALLS=4,LINES=1;
const text=value=>decodeLnzText(value);

test('an added ball is appended to [Add Ball] with the parent\'s colour, keeping every ID and the line endings',()=>{
 const added=text(appendBall(bytes,BASE,BALLS,1,14));
 assert.equal(added,DEFINITION.replace('-1 12 0 0 -1 -1\r\n','-1 12 0 0 -1 -1\r\n1 0 -20 0 14 -1 -1 0 0 -1 12 0 0 -1 -1\r\n'));
 const fields=inspectLnzFields(encodeLnzText(added));assert.equal(fields.balls.length,5);assert.equal(fields.ballToken(4,'color').value,14);
 // Without an [Add Ball] section, the section is written.
 const plain=encodeLnzText(['[Ballz Info]','12 0 0 0 0 30 0 -1 0 0',''].join('\n'));
 assert.equal(text(appendBall(plain,1,1,0,12)),'[Ballz Info]\n12 0 0 0 0 30 0 -1 0 0\n[Add Ball]\n0 0 -20 0 12 -1 -1 0 0 -1 12 0 0 -1 -1\n');
 assert.throws(()=>appendBall(bytes,BASE,BALLS,4,14),/Parent/);assert.throws(()=>appendBall(bytes,BASE,5,1,14),/complete local ball tables/);
 const varied=encodeLnzText(DEFINITION.replace('[Add Ball]\r\n','[Add Ball]\r\n#1\r\n0 0 -10 0 40 -1 -1 0 0 -1 12 0 0 -1 -1\r\n##\r\n'));
 assert.throws(()=>appendBall(varied,BASE,BALLS,1,14),/Random branches/);
});

test('an added ball\'s parent and offsets are rewritten in place; a parent must come before the ball',()=>{
 assert.equal(text(positionBall(bytes,BASE,BALLS,3,2,[5,-7,32767])),DEFINITION.replace('0 0 -20 0 40','2 5 -7 32767 40'));
 assert.throws(()=>positionBall(bytes,BASE,BALLS,3,3,[0,0,0]),/precede/);
 assert.throws(()=>positionBall(bytes,BASE,BALLS,2,0,[0,0,0]),/Added ball/);
 assert.throws(()=>positionBall(bytes,BASE,BALLS,3,0,[0,0,40000]),/Local offset/);
});

test('omitting writes native [Omissions] rows once; restoring comments the rows out; nothing is deleted',()=>{
 const hidden=text(omitBalls(bytes,BASE,BALLS,[0,3],true));
 assert.equal(hidden,DEFINITION+'[Omissions]\r\n0\r\n3\r\n');
 assert.equal(text(omitBalls(encodeLnzText(hidden),BASE,BALLS,[3],true)),hidden,'an omitted ball is not written twice');
 const restored=text(omitBalls(encodeLnzText(hidden),BASE,BALLS,[3],false));
 assert.equal(restored,DEFINITION+'[Omissions]\r\n0\r\n; restored: 3\r\n');
 assert.throws(()=>omitBalls(bytes,BASE,BALLS,[0],false),/No local omissions/);
 assert.throws(()=>omitBalls(bytes,BASE,BALLS,[],true),/Select balls/);
 // A definition without its own [Omissions] keeps the omissions it inherited when it writes its own.
 assert.equal(text(omitBalls(bytes,BASE,BALLS,[1],true,[2])),DEFINITION+'[Omissions]\r\n2\r\n1\r\n');
});

test('connecting selects a pair that exists and appends a new one; a line is edited in place or commented out',()=>{
 assert.deepEqual(connectBalls(bytes,BASE,BALLS,LINES,1,0),{bytes,index:0});
 const connected=connectBalls(bytes,BASE,BALLS,LINES,2,3);assert.equal(connected.index,1);
 assert.equal(text(connected.bytes),DEFINITION+'2 3 0 -1 -1 -1 100 100\r\n');
 assert.equal(text(editLine(bytes,BASE,BALLS,LINES,0,[0,2,1,10,11,12,90,80])),DEFINITION.replace('0 1 0 -1 -1 -1 100 100','0 2 1 10 11 12 90 80'));
 assert.equal(text(removeLine(bytes,BASE,BALLS,LINES,0)),DEFINITION.replace('0 1 0 -1','; removed line: 0 1 0 -1'));
 assert.throws(()=>connectBalls(bytes,BASE,BALLS,LINES,1,1),/two different balls/);
 assert.throws(()=>connectBalls(bytes,BASE,BALLS,2,0,2),/inherited/);
 assert.throws(()=>editLine(bytes,BASE,BALLS,LINES,0,[0,1,0,-2,-1,-1,100,100]),/palette index/);
});

test('the view matrix is the renderer\'s yaw projection, so a drag maps back to the coordinates the preview drew',()=>{
 const model={frames:[[[10,20,30],[-5,7,-9]]]};
 for(const angle of [0,45,90,-135,180]){
  const basis=cameraBasis(angle),projected=projectModel(model,0,angle,1,0);
  model.frames[0].forEach((point,index)=>{
   const [x,y,depth]=viewPoint(point,basis);
   assert.ok(Math.abs(x-projected[index].x)<1e-9&&Math.abs(y-projected[index].y)<1e-9&&Math.abs(depth-projected[index].depth)<1e-9,`${angle}: ${index}`);
  });
 }
 assert.throws(()=>cameraBasis(Number.NaN),/finite/);
});
