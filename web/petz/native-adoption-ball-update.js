import {createNativeSnowball} from './native-snowball.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallHostKind} from './native-adoption-ball-construction.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeToyClassOverrides} from './native-toy-class-overrides.js';

// Static initializer 492b30 (CRT table entry 639630) copies the binary64 pi at 5ab590 into 669760,
// the direction scale Ball492e80 reads.
export const createNativeBallStaticGlobals=()=>({global669760:Math.PI});
const half=value=>((value-(value>>31))|0)>>1;
const quarter=value=>((value+((value>>31)&3))|0)>>2;
const midpoint=(a,b)=>half((a+b)|0);
const nil=value=>value===null||value===0;
// Yarn Host RunUpdate10001460..10001746: Ball base update, ten motion samples,
// alternating quarter-width string bends and expanded dirty-region publication.
export function createNativeAdoptionBallUpdate(world,updateScenePhase){
 const fail=name=>{throw Error(`Native adoption ball update requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const virtual=createNativeToyUpdateVirtuals(world);
 // Ball492e80..4930b9. Filmstrip and physical fields stay live across callbacks.
 function runBall(actor){
  const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),s=actor.execution;
  const speed=()=>data.getFloat64(0x3bd0,true),direction=()=>data.getFloat64(0x3bd8,true),playback=createNativeFilmstripPlayback(world);
  const reset=film=>world.resetNativeToyFilmstrip435b00===undefined?playback.reset(film,0):call('resetNativeToyFilmstrip435b00',film,0);
  const select=name=>{const film=s.field3c24;if(world.selectNativeToyFilmstrip4351a0===undefined)return playback.selectNamed(film,name);return call('selectNativeToyFilmstrip4351a0',film,name);};
  const axis=scale=>{if(typeof world.global669760!=='number')fail('global669760 double');return world.global669760*scale;};
  createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();
  if(nil(virtual(actor,s.field0,0x21c))){
   if(speed()>3&&(virtual(actor,s.field0,0x1d8)&255))reset(s.field3c24);
   const film=s.field3c24,strip=film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film,stack=nativeStackStorage(strip.field114),velocity=speed(),end=stack.field90,cursor=stack.field98;
   if(end<=cursor){
    if(velocity>0&&!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world))){
     // x87 C0 includes unordered comparisons. Preserve that branch behavior.
     if(!(axis(0.5)>=direction()))select(speed()>5?'UsedB':'UsedA');
     if(axis(0.5)>=direction()&&direction()>0)select(speed()>5?'UsedD':'UsedC');
     if(!(direction()>0)&&!(axis(-0.5)>=direction()))select(speed()>5?'UsedF':'UsedE');
     if(axis(-0.5)>=direction())select(speed()>5?'UsedH':'UsedG');
     virtual(actor,s.field0,0x2a8,5,-1);
    }
   }else if((velocity===0||Number.isNaN(velocity))&&data.getUint8(0x3c68)===0){reset(film);}
   else data.setUint8(0x3c68,0);
  }
  virtual(actor,s.field0,0x1f8);
 }
 function runYarn(actor){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;if(!heap)fail('shared actor heap');
  const raw=heap.registerStackStorage(new Uint8Array(0x38)),views=createNativeHeapRecordViews(heap,raw),point=views.record(0x20,8),bounds=views.record(0x28,16);
  // Native propagation drops automatic storage without invoking local destructors.
  // Ordinary host-contract failures retain the reached prefix for diagnosis.
  try{
  if(world.runNativeBallUpdate===undefined)runBall(actor);else call('runNativeBallUpdate',actor,updateScenePhase);
  for(let i=9;i>0;i--){s[`field${(0x3c74+i*8).toString(16)}`]=s[`field${(0x3c74+(i-1)*8).toString(16)}`];s[`field${(0x3c78+i*8).toString(16)}`]=s[`field${(0x3c78+(i-1)*8).toString(16)}`];}
  let dx=0,dy=0;
  if(!nil(s.field3ba4)){
   const r=createNativeHeapRecordViews(heap,s.field3ba0).record(0,16),x=midpoint(r.field8,r.field0),y=midpoint(r.field4,r.fieldc),out=virtual(actor,s.field0,0x34,point);
   dx=(x-out.field0)|0;dy=(y-out.field4)|0;point.field0=dx;point.field4=dy;
  }
  s.field3c74=dx;s.field3c78=dy;
  let r=virtual(actor,s.field0,0x28);for(const key of ['field0','field8','field4','fieldc'])bounds[key]=r[key];
  r=virtual(actor,s.field0,0x28);let x=midpoint(r.field8,r.field0),y=midpoint(r.field4,r.fieldc),length=0;
  const alternate=(1-s.field3ccc)|0;s.field3ccc=alternate;const limit=s.field3cc8;
  for(let i=0;i<10;i++){
   const yy=s[`field${(0x3c78+i*8).toString(16)}`],xx=s[`field${(0x3c74+i*8).toString(16)}`];
   length=(length+((xx^(xx>>31))-(xx>>31))+((yy^(yy>>31))-(yy>>31)))|0;
   if(length>=limit)break;
   let bendX=(x+half(xx))|0,bendY=(y+half(yy))|0;
   x=(x+xx)|0;y=(y+yy)|0;
   if((alternate+i)&1){bendX=(bendX+quarter(yy))|0;bendY=(bendY-quarter(xx))|0;}
   else{bendX=(bendX-quarter(yy))|0;bendY=(bendY+quarter(xx))|0;}
   bounds.field0=Math.min(bounds.field0,x,bendX);bounds.field4=Math.min(bounds.field4,y,bendY);
   bounds.field8=Math.max(bounds.field8,x,bendX);bounds.fieldc=Math.max(bounds.fieldc,y,bendY);
  }
  bounds.field0=(bounds.field0-14)|0;bounds.field4=(bounds.field4-14)|0;bounds.field8=(bounds.field8+14)|0;bounds.fieldc=(bounds.fieldc+14)|0;
  virtual(actor,s.field0,0x48,bounds,0);
  r=virtual(actor,s.field0,0x28);const centerX=midpoint(r.field8,r.field0),centerY=midpoint(r.field4,r.fieldc);
  if(x!==centerX||y!==centerY)virtual(actor,s.field0,0x4c,1);
  heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function* invokeTask(actor,capturedHost,slot){
  if(nativeAdoptionBallHostKind(capturedHost)!=='snwb')return invoke(actor,capturedHost,slot);
  const snow=createNativeSnowball(world,virtual);
  if(slot===0)return snow.runClicks(actor,a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return yield* snow.runUpdateTask(actor,function*(a){if(world.runNativeToyAlpoUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeToyAlpoUpdate',a));else yield* createNativePetUpdate(a,world,updateScenePhase).runAlpoUpdateTask();virtual(a,a.execution.field0,0x1f8);});
  fail('Snowball Host phase0/4/8');
 }
 function invoke(actor,capturedHost,slot){
  const kind=nativeAdoptionBallHostKind(capturedHost);
  if(kind==='snwb')return runNativeSynchronousTask(invokeTask(actor,capturedHost,slot));
  if(kind==='flag'||kind==='chew'||kind==='toss'||kind==='beach'||kind==='ragdoll'||kind==='plush'||kind==='boom'||kind==='crab'||kind==='bttl'||kind==='fthr'||kind==='fbug'||kind==='hoop'){
   // Sprite_Chew (and both ragdoll modules) keep ToySprite58bd00; Sprite_Toss4a5240, Beach Ball100013f0, the Plush modules, the Red Boomerang (100013f0) and Sprite_Crab (497890) replace it.
   const overrides=createNativeToyClassOverrides(world,updateScenePhase);
   if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase,overrides.virtual).runInputPhase();
   if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
   if(slot===8)return overrides.runUpdate(actor,kind);
   fail('Host phase0/4/8');
  }
  if(kind!=='yarn'&&kind!=='star')fail('canonical Yarn/Star captured Host');
  if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return kind==='yarn'?runYarn(actor):runBall(actor);
  fail('Host phase0/4/8');
 }
 return{invoke,invokeTask,runYarn,runBall,virtual};
}
