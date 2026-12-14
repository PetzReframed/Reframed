import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {createBrowserCheatRoomTime} from './browser-cheat-room-time.js';
import {createBrowserCheatRoomWeather} from './browser-cheat-room-weather.js';
import {createBrowserCheatHosts} from './browser-cheat-hosts.js';
import {createBrowserCheatRoomItems} from './browser-cheat-room-items.js';
import {BrowserCheatRefusal} from './browser-cheat-options.js';

export function createBrowserCheatRooms(world,{storage=null}={}){
 const time=createBrowserCheatRoomTime(world,{storage}),weather=createBrowserCheatRoomWeather(world,{storage}),hosts=createBrowserCheatHosts(world),items=createBrowserCheatRoomItems(world,{hosts});
 world.nativeSceneOptions?.setEffects?.({time,weather});
 world.nativeRoomTimeMode=time.modeForArea;world.nativeRoomWeatherMode=weather.modeForController;
 return Object.freeze({
  snapshot(){const room=browserCheatCurrentRoom(world);if(!room)return null;const visiting=hosts.status(room);return{id:room.key,name:room.label,time:time.snapshot(),weather:weather.snapshot(),hosts:visiting,items:items.status(room,visiting)};},
  apply(request){
   const room=browserCheatCurrentRoom(world);if(!room||room.key!==request.roomId)throw new BrowserCheatRefusal('cheats.refusal.roomChanged');
   if(request.action==='set-room-weather')return weather.apply({mode:request.mode});
   if(request.action==='set-room-time')return time.apply({mode:request.mode});
   if(request.action==='call-host')return hosts.call(room,request.hostId);
   if(request.action==='send-host')return hosts.send(room,request.hostId);
   if(request.action==='bring-room-item')return items.bring(room,request.itemId);
   throw Error('Unknown room cheat action.');
  },
  // The Hosts section's live line (read only): the room, its hosts and Hosts Options' two visit settings as the game reads them.
  hostStatus(){const room=browserCheatCurrentRoom(world);return{room:room?{id:room.key,name:room.label}:null,hosts:room?hosts.status(room):null,visits:hosts.visits()};},
 });
}
