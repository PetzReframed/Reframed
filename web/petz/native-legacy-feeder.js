import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables,nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

export const NATIVE_LEGACY_FEEDER=Object.freeze({container:'Toyz/Feeder.toy',sha256:'8125389f06340a0533c4b4072f9c525ba3d98492e45f0ee0069b963df521e40f',prefix:'Sprite_Feeder_X1',id:10189,sourceSize:0x3c9c,sourceHead:0x3c90,size:0x3c94,head:0x3c88,root:0x3430,host:0x33fc,member:0x33ec,headTable:0x33dc,vb:0x3738,hostVb:0x3730,auxiliary:0x3744});
export const NATIVE_LEGACY_FEEDER_SLOTS=Object.freeze([0x74,0x198,0x19c,0x1fc,0x200,0x204,0x250,0x254,0x258,0x25c,0x274,0x2a8,0x2e4,0x2ec,0x2f0,0x2f4,0x2f8]);
export const isNativeLegacyFeederTable=t=>t?.module?.container===NATIVE_LEGACY_FEEDER.container&&t.module.sha256===NATIVE_LEGACY_FEEDER.sha256&&nativeFamilyRoomToyKind(t)==='bowl';
export const isNativeLegacyFeederHostTable=t=>t?.module?.container===NATIVE_LEGACY_FEEDER.container&&t.module.sha256===NATIVE_LEGACY_FEEDER.sha256&&nativeFamilyRoomToyHostKind(t)==='bowl';
const GRABBED=Object.freeze(['GrabbedFull','GrabbedEmpty']),DROPPED=Object.freeze(['DroppedFull','DroppedEmpty']),RESTING=Object.freeze(['RestingFull','RestingEmpty']),NUDGE=Object.freeze(['NudgeEF','NudgeEE']);
const projected=new WeakSet();
export function nativeLegacyFeederView(raw){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw),actor=createNativeActorStorage(h,owner,'alpo');if(!projected.has(owner)){const views=createNativeHeapRecordViews(h,owner),tail=views.record(0x3c60,0x28),s=actor.execution;for(let o=0x3c68;o<=0x3c84;o+=4)views.pointers.delete(o);views.pointers.add(0x3c60);for(let o=0;o<0x28;o+=4)Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:v=>{tail['field'+o.toString(16)]=v;}});for(const o of[0x14,0x24])Object.defineProperty(s,'flag'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:v=>{tail['flag'+o.toString(16)]=v;}});projected.add(owner);}return actor;}
const nil=x=>x===null||x===0;
// Explicit semantic P4-to-P5 adapter: primary film3c2c->3c24 and Bowl tail
// 3c70..3c8c->3c68..3c84. Original source bytes and timer constants stay intact.
export function createNativeLegacyFeeder(world,dispatch){
 const fail=n=>{throw Error('Native legacy Feeder requires '+n+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const invoke=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return n>>2;};
 const delay=rush=>(random()%(rush!==0?56:112))+(rush!==0?224:896);
 const group=(list,index)=>list[index]??fail('source group index '+index);
 const push=(film,name)=>use('selectNativeLegacyFeederGroup',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,name);
 const capturedPush=()=>{const fn=world.selectNativeLegacyFeederGroup;return fn===undefined?(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n):(f,n)=>fn.call(world,f,n);};
 const ready=f=>(f.field114.field90|0)<=(f.field114.field98|0);
 function automatic(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeLegacyFeederStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.heap.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.heap.releaseStackStorage(f.raw);throw e;}}
 function construct(raw,module){
  if(module?.container!==NATIVE_LEGACY_FEEDER.container||module.sha256!==NATIVE_LEGACY_FEEDER.sha256)fail('verified original module');
  const heap=nativeRuntimeMemoryFor(raw);if(heap.bytes(raw).length!==NATIVE_LEGACY_FEEDER.size)fail('compatible Bowl allocation');
  const tables=nativeFamilyRoomToyTables(module),actor=nativeLegacyFeederView(raw),s=actor.execution,views=createNativeHeapRecordViews(heap,heap.owner(raw));
  if(nativeFamilyRoomToyKind(tables.root)!=='bowl')fail('canonical Bowl tables');
  for(const o of[0x3c88,0x3c8c,0x3c90])views.pointers.add(o);const head=views.record(0x3c88,12);Object.defineProperty(s,'field3c88',{configurable:true,value:head});
  const publish=t=>{const vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s['field'+(vb.field4+0x130).toString(16)].field0=t[3];};
  return frame(actor,8,outer=>{outer.views.record(0,4).field0=0;heap.writePointer(outer.raw,4,actor);s.field130=tables.vb;s.field3434=tables.hostVb;outer.views.record(0,4).field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;
   try{frame(actor,8,base=>{base.views.record(0,4).field0=0;heap.writePointer(base.raw,4,actor);createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);publish([0x5ac7a8,0x5ac774,0x5ac764,0x5ac754].map(address=>Object.freeze({address})));tail(actor,3);});publish([tables.root,tables.host,tables.member,tables.head]);tail(actor,20);return actor;
   }catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  });
 }
 function destroy(actor,base){return frame(actor,4,f=>{f.heap.writePointer(f.raw,0,actor);return base(actor,true);});}
 //490626..4906a0, then module1181..11fb: two separate constructor passes.
 function tail(actor,bite=20){const s=actor.execution;for(const x of['365c','365d','365e','3660'])s['flag'+x]=1;s.field366c=5;s.field3c68=0;s.field3c6c=100;s.field3c70=0;s.flag3c74=0;s.field3c78=0;const r=random();s.field3c80=bite;s.flag3c84=0;s.field3c7c=896+r%112;return actor;}
 function properties(actor,first){const s=actor.execution;if(Number(first)&255){for(const[i,n]of[[2,5],[6,10],[7,1],[8,100],[9,100]])v(actor,0x190,i,n);const rand=world.nextRandom;if(typeof rand!=='function')fail('CRT rand');for(const[i,base,mod]of[[10,88,5],[11,85,11],[12,85,11],[13,5,11],[26,5,11],[32,15,11]]){const t=s.field0,n=rand.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');invoke(actor,t,0x190,i,base+(n>>2)%mod);}}s.field3c68=1;}
 function* runAlwaysTask(actor,base){const f=automatic(actor,8),s=actor.execution;try{
  yield*resolveNativeTaskResultTask(base(actor));
  if(!nil(v(actor,0x21c))){f.heap.releaseStackStorage(f.raw);return;}
  f.views.record(0,4).field0=0;const t=(s.field3c7c-1)|0;f.views.record(4,4).field0=t;s.field3c7c=t<0?0:t;
  if(s.field3c68!==0&&s.field3c70!==0&&(s.flag3c74&255)&&s.field3c7c===0){const n=(s.field3c70-1)|0;f.views.record(4,4).field0=0;f.views.record(0,4).field0=n;s.field3c70=n<0?0:n;const portions=s.field3c68;s.field3c6c=Math.trunc(Math.imul((portions-s.field3c70)|0,100)/portions)|0;s.field3c7c=delay(s.field3c78);const rush=(s.field3c78-1)|0;f.views.record(4,4).field0=0;f.views.record(0,4).field0=rush;s.field3c78=rush<0?0:rush;const parent=s.field3b64;if(!nil(parent)&&parent.field10c===3)push(s.field3c24,group(NUDGE,s.field3c70));v(actor,0x4c,1);}
  f.heap.releaseStackStorage(f.raw);
 }catch(e){if(Number.isInteger(e?.nativeCode))f.heap.releaseStackStorage(f.raw);throw e;}}
 function* runUpdateTask(actor,base){yield*resolveNativeTaskResultTask(base(actor));v(actor,0x1f8);}
 function nudge(actor,chance){const s=actor.execution;if(s.field3c70===0){push(s.field3c24,RESTING[0]);return;}if(v(actor,0x2b8,chance.field0)&255){const film=s.field3c24,select=capturedPush();s.field3c70=0;s.field3c6c=100;select(film,NUDGE[0]);v(actor,0x2a8,23,-1);select(s.field3c24,RESTING[0]);}else{const film=s.field3c24,select=capturedPush();select(film,NUDGE[1]);select(s.field3c24,RESTING[1]);}}
 function used(actor){return frame(actor,4,f=>{if(ready(actor.execution.field3c24)){const chance=f.views.record(0,4);chance.field0=90;nudge(actor,chance);}return v(actor,0x2a8,1,-1);});}
 function rush(actor,count){const s=actor.execution;if(!(s.flag3c74&255))return 0;if(ready(s.field3c24))push(s.field3c24,group(NUDGE,s.field3c70));s.field3c78=s.field3c70<count?s.field3c70:count;const next=delay(s.field3c78);if(!(s.field3c7c<next))s.field3c7c=next;return s.field3c78;}
 function eat(actor){return frame(actor,8,f=>{const s=actor.execution,portions=s.field3c68;let done=0;if(portions!==0){const amount=(s.field3c6c-s.field3c80)|0;f.views.record(4,4).field0=0;f.views.record(0,4).field0=amount;const left=amount>0?amount:0;s.field3c6c=left;let index=portions;if(left!==0){const step=Math.trunc(100/portions);if(!step)fail('nonfaulting original IDIV');index=(portions-Math.trunc(left/step)-1)|0;}s.field3c70=index;done=Number(left===0);}s.field3c7c=delay(s.field3c78);if(ready(s.field3c24)){const chance=f.views.record(4,4);chance.field0=60;nudge(actor,chance);}return done;});}
 function added(actor,parent){const s=actor.execution,owner=createNativeSpriteBowl(world,invoke).castHost(actor,parent),type=()=>createNativePetSocialObjects(world).actorVirtual(owner,owner.execution.field0,0x18c,0);if(owner!==null&&(type()===4||type()===5)){if(!(s.flag3c74&255)){s.field3c6c=100;s.field3c70=0;}if(v(actor,0x18c,7)===6)v(actor,0x190,17,0);}return createNativeToySceneMembership(world).added(actor,parent);}
 function removed(actor,parent){const index=actor.execution.field3c70;return createNativeToySceneMembership(world).removed(actor,parent,group(GRABBED,index),group(RESTING,index));}
 function draw(actor,clip,bounds,destination,mode){return frame(actor,16,f=>{
  if(mode<0)return;if(mode<=1)return use('drawNativeLegacyFeederBase',(a,...args)=>createNativeToyDrawing(world).drawAlpo(a,...args),actor,clip,bounds,destination,mode);if(mode!==2)return;
  const s=actor.execution,frames=createNativeFilmstripFrames(world),firstFilm=s.field3c24,lookup=world.findNativeLegacyFeederFrame,find=lookup===undefined?(film,name)=>frames.find(film,name):(film,name)=>lookup.call(world,film,name),current=(firstFilm.field112<<16)>>16,front=(find(firstFilm,'FrontA')<<16)>>16,rest=(find(s.field3c24,'RestingA')<<16)>>16;if(current<rest||front===-1)return;
  const source=v(actor,0x28),r=f.views.record(0,16);r.field0=source.field0;r.field8=source.field8;r.field4=source.field4;r.fieldc=source.fieldc;
  const film=s.field3c24,from=frames.rectangle(film,{},current),to=frames.rectangle(film,{},front);r.field0=(r.field0+to.field0-from.field0)|0;r.field4=(r.field4+to.field4-from.field4)|0;r.field8=(r.field0-to.field0+to.field8)|0;r.fieldc=(r.field4-to.field4+to.fieldc)|0;return createNativeTextureDrawing(world).draw(s.field3c24,front,destination,r,r,0xfd);
 });}
 function foley(actor,event,flavor){return frame(actor,40,f=>{if(event!==1&&event!==4&&event!==23)return use('runNativeLegacyFeederBaseFoley',(a,...args)=>createNativeAlpoEventSound(world,invoke).handle(a,...args),actor,event,flavor);const table=actor.execution.field0,id=event===23?1+random()%4:0;return invoke(actor,table,0x2a4,f.views.record(event===23?0:20,20),id,0,100,0,0);});}
 function invokeSlot(actor,table,slot,...args){if(!isNativeLegacyFeederTable(table))fail('canonical captured root');const s=actor.execution;switch(slot){
  case 0x74:return draw(actor,...args);case 0x198:return createNativeToyPickup(world,invoke).pickup(actor,group(GRABBED,s.field3c70));case 0x19c:return createNativeToyPickup(world,invoke).release(actor,group(DROPPED,s.field3c70),group(RESTING,s.field3c70));
  case 0x1fc:return added(actor,args[0]);case 0x200:return removed(actor,args[0]);case 0x204:args[0].field0=300;args[0].field4=300;return;
  case 0x250:return s.field3c6c;case 0x254:return eat(actor);case 0x258:return frame(actor,4,f=>{const out=args[0],angle=args[1]|0;f.views.record(0,4).field0=50;const a=angle<50?angle:50;f.views.record(0,4).field0=-50;const b=a>-50?a:-50;out.field0=Math.trunc(-b/40)|0;out.field4=20;});case 0x25c:return 50;
  case 0x274:return used(actor);case 0x2a8:return foley(actor,...args);case 0x2e4:return properties(actor,args[0]);case 0x2ec:return frame(actor,4,f=>{const n=(s.field3c6c+(args[0]|0))|0;f.views.record(0,4).field0=n;s.field3c6c=n>100?100:n;});case 0x2f0:return rush(actor,args[0]|0);case 0x2f4:return s.flag3c84;case 0x2f8:s.flag3c84=Number(args[0])&255;return;default:fail('source slot '+slot.toString(16));}}
 return{construct,destroy,tail,properties,runAlwaysTask,runAlways:(...a)=>runNativeTask(runAlwaysTask(...a)),runUpdateTask,runUpdate:(...a)=>runNativeTask(runUpdateTask(...a)),nudge,used,rush,eat,added,removed,draw,foley,invoke:invokeSlot};
}
