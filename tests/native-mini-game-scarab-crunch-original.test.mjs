import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalScarabCrunchFixture} from './native-mini-game-scarab-crunch-original-fixture.mjs';
import {NATIVE_SCARAB_CRUNCH_CHILD_TABLES as C} from '../web/native-mini-game-scarab-crunch-children-storage.js';
import {NATIVE_STATIC_VASE_LID_TABLES} from '../web/native-arabia-vase-lid.js';
const field=(s,o)=>s['field'+o.toString(16)];
const rect=a=>{const s=a.execution;return{left:s.field140,top:s.field144,right:s.field148,bottom:s.field14c};};
// Game/film integration with the original art. The cursor rectangle is the only
// player input adapter (the original catches on cursor overlap); RNG, states,
// scarab motion, catches, misses and the outcome are never assigned.
function playRound(f,game,{follow}){const s=game.execution,states=[],seen=new Set();let updates=0,resolved=0;
 while(f.controller.field4===game&&updates<20000){
  const state=s.field3c6c;if(!seen.has(state)){seen.add(state);states.push(state);}
  f.tick(game,()=>{f.cursor.execution.field140=2000;f.cursor.execution.field144=2000;f.cursor.execution.field148=2001;f.cursor.execution.field14c=2001;
   if(!follow)return;for(let i=0;i<4;i++){const scarab=field(s,0x42a4+i*4);if(scarab.execution.flag3c64&255){const r=rect(scarab);Object.assign(f.cursor.execution,{field140:r.left,field144:r.top,field148:r.right,field14c:r.bottom});}}});
  updates++;assert.equal(f.heap.stackDiagnostics().frames,0);
  if(f.controller.field4===game&&state===3&&s.field3c6c===4)resolved++;
 }
 return{states,updates,resolved};}
test('original Scarab Crunch children, films and positions are created by StartMiniGame type 4',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalScarabCrunchFixture(7),game=f.start(),s=game.execution;
 assert.equal(f.heap.bytes(game).length,0x42d4);assert.equal(s.field3c64,f.area);assert.equal(f.controller.flag14,1);assert.equal(f.controller.field8,4);
 assert.equal(s.field4280.execution.field0,C.display.root);assert.equal(s.field42b4.execution.field0,C.cobra.root);
 for(let i=0;i<4;i++){const vase=field(s,0x4294+i*4),scarab=field(s,0x42a4+i*4),lid=field(s,0x4284+i*4);assert.equal(vase.execution.field0,C.vase.root);assert.equal(scarab.execution.field0,C.scarab.root);assert.equal(lid.execution.field0,NATIVE_STATIC_VASE_LID_TABLES.root);assert.equal(vase.execution.field3c60,i);assert.equal(scarab.execution.field3c70,game);assert.equal(lid.execution.flag3c60,1);assert.equal(vase.execution.flag3c64,0);assert.equal(scarab.execution.flag3c64,0);
  assert.deepEqual([scarab.execution.field3c68,scarab.execution.field3c6c],[[499,447],[632,450],[806,475],[905,477]][i]);}
 const d=s.field4280.execution;assert.equal(d.field3c78.execution.field0,C.background.root);for(let i=0;i<6;i++){const b=field(d,0x3c60+i*4).execution;assert.equal(b.field0,C.button.root);assert.equal(b.field3c64,i);assert.equal(b.flag3c60,0);}assert.equal(d.field3c7c,0);
 for(const name of['COBRA','SCARAB','SCARABCRUNCH_UI_BACKGROUND','SCARABCRUNCH_UI_BUTTON','VASE1','VASE2','VASE3','VASE4','VASELIDS','SCARBSMOKE'])assert.ok(f.loads.includes(name),name);
 assert.equal(s.field3c6c,0);assert.deepEqual(f.sounds,[0x22]);
 f.cleanup();
});
test('a player who never reaches a scarab loses the first escape: played counts, no prize',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalScarabCrunchFixture(11),game=f.start(),result=playRound(f,game,{follow:false});
 assert.equal(f.controller.field4,null);assert.equal(f.controller.flag14,0);assert.deepEqual(f.prizes,[]);
 assert.deepEqual(f.statistics(),{wins:0,played:1,prairieWins:0,prairiePlayed:0});
 for(const state of[0,10,1,3,4,7,9])assert.ok(result.states.includes(state),String(state));
 assert.ok(f.sounds.includes(0x28));
 context.diagnostic(JSON.stringify({...result,sounds:f.sounds}));f.cleanup();
});
test('a player following each scarab with the cursor catches six and wins one prize',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalScarabCrunchFixture(23),game=f.start(),result=playRound(f,game,{follow:true});
 assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[{state:9,caught:6,misses:0}]);
 assert.deepEqual(f.statistics(),{wins:1,played:1,prairieWins:0,prairiePlayed:0});
 for(const state of[0,10,1,3,4,5,2,6,9])assert.ok(result.states.includes(state),String(state));
 assert.ok(f.sounds.includes(0x23));assert.ok(f.sounds.filter(n=>n===0x24||n===0x25).length>=6);
 context.diagnostic(JSON.stringify({...result,sounds:f.sounds,smokes:f.smokes.size}));f.cleanup();
});
test('the one admitted pet catches by overlap too; the catch skips the cursor and screen tests',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalScarabCrunchFixture(5),game=f.start(),s=game.execution;let updates=0,petCatches=0;
 while(f.controller.field4===game&&updates<20000){const before=s.field4280.execution.field3c7c;
  f.tick(game,()=>{Object.assign(f.pet.execution,{field140:0,field144:0,field148:10,field14c:10});for(let i=0;i<4;i++){const scarab=field(s,0x42a4+i*4);if(scarab.execution.flag3c64&255){const r=rect(scarab);Object.assign(f.pet.execution,{field140:r.left,field144:r.top,field148:r.right,field14c:r.bottom});}}});
  updates++;if(f.controller.field4===game&&s.field4280.execution.field3c7c>before)petCatches++;}
 assert.equal(f.controller.field4,null);assert.equal(petCatches,6);assert.deepEqual(f.prizes,[{state:9,caught:6,misses:0}]);assert.deepEqual(f.statistics(),{wins:1,played:1,prairieWins:0,prairiePlayed:0});
 context.diagnostic(JSON.stringify({updates,petCatches,smokes:f.smokes.size}));f.cleanup();
});
test('a second pet in the Area during play ends the round as a loss for the first pet only',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalScarabCrunchFixture(3),game=f.start(),s=game.execution,rows=f.world.allocateNativePetConstruction(8);f.heap.writePointer(rows,0,f.pet);f.heap.writePointer(rows,4,f.pet);const single=f.world.global66a820.field110;let updates=0;
 while(f.controller.field4===game&&s.field3c6c!==2&&updates<2000){f.tick(game,()=>{for(let i=0;i<4;i++){const scarab=field(s,0x42a4+i*4);if(scarab.execution.flag3c64&255){const r=rect(scarab);Object.assign(f.cursor.execution,{field140:r.left,field144:r.top,field148:r.right,field14c:r.bottom});}}});updates++;}
 assert.equal(s.field3c6c,2);f.world.global66a820={field110:rows,field114:2};f.tick(game);assert.equal(s.field3c6c,7);f.world.global66a820={field110:single,field114:1};
 while(f.controller.field4===game&&updates<4000){f.tick(game);updates++;}
 assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);assert.deepEqual(f.statistics(),{wins:0,played:1,prairieWins:0,prairiePlayed:0});f.world.freeNativePetConstruction(rows);f.cleanup();
});
