import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseStateActive} from './native-mouse-state-active.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativeMouseNavigationGeometry} from './native-mouse-navigation-geometry.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {nativeSignedRound} from './color-state.js';
import {normalizePetzAngle} from './motion.js';

// Entire embedded Mouse state3,52be40..52c563. Steering sums avoidance and
// attraction in signed DWORD coordinates before updating the heading Fudger.
// Startup52ac90 copies the exact2pi literal5bf3a8 to66b298.
export function createNativeMouseStateNavigation(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse navigation state requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Mouse navigation state requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a;
 function invoke(a,t,slot,...args){
  if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',a,t,slot,...args);
  if(slot===0x28)return createNativeFramePointVirtuals(world).invoke(a,t,slot);
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x490)return createNativeMouseNavigationGeometry(world).steer(a,...args);
   if(slot===0x498)return createNativeMouseNavigationGeometry(world).arrived(a,...args);
   if(slot===0x348)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
  }
  return createNativeMouseStateActive(world).invoke(a,t,slot,...args);
 }
 function execute(actor,enter,leave){
  const s=state(actor),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseNavigationStateStackBytes',actor,44);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==44)throw Error('Native Mouse navigation state requires shared actor and44 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),locals=views.record(0,16),delta=views.record(8,8);
  const links=createNativeReferenceLink(world),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),shell=()=>call('getShlGlobals'),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
  let vector=null,head=null,stage=-1;
  const trait=(index,slot,...args)=>{const backing=heap.readPointer(actor,0x3d4c),tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(index*44);const row=tv.record(index*44,44);return createNativePetBiorhythmUpdate(world).traitVirtual(row,row.field0,slot,...args);};
  const pop=()=>world.popNativeMouseNavigationScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeMouseNavigationScript',actor);
  const change=id=>createNativeMouseStateActivation(world).change(actor,id);
  const outer=id=>{const m=s.field3d48;return createNativeMouseStateMachine(world).invoke(m,m.field0,0x20,id);};
  const edge=(sh,i)=>{const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,0x2ac+i*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const r=sh.field2ac;return typeof r==='object'?(r[['field0','field4','field8','fieldc'][i]]??r[['left','top','right','bottom'][i]]):sh['field'+(0x2ac+i*4).toString(16)];};
  const overlaps=(sh,r)=>edge(sh,0)<r.right&&edge(sh,1)<r.bottom&&edge(sh,2)>r.left&&edge(sh,3)>r.top;
  function run(){
   locals.field0=s.field31f8;if(low(enter))s.field3d68=0;if(low(leave))return;
   locals.field4=pop();let weight,action=30;
   const ordinary=()=>{weight=trait(3,0xc);action=trait(0,0xc)<=25?19:1;};
   if(s.flag3d5c)weight=100;
   else{
    let reselect=nil(s.field3d7c);
    if(!reselect&&shell().field368%20===0){const target=v(0x4a4),current=s.field3d7c;if(current!==target&&low(v(0x364,current)))reselect=true;}
    if(reselect){links.assign(s.field3d70,v(0x49c));ordinary();}
    else{
     const target=v(0x4a4),current=s.field3d7c;
     if(current===target){
      weight=trait(1,0xc);const host=v(0x4a4);
      if(!nil(host)){const screen=shell(),r=invoke(host,state(host).field0,0x28);if(!overlaps(screen,r)){const ownScreen=shell(),own=v(0x28);if(!overlaps(ownScreen,own)){v(0x84,1,5);outer(1);return;}}}
     }else if(invoke(current,state(current).field0,0x18c,7)===7){weight=v(0x4b0,2,100,0);action=1;}
     else ordinary();
    }
   }
   const avoidanceLength=trait(1,0xc)<<1;if(weight<25)weight=25;
   delta.field0=0;delta.field4=0;views.pointers.add(16);vector=views.record(16,12);vector.field0=null;vector.field4=0;vector.field8=0;
   vector.field0=call('allocateNativePetConstruction',1);
   if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse navigation vector allocation failed'),{nativeCode:e.code});}
   heap.bytes(vector.field0).fill(0);stage=0;
   for(const offset of[28,32,36])views.pointers.add(offset);head=views.record(28,16);head.field8=head;head.field4=head;head.field0=NATIVE_PET_SCENE_PREDICATE;head.fieldc=0;stage=1;
   createNativeSceneCandidateQuery(world).query(world.global66a820,vector,head,0);
   // The head helper owns its base-link unwind; the caller retains the vector.
   stage=0;createNativeReferenceHeadDestruction(world).destroy(head);
   let avoiding=false;
   for(let i=0;i<vector.field4;i++){
    let backing=vector.field0,table=s.field0,entry=heap.pointerWords(backing)[i];
    if(low(invoke(actor,table,0x484,entry))){backing=vector.field0;table=s.field0;entry=heap.pointerWords(backing)[i];avoiding=true;invoke(actor,table,0x490,delta,entry,2,avoidanceLength);}
   }
   let captured=s.field0;if(low(invoke(actor,captured,0x484,cursor()))){captured=s.field0;avoiding=true;invoke(actor,captured,0x490,delta,cursor(),2,avoidanceLength);}
   let attract=true;if(avoiding){captured=s.field0;const threshold=invoke(actor,captured,0x4b0,1,100,0);attract=low(invoke(actor,captured,0x2b8,threshold));}
   if(attract){const target=s.field3d7c,table=s.field0;invoke(actor,table,0x490,delta,target,1,weight);}
   let heading=locals.field0;if(delta.field0!==0||delta.field4!==0){const tau=world.global66b298===undefined?6.283185307179586:world.global66b298;heading=normalizePetzAngle(nativeSignedRound(Math.atan2(delta.field4,delta.field0)*256/tau)-64);}
   createNativeFudgerControls(actor,world).setAimTarget(0x1e0,heading);
   if(!(locals.field4&1))return;
   if(s.field3d68>30&&action!==30){if(!s.flag3d5c&&low(v(0x4b4,3))){links.assign(s.field3d70,v(0x49c));change(5);}else{links.assign(s.field3d70,v(0x4a4));change(3);}return;}
   if(low(v(0x2b8,50))&&v(0x94,0)===0)v(0xb8,21,-1,1,0,-1);
   const target=s.field3d7c,table=s.field0;
   if(low(invoke(actor,table,0x498,target))){const host=v(0x4a4),current=s.field3d7c;if(current===host){if(shell().field274===0)trait(1,0x10,100);v(0x84,1,5);outer(1);return;}if(!avoiding&&!low(v(0x348,current))){change(4);return;}}
   else if(!s.flag3d5c){const host=v(0x4a4);if(s.field3d7c!==host&&low(v(0x2b8,5))){change(5);return;}}
   v(0xac,action,-1,0);s.field3d68=(s.field3d68+1)|0;trait(0,0x18,1);pop();v(0x4a8);
  }
  try{run();stage=-1;if(vector){const backing=vector.field0;if(!nil(backing))call('freeNativePetConstruction',backing);}heap.releaseStackStorage(raw);}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1){stage=0;createNativeReferenceHeadDestruction(world).destroy(head);}if(stage===0){const backing=vector.field0;if(!nil(backing)){call('freeNativePetConstruction',backing);vector.field0=null;}}heap.releaseStackStorage(raw);}throw error;}
 }
 return{execute,invoke};
}
