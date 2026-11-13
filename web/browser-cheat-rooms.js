import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {createBrowserCheatRoomTime} from './browser-cheat-room-time.js';
import {createBrowserCheatRoomWeather} from './browser-cheat-room-weather.js';
import {createBrowserCheatHosts} from './browser-cheat-hosts.js';

export function createBrowserCheatRooms(world,{storage=null}={}){
 const time=createBrowserCheatRoomTime(world,{storage}),weather=createBrowserCheatRoomWeather(world,{storage}),hosts=createBrowserCheatHosts(world);
 world.nativeRoomTimeMode=time.modeForArea;world.nativeRoomWeatherMode=weather.modeForController;
 return Object.freeze({
  snapshot(){const room=browserCheatCurrentRoom(world);return room?{id:room.key,name:room.label,time:time.snapshot(),weather:weather.snapshot(),hosts:hosts.status(room)}:null;},
  apply(request){
   const room=browserCheatCurrentRoom(world);if(!room||room.key!==request.roomId)throw Error('The current room changed. Refresh the room controls and try again.');
   if(request.action==='set-room-weather')return weather.apply({mode:request.mode});
   if(request.action==='set-room-time')return time.apply({mode:request.mode});
   if(request.action==='call-host')return hosts.call(room,request.hostId);
   if(request.action==='send-host')return hosts.send(room,request.hostId);
   throw Error('Unknown room cheat action.');
  },
  // The Hosts section's live line (read only): the room, its hosts and Hosts Options' two visit settings as the game reads them.
  hostStatus(){const room=browserCheatCurrentRoom(world);return{room:room?{id:room.key,name:room.label}:null,hosts:room?hosts.status(room):null,visits:hosts.visits()};},
 });
}
