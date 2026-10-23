import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalSocialFilter} from './native-pet-goal-social-filter.js';
import {createNativeGoalCursorAffectionFilter} from './native-goal-cursor-affection-filter.js';
import {createNativeGoalLedgeFilter} from './native-goal-ledge-filter.js';
import {createNativeGoalBuryFilter} from './native-goal-bury-filter.js';
import {createNativeGoalCatnapFilter} from './native-goal-catnap-filter.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativeGoalChewFilter} from './native-goal-chew-filter.js';
import {createNativeGoalClimbFilter} from './native-goal-climb-filter.js';
import {createNativeGoalDefendToyFilter} from './native-goal-defend-toy-filter.js';
import {createNativeGoalDigUpFilter} from './native-goal-dig-up-filter.js';
import {createNativeGoalEatFilter} from './native-goal-eat-filter.js';

// Original descriptor+c wrappers around Pet+810. Store lists retain ordering
// around the live descriptor ID read; offsets address the40-byte local frame.
// Full bodies and every mapped slot are pinned in the source evidence test.
const socialFilters=new Map([
 [0x536640,{tables:[0x5be420,0x5be2cc],before:[[12,1],[28,1]],after:[[16,0],[32,0],[36,2]]}],
 [0x537040,{tables:[0x5be3f8,0x5be5ec],before:[[12,2],[28,2]],after:[[16,1],[32,3],[36,0]]}],
 [0x537950,{tables:[0x5be3d0],before:[[12,2],[28,2]],after:[[16,0],[32,0],[36,1]]}],
 [0x5386b0,{tables:[0x5be36c],childFirst:true,before:[],after:[]}],
 [0x53e480,{tables:[0x5be1f0],before:[[12,2],[28,2],[32,2]],after:[[16,1],[36,1]]}],
 [0x53f0a0,{tables:[0x5be498],before:[[16,0],[32,0]],after:[[12,-1],[28,-1],[36,1]]}],
 [0x540e10,{tables:[0x5be54c],before:[[16,0],[32,0]],after:[[12,1],[28,1],[36,1]]}],
 [0x542120,{tables:[0x5be5b0,0x5be600],before:[[12,2],[16,2],[28,2]],after:[[32,3],[36,0]]}],
 [0x543020,{tables:[0x5be63c],before:[[16,4],[32,4]],after:[[12,2],[28,2],[36,0]]}],
 [0x544a10,{tables:[0x5be6dc],before:[],after:[[16,0],[32,0],[36,0],[12,1],[28,2]]}],
 [0x549010,{tables:[0x5be344,0x5be308,0x5be81c,0x5be8d0],before:[[12,2],[28,2],[32,2]],after:[[16,1],[36,0]]}],
 [0x549c00,{tables:[0x5be2b8,0x5be844],childFirst:true,before:[],after:[[12,0],[16,0],[28,0],[32,0],[36,0]]}],
 [0x54a4a0,{tables:[0x5be86c],before:[[12,2],[16,2],[28,2],[32,2]],after:[[36,0]]}],
 [0x54b9a0,{tables:[0x5be4e8,0x5be8a8],before:[[12,2],[16,2],[28,2]],after:[[32,3],[36,1]]}],
 [0x551400,{tables:[0x5bea24],childFirst:true,before:[],after:[[12,0],[16,0],[28,1],[32,0],[36,0]]}],
]);
const socialTables=new Map([...socialFilters].flatMap(([body,row])=>row.tables.map(table=>[table,{body,...row}])));
// CharacterSprite -> PetSprite is a reference cast; foreign RTTI stays explicit.
// The nine-DWORD by-value configuration retains its four uninitialized DWORDs.
export function createNativeGoalCandidateFilters(world){
 const fail=name=>{throw Error(`Native goal candidate filters requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const low=value=>(Number(value)&255)!==0;
 function child(actor,table,slot,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x480)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x930)return actor.execution.flag3e14;
   if(slot===0x14||slot===0x18){
    const evidence=getNativeBreedVtableEvidence(table);
    if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:Number(evidence.name.endsWith('.cat')===(slot===0x14));
    if(table?.address===0x5b88c0||table?.address===0x5b92d8)return Number((table.address===0x5b88c0)===(slot===0x14));
   }
   if(slot===0x810)return createNativePetGoalSocialFilter(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
 }
 function social(descriptor,owner,parameters,definition){
  const heap=nativeRuntimeMemoryFor(descriptor)||nativeRuntimeMemoryFor(owner);if(!heap)fail('shared descriptor or owner storage');
  const input=call('getNativeGoalCandidateFilterStackBytes',40);if(!(input instanceof Uint8Array)||input.length!==40)fail('actual40-byte automatic storage');
  const raw=heap.registerStackStorage(input),data=new DataView(raw.buffer,raw.byteOffset,40);
  const finish=result=>{heap.releaseStackStorage(raw);return result;},body=definition.body,priority=parameters[1];
  try{
   if(body===0x53f0a0&&(priority<24||priority>37))return finish(0);
   const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
   let allowInfant,allowChild,hasMarker;
   if(definition.childFirst){allowChild=descriptor.flag1b;allowInfant=descriptor.flag1a;data.setUint8(3,allowChild);data.setUint8(2,allowInfant);hasMarker=pet.execution.field4900!==-1;}
   else{allowInfant=descriptor.flag1a;allowChild=descriptor.flag1b;hasMarker=pet.execution.field4900!==-1;data.setUint8(3,allowChild);}
   let rejected=hasMarker&&!low(descriptor.flag19);
   if(!rejected&&low(child(pet,pet.execution.field0,0x47c))&&!low(allowInfant))rejected=true;
   if(!rejected&&low(child(pet,pet.execution.field0,0x480))&&!low(allowChild))rejected=true;
   if(rejected)return finish(0);
   const v=(slot,...args)=>child(pet,pet.execution.field0,slot,...args);
   if(body===0x5386b0){
    if(!low(v(0x14)))return finish(0);
    const peer=parameters[4].fieldc;if(peer===null||peer===0||!low(child(peer,peer.execution.field0,0x14)))return finish(0);
   }
   if((body===0x5386b0||body===0x551400)&&priority>=24&&priority<=37)return finish(0);
   if(body===0x543020){
    const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
    if(cursor.execution.field3cbc>12000||pet.execution.field4b64.field5bb90!==0||pet.execution.field4900!==-1||low(v(0x930)))return finish(0);
    if(!low(v(0x14))&&!low(v(0x18)))return finish(0);
   }
   if(body===0x544a10&&v(0x18c,1)!==1)return finish(0);
   for(const [offset,value]of definition.before)data.setInt32(offset,value,true);
   if(body===0x5386b0){data.setInt32(12,0,true);data.setInt32(16,0,true);parameters[5].field0=1;for(const offset of[28,32,36])data.setInt32(offset,0,true);}
   if(body===0x551400)parameters[5].field0=1;
   const goalId=descriptor.field20;
   for(const [offset,value]of definition.after)data.setInt32(offset,value,true);
   const configuration=Array.from({length:9},(_,i)=>data.getInt32(4+i*4,true));
   const result=child(pet,pet.execution.field0,0x810,goalId,owner,...parameters,...configuration,-1);
   return finish(body===0x543020?Math.imul(result,20):result);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(descriptor,table,slot,...args){
  if(slot===0xc&&socialTables.has(table?.address)){const [owner,...parameters]=args;return social(descriptor,owner,parameters,socialTables.get(table.address));}
  if(slot===0xc&&table?.address===0x5be40c)return createNativeGoalCursorAffectionFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be3e4)return createNativeGoalLedgeFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be394)return createNativeGoalBuryFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be358)return createNativeGoalCatnapFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be330)return createNativeGoalChaseFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be31c)return createNativeGoalChewFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be2f4)return createNativeGoalClimbFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be2a4)return createNativeGoalDefendToyFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be290)return createNativeGoalDigUpFilter(world).filter(descriptor,...args);
  if(slot===0xc&&table?.address===0x5be27c)return createNativeGoalEatFilter(world).filter(descriptor,...args);
  return call('invokeUnknownNativeGoalCandidateDescriptorVirtual',descriptor,table,slot,...args);
 }
 return{invoke,child};
}
