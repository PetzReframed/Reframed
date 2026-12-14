import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {nativeSceneOptionsKey} from './native-scene-options.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {BrowserCheatRefusal,browserCheatSaid} from './browser-cheat-options.js';
export const BROWSER_ROOM_TIME_KEY='petz-port.room-lighting';
export const BROWSER_ROOM_TIME_MODES=Object.freeze(['default','day','night','compressed','real-time']);
const choicesList=Object.freeze([['default','Default (General Options)'],['day','Always day'],['night','Always night'],['compressed','Compressed time'],['real-time','Real time']].map(([value,label])=>Object.freeze({value,label})));
const nativeModes={day:0,night:3,compressed:1,'real-time':2},keys=new Set(NATIVE_ROOM_HOSTS.map(row=>row.key));
export function createBrowserCheatRoomTime(world,{storage=null}={}){
 const supported=area=>Boolean(nativeRuntimeMemoryFor(area)?.bytes(area,0x694,1)[0]&&area.field690)||world.restoredWideRoomTimeAvailable?.(area);
 let choices={};try{const saved=JSON.parse(storage?.getItem(BROWSER_ROOM_TIME_KEY)??'null');if(saved?.version===1&&saved.rooms&&typeof saved.rooms==='object'&&!Array.isArray(saved.rooms))for(const [key,mode]of Object.entries(saved.rooms))if((keys.has(key)||key==='playpen'||key==='editor'||key.startsWith('editor:'))&&BROWSER_ROOM_TIME_MODES.includes(mode))choices[key]=mode;}catch{}
 // A reason, a refusal and a result are sentences of the catalog (browser-cheat-options.js); the room's name is a value.
 function snapshot(){const room=browserCheatCurrentRoom(world);return{supported:Boolean(room&&supported(room.area)),mode:room?choices[room.key]??'default':'default',scope:'room',choices:choicesList,...(!room||!supported(room.area)?browserCheatSaid('reason','cheats.refusal.noLighting'):{})};}
 const selection=area=>choices[nativeSceneOptionsKey(area)]??'default';
 function select(area,mode){
  const key=nativeSceneOptionsKey(area);
  if(!key||!supported(area)||!BROWSER_ROOM_TIME_MODES.includes(mode))throw new BrowserCheatRefusal('cheats.refusal.noLighting');
  const next={...choices};
  if(mode==='default')delete next[key];else next[key]=mode;
  storage?.setItem(BROWSER_ROOM_TIME_KEY,JSON.stringify({version:1,rooms:next}));choices=next;
 }
 function apply({mode}={}){
  if(!BROWSER_ROOM_TIME_MODES.includes(mode))throw TypeError('Choose a supported room lighting mode.');
  const room=browserCheatCurrentRoom(world);if(!room||!supported(room.area))throw new BrowserCheatRefusal('cheats.refusal.noLighting');
  select(room.area,mode);
  return browserCheatSaid('message','cheats.result.lighting',{room:room.label});
 }
 return Object.freeze({snapshot,apply,supported,selection,select,modeForArea:area=>nativeModes[selection(area)]??null});
}
