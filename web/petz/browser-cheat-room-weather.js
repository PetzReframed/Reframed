import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';

export const BROWSER_ROOM_WEATHER_KEY='petz-port.room-weather';
const modes=['natural','clear','rain','snow'],labels={natural:'Natural weather',clear:'Clear',rain:'Rain',snow:'Snow'};
const keys=new Set(NATIVE_ROOM_HOSTS.map(room=>room.key));
export function createBrowserCheatRoomWeather(world,{storage=null}={}){
 let saved={};const roomKeys=new WeakMap();
 try{const value=JSON.parse(storage?.getItem(BROWSER_ROOM_WEATHER_KEY)??'null');if(value?.version===1&&value.rooms&&typeof value.rooms==='object'&&!Array.isArray(value.rooms))saved=Object.fromEntries(Object.entries(value.rooms).filter(([key,mode])=>keys.has(key)&&modes.includes(mode)&&mode!=='natural'));}catch{}
 function capabilities(area){
  const controller=area?.field9b8,heap=nativeRuntimeMemoryFor(controller);
  if(!heap)return{controller:null,choices:[],active:'clear'};
  const bytes=heap.bytes(controller,0,0x44),choices=['natural','clear'];
  if(bytes[0xf]&&heap.readPointer(controller,4))choices.push('rain');
  if(bytes[0xe]&&heap.readPointer(controller,0))choices.push('snow');
  return{controller,choices,active:bytes[0xc]?'rain':bytes[0xd]?'snow':'clear'};
 }
 const enabled=()=>Boolean(world.getShlGlobals().field4f8&255);
 function snapshot(){const room=browserCheatCurrentRoom(world),c=capabilities(room?.area),supported=c.choices.length>2,on=enabled();
  return{supported,enabled:on,mode:room&&c.choices.includes(saved[room.key])?saved[room.key]:'natural',choices:supported?c.choices.map(value=>({value,label:labels[value]})):[],active:c.active,...(!supported?{reason:'This room has no supported weather effects.'}:!on?{reason:'Enable Weather Effects in General Options to force weather. Natural weather can still be restored.'}:{})};
 }
 function apply({mode}){const room=browserCheatCurrentRoom(world),c=capabilities(room?.area);
  if(!room||c.choices.length<=2||!c.choices.includes(mode))throw Error('Choose weather supported by the current room.');
  if(mode!=='natural'&&!enabled())throw Error('Enable Weather Effects in General Options first.');
  const next={...saved};if(mode==='natural')delete next[room.key];else next[room.key]=mode;
  // Failed persistence leaves both the active effect and cached policy unchanged.
  storage?.setItem(BROWSER_ROOM_WEATHER_KEY,JSON.stringify({version:1,rooms:next}));saved=next;
  if(mode!=='natural')createNativeAreaWeather(world).setWeather(c.controller,mode);
  return mode==='natural'?'Natural weather restored.':labels[mode]+' selected for this room.';
 }
 function modeForController(controller){if(!enabled())return null;const area=world.global66a810?.field4?.fieldc;
  if(!area||area.field9b8!==controller)return null;
  let key=roomKeys.get(area);if(key===undefined){key=browserCheatCurrentRoom(world)?.key??null;roomKeys.set(area,key);}
  const mode=key&&saved[key];return mode&&capabilities(area).choices.includes(mode)?mode:null;
 }
 return Object.freeze({snapshot,apply,modeForController});
}
