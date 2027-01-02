import {createNativeMouseActivity} from './native-mouse-activity.js';
import {nativeSceneOfAreaTable,isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeKitchenAreaTable} from './native-kitchen-construction.js';
import {isNativeSouthSeasAreaTable} from './native-south-seas-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeSceneLairs} from './native-scene-lairs.js';

export const NATIVE_SCENE_OPTIONS_KEY='petz-port.scene-options';
const OUTDOOR_NOISE_ROOMS=new Set(['adoptionCenter','familyRoom','nursery','backYard','beach','southSeas','arabia','asianTemple','circus','wildWest','snowScene']);
const tableOf=area=>(area?.execution??area)?.field0;
function editorHasAmbientSounds(area){
 if(!isNativeEditorAreaTable(tableOf(area)))return false;
 const record=area?.execution??area,heap=nativeRuntimeMemoryFor(record),bytes=heap?.bytes(record);
 if(!bytes||bytes.length<0xd70)return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return [0xd48,0xd54,0xd60,0xd6c].some(offset=>view.getInt32(offset,true)>0);
}
function areaSoundActor(area){
 const h=area&&nativeRuntimeMemoryFor(area),s=area?.fieldae8;
 if(!h||!s)return null;
 const actor={execution:s,backing:s.backing};
 h.bindView(actor,h.owner(s));
 return actor;
}
export function nativeSceneOptionsKey(area){
 const table=tableOf(area),scene=nativeSceneOfAreaTable(table);
 if(scene)return scene.endsWith('Trn')?null:scene;
 if(isNativeEditorAreaTable(table)){
  const record=area.execution??area,heap=nativeRuntimeMemoryFor(record),bytes=heap?heap.bytes(record,0x32a,256):record.field32a;
  const name=bytes instanceof Uint8Array?String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)<0?bytes.length:bytes.indexOf(0))).trim().toLowerCase():'';
  return name?'editor:'+name:'editor';
 }
 return isNativePlaypenAreaTable(table)?'playpen':isNativeFamilyRoomAreaTable(table)?'familyRoom':isNativeNurseryAreaTable(table)?'nursery':isNativeAdoptionAreaTable(table)?'adoptionCenter':null;
}
// Scene choices belong to the room, shared by its classic and extended views.
// Legacy global choices seed defaults only. New choices never change those globals.
export function createNativeSceneOptions(world,{gameplay,storage=null,openRoomItems=null}){
 const activity=createNativeMouseActivity(world),lairs=createNativeSceneLairs(world),listeners=new Set(),outdoorSounds=new WeakMap();
 let saved={},current=null,kinds=[],signature='',effects=null;
 try{const value=JSON.parse(storage?.getItem(NATIVE_SCENE_OPTIONS_KEY)??'null');if(value?.version===1&&value.rooms&&typeof value.rooms==='object'&&!Array.isArray(value.rooms))saved=value.rooms;}catch{}
 const shell=()=>world.getShlGlobals();
 const answers=(area,slot)=>{const table=tableOf(area);return(isNativeSceneAreaTable(table)||isNativeFamilyRoomAreaTable(table)||isNativeEditorAreaTable(table))&&(Number(activity.invoke(area,table,slot))&255)!==0;};
 function value(area,key,fallback){const room=nativeSceneOptionsKey(area),selected=room&&saved[room]?.[key];return typeof selected==='boolean'?selected:fallback;}
 const mouseHolesClosed=area=>value(area,'mouseHolesClosed',!answers(area,0xe8)||Boolean(shell().flag3ef));
 const cockroachesDisabled=area=>value(area,'disableCockroaches',!answers(area,0xe4)||gameplay.disableCockroaches.enabled===true);
 const wavesDisabled=area=>value(area,'disableWaves',false);
 const outdoorNoisesDisabled=area=>value(area,'disableOutdoorNoises',false);
 function hasOutdoorNoises(area){
  const room=nativeSceneOptionsKey(area);if(!room)return false;
  if(room==='kitchen')return Boolean(world.restoredRoomSet?.Kitchen);
  return OUTDOOR_NOISE_ROOMS.has(room)||editorHasAmbientSounds(area);
 }
 function noteOutdoorSound(area,handle,actor=areaSoundActor(area)){
  const h=handle&&nativeRuntimeMemoryFor(handle);if(!area||!actor||!h)return;
  const raw=h.bytes(handle,0,20);if(!(raw[8]&255))return;
  const list=outdoorSounds.get(area)??[];
  list.push({actor,bytes:raw.slice()});
  if(list.length>6)list.shift();
  outdoorSounds.set(area,list);
 }
 function stopOutdoorSounds(area){
  const list=area&&outdoorSounds.get(area);if(!list?.length)return;
  outdoorSounds.delete(area);
  if(typeof world.getNativeSoundMixerGlobals!=='function'&&typeof world.stopNativeOutdoorSound!=='function')return;
  const phases=createNativeFamilyRoomBackgroundPhases(world);
  for(const {actor,bytes} of list){
   if(!(bytes[8]&255))continue;
   const h=nativeRuntimeMemoryFor(actor);if(!h)continue;
   const raw=h.registerStackStorage(bytes);
   try{
    const view=createNativeHeapRecordViews(h,raw).record(0,20);
    if(typeof world.stopNativeOutdoorSound==='function')world.stopNativeOutdoorSound(actor,view);
    else if(Number(phases.valid(actor,view))&255)phases.stop(actor,view);
   }finally{h.releaseStackStorage(raw);}
  }
 }
 function choose(area,key,enabled){
  const room=nativeSceneOptionsKey(area);if(!room)return;
  const next={...saved,[room]:{...saved[room],[key]:enabled}};
  storage?.setItem(NATIVE_SCENE_OPTIONS_KEY,JSON.stringify({version:1,rooms:next}));saved=next;
 }
 const switched=setting=>({checked:()=>setting.enabled===true,toggle(){setting.set(!setting.enabled);}});
 const scoped=(key,read)=>({checked:()=>read(current),toggle(){choose(current,key,!read(current));}});
 const settings={
  'mouse-holes':{here:area=>Boolean(nativeSceneOptionsKey(area))&&shell().field278!==1,...scoped('mouseHolesClosed',mouseHolesClosed)},
  ants:{here:area=>world.nativeBackyardAnts?.visits(area)===true,...switched(gameplay.disableAnts)},
  cockroaches:{here:area=>Boolean(nativeSceneOptionsKey(area)),...scoped('disableCockroaches',cockroachesDisabled)},
  'leaking-faucet':{here:area=>isNativeKitchenAreaTable(tableOf(area)),...switched(gameplay.leakingFaucet),checked:()=>gameplay.leakingFaucet.enabled===false},
  'refrigerator-hum':{here:area=>isNativeKitchenAreaTable(tableOf(area)),...switched(gameplay.disableRefrigeratorHum)},
  mosquito:{here:area=>isNativeSouthSeasAreaTable(tableOf(area)),...switched(gameplay.disableMosquito)},
  ship:{here:area=>isNativeSouthSeasAreaTable(tableOf(area)),...switched(gameplay.disableShip)},
  waves:{here:area=>['beach','southSeas'].includes(nativeSceneOptionsKey(area)),...scoped('disableWaves',wavesDisabled)},
  'outdoor-noises':{here:hasOutdoorNoises,checked:()=>outdoorNoisesDisabled(current),toggle(){const next=!outdoorNoisesDisabled(current);choose(current,'disableOutdoorNoises',next);if(next)stopOutdoorSounds(current);}},
 };
 const weatherEnabled=area=>value(area,'weatherEnabled',Boolean(shell().field4f8&255));
 function rows(){
  const result=kinds.map(kind=>({kind,checked:settings[kind].checked(),toggle:settings[kind].toggle}));
  const area=current,room=nativeSceneOptionsKey(area);
  if(!room)return result;
  // Check the loaded controllers when the menu opens. Room art can arrive after entry.
  if(effects?.weather.supported(area)){
   const on=value(area,'weatherEnabled',null);
   const weather=world.global66a810?.field4?.fieldc===area?effects.weather.snapshot():null;
   const manual=weather?.supported?{
    choices:weather.choices.map(choice=>choice.value),selected:weather.mode,
    disabled:mode=>!weather.enabled&&mode!=='natural',
    select:mode=>effects.weather.apply({mode}),
   }:null;
   result.push({kind:'weather',room,manual,selected:on===null?'default':on?'enabled':'disabled',
    select:mode=>choose(area,'weatherEnabled',mode==='default'?undefined:mode==='enabled')});
  }
  if(effects?.time.supported(area))result.push({kind:'lighting',room,selected:effects.time.selection(area),
   select:mode=>effects.time.select(area,mode)});
  if(openRoomItems)result.push({kind:'room-items',room,open:openRoomItems});
  return result;
 }
 function refresh(area){
  current=area;
  if(area&&outdoorNoisesDisabled(area))stopOutdoorSounds(area);
  if(nativeSceneOptionsKey(area)&&((shell().field278!==1&&!mouseHolesClosed(area))||!cockroachesDisabled(area)))
   (world.ensureNativeSceneLairs??lairs.ensure)(area);
  else lairs.ensure(area,false);
  kinds=Object.keys(settings).filter(kind=>settings[kind].here(area));
  const now=nativeSceneOptionsKey(area)+':'+kinds.map(kind=>kind+Number(settings[kind].checked())).join();
  if(now===signature)return;signature=now;for(const listener of [...listeners])listener();
 }
 return{rows,refresh,setEffects(value){effects=value;},weatherEnabled,mouseHolesClosed,cockroachesDisabled,wavesDisabled,outdoorNoisesDisabled,noteOutdoorSound,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}
