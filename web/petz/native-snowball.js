import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {nativeFamilyRoomToyModuleSpeed} from './native-family-room-toy-construction.js';
import {runNativeSynchronousTask,runNativeTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSnowballGoal} from './native-snowball-goal.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';

// Snowballz.toy Sprite_SnwB_B1: growth while held, flight, collisions and splat.
// Goal descriptor/token/script bodies are supplied by native-snowball-goal.js.
export const NATIVE_SNOWBALL_SLOTS=Object.freeze([0x194,0x198,0x19c,0x1ec,0x200,0x2a8,0x2e0,0x2e4,0x2ec]);
const filmTables=new WeakMap(),nil=x=>x===null||x===0;
export function nativeSnowballFilmstripTables(module){if(module?.container!=='Toyz/Snowballz.toy')throw Error('Native Snowball requires original module.');if(!filmTables.has(module))filmTables.set(module,Object.freeze({root:Object.freeze({module,rva:0x485c}),texture:Object.freeze({module,rva:0x4838})}));return filmTables.get(module);}
export const isNativeSnowballFilmstripTable=table=>!!table?.module&&filmTables.get(table.module)?.root===table;
export function createNativeSnowball(world,dispatch,goalBodies){
 goalBodies??=createNativeSnowballGoal(world);
 const fail=n=>{throw Error(`Native Snowball requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 // Collision19c0 queries heterogeneous current-area actors, not just toys.
 // Keep the selected actor's live root on every call. Existing canonical
 // target helpers preserve class overrides; unknown tables still reach dispatch.
 const targetTypes=createNativeGoalTargetTypes(world);
 function targetCall(actor,slot,...args){
  const table=actor.execution.field0;
  if(isNativeFrameRectangleTable(table)){
   if(slot===0x188||slot===0x20||slot===0x10)return targetTypes.invoke(actor,table,slot,...args);
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16); //420c10
   if(slot===0x170)return actor.execution.flag3669; //420660
   if(slot===0x27c||slot===0x284){
    if(slot===0x27c){const own=nativeFamilyRoomToyModuleSpeed(table);if(own!==undefined)return own;} //Flowers100012b0, Surprise bubble10001230, Red Toy Car100012a0
    const b=nativeRuntimeMemoryFor(actor).bytes(actor,slot===0x27c?0x3bd0:0x3bd8,8);
    return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true); //420b50 /420b70
   }
  }
  return virtual(actor,table,slot,...args);
 }
 const random=()=>{const r=call('nextRandom');if(!Number.isInteger(r)||r<0||r>32767)fail('MSVCRT rand');return r>>2;};
 const selection=()=>world.selectNativeToyFilmstrip4351a0===undefined?playback.selectNamed:(...a)=>call('selectNativeToyFilmstrip4351a0',...a);
 const captureSelection=()=>{const fn=world.selectNativeToyFilmstrip4351a0;return fn===undefined?playback.selectNamed:(...a)=>{const r=fn.call(world,...a);if(r?.then)fail('synchronous PushGroup');return r;};};
 const reset=film=>use('resetNativeToyFilmstrip435b00',(f)=>playback.reset(f,0),film,0),select=(film,name)=>selection()(film,name);
 const complete=s=>{const q=s.field3c24.field114;return q.field90<=q.field98;},group=(s,a,b)=>s.flag3c94?a:b;
 const speed=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);},direction=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd8,true);};
 const setSpeed=(a,n)=>{const b=nativeRuntimeMemoryFor(a).bytes(a);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(0x3bd0,n,true);};
 const less=(x,n)=>Number.isNaN(x)||x<n; //x87 testAH1 treats unordered as below
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSnowballStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);try{const result=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function* frameTask(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSnowballStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);try{const result=yield* body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function allocate(heap,n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snowball allocation failed.'),{nativeCode:e.code});}
 function properties(actor,first,module=actor.execution.field0.module){return frame(actor,0x38,(heap,raw)=>{if(Number(first)&255){for(const[i,n]of[[2,51],[6,0],[7,14]])v(actor,0x190,i,n);const rand=world.nextRandom;if(typeof rand!=='function')fail('rand');for(const[i,lo,mod]of[[8,20,11],[9,15,11],[11,0,11],[23,20,6],[25,90,11],[26,0,11],[27,15,11],[10,40,11]]){const table=actor.execution.field0,r=rand.call(world);if(!Number.isInteger(r)||r<0||r>32767)fail('MSVCRT rand');virtual(actor,table,0x190,i,lo+((r>>2)%mod));}}
  if(!goalBodies)fail('complete Snowball goal registration');return goalBodies.register(actor,heap.bytes(raw,0xc,0x2c),module);
 });}
 function resources(actor,module=actor.execution.field0.module){return frame(actor,12,(heap,raw,views)=>{views.pointers.add(8);const s=actor.execution,p=allocate(heap,0x150);heap.writePointer(raw,8,p);let pending=true;try{const film=use('constructNativePetz5Filmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),p,s.field4),t=nativeSnowballFilmstripTables(module);film.field0=t.root;film.field8=t.texture;pending=false;s.field3c24=film;
   use('loadNativePetz5Filmstrip',(f,path)=>createNativeFilmstripLoading(world).load(f,path),film,'\\Art\\NewDownloads\\Toyz\\SnwB_B1\\SnwB_B1.spr');const index=frames.find(s.field3c24,'GrowingA');s.field3c24.field112=index;
   use('loadNativeStarterToySounds',(a,path)=>createNativeSoundStartup(a,world).load(path),actor,'\\Art\\NewDownloads\\Toyz\\SnwB_B1\\Sounds_SnwB_B1.txt');const member=s.field364c;
   use('loadNativeStarterToyBanner',(a,m,t,path,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,path,out),actor,member,member.field0,'\\Art\\NewDownloads\\Toyz\\SnwB_B1\\BEvent_SnwB_B1.txt',nativeActorRecordViews(heap,actor).record(0x3650,12));s.field3c98=0;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending)call('freeNativePetConstruction',heap.readPointer(raw,8));throw e;}
 });}
 function foley(actor,event,flavor){return frame(actor,0x30,(_h,_r,views)=>{if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);if(event!==0)v(actor,0x2ac);const table=actor.execution.field0,n=random()%2+(event===0?10:0);return virtual(actor,table,0x2a4,views.record(event===0?0x1c:8,20),n,0,100,0,0);});}
 function grabbed(actor){return createNativeToyPickup(world,virtual).pickup(actor,group(actor.execution,'GrabbedA','GrabbedB'));}
 function dropped(actor){const s=actor.execution;s.field3c98=2;createNativeToyPickup(world,virtual).baseRelease(actor);reset(s.field3c24);const small=s.flag3c94;s.field3c98=2;select(s.field3c24,small?'ThrowA':'ThrowB');}
 function removed(actor,host){const s=actor.execution,small=s.flag3c94;return createNativeToySceneMembership(world).removed(actor,host,small?'GrabbedA':'GrabbedB',small?'RestingA':'RestingB');}
 const floor=(actor,out)=>{v(actor,0x34,out);const area=world.global66a810.field4.fieldc;return use('getNativeSnowballFloor',(a,t,p)=>createNativePetRestoredAdmission(world).floor(a,t,p),area,area.field0,out);};
 function runClicks(actor,runAlpo){return frame(actor,0x1c,(_h,_raw,views)=>{const s=actor.execution;runAlpo(actor);if(s.field3c98!==1||nil(v(actor,0x21c))||!complete(s))return;s.field3c9c=(s.field3c9c+1)|0;const point=views.record(0x14,8),horizon=floor(actor,point),getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('GetShlGlobals');const current=getShell.call(world),previous=getShell.call(world),dx=(previous.field300-current.field2f8)|0,dy=(previous.field304-current.field2fc)|0,moving=Math.sqrt(dx*dx+dy*dy)>20,y=point.field4??point.y;
  if(moving&&y>horizon){const push=captureSelection();push(s.field3c24,'GrowingB');push(s.field3c24,'GrabbedB');s.flag3c94=0;v(actor,0x1f8);s.field3c98=4;return;}
  if(y<horizon||s.field3c9c>20||(Number(v(actor,0x2b8,50))&255))s.field3c98=4;
 });}
 //19c0: its vector borrows actors. Geometry is tested against original bytes;
 //module snapshot helper2a40 has the same query contract as41b990.
 function collision(actor){return frame(actor,0x50,(heap,raw,views)=>{for(const at of[0x14,0x34,0x40,0x44,0x48])views.pointers.add(at);heap.writePointer(raw,0x14,null);const vector=views.record(0x34,12),predicate=views.record(0x40,16),output=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;let stage=-1;
  try{vector.field0=allocate(heap,0);stage=0;output.constructPredicate(predicate,0);stage=1;const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});use('queryNativeSnowballCandidates',(scene,out,p,flags)=>createNativeSnowballGoal(adapter).query(scene,out,p,flags),world.global66a810.field4.fieldc,vector,predicate,8);stage=0;createNativeReferenceHeadDestruction(world).destroy(predicate);
   const own=v(actor,0x28),rect=createNativeHeapRecordViews(heap,raw).record(0x40,16);for(const key of['field0','field4','field8','fieldc'])rect[key]=own[key];
   const cosine=Math.cos(direction(actor));if(less(Math.abs(cosine),0.707)){stage=-1;if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}return null;}for(let i=0;i<vector.field4&&nil(heap.readPointer(raw,0x14));i++){
    const target=heap.readPointer(vector.field0,i*4),different=heap.token(target)!==heap.token(actor),left=rect.field0,top=rect.field4,overlap=r=>left<r.field8&&top<r.fieldc&&rect.field8>r.field0&&rect.fieldc>r.field4;
    const caseHit=(Number(targetCall(target,0x188))&65535)===201&&overlap(targetCall(target,0x28));
    const toyHit=(Number(targetCall(target,0x20))&255)&&(Number(targetCall(target,0x170))&255)&&targetCall(target,0x18c,25)<70&&targetCall(target,0x18c,8)>40&&overlap(targetCall(target,0x28));
    let petHit=false;if(Number(targetCall(target,0x10))&255){const point=v(actor,0x34,views.record(0x2c,8)),r=targetCall(target,0x28),x=point.field0??point.x,y=point.field4??point.y;petHit=x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;}
    if(different&&(caseHit||toyHit||petHit)){const otherSpeed=targetCall(target,0x27c);new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x50).setFloat64(0x1c,otherSpeed,true);const ownSpeed=speed(actor),data=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x50);data.setFloat64(0x24,ownSpeed*ownSpeed+otherSpeed*otherSpeed,true);const otherDirection=targetCall(target,0x284),relative=data.getFloat64(0x24,true)-2*Math.cos(direction(actor)-otherDirection)*data.getFloat64(0x1c,true)*speed(actor);if(relative>256)heap.writePointer(raw,0x14,target);}
   }
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return heap.readPointer(raw,0x14);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function splat(actor,push,handle){const s=actor.execution;reset(s.field3c24);const cos=Math.cos(direction(actor));setSpeed(actor,0);s.field3c98=5;push(s.field3c24,less(cos,0)?group(s,'SplatLeftA','SplatLeftB'):group(s,'SplatRightA','SplatRightB'));const table=s.field0,index=random()%4+2;virtual(actor,table,0x2a4,handle,index,0,100,0,0);}
 // Port addition: right-click breaks an unheld snowball through its existing splat and retirement path.
 function rightClicked(actor){
  if(actor.execution.field3c98===5||!nil(v(actor,0x21c)))return;
  return frame(actor,20,(_heap,_raw,views)=>{splat(actor,captureSelection(),views.record(0,20));v(actor,0x1f8);});
 }
 function* runUpdateTask(actor,runToy){return yield* frameTask(actor,0x2c,function*(_h,_raw,views){const s=actor.execution,push=captureSelection(),handle=views.record(0x18,20);
  if(s.field3c98===0){reset(s.field3c24);push(s.field3c24,'GrowingA');const table=s.field0,index=random()%4+6;virtual(actor,table,0x2a4,handle,index,0,100,0,0);s.field3c98=1;}
  yield* resolveNativeTaskResultTask(runToy(actor));if(nil(v(actor,0x21c))){if(s.field3c98===2){const hit=collision(actor);let grounded=Boolean(Number(v(actor,0x1d8))&255);if(!grounded){const p=views.record(0x10,8),lower=floor(actor,p);if(less(speed(actor),1)&&lower>(p.field4??p.y)){s.field3c98=3;grounded=true;}}
   if(grounded){const dropped=group(s,'DroppedA','DroppedB'),resting=group(s,'RestingA','RestingB');reset(s.field3c24);push(s.field3c24,dropped);push(s.field3c24,resting);v(actor,0x1f8);return;}
   if(!nil(hit)&&speed(actor)>3){if(Number(targetCall(hit,0x10))&255){splat(actor,push,handle);yield* resolveNativeTaskResultTask(v(actor,0x2ec,hit));v(actor,0x1f8);return;}if((Number(targetCall(hit,0x20))&255)&&v(hit,0x18c,8)<90&&v(hit,0x18c,9)<90)v(hit,0x274,actor);splat(actor,push,handle);v(actor,0x1f8);return;}
   if(complete(s)){if(less(speed(actor),1)){const small=s.flag3c94;s.field3c98=3;push(s.field3c24,small?'RestingA':'RestingB');}else push(s.field3c24,group(s,'ThrowA','ThrowB'));v(actor,0x1f8);return;}
  }else if(s.field3c98===5&&complete(s))v(actor,0x6c,1);}
  v(actor,0x1f8);
 });}
 function runUpdate(actor,runToy){return runNativeSynchronousTask(runUpdateTask(actor,runToy));}
 function* invokeTask(actor,table,slot,...args){if(slot===0x2ec){if(!goalBodies)fail('complete Snowball goal reaction');return yield* resolveNativeTaskResultTask(goalBodies.reactTask?goalBodies.reactTask(actor,...args):goalBodies.react(actor,...args));}return invoke(actor,table,slot,...args);}
 function invoke(actor,table,slot,...args){if(slot===0x194)return rightClicked(actor);if(slot===0x198)return grabbed(actor);if(slot===0x19c)return dropped(actor,...args);if(slot===0x200)return removed(actor,args[0]);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2e0)return resources(actor,table.module);if(slot===0x2e4)return properties(actor,args[0],table.module);if(slot===0x2ec)return runNativeTask(invokeTask(actor,table,slot,...args));if(slot===0x1ec){if(!goalBodies)fail('complete Snowball downloaded-script patch');return goalBodies.patch(actor,...args);}fail(`slot0x${slot.toString(16)}`);}
 return{properties,resources,foley,grabbed,dropped,removed,rightClicked,runClicks,collision,runUpdate,runUpdateTask,invoke,invokeTask};
}
