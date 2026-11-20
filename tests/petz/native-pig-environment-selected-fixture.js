// SELECTED real-runtime native-body integration; not an ordinary behavioral trigger.
import {getNativeBreedVtableEvidence} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePetUpdateEnvironment} from '../../web/petz/native-pet-update-environment.js';
import {createNativePetEmotions} from '../../web/petz/native-pet-emotions.js';
const check=(ok,message)=>{if(!ok)throw Error(message);};
export function exercise(R,G){
 check(R.debugOptions.status().paused,'Public Debug pause required');check(!G.__pigSelectedDone,'Selected fixture runs once');G.__pigSelectedDone=true;
 const {world,heap,manager}=R.owners,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),area=world.global66a820;
 check(text(area.field32a)==='Back Yard','Real Back Yard required');
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&getNativeBreedVtableEvidence(a.execution.field0)?.name==='Pig.dog'&&a.execution.field3b64===area&&!(a.execution.field39a8&0x200));check(actor,'Adopted Pig required');
 const s=actor.execution,links=createNativeReferenceLink(world),emotions=createNativePetEmotions(actor,world),m=s.field3d54;
 const traits=heap.readPointer(s.field4b64.field5bb84,4),tv=createNativeHeapRecordViews(heap,traits);
 const rows=[tv.record(2*32,32),tv.record(3*32,32)],traitBefore=rows.map(r=>({field4:r.field4,field14:r.field14}));
 const saved=Object.fromEntries(['field3d04','field3b6c','flag4914','field4c04','field3ce8'].map(k=>[k,s[k]])),subjectBefore=s.field3ee4,rng=world.nextRandom;
 const result={id:s.field3694&65535,name:text(s.field4b64.field5bbb4.field8),selected:['state9','traits2/3','positive emotion seed','RNG return0 without advancing shared RNG','timer gate','base environment flags'],cases:[]};
 try{for(const kind of[4,6])for(const cursor of[false,true]){
  const [seedIndex,eventIndex]=Array.from({length:30},(_,i)=>i).filter(i=>m.field4[i].field4===-1);check(eventIndex!==undefined,'Two empty emotion slots required');
  const seed=m.field4[seedIndex],seedBefore={field4:seed.field4,field2c:seed.field2c},subject=cursor?world.global66a338:world.global66ab54;
  check(!Array.from({length:30},(_,i)=>m.field4[i]).some(t=>t.field4===kind&&t.field8.fieldc===subject&&t.field18.fieldc===subject),'No preexisting selected emotion');
  const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,12])views.pointers.add(o);const probe=constructNativeSpriteReference(views.record(0,16));links.assign(probe,subject);
  const ring=()=>{const out=[];for(let p=probe.field4;p!==probe;p=p.field4){check(out.length<10000,'Bounded reference ring');check(p.field4.field8===p,'Reciprocal reference ring');out.push(p);}return out;};
  let event=null;const before=ring();
  try{
   s.field3d04=9;s.field3b6c=0;s.flag4914=0;s.field3ce8=0;s.field4c04=0xffffffff;
   rows[0].field4=kind===4?70:50;rows[0].field14=0;rows[1].field4=20;rows[1].field14=0;
   seed.field4=kind-1;seed.field2c=10000;links.assign(s.field3ed8,cursor?null:subject);
   const selectedRing=ring(),stack=heap.stackDiagnostics();let draws=0;world.nextRandom=()=>{draws++;return 0;};
   createNativePetUpdateEnvironment(world).handleMiscEnvironment(actor);
   event=m.field4[eventIndex];check(event.field4===kind&&event.field2c===55,'Real manager retained selected token');check(event.field8.fieldc===subject&&event.field18.fieldc===subject,'Both real retained references');
   const after=ring(),extra=after.filter(p=>!selectedRing.includes(p));check(extra.length===2&&extra.includes(event.field8)&&extra.includes(event.field18),'Only manager copies remain, no temporary references');
   check(JSON.stringify(heap.stackDiagnostics())===JSON.stringify(stack),'Native temporary stack released');check(draws===1,'Exactly one selected chance draw');
   result.cases.push({kind,cursor,draws,retainedReferences:extra.length,stackBefore:stack,stackAfter:heap.stackDiagnostics(),completed:true});
  }finally{
   world.nextRandom=rng;if(event?.field4===kind)emotions.clearEmotion(m,eventIndex);Object.assign(seed,seedBefore);links.assign(s.field3ed8,subjectBefore);
   const after=ring();check(after.length===before.length&&after.every(p=>before.includes(p)),'Selected references restored');links.destroy(probe,0);heap.releaseStackStorage(raw);
  }
 }}finally{world.nextRandom=rng;Object.assign(s,saved);rows.forEach((r,i)=>Object.assign(r,traitBefore[i]));links.assign(s.field3ed8,subjectBefore);}
 result.stack=heap.stackDiagnostics();check(result.stack.frames===0,'No fixture stack retained');return result;
}
