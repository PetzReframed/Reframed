import {nativeWeatherSpriteKind,NATIVE_WEATHER_SPRITE_TABLES} from './native-weather-sprite-construction.js';
import {createNativeWeatherSpriteConstruction} from './native-weather-sprite-construction.js';
import {createNativeWeatherSpriteInitialization} from './native-weather-sprite-initialization.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeWeatherDestruction} from './native-weather-destruction.js';

// Weather controller4f18d0/4f1980/4f1a70/4f1b80. Its child sprites are
// SnowMaker and RainMaker; the legacy Area callsite names say Sound/Video.
export function createNativeAreaWeather(world){
 const fail=n=>{throw new Error(`Native Area weather requires ${n}.`);};
 const defaults={constructNativeSnowMaker4f11b0:(raw,flag)=>createNativeWeatherSpriteConstruction(world).construct(raw,'snow',flag),constructNativeRainMaker4f0c30:(raw,flag)=>createNativeWeatherSpriteConstruction(world).construct(raw,'rain',flag),initializeNativeSnowMaker4f13f0:(...args)=>createNativeWeatherSpriteInitialization(world).initialize(...args),initializeNativeRainMaker4f0e70:(...args)=>createNativeWeatherSpriteInitialization(world).initialize(...args)};
 const call=(n,...args)=>{if(world[n]===undefined&&defaults[n])return defaults[n](...args);if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=v=>v===null||v===0;
 function storage(owner){const heap=nativeRuntimeMemoryFor(owner);if(!heap)fail('shared controller');const base=heap.owner(owner),offset=heap.bytes(owner).byteOffset-base.byteOffset,views=createNativeHeapRecordViews(heap,base);views.pointers.add(offset);views.pointers.add(offset+4);const bytes=heap.bytes(owner,0,0x44);return{heap,bytes,d:new DataView(bytes.buffer,bytes.byteOffset,bytes.length),record:views.record(offset,0x44)};}
 const shell=()=>call('getShlGlobals');
 function time(clock=world.getLocalTime,out=new Uint8Array(16)){if(typeof clock!=='function')fail('getLocalTime');const r=clock.call(world,out);if(r?.then)fail('synchronous getLocalTime');return new DataView(out.buffer,out.byteOffset,16);}
 function random(fn=world.nextRandom){if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT random sample');return n>>2;}
 function divisor(r){const n=(r.field18-r.field14)|0;if(n===0)fail('nonzero native random divisor');return n;}
 function invoke(actor,slot,...args){const h=nativeRuntimeMemoryFor(actor),table=h?.readPointer(actor,0)??actor?.field0;if(world.invokeNativeAreaWeatherVirtual===undefined){
  if(slot===8&&Object.values(NATIVE_WEATHER_SPRITE_TABLES).some(t=>t.host===table)){const owner=h.owner(actor);if(h.bytes(actor).byteOffset-h.bytes(owner).byteOffset!==0x3430)fail('physical weather Host');const sprite=createNativeActorStorage(h,owner,'alpo');return call('dispatchWorldSpriteUpdate',sprite,sprite.execution.field3430,8,table);}
  if(nativeWeatherSpriteKind(table)){const s=actor.execution;if(slot===0)return createNativeWeatherDestruction(world).invoke(actor,table,slot,...args);if(slot===0x2d8){s.flag3c6c=1;return;}if(slot===0x2dc){s.flag3c6c=0;for(let i=0;i<s.field3c78;i++){const child=h.readPointer(s.field3c60,i*4);child.execution.flag3c74=0;}return;}}
 }return call('invokeNativeAreaWeatherVirtual',actor,table,slot,...args);}
 function construct(owner){const {bytes,record:r}=storage(owner),clock=world.getLocalTime,now=time(clock);r.field14=1;r.field8=0;r.field0=null;r.field4=null;r.field1c=0;bytes.fill(0,0xc,0x10);r.field18=30;let minute=now.getUint16(10,true)+random()%divisor(r);if(minute>=60)minute-=60;r.field20=minute;time(clock,bytes.subarray(0x24,0x34));time(clock,bytes.subarray(0x34,0x44));return r;}
 function destroy(owner){const {record:r}=storage(owner);if(!nil(r.field0)){invoke(r.field0,0,1);r.field0=null;}if(!nil(r.field4)){invoke(r.field4,0,1);r.field4=null;}}
 function initialize(owner,rain,snow,third){const {bytes,record:r}=storage(owner),first=Number(rain)&255;bytes[0xe]=Number(snow)&255;bytes[0xf]=first;bytes[0x10]=Number(third)&255;
  function child(size,ctor,init,offset){const raw=call('allocateNativePetConstruction',size);if(nil(raw))fail('PetzNew weather allocation');let actor;try{actor=call(ctor,raw,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}r[`field${offset.toString(16)}`]=actor;const flag=bytes[0x10],id=call('mapNativeLoadInfoId',4000);call(init,r[`field${offset.toString(16)}`],id,flag);}
  if(bytes[0xe])child(0x3c94,'constructNativeSnowMaker4f11b0','initializeNativeSnowMaker4f13f0',0);
  if(first)child(0x3c9c,'constructNativeRainMaker4f0c30','initializeNativeRainMaker4f0e70',4);
 }
 const enabled=area=>world.nativeSceneOptions?.weatherEnabled?.(area)??Boolean(shell().field4f8&255);
 function choose(owner,area){const {bytes,record:r}=storage(owner);if(!enabled(area)||(!bytes[0xe]&&!bytes[0xf]))return false;const now=time();if(r.field20!==now.getUint16(10,true))return false;
  const rand=world.nextRandom,sample=random(rand);r.field8=0;r.field1c=sample%divisor(r);const snow=bytes[0xe],rain=bytes[0xf];
  if(snow&&!rain){if(random(rand)%100<25)r.field8=1;}
  else if(rain&&!snow){if(random(rand)%100<25)r.field8=2;}
  else if(random(rand)%2===0){if(random(rand)%100<25)r.field8=1;}
  else if(random(rand)%100<25)r.field8=2;
  return r.field8!==0;
 }
 // Explicit room cheats reuse the native maker switches and particle retirement.
 // They do not allocate weather resources or change the natural timing fields.
 function setWeather(owner,mode){const {bytes,record:r}=storage(owner);
  if(mode==='thunderstorm')mode='rain';
  if(mode==='fog')mode='clear';
  if(!['clear','rain','snow'].includes(mode))fail('supported explicit weather mode');
  if(mode==='rain'&&(!bytes[0xf]||nil(r.field4))||mode==='snow'&&(!bytes[0xe]||nil(r.field0)))fail('weather supported by this room');
  for(const [kind,offset,flag]of [['rain',4,0xc],['snow',0,0xd]]){
   const maker=r['field'+offset.toString(16)],wanted=mode===kind;
   if(bytes[flag]&&!wanted){invoke(maker,0x2dc);bytes[flag]=0;}
   if(!bytes[flag]&&wanted){invoke(maker,0x2d8);bytes[flag]=1;}
  }
  r.field8=mode==='rain'?2:mode==='snow'?1:0;
 }
 function update(owner,area){const {bytes,d,record:r}=storage(owner);if(nil(r.field4)&&nil(r.field0))return;
  let override=world.nativeRoomWeatherMode?.(owner)??(world.nativeSandstorm?.isActiveFor(owner)?'sandstorm':null);
  const rare=world.nativeRareWeather;
  if(rare&&area&&!world.nativeAssetTrial&&bytes[0xf]&&!bytes[0x10]&&!nil(r.field4)){
   if(enabled(area))override=rare.update(owner,area,override,bytes[0xc]||bytes[0xd]);
   else rare.reset();
  }
  if(override!=null)setWeather(owner,override==='sandstorm'?'clear':override);
  else{
  if(bytes[0xc]||bytes[0xd]){
   let stop=!enabled(area);
   if(!stop){const now=time();if((d.getUint16(0x3e,true)+r.field1c|0)<now.getUint16(10,true)){const divide=divisor(r),sample=random();let minute=now.getUint16(10,true)+sample%divide;if(minute>=60)minute-=60;r.field20=minute;r.field8=0;stop=true;}}
   if(stop){if(bytes[0xc]){invoke(r.field4,0x2dc);bytes[0xc]=0;}if(bytes[0xd])invoke(r.field0,0x2dc);bytes[0xd]=0;}
  }
  if(!bytes[0xc]&&!bytes[0xd]&&choose(owner,area)){
   if(r.field8===2){invoke(r.field4,0x2d8);bytes[0xc]=1;}
   else if(r.field8===1){invoke(r.field0,0x2d8);bytes[0xd]=1;}
   else if(r.field8===0){if(!nil(r.field0))invoke(r.field0,0x2dc);if(!nil(r.field4))invoke(r.field4,0x2dc);bytes[0xd]=0;bytes[0xc]=0;}
  }
  }
  function run(actor){const h=nativeRuntimeMemoryFor(actor);if(!h)fail('shared weather sprite');const host=h.bytes(actor,0x3430);invoke(host,8);}
  if(!nil(r.field4))run(r.field4);if(!nil(r.field0))run(r.field0);
 }
 return{construct,initialize,destroy,choose,update,setWeather,hostServices:{constructNativeAreaSound4f18d0:construct,initializeNativeAreaSound4f1980:initialize,destroyNativeAreaSound4f1950:destroy,updateNativeAreaVideo:update}};
}
