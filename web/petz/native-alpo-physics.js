import {isNativeBackyardAntCarried} from './native-backyard-ant-food.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {constrainNativeWildWestPumpToy,isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from './native-pet-utility-sprites.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeHeapRecordHasDirectFields,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeAlpoPhysicsMotion} from './native-alpo-physics-motion.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,nativeReferenceRow} from './native-reference-link.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAutoRollingBall,isNativeAutoRollingBallTable} from './native-auto-rolling-ball.js';
import {createNativeRedToyCar} from './native-red-toy-car.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyModuleSpeed} from './native-family-room-toy-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
// Complete Alpo::DoPhysics4a9ac0..4ac658. Original slot2bc4a9400 delegates
// to current Area+a4; Area4ad4f0 forwards force0 through the actor's slot2c0.
// Positive immutable table identities retain their verified Alpo inheritance.
// The predicates read only registries that never remove a table, so the set
// is shared by every instance instead of rebuilt per call.
const knownAlpoTables=new WeakSet();
// Rectangle entries of actors other than an instance's first, and one DataView
// per checked actor byte array (+27c speed): kept across instances, each entry
// still validated on every use exactly as an instance's own was.
const sharedRectangleViews=new WeakMap(),speedViews=new WeakMap();
// 'field'+offset.toString(16), kept per offset: property spelling only.
const fieldNames=new Map(),fieldName=offset=>{let name=fieldNames.get(offset);if(name===undefined){name='field'+offset.toString(16);if(fieldNames.size<256)fieldNames.set(offset,name);}return name;};
// AlpoSprite::SpurtFromShelf4a9950..4a996e (ret 8): the receiver's vtable is read first, the int
// speed and angle are stored as doubles at +3bd0/+3bd8, then that table's +2c0 DoDefaultPhysics(1)
// runs through the caller's dispatch.
export function spurtNativeAlpoFromShelf(actor,speed,angle,physics){const captured=actor.execution.field0,b=nativeRuntimeMemoryFor(actor).bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength);d.setFloat64(0x3bd0,speed|0,true);d.setFloat64(0x3bd8,angle|0,true);physics(actor,captured,0x2c0,1);}
export function createNativeAlpoPhysics(world){
 const additionalAlpo=t=>isNativeFootprintTable(t)||nativeWeatherParticleKind(t)||t===NATIVE_HART_TABLES.root||t===NATIVE_DOOR_TABLES.root||isNativeUtilitySpriteTable(t);
 // Actor/table loads and explicit virtual overrides remain live on every call.
 // Most instances live for one call and see one actor: its rectangle entry is
 // held here, and further actors' entries go to a WeakMap made on demand.
 let rectangleActor=null,rectangleView=null;const rectangleViews=sharedRectangleViews,rectangleFields=['field0','field4','field8','fieldc'];
 function actorRect(actor){const heap=nativeRuntimeMemoryFor(actor),backing=heap.bytes(actor),cached=actor===rectangleActor?rectangleView:rectangleViews.get(actor);
  if(cached&&cached.heap===heap&&cached.backing.buffer===backing.buffer&&cached.backing.byteOffset===backing.byteOffset&&cached.backing.length===backing.length&&nativeHeapRecordHasDirectFields(cached.rect,rectangleFields,true))return cached.rect;
  const rect=createNativeHeapRecordViews(heap,actor).record(0x140,16),entry={heap,backing,rect};
  if(rectangleActor===null||actor===rectangleActor){rectangleActor=actor;rectangleView=entry;}else rectangleViews.set(actor,entry);
  return rect;
 }

 const inheritedAlpo=t=>{if(t&&knownAlpoTables.has(t))return true;const known=(nativeNurseryPropKind(t)||nativeKitchenPropKind(t)||isNativeKitchenCabinetTable(t))||isNativeEnchantedBoxTable(t)||additionalAlpo(t)||t===NATIVE_MOUSE_SPRITE_TABLES.root||t===NATIVE_BANNER_SPRITE_TABLES.root||isNativeAdoptionSpriteTable(t)||nativeAdoptionBackgroundKind(t)||nativeAdoptionBallKind(t)||nativeStarterToyKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||nativeFamilyRoomBackgroundKind(t)||isNativeLairTable(t)||isNativeBreedVtable(t)||isNativeCaseTable(t)||nativeEditorOutlineKind(t);if(known&&Object.isFrozen(t))knownAlpoTables.add(t);return known;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{const callback=world[name];if(typeof callback!=='function'){const table=name==='castNativeAlpoPhysicsOrderTarget'?args[0]?.execution?.field0:null;throw Error(`Native Alpo physics requires ${name}${table?` (${table.module?.container??'EXE'}:${table.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table.address).toString(16)})`:''}.`);}const r=callback.call(world,...args);if(r?.then)throw Error(`Native Alpo physics requires synchronous ${name}.`);return r;};
 function allocateBytes(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native physics allocation failure.'),{nativeCode:error.code});}
 const integer=x=>Number.isFinite(x)&&x>=-(2**63)&&x<2**63?Math.trunc(x)|0:0; // CRT_ftol qword, low EAX
 const midpoint=(a,b)=>Math.trunc(((a+b)|0)/2)|0,copy=(a,b)=>{a.field0=b.field0;a.field8=b.field8;a.field4=b.field4;a.fieldc=b.fieldc;return a;};
 const move=(r,x,y)=>{r.field0=(r.field0+x)|0;r.field8=(r.field8+x)|0;r.field4=(r.field4+y)|0;r.fieldc=(r.fieldc+y)|0;};
 const overlap=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
 const empty=r=>!r.field0&&!r.field8&&!r.field4&&!r.fieldc;
 function child(actor,table,slot,...args){if(world.invokeNativeAlpoPhysicsVirtual!==undefined)return call('invokeNativeAlpoPhysicsVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){
   // Mouse4cb610: ordinary states do not run base Alpo physics.
   if(slot===0x2bc){if(actor.execution.field3d04===7&&low(child(actor,actor.execution.field0,0x438)))return area(world.global66a820,0xa4,actor);return;}
   if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}
   if(slot===0x2a8)return; //519180 RET 8: a thrown Mouse's landing event
   if(slot===0x438){
    const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(call('getNativeMousePhysicsStackBytes',actor,8)),point=createNativeHeapRecordViews(heap,raw).record(0,8);
    try{child(actor,actor.execution.field0,0x34,point);const y=point.field4,captured=actor.execution.field0;point.field4=(y+100)|0;const result=child(actor,captured,0x368,point.field0,point.field4);heap.releaseStackStorage(raw);return result;}
    catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
   }
   if(slot===0x368){
    const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8);point.field0=args[0];point.field4=args[1];
    try{const current=world.global66a820,result=createNativePetRestoredAdmission(world).floor(current,current.field0,point),inside=Number(result>point.field4);heap.releaseStackStorage(raw);return inside;}
    catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
   }
  }
  if(slot===0x2bc&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return; //405ce0
  if(slot===0x2bc&&nativeFamilyRoomToyKind(table)==='redcar')return createNativeRedToyCar(world,child).physics(actor,a=>area(world.global66a820,0xa4,a)); //Red Toy Car DoPhysics 10001660, base 4a9400
  if(slot===0x2bc&&isNativeAutoRollingBallTable(table))return createNativeAutoRollingBall(world,createNativeToyUpdateVirtuals(world)).doPhysics(actor,a=>area(world.global66a820,0xa4,a)); //module DoPhysics 10001ae0, base 4a9400
  if(inheritedAlpo(table)&&(table!==NATIVE_MOUSE_SPRITE_TABLES.root||slot!==0x2bc)){
   if(slot===0x28)return actorRect(actor);
   if(slot===0x18c){const at=Math.imul(args[0],4);return at===0?actor.execution.field3ac4:at===0x28?actor.execution.field3aec:at===0x54?actor.execution.field3b18:at===0x58?actor.execution.field3b1c:at===0x68?actor.execution.field3b2c:actor.execution[fieldName(0x3ac4+at)];} //adjectives 0, 10, 21, 22 and 26 spelled
   if(slot===0x30)return child(actor,table,0x28);
   if(slot===0x27c){const own=nativeFamilyRoomToyModuleSpeed(table);if(own!==undefined)return own;const b=nativeRuntimeMemoryFor(actor).bytes(actor);let d=speedViews.get(b);if(d===undefined){d=new DataView(b.buffer,b.byteOffset,b.length);speedViews.set(b,d);}return d.getFloat64(0x3bd0,true);} //420b50; butterfly, bubble and Red Toy Car module GetSpeed constants
   if(slot===0x2c0)return run(actor,...args);if(slot===0x2bc)return area(world.global66a820,0xa4,actor);
   if(slot===0x2c4)return runScreenSaverPhysics(actor);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
   if(slot===0x1b4)return order(actor,...args);
   // One body in all 612 AlpoSprite classes (tests/petz/test_native_alpo_physics_slots.py); every DoPhysics run asks
   // +1d4 and +228, which a thrown Mouse (MouseSprite 5b7124) once had no route for.
   if(slot===0x21c)return actor.execution.field3c38; //GetGrabbing 420960
   if(slot===0x1d4)return nil(child(actor,actor.execution.field0,0x21c))&&!nil(actor.execution.field3c48)?1:0; //GetDropped 420740
   if(slot===0x228){const r=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x3bb0,16);return r.field0||r.field8||r.field4||r.fieldc?r:child(actor,actor.execution.field0,0x28);} //GetGrabRect 420970
  }
  if(isNativeCaseTable(table))return createNativeCasePhases(world).root(actor,table,slot,...args);
  if(nativeKitchenPropKind(table)?.startsWith('hm'))return nativeScenePropModule(nativeKitchenPropKind(table)).factory(world).invoke(actor,table,slot,...args); //Haunted Mansion props answer their own virtuals
  return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
 }
 // Alpo::IsInFront4a7940..4a7a70. Scene-order mode is retained as well
 // as the physics caller's cheap mode0; unknown RTTI remains explicit.
 function order(actor,target,mode){
  if(!(Number(mode)&255)){
   const first=actor.execution.field3b94,targetTable=target.execution?.field0,other=inheritedAlpo(targetTable)?target:call('castNativeAlpoPhysicsOrderTarget',target,0,0x63bf78,0x63bfb0,1);
   return Number(first>other.execution.field3b94);
  }
  const heap=nativeRuntimeMemoryFor(actor),automatic=call('getNativeAlpoPhysicsOrderStackBytes',actor,28);
  if(!(automatic instanceof Uint8Array)||automatic.length!==28)throw Error('Native physics order requires exact28 automatic bytes.');
  const raw=heap.registerStackStorage(automatic),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,12,16,20])views.pointers.add(n);
  const vector=views.record(0,12),predicate=views.record(12,16),output=createNativeWorldFrameOutput(world);vector.field4=0;vector.field8=0;let stage=-1;
  try{vector.field0=allocateBytes(0);stage=0;output.constructPredicate(predicate);predicate.fieldc=0;stage=1;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}});
   createNativeSceneCandidateQuery(adapter).query(world.global66a820,vector,predicate,2);stage=0;output.destroyPredicate(predicate);let result=1;
   for(let i=0;i<vector.field4;i++)if(heap.readPointer(vector.field0,i*4)===actor){for(++i;i<vector.field4;i++)if(heap.readPointer(vector.field0,i*4)===target){result=0;break;}if(!result)break;}
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 const areaChildren=createNativeAlpoPhysicsArea(world,child);
 function area(receiver,slot,...args){return areaChildren.invoke(receiver,receiver.field0,slot,...args);}
 // AlpoSprite::Do2DPhysics 4a9420. The showcase has four screen edges, no
 // floor map. Preserve fractional displacement between calls.
 function runScreenSaverPhysics(actor){
  const b=nativeRuntimeMemoryFor(actor).bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);
  const read=o=>d.getFloat64(o,true),write=(o,value)=>d.setFloat64(o,value,true);
  const v=(slot,...args)=>child(actor,actor.execution.field0,slot,...args),rect=v(0x28);
  const left=rect.field0,top=rect.field4,right=rect.field8,bottom=rect.fieldc,screen=world.getShlGlobals().field2ac;
  const drag=(100-v(0x18c,10))*0.01;
  if(v(0x1d4)&255){write(0x3be0,0);write(0x3be8,0);}
  const pi=world.global66a078??Math.PI,tau=world.global66a0a8??2*Math.PI;
  let angle=read(0x3bd8),speed=read(0x3bd0);
  if(angle>pi||angle< -pi){
   angle%=tau;
   if(angle>pi)angle-=tau;
   if(angle< -pi)angle+=tau;
  }
  let vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
  const hit=()=>{if(speed>0)v(0x2a8,4,-1);};
  if(left<screen.left&&(angle<=-pi/2||angle>=pi/2)){vx=-vx;hit();}
  if(right>screen.right&&angle>=-pi/2&&angle<pi/2){vx=-vx;hit();}
  if(top<screen.top&&angle<=0){vy=-vy;hit();}
  if(bottom>screen.bottom&&angle>=0){vy=-vy;hit();}
  angle=Math.atan2(vy,vx);speed=Math.sqrt(vx*vx+vy*vy)*drag;
  if(speed<1)speed=0;
  write(0x3bd8,angle);write(0x3bd0,speed);
  function delta(component,offset){
   let steps=integer(component),rest=component-steps+read(offset);
   if(rest>=1){steps++;rest--;}else if(rest<=-1){steps--;rest++;}
   write(offset,rest);return steps;
  }
  const dx=delta(Math.cos(angle)*speed,0x3be0),dy=delta(Math.sin(angle)*speed,0x3be8);
  if(dx||dy)v(0x2c,{field0:(left+dx)|0,field4:(top+dy)|0,field8:(right+dx)|0,fieldc:(bottom+dy)|0});
 }
 function run(actor,force){
  if(isNativeBackyardAntCarried(actor))return;
  const heap=nativeRuntimeMemoryFor(actor),automatic=call('getNativeAlpoPhysicsStackBytes',actor,0x1f4);if(!(automatic instanceof Uint8Array)||automatic.length!==0x1f4)throw Error('Native Alpo physics requires exact0x1f4 automatic bytes.');
  const raw=heap.registerStackStorage(automatic),views=createNativeHeapRecordViews(heap,raw),rec=(o,n)=>views.record(o-12,n),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),s=actor.execution;
  nativeActorRecordViews(heap,actor).pointers.add(0x367c);
  const number=o=>data.getFloat64(o,true),setNumber=(o,v)=>data.setFloat64(o,v,true),v=(slot,...args)=>child(actor,s.field0,slot,...args),peer=(a,slot,...args)=>child(a,a.execution.field0,slot,...args),shell=()=>call('getShlGlobals');
  const shellRect=()=>{const r=shell().field2ac;return{field0:r.field0??r.left,field4:r.field4??r.top,field8:r.field8??r.right,fieldc:r.fieldc??r.bottom};};
  for(const o of[0x5c,0x90])views.pointers.add(o-12);
  const retained=rec(0x5c,12),candidates=rec(0x90,12),rect=rec(0x14,16),initial=rec(0xac,16),screen=rec(0x68,16),bounds=rec(0x104,16),collision=rec(0x3c,16),own=nativeActorRecordViews(heap,actor),physical=own.record(0x3c00,16);
  const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),output=createNativeWorldFrameOutput(world);let activeReference=null,predicateActive=false,candidateLive=false,retainedLive=false;
  const allocate=()=>allocateBytes(0),free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  const reference=(offset,body)=>{const pointers=views.pointers,at=offset-12;pointers.add(at);pointers.add(at+4);pointers.add(at+8);pointers.add(at+12);const ref=rec(offset,16);refs.caseReference(ref);activeReference=ref;const result=body(ref.fieldc);activeReference=null;links.destroy(ref,0);return result;};
  const history=index=>createNativeHeapRecordViews(heap,s.field3c18).record(index*16,16);
  const mountedRect=entry=>createNativeHeapRecordViews(heap,entry).record(12,16);
  const c={bounced:false,s,rect,initial,screen,bounds,physical,collision,number,setNumber,copy,move,integer,midpoint,history,force:Number(force)&255,
   pi:world.global66a078??Math.PI,tau:world.global66a0a8??Math.PI*2,round:x=>x>0?integer(x+0.5):x<0?-integer(-x+0.5):0,
   invoke:v,random:()=>call('nextRandom'),caseMatches:(offset=0x170)=>reference(offset,target=>target===actor),
   caseObstructed:(offset=0x150)=>reference(offset,target=>target!==actor&&overlap(collision,v(0x28))&&collision.fieldc>((v(0x28).fieldc+10)|0)),
   normalize:()=>{let angle=number(0x3bd8);while(angle>c.pi){angle-=c.tau;setNumber(0x3bd8,angle);}while(angle<-c.pi){angle+=c.tau;setNumber(0x3bd8,angle);}},
   mount:(entry,r)=>{s.field367c=entry.target;copy(own.record(0x3680,16),r);},
   ledges:()=>{area(world.global66a820,0xac,retained,0,1);return Array.from({length:retained.field4},(_,i)=>{const r=createNativeHeapRecordViews(heap,retained.field0);r.pointers.add(i*16+12);const target=r.record(i*16,16).fieldc;return{target,bounds:mountedRect(target)};});},
   perspectiveShift:()=>{const z=number(0x3bf0),scale=z*0.006,center=midpoint(rect.field0,rect.field8),middle=midpoint(screen.field0,screen.field8),x=integer((middle*scale+center)/(scale+1)),y=integer(z*-2.7),dx=(x-(Math.trunc(((physical.field8-physical.field0)|0)/2)|0)-physical.field0)|0;move(physical,dx,y);}
  };
  const motion=createNativeAlpoPhysicsMotion(c),clearMount=()=>{s.field367c=null;s.field3680=0;s.field3684=0;s.field3688=0;s.field368c=0;},setPolar=(x,y)=>{setNumber(0x3bd0,Math.sqrt(y*y+x*x));setNumber(0x3bd8,Math.atan2(y,x));};
  function displacedMount(){if(nil(s.field367c))return;const r=mountedRect(s.field367c),old=own.record(0x3680,16);if(r.field0===old.field0&&r.field4===old.field4&&r.field8===old.field8&&r.fieldc===old.fieldc)return;const next={};copy(next,r);
   if(((next.field8-next.field0)|0)===((old.field8-old.field0)|0)&&((next.fieldc-next.field4)|0)===((old.fieldc-old.field4)|0)){
    const delta=(current,previous)=>{const a=shell(),b=shell(),x=(a['field'+current.toString(16)]-b['field'+previous.toString(16)])|0,y=(a['field'+(current+4).toString(16)]-b['field'+(previous+4).toString(16)])|0;return{x,y};};
    const windowVector=delta(0x308,0x310),windowSpeed=Math.sqrt(windowVector.x*windowVector.x+windowVector.y*windowVector.y),windowAngleVector=delta(0x308,0x310),windowAngle=windowAngleVector.x===0&&windowAngleVector.y===0?0:Math.atan2(windowAngleVector.y,windowAngleVector.x),mouseVector=delta(0x2f8,0x300),mouseSpeed=Math.sqrt(mouseVector.x*mouseVector.x+mouseVector.y*mouseVector.y),mouseAngleVector=delta(0x2f8,0x300),mouseAngle=mouseAngleVector.x===0&&mouseAngleVector.y===0?0:Math.atan2(mouseAngleVector.y,mouseAngleVector.x);
    const dx=Math.cos(mouseAngle)*mouseSpeed-Math.cos(windowAngle)*windowSpeed,dy=Math.sin(mouseAngle)*mouseSpeed-Math.sin(windowAngle)*windowSpeed;
    if(Math.sqrt(dy*dy+dx*dx)<20){move(rect,(next.field0-old.field0)|0,(next.field4-old.field4)|0);copy(old,next);return;}
    clearMount();s.field3c10=0;setNumber(0x3bd0,windowSpeed*0.6+(c.random()%2000)*0.001);setNumber(0x3bd8,windowAngle-0.3+(c.random()%600)*0.001);c.normalize();
   }else{const center=midpoint(rect.field0,rect.field8);if(center>=next.field0&&center<=next.field8){move(rect,0,(next.fieldc-old.fieldc)|0);copy(old,next);return;}clearMount();setNumber(0x3bd0,0);s.field3c10=0;setNumber(0x3bd8,c.pi*0.5);}
   c.force=1;
  }
  // Port addition (Fast weather): a weather particle, parked or falling, whose
  // adjective 0 is 4 or 5 is left out of the candidates. Its loop step only
  // reads (+1b4 ordinal, +27c speed, adjective 0) and links and unlinks a Case
  // reference that never selects it, then goes on to the next candidate
  // (native-weather-dormancy.js collisionless).
  function collect(){candidates.field0=allocate();candidates.field4=0;candidates.field8=0;candidateLive=true;for(const d of[0,4,8])views.pointers.add(0x160-12+d);const predicate=rec(0x160,16);output.constructPredicate(predicate);predicate.fieldc=0;predicateActive=true;
   createNativeSceneCandidateQuery(new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}})).query(world.global66a820,candidates,predicate,0,world.nativeWeatherDormancy?.enabled?world.nativeWeatherDormancy.collisionless:null);predicateActive=false;output.destroyPredicate(predicate);
   collision.field0=0;collision.field4=0;collision.field8=0;collision.fieldc=0;
   if((v(0x18c,0)===4||v(0x18c,0)===5)&&!c.caseMatches(0x190))return;
   for(let i=0;i<candidates.field4;i++){const target=heap.readPointer(candidates.field0,i*4);if(target===actor||target===world.global66a338||!low(v(0x1b4,target,0))||!(peer(target,0x27c)<1))continue;
    if((peer(target,0x18c,0)===4||peer(target,0x18c,0)===5)&&!reference(0x180,selected=>selected===target))continue;if(target===world.global66a094)continue;
    // The drinkable trough keeps the pump's solid footprint, not a draw-rectangle obstacle.
    if(nativeKitchenPropKind(target.execution.field0)==='westtrough')continue;
    const first=peer(target,0x30);if(!overlap(v(0x28),first))continue;const r=peer(target,0x30);if(empty(r))continue;if(empty(collision))copy(collision,r);else{collision.field0=Math.min(collision.field0,r.field0);collision.field4=Math.min(collision.field4,r.field4);collision.field8=Math.max(collision.field8,r.field8);collision.fieldc=Math.max(collision.fieldc,r.fieldc);}
   }
  }
  function releaseState(){s.flag3b9d=0;for(const n of[0x3be0,0x3be8,0x3bf0])setNumber(n,0);clearMount();setNumber(0x3bf8,1);c.force=0;copy(physical,v(0x28));for(let pass=0;pass<5;pass++){const r=v(0x28),count=s.field3c1c;for(let i=0;i<count;i++)copy(history(i),r);}
   if(c.caseMatches()&&number(0x3bd0)>15)setNumber(0x3bd0,15);if(c.mass<50)setNumber(0x3bd0,c.mass*number(0x3bd0)*0.02);
   if(v(0x28).fieldc<c.floor){if(number(0x3bd0)<15&&c.caseObstructed(0x1c0)){s.field3c10=3;return;}s.field3c10=0;if(!s.flag3663||!(number(0x3bd0)<15)||c.caseObstructed(0x1d0))return;
    const extra=Math.trunc(((rect.field8-rect.field0)|0)/4)|0;for(const entry of c.ledges()){const r=entry.bounds;if(rect.field0>((r.field0-extra)|0)&&rect.field8<((r.field8+extra)|0)&&rect.fieldc<((r.fieldc+15)|0)&&rect.fieldc>((r.field4-27)|0)){c.mount(entry,r);s.field3c10=2;break;}}return;
   }
   if(c.caseObstructed(0x1e0)){s.field3c10=3;setNumber(0x3bf8,1);setNumber(0x3bf0,integer(((physical.fieldc-c.floor)|0)*(1/2.7)));setNumber(0x3bf0,number(0x3bf0)+(Math.trunc(((collision.fieldc-v(0x28).fieldc)|0)/3)|0));c.perspectiveShift();const a=number(0x3bd8),speed=number(0x3bd0);setPolar(Math.cos(a)*speed*0.4,Math.sin(a)*speed);return;}
   const a=number(0x3bd8);if(a>=0&&a<=c.pi){s.field3c10=1;return;}
   s.field3c10=0;setNumber(0x3bf8,-1);setNumber(0x3bf0,integer(((physical.fieldc-c.floor)|0)*(1/2.7)));c.perspectiveShift();const speed=number(0x3bd0);setPolar(Math.cos(a)*speed*0.4,Math.sin(a)*speed);if(number(0x3bd0)<2){s.field3c10=1;copy(physical,v(0x28));}
  }
  function recoverOffscreen(){if(s.flag3664||world.keepWideRoomLedgePosition?.(actor)||world.nativeRoomViewportCropped===true&&!nil(s.field367c)&&nil(s.field3c38))return;const r=v(0x228);if(r.field8>screen.field0&&r.field0<screen.field8&&r.field4<screen.fieldc)return;if(number(0x3bd0)!==0)return;clearMount();let left=(screen.field0+150)|0,right=(screen.field8-150)|0,top=(c.floor+150)|0,bottom=(screen.fieldc-150)|0;
   if(right<=left){const d=Math.trunc((((left-right)|0)+2)/2)|0;left=(left-d)|0;right=(right+d)|0;}if(bottom<=top){const d=Math.trunc((((top-bottom)|0)+2)/2)|0;top=(top-d)|0;bottom=(bottom+d)|0;}
   const x=(left+((c.random()>>2)%((right-left)|0)))|0,y=(top+((c.random()>>2)%((bottom-top)|0)))|0,first=v(0x34,rec(0x13c,8)),dy=(first.field4-y)|0,second=v(0x34,rec(0x11c,8));setNumber(0x3bd8,-Math.atan2(dy,(x-second.field0)|0));setNumber(0x3bd0,(1-c.friction)*70+2);if(number(0x3bd0)<0)setNumber(0x3bd0,0);
   if(rect.field8<screen.field0)move(rect,(screen.field0-rect.field8)|0,0);if(rect.field0>screen.field8)move(rect,(screen.field8-rect.field0)|0,0);if(rect.field4>screen.fieldc)move(rect,0,(screen.fieldc-rect.field4)|0);s.field3c10=1;
  }
  function destroyRetained(){retainedLive=false;for(let i=0;i<retained.field4;i++)areaChildren.destroy(nativeReferenceRow(retained.field0,i),0);free(retained.field0);}
  retained.field4=0;retained.field8=0;
  try{retained.field0=allocate();retainedLive=true;for(;;){copy(rect,v(0x28));copy(initial,rect);copy(screen,shellRect());c.floor=area(world.global66a820,0xc0,rect.field0,rect.field8);area(world.global66a820,0xf0,bounds);c.friction=((100-v(0x18c,10))|0)*0.01;c.floor=(c.floor+v(0x18c,22))|0;displacedMount();c.floor=Math.min(c.floor,(screen.fieldc-4)|0);
    const setting=rec(0x58,4);setting.field0=100;createNativeOptionStorage(world).read(world.global6658d0,'gravity',heap.bytes(raw,0x58-12,4),4,4,0);c.gravity=(setting.field0*6.5)*0.01;c.mass=v(0x18c,21);c.gravity=(c.mass*c.gravity)*0.02;collect();c.rebound=Math.max(v(0x18c,26),0)*0.01;const point=rec(0x13c,8);point.field0=midpoint(rect.field0,rect.field8);point.field4=midpoint(rect.field4,rect.fieldc);c.material=area(world.global66a820,0xd8,point,100);if(c.material===0)c.material=1;
    if(shell().flag3f1)screen.fieldc=(screen.fieldc-35)|0;s.flag3b9e=Number(s.field3c10===0||s.field3c10===3);if(s.flag3c14){s.flag3c14=0;copy(physical,v(0x28));}c.normalize();if(s.flag3b9d){s.flag3b9d=0;v(0x2a8,4,-1);}if(low(v(0x1d4))||c.force)releaseState();
    bounds.field0=(screen.field0-100)|0;bounds.field4=(screen.field4-100)|0;bounds.field8=(screen.field8+100)|0;bounds.fieldc=(screen.fieldc+100)|0;
    const restart=s.field3c10===2?motion.mounted():s.field3c10===0||s.field3c10===3?motion.airborne():s.field3c10===1?motion.rolling():false;
    if(restart){free(candidates.field0);candidates.field0=null;candidateLive=false;continue;}
    recoverOffscreen();
    // Only loose toys gain the pump's lower solid footprint. Pet movement and
    // the room horizon keep their normal behind-pump passage and ledge rules.
    if(isNativeWildWestAreaTable(world.global66a820?.field0)&&(nativeFamilyRoomToyKind(s.field0)||nativeAdoptionBallKind(s.field0)||nativeStarterToyKind(s.field0)||isNativeEnchantedBoxTable(s.field0)||isNativePictureFrameTable(s.field0))){
     const normal={x:0,y:0};if(constrainNativeWildWestPumpToy(world.global66a820,actor,initial,rect,normal))motion.contact(normal);
    }
    if(rect.field0!==initial.field0||rect.field4!==initial.field4||rect.field8!==initial.field8||rect.fieldc!==initial.fieldc)v(0x2c,rect);free(candidates.field0);candidates.field0=null;candidateLive=false;destroyRetained();heap.releaseStackStorage(raw);return;
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeReference)links.destroy(activeReference,0);if(predicateActive)output.destroyPredicate(rec(0x160,16));if(candidateLive)free(candidates.field0);if(retainedLive)destroyRetained();heap.releaseStackStorage(raw);}throw error;}
 }
 return{run,invoke:child};
}
