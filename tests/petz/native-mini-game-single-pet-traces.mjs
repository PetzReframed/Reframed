import {createHash} from 'node:crypto';
import {createOriginalScarabCrunchFixture} from './native-mini-game-scarab-crunch-original-fixture.mjs';
import {createOriginalMrBonezFixture} from './native-mini-game-mr-bonez-original-fixture.mjs';
import {createOriginalMrKnightFixture,ROCK} from './native-mini-game-mr-knight-original-fixture.mjs';
import {createOriginalObstacleCourseFixture,BRIDGE,SLALOM,TABLE,HOOP} from './native-mini-game-obstacle-course-original-fixture.mjs';
import {createOriginalPrairieDogFixture} from './native-mini-game-prairie-dog-original-fixture.mjs';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {createNativeWildWestGopher} from '../../web/petz/native-wild-west-gopher.js';
import {createBrowserSystemTime} from '../../web/shared/browser-system-time.js';
// One-pet mini-game sessions recorded update by update: the game state, every raw CRT draw, the
// game record's bytes, the heap's allocation counts, the sounds, the prizes and the pet's five
// PetzInfo +5bc44 result pairs. The multi-pet port addition must leave every one-pet session
// identical, so these digests were taken before it was written and are pinned by
// native-mini-game-multi-pet.test.mjs.
function recorder(f,game){const hash=createHash('sha256'),draws=[],next=f.world.nextRandom;f.world.nextRandom=()=>{const n=next();draws.push(n);return n;};
 let updates=0;return{update(){updates++;const s=game.execution,alive=f.controller.field4===game;hash.update(JSON.stringify([updates,alive?s.field3c6c:-1,draws.length,f.heap.diagnostics().heapAllocations]));if(alive)hash.update(f.heap.bytes(game));},
  finish(info){const results=f.heap.bytes(info,0x5bc44,40);hash.update(results);hash.update(JSON.stringify([draws,f.sounds??[],f.prizes??[]]));return{updates,draws:draws.length,results:Array.from(new Int32Array(results.slice().buffer)),digest:hash.digest('hex').slice(0,16)};}};}
const field=(s,o)=>s['field'+o.toString(16)];
const rect=a=>{const s=a.execution;return{left:s.field140,top:s.field144,right:s.field148,bottom:s.field14c};};
// Scarab Crunch: the cursor follows each scarab (a win), never moves (a loss), or the pet walks into each scarab (a win).
export function scarabTrace(seed,mode){const f=createOriginalScarabCrunchFixture(seed),game=f.start(),s=game.execution,r=recorder(f,game);let n=0;
 while(f.controller.field4===game&&n<20000){f.tick(game,()=>{Object.assign(f.cursor.execution,{field140:2000,field144:2000,field148:2001,field14c:2001});if(mode==='pet')Object.assign(f.pet.execution,{field140:0,field144:0,field148:10,field14c:10});if(mode==='none')return;
  for(let i=0;i<4;i++){const scarab=field(s,0x42a4+i*4);if(scarab.execution.flag3c64&255){const q=rect(scarab);Object.assign(mode==='pet'?f.pet.execution:f.cursor.execution,{field140:q.left,field144:q.top,field148:q.right,field14c:q.bottom});}}});n++;r.update();}
 const out=r.finish(f.info);f.cleanup();return out;}
// Mr Bonez: the pet is carried onto every shown colour (a win) or onto a colour not shown (a loss).
export function bonezTrace(seed,wrong){const f=createOriginalMrBonezFixture(seed),game=f.start(),s=game.execution,r=recorder(f,game);let k=0,round=-1;
 while(f.controller.field4===game&&f.updates<20000){f.tick(game,()=>{const current=s.field3c6c;if(current!==3){f.place(500,290);if(current===1||current===2)k=0;return;}
  const shown=f.shown.filter(x=>x.round===s.field4288).map(x=>x.colour);if(round!==s.field4288){round=s.field4288;k=0;}
  if(k<shown.length){const colour=wrong?[0,1,2,3,4,5].find(c=>!shown.includes(c)):shown[k];f.place(...f.tileCentre(colour));k++;}else f.place(500,290);});r.update();}
 const out=r.finish(f.info);f.cleanup();return out;}
// Mr Knight: the player keeps pressing Rock.
export function knightTrace(seed){const f=createOriginalMrKnightFixture(seed),game=f.start(),s=game.execution,r=recorder(f,game);
 while(f.controller.field4===game&&f.updates<5000){f.tick(game,()=>{if(s.field3c6c===3&&!(s.flag42b4&255))f.press(game,ROCK);});r.update();}
 const out=r.finish(f.info);f.cleanup();return out;}
// The obstacle course: the pet runs all four obstacles (a win), or leaves the table early and is then quit.
const orect=(s,o)=>[s['field'+o.toString(16)],s['field'+(o+4).toString(16)],s['field'+(o+8).toString(16)],s['field'+(o+12).toString(16)]],mid=q=>[(q[0]+q[2])>>1,(q[1]+q[3])>>1];
export function obstacleTrace(seed,win){const f=createOriginalObstacleCourseFixture(seed),game=f.start(),s=game.execution,r=recorder(f,game),tick=()=>{f.tick(game);r.update();},run=(until,limit=4000)=>{let n=0;while(f.controller.field4===game&&!until(s)&&n<limit){tick();n++;}};
 run(g=>g.field3c6c===1);tick();const between=()=>run(g=>g.field3c6c===4);
 if(win){f.pressButton(game,BRIDGE);const b=s.field4288.execution;f.pet.execution.field367c=b.field3c64;for(let i=0;i<4;i++){f.place(...mid(orect(b,0x3c74+i*16)));tick();}f.pet.execution.field367c=null;f.place(160,700);tick();between();
  f.pressButton(game,SLALOM);const sl=s.field4288.execution;for(const g of[1,2]){f.place(...mid(orect(sl,0x3c80+g*16)));tick();}f.place(160,700);between();}
 f.pressButton(game,TABLE);const t=s.field4288.execution;f.pet.execution.field367c=t.field3c68;tick();const start=f.updates;run(()=>f.updates-start>=(win?15:10)*20+1);f.pet.execution.field367c=null;tick();
 if(win){between();f.pressButton(game,HOOP);f.pet.execution.field4b30=0x20e;tick();f.pet.execution.field4b30=0x1c;tick();f.pet.execution.field4b30=0;}else f.press(game,[40,50]);
 run(()=>false,3000);const out=r.finish(f.info);f.cleanup();return out;}
// Prairie Dog: the pet is picked up and dropped on the first empty mound at each turn, to the end.
export function prairieTrace(seed){const f=createOriginalPrairieDogFixture(),random=new NativeRandom(seed>>>0),sounds=[];f.sounds=sounds;f.prizes=[];
 f.world.nextRandom=()=>random.next();f.world.getNativePrairieDogRulesStackBytes=(_a,n)=>new Uint8Array(n);Object.assign(f.world,createBrowserSystemTime({now:()=>Date.UTC(2026,9,31,12,0,0)}).hostServices);
 f.world.playNativeMiniGameSound48c040=(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;};f.world.giveNativeMiniGamePrize=game=>{f.prizes.push(game.execution.field3c6c);};
 const pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),info=f.world.allocateNativePetConstruction(0x5bc80),cursor=f.heap.registerStaticStorage(new Uint8Array(4));f.heap.bytes(info).fill(0);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null});f.world.global66a338=cursor;
 const rows=f.world.allocateNativePetConstruction(4);f.heap.writePointer(rows,0,pet);f.world.global66a820={field110:rows,field114:1};
 f.world.getNativeWildWestGopherStackBytes=(_a,n)=>new Uint8Array(n);const overlayApi=createNativeWildWestGopher(f.world),overlay=overlayApi.construct(f.world.allocateNativePetConstruction(0x3c74),{container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'});f.area.field21c=overlay;overlayApi.invoke(overlay,overlay.execution.field0,0x2d8,0);
 const game=f.createGame(),s=game.execution,play=createNativeFilmstripPlayback(f.world),films=[];for(let o=0x4280;o<=0x4314;o+=4)films.push(s['field'+o.toString(16)].execution.field3c24);films.push(s.field4278.execution.field3c24);
 const draws=[],hash=createHash('sha256');f.world.nextRandom=()=>{const n=random.next();draws.push(n);return n;};
 const board=()=>Array.from({length:9},(_,i)=>s['field'+(0x431c+i*4).toString(16)]);let updates=0,step=0;
 while(f.controller.field4===game&&updates<6000){const state=s.field3c6c;
  if(state===3){if(step===0){const index=board().indexOf(2),q=createNativeHeapRecordViews(f.heap,game).record(0x4494+index*16,16),x=Math.trunc((q.field0+q.field8)/2),y=Math.trunc((q.field4+q.fieldc)/2);Object.assign(pet.execution,{field140:x-5,field144:y-5,field148:x+5,field14c:y+5,field3c38:cursor});}else pet.execution.field3c38=null;step++;}else step=0;
  f.api.invoke(game,s.field0,0x324);updates++;const alive=f.controller.field4===game;hash.update(JSON.stringify([updates,alive?s.field3c6c:-1,draws.length,f.heap.diagnostics().heapAllocations]));if(alive)hash.update(f.heap.bytes(game));if(!alive)break;
  for(const film of films){const q=film.field114;if(q.field98<q.field90)play.step(film,{});}}
 const results=f.heap.bytes(info,0x5bc44,40);hash.update(results);hash.update(JSON.stringify([draws,sounds,f.prizes]));const out={updates,draws:draws.length,results:Array.from(new Int32Array(results.slice().buffer)),digest:hash.digest('hex').slice(0,16)};
 if(f.controller.field4)f.controllerApi.stop(f.controller);overlayApi.deleteActor(overlay);f.world.freeNativePetConstruction(rows);f.world.freeNativePetConstruction(info);f.world.freeNativePetConstruction(pet);f.cleanup(game);return out;}
export const SINGLE_PET_SESSIONS={
 'scarab cursor win 23':()=>scarabTrace(23,'cursor'),'scarab loss 11':()=>scarabTrace(11,'none'),'scarab pet catches 5':()=>scarabTrace(5,'pet'),
 'bonez win 23':()=>bonezTrace(23,false),'bonez loss 11':()=>bonezTrace(11,true),
 'knight win 3':()=>knightTrace(3),'knight loss 2':()=>knightTrace(2),
 'obstacle win 3':()=>obstacleTrace(3,true),'obstacle quit 9':()=>obstacleTrace(9,false),
 'prairie 1':()=>prairieTrace(1),'prairie 2':()=>prairieTrace(2),'prairie 7':()=>prairieTrace(7),
};
