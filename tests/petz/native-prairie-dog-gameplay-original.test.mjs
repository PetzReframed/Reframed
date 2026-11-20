import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalPrairieDogFixture} from './native-mini-game-prairie-dog-original-fixture.mjs';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {NativeRandom,nativeTimerRandomSeed} from '../../web/petz/goal-selection.js';
import {createNativeWildWestGopher} from '../../web/petz/native-wild-west-gopher.js';
import {createBrowserSystemTime} from '../../web/shared/browser-system-time.js';
// This is a game/film integration fixture, not browser mouse acceptance. The
// borrowed Pet record and its pickup/release/position are the external input
// adapter; board, winner, child animations and RNG results are never assigned.
// Admission/audio startup remain isolated by the shared original-art fixture.
test('actual38 children and original films carry an unforced game from opening through legal turns to terminal result',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalPrairieDogFixture(),random=new NativeRandom(nativeTimerRandomSeed(Date.now()>>>0)),sounds=[];
 f.world.nextRandom=()=>random.next();f.world.getNativePrairieDogRulesStackBytes=(_a,n)=>new Uint8Array(n);Object.assign(f.world,createBrowserSystemTime().hostServices);
 f.world.playNativeMiniGameSound48c040=(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;};
 const pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),info=f.world.allocateNativePetConstruction(0x5bc80),cursor=f.heap.registerStaticStorage(new Uint8Array(4));f.heap.bytes(info).fill(0);pet.execution.field0={address:0x5b7e28};pet.execution.flag1c8=0;pet.execution.field4b64=info;pet.execution.field3c38=null;f.world.global66a338=cursor;
 const rows=f.world.allocateNativePetConstruction(4);f.heap.writePointer(rows,0,pet);f.world.global66a820={field110:rows,field114:1};
 f.world.getNativeWildWestGopherStackBytes=(_a,n)=>new Uint8Array(n);const overlayApi=createNativeWildWestGopher(f.world),overlay=overlayApi.construct(f.world.allocateNativePetConstruction(0x3c74),{container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'});f.area.field21c=overlay;overlayApi.invoke(overlay,overlay.execution.field0,0x2d8,0);
 const game=f.createGame(),s=game.execution,play=createNativeFilmstripPlayback(f.world),films=[];for(let o=0x4280;o<=0x4314;o+=4)films.push(s['field'+o.toString(16)].execution.field3c24);films.push(s.field4278.execution.field3c24);
 const board=()=>Array.from({length:9},(_,i)=>s['field'+(0x431c+i*4).toString(16)]),states=new Set(),chosen=[],frames=new Set();let updates=0,filmSteps=0,inputStep=0,previous=board();
 while(![6,7,8].includes(s.field3c6c)&&updates<6000){
  const state=s.field3c6c;states.add(state);
  if(state===3){if(inputStep===0){const index=board().indexOf(2);assert.ok(index>=0);chosen.push(index);const r=createNativeHeapRecordViews(f.heap,game).record(0x4494+index*16,16),x=Math.trunc((r.field0+r.field8)/2),y=Math.trunc((r.field4+r.fieldc)/2);Object.assign(pet.execution,{field140:x-5,field144:y-5,field148:x+5,field14c:y+5,field3c38:cursor});}else pet.execution.field3c38=null;inputStep++;}else inputStep=0;
  f.api.invoke(game,s.field0,0x324);updates++;
  const next=board();if(state>=3&&state!==13){const changed=next.flatMap((n,i)=>n!==previous[i]?[i]:[]);assert.ok(changed.length<=1);for(const i of changed){assert.equal(previous[i],2);assert.ok(next[i]===0||next[i]===1);}}previous=next;
  for(let i=0;i<films.length;i++){const film=films[i],q=film.field114;if(q.field98<q.field90){play.step(film,{});filmSteps++;frames.add(i+':'+film.field112);}}
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 assert.ok(updates<6000,'ordinary animation/game updates must reach a terminal board');assert.ok(chosen.length>=2);assert.ok(states.has(0)&&states.has(1)&&states.has(13)&&states.has(3)&&states.has(11)&&states.has(12)&&states.has(14));assert.ok(sounds.includes(12)&&sounds.includes(14)&&sounds.includes(10));
 const result=s.field3c6c,finalBoard=board();if(result===8)assert.ok(!finalBoard.includes(2));else assert.equal(s.field4318,result===6?0:1);
 let terminalUpdates=0;if(result!==7){while(f.controller.field4!==null&&terminalUpdates<1000){f.api.invoke(game,game.execution.field0,0x324);terminalUpdates++;if(f.controller.field4===null)break;for(const film of films){const q=film.field114;if(q.field98<q.field90){play.step(film,{});filmSteps++;}}}assert.ok(terminalUpdates<1000);assert.equal(f.controller.field4,null);assert.equal(f.controller.flag14,0);assert.equal(overlay.execution.flag3c60,1);const d=new DataView(f.heap.bytes(info).buffer,f.heap.bytes(info).byteOffset);assert.equal(d.getInt32(0x5bc60,true),1);assert.equal(d.getInt32(0x5bc5c,true),0);}
 overlayApi.deleteActor(overlay);f.world.freeNativePetConstruction(rows);f.world.freeNativePetConstruction(info);f.world.freeNativePetConstruction(pet);f.cleanup(game);
 context.diagnostic(JSON.stringify({updates,filmSteps,distinctFrames:frames.size,playerMoves:chosen,terminalState:result,terminalUpdates,controllerStopped:terminalUpdates>0,board:finalBoard,sounds,borrowedPetInputAdapter:true,terminalPrizeNotInvoked:true}));
});
