import test from 'node:test';import assert from 'node:assert/strict';import {existsSync} from 'node:fs';
import {fixturePetPath} from './native-fixture-pets.js';
import {addRoomPet,freeRoomPet,setRoom,restoreRoom,setResults,results,placePet,fixturePetMiniGameResults} from './native-mini-game-fixture-pet-results.mjs';
import {SINGLE_PET_SESSIONS} from './native-mini-game-single-pet-traces.mjs';
import {createOriginalScarabCrunchFixture} from './native-mini-game-scarab-crunch-original-fixture.mjs';
import {createOriginalMrBonezFixture} from './native-mini-game-mr-bonez-original-fixture.mjs';
import {createOriginalMrKnightFixture,ROCK} from './native-mini-game-mr-knight-original-fixture.mjs';
import {createOriginalObstacleCourseFixture,BRIDGE,SLALOM,TABLE,HOOP} from './native-mini-game-obstacle-course-original-fixture.mjs';
import {createOriginalPrairieDogFixture} from './native-mini-game-prairie-dog-original-fixture.mjs';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeFilmstripPlayback} from '../web/native-filmstrip-playback.js';
import {NativeRandom} from '../web/goal-selection.js';
import {createNativeWildWestGopher} from '../web/native-wild-west-gopher.js';
import {createBrowserSystemTime} from '../web/browser-system-time.js';
// Port addition (mini-games with several pets): every pet in the room is counted a game played and,
// on a win, a win; another pet arriving or leaving never ends, wins or loses a game; only an empty
// room keeps the original's ending. Real game modules and original art (the original-art fixtures),
// with room pets carrying the mini-game results the native PetzInfo reader takes from the pinned
// saved test pets: a male cat, a female cat, a male dog, and a female cat whose saved results are
// not zero. A pet's position, ledge, action and pickup stand for what the pet does.
const CAT='Pouncer',QUEEN='Jeep',DOG='Chip',CALICO='Jester';
const skip=!process.env.PETZ_GAME_DIR||![CAT,QUEEN,DOG,CALICO].every(n=>existsSync(fixturePetPath(n)));
const saved=name=>{const r=new Int32Array(fixturePetMiniGameResults(name).buffer);return{obstacle:[r[0],r[1]],bonez:[r[2],r[3]],knight:[r[4],r[5]],prairie:[r[6],r[7]],scarab:[r[8],r[9]]};};
// The expected results: the saved ones with `game` raised by [wins, played].
const raised=(name,game,[w,p])=>{const r=saved(name);r[game]=[r[game][0]+w,r[game][1]+p];return r;};
const field=(s,o)=>s['field'+o.toString(16)];
const rect=a=>{const s=a.execution;return{left:s.field140,top:s.field144,right:s.field148,bottom:s.field14c};};
const OFFSCREEN=[3000,3000];
// The fixture's own pet becomes the male cat; the other pets are added to the room.
function room(f,names){setResults(f.heap,f.info,CAT);const extra=names.map(n=>addRoomPet(f,n,OFFSCREEN));return{extra,all:[{pet:f.pet,info:f.info,name:CAT},...extra],single:f.world.global66a820.field110};}
function done(f,r){restoreRoom(f,r.single);for(const p of r.extra)freeRoomPet(f,p);f.cleanup();}
const credited=(f,r,game,[w,p],who=r.all)=>{for(const x of r.all)assert.deepEqual(results(f.heap,x.info),who.includes(x)?raised(x.name,game,[w,p]):saved(x.name),x.name);};

test('one-pet sessions of every mini-game are identical to the port before the multi-pet addition',{skip},()=>{
 // Digests of each session's update-by-update state, raw CRT draws, game record bytes, allocation
 // counts, sounds, prizes and results, taken with the original single-pet code (2026-11-01).
 const pinned={'scarab cursor win 23':'b6d607c12b0998b8','scarab loss 11':'e18ebc3c028b74a1','scarab pet catches 5':'2e8d146c29b1243e','bonez win 23':'c1011b0d796e94c7','bonez loss 11':'f518c826e508725a',
  'knight win 3':'c570439c161ab2fb','knight loss 2':'de3f8b67cfc65d75','obstacle win 3':'a976d441d9d56588','obstacle quit 9':'1a8fc2c16b459b26','prairie 1':'a609e262dbf981bb','prairie 2':'a7f9c07eb1162260','prairie 7':'fe65b14894a58fc7'};
 for(const [name,run] of Object.entries(SINGLE_PET_SESSIONS))assert.equal(run().digest,pinned[name],name);
});

// Scarab Crunch: the cursor (or a pet) follows each popped scarab.
function scarabRound(f,game,{mover=null,during=null}={}){const s=game.execution,states=[];let n=0,lost=false;
 while(f.controller.field4===game&&n<20000){if(!states.includes(s.field3c6c))states.push(s.field3c6c);during?.(s);
  f.tick(game,()=>{Object.assign(f.cursor.execution,{field140:2000,field144:2000,field148:2001,field14c:2001});if(mover===false)return;if(mover)placePet(mover,...OFFSCREEN);
   for(let i=0;i<4;i++){const scarab=field(s,0x42a4+i*4);if(scarab.execution.flag3c64&255){const q=rect(scarab);Object.assign(mover?mover.execution:f.cursor.execution,{field140:q.left,field144:q.top,field148:q.right,field14c:q.bottom});}}});n++;
  if(f.controller.field4===game&&s.field3c6c===7)lost=true;}
 return{states,lost};}
test('Scarab Crunch with three pets: the round runs, the win and the game go to every pet in the room',{skip},()=>{
 const f=createOriginalScarabCrunchFixture(23),r=room(f,[QUEEN,DOG]);setRoom(f,r.all.map(x=>x.pet));const game=f.start(),out=scarabRound(f,game);
 assert.ok(!out.lost);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[{state:9,caught:6,misses:0}]);credited(f,r,'scarab',[1,1]);done(f,r);
});
test('Scarab Crunch with two pets: an escape loses, and each pet in the room gets the game but no win',{skip},()=>{
 const f=createOriginalScarabCrunchFixture(11),r=room(f,[QUEEN]);setRoom(f,r.all.map(x=>x.pet));const game=f.start(),out=scarabRound(f,game,{mover:false});
 assert.ok(out.lost);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);credited(f,r,'scarab',[0,1]);done(f,r);
});
test('Scarab Crunch: a dog wandering in during play does not end the round, catches the scarabs by walking into them, and both pets are credited',{skip},()=>{
 const f=createOriginalScarabCrunchFixture(5),r=room(f,[DOG]),dog=r.extra[0].pet,game=f.start();placePet(f.pet,...OFFSCREEN);let arrived=false;
 const out=scarabRound(f,game,{mover:dog,during:s=>{if(!arrived&&s.field3c6c===1){setRoom(f,[f.pet,dog]);arrived=true;}}});
 assert.ok(arrived);assert.ok(!out.lost);assert.ok(out.states.includes(2)&&out.states.includes(6));assert.deepEqual(f.prizes,[{state:9,caught:6,misses:0}]);credited(f,r,'scarab',[1,1]);done(f,r);
});
test('Scarab Crunch: every pet leaving during play still loses, as in the original, and nobody is counted',{skip},()=>{
 const f=createOriginalScarabCrunchFixture(23),r=room(f,[QUEEN]);setRoom(f,r.all.map(x=>x.pet));const game=f.start();
 const out=scarabRound(f,game,{during:s=>{if(s.field3c6c===2)setRoom(f,[]);}});
 assert.ok(out.lost);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[]);credited(f,r,'scarab',[0,0],[]);done(f,r);
});

// Mr Bonez: the player carries `walker` onto each shown colour (or a colour not shown); the other pets stay off the tiles.
const BONEZ_OFF=[500,290];
function bonezRound(f,game,{walker,wrong=false,during=null}){const s=game.execution,states=[];let k=0,round=-1;
 while(f.controller.field4===game&&f.updates<20000){if(!states.includes(s.field3c6c))states.push(s.field3c6c);during?.(s);
  f.tick(game,()=>{const current=s.field3c6c;if(current!==3){placePet(walker,...BONEZ_OFF);if(current===1||current===2)k=0;return;}
   const shown=f.shown.filter(x=>x.round===s.field4288).map(x=>x.colour);if(round!==s.field4288){round=s.field4288;k=0;}
   if(k<shown.length){const colour=wrong?[0,1,2,3,4,5].find(c=>!shown.includes(c)):shown[k];placePet(walker,...f.tileCentre(colour));k++;}else placePet(walker,...BONEZ_OFF);});}
 return states;}
test('Mr Bonez with two pets: the male cat copies the colours, and the win and the game go to both pets',{skip},()=>{
 const f=createOriginalMrBonezFixture(23),r=room(f,[QUEEN]);placePet(r.extra[0].pet,...BONEZ_OFF);setRoom(f,r.all.map(x=>x.pet));const game=f.start(),states=bonezRound(f,game,{walker:f.pet});
 assert.ok(states.includes(6)&&!states.includes(7));assert.deepEqual(f.prizes,[{state:6,round:3}]);assert.equal(f.sleeping.length,1);credited(f,r,'bonez',[1,1]);done(f,r);
});
test('Mr Bonez: the second pet listed entering the colours plays the game, and a pet arriving meanwhile does not end it',{skip},()=>{
 const f=createOriginalMrBonezFixture(23),r=room(f,[QUEEN,CALICO]),[queen,calico]=r.extra.map(x=>x.pet);for(const p of[f.pet,queen,calico])placePet(p,...BONEZ_OFF);setRoom(f,[f.pet,queen]);const game=f.start();let arrived=false;
 const states=bonezRound(f,game,{walker:queen,during:s=>{if(!arrived&&s.field3c6c===3&&s.field4288===1){setRoom(f,[f.pet,queen,calico]);arrived=true;}}});
 assert.ok(arrived);assert.ok(states.includes(6)&&!states.includes(7));assert.deepEqual(f.prizes,[{state:6,round:3}]);
 assert.equal(f.sounds.filter(n=>n>=0x19&&n<=0x1e).length,10);credited(f,r,'bonez',[1,1]); // the female calico's saved 9/12 becomes 10/13
 assert.deepEqual(results(f.heap,r.extra[1].info).bonez,[10,13]);done(f,r);
});
test('Mr Bonez with two pets: a wrong colour loses, each pet gets the game; an empty room still sends him to sleep uncounted',{skip},()=>{
 const f=createOriginalMrBonezFixture(11),r=room(f,[DOG]);placePet(r.extra[0].pet,...BONEZ_OFF);setRoom(f,r.all.map(x=>x.pet));const game=f.start(),states=bonezRound(f,game,{walker:f.pet,wrong:true});
 assert.ok(states.includes(7));assert.deepEqual(f.prizes,[]);credited(f,r,'bonez',[0,1]);done(f,r);
 const g=createOriginalMrBonezFixture(3),q=room(g,[DOG]);setRoom(g,q.all.map(x=>x.pet));const second=g.start();
 const after=bonezRound(g,second,{walker:g.pet,during:s=>{if(s.field3c6c===3)setRoom(g,[]);}});
 assert.ok(after.includes(9)&&!after.includes(6)&&!after.includes(7));assert.deepEqual(g.prizes,[]);credited(g,q,'bonez',[0,0],[]);done(g,q);
});

// Mr Knight: the player keeps pressing Rock.
function knightRound(f,game,during=null){const s=game.execution,states=[];while(f.controller.field4===game&&f.updates<5000){const state=s.field3c6c;if(states.at(-1)!==state)states.push(state);during?.(s);f.tick(game,()=>{if(s.field3c6c===3&&!(s.flag42b4&255))f.press(game,ROCK);});}return states.join('');}
test('Mr Knight with three pets plays exactly the one-pet game; the win and the game go to every pet',{skip},()=>{
 const f=createOriginalMrKnightFixture(3),r=room(f,[QUEEN,DOG]);setRoom(f,r.all.map(x=>x.pet));const game=f.start();
 assert.equal(knightRound(f,game),'012345234523479');assert.deepEqual(f.prizes,[{state:9,player:2,knight:0}]);assert.deepEqual(f.sounds,[0xf,0x16,0x16,0x10]);credited(f,r,'knight',[1,1]);done(f,r);
});
test('Mr Knight with two pets: a loss gives each pet the game and no win',{skip},()=>{
 const f=createOriginalMrKnightFixture(2),r=room(f,[DOG]);setRoom(f,r.all.map(x=>x.pet));const game=f.start();
 assert.equal(knightRound(f,game),'01234523452345234523469');assert.deepEqual(f.prizes,[]);credited(f,r,'knight',[0,1]);done(f,r);
});
test('Mr Knight: a pet coming in while he waits for a choice does not make him win; the game plays on to the win for both',{skip},()=>{
 const f=createOriginalMrKnightFixture(3),r=room(f,[CALICO]),game=f.start();let arrived=false;
 const states=knightRound(f,game,s=>{if(!arrived&&s.field3c6c===3){setRoom(f,r.all.map(x=>x.pet));arrived=true;}});
 assert.ok(arrived);assert.equal(states,'012345234523479');assert.ok(!f.sounds.includes(0x28));assert.deepEqual(results(f.heap,r.extra[0].info).knight,[20,36]);credited(f,r,'knight',[1,1]);done(f,r);
});

// The obstacle course.
const orect=(s,o)=>[s['field'+o.toString(16)],s['field'+(o+4).toString(16)],s['field'+(o+8).toString(16)],s['field'+(o+12).toString(16)]],mid=q=>[(q[0]+q[2])>>1,(q[1]+q[3])>>1];
const awake=f=>{const game=f.start();f.run(game,g=>g.field3c6c===1);f.tick(game);return game;};
const between=(f,game)=>f.run(game,g=>g.field3c6c===4);
function bridgeBy(f,game,pet){const b=game.execution.field4288.execution;pet.execution.field367c=b.field3c64;for(let i=0;i<4;i++){placePet(pet,...mid(orect(b,0x3c74+i*16)));f.tick(game);}pet.execution.field367c=null;placePet(pet,160,700);f.tick(game);}
function slalomBy(f,game,pet){const sl=game.execution.field4288.execution;for(const g of[1,2]){placePet(pet,...mid(orect(sl,0x3c80+g*16)));f.tick(game);}placePet(pet,160,700);}
function tableBy(f,game,pet,seconds=15){const t=game.execution.field4288.execution;pet.execution.field367c=t.field3c68;f.tick(game);const start=f.updates;f.run(game,()=>f.updates-start>=seconds*20+1);pet.execution.field367c=null;f.tick(game);}
function hoopBy(f,game,pet){pet.execution.field4b30=0x20e;f.tick(game);pet.execution.field4b30=0x1c;f.tick(game);pet.execution.field4b30=0;}
test('the obstacle course with three pets: each pet gets the game at the start, different pets pass the obstacles, and every pet gets the win',{skip},()=>{
 const f=createOriginalObstacleCourseFixture(3),r=room(f,[QUEEN,DOG]),[queen,dog]=r.extra.map(x=>x.pet);for(const p of[queen,dog])placePet(p,160,700);setRoom(f,r.all.map(x=>x.pet));
 const game=awake(f),s=game.execution;credited(f,r,'obstacle',[0,1]);
 // The bridge keeps the first listed pet (the male cat) from its Init; the dog crosses it instead.
 f.pressButton(game,BRIDGE);assert.equal(s.field4288.execution.field3cb4,f.pet);bridgeBy(f,game,dog);assert.equal(s.field4298,1);between(f,game);
 f.pressButton(game,SLALOM);slalomBy(f,game,queen);assert.equal(s.field4298,2);between(f,game);
 f.pressButton(game,TABLE);tableBy(f,game,f.pet);assert.equal(s.field4298,3);between(f,game);
 f.pressButton(game,HOOP);hoopBy(f,game,dog);assert.equal(s.field4298,4);
 f.run(game,()=>false,3000);assert.equal(f.controller.field4,null);assert.deepEqual(f.prizes,[{state:6,passed:4}]);assert.deepEqual(f.sounds,[0x1f,0x21,0x21,0x21,0x21,0x20]);credited(f,r,'obstacle',[1,1]);done(f,r);
});
test('the obstacle course: a pet arriving while the pet waits on the table does not lose; the table passes and the selector returns',{skip},()=>{
 const f=createOriginalObstacleCourseFixture(5),r=room(f,[CALICO]),calico=r.extra[0].pet;placePet(calico,160,700);const game=awake(f),s=game.execution;
 f.pressButton(game,TABLE);const t=s.field4288.execution;f.pet.execution.field367c=t.field3c68;f.tick(game);f.tick(game);setRoom(f,r.all.map(x=>x.pet));
 const start=f.updates;f.run(game,()=>f.updates-start>=15*20+1);assert.equal(s.field3c6c,4);f.pet.execution.field367c=null;f.tick(game);assert.equal(s.field4298,1);assert.deepEqual(f.sounds,[0x1f,0x21]);
 // Only the male cat was in the room at the start: the calico gets no game for this one.
 credited(f,r,'obstacle',[0,1],[r.all[0]]);done(f,r);
});
test('the obstacle course: with the Init pet gone, another pet alone passes the bridge on its own marks; an empty room still loses',{skip},()=>{
 const f=createOriginalObstacleCourseFixture(9),r=room(f,[DOG]),dog=r.extra[0].pet;placePet(dog,160,700);const game=awake(f),s=game.execution;
 f.pressButton(game,BRIDGE);assert.equal(s.field4288.execution.field3cb4,f.pet);setRoom(f,[dog]);
 bridgeBy(f,game,dog);assert.equal(s.field4298,1);assert.deepEqual(f.sounds,[0x1f,0x21]);between(f,game);
 setRoom(f,[]);f.pressButton(game,HOOP);f.tick(game);assert.equal(s.field3c6c,7);assert.deepEqual(f.sounds,[0x1f,0x21,0x28]);done(f,r);
});

// Prairie Dog: `player` is picked up and dropped on the first empty mound at each turn.
test('Prairie Dog with two pets: the dog the player picks up places the moves, and each pet in the room gets the game',{skip},()=>{
 const f=createOriginalPrairieDogFixture(),random=new NativeRandom(1),sounds=[],prizes=[];f.world.nextRandom=()=>random.next();f.world.getNativePrairieDogRulesStackBytes=(_a,n)=>new Uint8Array(n);Object.assign(f.world,createBrowserSystemTime({now:()=>Date.UTC(2026,9,31,12,0,0)}).hostServices);
 f.world.playNativeMiniGameSound48c040=(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;};f.world.giveNativeMiniGamePrize=g=>prizes.push(g.execution.field3c6c);
 const cursor=f.heap.registerStaticStorage(new Uint8Array(4));f.world.global66a338=cursor;const cat=addRoomPet(f,CAT),dog=addRoomPet(f,DOG);setRoom(f,[cat.pet,dog.pet]);
 f.world.getNativeWildWestGopherStackBytes=(_a,n)=>new Uint8Array(n);const overlayApi=createNativeWildWestGopher(f.world),overlay=overlayApi.construct(f.world.allocateNativePetConstruction(0x3c74),{container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'});f.area.field21c=overlay;overlayApi.invoke(overlay,overlay.execution.field0,0x2d8,0);
 const game=f.createGame(),s=game.execution,play=createNativeFilmstripPlayback(f.world),films=[];for(let o=0x4280;o<=0x4314;o+=4)films.push(s['field'+o.toString(16)].execution.field3c24);films.push(s.field4278.execution.field3c24);
 const board=()=>Array.from({length:9},(_,i)=>s['field'+(0x431c+i*4).toString(16)]),moves=[];let updates=0,step=0,ended=false,last=null;
 while(f.controller.field4===game&&updates<6000){const state=s.field3c6c;if([6,7,8].includes(state))ended=true;
  if(state===3){if(step===0){const index=board().indexOf(2),q=createNativeHeapRecordViews(f.heap,game).record(0x4494+index*16,16),x=Math.trunc((q.field0+q.field8)/2),y=Math.trunc((q.field4+q.fieldc)/2);moves.push(index);Object.assign(dog.pet.execution,{field140:x-5,field144:y-5,field148:x+5,field14c:y+5,field3c38:cursor});}else dog.pet.execution.field3c38=null;step++;}else step=0;
  f.api.invoke(game,s.field0,0x324);updates++;if(f.controller.field4!==game)break;last=board();for(const film of films){const q=film.field114;if(q.field98<q.field90)play.step(film,{});}}
 assert.ok(ended);assert.equal(f.controller.field4,null);assert.ok(moves.length>=2);assert.ok(moves.every(i=>last[i]===1)); // only the dog was ever placed: each of its drops is a player mound
 const won=prizes.length===1,expect=n=>raised(n,'prairie',[won?1:0,1]);assert.deepEqual(results(f.heap,cat.info),expect(CAT));assert.deepEqual(results(f.heap,dog.info),expect(DOG));
 restoreRoom(f,null);f.world.global66a820=null;overlayApi.deleteActor(overlay);freeRoomPet(f,cat);freeRoomPet(f,dog);f.cleanup(game);
});
