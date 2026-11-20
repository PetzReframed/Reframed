import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeBackYardBehavior} from '../../web/petz/native-back-yard-behavior.js';
import {createNativeTraitMapping} from '../../web/petz/native-trait-mapping.js';
// Back Yard.env GoalDistantDogBarking Filter 100011f0, past the DistantDog name test:
// 100013c8 calls Pet +414(pet, 3) (GetTraitValue2 530350) and, above 0x4b,
// 100013d6 calls Pet +410(3, 0, 100) (MapTraitToRange 4b8b40), then rand() % 100.
// The scene soak (2026-11-02) stopped here with a dog in the Back Yard: +410 was unrouted.
test('original saved dog in the Back Yard: the distant-dog bark filter maps trait 3 through +410',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`,afterLiveTicks:async({world,heap,actor})=>{
 const mapping=createNativeTraitMapping(actor,world);
 // Trait 3 above 75 reaches the +410 call; the saved dog's own value is used when it already is.
 let trait=mapping.value(3,actor);if(trait<=75){const attitudes=actor.execution.field4b64.field5bb84,values=heap.readPointer(attitudes,4),d=new DataView(heap.bytes(values).buffer,heap.bytes(values).byteOffset);d.setInt32(3*32+4,90,true);trait=mapping.value(3,actor);}
 assert.ok(trait>75,trait);
 const raw=world.allocateNativePetConstruction(32),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12,16,20,24,28])views.pointers.add(n);
 const first=constructNativeSpriteReference(views.record(0,16)),second=constructNativeSpriteReference(views.record(16,16)),links=createNativeReferenceLink(world);
 // A real sprite of the scene stands in for the Back Yard's DistantDog sprite: only its name (+3696) is read.
 const dog=[world.global66ab54,world.global66a338].find(a=>a&&heap.bytes(a).length>0x36a0);const name=heap.bytes(dog,0x3696,11),kept=name.slice();name.set([...'DistantDog'].map(c=>c.charCodeAt(0)).concat(0));links.assign(first,dog);links.assign(second,world.global66acf8);
 const shell=world.getShlGlobals(),saved={flag2b:shell.flag2b,field30:shell.field30};shell.flag2b=0;if(!shell.field30)shell.field30=1;
 const draws=[];world.nextRandom=(original=>()=>{const r=original.call(world);draws.push(r);return r;})(world.nextRandom);
 const mapped=mapping.map(3,0,100),out={field0:0},descriptor={flag19:0,flag1a:0,flag1b:0},before=heap.stackDiagnostics();
 let result;try{result=createNativeBackYardBehavior(world).filter(descriptor,actor,0,13,out,first,second);}finally{Object.assign(shell,saved);}
 assert.equal(out.field0,0x62);assert.ok(draws.length>=1,'the rand() after +410');
 assert.equal(result!==0,((draws[0]>>2)%100)<mapped,{result,mapped,draw:draws[0]});
 assert.deepEqual(heap.stackDiagnostics(),before);
 // A low draw continues past the roll: DataValue(100,75) and +2ec's trait 3 score (530a80) give the result.
 const random=world.nextRandom;world.nextRandom=()=>0;out.field0=0;links.assign(first,dog);shell.flag2b=0;if(!shell.field30)shell.field30=1;
 let scored;try{scored=createNativeBackYardBehavior(world).filter(descriptor,actor,0,13,out,first,second);}finally{Object.assign(shell,saved);world.nextRandom=random;}
 assert.equal(out.field0,0x62);assert.ok(Number.isFinite(scored)&&scored!==0,scored);assert.deepEqual(heap.stackDiagnostics(),before);
 context.diagnostic(`scored ${scored}`);
 context.diagnostic(`trait 3 ${trait}, mapped ${mapped}, draw ${(draws[0]>>2)%100}, result ${result}`);
 name.set(kept);links.assign(first,world.global66acf8);links.assign(second,world.global66acf8);world.freeNativePetConstruction(raw);
}}));
