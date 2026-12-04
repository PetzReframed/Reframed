import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetSocialPair} from './native-pet-social-pair.js';
import {createNativePersonalityPairWriting} from './native-personality-pair-writing.js';
import {createNativePetRelationshipPredicates} from './native-pet-relationship-predicates.js';
import {createNativePetMatchmaker} from './native-pet-matchmaker.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativeAffinityCourtsSameSex,nativeAffinityCourtsAcross,nativeAffinityFamilyBlocks,nativeAffinityCourtshipLasts} from './native-affinity-rules.js';
// Pet+59c52a630..52ab6c.104 locals, then two reused incoming DWORDs.
// Four pair EH entries5a1120..5a113b all call the empty4098f0 destructor.
export function createNativePetPeerRelationshipUpdate(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native peer relationship update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native peer relationship update requires synchronous ${n}.`);return r;},targetInfo=createNativePetGoalTargetInfo(world);
 function child(a,t,slot,...args){
  if(world.invokeNativePeerRelationshipUpdateVirtual!==undefined)return call('invokeNativePeerRelationshipUpdateVirtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x760)return targetInfo.query(a,...args);
   if(slot===0x764)return createNativePetSocialPair(world).initialize(a,...args);
   if([0x57c,0x580,0x588,0x58c,0x590,0x594,0x598].includes(slot))return createNativePetRelationshipPredicates(world).invoke(a,t,slot,...args);
   if([0x48c,0x574,0x578].includes(slot)){const local=Object.create(world);if(local.getPetStartupMatchmakerTrait===undefined)local.getPetStartupMatchmakerTrait=(_actor,target,index)=>createNativeTraitMapping(a,world).value(index,target);const match=createNativePetMatchmaker(a,local);return slot===0x48c?match.mature():slot===0x574?match.recentlyMated(...args):match.canBreed();}
   if(slot===0x730){const [target,index,value]=args,root=target.execution.field0;if(low(createNativeGoalTargetTypes(world).invoke(target,root,0x10))){const traits=nativePetzInfoTraits(target.execution.field4b64.field9b0.field0),trait=traits[index],table=trait.field0;return createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0x10,value);}return;}
  }
  return targetInfo.child(a,t,slot,...args);
 }
 function update(actor,peer,mode){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPeerRelationshipUpdateStackBytes',actor,112);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==112)throw Error('Native peer relationship update requires shared actor and112 bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);heap.writePointer(raw,104,peer);new DataView(raw.buffer,raw.byteOffset,raw.length).setInt32(108,mode|0,true);
  const v=(a,slot,...args)=>child(a,a.execution.field0,slot,...args),record=(at,n)=>views.record(at,n),pair=at=>{const p=record(at,8);p.field0=1;p.field4=0;return p;},guid=a=>heap.bytes(a,0x39b4,16),minute=(now,then)=>Math.trunc(((now-then)|0)*(1/60))|0;
  const now=clock=>{if(typeof clock!=='function')throw Error('Native peer relationship update requires nextUnixTime.');const n=clock.call(world,null);if(n?.then)throw Error('Native peer relationship update requires synchronous nextUnixTime.');return n;};
  function ensure(at){const p=pair(at),table=actor.execution.field0,key=guid(peer),personality=child(actor,table,0x2ec),found=world.readNativePeerRelationshipPair===undefined?targetInfo.pair(personality,key,p):call('readNativePeerRelationshipPair',personality,key,p);if(!low(found))v(actor,0x764,peer);}
  function write(at,clear){const table=actor.execution.field0,p=record(at,8),key=guid(peer),personality=child(actor,table,0x2ec);store(personality,key,p,clear);const otherTable=peer.execution.field0,otherKey=guid(actor),other=child(peer,otherTable,0x2ec);store(other,otherKey,p,clear);}
  function store(personality,key,p,clear){if(world.writeNativePeerRelationshipPair!==undefined)return call('writeNativePeerRelationshipPair',personality,key,p,clear);const writer=createNativePersonalityPairWriting(world);return clear?writer.clearTemporary(personality,key):writer.setTemporary(personality,key,p);}
  function body(){
   const affinity=world.nativeAffinityRules??null; //Affinity Goals (port addition, native-affinity-rules.js): null while every rule is off
   if(!low(raw[108])){
    const clock=world.nextUnixTime,time=now(clock),last=actor.execution.field4b64.field5bbd4;if(minute(time,last)<=20)return;peer=heap.readPointer(raw,104);
    const first=record(56,16);v(actor,0x760,peer,first,0);if(!low(first.flag4))return;const second=record(72,16);v(peer,0x760,actor,second,0);if(!low(second.flag4))return;
    ensure(24);const ownTime=now(clock);actor.execution.field4b64.field5bbd4=ownTime;const peerTime=now(clock);peer.execution.field4b64.field5bbd4=peerTime;
    const related=low(v(actor,0x594,peer)),p=pair(8),kind=first.fieldc;p.field0=2;
    //Port addition (rule courtshipLasts): a result that would lower the pair's level, or clear its pair, is not written.
    const lasts=affinity!==null&&nativeAffinityCourtshipLasts(affinity,actor,peer);
    if(kind===3)p.field4=2;else if(kind===2||related)p.field4=1;else if(kind===1)p.field4=0;else{if(!lasts)write(8,true);return;}if(lasts&&first.field8===2&&kind>p.field4)return;write(8,false);return;
   }
   peer=heap.readPointer(raw,104);const first=record(40,16);v(actor,0x760,peer,first,0);if(!low(first.flag4))return;const second=record(88,16);v(peer,0x760,actor,second,0);if(!low(second.flag4))return;
   ensure(32);const peerSpecies=v(peer,0x18c,1),ownSpecies=v(actor,0x18c,1),otherInfo=peer.execution.field4b64,ownInfo=actor.execution.field4b64,otherSex=otherInfo.flag5bbb0,ownSex=ownInfo.flag5bbb0,same=ownSpecies===peerSpecies||affinity!==null&&nativeAffinityCourtsAcross(affinity,actor,peer),matureTable=actor.execution.field0;raw[2]=Number(low(ownSex)!==low(otherSex)||affinity!==null&&nativeAffinityCourtsSameSex(affinity,actor,peer)); //Port addition (Affinity Goals): two kinds, and two pets of one sex, that a rule lets court. Port deviation (petz/pets/bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md): the original compares the two bytes, so a sex byte other than 0 or 1 courted both sexes
   let mature=low(child(actor,matureTable,0x48c));if(mature)mature=low(v(peer,0x48c));raw[108]=Number(mature);
   let recent=low(v(actor,0x574,peer));if(!recent)recent=low(v(peer,0x574,actor));raw[104]=Number(recent);
   let fertile=low(v(actor,0x578));if(fertile)fertile=low(v(peer,0x578));raw[1]=Number(fertile);
   raw[4]=Number(v(actor,0x57c,peer))&255;const together=v(actor,0x580,peer),positiveTable=actor.execution.field0;raw[7]=Number(together)&255;const positive=child(actor,positiveTable,0x588,peer),acceptedTable=actor.execution.field0;raw[5]=Number(positive>0);const accepted=child(actor,acceptedTable,0x58c,peer),relatedTable=actor.execution.field0;raw[6]=Number(accepted)&255;raw[3]=Number(child(actor,relatedTable,0x594,peer))&255;if(affinity!==null&&raw[3]&&!nativeAffinityFamilyBlocks(affinity,actor,peer))raw[3]=0; /*Port addition (rules raisingYoung, pregnantCourtship): a lifted part of 594 does not block*/const blocked=low(v(actor,0x590,peer));
   if(!same||!raw[2]||!raw[108]||raw[104]||!raw[1]||raw[3])return;
   if(!(raw[4]&&!blocked)&&!(raw[5]&&raw[6])&&!(raw[7]&&!blocked))return;
   const clock=world.nextUnixTime,time=now(clock),last=actor.execution.field4b64.field5bbd0,elapsed=minute(time,last),threshold=v(actor,0x598,peer);if(elapsed<threshold)return;
   const ownTime=now(clock);actor.execution.field4b64.field5bbd0=ownTime;const peerTime=now(clock);peer.execution.field4b64.field5bbd0=peerTime;
   const p=pair(16),kind=first.field8;p.field0=2;if(kind!==2)p.field4=0;else{const level=first.fieldc;p.field4=level===0?1:level===1?2:level===2?3:4;}write(16,false);
   v(actor,0x730,actor,0,80);v(actor,0x730,actor,1,80);v(actor,0x730,peer,0,80);v(actor,0x730,peer,1,80);
  }
  try{body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 function invoke(a,t,slot,...args){if(known(t)&&slot===0x59c)return update(a,...args);return call('invokeUnknownNativePeerRelationshipUpdateVirtual',a,t,slot,...args);}
 return{update,invoke,child};
}
