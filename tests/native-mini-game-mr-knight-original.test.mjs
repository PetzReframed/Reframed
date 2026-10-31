import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalMrKnightFixture,ROCK,PAPER,SCISSORS} from './native-mini-game-mr-knight-original-fixture.mjs';
import {NATIVE_MR_KNIGHT_CHILD_TABLES as C} from '../web/native-mini-game-mr-knight-children.js';
// Game/film integration with the original art. A press on a button sprite is the only player
// input; RNG, the knight's choice, the round marks, the outcome and the statistics are never assigned.
// A player who does not see the knight's choice: press the same button whenever the hand loops.
function play(f,game,choice,{during=null}={}){const s=game.execution,states=[],knight=[];let last=-1;
 while(f.controller.field4===game&&f.updates<5000){const state=s.field3c6c;if(state!==last){states.push(state);last=state;if(state===3)knight.push(s.field42c0);}
  f.tick(game,()=>{if(during?.(s))during=null;if(s.field3c6c===3&&!(s.flag42b4&255))f.press(game,choice);});assert.equal(f.heap.stackDiagnostics().frames,0);}
 return{states:states.join(''),knight,updates:f.updates};}
const visible=a=>a.execution.flag3c64&255;
test('StartMiniGame type 7 makes the original Mr Knight game: knight parts, scoreboard, three buttons and six round marks',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrKnightFixture(7),game=f.start(),s=game.execution;
 assert.equal(f.heap.bytes(game).length,0x42e4);assert.equal(s.field3c64,f.area);assert.equal(f.controller.flag14,1);assert.equal(f.controller.field8,7);
 const rows=[['arm',s.field4280,-50000,1],['head',s.field4284,-30000,1],['scoreboard',s.field4288,-30000,1],['rock',s.field42a8,-30000,1],['paper',s.field42ac,-30000,1],['scissor',s.field42a4,-30000,1],['armhead',s.field42b0,-30000,1],
  ...f.marks(game).blue.map(a=>['blue',a,-20000,0]),...f.marks(game).red.map(a=>['red',a,-20000,0])];
 for(const[kind,actor,layer,shown]of rows){const a=actor.execution;assert.equal(a.field0,C[kind].root,kind);assert.equal(a.field3c60,game,kind);assert.equal(a.flag3c64,shown,kind);assert.equal(a.field3b6c,layer,kind);assert.equal(f.heap.bytes(actor).length,0x3c74);}
 assert.deepEqual([s.flag42b4,s.field42b8,s.field42bc,s.field42c0,s.field42c4,s.field42c8,s.field42cc,s.field42d0,s.field42d4],[0,0,0,0,0,0,0,0,0]);
 for(const name of['SCARBSMOKE','KNIGHT','KNIGHT_ARM','KNIGHT_HEAD','MRKNIGHT_BLUE','MRKNIGHT_RED','MRKNIGHT_SCOREBOARD','PAPER','ROCK','SCISSOR'])assert.ok(f.loads.includes(name),name);
 assert.equal(s.field3c6c,0);assert.deepEqual(f.sounds,[0xf]);
 // State 1 poses every part; the buttons then have their strip bounds for a press.
 f.tick(game);f.tick(game);assert.equal(s.field3c6c,2);for(const b of Object.values(f.buttons(game))){const r=b.execution;assert.ok(r.field148>r.field140&&r.field14c>r.field144);}
 f.cleanup();
});
test('a press is taken only fresh, inside the button, with nothing held: 58c830/58cb80/58cef0 choose 1, 2 and 3',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrKnightFixture(5),game=f.start(),s=game.execution;f.tick(game);f.tick(game);
 for(const choice of[ROCK,PAPER,SCISSORS]){s.flag42b4=0;s.field42c4=0;f.press(game,choice);assert.deepEqual([s.flag42b4,s.field42c4],[1,choice]);}
 const r=f.buttons(game)[PAPER].execution,ignored=shell=>{s.flag42b4=0;s.field42c4=0;Object.assign(f.shell,shell);for(const b of Object.values(f.buttons(game)))f.children.clicks(b,()=>{});Object.assign(f.shell,{flag2da:0,flag2db:0});return[s.flag42b4,s.field42c4];};
 const inside={field2f8:(r.field140+r.field148)>>1,field2fc:(r.field144+r.field14c)>>1};
 assert.deepEqual(ignored({...inside,flag2da:1,flag2db:1}),[0,0]); // a held button, not a fresh press
 assert.deepEqual(ignored({...inside,flag2da:0}),[0,0]);
 assert.deepEqual(ignored({field2f8:r.field148,field2fc:inside.field2fc,flag2da:1}),[0,0]); // the right edge is outside
 f.world.global66a088.fieldc={held:true};assert.deepEqual(ignored({...inside,flag2da:1}),[0,0]);f.world.global66a088.fieldc=null;
 assert.deepEqual(ignored({...inside,flag2da:1}),[1,PAPER]);
 f.cleanup();
});
test('a player who keeps choosing Rock wins two rounds first: a tie replays, blue marks, one prize, wins and played saved',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalMrKnightFixture(3),game=f.start(),s=game.execution,result=play(f,game,ROCK);
 // The knight showed rock (a tie, no mark), then scissors twice.
 assert.deepEqual(result.knight,[ROCK,SCISSORS,SCISSORS]);assert.equal(result.states,'012345234523479');
 assert.equal(f.controller.field4,null);assert.equal(f.controller.flag14,0);assert.deepEqual(f.prizes,[{state:9,player:2,knight:0}]);
 assert.deepEqual(f.statistics(),{wins:1,played:1,bonezWins:0,scarabWins:0});
 assert.deepEqual(f.sounds,[0xf,0x16,0x16,0x10]);assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify(result));f.cleanup();
});
test('a player who keeps choosing Rock against paper loses two rounds to one: red, blue, red marks, played counted, no prize',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalMrKnightFixture(2),game=f.start(),s=game.execution;let marks=null;
 const result=play(f,game,ROCK,{during:g=>{if(g.field3c6c!==9)return false;const m=f.marks(game);marks={blue:m.blue.map(visible),red:m.red.map(visible),results:[g.field42cc,g.field42d0,g.field42d4],rounds:g.field42c8,arm:visible(g.field4280),head:visible(g.field4284)};return true;}});
 assert.deepEqual(result.knight,[ROCK,PAPER,ROCK,SCISSORS,PAPER]);assert.equal(result.states,'01234523452345234523469');
 assert.deepEqual(marks,{blue:[0,1,0],red:[1,0,1],results:[2,1,2],rounds:3,arm:0,head:0});
 assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:1,bonezWins:0,scarabWins:0});
 assert.ok(f.sounds.includes(0x28));assert.ok(!f.sounds.includes(0x10));assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify({...result,marks}));f.cleanup();
});
test('a press while the knight reveals his hand replaces the choice that state 4 judges',{skip:!process.env.PETZ_GAME_DIR},()=>{
 // Seed 2 always-Rock loses its first decided round to paper (see above); pressing Paper during that reveal ties it instead.
 const f=createOriginalMrKnightFixture(2),game=f.start(),s=game.execution,beats={[ROCK]:PAPER,[PAPER]:SCISSORS,[SCISSORS]:ROCK};let switched=null;
 while(f.controller.field4===game&&f.updates<5000&&s.field42c8===0)f.tick(game,()=>{
  if(s.field3c6c===3&&!(s.flag42b4&255))f.press(game,ROCK);
  if(s.field3c6c===4&&switched===null&&s.field42c0===PAPER){f.press(game,beats[PAPER]);switched={knight:s.field42c0,player:s.field42c4};}});
 assert.deepEqual(switched,{knight:PAPER,player:SCISSORS});
 assert.deepEqual([s.field42c8,s.field42b8,s.field42bc,s.field42cc],[1,1,0,1]); // the switched press won the round
 f.cleanup();
});
test('a second pet arriving while the knight waits for a choice ends the game as the knight\'s win: played counted, no prize',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrKnightFixture(3),game=f.start(),s=game.execution,rows=f.world.allocateNativePetConstruction(8);f.heap.writePointer(rows,0,f.pet);f.heap.writePointer(rows,4,f.pet);const single=f.world.global66a820.field110;let arrived=false;
 // No press: the second pet comes while the hand loops in the first round.
 while(f.controller.field4===game&&f.updates<2000)f.tick(game,()=>{if(!arrived&&s.field3c6c===3){f.world.global66a820={field110:rows,field114:2};arrived=true;}});
 assert.ok(arrived);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:1,bonezWins:0,scarabWins:0});
 assert.ok(!f.sounds.includes(0x28)&&!f.sounds.includes(0x10));assert.equal(f.sleeping.length,1);
 f.world.global66a820={field110:single,field114:1};f.world.freeNativePetConstruction(rows);f.cleanup();
});
test('the pet leaving the scene mid-game ends it the same way with nothing counted',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalMrKnightFixture(3),game=f.start(),s=game.execution,single=f.world.global66a820.field110;let left=false;
 while(f.controller.field4===game&&f.updates<2000)f.tick(game,()=>{if(!left&&s.field3c6c===3&&s.field42c8===0&&s.field42c0===SCISSORS){f.world.global66a820={field110:single,field114:0};left=true;}if(s.field3c6c===3&&!left)f.press(game,ROCK);});
 assert.ok(left);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:0,bonezWins:0,scarabWins:0});assert.equal(f.sleeping.length,1);
 f.world.global66a820={field110:single,field114:1};f.cleanup();
});
