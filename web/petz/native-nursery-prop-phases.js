import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {nativeNurseryPropKind,nativeNurseryPropHostKind} from './native-nursery-prop-construction.js';
import {createNativeNurseryProps} from './native-nursery-props.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
const handles=new WeakMap();
// Nursery DLL zero-initialized sound handle7820, shared by all Mobile instances
// of this loaded module, independently for each native runtime.
export function nativeNurseryMobileSoundHandle(actor,module=actor.execution.field0.module){const h=nativeRuntimeMemoryFor(actor);let modules=handles.get(h);if(!modules){modules=new WeakMap();handles.set(h,modules);}if(!modules.has(module))modules.set(module,createNativeHeapRecordViews(h,h.registerStaticStorage(new Uint8Array(20))).record(0,20));return modules.get(module);}
export function createNativeNurseryPropPhases(world,updateScenePhase){
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native Nursery prop phases require ${name}.`);const result=fn.call(world,...args);if(result?.then)throw Error(`Native Nursery prop phases require synchronous ${name}.`);return result;};
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),props=createNativeNurseryProps(world);
 function virtual(actor,table,slot,...args){if(world.invokeNativeNurseryPropPhaseVirtual!==undefined)return call('invokeNativeNurseryPropPhaseVirtual',actor,table,slot,...args);if(nativeNurseryPropKind(table)&&slot===0x21c)return actor.execution.field3c38;if(nativeNurseryPropKind(table)&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(nativeNurseryPropKind(table)&&slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);return props.invoke(actor,table,slot,...args);}
 const child=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 function* updateTask(actor,kind,module=actor.execution.field0.module){const h=nativeRuntimeMemoryFor(actor),size=kind==='window'?20:60,bytes=call('getNativeNurseryPropsStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Nursery update requires exact automatic bytes.');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),s=actor.execution;
  // Window sound and RECT are the same live20-byte union.
  if(kind==='window')v.record(0,20);
  try{
   if(world.runNativeNurseryPropBaseUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeNurseryPropBaseUpdate',actor,updateScenePhase));else yield* createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdateTask();
   if(kind==='window'){
    const initiallyOpen=s.flag3c60!==0;
    if(initiallyOpen&&((call('getShlGlobals').field368|0)%20)===0){
     if(s.flag3c61!==0){if((Number(child(actor,0x2b8,30))&255)!==0){const table=s.field0,index=((call('nextRandom')|0)>>2)%13,area=s.field3b64??world.global66a820;if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true){const out=v.record(0,20);virtual(actor,table,0x2a4,out,index,0,100,0,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out,actor);}}s.flag3c61=Number(child(actor,0x2b8,90))&255;}
     else s.flag3c61=Number(child(actor,0x2b8,3))&255;
    }
    const name=initiallyOpen&&s.flag3c60!==0?'OpenA':'ClosedA',index=frames.find(s.field3c24,name),selected=s.field3c24;selected.field112=index;const table=s.field0,result=frames.namedRectangle(s.field3c24,v.record(0,16),name);virtual(actor,table,0x2c,result);child(actor,0x1f8);
   }else{
    const film=s.field3c24,stack=film.field114,count=stack.field90,position=stack.field98;
    if((count|0)<=(position|0)){
     const mode=s.field3c60;
     if(mode===3){const index=frames.find(film,'StartA');s.field3c24.field112=index;s.field3c60=0;createNativeDownloadAreaSound(world).stop(s);child(actor,0x2a4,v.record(0,20),3,0,100,0,0);child(actor,0x1f8);h.releaseStackStorage(raw);return;}
     if(mode===2){playback.selectNamed(film,'TurnA');child(actor,0x1f8);h.releaseStackStorage(raw);return;}
     if(mode===1){playback.selectNamed(film,'TurnA');s.field3c60=2;child(actor,0x2a4,v.record(20,20),0,0,100,0,0);call('nextRandom');const result=child(actor,0x2a4,v.record(40,20),1,1,100,0,0),destination=nativeNurseryMobileSoundHandle(actor,module);for(const key of ['field0','field4','field8','fieldc','field10'])destination[key]=result[key];}
    }
    child(actor,0x1f8);
   }
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function clicks(actor,kind){
  const h=nativeRuntimeMemoryFor(actor),s=actor.execution;let raw=null,out;
  if(kind==='window'){const bytes=call('getNativeNurseryPropsStackBytes',actor,20);if(!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native Window clicks require20 automatic bytes.');raw=h.registerStackStorage(bytes);out=createNativeHeapRecordViews(h,raw).record(0,20);}
  try{
   if(world.runNativeNurseryPropBaseInput!==undefined)call('runNativeNurseryPropBaseInput',actor,updateScenePhase);else createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
   let eligible=true;if(kind==='window'){const holder=child(actor,0x21c);eligible=holder===null||holder===0;if(eligible){const value=world.global66a088.fieldc;eligible=value===null||value===0;}if(eligible){const value=world.global66a098.fieldc;eligible=value===null||value===0;}}
   if(eligible){const getter=world.getShlGlobals;if(typeof getter!=='function')throw Error('Native Nursery clicks require getShlGlobals.');
    if(getter.call(world).flag2da!==0&&getter.call(world).flag2db===0){const mouse=getter.call(world),rectangle=child(actor,0x28),x=mouse.field2f8;
     if(x>=rectangle.field0&&x<rectangle.field8){const y=mouse.field2fc;if(y>=rectangle.field4&&y<rectangle.fieldc){
      if(kind==='window'){let event;if(s.flag3c60!==0){s.flag3c60=0;child(actor,0x2a4,out,14,0,100,0,0);event=18;}else{s.flag3c60=1;child(actor,0x2a4,out,13,0,100,0,0);s.flag3c61=Number(child(actor,0x2b8,25))&255;event=17;}
       const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)throw Error('Native Window clicks require original EmptySprite singleton.');if(world.notifyNativeNurseryPropEvent===undefined)createNativeAlpoDestruction(world).notify(event,actor,empty,0);else call('notifyNativeNurseryPropEvent',event,actor,empty,0);child(actor,0x4c,1);getter.call(world).field514=10;
      }else{const mode=s.field3c60;if(mode===0){playback.selectNamed(s.field3c24,'StartA');s.field3c60=1;}else if(mode===2){playback.selectNamed(s.field3c24,'EndA');s.field3c60=3;}}
     }}
    }
   }
   if(raw!==null)h.releaseStackStorage(raw);
  }catch(error){if(raw!==null&&Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function* invokeHostTask(actor,table,slot){const kind=nativeNurseryPropHostKind(table);if(!kind)return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeNurseryPropHostPhase',actor,table,slot));if(slot===0)return clicks(actor,kind);if(slot===8)return yield* updateTask(actor,kind,table.module);if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeNurseryPropHostPhase',actor,table,slot));}
 const invokeHost=(...args)=>runNativeSynchronousTask(invokeHostTask(...args));
 const invoke=(actor,table,slot,...args)=>createNativeToyDrawing(world).invoke(actor,table,slot,...args);
 return{invokeHost,invokeHostTask,invoke,virtual,updateTask,clicks};
}
