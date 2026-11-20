import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE,destroyNativeReferenceArray} from './native-reference-link.js';
import {createNativeWorldAdmissionPrelude,NATIVE_ADMISSION_PRELUDE_PREDICATE} from './native-world-admission-prelude.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeDoorOpening} from './native-door-opening.js';
import {randomSample} from './goal-selection.js';

import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeScriptSpriteScreensaver} from './native-script-sprite-screensaver.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';

//StateExitPetDoor15, full5060a0..506b2f. Door and peer queries remain live.
export function createNativePetStateExitDoor(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,hasPeer=id=>(id&65535)!==65535;
 const fail=n=>{throw Error(`Native exit-door state requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals');
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),frames=createNativeWorldFrameOutput(world),prelude=createNativeWorldAdmissionPrelude(world);
 const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return prelude.predicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}}));
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeExitDoorStateVirtual!==undefined)return call('invokeNativeExitDoorStateVirtual',actor,table,slot,...args);
  if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
  if(slot===0x420)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
  if(slot===0x3b0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x3a4)return createNativeScriptSpriteScreensaver(world).invoke(actor,table,slot,...args);
  if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
  return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
 }
 function* executeTask(actor,enter,exit){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared Pet receiver');const bytes=call('getNativeExitDoorStateStackBytes',actor,72);if(!(bytes instanceof Uint8Array)||bytes.length!==72)fail('72 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,active=[];
  const view=(at,size,pointers=[])=>{for(let n=at;n<at+size;n+=4)views.pointers.delete(n);for(const n of pointers)views.pointers.add(at+n);return views.record(at,size);};
  const push=fn=>{const owner={fn,live:true};active.push(owner);return owner;},retire=owner=>{owner.live=false;owner.fn();},free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args),random=()=>randomSample(()=>call('nextRandom'))>>2,percent=()=>random()%100,event=bit=>(s.field3068&(1<<bit))!==0;
  const result=view(0,4);
  function vector(at,references=false){const r=view(at,12,[0]);r.field0=null;r.field4=0;r.field8=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native exit vector allocation failed'),{nativeCode:e.code});}heap.bytes(p).fill(0);r.field0=p;return{r,owner:push(()=>{if(references){const backing=r.field0,count=r.field4;for(let i=0;i<count;i++){const rv=createNativeHeapRecordViews(heap,backing);for(const o of[0,4,8,12])rv.pointers.add(i*16+o);const projected=rv.record(i*16,16),record=heap.resolvePointer(heap.token(projected));if(record!==projected)for(const o of[0,4,8,12])Object.defineProperty(record,'field'+o.toString(16),{configurable:true,enumerable:true,get:()=>heap.readPointer(backing,i*16+o),set:value=>heap.writePointer(backing,i*16+o,value)});destroyNativeReferenceArray([record],0,1,world);}}free(r.field0);})};}
  function reference(at){const r=view(at,16,[0,4,8,12]);r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;return{r,owner:push(()=>links.destroy(r,0))};}
  function retireReference(r,owner,splice=false){owner.live=false;if(!splice){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(r.field4!==r)links.detach(r);}else if(r.field4!==r){r.field4.field8=r.field8;r.field8.field4=r.field4;}}
  function capturedRandom(){const fn=world.nextRandom;if(typeof fn!=='function')fail('nextRandom');return()=>randomSample(()=>fn.call(world))>>2;}
  function caseTarget(check){const r=refs.caseReference(view(52,16,[0,4,8,12])),owner=push(()=>links.destroy(r,0)),value=check(r.fieldc);retire(owner);return value;}
  function nameIs(text){const name=global('global66a820').field32a;if(world.compareNativeAdmissionAreaNames!==undefined)return call('compareNativeAdmissionAreaNames',name,text)===0;if(typeof name==='string')return name.split('\0')[0]===text;const b=nativeRuntimeMemoryFor(name)?.bytes(name)??name;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('Area ANSI name');const n=b.indexOf(0);return n===text.length&&b.subarray(0,n).every((x,i)=>x===text.charCodeAt(i));}
  function selectDoor(){const {r,owner}=vector(24);if(caseTarget(nil)||caseTarget(c=>c.execution.field3c60===2&&!nameIs('Adoption Center'))){retire(owner);return null;}
   const filter=view(52,16,[0,4,8]);frames.constructPredicate(filter,0);filter.field0=NATIVE_ADMISSION_PRELUDE_PREDICATE;const filterOwner=push(()=>frames.destroyPredicate(filter)),count=query.query(global('global66a820'),r,filter,2);retire(filterOwner);if(count<=0){retire(owner);return null;}
   const divisor=r.field4,index=random()%divisor,door=heap.readPointer(r.field0,index*4);retire(owner);return door;
  }
  function notify(peer){invoke(peer,peer.execution.field0,0x790,46,global('global66acf8'),actor);}
  function selectedPeer(at,visit,splice=false){const {r,owner}=reference(at),found=low(v(0x424,r,-1));visit(found,r.fieldc);retireReference(r,owner,splice);}
  function banner(){const index=random()%2?17:16,owner=global('global66a240'),backing=heap.readPointer(owner,0x3650),from=heap.bytes(backing,index*576,576),to=heap.bytes(global('global647d28'),0,576),a=new DataView(from.buffer,from.byteOffset,576),b=new DataView(to.buffer,to.byteOffset,576);for(let i=0;i<576;i+=4)b.setUint32(i,a.getUint32(i,true),true);}
  const middle=(a,b)=>{const sum=(a+b)|0;return ((sum-(sum>>31))|0)>>1;};
  function entry(door){const d=door.execution;s.flag4b6c=0;s.field4b70=middle(d.field3c68,d.field3c70);s.field4b74=middle(d.field3c6c,d.field3c74);
   if(shell().field30===0)s.flag4b89=1;else if(shell().field274===0)s.flag4b89=0;else s.flag4b89=Number(s.flag490e!==0&&d.flag3c66===0);
   if(shell().field2c8===actor)shell().field2c8=null;
   else if(hasPeer(s.field4900)){const count=global('global66a860'),backing=global('global66a85c');let peer=null;for(let i=0;i<count;i++){const p=heap.readPointer(backing,i*4);if((p.execution.field3694&65535)===(s.field4900&65535)){peer=heap.readPointer(backing,i*4);break;}}if(shell().field2c8===peer)shell().field2c8=null;}
   if(shell().field30===0){selectedPeer(52,(found,peer)=>{links.assign(s.field4b20,found?peer:null);v(0x8b8,609);const target=s.field4b2c;if(!nil(target))notify(target);});}
   else{const info=s.field4b64,high=v(0x72c,actor,7)>=info.field1c;v(0x8b8,high?135:136);selectedPeer(8,(found,peer)=>{if(found)notify(peer);if(high)banner();});}
   s.flag4b8a=0;
  }
  function* state16Task(door,open){if(open){if(world.openNativeDoor4e7ce0!==undefined)call('openNativeDoor4e7ce0',door,1,1);else createNativeDoorOpening(world).open(door,1,1);}v(0x84,1,5);(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(16)));}
  function* normalTask(door){const d=door.execution,closed=d.field3c60===0,open=d.flag3c66,{r,owner}=reference(36);const other=low(v(0x424,r,-1))&&r.fieldc.execution.flag3e0c!==0;
   if(!s.flag4b6c){
    if((!s.flag4b89&&(!open||!closed))||other){(yield* resolveNativeTaskResultTask(state16Task(door,closed)));retireReference(r,owner);return;}
    if(s.flag4b89&&!closed){v(0x84,0,5);const peers=vector(8,true),chance=v(0x410,3,100,0);
     if(percent()>=chance&&(shell().field30!==0||!low(v(0x420,peers.r,-1)))){(yield* resolveNativeTaskResultTask(state16Task(door,false)));retire(peers.owner);retireReference(r,owner);return;}
     s.flag4b8a=1;retire(peers.owner);
    }
   }
   if(event(7)&&shell().field274!==0){const draw=capturedRandom(),index=draw()%100<75?draw()%4+16:draw()%8;invoke(door,d.field0,0x2a4,createNativeHeapRecordViews(heap,raw).record(52,20),index,0,100,0,0);} //5067a2: the 20-byte handle fills frame+34..+48; this frame's views keep the earlier 16-byte record at +34
   if(event(5)){const target=s.field4b2c;if(target===global('global66a338'))v(0x3b0);else v(0xdc,1,target,0,2500,0);}
   if(event(4)&&s.field330c!==s.field4b1c)v(0xdc,1,s.field4b1c,0,2500,0);
   if(s.flag4b6c){const bounds=v(0x328,view(52,16),actor);if(!(bounds.field0<d.field3c70&&bounds.field4<d.field3c74&&bounds.field8>d.field3c68&&bounds.fieldc>d.field3c6c)){links.assign(s.field3b7c,null);s.field3b8c=-1;v(0x3a4);retireReference(r,owner,true);return;}}
   if(result.field0&1){
    const queue=()=>v(0x90,0x40000039,0,2000,0x4000003a,0,32,0x40000063);
    if(s.flag4b6c){queue();v(0x8b8,140);}
    else{const draw=capturedRandom();if(draw()%100>=60&&!s.flag4b8a){
     if(shell().field30===0){v(0x8b8,609);const target=s.field4b2c;if(!nil(target)){notify(target);v(0xdc,1,s.field4b2c,1,2500,0);}}
     else{const table=s.field0,info=s.field4b64,score=invoke(actor,table,0x72c,actor,7);invoke(actor,table,0x8b8,score<info.field1c?136:135);selectedPeer(52,(found,peer)=>{if(found)notify(peer);},true);}
    }else{s.flag4b6c=1;if(draw()%100>=25&&!s.flag4b8a&&shell().field30!==0)v(0x8b8,138);else{v(0x8b8,139);queue();v(0x8b8,140);}}}
    v(0x4a0,result);
   }
   retireReference(r,owner,true);
  }
  function* bodyTask(){const door=selectDoor();if(nil(door))return;if(low(enter))entry(door);if(low(exit)){s.field8=100;return;}s.field8=86;if(low(v(0x4a0,result)))return;if(event(5)&&!nil(s.field4b2c))v(0xdc,1,s.field4b2c,1,2500,0);(yield* resolveNativeTaskResultTask(normalTask(door)));}
  try{(yield* resolveNativeTaskResultTask(bodyTask()));heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=active.length-1;i>=0;i--)if(active[i].live)retire(active[i]);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
