// GRUB/EYE prerequisites: native1058:18aa..1c31,4916,18c9..197a and [Sounds].
// Tiny authored texts only; no original resources, bundle generation or world.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
const bytes=s=>new TextEncoder().encode(s+'\n\0');
const read=(s,m)=>readOddballzLnzModel(bytes(s),m),first=(m,k,n=4)=>Array.from(m[k].slice(0,n));

test('food LNZ legacy material readers clamp converted colours and signed WORD values',()=>{
 const m=read('[Outline Type]\n-9\n20\n65535\n0\n\n[Outline Color]\n-1\n0\n255\n999\n\n[Fuzz]\n-1\n9\n3\n65535\n\n[Speckle Color]\n-9\n9\n8\n300\n\n[Body Area]\n-2\n257\n12\n65535\n\n[Ball Texture]\n-2\n51\n2\n65535\n');
 assert.deepEqual(first(m,'outlineTypes'),[-5,10,-1,0]);
 assert.deepEqual(first(m,'outlines'),[0,244,245,256]);
 assert.deepEqual(first(m,'fuzz'),[0,8,3,0]);
 assert.deepEqual(first(m,'speckles'),[-1,7,248,256]);
 assert.deepEqual(first(m,'areas'),[-1,256,12,-1]);
 assert.deepEqual(first(m,'textures'),[-1,50,2,-1]);
});

test('food LNZ 256 Ball Color is converted without legacy clamping',()=>{
 const m=read('[256 Ball Color]\n0\n255\n8\n9\n-2\n1000\n65535\n');
 assert.deepEqual(first(m,'colours',7),[244,245,248,7,-2,1000,-1]);
});

test('food LNZ scalar rows stop on comments and -9999 rather than skipping rows',()=>{
 const m=emptyOddballzLnzModel();m.fuzz.fill(4);m.colours.fill(22);m.areas.fill(19);
 read('[Fuzz]\n2 // trailing text\n; stop\n7\n\n[256 Ball Color]\n9\n-9999\n12\n\n[Body Area]\n-1\n-9999\n77\n',m);
 assert.deepEqual(first(m,'fuzz'),[2,4,4,4]);assert.deepEqual(first(m,'colours'),[7,22,22,22]);
 assert.deepEqual(first(m,'areas'),[-1,19,19,19]);
});

test('food LNZ present size section halves every inherited radius after bounded reads',()=>{
 const m=emptyOddballzLnzModel();m.sizeDiffs.fill(7);m.sizeDiffs[349]=-7;
 read('[Ball Size Diffs]\n-301\n301\n-3\n; stop\n',m);
 assert.deepEqual(first(m,'sizeDiffs'),[-128,128,-1,3]);assert.equal(m.sizeDiffs[349],-3);
 read('[Ball Size Diffs]\n\n',m);assert.deepEqual(first(m,'sizeDiffs'),[-64,64,0,1]);
 const saved=m.sizeDiffs.slice();read('[Extra Sounds]\n9\n',m);assert.deepEqual(m.sizeDiffs,saved);
});

test('food LNZ legacy fields precede Ballz Info regardless of text section order',()=>{
 const m=read('[Ballz Info]\n9 , 255 , -1 , 12 , 20 , 31 , 33 , 7\n\n[256 Ball Color]\n1\n2\n\n[Ball Size Diffs]\n40\n50\n\n[Outline Type]\n-3\n-4\n');
 assert.deepEqual(first(m,'colours',2),[7,2]);assert.deepEqual(first(m,'sizeDiffs',2),[31,25]);
 assert.deepEqual(first(m,'outlineTypes',2),[20,-4]);assert.equal(m.fuzz[0],12);
});

test('food LNZ legacy scalar sections retain inheritance and stop at350 entries',()=>{
 const m=emptyOddballzLnzModel();m.textures[349]=17;
 read('[Fuzz]\n'+Array(351).fill('7').join('\n')+'\n\n[Ball Texture]\n\n',m);
 assert.equal(m.fuzz.length,350);assert.equal(m.fuzz[349],7);assert.equal(m.textures[349],17);
 read('[Extra Sounds]\n-2\n',m);assert.equal(m.fuzz[349],7);assert.equal(m.extraSounds,-2);
});

test('food LNZ Default Factors has100 independent native default rows and Sounds default',()=>{
 const m=emptyOddballzLnzModel();assert.equal(m.defaultFactors?.length,100);
 assert.deepEqual(Array.from(m.defaultFactors[0]),[50,15,10,1,1]);
 assert.deepEqual(Array.from(m.defaultFactors[99]),[50,15,10,1,1]);
 m.defaultFactors[0][0]=9;assert.equal(m.defaultFactors[1][0],50);assert.equal(m.sounds,'sounds');
});

test('food LNZ factors preserve literal commas, signed words and previous fourth stack local',()=>{
 const m=read('[Default Factors]\n80,20,10,2,0\n 15, 10, 30, 3\n65536,65535\n42 ,99,99,99,99\n-1,1,1,1,1\n99,99,99,99,99\n');
 assert.deepEqual(Array.from(m.defaultFactors[0]),[80,20,10,2,0]);
 assert.deepEqual(Array.from(m.defaultFactors[1]),[15,10,30,3,1]);
 assert.deepEqual(Array.from(m.defaultFactors[2]),[0,-1,10,3,1]);
 assert.deepEqual(Array.from(m.defaultFactors[3]),[42,15,10,3,1]);
 assert.deepEqual(Array.from(m.defaultFactors[4]),[50,15,10,1,1]);
 read('[Default Factors]\n; stop\n99,99,99,99,99\n',m);assert.equal(m.defaultFactors[0][0],80);
});

test('food LNZ incomplete first factor row leaves native stack input explicitly unsupported',()=>{
 for(const row of ['80 20 10 2 0','80,20,10','80 ,20,10,2,0'])assert.throws(()=>read('[Default Factors]\n'+row+'\n'),/fourth|stack/i);
});

test('food LNZ factor reader caps100 rows and absent sections preserve each field',()=>{
 const m=read('[Default Factors]\n'+Array(101).fill('1,2,3,4,5').join('\n'));
 assert.equal(m.defaultFactors.length,100);assert.deepEqual(Array.from(m.defaultFactors[99]),[1,2,3,4,5]);
 read('[Extra Sounds]\n65535\n',m);assert.equal(m.extraSounds,-1);assert.deepEqual(Array.from(m.defaultFactors[0]),[1,2,3,4,5]);
});

test('food LNZ Sounds reads only first token of first line and retains failed scans',()=>{
 const m=read('[Sounds]\n  \\ptzfiles\\grub\\gr_snd.txt trailing\nignored\n[Extra Sounds]\n17\n');
 assert.equal(m.sounds,'\\ptzfiles\\grub\\gr_snd.txt');assert.equal(m.extraSounds,17);
 read('[Sounds]\n\n\\wrong.txt\n',m);assert.equal(m.sounds,'\\ptzfiles\\grub\\gr_snd.txt');
 read('[Sounds]\n;literal-token\n',m);assert.equal(m.sounds,';literal-token');
});
