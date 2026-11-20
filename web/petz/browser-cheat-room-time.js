import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {nativeRoomHostKey} from './native-room-host-policy.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
export const BROWSER_ROOM_TIME_KEY='petz-port.room-lighting';
export const BROWSER_ROOM_TIME_MODES=Object.freeze(['default','day','night','compressed','real-time']);
const choicesList=Object.freeze([['default','Default (General Options)'],['day','Always day'],['night','Always night'],['compressed','Compressed time'],['real-time','Real time']].map(([value,label])=>Object.freeze({value,label})));
const nativeModes={day:0,night:3,compressed:1,'real-time':2},keys=new Set(NATIVE_ROOM_HOSTS.map(row=>row.key));
const supported=area=>Boolean(nativeRuntimeMemoryFor(area)?.bytes(area,0x694,1)[0]&&area.field690);
export function createBrowserCheatRoomTime(world,{storage=null}={}){
 let choices={};try{const saved=JSON.parse(storage?.getItem(BROWSER_ROOM_TIME_KEY)??'null');if(saved?.version===1&&saved.rooms&&typeof saved.rooms==='object'&&!Array.isArray(saved.rooms))for(const [key,mode]of Object.entries(saved.rooms))if(keys.has(key)&&BROWSER_ROOM_TIME_MODES.includes(mode))choices[key]=mode;}catch{}
 function snapshot(){const room=browserCheatCurrentRoom(world);return{supported:Boolean(room&&supported(room.area)),mode:room?choices[room.key]??'default':'default',scope:'room',choices:choicesList,...(!room||!supported(room.area)?{reason:'This room does not support day/night lighting.'}:{})};}
 function apply({mode}={}){
  if(!BROWSER_ROOM_TIME_MODES.includes(mode))throw TypeError('Choose a supported room lighting mode.');
  const room=browserCheatCurrentRoom(world);if(!room||!supported(room.area))throw Error('This room does not support day/night lighting.');
  const next={...choices,[room.key]:mode};storage?.setItem(BROWSER_ROOM_TIME_KEY,JSON.stringify({version:1,rooms:next}));choices=next;
  return `Lighting for ${room.label} updated.`;
 }
 return Object.freeze({snapshot,apply,modeForArea:area=>nativeModes[choices[nativeRoomHostKey(area)]]??null});
}
