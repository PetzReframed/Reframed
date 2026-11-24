// Several Pop Boxes out (web/oddballz/toy-copies.js, pop-box.js), matched to several Music Boxes of Petz 5: each box
// plays and stops its own tune, Repeat is one setting for all of them, a box's command is that box's turn, and a
// creature is not told that a tune stopped by a box other than the one it has in mind while that one still plays.
// The last test needs the imported asset tree (resources/oddballz) and is skipped without it; the window that
// follows the box clicked is in oddballz-toy-options-page.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzPopBoxJukeboxControl,oddballzPopBoxTells} from '../../web/oddballz/pop-box.js';
import {oddballzLinkedOf,oddballzMindToy,oddballzToyAtHome} from '../../web/oddballz/toy-copies.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {toysProblem,unitsPlaypen,unitsState,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';

// A Pop Box as its routines read it, standing in the playpen; stops: who stopped its sound.
const popBox=(name,stops)=>({type:20,name,holder:null,held:0,heldRight:0,field7fc7:0,field7fc9:0,field7fcb:0,field7fd1:0,field7fd3:0,field7fd5:0,
 sound:{requestDefaults:{field3c:0,field40:0,field44:0},stop:()=>stops.push(name),clear(){},admit(){}}});
// A playpen of two boxes and one creature: what a box tells is kept with the box whose turn it was.
function twoBoxes(){
 const stops=[],told=[],a=popBox('a',stops),b=popBox('b',stops);
 const w={retail:true,brain:{},random:{next:()=>50},cat:{sound:{stop(){}}},toyTurn:null,copiedToys:1,toys:new Map([[20,[a,b]]]),
  shell:{popBoxSongLength:1,popBoxTunes:['one','two','three'].map(name=>({filename:'\\songs\\'+name+'.wav',selected:true}))},
  event:id=>told.push([id,w.toyTurn?.name??null])};
 return {w,a,b,stops,told};
}

test('among several Pop Boxes a creature is told that a tune stopped by the box it has in mind, or by any box once that one is silent',()=>{
 const cat={attachedType:0},a={type:20,field7fc7:1,holder:null},b={type:20,field7fc7:1,holder:null};
 assert.equal(oddballzPopBoxTells(cat,b,118),true,'with no box in mind, as with the one box');
 oddballzMindToy(cat,a);
 assert.deepEqual([oddballzPopBoxTells(cat,a,118),oddballzPopBoxTells(cat,b,118)],[true,false]);
 // Every other event of a box is the room's: a tune that starts, the head that comes out, a box taken or thrown.
 for(const event of [109,110,111,112,113,116,117,119,120])assert.equal(oddballzPopBoxTells(cat,b,event),true,'event '+event);
 a.field7fc7=0;
 assert.equal(oddballzPopBoxTells(cat,b,118),true,'the box in mind plays nothing: another box\'s stop is told');
});

test('each of two Pop Boxes starts and stops its own tune, a command is its box\'s turn, and Repeat is one setting for both',()=>{
 const {w,a,b,stops,told}=twoBoxes(),forA=createOddballzPopBoxJukeboxControl(a,w),forB=createOddballzPopBoxJukeboxControl(b,w);
 assert.deepEqual([forA.snapshot().repeat,forB.snapshot().repeat],['off','off']);
 forA.command('play');
 assert.deepEqual([a.field7fc7,b.field7fc7,forA.snapshot().state,forB.snapshot().state],[1,0,'playing','stopped']);
 forB.command('select',2);
 assert.deepEqual([a.field7fc7,b.field7fc7,a.field7fcb,b.field7fcb],[1,1,0,2],'the second box starts its own tune and the first plays on');
 forB.command('pause');
 assert.deepEqual([a.field7fc7,b.field7fc7,forA.snapshot().state],[1,0,'playing'],'a stop of one box is not the other\'s');
 assert.deepEqual(stops,['a','b','b'],'each box stopped its own sound only: at its start, and at its pause');
 assert.deepEqual(told,[[117,'a'],[117,'b'],[118,'b']],'what a command tells is told as its box');
 assert.equal(w.toyTurn,null,'the turn ends with the command');
 // Repeat chosen in one box's window is the other's too, and that of a box whose window opens later.
 forA.command('repeat',1);
 assert.deepEqual([forA.snapshot().repeat,forB.snapshot().repeat],['all','all']);
 forB.command('repeat',2);
 assert.deepEqual([forA.snapshot().repeat,forB.snapshot().repeat],['one','one']);
 const later=popBox('c',stops);
 assert.equal(createOddballzPopBoxJukeboxControl(later,w).snapshot().repeat,'one');
});

test('one Pop Box alone keeps its own record of Repeat and takes no turn',()=>{
 const stops=[],told=[],box=popBox('a',stops);
 const w={retail:true,brain:{},random:{next:()=>50},cat:{sound:{stop(){}}},shell:{popBoxSongLength:1,popBoxTunes:[{filename:'\\songs\\one.wav',selected:true}]},
  event:id=>told.push([id,'toyTurn' in w])};
 const control=createOddballzPopBoxJukeboxControl(box,w);
 control.command('repeat',1);control.command('play');control.command('pause');
 assert.deepEqual([control.snapshot().repeat,told],['all',[[117,false],[118,false]]],'no turn is written on a playpen of one box');
});

const stock={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':!sweepEggPresent(...UNITS_EGGS[0])&&'The original egg is unavailable'};
test('a start with two kept Pop Boxes gives each its own head on its own filmstrip and its own sound stop; one box is as it always was',stock,async t=>{
 const playpen=options=>{
  let elapsed=0;
  t.mock.method(performance,'now',()=>elapsed);
  return unitsPlaypen({eggs:UNITS_EGGS.slice(0,1),seed:1,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;},
   change(scene){scene.creatureProfiles.toyOptions.set(201,[20,300,420,0,20,620,420,0]);},...options});
 };
 const {w,pointer,step}=await playpen({toyCopies:true}),boxes=w.toys.get(20);
 const sound=()=>{const wrong=toysProblem(w);assert.equal(wrong,null,wrong+'; '+unitsState(w));};
 assert.deepEqual([boxes.length,w.copiedToys,boxes.map(box=>box.holder)],[2,1,[null,null]]);
 const heads=boxes.map(oddballzLinkedOf);
 assert.deepEqual([heads[0]===w.jackHead,heads[1]!==heads[0],heads[1]?.type,heads.map((head,i)=>head.player===boxes[i].player)],[true,true,37,[true,true]]);
 assert.equal(w.list.filter(sprite=>sprite.type===37).length,2,'both heads are on the stage');
 assert.deepEqual(boxes.map(box=>box.sound.ownSamplesOnly()),[true,true]);
 sound();
 // The second box grabbed and set down again, as a click does: the playpen runs on with both.
 // The hand takes a Pop Box by its lower part (its clamp rectangle, which its update publishes).
 step();
 const clamp=boxes[1].clampRect,grip=clamp.left||clamp.right||clamp.top||clamp.bottom?clamp:boxes[1].rect;
 pointer.moveTo(Math.trunc((grip.left+grip.right)/2),Math.trunc((grip.top+grip.bottom)/2));step();step();pointer.leftDown();step();
 assert.deepEqual([boxes[1].held,boxes[0].held],[1,0],'the press takes the box under it');
 pointer.leftUp();step();
 for(let update=0;update<120;update++){step();sound();}
 // Cleanup Playpen puts both away, each with its head.
 w.cleanupPlaypen();step();step();
 assert.deepEqual(boxes.map(oddballzToyAtHome),[true,true]);sound();
 t.mock.restoreAll();
 const plain=(await playpen({})).w,one=plain.toys.get(20);
 assert.deepEqual([one.length,one[0].holder,oddballzLinkedOf(one[0]),one[0].sound.ownSamplesOnly],[1,null,undefined,null]);
});
