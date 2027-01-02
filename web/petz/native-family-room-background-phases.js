import {nativeFamilyRoomBackgroundKind,nativeFamilyRoomBackgroundHostKind,createNativeFamilyRoomBackground,familyRoomWeatherBounds} from './native-family-room-background.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {runNativeAlpoInputPhase} from './native-alpo-update-phases.js';
import {runNativeAlpoHistoryPhase} from './native-pet-update-phases.js';
import {runNativeAlpoUpdate} from './native-pet-update.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import {createNativeSoundCache} from './native-sound-cache.js';
import {nativeSoundCacheStorage} from './native-sound-cache-storage.js';
import {nativeStackWords} from './native-stack-storage.js';

// Classic scene coordinates of the painted inner edge of the widescreen right curtain.
function wideGlassRight(restored,y){
 return restored?963:955+Math.round((Math.min(209,Math.max(52,y))-52)*.055);
}

// Petz 5 uses its original film behind the sloping widescreen curtain.
export function familyWindowWeatherBlits(open,frame,clip,paint){
 function pane(top,bottom,dy){
  const bounds={field0:frame.field0,field4:frame.field4+dy,field8:frame.field8,fieldc:frame.fieldc+dy};
  const left=Math.max(855,clip.field0,bounds.field0),limit=Math.min(bottom,clip.fieldc,bounds.fieldc);
  for(let y=Math.max(top,clip.field4,bounds.field4);y<limit;){
   const edge=wideGlassRight(false,y),right=Math.min(edge,clip.field8,bounds.field8);
   let end=y+1;
   while(end<limit&&wideGlassRight(false,end)===edge)end++;
   if(left<right)paint(bounds,{field0:left,field4:y,field8:right,fieldc:end});
   y=end;
  }
 }
 pane(58,61,0);pane(75,129,0);pane(154,open?208:195,open?12:0);
}

// One outdoor trajectory crosses both panes. The sash only occludes it.
// Positions depend on the simulation tick so partial repaints agree and
// weather has no effect on the random stream used by the pets.
function restoredPrecipitation(drawing,destination,clip,glass,open,wide,snow,day,tick){
 const origin=drawing.origin(destination,{}),size=drawing.rectangle(destination,{});
 const left=Math.max(glass.field0,clip.field0,-origin.field0),right=Math.min(glass.field8,clip.field8,size.field8-origin.field0);
 const top=Math.max(open?65:glass.field4,clip.field4,-origin.field4),bottom=Math.min(open?216:208,clip.fieldc,size.fieldc-origin.field4);
 if(left>=right||top>=bottom)return;
 // Scene surfaces hold bottom-up, 24-bit BGR pixels.
 const stride=drawing.stride(destination),pixels=drawing.lock(destination);
 const latch=wide?921:969,span=glass.field8-glass.field0+16;
 const count=Math.round(span*(snow ? .45 : .5));
 const railTop=open?128:129,railBottom=open?145:143;
 function blend(x,y,a,edge=false){
  if(x<left||x>=right||y<top||y>=bottom)return;
  if(y>=railTop&&y<railBottom)return;
  if(!open&&y>=122&&y<railTop&&Math.abs(x-latch)<=10)return;
  const offset=(size.fieldc-1-origin.field4-y)*stride+(x+origin.field0)*3;
  // A cool edge keeps the bright highlights visible against the sky.
  pixels[offset]+=Math.round(((edge?182:255)-pixels[offset])*a);
  pixels[offset+1]+=Math.round(((edge?125:day?252:226)-pixels[offset+1])*a);
  pixels[offset+2]+=Math.round(((edge?80:day?250:203)-pixels[offset+2])*a);
 }
 // Vary speed and apparent size with distance. Start just above the glass
 // and wrap outside the visible area, including the tail of each raindrop.
 for(let i=0;i<count;i++){
  const depth=(i*47%83)/83,phase=i*2.4;
  const fall=tick*(snow?1+depth*1.7:7+depth*6)+(i*i*17+i*47)%184;
  const y=44+fall%184;
  const drift=snow?6*Math.sin(tick*.074+phase)+tick*.22:fall*.15;
  const x=glass.field0-8+((i*71+drift+span)%span);
  const alpha=(.55+depth*.44)*(day?1:.84);
  if(snow){
   const radius=1.25+depth*1.2;
   for(let v=Math.ceil(y-radius);v<=y+radius;v++)for(let u=Math.ceil(x-radius);u<=x+radius;u++){
    const weight=radius-Math.hypot(u-x,v-y);
    if(weight>.5)blend(u,v,alpha*Math.min(1,weight));
    else if(weight>0)blend(u,v,alpha*weight*.65,true);
   }
  }else{
   const length=6+Math.floor(depth*7);
   for(let j=0;j<length;j++){
    const px=x-j*.15,u=Math.floor(px),v=Math.floor(y)-j,a=alpha*(1-j/length),fraction=px-u;
    blend(u-1,v,a*(1-fraction)*.48,true);
    blend(u,v,a*(1-.64*fraction));blend(u+1,v,a*(.36+.64*fraction));
   }
  }
 }
 drawing.unlock(destination);
}

// FamilyRoom Host receivers are actor+3430. Canonical table identity selects
// the captured body; child virtuals always read the current actor table.
export function createNativeFamilyRoomBackgroundPhases(world,updateScenePhase){
 let background,filmstripPlayback,filmstripFrames,textureDrawing,toyDrawing,petDrawing,alpoDestruction;
 const frameRefs=new WeakMap();
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room phases require ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Family Room phases require synchronous ${name}.`);return result;};
 const use=(name,f,...args)=>world[name]===undefined?f(...args):call(name,...args);
 function virtual(actor,table,slot,...args){if(world.invokeNativeFamilyRoomBackgroundVirtual===undefined&&nativeFamilyRoomBackgroundKind(table)){if(slot===0x21c)return actor.execution.field3c38;if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);if(slot===0x2a4)return sound(actor,...args);}return (background??=createNativeFamilyRoomBackground(world)).invoke(actor,table,slot,...args);}
 const child=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Family Room phases require CRT rand.');return n;};
 const nil=v=>v===null||v===0;
 function automatic(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeFamilyRoomPhaseStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Family Room phases require exact automatic bytes.');const raw=heap.registerStackStorage(bytes);try{const result=body(heap,raw);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function sound(actor,out,id,loop,volume,pan,frequency){return automatic(actor,16,(heap,raw)=>{
  const fx=createNativeHeapRecordViews(heap,raw).record(0,16);fx.flagc=Number(loop)&255;fx.field0=volume;fx.field4=pan;fx.field8=frequency;
  const source={get field8(){return fx.field0;},get fieldc(){return fx.field4;},get field10(){return fx.field8;},get flag14(){return fx.flagc;}};
  createNativeSoundPlayback(actor,world).play(nativeStackWords(heap.bytes(out,0,20)),id,source,0);return out;
 });}
 function valid(actor,handle){return createNativeSoundCache(actor,world).isValid(nativeStackWords(nativeRuntimeMemoryFor(handle).bytes(handle,0,20)));}
 function stop(actor,handle){
  if(nil(actor.execution.field28))return;
  const globals=call('getNativeSoundMixerGlobals');call('enterCriticalSection',globals.field662070);
  const h=nativeStackWords(nativeRuntimeMemoryFor(handle).bytes(handle,0,20)),index=h[0],slots=nativeSoundCacheStorage(globals).slots,slot=slots[index];
  if(!slot)throw Error('Native Family Room phases require allocated sound handle slot.');
  const stored=slot.handle;
  if(index===stored[0]&&h[1]===stored[1]&&h[4]===stored[4]&&(h[2]&255)&&(stored[2]&255)){
   const buffer=slot.field120,status=call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48);slot.flag150=0;
   if(status===0&&slot.field14c!==1){const current=slot.field120;call('invokeNativeSoundBuffer',current,current.field0,0x34,0);}
  }
  call('leaveCriticalSection',globals.field662070);
 }
 function runFire(actor){return automatic(actor,20,(heap,raw)=>{
  const s=actor.execution,out=createNativeHeapRecordViews(heap,raw).record(0,20);
  use('runNativeFamilyRoomBaseUpdate',a=>runNativeAlpoUpdate(a,world,updateScenePhase),actor);
  if(s.flag3c70){
   const getter=world.getShlGlobals;if(typeof getter!=='function')throw Error('Native Family Room phases require getShlGlobals.');const shell=()=>{const r=getter.call(world);if(r?.then)throw Error('Native Family Room phases require synchronous shell.');return r;};
   const first=shell(),deadline=s.field3c74,time=first.field368;
   if((deadline|0)<(time|0)){
    const delay=((random()>>2)%16)+15,now=shell().field368;s.field3c74=(now+Math.imul(delay,20))|0;
    const table=s.field0,index=((random()>>2)%3)+2;
    virtual(actor,table,0x2a4,out,index,0,100,0,0);
   }
   const next=s.field3c78,now=shell().field368;
   if((next|0)<(now|0)&&(next|0)!==-1){
    s.field3c78=-1;const returned=child(actor,0x2a4,out,1,1,100,0,0),source=heap.bytes(returned),destination=heap.bytes(actor,0x3c7c,20);
    const a=new DataView(source.buffer,source.byteOffset,source.length),b=new DataView(destination.buffer,destination.byteOffset,20);for(let n=0;n<20;n+=4)b.setUint32(n,a.getUint32(n,true),true);
   }
  }
  const stack=s.field3c24.field114,left=stack.field90,right=stack.field98;
  if((left|0)<=(right|0)){
   let name;if(s.flag3c70)name=((random()>>2)%2)!==0?'BurnB':'BurnC';else if(!s.flag3c71){s.flag3c71=1;name='DoneA';}
   if(name!==undefined)use('pushNativeFamilyRoomFilmGroup',(p,n)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(p,n),s.field3c24,name);
  }
  return child(actor,0x1f8);
 });}
 function runWindow(actor){return automatic(actor,20,(heap,raw)=>{
  const s=actor.execution,out=createNativeHeapRecordViews(heap,raw).record(0,20);
  use('runNativeFamilyRoomBaseUpdate',a=>runNativeAlpoUpdate(a,world,updateScenePhase),actor);
  if(s.flag3c60&&(call('getShlGlobals').field368|0)%20===0){
   if(s.flag3c61){if(Number(child(actor,0x2b8,30))&255){const table=s.field0,index=(random()>>2)%13,area=s.field3b64??world.global66a820;if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true){virtual(actor,table,0x2a4,out,index,0,100,50,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out,actor);}}s.flag3c61=Number(child(actor,0x2b8,90))&255;}
   else s.flag3c61=Number(child(actor,0x2b8,3))&255;
  }
  return child(actor,0x1f8);
 });}
 function input(actor,fire){return automatic(actor,fire?28:52,(heap,raw)=>{
  const s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  use('inputNativeFamilyRoomBase',a=>runNativeAlpoInputPhase(a,world,updateScenePhase),actor);
  if(!nil(child(actor,0x21c)))return;
  if(!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc))return;
  const getter=world.getShlGlobals;if(typeof getter!=='function')throw Error('Native Family Room phases require getShlGlobals.');const shell=()=>{const r=getter.call(world);if(r?.then)throw Error('Native Family Room phases require synchronous shell.');return r;};
  if(!shell().flag2da||shell().flag2db)return;
  const mouse=shell(),rect=fire?createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c60,16):child(actor,0x28),x=mouse.field2f8;
  if((x|0)<(rect.field0|0)||(x|0)>=(rect.field8|0))return;const y=mouse.field2fc;if((y|0)<(rect.field4|0)||(y|0)>=(rect.fieldc|0))return;
  if(!fire&&world.wideFamilyWindowActive?.()&&x>=wideGlassRight(world.restoredFamilyRoom===true,y))return;
  const out=views.record(fire?8:0,20),sound=(index,pan=0)=>child(actor,0x2a4,out,index,0,100,pan,0),randomSound=base=>{const table=s.field0,index=((random()>>2)%3)+base;return virtual(actor,table,0x2a4,out,index,0,100,0,0);};
  let event;
  if(fire){
   if(s.flag3c70){s.flag3c70=0;s.flag3c71=0;randomSound(6);sound(5);const handle=viewsForHandle();if(Number(use('isNativeFamilyRoomSoundHandleValid',h=>valid(actor,h),handle))&255)use('stopNativeFamilyRoomSound',stop,actor,handle);if(Number(child(actor,0x2b8,50))&255)randomSound(2);event=18;}
   else{s.flag3c70=1;use('pushNativeFamilyRoomFilmGroup',(p,n)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(p,n),s.field3c24,'BurnA');randomSound(6);sound(0);const delay=((random()>>2)%16)+15;s.field3c74=(shell().field368+Math.imul(delay,20))|0;s.field3c78=(shell().field368+8)|0;event=17;}
  }else{
   if(s.flag3c60){s.flag3c60=0;sound(14,50);event=18;}
   else{s.flag3c60=1;s.flag3c61=Number(child(actor,0x2b8,25))&255;sound(13,50);event=17;}
  }
  const empty=use('getNativeFamilyRoomEmptySprite',()=>{if(!('global66acf8' in world))throw Error('Native Family Room phases require global66acf8.');return world.global66acf8;},0);use('pushNativeFamilyRoomEventToAllPets',(e,a,b,c)=>(alpoDestruction??=createNativeAlpoDestruction(world)).notify(e,a,b,c),event,actor,empty,0);
  if(fire)child(actor,0x48,rect,1);
  else if(world.restoredFamilyRoom===true)child(actor,0x4c,1);
  else{
   const name=s.flag3c60?'OpenA':'ClosedA',text=heap.bytes(raw,20,32);for(let n=0;n<name.length;n++)text[n]=name.charCodeAt(n);text[name.length]=0;
   const strip=s.field3c24,find=world.findNativeFamilyRoomFrame??((p,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).find(p,n));const index=find.call(world,strip,text);if(index?.then)throw Error('Native Family Room phases require synchronous frame lookup.');if((Number(index)<<16>>16)>=0){const again=find.call(world,strip,text);if(again?.then)throw Error('Native Family Room phases require synchronous frame lookup.');use('selectNativeFamilyRoomFrame',(p,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).select(p,n),strip,again);}
   const table=s.field0,bounds=use('getNativeFamilyRoomNamedRectangle',(p,o,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).namedRectangle(p,o,n),s.field3c24,views.record(0,16),text);
   (background??=createNativeFamilyRoomBackground(world)).invoke(actor,table,0x2c,bounds);child(actor,0x4c,1);
  }
  if(!fire)world.refreshWideFamilyWindow?.();
  shell().field514=10;
  function viewsForHandle(){return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c7c,20);}
 });}
 function weather(actor){
  const s=actor.execution;if(!s.flag3c60)return;
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(heap.borrowStackBytes(0x30)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const input=heap.bytes(actor,0x3c61),end=input.indexOf(0);if(end<0)throw Error('Native Family Room phases require terminated weather name.');
   const name=String.fromCharCode(...input.subarray(0,end))+(s.flag3c81?'d':'n'),text=heap.bytes(raw,16,32);
   if(name.length>=text.length)throw Error('Native Family Room phases require reached sprintf storage.');for(let n=0;n<name.length;n++)text[n]=name.charCodeAt(n);text[name.length]=0;
   const strip=s.field3c24,stack=strip.field114,left=stack.field90,right=stack.field98;
   if((left|0)<=(right|0)){
    use('resetNativeFamilyRoomFilmstrip',(p,v)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).reset(p,v),strip,0);
    use('pushNativeFamilyRoomFilmGroup',(p,n)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(p,n),s.field3c24,text);
    call('getShlGlobals');const out=views.record(0,16);
    use('getNativeFamilyRoomNamedRectangle',(p,o,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).namedRectangle(p,o,n),s.field3c24,out,text);
    child(actor,0x2c,familyRoomWeatherBounds(world,out));
   }
   use('runNativeFamilyRoomBaseUpdate',a=>runNativeAlpoUpdate(a,world,updateScenePhase),actor);
   child(actor,0x1f8);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invokeHost(actor,table,slot){
  const kind=nativeFamilyRoomBackgroundHostKind(table);if(!kind)return call('invokeUnknownNativeFamilyRoomHostPhase',actor,table,slot);
  if(slot===4)return runNativeAlpoHistoryPhase(actor,world,updateScenePhase);
  if(slot===0&&(kind==='weather'||kind==='fire'))return runNativeAlpoInputPhase(actor,world,updateScenePhase);
  if(slot===0&&(kind==='background'||kind==='foreground'))return input(actor,kind==='background');
  if(slot===8&&kind==='weather')return weather(actor);
  if(slot===8&&kind==='fire')return child(actor,0x1f8);
  if(slot===8&&kind==='background')return runFire(actor);
  if(slot===8&&kind==='foreground')return runWindow(actor);
  return call('invokeUnknownNativeFamilyRoomHostPhase',actor,table,slot);
 }
 function drawWindowWeather(s,clip,destination){
  const open=Boolean(world.global66a820.fieldc70.execution.flag3c60);
  const drawing=textureDrawing??=createNativeTextureDrawing(world);
  if(world.restoredFamilyRoom===true){
   // The weather actor stores the name Snow or Rain at +3c61.
   return restoredPrecipitation(drawing,destination,clip,familyRoomWeatherBounds(world),open,
    Boolean(world.wideFamilyWindowActive?.()),s.flag3c61==='S'.charCodeAt(0),s.flag3c81,call('getShlGlobals').field368);
  }
  const strip=s.field3c24,frame=strip.field112,source=(filmstripFrames??=createNativeFilmstripFrames(world)).rectangle(strip,{},frame);
  familyWindowWeatherBlits(open,source,clip,(bounds,mask)=>drawing.draw(strip,frame,destination,bounds,mask,253,true));
 }
 function invoke(actor,table,slot,...args){
  const kind=nativeFamilyRoomBackgroundKind(table);if(!kind)return call('invokeUnknownNativeFamilyRoomDrawingVirtual',actor,table,slot,...args);
  const s=actor.execution;
  if(slot===0x120){let ref=frameRefs.get(actor);if(!ref){ref=createNativeFrameReference(actor,world);frameRefs.set(actor,ref);}return ref.advanceToNextBallState(Boolean(Number(args[0])&255));}
  if(slot===0x50){(petDrawing??=createNativePetDrawing(world)).afterDrawRegions(actor);return invoke(actor,s.field0,0x120,1);}
  if(slot===0x74){
   if(kind==='foreground'&&world.wideFamilyWindowActive?.())return;
   if(!s.flag3c60&&(kind==='weather'||(kind==='foreground'&&world.restoredFamilyRoom===true)))return;
   if(kind==='weather'&&(world.restoredFamilyRoom===true||world.wideFamilyWindowActive?.()))return drawWindowWeather(s,args[0],args[2]);
   use('drawNativeFamilyRoomAlpo',(a,...v)=>(toyDrawing??=createNativeToyDrawing(world)).drawAlpo(a,...v),actor,...args);
   if(kind==='background'&&s.flag3c70){
    const heap=nativeRuntimeMemoryFor(actor),rect=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c60,16),strip=s.field3c24;
    const index=use('findNativeFamilyRoomFrame',(p,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).find(p,n),strip,'KnobA');
    return use('drawNativeFamilyRoomFilmstrip',(p,n,d,b,c,color)=>(textureDrawing??=createNativeTextureDrawing(world)).draw(p,n,d,b,c,color),s.field3c24,index,args[2],rect,rect,253);
   }
   return;
  }
  return call('invokeUnknownNativeFamilyRoomDrawingVirtual',actor,table,slot,...args);
 }
 return{invokeHost,invoke,weather,runFire,runWindow,input,sound,valid,stop};
}
