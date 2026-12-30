import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateSnagHanging} from './native-pet-state-snag-hanging.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetEmotions,constructNativeParameterizedEmotionToken} from './native-pet-emotions.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativeDeviceControl} from './native-device-control.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativeDoorSelection} from './native-door-selection.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';

// State9 (held by the player or carried by a pet) descriptor5be168, execute
// 507f90..508e82. Entered from the pet update input phase (4d2860) when the
// cursor grabs the pet; +3ee4 is the holder (null while the cursor holds it).
// Pet+3e4 4b78c0 (within 75 of a Door) and Pet+75c 5756d0 (+414(self,3)==100)
// are implemented here. The original wraps the newborn comparison in a temporary
// 5b6400 owner link that is unlinked before any other call; only its target
// identity is observable, so the comparison reads the target directly.
export function createNativePetState9(world){
 const fail=n=>{throw Error(`Native held state requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,roll=()=>draw()%100,pick3=(a,b,c)=>[a,b,c][draw()%3];
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const shell=()=>call('getShell'),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const word=(o,n)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o['field'+n.toString(16)];const b=h.bytes(o,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const byte=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.bytes(o,n,1)[0]:Number(o['flag'+n.toString(16)]??0)&255;};
 const snag=createNativePetStateSnagHanging(world);
 const half=n=>((n-(n>>31))|0)>>1;
 function nearDoor(a){
  const door=world.selectNativeDoor4b79f0===undefined?createNativeDoorSelection(world).select():call('selectNativeDoor4b79f0');if(nil(door))return 0;
  const caseDoor=world.global66ab54?.execution?.field3dc4;
  if(!nil(caseDoor)&&door===caseDoor&&(((a.execution.field39a8&0x200)!==0)||world.nativeAdoptionRehome?.isVisitor?.(a)||world.getShell?.()?.field274===0||world.getShlGlobals?.()?.field274===0))return 0;
  const p=v(a,0x318,{},a),d=door.execution,cx=half((d.field3c68+d.field3c70)|0),cy=half((d.field3c6c+d.field3c74)|0);
  return Number(nativeRoundedPointDistance({x:p.field0,y:p.field4},{x:cx,y:cy})<75);
 }
 const fullOfEnergy=a=>Number(v(a,0x414,a,3)===100); //5756d0
 function invoke(a,t,slot,...args){
  if(world.invokeNativeState9Virtual!==undefined)return call('invokeNativeState9Virtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x3e4)return nearDoor(a);
   if(slot===0x75c)return fullOfEnergy(a);
   if(slot===0xb4)return createNativeLayeredActions(a,world).resetLayeredAction(...args);
   if(slot===0xd8)return createNativeReferenceLink(world).assign(a.execution.field3368,nil(args[0])?null:args[0]); //420cb0
   if([0x2e8,0x310,0x3a0,0x3ac,0x3bc,0x3c4].includes(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,value] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,value);return;} //4b7590
   if(slot===0x3d0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(a,world).map(...args);
   if(slot===0x414)return createNativeTraitMapping(a,world).value(args[1],args[0]);
   if(slot===0x47c)return createNativePetGoalPause(world).child(a,t,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(a,a,t,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(a,t,slot,...args);
  }
  return snag.invoke(a,t,slot,...args);
 }
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function* completeTask(a,phase){
  const m=a.execution.field3d50;
  if(world.invokeNativeState9ManagerVirtual!==undefined)return (yield* resolveNativeTaskResultTask(call('invokeNativeState9ManagerVirtual',a,m,m.field0,0x5c,phase)));
  if(world.callNativePetManagerVirtual===undefined)return (yield* createNativePetEndFloorPlay(world).managerVirtualTask(a,m,m.field0,0x5c,phase)); //51bb30
  return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,phase)));
 }
 const managerOff=a=>{const m=a.execution.field3d50;if(world.invokeNativeState9ManagerVirtual!==undefined)return call('invokeNativeState9ManagerVirtual',a,m,m.field0,0x2c,0);if(world.callNativePetManagerVirtual===undefined)return createNativePetEndFloorPlay(world).managerVirtual(a,m,m.field0,0x2c,0);return call('callNativePetManagerVirtual',m,0x2c,0);};
 const rate=(controller,value)=>world.setNativeState9DeviceRate===undefined?createNativeDeviceControl(world).setRate(controller,value):call('setNativeState9DeviceRate',controller,value);
 const command7=controller=>world.commandNativeState9Device7===undefined?createNativeDeviceControl(world).command7(controller):call('commandNativeState9Device7',controller);
 const diameter=(a,ball)=>{const s=a.execution,resource=s.field3080;return world.getNativeState9BallDiameter===undefined?(Math.imul((word(resource,0x9218+Math.imul(ball,4))+word(resource,0x188+Math.imul(ball,4)))|0,s.field31f4)>>8):call('getNativeState9BallDiameter',a,resource,0x31b8,ball);};
 // The +3694 id search over the shared pet list 66a85c/66a860.
 function petById(id){const storage=world.global66a85c??[],list=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage,count=world.global66a860??list.length;for(let i=0;i<count;i++){const p=list[i];if(p&&((p.execution.field3694<<16)>>16)===id)return p;}return null;}
 // Whether a does not carry pet at +3ef4. The pet tested is the newborn whose id a mother holds at +4900 (GetDependentID 4d32a0).
 const notCarrying=(a,pet)=>{const t=a.execution.field3ef4;return (nil(pet)?null:pet)!==(nil(t)?null:t);};
 function addCursorEmotion(a,id){
  const s=a.execution,heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(0x50)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);
  for(let n=0;n<0x50;n+=4)views.pointers.add(n);
  let first=null,second=null,token=null;
  try{
   first=constructNativeSpriteReference(views.record(0,16));links.assign(first,cursor());
   second=constructNativeSpriteReference(views.record(16,16));links.assign(second,cursor());
   const output=views.record(0x20,0x30);for(const offset of[0x28,0x38])views.embed(output,offset===0x28?'field8':'field18',views.record(offset,16));
   token=world.constructNativeState9Emotion4ff140===undefined?constructNativeParameterizedEmotionToken(world,output,id,90,first,second):call('constructNativeState9Emotion4ff140',a,output,id,90,first,second);first=null;second=null;
   const manager=s.field3d54;
   if(world.invokeNativeState9ManagerVirtual!==undefined)call('invokeNativeState9ManagerVirtual',a,manager,manager.field0,0x14,token);else createNativePetEmotions(a,world).addEmotion(manager,token);
   token.field0={address:0x5b87c8};token.field18.field0={address:0x5b57ec};links.destroy(token.field18,0);links.destroy(token.field8,0);token=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(token){links.destroy(token.field18,0);links.destroy(token.field8,0);}if(second)links.destroy(second,0);if(first)links.destroy(first,0);heap.releaseStackStorage(raw);}throw error;}
 }
 function* executeTask(input,enter,exit){
  const a=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=a.execution;
  const size=diameter(a,v(a,0xe8,2));
  const held=!nil(s.field3ee4),full=v(a,0x414,a,7)===100;
  const fudgers=createNativeFudgerControls(a,world);
  if(low(enter)){
   managerOff(a);s.field492c=0;shell().field2c8=a;createNativeReferenceLink(world).assign(s.field3b7c,null);
   s.flag3ea0=Number(!full);s.field3b8c=-1;s.flag4b6c=0;s.flag4911=0;s.field3e80=0;s.flag4a7c=0;
   v(a,0x84,2,5);v(a,0xbc);v(a,0xd8,0);
   if(!held){s.flag4b89=1;call('resetNativeAlpoInputCursor',world.global663238,0,0);call('setNativeAlpoInputCursor',world.global663238,1);rate(shell().field2cc,Math.fround(.8));}
   else s.flag4b89=0;
   if(!nil(s.field330c)&&s.field3310!==v(a,0xe8,3))v(a,0x3a0,50,666);
   if(!nil(s.field3ef4)){
    const id=(s.field4900<<16)>>16;
    if(id===-1)v(a,0x3a0,-1,666);
    else if(notCarrying(a,petById(id)))v(a,0x3a0,-1,666);
   }
   if(low(v(a,0x358,a)))world.addNativeState9ToCurrent4cdec0===undefined?createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1):call('addNativeState9ToCurrent4cdec0',world.global66a810,a,-1);
   v(a,0xb4,0);createNativeEnchantedBoxDestruction(world).stopMine(a);
   if(low(v(a,0x310))&&shell().field30!==0&&((s.field4900<<16)>>16)===-1){v(a,0x3bc);v(a,0x8b8,0x80);if(full)v(a,0x820,0x13);s.field3e80=100;}
   else if(low(v(a,0x47c))){if(held&&s.field3ee4.execution.field3310!==v(a,0xe8,3))v(a,0x8b8,0x75);else v(a,0x8b8,0x77);}
   else v(a,0x8b8,shell().field30!==0?0x73:0x255);
   const who=held?s.field3ee4:cursor();v(a,0x90,0x40000010,(who.execution.field3694<<16)>>16,0x40000063);
   s.flag214=0;v(a,0x3ac);s.field4b68=0;s.flag4b88=0;s.field4b8c=0;
  }
  if(low(exit)){
   v(a,0x600);
   if(!held){call('setNativeAlpoInputCursor',world.global663238,0);rate(shell().field2cc,Math.fround(1));command7(shell().field2cc);}
   //Machine +c (48fe80) returns the next state, +3d08.
   if(s.field3d08!==10){fudgers.setDriftTarget(0x1e0,0);s.flag214=1;const setup=createNativeFudgerSetup(a,world);setup.resetStackFudger(0x350);setup.resetStackFudger(0x298);}
   createNativeReferenceLink(world).assign(s.field3358,null);v(a,0x220,0,0);return;
  }
  const forcedDrop=byte(a,0x490c)!==0;
  if(forcedDrop||!held&&!low(shell().flag2d0)){
   // The generic grabbed update centers the body on the cursor first. Preserve
   // the scruff-held position on release, as on every preceding held frame.
   if(!forcedDrop)follow(a,false,size);
   v(a,0x84,2,5);v(a,0xbc);return (yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(10)));
  }
  let spun=false;
  if(held){s.flag214=0;fudgers.setAimTarget(0x1e0,normalizePetzAngle((v(a,0x374,s.field3ee4)+0x40)|0));}
  else if(low(v(a,0x3e4))){s.flag214=0;fudgers.setAimTarget(0x1e0,v(a,0x374,a)<=0?-0x80:0x80);s.flag4b6c=0;spun=true;}
  else if(!low(s.flag4b6c)){const value=roll()<50?rand2(-3,-1):rand2(1,3);fudgers.setDriftTarget(0x1e0,value);s.flag4b6c=1;}
  const status={field0:0};if(low(v(a,0x4a0,status)))return;
  if(status.field0&1){
   yield* completed(a,held,full,spun);
   s.flag4911=0;s.field4b68=(s.field4b68+1)|0;
  }
  follow(a,held,size);
 }
 // 508534..508d51: one completed held/carried script.
 function* completed(a,held,full,spun){
  const s=a.execution;
  let annoyed;if(v(a,0x2e8,6)>50)annoyed=true;else{const chance=v(a,0x410,3,25,0);annoyed=!(roll()>=chance||low(v(a,0x75c)));}
  const restless=v(a,0x2e8,4)>50;
  let calm=false;if(v(a,0x414,a,2)>=50)calm=roll()<90;
  if(full)s.field3e80=roll()<65?100:65;
  if(shell().field30===0){v(a,0x8b8,0x256);return;}
  const id=(s.field4900<<16)>>16;
  if(id!==-1){
   const newborn=petById(id);
   if(notCarrying(a,newborn)){
    const other=petById(id),p=v(a,0x318,{},other),q=v(a,0x318,{},a);
    if(nativeRoundedPointDistance({x:q.field0,y:q.field4},{x:p.field0,y:p.field4})>((s.field3e04<<1)|0)){
     v(a,0x820,0x15);v(a,0x8b8,0x79);
     if(s.field4b68>=1){v(a,0x84,2,5);s.field4b90=1;v(a,0xbc);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(10));}
     return;
    }
   }
  }
  const finish=action=>{v(a,0x8b8,action);s.field4b8c=0;};
  if(held){const action=low(v(a,0x47c))&&s.field3ee4.execution.field3310!==v(a,0xe8,3)?0xa7:0x75;v(a,0x3bc);finish(action);return;}
  if(low(v(a,0x47c))){v(a,0x3bc);v(a,0x8b8,0x75);return;}
  //5088d6..508a2f: 90% fuss while annoyed, calm past ten or spun; else 75% when restless.
  let fuss;
  if(annoyed||calm&&s.field4b68>10||spun){
   if(roll()<90&&s.field3e80===0){
    if(annoyed){v(a,0x3c4);const x=v(a,0x18c,1)===1?0x2e:0x39;v(a,0x820,pick3(0x16,x,0x20));finish(0x78);return;}
    if(roll()<50){v(a,0x3c8);v(a,0x820,0x15);}finish(0x78);return;
   }
   fuss=annoyed?false:spun&&s.field4b68>4?true:restless;
  }else fuss=restless;
  if(fuss&&roll()<75&&s.field3e80===0){v(a,0x3c8);const x=v(a,0x18c,1)===1?0x30:0x36;v(a,0x820,pick3(0x19,7,x));finish(0x78);return;}
  // 508a34
  if(!low(s.flag4911)){
   const settle=calm||s.field4b68>10?roll()<75&&s.field3e80===0:false;
   if(!settle){
    s.field4b8c=(s.field4b8c+1)|0;
    if(s.field4b8c===5){const trait=world.getNativeState9AgeTrait===undefined?ageTrait(a):call('getNativeState9AgeTrait',a),limit=Math.trunc((100-trait)/3)|0;if(roll()<limit){s.field3e80=Math.min((s.field3e80+50)|0,100);s.field4b8c=0;}}
    if(s.field3e80===100){v(a,0x3bc);v(a,0x3ac);v(a,0x8b8,0x81);if(roll()<20)v(a,0x820,0x13);else if(roll()<20)v(a,0x820,0x14);else if(roll()<10){v(a,0x3d0);s.field3e80=0;}return;}
    if(s.field3e80>=50){v(a,0x3d0);v(a,0x8b8,0x7c);return;}
    v(a,0x8b8,0x74);return;
   }
   if(roll()<30)v(a,0x820,0x15);
  }else{
   const chance=v(a,0x410,3,100,0),mode=roll()<chance&&!low(v(a,0x75c))?6:4;
   addCursorEmotion(a,mode);v(a,0x820,pick3(0x16,0x18,0x15));
  }
  v(a,0x3c8);v(a,0x8b8,0x7b);s.field4b8c=0;s.field3e80=0;return;
 }
 function ageTrait(a){const trait=nativePetzInfoTraits(a.execution.field4b64.field9b0.field0)[8],table=trait.field0;return table?.address===0x5a95bc?trait.field4:call('invokeNativeState9TraitVirtual',trait,table,0xc);}
 // 508d65..508e48: keep the held ball 2 under the cursor or the holder's ball.
 function follow(a,held,size){
  const s=a.execution,p=v(a,0xf8,{},v(a,0xe8,2)),px=p.field0,py=p.field4,rect=v(a,0x328,{},a);
  let x,dy;
  if(!held){const first=shell(),second=shell();x=first.field2f8;dy=((second.field2fc+half(size))|0)-py|0;}
  else{const q=v(a,0xf8,{},invoke(s.field3ee4,s.field3ee4.execution.field0,0xe8,3)),adj=v(a,0x18c,1)===0?half(size):0;x=q.field0;dy=(((adj-py)|0)+q.field4)|0;}
  const dx=(x-px)|0,out={field0:(rect.field0+dx)|0,field4:(rect.field4+dy)|0,field8:(rect.field8+dx)|0,fieldc:(rect.fieldc+dy)|0};
  v(a,0x2c,out);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,nearDoor,fullOfEnergy};
}
