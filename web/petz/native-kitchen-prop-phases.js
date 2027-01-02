import {nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,nativeKitchenPropView,createNativeKitchenProp} from './native-kitchen-props.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
// Kitchen.env Host receivers are actor+3430: window RunClicks 10001600 and
// RunUpdate 10001890; sink RunClicks is AlpoSprite 4a7070 and RunUpdate
// 10001ed0; +4 is AlpoSprite::RunAlways 4a7500 for both. Root +74: window
// 100019f0 forwards to AlpoSprite::Draw 4ac7e0; sink Draw 100022a0.
const KNIGHT_CHILDREN=['knightarm','knightarmhead','knighthead','knightblue','knightrock','knightpaper','knightscissor','knightred','knightscoreboard'];
// Keep only the last one-shot drip handle, separately from the native pour loop.
const sinkDripSounds=new WeakMap();
// Each restored open-window knob frame contains one detached opaque pixel.
// The left window repeats that pixel behind its knob, so its repair supplies
// the surrounding garden color. Keep all frame bounds for fixture lighting.
const restoredKitchenFrames=new WeakMap();
const restoredKitchenRepairs={KnobA:[1,2,452,121,48,18,45,6,null],KnobB:[1,2,542,120,50,21,3,4,null],OpenA:[0,1,366,0,155,133,131,127,137]};
function restoredKitchenFrame(film,index,name){
 if(film.fieldc!==1)return film;
 const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
 const [relative,frames,x,y,width,height,col,row,color]=restoredKitchenRepairs[name];
 let sprite,selected;
 for(let i=0;i<shared.field88;i++){
  const entry=memory?memory.readPointer(vector,i*4):vector[i];
  if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;selected=i;break;}
 }
 if(!sprite||sprite.field1c!==frames||index!==sprite.field14+relative)return film;
 const cached=restoredKitchenFrames.get(sprite);if(cached)return cached;
 const descriptor=sprite.field18.subarray(relative*24,(relative+1)*24),view=new DataView(descriptor.buffer,descriptor.byteOffset,24);
 if(view.getInt16(0,true)!==x||view.getInt16(2,true)!==y||view.getUint16(10,true)!==width||view.getUint16(8,true)!==height||view.getUint32(20,true)!==1)return film;
 const source=sprite.field8,start=view.getUint32(12,true),length=new DataView(source.buffer,source.byteOffset+start,4).getUint32(0,true),end=start+length,target=row*width+col;
 let read=start+4,pixel=0;
 while(read<end){
  const control=source[read++],count=(control&127)||128;
  if(!(control&128)&&target>=pixel&&target<pixel+count){
   let out;
   if(color!==null){out=source.slice(start,end);out[read-start+target-pixel]=color;}
   else{
    const before=target-pixel,after=count-before-1,stream=new Uint8Array(length+2);
    let write=read-start-1;stream.set(source.subarray(start+4,read-1),4);
    if(before){stream[write++]=before;stream.set(source.subarray(read,read+before),write);write+=before;}
    stream[write++]=129;
    if(after){stream[write++]=after;stream.set(source.subarray(read+before+1,read+count),write);write+=after;}
    stream.set(source.subarray(read+count,end),write);write+=end-read-count;
    new DataView(stream.buffer).setUint32(0,write,true);out=stream.subarray(0,write);
   }
   const bytes=sprite.field18.slice(),payload=new Uint8Array(source.length+out.length);
   payload.set(source);payload.set(out,source.length);new DataView(bytes.buffer).setUint32(relative*24+12,source.length,true);
   const entries=Array.from({length:shared.field88},(_,i)=>memory?memory.readPointer(vector,i*4):vector[i]);
   entries[selected]={field0:sprite.field0,field4:payload.length,field8:payload,fieldc:sprite.fieldc,
    field10:sprite.field10,field14:sprite.field14,field18:bytes,field1c:sprite.field1c,field20:sprite.field20,field24:sprite.field24};
   const result={fieldc:1,field112:index,field148:{field84:entries,field88:shared.field88,fixtureMaterialSource:shared.fixtureMaterialSource??shared}};
   restoredKitchenFrames.set(sprite,result);return result;
  }
  pixel+=count;if(!(control&128))read+=count;
 }
 return film;
}
export function createNativeKitchenPropPhases(world,updateScenePhase){
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native Kitchen prop phases require ${name}.`);const result=fn.call(world,...args);if(result?.then)throw Error(`Native Kitchen prop phases require synchronous ${name}.`);return result;};
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),nil=x=>x===null||x===0;
 const owner=(actor,kind)=>actor instanceof Uint8Array?nativeKitchenPropView(actor,kind):actor;
 function virtual(actor,table,slot,...args){if(world.invokeNativeKitchenPropPhaseVirtual!==undefined)return call('invokeNativeKitchenPropPhaseVirtual',actor,table,slot,...args);const kind=nativeKitchenPropKind(table);if(kind&&slot===0x21c)return actor.execution.field3c38;if(kind==='sink'&&slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);if(kind&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(kind&&slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);if(kind&&(slot===0x1bc||slot===0x1a4))return createNativeAlpoDropTargets(world,virtual).invoke(actor,table,slot,...args);if(kind)return createNativeKitchenProp(world,table).invoke(actor,table,slot,...args);if(world.invokeUnknownNativeKitchenPropPhaseVirtual===undefined)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);return call('invokeUnknownNativeKitchenPropPhaseVirtual',actor,table,slot,...args);}
 // A released clock hand asks every drop candidate +1bc/+1a4: a scene prop through the
 // drop-target bodies, any other sprite (a pet, a toy, the Case) as a dropped toy's input phase asks it.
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
    if(s.flag3c61!==0){if((Number(child(actor,0x2b8,30))&255)!==0){const table=s.field0,index=(random()>>2)%13,area=s.field3b64??world.global66a820;if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true){const out=v.record(0,20);virtual(actor,table,0x2a4,out,index,0,100,0,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out,actor);}}s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,90))&255:0;}
    else s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,3))&255:0;
   }
   if(world.restoredRoomSet?.Kitchen){child(actor,0x1f8);release();return;}
   const name=initiallyOpen&&s.flag3c60!==0?'OpenA':'ClosedA',index=frames.find(s.field3c24,name);s.field3c24.field112=index;const table=s.field0,rect=frames.namedRectangle(s.field3c24,v.record(0,16),name);virtual(actor,table,0x2c,rect);child(actor,0x1f8);release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 const inside=(x,y,r)=>(x|0)>=(r.field0|0)&&(x|0)<(r.field8|0)&&(y|0)>=(r.field4|0)&&(y|0)<(r.fieldc|0);
 // 10001600: a window ignores presses over either handle's ClosedA frame (each
 // bounds query is made twice in the original); handles skip those tests.
 function windowClicks(actor){const {h,raw,v,release}=automatic(actor,0x18),s=actor.execution;
  try{
   if(world.runNativeKitchenPropBaseInput!==undefined)call('runNativeKitchenPropBaseInput',actor,updateScenePhase);else createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
   if(!nil(child(actor,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc)||shell().flag2da===0||shell().flag2db!==0){release();return;}
   const rect=child(actor,0x28),mouse=shell();if(!inside(mouse.field2f8,mouse.field2fc,rect)){release();return;}
   if(world.restoredRoomSet?.Kitchen){
    // Both windows receive RunClicks, even when the sink already handled this press.
    const sink=s.field3b64?.fieldc80;
    if(sink&&taps.some(([name])=>inside(mouse.field2f8,mouse.field2fc,knobRect(sink,v,name)))){release();return;}
   }else for(const offset of['field3c64','field3c68']){
    if(s.flag3c6c!==0)continue;
    for(let n=0;n<2;n++){const m=shell(),bounds=frames.namedRectangle(s[offset],v.record(4,16),'ClosedA');if(inside(m.field2f8,m.field2fc,bounds)){release();return;}}
   }
   const out=createNativeHeapRecordViews(h,raw).record(4,20);let event; //the 20-byte handle overlaps the ClosedA rectangle record at +4: a fresh view, not the cached 16-byte one
   if(s.flag3c60!==0){s.flag3c60=0;child(actor,0x2a4,out,14,0,100,0,0);event=0x12;}
   else{s.flag3c60=1;child(actor,0x2a4,out,13,0,100,0,0);s.flag3c61=s.flag3c62!==0?Number(child(actor,0x2b8,25))&255:0;event=0x11;}
   notify(event,actor);child(actor,0x4c,1);shell().field514=10;release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 // Sprite_SalonDoor RunClicks 10001980: AlpoSprite::RunClicks, then (nothing held, a press inside the
 // window) open or close it: sound 0 (KTCH_WINDOWOPEN) and event 0x11, or sound 1 and 0x12.
 function salonDoorClicks(actor){const {h,raw,v,release}=automatic(actor,0x14),s=actor.execution;
  try{createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
   if(!nil(child(actor,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc)||shell().flag2da===0||shell().flag2db!==0){release();return;}
   const rect=child(actor,0x28),mouse=shell();if(!inside(mouse.field2f8,mouse.field2fc,rect)){release();return;}
   const open=s.flag3c60!==0;s.flag3c60=open?0:1;child(actor,0x2a4,v.record(0,20),open?1:0,0,100,0,0);notify(open?0x12:0x11,actor);child(actor,0x4c,1);shell().field514=10;release();
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 const taps=[['KnobA','flag3c60','field3c68'],['KnobB','flag3c61','field3c6c']];
 function knobRect(actor,v,name){
  // The sink's draw rect follows the water frame. Both knob positions are stored in room coordinates.
  const strip=actor.execution.field3c24,anchor=frames.rectangle(strip,v.record(0,16),strip.field112),actual=child(actor,0x28);
  const dx=actual.field0-anchor.field0,dy=actual.field4-anchor.field4;
  const rect=frames.namedRectangle(strip,v.record(0,16),name);
  rect.field0+=dx;rect.field8+=dx;rect.field4+=dy;rect.fieldc+=dy;return rect;
 }
 function sinkClicks(actor){
  if(world.runNativeKitchenPropBaseInput!==undefined)call('runNativeKitchenPropBaseInput',actor,updateScenePhase);else createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  const mouse=shell();if(!nil(child(actor,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc)||!mouse.flag2da||mouse.flag2db)return;
  const {v,release}=automatic(actor,52);try{for(const [name,flag] of taps){
   const rect=knobRect(actor,v,name);if(!inside(mouse.field2f8,mouse.field2fc,rect))continue;
   const wasOpen=actor.execution[flag];actor.execution[flag]=Number(!wasOpen);
   child(actor,0x2a4,v.record(32,20),wasOpen?2+((random()>>2)&1):0,0,100,0,0);
   child(actor,0x48,rect,1);break;
  }}finally{release();}
 }
 const handleActive=handle=>{const h=owner(handle,'window');return Number(virtual(h,h.execution.field0,0x1e4))&255;};
 function idleSink(actor,rect){
  const s=actor.execution,strip=s.field3c24,idle=frames.find(strip,'SinkA');
  if(strip.field112!==idle){
   frames.rectangle(strip,rect,strip.field112);
   const dx=s.field140-rect.field0,dy=s.field144-rect.field4;
   frames.namedRectangle(strip,rect,'SinkA');
   rect.field0+=dx;rect.field8+=dx;rect.field4+=dy;rect.fieldc+=dy;
   frames.select(strip,idle);child(actor,0x2c,rect);
  }else frames.select(strip,idle);
 }
 // 10001ed0: follow both handles, start/stop the pour loop, then step the strip.
 function* sinkUpdateTask(actor){const {v,release,h}=automatic(actor,20),s=actor.execution,out=v.record(0,20),sound=(index,loop=0)=>child(actor,0x2a4,out,index,loop,100,0,0);
  try{yield* base(actor);
   if(!world.restoredRoomSet?.Kitchen)for(const [handle,flag]of[['field3c68','flag3c60'],['field3c6c','flag3c61']]){
    if(nil(s[handle]))continue;const previous=s[flag];if(handleActive(s[handle])===previous)continue;
    if(previous!==0)sound(((random()>>2)&1)+2);else sound(0);
    s[flag]=handleActive(s[handle]);
   }
   const leaking=world.nativeGameplay?.leakingFaucet!==false;
   if(!leaking){
    const drip=sinkDripSounds.get(actor);
    if(drip){
     h.bytes(out,0,20).set(drip);const fr=createNativeFamilyRoomBackgroundPhases(world,updateScenePhase);
     if(Number(world.isNativeKitchenSoundHandleValid===undefined?fr.valid(actor,out):call('isNativeKitchenSoundHandleValid',actor,out))&255){if(world.stopNativeKitchenSound===undefined)fr.stop(actor,out);else call('stopNativeKitchenSound',actor,out);}
     sinkDripSounds.delete(actor);
    }
    s.field3c88=-1;
    // Remove a queued idle drip before a newly opened tap appends PourA.
    if(s.flag3c62===0)idleSink(actor,out);
   }
   if(s.flag3c62!==0){
    if(s.flag3c60===0&&s.flag3c61===0){
     s.flag3c62=0;s.flag3c63=0;const loop=createNativeHeapRecordViews(h,h.owner(actor.execution)).record(0x3c74,20),fr=createNativeFamilyRoomBackgroundPhases(world,updateScenePhase);
     if(Number(world.isNativeKitchenSoundHandleValid===undefined?fr.valid(actor,loop):call('isNativeKitchenSoundHandleValid',actor,loop))&255){if(world.stopNativeKitchenSound===undefined)fr.stop(actor,loop);else call('stopNativeKitchenSound',actor,loop);} //DxSHandle::IsValid 42eb80, XSound::XSoundStop 48c810
     notify(0x12,actor);
    }else{const time=s.field3c70;if((time|0)<(shell().field368|0)&&(time|0)!==-1){s.field3c70=-1;const returned=child(actor,0x2a4,out,1,1,100,0,0);h.bytes(actor,0x3c74,20).set(h.bytes(returned,0,20));}} //rep movsd: 20-byte handle
   }else if(s.flag3c60!==0||s.flag3c61!==0){s.flag3c62=1;playback.selectNamed(s.field3c24,'PourA');s.field3c70=(shell().field368+2)|0;notify(0x11,actor);}
   if(!leaking&&s.flag3c62===0){
    s.flag3c63=1;idleSink(actor,out);
    child(actor,0x1f8);release();return;
   }
   if(leaking&&s.field3c88===shell().field368){const handle=sound(((random()>>2)&1)+4);sinkDripSounds.set(actor,h.bytes(handle,0,20).slice());}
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
  if(kind==='salonclosetcase'){const closet=createNativeKitchenProp(world,actor.execution.field0);if(slot===0)return closet.runClicks(actor,a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===4)return yield* closet.runAlwaysTask(actor,function*(a){createNativePetUpdatePhases(a,world,updateScenePhase).runHistoryPhase();});if(slot===8)return yield* closet.runUpdateTask(actor,base);}
  if(slot===4&&kind==='legacysnowflake')return yield* nativeScenePropModule(kind).factory(world).hostAlwaysTask(actor,a=>createNativePetUpdatePhases(a,world,updateScenePhase).runHistoryPhase());
  if(slot===0&&kind==='snowground')return createNativeKitchenProp(world,actor.execution.field0).runClicks(actor,a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===0&&kind==='salondoor')return salonDoorClicks(actor);
  if(slot===0&&kind==='circusart')return nativeScenePropModule(kind).factory(world).artClicks(actor); //Circus ArtPart2ae0 has no inherited click call
  if(slot===0&&kind==='westhandle')return nativeScenePropModule(kind).factory(world).handleClicks(actor,a=>world.runNativeKitchenPropBaseInput!==undefined?call('runNativeKitchenPropBaseInput',a,updateScenePhase):createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===0&&kind==='westgopher')return nativeScenePropModule(kind).factory(world).clicks(actor,a=>world.runNativeKitchenPropBaseInput!==undefined?call('runNativeKitchenPropBaseInput',a,updateScenePhase):createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===0&&kind==='westposter')return nativeScenePropModule(kind).factory(world).clicks(actor);
  if(slot===0&&kind==='westdoor')return nativeScenePropModule(kind).factory(world).doorClicks(actor,a=>world.runNativeKitchenPropBaseInput!==undefined?call('runNativeKitchenPropBaseInput',a,updateScenePhase):createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase());
  if(slot===0&&kind==='circuspump')return nativeScenePropModule(kind).factory(world).clicks(actor);
  if(slot===0&&(kind==='knightrock'||kind==='knightpaper'||kind==='knightscissor'))return nativeScenePropModule(kind).factory(world).clicks(actor,a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase()); //Mr Knight 58c830/58cb80/58cef0
  if(slot===0&&(kind==='ocbutton'||kind==='ocselector'))return nativeScenePropModule(kind).factory(world).clicks(actor,a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,virtual).runInputPhase()); //obstacle course 585080/585650
  if(slot===0&&kind==='sink'&&world.restoredRoomSet?.Kitchen)return sinkClicks(actor);
  if(slot===0)return kind==='window'?windowClicks(actor):createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8&&kind==='snowground'){yield* base(actor);return;} //EXE Sprite_Snow Host+8 inherits Alpo Update
  if(slot===8&&kind==='vaselid'){yield* base(actor);child(actor,0x1f8);return;} //Sprite_StaticVaseLid Host 5c53bc+8: ToySprite::RunUpdate 58bd00
  if(slot===8&&kind==='yardleaf'){yield* base(actor);child(actor,0x1f8);return;} //Back Yard Sprite_BackyardProp Host 66a4+8 10001720: AlpoSprite::RunUpdate, then +1f8
  // AsianTemple: Sprite_AT_Weather 10001990 (nothing while hidden; the group again when played out,
  // then AlpoSprite::RunUpdate and +1f8), Sprite_DayToCloudy_AT 10001d80 (+1f8 only) and
  // Sprite_SleepingMonkey 10001560 (AlpoSprite::RunUpdate, the idle replay, +1f8).
  if(slot===8&&kind==='atweather'){if(!(actor.execution.flag3c60&255))return;createNativeKitchenProp(world,actor.execution.field0).weatherBeforeUpdate(actor);yield* base(actor);child(actor,0x1f8);return;}
  if(slot===8&&kind==='atcloudy'){child(actor,0x1f8);return;}
  if(slot===8&&kind==='atmonkey'){yield* base(actor);createNativeKitchenProp(world,actor.execution.field0).monkeyAfterUpdate(actor);child(actor,0x1f8);return;}
  // Fantasy Castle: Sprite_Armor Host +8 10001df0 (AlpoSprite::RunUpdate only); KnightHostArm 100019c0,
  // KnightHostHead 10001560 and Sprite_SpellBook 10001fa0 (AlpoSprite::RunUpdate, then +1f8).
  if(slot===8&&kind==='fcarmor'){yield* base(actor);return;}
  if(slot===8&&(kind==='fcarm'||kind==='fcknight'||kind==='fcbook')){yield* base(actor);child(actor,0x1f8);return;}
  // Salon: Sprite_SalonDoor Host +0 10001980 and +8 10001ac0; Sprite_Salon_Weather +8 100014a0 (nothing
  // while hidden); the cloud +8 10001e50 (no AlpoSprite::RunUpdate); the tub +8 10002240 (layers
  // first); the other shower parts AlpoSprite::RunUpdate then +1f8. The EXE closet Sprite_CClo:
  // Host +0 RunClicks 4e5bf0, +4 RunAlways 4e5ae0, +8 RunUpdate 4e61c0.
  if(slot===8&&kind==='salondoor'){yield* base(actor);createNativeKitchenProp(world,actor.execution.field0).doorAfterUpdate(actor);return;}
  if(slot===8&&kind==='salonweather'){if(!(actor.execution.flag3c60&255))return;createNativeKitchenProp(world,actor.execution.field0).weatherBeforeUpdate(actor);yield* base(actor);child(actor,0x1f8);return;}
  if(slot===8&&kind==='saloncloudy'){createNativeKitchenProp(world,actor.execution.field0).cloudyUpdate(actor);return;}
  if(slot===8&&kind==='salontub'){createNativeKitchenProp(world,actor.execution.field0).tubBeforeUpdate(actor);yield* base(actor);child(actor,0x1f8);return;}
  if(slot===8&&['salonhandle','salonbubbles','salonsuds','salonhead'].includes(kind)){yield* base(actor);child(actor,0x1f8);return;}
  if(slot===8&&kind==='yardprop'){yield* base(actor);createNativeKitchenProp(world,actor.execution.field0).propAfterUpdate(actor);return;} //Sprite_Prop::RunUpdate 4e9c50
  // Beach: clouds 10001d90 and the plane 10002340 (AlpoSprite::RunUpdate, then their drift), the
  // Ocean Wave 10001110 (Sprite_Prop::RunUpdate 4e9c50, then the wave).
  if(slot===8&&(kind==='bhcloud'||kind==='bhplane')){yield* base(actor);const p=createNativeKitchenProp(world,actor.execution.field0);if(kind==='bhcloud')p.cloudAfterUpdate(actor);else p.planeAfterUpdate(actor);return;}
  if(slot===8&&kind==='bhwave'){yield* base(actor);const p=createNativeKitchenProp(world,actor.execution.field0);p.propAfterUpdate(actor);p.waveAfterUpdate(actor);return;}
  // South Seas: Sprite_Ship Host +8 10001350 (AlpoSprite::RunUpdate, then the ship's states).
  if(slot===8&&kind==='ssship'){yield* base(actor);createNativeKitchenProp(world,actor.execution.field0).shipAfterUpdate(actor);return;}
  if(slot===8&&kind==='prairiedoggame'){yield* base(actor);return;} //MG_PrarieDog Host+8 inherits AlpoSprite4a7670; Area dispatches324 separately.
  if(slot===8&&['prairiedogtile','prairiedogcompetitor','prairiedogaway','prairiedoggopher','prairiedoggrid'].includes(kind))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,table,base);
  if(slot===8&&kind==='scarabcrunchgame'){yield* base(actor);return;} //MG_ScarabCrunchy Host+8 inherits AlpoSprite4a7670; Area dispatches324 separately.
  if(slot===8&&kind==='bonezgame'){yield* base(actor);return;} //MG_MrBonez Host+8 inherits AlpoSprite4a7670; Area dispatches324 separately.
  if(slot===8&&['bonezbonez','boneztile','boneznote'].includes(kind))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,table,base); //native-mini-game-mr-bonez-children.js
  if(slot===8&&kind==='knightgame'){yield* base(actor);return;} //MG_MrKnight Host+8 inherits AlpoSprite4a7670; Area dispatches324 separately.
  if(slot===8&&KNIGHT_CHILDREN.includes(kind))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,table,base); //native-mini-game-mr-knight-children.js 58bd00
  if(slot===8&&kind==='ocgame'){yield* base(actor);return;} //MG_ObstacleCourse Host+8 inherits AlpoSprite4a7670; Area dispatches324 separately.
  if(slot===8&&kind.startsWith('oc'))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,table,base); //native-mini-game-obstacle-course-children.js
  if(slot===8&&['scarabcobra','scarabscarab','scarabbutton','scarabbackground','scarabdisplay','scarabsmoke','scarabvase'].includes(kind))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,table,base); //native-mini-game-scarab-crunch-children.js
  if(slot===8&&kind==='legacysnowflake')return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,base);
  if(slot===8&&['westprop','westdoor','westposter','westpump','westhandle','westtrough','westwater','westgopher','westhummingbird','feederbird','minigamesmoke'].includes(kind))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,base,kind);
  if(slot===8&&(kind==='circusprop'||kind==='circusart'))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,base,kind); //Circus LocalCircusProp22a0/ArtPart2c20
  if(slot===8&&(kind==='circuspump'||kind==='circuswagon'))return yield* nativeScenePropModule(kind).factory(world).hostUpdateTask(actor,base);
  if(slot===8&&['snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew'].includes(kind))return yield* createNativeKitchenProp(world,actor.execution.field0).hostUpdateTask(actor,base); //Snow Scene 1420/1a30
  if(slot===8&&kind.startsWith('hm'))return yield* createNativeKitchenProp(world,actor.execution.field0).hostUpdateTask(actor,base); //Haunted Mansion: native-haunted-mansion-props.js
  if(slot===8)return yield* (kind==='window'?windowUpdateTask(actor):sinkUpdateTask(actor));
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeKitchenPropHostPhase',actor,table,slot));}
 const invokeHost=(...args)=>runNativeSynchronousTask(invokeHostTask(...args));
 // Root +74 and the shared draw-region slots.
 function invoke(actor,table,slot,...args){const kind=nativeKitchenPropKind(table);if(!kind)return call('invokeUnknownNativeKitchenPropDrawingVirtual',actor,table,slot,...args);actor=owner(actor,kind);const drawing=createNativeToyDrawing(world);
  if(slot===0x74&&['prairiedoggame','prairiedogtile','prairiedogcompetitor','prairiedogaway','prairiedoggopher','prairiedoggrid','scarabcrunchgame','scarabcobra','scarabscarab','scarabbutton','scarabbackground','scarabdisplay','scarabsmoke','scarabvase','bonezgame','bonezbonez','boneztile','boneznote','knightgame',...KNIGHT_CHILDREN].includes(kind))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args);
  if(slot===0x74&&kind.startsWith('oc'))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args); //obstacle course game and children
  if(slot===0x74&&['legacysnowflake','westprop','westdoor','westposter','westpump','westhandle','westtrough','westwater','westgopher','westhummingbird','feederbird','minigamesmoke'].includes(kind))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args);
  if(slot===0x74&&kind==='snowground')return; //4cfdc0 RET16: invisible ground
  if(slot===0x74&&(kind==='circusprop'||kind==='circusart'))return drawing.drawAlpo(actor,...args); //Circus props inherit4ac7e0
  if(slot===0x74&&(kind==='circuspump'||kind==='circuswagon'))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args);
  if(slot===0x74&&kind==='window'&&world.restoredRoomSet?.Kitchen){
   const s=actor.execution,original=s.field3c24;if(!s.flag3c60||nil(original))return;
   s.field3c24=restoredKitchenFrame(original,original.field112,'OpenA');
   try{return drawing.drawAlpo(actor,...args);}finally{s.field3c24=original;}
  }
  if(slot===0x74&&(kind==='window'||kind==='yardleaf'||kind==='yardprop'))return drawing.drawAlpo(actor,...args); //Back Yard 10001740 and Sprite_Prop: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&kind==='atcloudy')return drawing.drawAlpo(actor,...args); //AsianTemple 10001da0: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&(kind==='bhcloud'||kind==='bhplane'||kind==='bhwave'))return drawing.drawAlpo(actor,...args); //Beach: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&['snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew'].includes(kind))return createNativeKitchenProp(world,table).invoke(actor,table,slot,...args); //SnowLites1270 gates Draw; Smoke inherits Alpo Draw
  if(slot===0x74&&kind==='ssship')return drawing.drawAlpo(actor,...args); //South Seas Sprite_Ship: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&kind==='fcbook')return drawing.drawAlpo(actor,...args);
  if(slot===0x74&&kind.startsWith('hm'))return createNativeKitchenProp(world,table).draw(actor,...args); //Haunted Mansion: native-haunted-mansion-props.js
  if(slot===0x74&&kind==='salonclosetcase')return createNativeKitchenProp(world,table).draw(actor,...args); //Sprite_CClo::Draw 4e6e00
  if(slot===0x74&&kind==='salonweather'){const s=actor.execution;if(nil(s.field3c24)||!(s.flag3c60&255))return;return drawing.drawAlpo(actor,...args);} //10001270
  if(slot===0x74&&['salondoor','saloncloudy','salontub','salonhandle','salonbubbles','salonsuds','salonhead'].includes(kind))return drawing.drawAlpo(actor,...args); //10001b70 and 10001e90: AlpoSprite::Draw 4ac7e0 //Fantasy Castle Sprite_SpellBook: AlpoSprite::Draw 4ac7e0
  if(slot===0x74&&kind==='fcarmor')return; //Sprite_Armor 10001e10: ret 0x10
  if(slot===0x74&&(kind==='vaselid'||kind==='atmonkey'||kind==='atweather'||kind==='fcarm'||kind==='fcknight')){const s=actor.execution;if(nil(s.field3c24)||!(s.flag3c60&255))return;return drawing.drawAlpo(actor,...args);} //58b570
  if(slot===0x74){const s=actor.execution,strip=s.field3c24,current=(strip.field112<<16)>>16;
   const drip=kind==='sink'&&world.nativeGameplay?.leakingFaucet===false?frames.find(strip,'DripA'):-1;
   const hiddenDrip=drip>=0&&current>=drip&&current<drip+frames.count(strip,drip);
   if(world.restoredRoomSet?.Kitchen&&kind==='sink'){
    const {v,release}=automatic(actor,32);try{
     for(const [name,flag,key] of taps){if(!s[flag])continue;const frame=frames.find(strip,name)+Number(!nil(s[key]) && Boolean(handleActive(s[key]))),rect=knobRect(actor,v,name);
      const cleaned=restoredKitchenFrame(strip,frame,name),lit=world.shadeWideRoomFixture?.(actor,cleaned,frame)??cleaned;
      createNativeTextureDrawing(world).draw(lit,frame,args[2],rect,rect,253);}
     if(!hiddenDrip&&current!==frames.find(strip,'SinkA')){const rect=frames.rectangle(strip,v.record(0,16),current);drawing.drawAlpo(actor,rect,rect,args[2],args[3]);}
    }finally{release();}return;
   }if(hiddenDrip||current===((frames.find(strip,'SinkA')<<16)>>16))return;
   const {v,release}=automatic(actor,0x10);try{const rect=frames.rectangle(strip,v.record(0,16),current);const result=drawing.drawAlpo(actor,rect,rect,args[2],args[3]);release();return result;}catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}}
  return drawing.invoke(actor,table,slot,...args);
 }
 return{invokeHost,invokeHostTask,invoke,virtual,windowUpdateTask,sinkUpdateTask,windowClicks};
}
