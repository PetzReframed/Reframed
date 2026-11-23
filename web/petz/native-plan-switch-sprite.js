import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePlanRunAround} from './native-plan-run-around.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
// Plan97 switchSprite/table5bf058. Complete56c210..56c643; byte map56c674
// routes phases36..64 into the twelve-entry table56c644. Its own descriptor
// supplies +c (56c7a0, run point) and +10 (56c6a0, Stick/Bone toy from
// \Resource\Toyz via native-toy-spawn attached to the mouth; Stick is unrecovered).
// Pet+6d8 reuses runAround's 4f4dc0 body; +3b0 the state virtuals.
export function createNativePlanSwitchSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native switchSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native switchSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){const heap=nativeRuntimeMemoryFor(value);if(heap){const b=heap.bytes(value,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]|0;return value['field'+offset.toString(16)]|0;}
 const view=()=>{const s=shell();return [0x2ac,0x2b0,0x2b4,0x2b8].map(o=>shellField(s,o));};
 // 490730 MinDiffAngle: signed shortest byte-angle step from a to b.
 function minDiffAngle(a,b){let r=b;if(b<a)r=((((((a-b)|0)+0xff)>>>8)<<8)+b)|0;r=(r-a)|0;if(r>0x80)r=(r-0x100)|0;return r;}
 // Pet+980 5816f0: off-view point beside the half of the Shell view the pet is in.
 function offView(a,out){const s=a.execution,point=owner(a,s.field0,0x318,{},a),[left,,right]=view(),half=Math.trunc(((right-left)|0)/2)|0;out.field4=point.field4;out.field0=point.field0<((left+half)|0)?(left-Math.imul(s.field3e04,2))|0:(right+Math.imul(s.field3e04,2))|0;}
 // Descriptor+c 56c7a0: run point at a quarter-width inset, chosen by heading.
 function runPoint(a,out){
  const s=a.execution,quarter=Math.trunc(s.field3e04/4)|0,[left0,,right0]=view();
  if(((right0-left0)|0)<Math.imul(s.field3e04,3))return 0;
  const point=owner(a,s.field0,0x318,{},a),x=point.field0;let y=point.field4;const rawY=y;
  const leftX=(view()[0]+quarter)|0,rightX=(view()[2]-quarter)|0,heading=owner(a,s.field0,0x374,a);
  if(y<((view()[1]+s.field3e08)|0))y=(view()[1]+s.field3e08)|0;
  if(rawY>((view()[3]-s.field3e08)|0))y=(view()[3]-s.field3e08)|0;
  if(Math.abs(minDiffAngle(heading,0x40))<5){out.field0=leftX;out.field4=y;return 1;}
  if(Math.abs(minDiffAngle(heading,-0x40))<5){out.field0=rightX;out.field4=y;return 1;}
  let toLeft=Math.fround(1000),toRight=Math.fround(1000);
  const dl=(x-leftX)|0;if(dl>0)toLeft=Math.fround(Math.abs(minDiffAngle(heading,0x40))/dl);
  const dr=(rightX-x)|0;if(dr>0)toRight=Math.abs(minDiffAngle(heading,-0x40))/dr;
  if(toLeft<toRight){if(toLeft<0.4){out.field0=leftX;out.field4=y;return 1;}return 0;}
  if(toRight<0.4){out.field0=rightX;out.field4=y;return 1;}return 0;
 }
 function descriptorVirtual(descriptor,slot,...args){
  if(world.invokeNativeSwitchSpriteDescriptorVirtual!==undefined)return call('invokeNativeSwitchSpriteDescriptorVirtual',descriptor,slot,...args);
  if(slot===0xc){const [input,out]=args,actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);return runPoint(actor,out);}
  if(slot===0x10)return spawnToy(descriptor,...args);
  return call('invokeUnknownNativeSwitchSpriteDescriptorVirtual',descriptor,slot,...args);
 }
 // Descriptor+10 56c6a0: sprintf("%s%s%s") Stick (+18 == 29) or Bone, spawn it, InitToy(1,0),
 // delete an adjective8 100 toy, add it to the current area, then Pet+394 attaches it to
 // mouth ball +e8(3) through the captured Pet table before the toy's own +274(pet).
 function spawnToy(descriptor,input){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  const spawner=createNativeToySpawn(world),toy=spawner.spawn('\\Resource\\Toyz\\'+(descriptor.field18===0x1d?'Stick':'Bone')+'.toy');
  if(nil(toy))return null;
  const t=(slot,...args)=>spawner.toyVirtual(toy,toy.execution.field0,slot,...args);
  t(0x2d8,1,0);if(t(0x18c,8)===100){t(0,1);return 0;}
  world.addNativeSpawnedToyToCurrent4cdec0===undefined?createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1):call('addNativeSpawnedToyToCurrent4cdec0',world.global66a810,toy,-1);
  const table=actor.execution.field0,pet=(slot,...args)=>{if(world.invokeNativeSwitchSpritePlanVirtual===undefined&&known(table)){if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);}return owner(actor,table,slot,...args);};
  pet(0x394,toy,pet(0xe8,3),0,-1,0,1,0);t(0x274,actor);
  return toy;
 }
 // Phase 48 deletes the toy the pet ran off with through that toy's own +6c(1) (56c51d..56c538): AlpoSprite 4a85e0 in
 // every class but the pets (4d3cd0) and Sprite_Spra/Sprite_Danc (499cc0), which the actor removal routes
 // (tests/petz/test_native_held_sprite_drawing.py). Crash report RF-FECCA378: no route here stopped the game.
 function deleteHeld(a,t,flag){const removal=createNativeActorRemoval(world),kind=nativeFamilyRoomToyKind(t);return kind==='spra'||kind==='danc'?removal.invoke(a,t,0x6c,flag):removal.removeAlpo(a,flag);}
 function owner(a,t,slot,...args){if(world.invokeNativeSwitchSpritePlanVirtual!==undefined)return call('invokeNativeSwitchSpritePlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x980){const [input,out]=args;return offView(known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),out);}if(known(t)&&slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(known(t)&&slot===0x6d8)return createNativePlanRunAround(world).ownerVirtual(a,t,slot,...args);if(slot===0x6c&&!known(t)&&isNativeFrameActorTable(t))return deleteHeld(a,t,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSwitchSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSwitchSpritePlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x980)return owner(a,t,slot,...args);if(known(t)&&slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(known(t)&&slot===0x6d8)return yield* resolveNativeTaskResultTask(createNativePlanRunAround(world).ownerVirtualTask(a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan,descriptor){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSwitchSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSwitchSpritePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){plan.field34=1;[plan.field90,plan.field94,plan.field98,plan.field9c]=view();yield* m(0x68,plan,36);return;}
  function* approach(){v(0x740);const table=s.field0;s.flag3d71=0;yield* ownerTask(actor,table,0x6b4,plan.field70,plan.field74);}
  function* heldCheck(){if(v(0x33c,plan.field14)===actor)return true;yield* m(0x58);return false;}
  const phase=plan.field38,index=(phase-36)>>>0,handler=index<=28?[0,1,11,11,2,1,11,11,3,4,11,11,5,11,11,11,6,1,7,11,8,11,11,11,9,11,11,11,10][index]:11;
  switch(handler){
   case 0:{const point={get field0(){return plan.field70;},set field0(x){plan.field70=x;},get field4(){return plan.field74;},set field4(y){plan.field74=y;}};if(!low(descriptorVirtual(descriptor,0xc,input,point))){yield* m(0x58);return;}yield* approach();break;}
   case 1:if(!(yield* heldCheck()))return;break;
   case 2:yield* ownerTask(actor,s.field0,0x6d8,0x5c2,0,plan.field14,plan.field24);break;
   case 3:{plan.field58=0;const point={get field0(){return plan.field78;},set field0(x){plan.field78=x;},get field4(){return plan.field7c;},set field4(y){plan.field7c=y;}};v(0x980,input,point);v(0x740);const table=s.field0;s.flag3d71=0;if((randomSample(()=>call('nextRandom'))>>2)%100<50)s.field3d84=7;yield* ownerTask(actor,table,0x6b4,plan.field78,plan.field7c);break;}
   case 4:{const [left,top,right,bottom]=view(),rect=v(0x28),visible=left<rect.field8&&top<rect.fieldc&&right>rect.field0&&bottom>rect.field4;
    if(!visible){const old=plan.field58;plan.field58=(old+1)|0;if(old>28){yield* m(0x68,plan,48);return;}}
    if(!(yield* heldCheck()))return;break;}
   case 5:{
    const held=s.field330c;v(0x3a0,-1,0x29a);const toy=descriptorVirtual(descriptor,0x10,actor);
    if(nil(toy)){yield* m(0x68,plan,64);return;}
    links.assign(plan.field8,toy);const goal=yield* m(0xc);links.assign(goal.field8,toy);
    if(!nil(held)&&owner(held,held.execution.field0,0x18c,4)!==100)owner(held,held.execution.field0,0x6c,1);
    yield* approach();break;
   }
   case 6:yield* ownerTask(actor,s.field0,0x6d8,0x5c2,0,plan.field14,plan.field24);v(0x3b0);break;
   case 7:if((randomSample(()=>call('nextRandom'))>>2)%100<50){yield* m(0x68,plan,60);return;}break;
   case 8:yield* ownerTask(actor,s.field0,0x678,0x4e,0);break;
   case 9:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 10:yield* m(0x58);return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){const [left,top,right,bottom]=view();if(plan.field90!==left||plan.field94!==top||plan.field98!==right||plan.field9c!==bottom){yield* m(0x58);return;}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,descriptorVirtual,minDiffAngle};
}
