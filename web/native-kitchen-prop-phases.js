import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,nativeKitchenPropView,createNativeKitchenProp} from './native-kitchen-props.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Kitchen.env Host receivers are actor+3430: window RunClicks 10001600 and
// RunUpdate 10001890; sink RunClicks is AlpoSprite 4a7070 and RunUpdate
// 10001ed0; +4 is AlpoSprite::RunAlways 4a7500 for both. Root +74: window
// 100019f0 forwards to AlpoSprite::Draw 4ac7e0; sink Draw 100022a0.
export function createNativeKitchenPropPhases(world,updateScenePhase){
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native Kitchen prop phases require ${name}.`);const result=fn.call(world,...args);if(result?.then)throw Error(`Native Kitchen prop phases require synchronous ${name}.`);return result;};
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),nil=x=>x===null||x===0;
 const owner=(actor,kind)=>actor instanceof Uint8Array?nativeKitchenPropView(actor,kind):actor;
 function virtual(actor,table,slot,...args){if(world.invokeNativeKitchenPropPhaseVirtual!==undefined)return call('invokeNativeKitchenPropPhaseVirtual',actor,table,slot,...args);const kind=nativeKitchenPropKind(table);if(kind&&slot===0x21c)return actor.execution.field3c38;if(kind&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(kind&&slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);if(kind)return createNativeKitchenProp(world,table).invoke(actor,table,slot,...args);return call('invokeUnknownNativeKitchenPropPhaseVirtual',actor,table,slot,...args);}
 const child=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Kitchen prop phases require CRT rand.');return n;};
 const shell=()=>call('getShlGlobals');
 const empty=()=>{const value=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(value===undefined)throw Error('Native Kitchen prop phases require original EmptySprite singleton.');return value;};
 const notify=(event,actor)=>world.notifyNativeKitchenPropEvent===undefined?createNativeAlpoDestruction(world).notify(event,actor,empty(),0):call('notifyNativeKitchenPropEvent',event,actor,empty(),0); //PushEventToAllPetz 4cefd0
 function automatic(actor,size,body){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeKitchenPropsStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Kitchen prop phases require exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function* base(actor){if(world.runNativeKitchenPropBaseUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeKitchenPropBaseUpdate',actor,updateScenePhase));else yield* createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdateTask();}
 // 10001890: ambient sounds only when +3c62 enabled them; the frame follows +3c60.
 function* windowUpdateTask(actor){const {raw,v,h,release}=automatic(actor,20,0),s=actor.execution;
  try{yield* base(actor);
   const initiallyOpen=s.flag3c60!==0;
   if(initiallyOpen&&((shell().field368|0)%20)===0){
    if(s.flag3c61!==0){if((Number(child(actor,0x2b8,30))&255)!==0){const table=s.field0,index=(random()>>2)%13;virtual(actor,table,0x2a4,v.record(0,20),index,0,100,0,0);}s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,90))&255:0;}
    else s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,3))&255:0;
   }
   const name=initiallyOpen&&s.flag3c60!==0?'OpenA':'ClosedA',index=frames.find(s.field3c24,name);s.field3c24.field112=index;const table=s.field0,rect=frames.namedRectangle(s.field3c24,v.record(0,16),name);virtual(actor,table,0x2c,rect);child(actor,0x1f8);release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 const inside=(x,y,r)=>(x|0)>=(r.field0|0)&&(x|0)<(r.field8|0)&&(y|0)>=(r.field4|0)&&(y|0)<(r.fieldc|0);
 // 10001600: a window ignores presses over either handle's ClosedA frame (each
 // bounds query is made twice in the original); handles skip those tests.
 function windowClicks(actor){const {v,release}=automatic(actor,0x18),s=actor.execution;
  try{
   if(world.runNativeKitchenPropBaseInput!==undefined)call('runNativeKitchenPropBaseInput',actor,updateScenePhase);else createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
   if(!nil(child(actor,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc)||shell().flag2da===0||shell().flag2db!==0){release();return;}
   const rect=child(actor,0x28),mouse=shell();if(!inside(mouse.field2f8,mouse.field2fc,rect)){release();return;}
   for(const offset of['field3c64','field3c68']){
    if(s.flag3c6c!==0)continue;
    for(let n=0;n<2;n++){const m=shell(),bounds=frames.namedRectangle(s[offset],v.record(4,16),'ClosedA');if(inside(m.field2f8,m.field2fc,bounds)){release();return;}}
   }
   const out=v.record(4,20);let event;
   if(s.flag3c60!==0){s.flag3c60=0;child(actor,0x2a4,out,14,0,100,0,0);event=0x12;}
   else{s.flag3c60=1;child(actor,0x2a4,out,13,0,100,0,0);s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,25))&255:0;event=0x11;}
   notify(event,actor);child(actor,0x4c,1);shell().field514=10;release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 const handleActive=handle=>{const h=owner(handle,'window');return Number(virtual(h,h.execution.field0,0x1e4))&255;};
 // 10001ed0: follow both handles, start/stop the pour loop, then step the strip.
 function* sinkUpdateTask(actor){const {v,release,h}=automatic(actor,20),s=actor.execution,out=v.record(0,20),sound=(index,loop=0)=>child(actor,0x2a4,out,index,loop,100,0,0);
  try{yield* base(actor);
   for(const [handle,flag]of[['field3c68','flag3c60'],['field3c6c','flag3c61']]){
    if(nil(s[handle]))continue;const previous=s[flag];if(handleActive(s[handle])===previous)continue;
    if(previous!==0)sound(((random()>>2)&1)+2);else sound(0);
    s[flag]=handleActive(s[handle]);
   }
   if(s.flag3c62!==0){
    if(s.flag3c60===0&&s.flag3c61===0){
     s.flag3c62=0;s.flag3c63=0;const loop=createNativeHeapRecordViews(h,h.owner(actor.execution)).record(0x3c74,20),fr=createNativeFamilyRoomBackgroundPhases(world,updateScenePhase);
     if(Number(world.isNativeKitchenSoundHandleValid===undefined?fr.valid(actor,loop):call('isNativeKitchenSoundHandleValid',actor,loop))&255){if(world.stopNativeKitchenSound===undefined)fr.stop(actor,loop);else call('stopNativeKitchenSound',actor,loop);} //DxSHandle::IsValid 42eb80, XSound::XSoundStop 48c810
     notify(0x12,actor);
    }else{const time=s.field3c70;if((time|0)<(shell().field368|0)&&(time|0)!==-1){s.field3c70=-1;const returned=child(actor,0x2a4,out,1,1,100,0,0);h.bytes(actor,0x3c74,20).set(h.bytes(returned,0,20));}} //rep movsd: 20-byte handle
   }else if(s.flag3c60!==0||s.flag3c61!==0){s.flag3c62=1;playback.selectNamed(s.field3c24,'PourA');s.field3c70=(shell().field368+2)|0;notify(0x11,actor);}
   if(s.field3c88===shell().field368)sound(((random()>>2)&1)+4);
   const stack=s.field3c24.field114;
   if((stack.field90|0)<=(stack.field98|0)){
    if(s.flag3c62!==0)playback.selectNamed(s.field3c24,'PourB');
    else if(s.flag3c63!==0){if(s.field3c64!==0)s.field3c64=Math.max((s.field3c64-1)|0,0);else{s.field3c64=(((random()>>2)%100)+200)|0;playback.selectNamed(s.field3c24,'DripA');s.field3c88=(shell().field368+10)|0;}}
    else{s.flag3c63=1;playback.selectNamed(s.field3c24,'PourC');playback.selectNamed(s.field3c24,'DripA');s.field3c88=(shell().field368+12)|0;}
   }
   child(actor,0x1f8);release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 function* invokeHostTask(actor,table,slot){const kind=nativeKitchenPropHostKind(table);if(!kind)return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeKitchenPropHostPhase',actor,table,slot));actor=owner(actor,kind);
  if(slot===0)return kind==='window'?windowClicks(actor):createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8&&kind==='vaselid'){yield* base(actor);child(actor,0x1f8);return;} //Sprite_StaticVaseLid Host 5c53bc+8: ToySprite::RunUpdate 58bd00
  if(slot===8&&kind==='yardleaf'){yield* base(actor);child(actor,0x1f8);return;} //Back Yard Sprite_BackyardProp Host 66a4+8 10001720: AlpoSprite::RunUpdate, then +1f8
  if(slot===8&&kind==='yardprop'){yield* base(actor);createNativeKitchenProp(world,actor.execution.field0).propAfterUpdate(actor);return;} //Sprite_Prop::RunUpdate 4e9c50
  if(slot===8)return yield* (kind==='window'?windowUpdateTask(actor):sinkUpdateTask(actor));
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeKitchenPropHostPhase',actor,table,slot));}
 const invokeHost=(...args)=>runNativeSynchronousTask(invokeHostTask(...args));
 // Root +74 and the shared draw-region slots.
 function invoke(actor,table,slot,...args){const kind=nativeKitchenPropKind(table);if(!kind)return call('invokeUnknownNativeKitchenPropDrawingVirtual',actor,table,slot,...args);actor=owner(actor,kind);const drawing=createNativeToyDrawing(world);
  if(slot===0x74&&(kind==='window'||kind==='yardleaf'||kind==='yardprop'))return drawing.drawAlpo(actor,...args); //Back Yard 10001740 and Sprite_Prop: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&kind==='vaselid'){const s=actor.execution;if(nil(s.field3c24)||!(s.flag3c60&255))return;return drawing.drawAlpo(actor,...args);} //58b570
  if(slot===0x74){const s=actor.execution,strip=s.field3c24,current=(strip.field112<<16)>>16;if(current===((frames.find(strip,'SinkA')<<16)>>16))return;
   const {v,release}=automatic(actor,0x10);try{const rect=frames.rectangle(strip,v.record(0,16),current);const result=drawing.drawAlpo(actor,rect,rect,args[2],args[3]);release();return result;}catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}}
  return drawing.invoke(actor,table,slot,...args);
 }
 return{invokeHost,invokeHostTask,invoke,virtual,windowUpdateTask,sinkUpdateTask,windowClicks};
}
