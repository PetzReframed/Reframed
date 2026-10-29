import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';

// Deliberate player cheats. Preserve native owners and save format: Trait+10
// (45b590) changes needs/growth, 57da00 rebuilds growth geometry, and 57eb30
// tests the existing pregnancy timestamp. Delivery remains in the normal loop.
export function createBrowserCheatPets(world,{pets,manager}){
 const nil=x=>x===null||x===0,traits=createNativePetBiorhythmUpdate(world);
 const text=bytes=>new TextDecoder('windows-1252').decode(bytes.subarray(0,bytes.indexOf(0)<0?bytes.length:bytes.indexOf(0)));
 function live(){
  const descriptors=pets.descriptorRows(),result=[];
  for(const actor of manager.actors.slice(0,manager.actorCount)){
   if(nil(actor))continue;
   const heap=nativeRuntimeMemoryFor(actor);
   if(!heap||heap.bytes(actor).length<0x4b68)continue;
   const s=actor.execution,id=s.field3694&65535;
   if(id<3000||id>3999||s.field39a8&0x200)continue;
   const descriptor=descriptors.find(row=>(row.field0&65535)===id);
   if(!descriptor)continue;
   const info=s.field4b64;if(nil(info))continue;
   if(nativeRuntimeMemoryFor(info)!==heap)continue;
   const values=nativePetzInfoTraits(info.field9b0.field0),dependent=!!info.flag5bbb2,pregnant=!nil(info.field5bb90);
   const complete=pregnant&&!!info.flag5bbb0&&Number.isInteger(info.field5bb8c)&&info.field5bb8c>=1&&info.field5bb8c<=4&&!nil(info.field5bb94)&&Array.from({length:info.field5bb8c},(_,i)=>info['field'+(0x5bba0+i*4).toString(16)]).every(x=>!nil(x));
   result.push({actor,info,values,row:{id:`${heap.token(actor)}:${heap.token(info)}:${id}`,name:text(descriptor.field2),age:values[8].field4,ageMin:0,ageMax:100,dependent,pregnant,canSetAge:!dependent&&!pregnant,canFinishPregnancy:!dependent&&complete&&s.field4bd0===0}});
  }
  return result;
 }
 function snapshot(){return live().map(x=>x.row);}
 function apply({action,petId,value}={}){
  const selected=live().find(x=>x.row.id===petId);
  if(!selected)throw Error('Choose a pet that is currently out in the game.');
  const {actor,info,row}=selected;
  const set=(index,amount)=>{const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[index];traits.traitVirtual(trait,trait.field0,0x10,amount);};
  if(action==='satisfy-needs'){
   // Native LoadBiorhythms57db10 establishes these refreshed channels; do not
   // overwrite nutrition/weight2, illness5, personality7, or growth8.
   for(const[index,amount]of [[0,100],[1,50],[3,0],[4,0],[6,0]])set(index,amount);
   return `${row.name}'s needs have been refreshed. Use Save pets to keep the change.`;
  }
  if(action==='heal'){set(5,0);return `${row.name}'s illness has been cleared. Use Save pets to keep the change.`;}
  if(action==='set-age'){
   if(!row.canSetAge)throw Error('Growth cannot be changed for dependent newborns or pregnant pets.');
   if(!Number.isInteger(value)||value<0||value>100)throw Error('Age / growth must be a whole number from 0 to 100.');
   set(8,value);createNativePetLnzGeometry(actor,world).reload();actor.execution.field3e44=value;
   return `${row.name}'s age / growth is now ${value}. Use Save pets to keep the change.`;
  }
  if(action==='finish-pregnancy'){
   if(!row.canFinishPregnancy)throw Error('Choose a pregnant pet with a complete unborn litter that is not already being delivered.');
   const now=world.getPettingGoalTime===undefined?world.nextUnixTime(null):world.getPettingGoalTime(actor);
   if(!Number.isInteger(now)||now< -0x80000000||now>0x7fffffff)throw Error('Pregnancy requires the native signed game clock.');
   info.field5bb98=(now-172800)|0;
   return `${row.name}'s existing pregnancy is now due. Resume the game outside the Nursery to begin the normal delivery.`;
  }
  throw Error('Unknown pet cheat action.');
 }
 return{snapshot,apply};
}
