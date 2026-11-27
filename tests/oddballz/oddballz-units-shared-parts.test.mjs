// What several creatures out share (web/oddballz/units.js; docs oddballz/several-creatures-out.md), without the original assets:
// the mixer's cache of loaded samples, which the original finds by the sound's number alone (1018:1580) and which
// two kinds of creature number differently; the photo of all of them, held to the stage; the Snow's meeting with an
// eye, of which every creature has a pair. The same on stock playpens, with the count of cache rows in use and the
// ray: oddballz-units-shared-parts-stage.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {initializeOddballzCatSound,playOddballzCatSound} from '../../web/oddballz/cat-sound.js';
import {renderOddballzGroupPhoto} from '../../web/oddballz/camera.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {applyOddballzSnowContact,recordOddballzSnowContacts} from '../../web/oddballz/snow-collision.js';
import {oddballzEyesOf} from '../../web/oddballz/units.js';
import {updateOddballzPeriodicCat} from '../../web/oddballz/cat-periodic.js';
import {stepOddballzSprayReaction} from '../../web/oddballz/sprayed.js';

const encode=text=>new TextEncoder().encode(text);
const tablePath=code=>'\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
// A creature's sound table: number 13 is the egg's own recording, number 14 a recording of the shared library that
// every egg names alike; the numbers before them name no file.
const table=code=>encode('Sounds root path=.\n'+'one\n'.repeat(13)+'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+code+'_A.WAV\nSOUNDS\\SHARED.WAV\n');
// Unsigned 8-bit mono PCM behind one 44-byte header, its first sample the mark a test knows it by.
function wave(mark){
 const bytes=new Uint8Array(44+64),view=new DataView(bytes.buffer);
 bytes.set([82,73,70,70],0);view.setUint32(4,36+64,true);bytes.set([87,65,86,69,102,109,116,32],8);
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,22050,true);view.setUint32(28,22050,true);
 view.setUint16(32,1,true);view.setUint16(34,8,true);bytes.set([100,97,116,97],36);view.setUint32(40,64,true);bytes[44]=mark;
 return bytes;
}
// The playpen's sound with a mixing output that records, and one creature for each code, each with its own owner
// and table. started: every sample the mixer was given, in order; finish(): each sample plays to its end.
// free(): time passes until the rows of the samples that ended are free again and still hold them (the row is
// noticed as ended by one admission and retired by a later one, more than two seconds after: 1018:1972).
function playpenSound(codes){
 const playing=new Map(),started=[];let handles=0,now=570;
 const output={running:true,playWave:()=>1,samplesPlaying:()=>playing.size,
  startSample(sample,done){started.push(sample);playing.set(handles,done);return handles++;},
  stopSample(handle){playing.get(handle)?.();playing.delete(handle);},
  stopAllSamples(){for(const done of playing.values())done();playing.clear();}};
 const shell={active:true},shelfSound=createOddballzShelfSound({table:encode('Sounds root path=Sounds\none\n'),bytes:new Map(),
  eggWaves:new Map(codes.map((code,i)=>[code,new Map([[code+'_A',wave(i+1)]])])),sharedCatWaves:new Map([['SHARED',wave(9)]])},output,{next:()=>42},()=>now);
 shelfSound.bindShell(shell);
 const scene={catSoundTables:new Map(codes.map(code=>[tablePath(code),table(code)]))},crate={out:[]};
 const worlds=codes.map((code,unit)=>({unit,shell,shelfSound,scene,crate,unitEntries:codes.map((_,slot)=>({tray:1,slot})),random:{next:()=>42},
  cat:{being:{model:{sounds:tablePath(code)},ballz:{textureOverride:null}}}}));
 for(const [unit,w] of worlds.entries()){
  w.allUnits=worlds;initializeOddballzCatSound(w);
  if(unit)shelfSound.selectEgg(codes[unit],unit);else shelfSound.selectEgg(codes[unit]);
 }
 crate.out=[...worlds[0].unitEntries];
 const finish=()=>{for(const done of playing.values())done();playing.clear();};
 function free(){
  finish();
  // A request for a number that names no file loads nothing and starts nothing: it only passes over the rows.
  now+=10;playOddballzCatSound(worlds[0],0);
  now+=5000;playOddballzCatSound(worlds[0],0);
 }
 return{worlds,shelfSound,shell,started,finish,free,mark:sample=>sample.bytes[44]};
}

test('with several creatures out a cached sample serves another creature only when it is the file that creature asks for',()=>{
 const {worlds:[honker,walret],started,free,mark}=playpenSound(['HK','WA']);
 // The Honker sounds its number 13; the sample stays in its cache row after it has ended.
 playOddballzCatSound(honker,13);
 assert.deepEqual(started.map(mark),[1]);
 free();
 // The Walret's number 13 is another file: it is loaded, and the Honker's row is left as it is.
 playOddballzCatSound(walret,13);
 assert.deepEqual(started.map(mark),[1,2],'the Walret sounds its own recording, not the one cached under the same number');
 free();
 // Each finds its own row again: nothing is loaded a second time.
 playOddballzCatSound(honker,13);playOddballzCatSound(walret,13);
 assert.deepEqual([started[2]===started[0],started[3]===started[1]],[true,true],'each creature\'s cached sample is used again');
 free();
 // A file both tables name alike is one row for both.
 playOddballzCatSound(honker,14);
 assert.equal(mark(started[4]),9);
 free();
 playOddballzCatSound(walret,14);
 assert.equal(started[5],started[4],'the shared recording is not loaded again for the other creature');
});

test('one creature alone finds its cached sample by the sound\'s number, and a new table empties the numbers, as the original',()=>{
 const {worlds:[walret],started,free}=playpenSound(['WA']);
 playOddballzCatSound(walret,13);free();
 playOddballzCatSound(walret,13);
 assert.equal(started[1],started[0],'the cached sample is used again');
 free();
 // 1018:07b1: the table is read again (a reload, an egg's voice), and every row loses its number.
 initializeOddballzCatSound(walret);
 playOddballzCatSound(walret,13);
 assert.notEqual(started[2],started[0]);assert.equal(started[2].bytes[44],1);
});

test('an owner that is no creature\'s still finds a cached row by its number alone, whoever loaded it',()=>{
 const codes=['HK','WA'],sound=playpenSound(codes),{worlds:[honker],shelfSound,shell,started,free}=sound;
 // A toy's owner on the same device, whose table names the shared recording at number 13.
 const context=shelfSound.soundContext,toy=createOddballzSoundOwner(context.shared,{...context,random:{next:()=>42}});
 toy.setup(encode('Sounds root path=.\n'+'one\n'.repeat(13)+'SOUNDS\\SHARED.WAV\n'),'');
 // That set-up emptied the rows' numbers; the creatures' tables are as they were.
 const ask=id=>toy.admit({loop:0,pan:0,pitch:100,volume:100,id,filenameFlag:0},shell);
 playOddballzCatSound(honker,13);free();
 assert.equal(ask(13),0);
 assert.equal(started[1],started[0],'the original\'s rule for the toys, the shelf and the Food: the number alone');
 free();
 // And the other way round: a row the toy loaded is found by a creature under its number.
 toy.setup(encode('Sounds root path=.\n'+'one\n'.repeat(12)+'SOUNDS\\SHARED.WAV\n'),'');
 assert.equal(ask(12),0);free();
 const loaded=started.length;
 honker.cat.sound.admit({loop:0,pan:0,pitch:100,volume:100,id:12,filenameFlag:0},shell);
 assert.equal(started.length,loaded+1);assert.equal(started[loaded],started[loaded-1]);
});

// ---- The photo of all ----
// Two units in their eggs (the egg's photo is its filmstrip frame, which needs no creature drawing), on a stage of
// 640 by 480. frame(value): 100 by 80 pixels of one colour.
const frame=value=>({width:100,height:80,stride:100,pixels:new Uint8Array(100*80).fill(value)});
function eggsOut(places){
 const units=places.map(([left,top],i)=>({cat:{sm:{state:0x54}},egg:{rect:{left,top,right:left+100,bottom:top+80},player:{current:0,strip:{frames:[frame(i+1)]}}}}));
 const world={scene:{colours:{index:id=>id}},stage:{width:640,height:480},shell:{},list:units.map(unit=>unit.egg),lightsOn:true};
 return{world,units};
}
const pixel=(surface,x,y)=>surface.pixels[y*surface.width+x];

test('the photo of all creatures is held to the stage: what is past an edge is left out of it',()=>{
 // One egg past the top left corner, one past the bottom right.
 const {world,units}=eggsOut([[-30,-20],[600,450]]),photo=renderOddballzGroupPhoto(world,units);
 assert.deepEqual([photo.width,photo.height],[640,480],'no larger than the playpen');
 // The first egg covers the stage from its corner to (69,59); the second from (600,450) to the far corner.
 assert.deepEqual([pixel(photo,0,0),pixel(photo,69,59),pixel(photo,70,60)],[1,1,245]);
 assert.deepEqual([pixel(photo,599,449),pixel(photo,600,450),pixel(photo,639,479)],[245,2,2]);
});

test('the photo of all creatures inside the stage is their common rectangle, as before; with nothing inside the stage it is not cut',()=>{
 const inside=eggsOut([[10,20],[200,100]]),photo=renderOddballzGroupPhoto(inside.world,inside.units);
 // 10..300 across (rounded up to a multiple of four, as every photo: 292) and 20..180 down.
 assert.deepEqual([photo.width,photo.height],[292,160]);
 assert.deepEqual([pixel(photo,0,0),pixel(photo,99,79),pixel(photo,100,79),pixel(photo,190,80),pixel(photo,289,159)],[1,1,245,2,2]);
 const outside=eggsOut([[700,500],[900,600]]),far=renderOddballzGroupPhoto(outside.world,outside.units);
 assert.deepEqual([far.width,far.height],[300,180]);
});

// ---- The Snow and the eyes ----
// Two creatures, each with a pair of eyes on the stage's list; the first creature's are the stage's own (types 12
// and 13 of the list), as in the playpen. Every sprite lies at the stage's corner until a test places it.
function snowAmongEyes(draws=[]){
 const cats=[createOddballzCat(),createOddballzCat()],list=Array.from({length:38},(_,type)=>type===8?cats[0]:createOddballzSprite(type));
 const eyes=[[list[12],list[13]],[createOddballzSprite(12),createOddballzSprite(13)]],eggs=[list[14],createOddballzSprite(14)];
 list.push(...eyes[1]);
 const snow=list[29],heard=[],learned=[];
 snow.field7f73=1;snow.field7fc5=0;Object.assign(snow.rect,{left:20,top:30,right:40,bottom:50});
 const units=cats.map((cat,i)=>{
  cat.eyes=eyes[i];cat.holder=null;
  for(const eye of eyes[i]){eye.eyeCat=cat;eye.field823b=10;}
  return{cat,egg:eggs[i],event:id=>heard.push([i,id]),brain:{recordEvent:(...row)=>learned.push([i,...row])}};
 });
 const w={cat:cats[0],list,secondarySprites:[],resolveSprite:type=>list[type],units,allUnits:units,
  random:{next(){assert.ok(draws.length,'an unexpected random draw');return draws.shift();}}};
 return{w,snow,eyes,heard,learned,draws};
}
const over=(sprite,snow)=>Object.assign(sprite.rect,snow.rect);

test('Snow hits on two creatures trigger the repeated spray reaction only for the one struck twice',()=>{
 const {w,snow,heard,learned}=snowAmongEyes(Array(9).fill(0));
 const [first,second]=w.units;
 for(const [i,unit] of w.units.entries()){
  Object.assign(unit,{units:w.units,resolveSprite:w.resolveSprite,retail:true});
  const cat=unit.cat;
  cat.rect={left:20+i*100,top:30,right:40+i*100,bottom:50};
  cat.being={model:{extraFuzz:new Int16Array(67)},sprite:{fudgers:Array(52).fill({value:100})}};
  cat.field9199=129;cat.field920f=84;cat.field9273=214;cat.emotionCooldown=42;
 }
 function hit(unit){
  Object.assign(snow.rect,unit.cat.rect);snow.field7f73=1;
  assert.equal(recordOddballzSnowContacts(snow,w)[8],1);
  assert.equal(snow.hitUnit,unit);applyOddballzSnowContact(snow,w,8);
 }
 hit(first);hit(second);
 stepOddballzSprayReaction(first,0,1,assert.fail);
 assert.deepEqual(heard,[[0,148],[1,148]]);
 assert.equal(first.cat.emotionCooldown,42);
 updateOddballzPeriodicCat(first);
 assert.equal(snow.field7fc5,0);
 hit(second);stepOddballzSprayReaction(second,0,1,assert.fail);
 assert.equal(second.cat.emotionCooldown,0);
 assert.deepEqual(heard,[[0,148],[1,148],[1,148],[1,149]]);
 assert.deepEqual(learned,heard.map(([unit,event])=>[unit,event,-1]));
});

test('with several creatures the Snow meets the eye it overlaps, whichever creature\'s, and moves that one',()=>{
 const {w,snow,eyes,heard,learned,draws}=snowAmongEyes([400,0]);
 const [[firstLeft,firstRight],[secondLeft,secondRight]]=eyes;
 assert.deepEqual([oddballzEyesOf(w,12),oddballzEyesOf(w,13)],[[firstLeft,secondLeft],[firstRight,secondRight]]);
 // Nothing overlaps: no contact.
 assert.equal(recordOddballzSnowContacts(snow,w).some(Boolean),false);
 // The second creature's left eye lies under the Snow; the first creature's does not.
 over(secondLeft,snow);
 const flags=recordOddballzSnowContacts(snow,w);
 assert.deepEqual([flags[12],flags[13],snow.hitEyes[0]],[1,0,secondLeft]);
 applyOddballzSnowContact(snow,w,12);
 assert.deepEqual([secondLeft.field823b,firstLeft.field823b],[40,10],'the eye that was met is the one counted');
 assert.ok(Math.abs(secondLeft.speed-50)<.001,'and the one thrown: '+secondLeft.speed);
 assert.deepEqual([firstLeft.speed,draws.length,snow.field7f73],[0,0,0]);
 // The room is told, as for one creature: every creature out hears 150.
 assert.deepEqual([heard,learned],[[[0,150],[1,150]],[[0,150,-1],[1,150,-1]]]);
});

test('of two eyes under the Snow the first creature\'s is met; an eye a creature holds is passed over',()=>{
 const {w,snow,eyes:[[firstLeft,firstRight],[secondLeft,secondRight]]}=snowAmongEyes();
 over(firstRight,snow);over(secondRight,snow);
 assert.equal(recordOddballzSnowContacts(snow,w)[13],1);assert.equal(snow.hitEyes[1],firstRight);
 // In a mouth or a socket (a holder), the first creature's eye is not met: the second creature's is.
 firstRight.holder=w.cat;
 assert.equal(recordOddballzSnowContacts(snow,w)[13],1);assert.equal(snow.hitEyes[1],secondRight);
 secondRight.holder=w.units[1].cat;
 assert.equal(recordOddballzSnowContacts(snow,w)[13],0);assert.equal(snow.hitEyes[1],undefined);
 assert.deepEqual([firstLeft.speed,secondLeft.speed],[0,0]);
});

test('with one creature the Snow looks its eye up as before',()=>{
 const {w,snow,eyes:[[firstLeft]]}=snowAmongEyes();
 w.units=[w.units[0]];w.allUnits=[w.allUnits[0]];
 assert.equal(oddballzEyesOf(w,12),null);
 over(firstLeft,snow);
 assert.equal(recordOddballzSnowContacts(snow,w)[12],1);assert.equal(snow.hitEyes,undefined);
});
