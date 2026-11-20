import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';

// Treasure Chest.toy Sprite_Tcst_X1: module10001310..10001dc9.
export const NATIVE_TREASURE_CHEST_SLOTS=Object.freeze([0x1a4,0x1ac,0x274,0x2e0,0x2e4,0x2e8]);
export function createNativeTreasureChest(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Treasure Chest requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const dispatch=(a,t,slot,...args)=>invokeVirtual?invokeVirtual(a,t,slot,...args):world.invokeNativeTreasureChestVirtual!==undefined?call('invokeNativeTreasureChestVirtual',a,t,slot,...args):createNativeToyUpdateVirtuals(world)(a,t,slot,...args),v=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),frames=createNativeFilmstripFrames(world),word=n=>(n<<16)>>16,half=n=>Math.trunc((n|0)/2)|0;
 const find=(film,name)=>use('findNativeTreasureChestFrame',(f,n)=>frames.find(f,n),film,name),select=(film,name)=>use('selectNativeTreasureChestGroup',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,name);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),input=call('getNativeTreasureChestStackBytes',actor,n);if(!(input instanceof Uint8Array)||input.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(input);try{const r=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 const copy=(to,from)=>{for(const k of ['field0','field4','field8','fieldc'])to[k]=from[k];return to;};
 // MoveFrameRect435b30: retain original frame-relative displacement and dimensions.
 function moveRect(film,rect,to,from){return use('moveNativeTreasureChestFrameRect',(f,r,t,b)=>{const a=frames.rectangle(f,{},b),z=frames.rectangle(f,{},t);r.field0=(r.field0+z.field0-a.field0)|0;r.field4=(r.field4+z.field4-a.field4)|0;r.field8=(r.field0-z.field0+z.field8)|0;r.fieldc=(r.field4-z.field4+z.fieldc)|0;return r;},film,rect,word(to),word(from));}
 //100016a0 /10001720: named/indexed helpers both copy the current rectangle.
 function frameRect(actor,out,index,named=false){return frame(actor,16,(_h,_r,views)=>{if(named)index=find(actor.execution.field3c24,index);const rect=copy(views.record(0,16),v(actor,0x28)),film=actor.execution.field3c24;return copy(out,moveRect(film,rect,index,film.field112));});}
 function properties(actor,first){if(!(Number(first)&255))return;for(const[i,n]of[[2,63],[6,9],[7,12],[8,100]])v(actor,0x190,i,n);const random=world.nextRandom;if(typeof random!=='function')fail('rand');for(const[i,mod]of[[9,11],[10,5]]){const table=actor.execution.field0,n=random.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');dispatch(actor,table,0x190,i,50+((n>>2)%mod));}}
 //100018d0: sound root is captured before state stores and rand; CloseA count
 // uses the film captured after selection for both index and count calls.
 function toggle(actor){return frame(actor,20,(_h,_r,views)=>{const s=actor.execution;let table,index;
  if(s.field353c===0){select(s.field3c24,'OpenA');table=s.field0;s.flag3667=0;s.field3c68=3;index=2;}
  else{select(s.field3c24,'CloseA');const film=s.field3c24,at=find(film,'CloseA'),count=use('countNativeTreasureChestFrame',(f,i)=>frames.count(f,i),film,at);table=s.field0;s.field3c68=(count-2)|0;index=0;}
  const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return dispatch(actor,table,0x2a4,views.record(0,20),index+((n>>2)%2),0,100,0,0);
 });}
 //10001550: remember hold-point displacement; delayed opening changes Host policy.
 function runUpdate(actor,runAlpo){return frame(actor,8,(_h,_r,views)=>{const s=actor.execution;runAlpo(actor);const point=v(actor,0x3c,views.record(0,8)),x=point.x??point.field0,y=point.y??point.field4;
  if(s.field3c6c>-10000){s.field3c74=(x-s.field3c6c)|0;s.field3c78=(y-s.field3c70)|0;}else{s.field3c74=0;s.field3c78=0;}s.field3c6c=x;s.field3c70=y;
  if(s.field3c68>0){s.field3c68=(s.field3c68-1)|0;if(s.field3c68===0){const globals=world.getNativeApplicationGlobals;if(typeof globals!=='function')fail('getNativeApplicationGlobals');s.field3c68=-1;
   if(s.field353c===0){if(!nil(globals.call(world).field24)&&s.field353c!==2)call('postMessageA',globals.call(world).field24,0x85d,0x84a50000,0);s.field353c=2;v(actor,0x1f8);return;}
   if(!nil(globals.call(world).field24)&&s.field353c!==0)call('postMessageA',globals.call(world).field24,0x85d,0x84a50000,0);s.field353c=0;s.flag3667=1;
  }}v(actor,0x1f8);
 });}
 //10001790: consume only a fresh left click inside LatchLoc. All other input
 // takes the inherited Alpo path, including held/chained/pending animation.
 function runClicks(actor,runAlpo){return frame(actor,36,(_h,_r,views)=>{const s=actor.execution,stack=s.field3c24.field114;let hit=false;
  if(stack.field90<=stack.field98&&nil(v(actor,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)){
   const shell=world.getShlGlobals;if(typeof shell!=='function')fail('getShlGlobals');if(shell.call(world).flag2da&&!shell.call(world).flag2db){
    const index=find(s.field3c24,'LatchLoc'),rect=copy(views.record(4,16),v(actor,0x28)),film=s.field3c24,result=moveRect(film,rect,index,film.field112),left=result.field0,top=result.field4,right=result.field8,bottom=result.fieldc,sh=shell.call(world),x=sh.field2f8;
    if(x>=left&&x<right){const y=sh.field2fc;hit=y>=top&&y<bottom;}
   }
  }if(hit)return toggle(actor);return runAlpo(actor);
 });}
 function allocate(heap,n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Treasure Chest allocation failed.'),{nativeCode:e.code});}
 // Automatic vectors borrow their children; list/count/backing remain live.
 function children(actor,heap,views,vo,po,body){for(const n of[vo,po,po+4,po+8])views.pointers.add(n);const vector=views.record(vo,12),predicate=views.record(po,16),output=createNativeWorldFrameOutput(world);let stage=-1;
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{vector.field0=allocate(heap,0);stage=0;output.constructPredicate(predicate,0);stage=1;use('enumerateNativeTreasureChestChildren',(host,v,p)=>output.enumerate(host,v,p,0),actor.execution.field3430,vector,predicate,0);stage=0;output.destroyPredicate(predicate);const result=body(vector);stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return result;}
  catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}throw e;}
 }
 // Host::GetHostSize49e320..49e3ab owns an automatic Match. Its successful
 // inline destructor retires the head without the normally redundant base tail.
 function countHost(actor,host){return frame(actor,16,(_heap,_raw,views)=>{for(const at of[0,4,8])views.pointers.add(at);const predicate=views.record(0,16),output=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world);output.constructPredicate(predicate,0);let stage=0;
  try{const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(p,t,slot,a)=>output.invokePredicate(p,t,slot,a);const value=o[k];return typeof value==='function'?value.bind(world):value;}}),count=createNativeSceneCandidateQuery(adapter).count(host,predicate,0);stage=1;head.retire(predicate);return count;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===0)head.destroy(predicate);else createNativeReferenceLink(world).destroy(predicate,0);}throw error;}
 });}
 function dropTest(actor,target){return frame(actor,52,(_heap,_raw,views)=>{const s=actor.execution,r=v(target,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc,index=find(s.field3c24,'ContainArea'),rect=copy(views.record(20,16),v(actor,0x28)),film=s.field3c24,translated=moveRect(film,rect,index,film.field112),l=translated.field0,t=translated.field4,rr=translated.field8,b=translated.fieldc;
  if(s.field353c===0||((bottom-top)|0)>=((b-t)|0))return 0;
  const count=use('countNativeTreasureChestChildren',host=>countHost(actor,host),s.field3430);
  if(count>=4)return 0;const x=half((left+right)|0),y=half((top+bottom)|0);if(x<l||x>=rr||y<t||y>=b)return 0;return v(target,0x18c,8)<100?2:0;
 });}
 function fixRects(actor){return frame(actor,36,(heap,_r,views)=>children(actor,heap,views,24,8,vector=>{if(!(Number(v(actor,0x238))&255))return;for(let i=0;i<vector.field4;i++){const target=heap.readPointer(vector.field0,i*4),point=v(target,0x34,views.record(0,8));point.field0=(point.field0+actor.execution.field3c74)|0;point.field4=(point.field4+actor.execution.field3c78)|0;const live=heap.readPointer(vector.field0,i*4),y=point.field4,x=point.field0;v(live,0x38,views.record(8,8),x,y);}}));}
 function draw(actor,clip,bounds,destination,flags){return frame(actor,44,(heap,_r,views)=>{use('drawNativeTreasureChestBase',(a,...args)=>createNativeToyDrawing(world).drawAlpo(a,...args),actor,clip,bounds,destination,flags);if(actor.execution.field353c===0)return;
  return children(actor,heap,views,0,28,vector=>{for(let i=0;i<vector.field4;i++){const child=heap.readPointer(vector.field0,i*4);use('drawNativeTreasureChestChild',(a,d,f)=>createNativeWorldFrameActorDrawing(world).drawChild(a,d,f),child,destination,0);}
   const s=actor.execution,index=find(s.field3c24,'FrontA'),rect=copy(views.record(28,16),v(actor,0x28)),film=s.field3c24,front=copy(views.record(12,16),moveRect(film,rect,index,film.field112));return use('drawNativeTreasureChestFront',(f,n,d,r,c,k)=>createNativeTextureDrawing(world).draw(f,n,d,r,c,k),s.field3c24,index,destination,front,front,253);
  });
 });}
 function invoke(actor,table,slot,...args){if(nativeFamilyRoomToyKind(table)!=='chest')fail('canonical Chest table');if(slot===0x1a4)return dropTest(actor,...args);if(slot===0x1ac)return fixRects(actor,...args);if(slot===0x274){if(actor.execution.field353c===0)return createNativeToyUse(world,dispatch).use(actor,...args);return;}if(slot===0x2e0)return createNativeToyResourceInitialization(world).chest(actor,table);if(slot===0x2e4)return properties(actor,...args);if(slot===0x2e8)return createNativeHostInitialization(actor,world).init(actor.execution.field3430,0,0,0);fail(`slot0x${slot.toString(16)}`);}
 const moveInside=(actor,child)=>{createNativeSceneMembership(world).moveToArea(world.global66a810,child,actor.execution.field3430,-1);return 1;};
 return{invoke,properties,countHost,frameRect,toggle,runClicks,runUpdate,dropTest,fixRects,draw,moveInside};
}
