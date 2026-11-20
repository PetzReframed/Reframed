import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalObstacleCourseFixture,BRIDGE,SLALOM,TABLE,HOOP} from './native-mini-game-obstacle-course-original-fixture.mjs';
import {NATIVE_OBSTACLE_COURSE_CHILD_TABLES as C} from '../../web/petz/native-mini-game-obstacle-course-children.js';
// Game/film integration with the original art. A press on a button sprite (or the selector's
// corner) is the player's input; the pet's position, ledge and action stand for what the pet does.
// The game's states, the obstacles' tests, sounds, prize and statistics are never assigned.
const rect=(s,o)=>[s['field'+o.toString(16)],s['field'+(o+4).toString(16)],s['field'+(o+8).toString(16)],s['field'+(o+12).toString(16)]];
const mid=r=>[(r[0]+r[2])>>1,(r[1]+r[3])>>1];
const awake=f=>{const game=f.start();f.run(game,g=>g.field3c6c===1);f.tick(game);return game;};
const shown=a=>a.execution.flag3c78&255;
// Each obstacle as the pet would run it; returns the obstacle actor.
function bridge(f,game){const b=game.execution.field4288,s=b.execution;assert.equal(s.field0,C.bridge.root);f.pet.execution.field367c=s.field3c64;
 for(let i=0;i<4;i++){f.place(...mid(rect(s,0x3c74+i*16)));f.tick(game);}f.pet.execution.field367c=null;f.place(160,700);f.tick(game);return b;}
function slalom(f,game){const sl=game.execution.field4288,s=sl.execution;assert.equal(s.field0,C.slalom.root);for(const g of[1,2]){f.place(...mid(rect(s,0x3c80+g*16)));f.tick(game);}f.place(160,700);return sl;}
function table(f,game,seconds=15){const t=game.execution.field4288,s=t.execution;assert.equal(s.field0,C.table.root);f.pet.execution.field367c=s.field3c68;f.tick(game);const start=f.updates;f.run(game,()=>f.updates-start>=seconds*20+1);f.pet.execution.field367c=null;f.tick(game);return t;}
function hoop(f,game){const h=game.execution.field4288;assert.equal(h.execution.field0,C.hoop.root);f.pet.execution.field4b30=0x20e;f.tick(game);f.pet.execution.field4b30=0x1c;f.tick(game);f.pet.execution.field4b30=0;return h;}
const between=(f,game)=>f.run(game,g=>g.field3c6c===4);
test('StartMiniGame type 1 makes the original obstacle course: the selector, four buttons and the monkey; games played counted at the start',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalObstacleCourseFixture(4),game=f.start(),s=game.execution;
 assert.equal(f.heap.bytes(game).length,0x42ac);assert.equal(s.field3c64,f.area);assert.equal(f.controller.field8,1);assert.equal(f.controller.flag14,1);
 const sel=s.field4280,monkey=s.field4284;assert.equal(sel.execution.field0,C.selector.root);assert.equal(monkey.execution.field0,C.monkey.root);assert.equal(f.heap.bytes(sel).length,0x3ca4);assert.equal(f.heap.bytes(monkey).length,0x3c6c);
 assert.deepEqual([sel.execution.field3b6c,monkey.execution.field3b6c],[-30000,-40000]);assert.equal(sel.execution.field3c74,4);assert.equal(shown(sel),0);
 f.buttons(game).forEach((b,i)=>{const r=b.execution;assert.equal(r.field0,C.button.root);assert.equal(r.field3c74,i);assert.equal(r.field3c60,sel);assert.equal(r.field3b6c,-20000);assert.equal(shown(b),0);});
 assert.deepEqual(f.loads,['SCARBSMOKE','OC_SELECTOR_BKGD','OC_BRIDGEBUTTON','OC_POLES_BUTTON','OC_TABLE_BUTTON','OC_HOOP_BUTTON','MONKEY']);
 assert.deepEqual(f.statistics(),{wins:0,played:1,knightWins:0,scarabWins:0});assert.equal(s.field3c6c,0);assert.deepEqual(f.sounds,[]);
 // The monkey wakes (WakeUpAnim), sound 0 (0x1f), state 1 shows the selector at (0,0) and every button.
 f.run(game,g=>g.field3c6c===1);assert.deepEqual(f.sounds,[0x1f]);f.tick(game);
 assert.equal(shown(sel),1);assert.deepEqual(rect(sel.execution,0x140),[0,0,166,108]);for(const b of f.buttons(game))assert.equal(shown(b),1);
 assert.deepEqual(f.buttons(game).map(b=>rect(b.execution,0x140)),[[86,5,121,37],[125,43,160,75],[86,43,121,75],[124,5,160,36]]);
 f.cleanup();
});
test('a pet that runs the bridge, the slalom, the table and the hoop wins: four passes, the prize and a win saved',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalObstacleCourseFixture(3),game=awake(f),s=game.execution,states=[];let last=-1;const watch=()=>{if(s.field3c6c!==last){states.push(s.field3c6c);last=s.field3c6c;}};
 // The bridge: centred on x 512, 500 lower; its ledge joins the Area; four 200-high quarters above it.
 f.pressButton(game,BRIDGE);watch();const b=game.execution.field4288.execution;assert.equal(f.area.field65c,1);assert.equal(b.field3cb4,f.pet);
 assert.equal((b.field140+b.field148)>>1,512);assert.deepEqual(rect(b,0x3c74).slice(1),[b.field144-200,rect(b,0x3c74)[2],b.field144]);
 bridge(f,game);watch();assert.equal(s.field4298,1);assert.equal(f.area.field65c,0);between(f,game);watch();
 assert.equal(shown(f.buttons(game)[BRIDGE]),0); // a finished button is hidden while the selector shows
 f.pressButton(game,SLALOM);const sl=game.execution.field4288.execution,poles=[0,1,2].map(i=>sl['field'+(0x3c68+i*4).toString(16)].execution);
 assert.deepEqual(poles.map(p=>[p.field3c68,p.field3b6c]),[[0,-40000],[1,-40000],[2,-40000]]);assert.equal(rect(sl,0x3cb0)[2],0x400);
 slalom(f,game);assert.equal(s.field4298,2);between(f,game);
 f.pressButton(game,TABLE);const tb=game.execution.field4288.execution;assert.equal(f.area.field65c,1);table(f,game);assert.equal(s.field4298,3);assert.equal(f.area.field65c,0);between(f,game);
 f.pressButton(game,HOOP);assert.deepEqual(f.toyCalls.slice(0,4),[{load:[2,'\\Resource\\Toyz\\Gold Hoop.toy',0]},{cast:['XDownload','ToySprite']},{slot:0x2d8,args:[1,0]},{slot:0x38,args:[512,600]}]);assert.deepEqual(f.toyCalls[4],{moved:0});
 hoop(f,game);assert.deepEqual(f.toyCalls.slice(-2),[{removed:true},{deleted:true}]); // the port deletes the unheld Gold Hoop the original leaks
 assert.equal(s.field4298,4);
 f.run(game,()=>false,3000);
 assert.equal(f.controller.field4,null);assert.equal(f.controller.flag14,0);assert.deepEqual(f.prizes,[{state:6,passed:4}]);
 assert.deepEqual(f.sounds,[0x1f,0x21,0x21,0x21,0x21,0x20]);assert.deepEqual(f.statistics(),{wins:1,played:1,knightWins:0,scarabWins:0});assert.equal(f.sleeping.length,1);
 context.diagnostic(JSON.stringify({states,updates:f.updates}));f.cleanup();
});
// A second pet arriving while the pet waits on the table (586290) no longer loses the game: a port
// addition, tested with several pets in native-mini-game-multi-pet.test.mjs.
test('the pet leaving the scene while the selector shows loses at once; the selector corner is a quit press',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalObstacleCourseFixture(6),game=awake(f),s=game.execution,single=f.world.global66a820.field110;f.world.global66a820={field110:single,field114:0};f.tick(game);
 assert.equal(s.field3c6c,7);f.world.global66a820={field110:single,field114:1};f.run(game,()=>false,2000);assert.deepEqual(f.statistics(),{wins:0,played:1,knightWins:0,scarabWins:0});assert.deepEqual(f.sounds,[0x1f,0x28]);f.cleanup();
 const g=createOriginalObstacleCourseFixture(7),second=awake(g);g.pressButton(second,HOOP);g.tick(second);assert.equal(second.execution.field3c6c,4);
 g.press(second,[40,50]);assert.equal(second.execution.field3c6c,7);g.press(second,[40,50]);assert.deepEqual(g.sounds,[0x1f,0x28]); // 590200 acts once
 g.run(second,()=>false,2000);assert.equal(g.controller.field4,null);assert.deepEqual(g.prizes,[]);g.cleanup();
});
test('presses: the first waits a local-clock second after the buttons\' Init; one per second; none while an obstacle runs',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalObstacleCourseFixture(8);f.clock.hold=true;const game=awake(f),s=game.execution;
 f.pressButton(game,BRIDGE);assert.equal(s.field4288,null);assert.equal(f.world.global66b938??0,0); // the same second as Init: ignored, 66b938 still clear
 f.clock.second++;f.pressButton(game,BRIDGE);assert.equal(s.field4288.execution.field0,C.bridge.root);assert.equal(f.world.global66b938,1);
 f.tick(game);f.pressButton(game,HOOP);assert.equal(s.field4288.execution.field0,C.bridge.root); // the same second: ignored
 f.clock.second++;f.pressButton(game,HOOP);assert.equal(s.field4288.execution.field0,C.bridge.root); // an obstacle runs (590240): ignored
 const sel=s.field4280;assert.equal(new DataView(f.heap.bytes(sel,0x3c8c,2).buffer,f.heap.bytes(sel,0x3c8c,2).byteOffset).getUint16(0,true),f.clock.second); // the press time is kept anyway
 f.cleanup();
});
test('obstacle rules: the bridge needs a pet in the Area, the table restarts when left early, an outer slalom gate resets; the jumps fail explicitly',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalObstacleCourseFixture(9),game=awake(f),s=game.execution;
 // Table: off after 10 s neither passes nor fails; back on, 15 s more pass.
 f.pressButton(game,TABLE);table(f,game,10);assert.equal(s.field4298,0);assert.equal(s.field3c6c,4);table(f,game,15);assert.equal(s.field4298,1);between(f,game);
 // Slalom: gate 1 then the outer gate 3 clears every gate; then 2 then 1 passes.
 f.pressButton(game,SLALOM);const sl=s.field4288.execution;f.place(...mid(rect(sl,0x3c90)));f.tick(game);assert.equal(sl.flag3c7d,1);f.place(...mid(rect(sl,0x3cb0)));f.tick(game);assert.deepEqual([sl.flag3c7c,sl.flag3c7d,sl.flag3c7e,sl.flag3c7f],[0,0,0,0]);
 f.place(...mid(rect(sl,0x3ca0)));f.tick(game);f.place(...mid(rect(sl,0x3c90)));f.tick(game);assert.equal(s.field4298,2);between(f,game);
 // A sprite that is not a pet in the pet's place leaves no pet in the Area: the bridge loses. (Another
 // pet in its place runs the bridge itself, a port addition: native-mini-game-multi-pet.test.mjs.)
 f.pressButton(game,BRIDGE);const rows=f.world.global66a820.field110;f.heap.writePointer(rows,0,s.field4280);f.tick(game);assert.equal(s.field3c6c,7);f.heap.writePointer(rows,0,f.pet);
 f.run(game,()=>false,2000);assert.deepEqual(f.statistics(),{wins:0,played:1,knightWins:0,scarabWins:0});f.cleanup();
 const g=createOriginalObstacleCourseFixture(10),second=awake(g);assert.throws(()=>g.api.call(second,0x58fef0,4),/jump obstacle 4/);assert.throws(()=>g.api.call(second,0x58fef0,5),/jump obstacle 5/);g.cleanup();
});
// MG_ObstacleCourse's table 5c7d20 keeps AlpoSprite::GetIsInside 4a7bb0 (+1bc) and GetDropTest 4a7890 (+1a4).
// A toy dropped in the AsianTemple while the course runs asks every scene sprite both; the game sprite's
// own dispatch did not answer them, so the drop stopped the game (soak 2026-11-02).
test('the running course answers a dropped toy\'s +1bc and +1a4 with the AlpoSprite bodies',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {createNativeObstacleCourse}=await import('../../web/petz/native-mini-game-obstacle-course.js'),{createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
 const f=createOriginalObstacleCourseFixture(4),game=awake(f),s=game.execution,dropped=s.field4284,api=createNativeObstacleCourse(f.world),toy=createNativeToyUpdateVirtuals(f.world);
 // The fixture's course has no host (+3b64): GetIsInside then calls through the null host as the original
 // does; in the AsianTemple its host is the Area and the answer is false.
 assert.equal(s.field3b64,null);for(const run of[()=>api.invoke(game,s.field0,0x1bc,dropped),()=>toy(game,s.field0,0x1bc,dropped)])assert.throws(run,/null parent virtual1bc/);
 const before=f.heap.stackDiagnostics(),response=api.invoke(game,s.field0,0x1a4,dropped);assert.ok([0,1,2].includes(response),response);assert.deepEqual(f.heap.stackDiagnostics(),before);
 f.cleanup();
});

test('retiring the course preserves a held Gold Hoop in its existing scene owner',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const f=createOriginalObstacleCourseFixture(9),game=awake(f);f.pressButton(game,HOOP);
 const toy=game.execution.field4288.execution.field3c6c,holder={};toy.execution.field3c38=holder;
 // Cursor-held toys remain Area-owned; pet-held toys belong to the pet Host.
 // Neither owner may be detached while the course leaves the held toy alive.
 const before=f.toyCalls.length;f.controllerApi.stop(f.controller);
 try{
  assert.equal(f.controller.field4,null);assert.equal(toy.execution.field3c38,holder);
  assert.ok(f.heap.bytes(toy).length>0,'held toy must remain live');
  assert.deepEqual(f.toyCalls.slice(before),[],'course retirement must not remove or delete a held toy');
 }finally{f.cleanup();} // The fixture's catch-all toy free alone used to hide this orphan.
});
