import test from 'node:test';import assert from 'node:assert/strict';
import {createOriginalPrairieDogFixture} from './native-mini-game-prairie-dog-original-fixture.mjs';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
test('concrete Prairie Dog318 runs full common initialization and38 child films then nativeGopherleave with balanced wholeowner deletion',{skip:!process.env.PETZ_GAME_DIR},context=>{const f=createOriginalPrairieDogFixture(),actor=f.createGame(),s=actor.execution;assert.equal(s.field0.address,0x5c80d0);assert.equal(s.field3692,209);assert.equal(s.field3694,1000);assert.equal(s.field4270,53+11);assert.equal(s.field3c6c,0);assert.equal(s.flag3c69,1);assert.equal(f.audio.loads,1);const gopher=s.field4280,film=gopher.execution.field3c24,group=createNativeFilmstripFrames(f.world).find(film,'PDLeaveanim');assert.equal(film.field114.words[0],group);assert.ok(s.field4278);assert.ok(s.field4314);assert.equal(f.heap.stackDiagnostics().frames,0);f.cleanup(actor);context.diagnostic(JSON.stringify({concreteGame:'MG_PrarieDog',children:38,commonSmoke:1,prizeNames:53+11,initialGroup:'PDLeaveanim',admissionAndAudioDeviceIsolated:true}));});

import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeAreaUpdate} from '../../web/petz/native-area-update.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
test('default controller factory and Area update gates advance original Prairie Dog opening after child film updates',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const f=createOriginalPrairieDogFixture();delete f.world.constructNativeMiniGame5909a0;delete f.world.invokeNativeMiniGameInitializeVirtual;
 const game=f.createGame(),s=game.execution,raw=f.world.allocateNativePetConstruction(0xaf4);f.heap.bytes(raw).fill(0);const area=createNativeAreaStorage(f.heap,raw);area.field9d4=f.controller;area.flag9d8=1;
 const shell=f.heap.registerStaticStorage(new Uint8Array(0x800));f.world.getScriptCallbackGlobals=()=>shell;f.world.global66a240=null;
 let nativeUpdates=0,steps=0;const original=f.world.getNativePrairieDogGameplayStackBytes;f.world.getNativePrairieDogGameplayStackBytes=(a,n)=>{if(n===4)nativeUpdates++;return original(a,n);};
 f.world.playNativeMiniGameSound48c040=(_o,out)=>{for(let i=0;i<5;i++)out[i]=0;};
 const films=[];for(let o=0x4280;o<=0x4314;o+=4)films.push(s['field'+o.toString(16)].execution.field3c24);const play=createNativeFilmstripPlayback(f.world);
 const update=createNativeAreaUpdate(f.world,(a,slot)=>{assert.equal(a,area);assert.equal(slot,8);for(const film of films)if(film.field114.field98<film.field114.field90){play.step(film,{});steps++;}});
 area.flag9d8=0;update.runUpdate(area);assert.equal(nativeUpdates,0);area.flag9d8=1;f.controller.flag14=0;update.runUpdate(area);assert.equal(nativeUpdates,0);f.controller.flag14=1;
 let ticks=0;while(s.field3c6c!==13&&ticks<1000){update.runUpdate(area);ticks++;}assert.ok(ticks<1000);assert.equal(nativeUpdates,ticks);assert.ok(steps>0);assert.deepEqual(Array.from({length:9},(_,i)=>s['field'+(0x431c+i*4).toString(16)]),Array(9).fill(2));
 const before=nativeUpdates;f.controller.field4=null;update.runUpdate(area);assert.equal(nativeUpdates,before);f.controller.field4=game;
 f.world.freeNativePetConstruction(area);f.cleanup(game);context.diagnostic(JSON.stringify({defaultController:true,areaUpdates:ticks,filmSteps:steps,nativeBoardReady:true,admissionAndAudioDeviceIsolated:true}));
});
