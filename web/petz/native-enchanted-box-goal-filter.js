import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {randomSample} from './goal-selection.js';

// MusicBox_behavior goal descriptor+c (Enchanted Box.toy 2610..2a39): the
// candidate filter for the music-box goal. Infant/child/marker gates, mode0,
// Shell+30, readiness, then a first target of adjective-2 type17 that passes
// Pet+35c/+7f0/!+7f4. Second target must be Empty (reassigned) or the cursor.
// Priority out is 0x62 for priorities 4/5/6/13/20/21, else 0x19. A goal run
// within the last 30s (GoalManager::GetGoalFromHistory 51c0a0) is refused on a
// 95% roll. Result: 1000 + MatchAttitude(DataValue(100,100))/3.
// The Plush modules' filters (native-plush-behavior.js) differ only in options:
// the adjective-2 type, a non-cursor priority, the history test and their RTTI.
export function createNativeEnchantedBoxGoalFilter(world,{adjective:kind=0x11,cursorPriority=null,recent=seconds=>(Math.trunc(seconds)|0)<30,rtti=[0x10008800,0x10008820]}={}){
 const fail=n=>{throw Error(`Native MusicBox goal filter requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function v(pet,slot,...args){
  const table=pet.execution.field0;
  if(world.invokeNativeMusicBoxGoalFilterVirtual!==undefined)return call('invokeNativeMusicBoxGoalFilterVirtual',pet,table,slot,...args);
  if(known(table)){
   if(slot===0x47c)return createNativePetGoalPause(world).child(pet,table,slot,...args);
   if(slot===0x480)return createNativePetLocomotionVirtuals(world).invoke(pet,table,slot,...args);
   if(slot===0x7e8)return createNativePetGoalReadiness(world).invoke(pet,table,slot,...args);
   if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(pet,table,slot,...args);
   if(slot===0x35c)return createNativePetTargetGate(world).invoke(pet,table,slot,...args);
   if(slot===0x2ec)return pet.execution.field3d44;
  }
  return call('invokeUnknownNativeMusicBoxGoalFilterVirtual',pet,table,slot,...args);
 }
 const adjective=(sprite,index)=>createNativePetSocialObjects(world).actorVirtual(sprite,sprite.execution.field0,0x18c,index);
 function history(pet,id){const manager=pet.execution.field3d50,count=manager.field16c;for(let i=0;i<count;i++){const row=manager.field168[i];if(row.field4===id)return row.field8;}return null;}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second){
  const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,rtti[0],rtti[1],1);
  const allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,flag19=descriptor.flag19;
  if(((pet.execution.field4900<<16)>>16)!==-1&&!low(flag19))return 0;
  if(low(v(pet,0x47c))&&!low(allowInfant))return 0;
  if(low(v(pet,0x480))&&!low(allowChild))return 0;
  if(mode!==0)return 0;
  const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');if(nil(shell.field30))return 0;
  if(!low(v(pet,0x7e8)))return 0;
  if(low(v(pet,0x47c)))return 0;
  if(!nil(first.fieldc)){if(adjective(first.fieldc,0)===4)return 0;if(adjective(first.fieldc,0)===5)return 0;}
  const target=first.fieldc;if(nil(target)||target===empty())return 0;
  if(low(v(pet,0x35c,target)))return 0;
  if(adjective(first.fieldc,2)!==kind)return 0;
  if(!low(v(pet,0x7f0,first.fieldc)))return 0;
  if(low(v(pet,0x7f4,first.fieldc)))return 0;
  // 2798..28ba: temporary Empty and target references around MatchAttitude.
  const heap=nativeRuntimeMemoryFor(pet);if(!heap)fail('shared pet');
  const raw=heap.registerStackStorage(new Uint8Array(0x60)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);
  const reference=(offset,value)=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));links.assign(r,nil(value)?null:value);return r;};
  let attitude;
  try{
   const placeholder=reference(0x10,empty()),candidate=first.fieldc;
   if(candidate===placeholder.fieldc)attitude=0;
   else{
    const peer=reference(0,candidate),data=views.record(0x20,32);
    data.field4=100;data.field8=100;data.fieldc=100;data.flag10=1;data.flag11=0;data.flag12=0;data.field14=0;data.field18=60;data.field1c=0;data.field0=0x5b68a0;
    const personality=v(pet,0x2ec);attitude=(world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,data,peer):call('evaluateNativeSocialGoalRelationship530b00',personality,data,peer))|0;
    data.field0=0x5b6888;links.detach(peer);
   }
   links.detach(placeholder);
  }finally{heap.releaseStackStorage(raw);}
  const held=second.fieldc;
  if(!nil(held)&&held!==empty()&&held!==cursor())return 0;
  if(nil(held)||held===empty())links.assign(second,empty());
  priorityOut.field0=[0x14,5,6,0x15,4,0xd].includes(priority)?cursorPriority===null||second.fieldc===cursor()?0x62:cursorPriority:0x19;
  call('nextUnixTime',null); //29b3 time(0) seeds the timestamp that the history lookup overwrites
  if(second.fieldc!==cursor()||priority===0x13){
   const stamp=history(pet,descriptor.field20);
   if(stamp!==null){if(recent(call('nextUnixTime',null)-stamp)&&((randomSample(()=>call('nextRandom'))>>2)%100)<0x5f)return 0;}
  }
  return (1000+Math.trunc(attitude/3))|0;
 }
 return {filter};
}
