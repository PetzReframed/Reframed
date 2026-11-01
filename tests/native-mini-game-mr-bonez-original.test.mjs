import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalMrBonezFixture} from './native-mini-game-mr-bonez-original-fixture.mjs';
import {NATIVE_MR_BONEZ_CHILD_TABLES as C} from '../web/native-mini-game-mr-bonez-children.js';
// Game/film integration with the original art. The pet's rectangle is the only player
// input (the original reads the one pet's centre point on the tiles); RNG, the shown
// sequence, the entered colours, the comparison and the outcome are never assigned.
const OFF=[500,290];
// A player: watch the lit tiles, then put the pet on each shown colour in turn
// (wrong: put it on a colour that was not shown), keeping it off the tiles otherwise.
function play(f,game,{wrong=false,extraPet=null,observe=null}={}){const s=game.execution,states=[],seen=new Set(),judged=[];let k=0,round=-1,entered=0,previous=null;
 while(f.controller.field4===game&&f.updates<20000){
  const state=s.field3c6c;if(!seen.has(state)){seen.add(state);states.push(state);}
  if(previous===4&&state!==4)judged.push({round:s.field4288,state});previous=state;
  if(extraPet&&state===3&&extraPet())extraPet=null;
  f.tick(game,()=>{const current=s.field3c6c;if(current!==3){f.place(...OFF);if(current===1||current===2)k=0;return;}
   const shown=f.shown.filter(r=>r.round===s.field4288).map(r=>r.colour);if(round!==s.field4288){round=s.field4288;k=0;}
   if(k<shown.length){const colour=wrong?[0,1,2,3,4,5].find(c=>!shown.includes(c)):shown[k];f.place(...f.tileCentre(colour));k++;entered++;}else f.place(...OFF);});
  if(f.controller.field4===game)observe?.(s);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 return{states,entered,judged,updates:f.updates};}
test('StartMiniGame type 3 makes the original Mr Bonez game with six tiles, a note and Mr Bonez',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrBonezFixture(7),game=f.start(),s=game.execution;
 assert.equal(f.heap.bytes(game).length,0x42ec);assert.equal(s.field3c64,f.area);assert.equal(f.controller.flag14,1);assert.equal(f.controller.field8,3);
 const rects=[[356,400,454,442],[590,645,766,745],[275,645,424,745],[60,500,172,560],[563,400,680,442],[836,500,980,560]];
 f.tiles(game).forEach((tile,i)=>{const t=tile.execution;assert.equal(t.field0,C.tile.root);assert.equal(t.field3c60,i);assert.equal(t.flag3c64,0);assert.deepEqual([t.field3c68,t.field3c6c,t.field3c70,t.field3c74],rects[i]);assert.equal(t.field3b6c,-50000);});
 assert.equal(s.field42c0.execution.field0,C.note.root);assert.equal(s.field42c0.execution.flag3c60,1);assert.equal(s.field42c0.execution.field3c64,6);assert.equal(s.field42c0.execution.field3b6c,20000);
 assert.equal(s.field42bc.execution.field0,C.bonez.root);assert.equal(s.field42bc.execution.field3b6c,-40000);
 assert.deepEqual([s.flag4280,s.flag4281,s.flag4282,s.field4284,s.field4288,s.field4290,s.field429c],[0,0,0,2,0,0,0]);
 for(const name of['SCARBSMOKE','MRBONEZ','MRBONEZ_TILES','MRBONEZ_NOTES'])assert.ok(f.loads.includes(name),name);
 assert.equal(s.field3c6c,0);assert.deepEqual(f.sounds,[0x17]);
 f.cleanup();
});
test('a player who copies every shown sequence wins after four rounds: one prize, wins and played saved',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalMrBonezFixture(23),game=f.start(),result=play(f,game);
 assert.equal(f.controller.field4,null);assert.equal(f.controller.flag14,0);assert.deepEqual(f.prizes,[{state:6,round:3}]); // 58e4b0 gives the prize before state 9
 assert.deepEqual(f.statistics(),{wins:1,played:1,scarabWins:0,scarabPlayed:0});
 for(const state of[0,1,2,3,4,5,6,9])assert.ok(result.states.includes(state),String(state));assert.ok(!result.states.includes(7));
 // Rounds of 1, 2, 3 and 4 colours from all six tiles, no colour twice in a row: 58ddc0's rule with
 // the Yellow fix, (rand>>2)%6 and a redraw while equal to the previous colour, from CRT seed 23.
 const rounds=[0,1,2,3].map(r=>f.shown.filter(x=>x.round===r).map(x=>x.colour));assert.deepEqual(rounds,[[4],[5,2],[5,2,4],[3,2,5,0]]);
 for(const r of rounds){assert.ok(r.every(c=>c>=0&&c<6));for(let i=1;i<r.length;i++)assert.notEqual(r[i],r[i-1]);}
 assert.deepEqual(result.judged,[0,1,2,3].map(round=>({round,state:5}))); // 58e390: every round, Yellow ones included, judged the same
 assert.equal(result.entered,10);assert.ok(f.sounds.includes(0x18));assert.equal(f.sounds.filter(n=>n>=0x19&&n<=0x1e).length,10);assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify({...result,rounds,sounds:f.sounds}));f.cleanup();
});
test('Yellow (tile 5) is shown and stepping on the lit Yellow tile enters Yellow and counts as correct (fix of 58ddc0)',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalMrBonezFixture(23),game=f.start(),entries=[];let count=0;
 const entered=s=>{const b=f.heap.bytes(s.field4298),d=new DataView(b.buffer,b.byteOffset,b.length);return d.getInt32((s.field429c-1)*4,true);};
 const result=play(f,game,{observe:s=>{if(s.field429c>count)entries.push({round:s.field4288,colour:entered(s),sound:f.sounds.at(-1),note:s.field42c0.execution.field3c64});count=s.field429c;}});
 // The Yellow tile (5, [836,500,980,560]) lights in rounds 1, 2 and 3.
 assert.deepEqual(f.shown.filter(x=>x.colour===5).map(x=>x.round),[1,2,3]);
 // Each step on it enters colour 5 with HM_la (0x1b) and the Yel music note (index 3).
 assert.deepEqual(entries.filter(e=>e.colour===5),[1,2,3].map(round=>({round,colour:5,sound:0x1b,note:3})));
 assert.deepEqual(entries.map(e=>e.colour),f.shown.map(x=>x.colour));
 // Those rounds are judged the same as the others (58e390) and the game is won.
 assert.deepEqual(result.judged,[0,1,2,3].map(round=>({round,state:5})));assert.ok(result.states.includes(6)&&!result.states.includes(7));
 assert.deepEqual(f.prizes,[{state:6,round:3}]);assert.deepEqual(f.statistics(),{wins:1,played:1,scarabWins:0,scarabPlayed:0});
 context.diagnostic(JSON.stringify({entries}));f.cleanup();
});
test('a player who steps on a colour that was not shown loses the round: played counts, no prize',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalMrBonezFixture(11),game=f.start(),result=play(f,game,{wrong:true});
 assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:1,scarabWins:0,scarabPlayed:0});
 for(const state of[0,1,2,3,4,7,9])assert.ok(result.states.includes(state),String(state));assert.ok(!result.states.includes(5));
 assert.ok(f.sounds.includes(0x28));assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify({...result,sounds:f.sounds}));f.cleanup();
});
test('a second pet arriving while the colours are entered sends Mr Bonez back to sleep: no prize, nothing counted',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrBonezFixture(3),game=f.start(),s=game.execution,rows=f.world.allocateNativePetConstruction(8);f.heap.writePointer(rows,0,f.pet);f.heap.writePointer(rows,4,f.pet);const single=f.world.global66a820.field110;let arrived=false;
 const result=play(f,game,{extraPet:()=>{if(s.field4288!==1)return false;f.world.global66a820={field110:rows,field114:2};arrived=true;return true;}});
 assert.ok(arrived);assert.ok(result.states.includes(9));assert.ok(!result.states.includes(6)&&!result.states.includes(7));
 assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:0,scarabWins:0,scarabPlayed:0});assert.equal(f.sleeping.length,1);
 assert.ok(!f.sounds.includes(0x18)&&!f.sounds.includes(0x28));
 f.world.global66a820={field110:single,field114:1};f.world.freeNativePetConstruction(rows);f.cleanup();
});
