import {createNativePetCasePosition} from '../../web/petz/native-pet-case-position.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {nativeBallScreenPoint} from '../../web/petz/eyelids.js';
// Explicit selected-goal integration fixture. Never a public/natural-goal claim.
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {isNativeHoleTable,createNativeSpriteHole} from '../../web/petz/native-sprite-hole.js';

export function observe(R,id){
 const {world,manager}=R.owners,area=world.global66a820;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 const actor=all.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 const s=actor?.execution,g=s?.field3d50.field14[0],p=g?.field40;
 const rect=a=>a?[a.field140,a.field144,a.field148,a.field14c]:null;
 const target=p?.field24?.execution;
 return {tick:world.getShlGlobals().field368,id,inArea:s?.field3b64===area,
  goal:g?.field4,plan:p?.field4,phase:p?.field38,status:p?.field34,attempts:p?.field40,
  requestedAction:s?.field4b30,pendingScript:s?.field302c,currentScript:s?.field3030,
  state:s?.field3d04,rect:rect(s),target:target?{id:target.field3694&65535,rect:rect(target)}:null,
  generatedPoint:p?[p.field70,p.field74]:null,
  dock:s?{desired:[s.field3cc4,s.field3cc8],predictedFoot:[s.field4b70,s.field4b74],tolerance:s.field3c70,ball:s.field3cb0,targetBall:s.field3c7c}:null,
  holes:all.filter(a=>isNativeHoleTable(a.execution.field0)&&a.execution.field3b64===area)
   .map(a=>({id:a.execution.field3694&65535,depth:a.execution.field3ae4,rect:rect(a.execution)}))};
}

export function selectOnce(R,G,id,targetId=null){
 if(!R.debugOptions.status().paused)throw Error('Selected dig requires public Debug pause');
 if(G.__yardSelectedSetup)throw Error('Only one selected dig insertion is permitted');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 if(text(area.field32a)!=='Back Yard'||world.global66ab54.execution.field3c60!==0)throw Error('Public Back Yard and closed Case required');
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 if(!actor||actor.execution.field3b64!==area||(actor.execution.field39a8&0x200))throw Error('Adopted selected pet must be in Back Yard');
 const holes=observe(R,id).holes;
 if(targetId===null&&holes.length)throw Error('Selected scenario requires no preexisting Hole');
 const target=targetId===null?null:manager.actors.slice(0,manager.actorCount).find(a=>a&&isNativeHoleTable(a.execution.field0)&&a.execution.field3b64===area&&(a.execution.field3694&65535)===targetId);
 if(targetId!==null&&!target)throw Error('Selected restored target must be the canonical current-area Hole');
 const registry=getNativeGoalRegistry(world),dig=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be290);
 if(dig===undefined)throw Error('Original GoalDigUpSprite registry entry required');
 // Mark before allocation: even a failed insertion must never be retried.
 G.__yardSelectedSetup={id,dig,tick:world.getShlGlobals().field368,insertions:1,targetId};
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world);
 const raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0);
 createNativeGoalTokens(actor,world).constructGoal(goal);
 try{
  goal.field4=dig;goal.field38=100;goal.field28=0;goal.field2c=0;goal.field30=-1;
  links.assign(goal.field8,world.global66acf8);
  // Original DigUpFilter supplied-target branch moves its first target to second.
  if(target)links.assign(goal.field18,target);
  createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);
 }finally{notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);}
 if(actor.execution.field3d50.field14[0].field4!==dig)throw Error('Selected goal did not become top goal');
 // This closure retains only the existing runtime and numeric ID, no actor/view.
 G.__yardSelectedObserve=()=>observe(R,id);
 G.__yardSelectedTrace=[];
 G.__yardSelectedRecord=()=>{const rows=G.__yardSelectedTrace,tick=world.getShlGlobals().field368;if(rows.length<2000&&rows.at(-1)?.tick!==tick)rows.push(observe(R,id));};
 return {...G.__yardSelectedSetup,paused:R.debugOptions.status().paused};
}

// Deterministic integration setup, not native random target selection. The original
// Area+100 concrete MakeHoleHere route owns construction, initialization and registration.
export function selectControlledOnce(R,G,id){
 if(!R.debugOptions.status().paused||G.__yardSelectedSetup)throw Error('Controlled Hole setup requires first public pause');
 if(observe(R,id).holes.length)throw Error('Controlled setup requires no preexisting Hole');
 const area=R.owners.world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 if(text(area.field32a)!=='Back Yard')throw Error('Controlled target requires Back Yard');
 const point=[150,400],nativePoint={field0:point[0],field4:point[1]},world=R.owners.world;
 const floor=createNativePetRestoredAdmission(world).floor(area,area.field0,nativePoint);
 const surface=createNativeAlpoEventSound(world).areaVirtual(area,area.field0,0xb4,nativePoint);
 if(floor>point[1]||![1,2,11].includes(surface))throw Error('Fixed controlled point is not valid native digging ground: '+JSON.stringify({point,floor,surface}));
 const hole=createNativeSpriteHole(world).makeHoleHere(area,nativePoint);
 if(!hole||!isNativeHoleTable(hole.execution.field0))throw Error('Original MakeHoleHere did not construct canonical Hole');
 const targetId=hole.execution.field3694&65535,compatibility=setupState(R,id,targetId);
 if(compatibility.pet.caseSide!==compatibility.target.caseSide)throw Error('Controlled pet and Hole must share native Case support classification');
 return {...selectOnce(R,G,id,targetId),controlledFactoryPoint:point,controlledFloor:floor,controlledSurface:surface,compatibility};
}

export function setupState(R,id,targetId=null){
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const actors=manager.actors.slice(0,manager.actorCount),pet=actors.find(a=>a&&(a.execution.field3694&65535)===id);
 const k=world.global66ab54,ks=k.execution,s=pet.execution;
 const rect=a=>[a.field140,a.field144,a.field148,a.field14c];
 const handle=new DataView(heap.bytes(k,0x3bb0,16).slice().buffer);
 const target=targetId===null?null:actors.find(a=>a&&(a.execution.field3694&65535)===targetId);
 const cases=createNativePetCasePosition(world),floor=p=>createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:p[0],field4:p[1]});
 const center=[Math.trunc((s.field140+s.field148)/2),Math.trunc((s.field144+s.field14c)/2)];
 return {tick:world.getShlGlobals().field368,case:{rect:rect(ks),handle:[0,4,8,12].map(i=>handle.getInt32(i,true)),held:ks.field3c38===world.global66a338},
 pet:{id,state:s.field3d04,rect:rect(s),center,held:s.field3c38===world.global66a338,inArea:s.field3b64===area,caseSide:cases.test(pet,pet,1),floor:floor(center)},
 target:target?{id:targetId,rect:rect(target.execution),caseSide:cases.test(pet,target,1)}:null,
 digPointFloor:floor([150,400])};
}

// Original right-button input accepts any visible ball inside the mapped neck's
// focus rectangle (4d2860), even when another ball hides the neck itself.
// This locates real mouse input only; it does not force grab/state/pose fields.
export function liftPoint(R,id){
 const {world,manager,windows}=R.owners;
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id);
 if(!actor)return {missing:true};
 const s=actor.execution,contact=createNativePettingContact(actor,world),ball=contact.getModelBall(2);
 const frame=world.getPettingCartesianPose(actor,s.field3080,0x31b8),p=frame.field544.points[ball];
 const center=nativeBallScreenPoint({x:p[0],y:p[1]},{x:frame.field0,y:frame.field2},{x:s.field140,y:s.field144});
 const numerator=Math.imul(s.field31cc,150),denominator=s.field4b64.field12d10;
 if(denominator===0||(numerator===-2147483648&&denominator===-1))throw Error('Invalid native lift size division');
 const extent=Math.trunc(numerator/denominator),half=Math.trunc(extent/2);
 const left=(center.x-half)|0,top=(center.y-half)|0,focus=[left,top,(left+extent)|0,(top+extent)|0];
 const client=windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect();
 const limits=[Math.max(0,s.field140,focus[0]),Math.max(0,s.field144,focus[1]),Math.min(client.clientWidth,s.field148,focus[2]),Math.min(client.clientHeight,s.field14c,focus[3])];
 let best=null;
 const consider=(x,y)=>{
  if(x<limits[0]||y<limits[1]||x>=limits[2]||y>=limits[3])return;
  const picked=contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y});
  if(picked<0)return;
  const distance=(x-center.x)**2+(y-center.y)**2;
  if(!best||distance<best.distance)best={x,y,picked,distance};
 };
 consider(center.x,center.y);
 if(!best)for(let y=limits[1];y<limits[3];y+=2)for(let x=limits[0];x<limits[2];x+=2)consider(x,y);
 const details={ball,focus,tick:world.getShlGlobals().field368};
 if(!best)return {missing:true,...details};
 return {...details,native:[best.x,best.y],picked:best.picked,x:box.left+best.x*box.width/client.clientWidth,y:box.top+best.y*box.height/client.clientHeight};
}
