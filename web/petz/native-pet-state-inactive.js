import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,destroyNativeReferenceArray} from './native-reference-link.js';
import {createNativeWorldAdmissionPrelude,NATIVE_ADMISSION_PRELUDE_PREDICATE} from './native-world-admission-prelude.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
import {createNativeDoorOpening} from './native-door-opening.js';

// StateInactive505320..505fff. The dispatcher owns the initial vector and
// first Case-reference check. This continuation starts at50539c and retires
// that vector before any entrance behavior. Reference vectors retain peers.
export function createNativePetStateInactive(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,native=e=>Number.isInteger(e?.nativeCode);
 const fail=n=>{throw Error(`Native inactive state requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals'),global=n=>world[n]===undefined?fail(n):world[n];
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),frames=createNativeWorldFrameOutput(world),prelude=createNativeWorldAdmissionPrelude(world);
 const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return prelude.predicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}}));
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeInactiveStateVirtual!==undefined)return call('invokeNativeInactiveStateVirtual',actor,table,slot,...args);
  if(slot===0x420)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
  if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
  if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x3b0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
 }
 function* continueStateTask(actor,enter,exit,initialAllocation){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');
  const bytes=call('getNativeInactiveStateStackBytes',actor,56);if(!(bytes instanceof Uint8Array)||bytes.length!==56)fail('56 automatic bytes');
  const raw=heap.registerStackStorage(bytes),s=actor.execution,views=createNativeHeapRecordViews(heap,raw),view=(offset,size,pointers=[])=>{for(let n=offset;n<offset+size;n+=4)views.pointers.delete(n);for(const n of pointers)views.pointers.add(offset+n);return views.record(offset,size);};
  const event=view(8,4);event.field0=0;let candidate=null,linkedEntrance=false;const active=[];
  const alloc=()=>{const p=call('allocateNativePetConstruction',1);if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native inactive allocation failure'),{nativeCode:e.code});};
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  const push=fn=>{const owner={fn,live:true};active.push(owner);return owner;},retire=owner=>{owner.live=false;owner.fn();};
  const v=(slot,...a)=>invoke(actor,s.field0,slot,...a),percent=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
  const nameIs=text=>{const name=global('global66a820').field32a;if(world.compareNativeAdmissionAreaNames!==undefined)return call('compareNativeAdmissionAreaNames',name,text)===0;if(typeof name==='string')return name.split('\0')[0]===text;const b=nativeRuntimeMemoryFor(name)?.bytes(name)??name;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('Area ANSI name');const n=b.indexOf(0);return n===text.length&&b.subarray(0,n).every((x,i)=>x===text.charCodeAt(i));};
  function caseTarget(){const ref=refs.caseReference(view(40,16,[0,4,8,12])),target=ref.fieldc;links.destroy(ref,0);return target;}
  function select(offset,existing,firstChecked=false){
   const vector=view(offset,12,[0]);vector.field8=0;vector.field0=null;vector.field4=0;vector.field0=existing===undefined?alloc():existing;
   const owner=push(()=>{free(vector.field0);vector.field0=null;});
   if(!firstChecked&&nil(caseTarget())){retire(owner);return null;}
   const ref=refs.caseReference(view(40,16,[0,4,8,12]));let blocked;
   try{blocked=ref.fieldc.execution.field3c60===2&&!nameIs('Adoption Center');}catch(e){if(native(e))links.destroy(ref,0);throw e;}
   links.destroy(ref,0);if(blocked){retire(owner);return null;}
   const filter=view(40,16,[0,4,8]);frames.constructPredicate(filter,0);filter.field0=NATIVE_ADMISSION_PRELUDE_PREDICATE;
   const filterOwner=push(()=>frames.destroyPredicate(filter)),found=query.query(global('global66a820'),vector,filter,2)>0;retire(filterOwner);
   let selected=null;if(found){const count=vector.field4,index=(randomSample(()=>call('nextRandom'))>>2)%count;selected=heap.readPointer(vector.field0,index*4);}
   retire(owner);return selected;
  }
  function registry(id){const count=global('global66a860'),raw=global('global66a85c'),h=nativeRuntimeMemoryFor(raw);if(!Number.isInteger(count)||!h)fail('live actor registry');for(let i=0;i<count;i++){const peer=h.readPointer(raw,i*4);if((peer.execution.field3694&65535)===(id&65535))return h.readPointer(raw,i*4);}return null;}
  function requiredPeer(id){const peer=registry(id);if(nil(peer))fail(`original inactive peer ID ${id} (native path dereferences null)`);return peer;}
  const addToDoor=door=>{if(world.addNativeInactivePetToDoor!==undefined)return call('addNativeInactivePetToDoor',door,actor,0);if(!door.execution.flag3c94)return 0;createNativeSceneMembership(world).moveToArea(world.global66a810,actor,door.execution.field3430,-1);return 1;}; // Door4e79e0 -> Host4c1c60 -> Oberon4cdf00
  function peers(offset){const vector=view(offset,12,[0]);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=alloc();const owner=push(()=>{const raw=vector.field0,count=vector.field4,views=createNativeHeapRecordViews(heap,raw),rows=[];for(let i=0;i<count;i++){for(const n of[0,4,8,12])views.pointers.add(i*16+n);rows.push(heap.resolvePointer(heap.token(views.record(i*16,16))));}destroyNativeReferenceArray(rows,0,count,world);free(vector.field0);});return{vector,owner};}
  const rect=door=>({get field0(){return door.execution.field3c68;},get field4(){return door.execution.field3c6c;},get field8(){return door.execution.field3c70;},get fieldc(){return door.execution.field3c74;}});
  const mid=(a,b)=>{const sum=(a+b)|0;return ((sum-(sum>>31))|0)>>1;};
  function clip(state,r,configure){if(configure){state.flag32a0=1;state.field32a4=-32000;state.field32b8=0;}state.field32a8=r.field0;state.field32b0=r.field8;state.field32ac=r.field4;state.field32b4=r.fieldc;}
  function queue(table,ball,x,y){const model=invoke(actor,table,0xe8,ball);invoke(actor,table,0x90,0x40000039,0,2000,0x4000003a,0,0,0x40000004,model,x,y,0x40000063);}
  function* bodyTask(){
   candidate=select(28,initialAllocation,true);if(nil(candidate))return;
   if(low(enter))s.field4b68=0;if(low(exit))return;s.field4b68=(s.field4b68+1)|0;
   if(s.field4b68===2){const door=select(12);if(!nil(door))addToDoor(door);}
   const dependent=s.field4900;
   if(dependent!==-1){const peer=requiredPeer(dependent);if(!peer.execution.flag4918){linkedEntrance=true;const door=select(12);if(!nil(door))addToDoor(door);}else if(!requiredPeer(dependent).execution.flag4917){requiredPeer(dependent).execution.flag4917=1;s.flag4917=0;}}
   else if(!s.flag4918){linkedEntrance=true;const door=select(12);if(!nil(door))addToDoor(door);}
   if(!s.flag4917){
    s.flag3e0c=1;const retained=peers(40),vector=retained.vector;
    if(low(v(0x420,vector,-1))){const raw=vector.field0;for(let i=0;i<vector.field4;i++){const target=heap.readPointer(raw,i*16+12),id=s.field4900;if(id!==-1&&registry(id)!==target&&[14,15,16,13].includes(target.execution.field3d04)){s.flag4918=0;retire(retained.owner);return;}}}
    if(!linkedEntrance&&s.field4900!==-1)s.flag4918=1;s.flag4917=1;
    let entering=Boolean(candidate.execution.flag3c66);
    if(!shell().field30){const nested=peers(12);entering=low(v(0x420,nested.vector,-1));retire(nested.owner);}
    else if(!shell().field274)entering=entering&&Boolean(s.flag490e);
    else if(!(entering&&s.flag490e)){
     entering=false;if(s.flag490e){const info=s.field4b64;if(v(0x72c,actor,7)<info.field1c){const threshold=shell().field368>=1800?75:95;entering=percent()<threshold;}}
     if(!entering&&s.flag490e){const info=s.field4b64;if(v(0x72c,actor,7)>=info.field1c)entering=percent()<75;}
    }
    s.field3b6c=50;s.flag4b88=Number(!entering);const r=rect(candidate);clip(s,r,true);
    if(s.field4900!==-1)clip(requiredPeer(s.field4900).execution,r,true);
    createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,64);
    const y=mid(r.fieldc,r.field4),x=mid(r.field8,r.field0);v(0x38,view(12,8),(x+50)|0,(y-20)|0);v(0x84,2,5);v(0xbc);
    if(s.flag4b88&&!linkedEntrance){const left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc,mode=shell().field274;queue(s.field0,7,(left+(mode===0?40:10))|0,(bottom-10)|0);}
    else{const y=mid(r.fieldc,r.field4),x=mid(r.field8,r.field0);queue(s.field0,10,x,(y+5)|0);}
    const y2=mid(r.fieldc,r.field4),x2=mid(r.field8,r.field0),table=s.field0;s.field4b70=x2;s.field4b74=y2;invoke(actor,table,0xdc,1,actor,0,2500,0);v(0x3b0);v(0x8b8,linkedEntrance?137:393);retire(retained.owner);
   }
   const r=rect(candidate),x=mid(r.field8,r.field0),y=mid(r.fieldc,r.field4);
   if(x!==s.field4b70||y!==s.field4b74){const point=view(0,8);v(0x318,point,actor);const dx=(x-s.field4b70)|0,dy=(y-s.field4b74)|0,newX=(point.field0+dx)|0,newY=(point.field4+dy)|0;point.field0=newX;point.field4=newY;v(0x38,view(12,8),newX,newY);clip(s,r,false);s.field4b70=mid(r.field8,r.field0);s.field4b74=mid(r.fieldc,r.field4);}
   if(low(v(0x4a0,event)))return;
   if(s.flag4b88&&(s.field3068&8)&&!linkedEntrance){if(world.openNativeDoor4e7ce0!==undefined)call('openNativeDoor4e7ce0',candidate,1,1);else createNativeDoorOpening(world).open(candidate,1,1);}
   if(event.field0&1){if(linkedEntrance)v(0x8b8,137);else (yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(s.flag4b88?16:15)));}
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));heap.releaseStackStorage(raw);}catch(e){if(native(e)){for(let i=active.length-1;i>=0;i--)if(active[i].live)retire(active[i]);heap.releaseStackStorage(raw);}throw e;}
 }
 const continueState=(...args)=>runNativeSynchronousTask(continueStateTask(...args));
 return{continueState,continueStateTask,invoke};
}
