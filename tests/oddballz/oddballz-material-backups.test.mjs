//1058:01ea/1513/473f,1030:2154 and1058:4ac3: real material backup owners.
//Small authored inputs only; no files, original programs or renderer assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as lnz from '../../web/oddballz/lnz.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {reconstructOddballzSameParentModel,reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
const bytes=s=>new TextEncoder().encode(s+'\n\0');
const read=(s,m)=>lnz.readOddballzLnzModel(bytes(s),m);
const empty=()=>lnz.emptyOddballzLnzModel();

test('constructor owns350 backup colours and30 identity ramp words; eyelid backup is still unwritten',()=>{
 const a=empty(),b=empty();
 assert.ok(a.coloursBackup instanceof Int16Array,'native backup colour storage');
 assert.equal(a.coloursBackup.length,350);assert.ok(a.coloursBackup.every(v=>v===248));
 assert.deepEqual([...a.speckleMap],Array.from({length:30},(_,i)=>i));
 assert.equal(a.eyelidColourBackup,undefined,'constructor writes2547, not2549');
 assert.ok(a.coloursBackup!==a.colours&&a.coloursBackup!==b.coloursBackup);
 a.colours[0]=12;a.speckleMap[0]=29;assert.equal(a.coloursBackup[0],248);assert.equal(b.speckleMap[0],0);
});

test('legacy and Ballz Info checkpoints capture independent colours even when sections are absent',()=>{
 const m=read('[256 Ball Color]\n11\n22\n\n[Ballz Info]\n35 , 244 , -1 , 0 , 0 , 0 , 0 , -1\n');
 assert.deepEqual([...m.coloursBackup.slice(0,3)],[35,22,248]);assert.equal(m.eyelidColourBackup,4);
 m.colours[0]=77;assert.equal(m.coloursBackup[0],35);
 read('[Extra Sounds]\n3\n',m);assert.equal(m.coloursBackup[0],77,'both native copies run even without a colour section');
 assert.ok(m.coloursBackup!==m.colours);
});

test('failed Texture List preserves early legacy backup and does not reach late Ballz Info or eyelid backup',()=>{
 const m=read('[256 Eyelid Color]\n42\n');m.colours[0]=44;m.coloursBackup[0]=33;
 const oldValid=m.valid;
 assert.throws(()=>read('[Ballz Info]\n91 , 244 , -1 , 0 , 0 , 0 , 0 , -1\n\n[256 Ball Color]\n23\n\n[Texture List]\nmissing.bmp\n\n[256 Eyelid Color]\n55\n',m),/flag/);
 assert.deepEqual([m.colours[0],m.coloursBackup[0],m.eyelidColour,m.eyelidColourBackup,m.valid],[23,23,42,42,oldValid]);
});

test('eyelid backup precedes Pupil Color and failed late Linez preserves the early colour checkpoint',()=>{
 const m=empty();m.colours[0]=21;m.eyelidColour=14;
 assert.throws(()=>read('[256 Eyelid Color]\n9\n\n[Pupil Color]\n8\n\n[Ballz Info]\n99 , 244 , -1 , 0 , 0 , 0 , 0 , -1\n\n[Linez]\n1 , 2\n',m),/fuzz/);
 assert.deepEqual([m.eyelidColour,m.eyelidColourBackup,m.pupilColour,m.colours[0],m.coloursBackup[0],m.valid],[7,7,248,21,21,0]);
});

test('speckle remap uses live colour strict lower/inclusive upper ramp edges and all350 words',()=>{
 const m=empty();assert.ok(m.speckleMap instanceof Int16Array,'native30-word map');
 m.speckleMap[0]=3;m.speckleMap[1]=6;m.speckleMap[16]=29;
 m.colours.set([10,11,19,20,170,171,25]);m.speckles.set([88,88,88,88,88,88,-1]);
 m.colours[349]=11;m.speckles[349]=0;m.speckleMap[2]=32767;
 lnz.remapOddballzSpeckles(m);
 assert.deepEqual([...m.speckles.slice(0,7)],[88,41,49,70,300,88,-1]);assert.equal(m.speckles[349],41);
 m.colours[6]=35;m.speckles[6]=1;lnz.remapOddballzSpeckles(m);assert.equal(m.speckles[6],5,'WORD multiplication/addition stores wrap');
});

test('successful parser remaps after backup capture and before validity publication',()=>{
 const m=empty();assert.ok(m.speckleMap instanceof Int16Array,'native ramp map');m.speckleMap[1]=4;
 read('[Ballz Info]\n25 , 244 , 80 , 0 , 0 , 0 , 0 , -1\n',m);
 assert.deepEqual([m.colours[0],m.coloursBackup[0],m.speckles[0],m.valid],[25,25,55,1],'colour25 uses map1 after subtracting ramp first10');
 read('[256 Ball Color]\n19\n',m);assert.deepEqual([m.coloursBackup[0],m.speckles[0]],[19,19],'colour19 uses untouched map0');
 m.colours[0]=20;read('[Extra Sounds]\n1\n',m);assert.deepEqual([m.coloursBackup[0],m.speckles[0]],[20,50]);
});

test('added setup captures each row backup including hidden groups without replacing owners',()=>{
 const m=read('[Add Ball]\n0 , 0 , 0 , 0 , 35 , 244 , -1 , 0 , 0 , 0 , 8 , 0 , 0 , -1\n0 , 1 , 0 , 0 , 65 , 244 , -1 , 0 , 0 , 0 , 8 , 0 , 4 , -1\n');
 assert.ok(m.coloursBackup instanceof Int16Array,'native backup array');const owned=m.coloursBackup;
 createOddballzBallz({balls:1,sizes:Int16Array.of(8)},m);
 assert.ok(m.coloursBackup===owned);assert.deepEqual([...owned.slice(0,4)],[248,35,65,248]);
 m.colours[1]=99;assert.equal(owned[1],35);
});

for(const age of [undefined,37])test(`reconstruction copies primary material backups before live RNG and preserves independent ownership (${age??'same'})`,()=>{
 const a=read('[256 Ball Color]\n25\n\n[256 Eyelid Color]\n15\n'),b=read('[256 Ball Color]\n75\n\n[256 Eyelid Color]\n45\n'),out=empty();
 assert.ok(a.coloursBackup instanceof Int16Array,'native backups');a.colours[0]=99;a.speckleMap[3]=17;
 const colours=out.coloursBackup,map=out.speckleMap;let calls=0;
 const random={next(){calls++;assert.deepEqual([out.colours[0],out.coloursBackup[0],out.eyelidColourBackup,out.speckleMap[3],out.valid],[99,25,15,17,0]);a.coloursBackup[0]=88;a.speckleMap[3]=9;return 0;}};
 if(age===undefined)reconstructOddballzSameParentModel(out,a,random);else reconstructOddballzAgeModel(out,a,b,age,random);
 assert.equal(calls,1);assert.ok(out.coloursBackup===colours&&out.speckleMap===map);
 assert.deepEqual([out.coloursBackup[0],out.eyelidColourBackup,out.speckleMap[3],out.valid],[25,15,17,1]);
});
