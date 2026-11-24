import {createNaturalProbe} from './observer.mjs';
import {getNativeBreedVtableEvidence} from '/petz/native-breed-startup-values.js';
import {getNativeGoalRegistry} from '/petz/native-behavior-registry.js';
// name: the built sow's (the check passes the name its build gave her).
export function begin(R,name){
 if(globalThis.__pigSelectedEpisode||globalThis.__pigRootProbe)throw Error('Existing Pig observer');
 const{world,heap,manager}=R.owners,text=p=>String.fromCharCode(...heap.bytes(p)).split('\0')[0];
 const actors=manager.actors.slice(0,manager.actorCount).filter(a=>a&&getNativeBreedVtableEvidence(a.execution.field0)?.name==='Pig.dog'&&text(a.execution.field4b64.field5bbb4.field8)===name);
 if(actors.length!==1)throw Error('Exactly one built sow required');
 const actor=actors[0],allocation=heap.owner(actor),scene=world.global66a820,shell=world.getShlGlobals(),registry=getNativeGoalRegistry(world);
 const rows=Array.from({length:registry.field4},(_,i)=>registry.field0[i]).filter(d=>d?.field0?.rva===0x8e08&&d.field0.module===actor.execution.field0.module);if(rows.length!==1)throw Error('Exact Pig Rooting descriptor');
 const validResident=()=>{if(!manager.actors.slice(0,manager.actorCount).includes(actor)||heap.owner(actor)!==allocation)return false;const s=actor.execution;return world.global66a820===scene&&s.field3b58?.fieldc===scene&&!(s.flag1c8&255)&&!(s.flag3e0c&255)&&![13,14,15,16].includes(s.field3d04);};
 if(!validResident())throw Error('Stable original Pig resident required');
 const p=createNaturalProbe({actor,heap,shell,manager:actor.execution.field3d50,goalId:rows[0].field20,validResident});
 globalThis.__pigSelectedEpisode=p;globalThis.__pigRootProbe=p;globalThis.__pigNaturalRooting=p;
 return{startTick:shell.field368,goalId:rows[0].field20,petId:actor.execution.field3694&65535,existingGoals:actor.execution.field3d50.field14.map(g=>g.field4)};
}
export function snapshot(){return globalThis.__pigNaturalRooting?.snapshot()??null;}
export function remove(){delete globalThis.__pigNaturalRooting;delete globalThis.__pigSelectedEpisode;delete globalThis.__pigRootProbe;}

export function status(){return globalThis.__pigNaturalRooting?.status()??null;}
