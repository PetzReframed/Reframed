import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import {supportsNativeSandstorm} from './native-sandstorm.js';
import {rareWeatherChoices} from './native-rare-weather.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
import {BrowserCheatRefusal,browserCheatSaid} from './browser-cheat-options.js';

export const BROWSER_ROOM_WEATHER_KEY='petz-port.room-weather';
const labels={natural:'Natural weather',clear:'Clear',rain:'Rain',snow:'Snow',sandstorm:'Sandstorm',thunderstorm:'Thunderstorm',fog:'Fog'};
const modes=Object.keys(labels);
const keys=new Set(NATIVE_ROOM_HOSTS.map(room=>room.key));
export function createBrowserCheatRoomWeather(world,{storage=null}={}){
 let saved={};const roomKeys=new WeakMap();
 try{const value=JSON.parse(storage?.getItem(BROWSER_ROOM_WEATHER_KEY)??'null');if(value?.version===1&&value.rooms&&typeof value.rooms==='object'&&!Array.isArray(value.rooms))saved=Object.fromEntries(Object.entries(value.rooms).filter(([key,mode])=>keys.has(key)&&modes.includes(mode)&&mode!=='natural'));}catch{}
 function capabilities(area){
  const controller=area?.field9b8,heap=nativeRuntimeMemoryFor(controller);
  // Port sandstorms do not require the native rain/snow controller.
  const bytes=heap?heap.bytes(controller,0,0x44):null,choices=['natural','clear'];
  const rain=bytes?.[0xf]&&heap.readPointer(controller,4);
  if(rain)choices.push('rain');
  if(bytes?.[0xe]&&heap.readPointer(controller,0))choices.push('snow');
  if(rain&&!bytes[0x10])choices.push(...rareWeatherChoices(area));
  if(supportsNativeSandstorm(area))choices.push('sandstorm');
  return{controller:heap?controller:null,choices,active:supportsNativeSandstorm(area)&&world.nativeSandstorm?.active?'sandstorm':bytes?.[0xc]?'rain':bytes?.[0xd]?'snow':'clear'};
 }
 const enabled=()=>world.nativeSceneOptions?.weatherEnabled?.(world.global66a810?.field4?.fieldc)??Boolean(world.getShlGlobals().field4f8&255);
 // A reason, a refusal and a result are sentences of the catalog (browser-cheat-options.js): cheats.result.weather.<mode>.
 function snapshot(){const room=browserCheatCurrentRoom(world),c=capabilities(room?.area),supported=c.choices.length>2,on=enabled();
  const active=c.controller&&world.nativeRareWeather?.activeFor(c.controller);
  return{supported,enabled:on,mode:room&&c.choices.includes(saved[room.key])?saved[room.key]:'natural',choices:supported?c.choices.map(value=>({value,label:labels[value]})):[],active:active??c.active,...(!supported?browserCheatSaid('reason','cheats.refusal.noWeather'):!on?browserCheatSaid('reason','cheats.refusal.weatherOff'):{})};
 }
 function apply({mode}){const room=browserCheatCurrentRoom(world),c=capabilities(room?.area);
  if(!room||c.choices.length<=2||!c.choices.includes(mode))throw new BrowserCheatRefusal('cheats.refusal.weatherUnsupported');
  if(mode!=='natural'&&!enabled())throw new BrowserCheatRefusal('cheats.refusal.weatherOffFirst');
  const next={...saved};if(mode==='natural')delete next[room.key];else next[room.key]=mode;
  // Failed persistence leaves both the active effect and cached policy unchanged.
  storage?.setItem(BROWSER_ROOM_WEATHER_KEY,JSON.stringify({version:1,rooms:next}));saved=next;
  if(mode!=='natural'&&c.controller)createNativeAreaWeather(world).setWeather(c.controller,mode==='sandstorm'?'clear':mode);
  return browserCheatSaid('message','cheats.result.weather.'+mode);
 }
 function modeForController(controller){if(!enabled())return null;const area=world.global66a810?.field4?.fieldc;
  if(!area||area.field9b8!==controller)return null;
  let key=roomKeys.get(area);if(key===undefined){key=browserCheatCurrentRoom(world)?.key??null;roomKeys.set(area,key);}
  const mode=key&&saved[key];return mode&&capabilities(area).choices.includes(mode)?mode:null;
 }
 return Object.freeze({snapshot,apply,modeForController,supported:area=>capabilities(area).choices.length>2});
}
