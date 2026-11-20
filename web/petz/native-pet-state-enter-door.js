import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeWorldAdmissionPrelude,NATIVE_ADMISSION_PRELUDE_PREDICATE} from './native-world-admission-prelude.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeDoorOpening} from './native-door-opening.js';
import {createNativeScriptAttachmentCore} from './native-script-attachment-core.js';
import {createNativePettingCleanup,createNativeGoalTokens} from './native-petting-cleanup.js';
import {randomSample} from './goal-selection.js';
import {createNativeWarningMessage} from './native-warning-message.js';

//StateEnterPetDoor16, complete506bd0..5074fb. Selects a live Door on every
// invocation, then owns entrance clipping, reparenting and goal resumption.
export function createNativePetStateEnterDoor(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,hasPeer=id=>(id&65535)!==65535;
 const fail=n=>{throw Error(`Native enter-door state requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals');
 //WarningMessageWithShutoff 401b40 inside DoWM_TIMER stores its texts and queues shell request 7; nothing waits here.
 const deferred=task=>{const step=task.next();if(!step.done)fail('the DoWM_TIMER deferral of the second-mother warning');return step.value;};
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),frames=createNativeWorldFrameOutput(world),prelude=createNativeWorldAdmissionPrelude(world);
 const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return prelude.predicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}}));
 function invoke(actor,slot,...args){const table=actor.execution.field0;
  if(world.invokeNativeEnterDoorStateVirtual!==undefined)return call('invokeNativeEnterDoorStateVirtual',actor,table,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0xfc)return createNativeScriptAttachmentCore(world).invoke(actor,table,slot,...args);
  return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
 }
 function* managerVirtualTask(manager,slot,...args){
  if(world.callNativePetManagerVirtual!==undefined||manager.field0?.address!==0x5bf1ec)return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,slot,...args));
  const cleanup=createNativePettingCleanup(manager.field10,world);
  if(slot===0x14)return yield* cleanup.updateGoalsTask(manager);
  if(slot===0x24)return cleanup.deleteGoal(manager,...args,managerVirtual);
  if(slot===0x20)return cleanup.copyGoal(manager,...args);
  if(slot===0x1c)return createNativeGoalTokens(manager.field10,world).initializeGoal(manager.field14[args[0]]);
  if(slot===0x28){if(manager.field10.execution.field3ce4!==0)return call('printPettingGoals',manager.field10,manager);return;}
  if(slot===0x5c){manager.field14[0].field74=args[0];return yield* managerVirtualTask(manager,0x14);}
  if(slot===0x2c){const value=Number(args[0])&255;if(value===manager.flag20)return;manager.flag20=value;if(!value)return;
   const current=manager.field14[0];if(current.flag138){yield* managerVirtualTask(manager,0x24,0,1);return yield* managerVirtualTask(manager,0x14);}if(current.field4!==-1)return yield* managerVirtualTask(manager,0x5c,2);return;
  }
  return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,slot,...args));
 }
 const managerVirtual=(...args)=>runNativeSynchronousTask(managerVirtualTask(...args));
 function* executeTask(actor,enter,exit){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared Pet receiver');const bytes=call('getNativeEnterDoorStateStackBytes',actor,64);if(!(bytes instanceof Uint8Array)||bytes.length!==64)fail('64 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,active=[];
  const view=(at,size,pointers=[])=>{for(let n=at;n<at+size;n+=4)views.pointers.delete(n);for(const n of pointers)views.pointers.add(at+n);return views.record(at,size);};
  const push=fn=>{const owner={fn,live:true};active.push(owner);return owner;},retire=owner=>{owner.live=false;owner.fn();};
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  function vector(at){const v=view(at,12,[0]);v.field0=null;v.field4=0;v.field8=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native entrance allocation failed'),{nativeCode:e.code});}heap.bytes(p).fill(0);v.field0=p;return{v,owner:push(()=>free(v.field0))};}
  const event=view(60,4);event.field0=0;
  const v=(slot,...args)=>invoke(actor,slot,...args),percent=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
  function caseTarget(check){const ref=refs.caseReference(view(16,16,[0,4,8,12])),owner=push(()=>links.destroy(ref,0));const result=check(ref.fieldc);retire(owner);return result;}
  function nameIs(text){const name=global('global66a820').field32a;if(world.compareNativeAdmissionAreaNames!==undefined)return call('compareNativeAdmissionAreaNames',name,text)===0;if(typeof name==='string')return name.split('\0')[0]===text;const b=nativeRuntimeMemoryFor(name)?.bytes(name)??name;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('Area ANSI name');const n=b.indexOf(0);return n===text.length&&b.subarray(0,n).every((x,i)=>x===text.charCodeAt(i));}
  function enumerate(output,at,table,flags){const filter=view(at,16,[0,4,8]);frames.constructPredicate(filter,0);filter.field0=table;const owner=push(()=>frames.destroyPredicate(filter));const count=query.query(global('global66a820'),output,filter,flags);retire(owner);return count;}
  function selectDoor(){const {v,owner}=vector(32);if(caseTarget(nil)){retire(owner);return null;}if(caseTarget(target=>target.execution.field3c60===2&&!nameIs('Adoption Center'))){retire(owner);return null;}
   if(enumerate(v,16,NATIVE_ADMISSION_PRELUDE_PREDICATE,2)<=0){retire(owner);return null;}
   const count=v.field4,index=(randomSample(()=>call('nextRandom'))>>2)%count,door=heap.readPointer(v.field0,index*4);retire(owner);return door;
  }
  function peer(id){const count=global('global66a860'),source=global('global66a85c'),h=nativeRuntimeMemoryFor(source);if(!h)fail('shared actor registry');for(let i=0;i<count;i++){const p=h.readPointer(source,i*4);if((p.execution.field3694&65535)===(id&65535))return heap.readPointer(global('global66a85c'),i*4);}fail(`original dependent ID ${id} null-dereference path`);}
  const middle=(a,b)=>{const sum=(a+b)|0;return ((sum-(sum>>31))|0)>>1;};
  function clip(state,door){const d=door.execution;state.field32a8=d.field3c68;state.field32b0=d.field3c70;state.field32ac=d.field3c6c;state.field32b4=d.field3c74;}
  function banner(){const info=s.field4b64.field5bbb4;let index=0;if(!info.flag30){const count=s.field3654;index=(randomSample(()=>call('nextRandom'))>>2)%count;}const source=heap.bytes(s.field3650,index*576,576),target=heap.bytes(global('global647d28'),0,576),a=new DataView(source.buffer,source.byteOffset,576),b=new DataView(target.buffer,target.byteOffset,576);for(let i=0;i<576;i+=4)b.setUint32(i,a.getUint32(i,true),true);}
  function warning(){const {v,owner}=vector(16),identity=s.field3694&65535;enumerate(v,0,NATIVE_PET_SCENE_PREDICATE,0);const count=v.field4;for(let i=0;i<count;i++){const p=heap.readPointer(v.field0,i*4).execution;if(hasPeer(p.field4900)&&(p.field3694&65535)!==identity){const shutoff=heap.bytes(call('getNativeApplicationGlobals'),0x171,1);if(world.nativeApplicationMessage401b40!==undefined)call('nativeApplicationMessage401b40',0x3a,0x15a7,0x15a8,shutoff,0,0,0,0);else deferred(createNativeWarningMessage(world).warning(0x3a,0x15a7,0x15a8,shutoff,0,0,0,0));break;}}retire(owner);}
  function entryAction(){if(shell().field274===0){v(0x8b8,395);return;}const rect=v(0x28),left=rect.field0,top=rect.field4,right=rect.field8,bottom=rect.fieldc,height=(bottom-top)|0;
   if(height>130&&shell().field30){if(v(0x18c,1)===0&&v(0x72c,actor,0)>50&&percent()<50)v(0x8b8,394);else v(0x8b8,397);return;}
   if(v(0x72c,actor,0)>50&&percent()<50){v(0x8b8,394);return;}
   if(v(0x72c,actor,0)>20&&percent()<75)v(0x8b8,395);else v(0x8b8,396);
  }
  function entrance(door){s.flag4b6c=1;const d=door.execution,y=middle(d.field3c74,d.field3c6c),x=middle(d.field3c70,d.field3c68);s.flag32a0=1;s.field32b8=0;s.field4b70=x;s.field4b74=y;s.field32a4=-20;clip(s,door);
   if(hasPeer(s.field4900)){const p=peer(s.field4900).execution;p.flag32a0=1;p.field32a4=0;p.field32b8=-20;clip(p,door);}
   s.flag3e0c=0;if(world.addNativeEnterDoorPetToCurrent!==undefined)call('addNativeEnterDoorPetToCurrent',actor,-1);else createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);
   if(!nil(call('getNativeApplicationGlobals').field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);
   if(hasPeer(s.field4900)){const p=peer(s.field4900);p.execution.flag3e0c=0;const ball=v(0xe8,3),kind=invoke(p,0x18c,1),action=kind===0?36:54;v(0xfc,p,0,0,ball,action);if(world.moveNativeEnterDoorDependent!==undefined)call('moveNativeEnterDoorDependent',p,s.field3430,0);else createNativeSceneMembership(world).moveToArea(global('global66a810'),p,s.field3430,0);}
   const {v:peers,owner}=vector(16);enumerate(peers,0,NATIVE_PET_SCENE_PREDICATE,0);
   const info=s.field4b64;if(v(0x72c,actor,7)<info.field1c)v(0x790,0,global('global66acf8'),actor);
   for(let i=0;i<peers.field4;i++){const p=heap.readPointer(peers.field0,i*4);if(p!==actor)v(0x790,0,global('global66acf8'),p);}
   retire(owner);
  }
  function* body(){const door=selectDoor();if(nil(door))return;
   if(low(enter)){shell().field2c8=actor;s.flag490f=1;banner();if(hasPeer(s.field4900))warning();s.flag4b6c=0;s.field4b68=0;entryAction();}
   if(low(exit)){if(world.openNativeDoor4e7ce0!==undefined)call('openNativeDoor4e7ce0',door,0,1);else createNativeDoorOpening(world).open(door,0,1);links.assign(s.field3b7c,null);s.field3b8c=-1;s.flag32a0=0;if(hasPeer(s.field4900))peer(s.field4900).execution.flag32a0=0;return;}
   const old=s.field4b68;s.field4b68=(old+1)|0;if(old>5&&percent()<10)v(0x81c,0);
   if(low(v(0x4a0,event)))return;if(s.field3068&1)entrance(door);
   const d=door.execution,x=middle(d.field3c70,d.field3c68),y=middle(d.field3c74,d.field3c6c);
   if(s.flag4b6c&&(x!==s.field4b70||y!==s.field4b74)){const point=view(0,8);v(0x318,point,actor);const dx=(x-s.field4b70)|0,dy=(y-s.field4b74)|0,newX=(point.field0+dx)|0,newY=(point.field4+dy)|0;point.field0=newX;point.field4=newY;v(0x38,view(16,8),newX,newY);clip(s,door);s.field4b70=middle(d.field3c70,d.field3c68);s.field4b74=middle(d.field3c74,d.field3c6c);}
   if(event.field0&1)yield* managerVirtualTask(s.field3d50,0x2c,1);
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=active.length-1;i>=0;i--)if(active[i].live)retire(active[i]);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,managerVirtual,managerVirtualTask};
}
