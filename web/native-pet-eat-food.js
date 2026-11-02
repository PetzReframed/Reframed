import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
import {randomSample} from './goal-selection.js';

// Pet+4d4 4fe750 (eat a sprite) and its feeding effects Pet+4d8 4fe890.
// +4d4: +4d8, event14 when the food's +18c(16|17) is 100, event10, then the
// blink "special" byte +3e35 when learned attitude37's picked state matches
// the food kind (0:3, 1:4, 2:5, 3:6, 7:7). +4d8 adds caffeine (row6) for a
// mature pet under +72c(6)<50 with a +820(1) alert; kind6 adds row4 by10 and
// retargets +3f28; other food adds rows1/2 through +410 ranges and stamps
// PetzInfo+38 with time(0).
export function createNativePetEatFood(world){
 const fail=name=>{throw Error(`Native pet eat food requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePetEatFoodVirtual!==undefined)return call('invokeNativePetEatFoodVirtual',actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)&&slot===0x18c)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x4d4)return eat(actor,...args);
   if(slot===0x4d8){feed(actor,...args);return pigAteSomething(actor,args[0]);}
   if(slot===0x48c)return createNativePetPeerRelationshipUpdate(world).child(actor,table,slot,...args);
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x2ec)return actor.execution.field3d44;
   if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
  }
  return call('invokeUnknownNativePetEatFoodVirtual',actor,table,slot,...args);
 }
 const v=(receiver,slot,...args)=>invoke(receiver,receiver.execution.field0,slot,...args);
 const add=(actor,row,amount)=>{const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[row];return createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x14,amount);};
 // 4bdc90 AllelePickState: -1 stays -1, otherwise the lowest set bit.
 function pickState(bits){if(bits===-1)return -1;if((bits|0)===0)fail('nonzero 4bdc90 bitset');let state=0;while(!(bits&(1<<state)))state++;return state;}
 function feed(actor,food){
  const s=actor.execution,caffeine=v(food,0x18c,0x11);
  if(low(v(actor,0x48c))&&caffeine>0){
   if(v(actor,0x72c,actor,6)<50)add(actor,6,caffeine);
   v(actor,0x820,1);
  }
  if(v(food,0x18c,7)===6){
   add(actor,4,10);
   if(food!==s.field3f28.fieldc)createNativeReferenceLink(world).assign(s.field3f28,food===0?null:food);
   return;
  }
  add(actor,1,v(actor,0x410,0xf,3,6));
  const amount=v(food,0x18c,0xd),divisor=v(actor,0x410,0xf,0x32,0x14);
  if(divisor===0||(amount===-0x80000000&&divisor===-1))throw Object.assign(Error('Native pet eat food IDIV fault at 0x004fe9c0.'),{nativeCode:0xc0000094});
  let portion=Math.trunc(amount/divisor)|0;
  if(amount>0&&portion===0&&low(v(actor,0x2b8,25)))portion=1;
  add(actor,2,portion);
  s.field4b64.field38=call('nextUnixTime',null);
 }
 // Pig.dog's own +4d8 (10002910): the imported 4fe890 first, then a food whose
 // +18c(13) is 0 still adds 1 to row 2 (+58 of PetzInfo +9b0) through +14(1).
 function pigAteSomething(actor,food){if(getNativeBreedVtableEvidence(actor.execution.field0)?.name!=='Pig.dog')return;if(v(food,0x18c,0xd)===0)add(actor,2,1);}
 function eat(actor,food){
  const s=actor.execution;
  v(actor,0x4d8,food);
  if(v(food,0x18c,0x10)===100||v(food,0x18c,0x11)===100)v(actor,0x790,0xe,food,empty());
  v(actor,0x790,0xa,food,empty());
  const value={field0:0x5b68a0,field4:-1,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0};
  try{
   const personality=v(actor,0x2ec);
   if(world.readNativeEatFoodAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(personality,0x25,value);else call('readNativeEatFoodAttitude5303e0',personality,0x25,value);
   const state=pickState(value.field4);
   for(const [kind,wanted] of [[0,3],[1,4],[2,5],[3,6],[7,7]])if(v(food,0x18c,7)===kind&&state===wanted){s.flag3e35=1;break;}
  }finally{value.field0=0x5b6888;}
 }
 return{invoke,eat,feed};
}
