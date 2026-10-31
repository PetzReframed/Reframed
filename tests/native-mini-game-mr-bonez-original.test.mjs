import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalMrBonezFixture} from './native-mini-game-mr-bonez-original-fixture.mjs';
import {NATIVE_MR_BONEZ_CHILD_TABLES as C} from '../web/native-mini-game-mr-bonez-children.js';
// Game/film integration with the original art. The pet's rectangle is the only player
// input (the original reads the one pet's centre point on the tiles); RNG, the shown
// sequence, the entered colours, the comparison and the outcome are never assigned.
const OFF=[500,290];
// A player: watch the lit tiles, then put the pet on each shown colour in turn
// (wrong: put it on a colour that was not shown), keeping it off the tiles otherwise.
function play(f,game,{wrong=false,extraPet=null}={}){const s=game.execution,states=[],seen=new Set();let k=0,round=-1,entered=0;
 while(f.controller.field4===game&&f.updates<20000){
  const state=s.field3c6c;if(!seen.has(state)){seen.add(state);states.push(state);}
  if(extraPet&&state===3&&extraPet())extraPet=null;
  f.tick(game,()=>{const current=s.field3c6c;if(current!==3){f.place(...OFF);if(current===1||current===2)k=0;return;}
   const shown=f.shown.filter(r=>r.round===s.field4288).map(r=>r.colour);if(round!==s.field4288){round=s.field4288;k=0;}
   if(k<shown.length){const colour=wrong?[0,1,2,3,4,5].find(c=>!shown.includes(c)):shown[k];f.place(...f.tileCentre(colour));k++;entered++;}else f.place(...OFF);});
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 return{states,entered,updates:f.updates};}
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
 // Rounds of 1, 2, 3 and 4 colours from 0..4 (Yellow never shown), no colour twice in a row.
 const rounds=[0,1,2,3].map(r=>f.shown.filter(x=>x.round===r).map(x=>x.colour));assert.deepEqual(rounds.map(r=>r.length),[1,2,3,4]);
 for(const r of rounds){assert.ok(r.every(c=>c>=0&&c<5));for(let i=1;i<r.length;i++)assert.notEqual(r[i],r[i-1]);}
 assert.equal(result.entered,10);assert.ok(f.sounds.includes(0x18));assert.equal(f.sounds.filter(n=>n>=0x19&&n<=0x1e).length,10);assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify({...result,rounds,sounds:f.sounds}));f.cleanup();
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
