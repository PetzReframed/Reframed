import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from '../../web/petz/native-pet-emotions.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// EmotionJealous (Pet +788, 535f60). In the original, the first StatePetting
// frame (and a 1% roll on later frames) tells another suitable pet through
// Pet +790 PushEvent(0x2b, Empty, petted pet) (4d4adc, the only event-43
// source in the EXE), and EventPet's event 43 arm (502a20, 50333f..503352)
// gives that pet EmotionToken(8, 100, petted, petted) through EmotionManager
// +14 AddEmotion, after a percentChance(MapTraitToRange(2, 25, 0)) roll when
// its +760 relationship out+8 is positive. That roll is the pet's own, so
// this test adds the same token through the same constructor (4ff140) and
// AddEmotion (4ff580) to the Family Room's other cat, toward the built test
// male cat, and then only runs ordinary world updates. DispatchEmotions
// (Pet +2fc 535420) reaches +788 on the manager's 20-update countdown once 5
// seconds have passed since +3ecc: on the fresh token, with no goal 24 aimed
// at the petted pet, EmotionJealous adds goal 24 at 98 toward it with +28 =
// 0x1f1 + (+760 out+8 != 0), +2c = 1 and +30 = (+760 out+0 == 0). A goal 24
// that GoalEmotional::Execute (53c930) already started in the same update has
// moved those three values to +68/+6c/+70.
test('a jealous pet (emotion 8) runs EmotionJealous on the emotion update',context=>observePlayerInteraction(context,async({world,heap,actor,step})=>{
 const m=world.global66a810;
 const pet=heap.pointerWords(m.field4c).slice(0,m.field50).find(a=>isNativeBreedVtable(a?.execution?.field0)&&a!==actor&&a.execution.field3b64===world.global66a820);
 assert.ok(pet,'the Family Room holds another cat');const p=pet.execution;
 // EventPet 503300..503398: by-value references (second, then first), the
 // token on the event frame, AddEmotion, then the token's own retirement.
 const raw=heap.registerStackStorage(new Uint8Array(0x50)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);
 for(const n of[0,8,12,16,20,24,28,32,36])views.pointers.add(n);for(let n=0x30;n<0x50;n+=4)views.pointers.add(n);
 const source=views.record(0,0x30);for(const o of[8,24])views.embed(source,'field'+o.toString(16),views.record(o,16));
 const first=constructNativeSpriteReference(views.record(0x30,16)),second=constructNativeSpriteReference(views.record(0x40,16));
 links.assign(second,actor);links.assign(first,actor);
 constructNativeParameterizedEmotionToken(world,source,8,100,first,second);
 createNativePetEmotions(pet,world).addEmotion(p.field3d54,source);
 source.field0={address:0x5b87c8};links.destroy(source.field18,0);links.destroy(source.field8,0);heap.releaseStackStorage(raw);
 const token=p.field3d54.field4.find(t=>t.field4===8);
 assert.ok(token,'AddEmotion stores emotion 8');assert.equal(token.field8.fieldc,actor);assert.equal(token.field18.fieldc,actor);
 assert.equal(token.field2c,100);assert.equal(token.field28,0);
 const priorGoal24=()=>p.field3d50.field14.some(g=>g.field4===24&&g.field8.fieldc===actor);
 let had24=false,dispatched=-1,goals=[];
 for(let tick=0;tick<400&&token.field28===0;tick++){
  had24=priorGoal24();step(`jealous${tick}`,{x:4,y:4},false);
  if(token.field28===1){dispatched=tick;goals=p.field3d50.field14.filter(g=>g.field4>0).map(g=>({id:g.field4,priority:g.field38,first:g.field8.fieldc===actor,second:g.field18.fieldc===actor,started:g.field34,...(g.field28===-1&&g.field34!==0?{a28:g.field68,a2c:g.field6c,a30:g.field70}:{a28:g.field28,a2c:g.field2c,a30:g.field30})}));}
 }
 context.diagnostic(JSON.stringify({dispatched,had24,lifetime:token.field2c,goals}));
 assert.ok(dispatched>=0,'DispatchEmotions runs EmotionJealous (Pet +788)');
 assert.equal(token.field2c,99,'EmotionJealous counts the fresh token down once');
 if(!had24)assert.ok(goals.some(g=>g.id===24&&g.priority===98&&g.first&&g.second&&(g.a28===0x1f1||g.a28===0x1f2)&&g.a2c===1&&(g.a30===0||g.a30===1)),'goal 24 at 98 toward the petted pet');
}));
