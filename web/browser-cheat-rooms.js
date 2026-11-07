import {browserCheatCurrentRoom} from './browser-cheat-room-context.js';
import {createBrowserCheatRoomTime} from './browser-cheat-room-time.js';
import {createBrowserCheatRoomWeather} from './browser-cheat-room-weather.js';

export function createBrowserCheatRooms(world,{storage=null}={}){
 const time=createBrowserCheatRoomTime(world,{storage}),weather=createBrowserCheatRoomWeather(world,{storage});
 world.nativeRoomTimeMode=time.modeForArea;world.nativeRoomWeatherMode=weather.modeForController;
 return Object.freeze({
  snapshot(){const room=browserCheatCurrentRoom(world);return room?{id:room.key,name:room.label,time:time.snapshot(),weather:weather.snapshot()}:null;},
  apply(request){const room=browserCheatCurrentRoom(world);if(!room||room.key!==request.roomId)throw Error('The current room changed. Refresh the room controls and try again.');
   if(request.action==='set-room-weather')return weather.apply({mode:request.mode});
   if(request.action==='set-room-time')return time.apply({mode:request.mode});
   throw Error('Unknown room cheat action.');
  },
 });
}
