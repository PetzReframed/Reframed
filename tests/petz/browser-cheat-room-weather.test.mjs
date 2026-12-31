import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatRoomWeather,BROWSER_ROOM_WEATHER_KEY} from '../../web/petz/browser-cheat-room-weather.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
import {createNativeAreaWeather} from '../../web/petz/native-area-weather.js';
import {createNativeSandstorm} from '../../web/petz/native-sandstorm.js';
import {createNativeRareWeather} from '../../web/petz/native-rare-weather.js';
import {createNativeWeatherSpriteConstruction} from '../../web/petz/native-weather-sprite-construction.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';

function fixture({rain=true,snow=true,indoor=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),saved=new Map(),shell={field4f8:1};let reads=0,random=0,updates=0;
 const world={...heap.hostServices,nextRandom:()=>{random++;return 0;},nextUnixTime:()=>1,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,getLocalTime:bytes=>bytes.fill(0),dispatchWorldSpriteUpdate:()=>{updates++;}};
 const storage={getItem:key=>{reads++;return saved.get(key)??null;},setItem:(key,value)=>saved.set(key,value)};
 function room(key,{rain=true,snow=true,indoor=false}={}){
  const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4)),root={};registerNativeSceneAreaTables(key,{root,download:{},banner:{}});area.field0=root;
  const raw=world.allocateNativePetConstruction(0x44),native=createNativeAreaWeather(world),record=native.construct(raw);area.field9b8=raw;
  raw[0xe]=Number(snow);raw[0xf]=Number(rain);raw[0x10]=Number(indoor);
  for(const[kind,offset,size,on]of [['rain',4,0x3c9c,rain],['snow',0,0x3c94,snow]])if(on){const maker=createNativeWeatherSpriteConstruction(world).construct(world.allocateNativePetConstruction(size),kind,1);maker.execution.flag3c7c=Number(indoor);record['field'+offset]=maker;}
  return{area,raw,record,native};
 }
 const a=room('arabia',{rain,snow,indoor});world.global66a810={field4:{fieldc:a.area}};
 const api=createBrowserCheatRoomWeather(world,{storage});world.nativeRoomWeatherMode=api.modeForController;
 return{heap,world,shell,storage,saved,a,api,room,reads:()=>reads,random:()=>random,updates:()=>updates};
}

test('weather choices use only actual makers and unsupported rooms reject without allocation',()=>{
 const f=fixture({snow:false});assert.deepEqual(f.api.snapshot().choices.map(c=>c.value),['natural','clear','rain']);
 const before=f.heap.diagnostics();assert.throws(()=>f.api.apply({mode:'snow'}),/supported/);assert.deepEqual(f.heap.diagnostics(),before);
 f.a.area.field9b8=null;assert.equal(f.api.snapshot().supported,false);assert.throws(()=>f.api.apply({mode:'rain'}),/supported/);
});

test('explicit weather starts native makers and stops repeat flags while falling particles finish normally',()=>{
 const f=fixture(),rain=f.a.record.field4,snow=f.a.record.field0;
 const particle=createNativeWeatherParticles(f.world).construct(f.world.allocateNativePetConstruction(0x3c84),'rain',1),rows=f.world.allocateNativePetConstruction(4);
 f.heap.writePointer(rows,0,particle);rain.execution.field3c60=rows;rain.execution.field3c78=1;particle.execution.flag3c74=1;particle.execution.flag3c75=1;
 const timers=f.a.raw.slice(0x14),allocations=f.heap.diagnostics(),random=f.random();
 f.api.apply({mode:'rain'});assert.equal(rain.execution.flag3c6c,1);assert.equal(f.a.raw[0xc],1);
 f.api.apply({mode:'snow'});assert.equal(rain.execution.flag3c6c,0);assert.equal(particle.execution.flag3c74,0);assert.equal(particle.execution.flag3c75,1);assert.equal(snow.execution.flag3c6c,1);assert.equal(f.a.raw[0xd],1);
 f.api.apply({mode:'clear'});assert.equal(snow.execution.flag3c6c,0);assert.equal(f.a.record.field8,0);assert.equal(f.a.raw[0xc]|f.a.raw[0xd],0);
 assert.deepEqual(f.a.raw.slice(0x14),timers);assert.deepEqual(f.heap.diagnostics(),allocations);assert.equal(f.random(),random);
});

test('forced weather runs normal maker updates without native random scheduling and preserves indoor suppression',()=>{
 const f=fixture({indoor:true});f.api.apply({mode:'snow'});const random=f.random(),timers=f.a.raw.slice(0x14);
 for(let i=0;i<50;i++)f.a.native.update(f.a.raw);
 assert.equal(f.updates(),100);assert.equal(f.random(),random);assert.equal(f.a.record.field0.execution.flag3c7c,1);assert.equal(f.a.record.field4.execution.flag3c7c,1);assert.deepEqual(f.a.raw.slice(0x14),timers);assert.equal(f.reads(),1);
});

test('per-room overrides persist across new controllers and Natural removes only the selected room',()=>{
 const f=fixture();f.api.apply({mode:'rain'});const b=f.room('wildWest');f.world.global66a810.field4.fieldc=b.area;assert.equal(f.api.snapshot().mode,'natural');f.api.apply({mode:'snow'});
 const reload=createBrowserCheatRoomWeather(f.world,{storage:f.storage});assert.equal(reload.snapshot().mode,'snow');reload.apply({mode:'natural'});
 assert.deepEqual(JSON.parse(f.saved.get(BROWSER_ROOM_WEATHER_KEY)).rooms,{arabia:'rain'});
 const replacement=f.room('arabia');f.world.global66a810.field4.fieldc=replacement.area;assert.equal(reload.modeForController(replacement.raw),'rain');assert.equal(reload.modeForController(f.a.raw),null);
});

test('room weather gates natural scheduling and forced precipitation independently of the global switch',()=>{
 const f=fixture();
 let enabled=true;
 f.world.nativeSceneOptions={weatherEnabled:area=>{assert.equal(area,f.a.area);return enabled;}};
 f.shell.field4f8=0;
 assert.equal(f.api.snapshot().enabled,true);
 const random=f.random();
 f.a.native.update(f.a.raw,f.a.area);
 assert.ok(f.random()>random);
 f.api.apply({mode:'rain'});assert.equal(f.a.raw[0xc],1);
 enabled=false;f.shell.field4f8=1;
 f.a.native.update(f.a.raw,f.a.area);assert.equal(f.a.raw[0xc],0);
 assert.equal(f.api.snapshot().enabled,false);
 const stopped=f.random();
 f.a.native.update(f.a.raw,f.a.area);assert.equal(f.random(),stopped);
 enabled=true;f.a.native.update(f.a.raw,f.a.area);assert.equal(f.a.raw[0xc],1);
});

test('General Options weather-off stops forced effects and still permits Natural reset',()=>{
 const f=fixture();f.api.apply({mode:'rain'});f.shell.field4f8=0;
 assert.equal(f.api.snapshot().enabled,false);assert.match(f.api.snapshot().reason,/Scene/);assert.equal(f.api.modeForController(f.a.raw),null);
 assert.throws(()=>f.api.apply({mode:'snow'}),/Weather Effects/);f.a.native.update(f.a.raw);assert.equal(f.a.raw[0xc],0);
 f.api.apply({mode:'natural'});assert.equal(f.api.snapshot().mode,'natural');assert.deepEqual(JSON.parse(f.saved.get(BROWSER_ROOM_WEATHER_KEY)).rooms,{});
});

// What it says is a sentence of the catalog (browser-cheat-options.js): the English one and its record.
test('the weather results, reasons and refusals carry the record of their catalog sentence',()=>{
 const f=fixture();
 assert.deepEqual(f.api.apply({mode:'rain'}),{message:'Rain selected for this room.',said:{message:{key:'cheats.result.weather.rain',values:{}}}});
 assert.deepEqual(f.api.apply({mode:'natural'}),{message:'Natural weather restored.',said:{message:{key:'cheats.result.weather.natural',values:{}}}});
 f.shell.field4f8=0;assert.deepEqual(f.api.snapshot().said,{reason:{key:'cheats.refusal.weatherOff',values:{}}});
 assert.throws(()=>f.api.apply({mode:'snow'}),error=>error.message==='Enable Weather Effects for this room in Scene first.'&&error.said.message.key==='cheats.refusal.weatherOffFirst');
 f.a.area.field9b8=null;assert.deepEqual(f.api.snapshot().said,{reason:{key:'cheats.refusal.noWeather',values:{}}});
 assert.throws(()=>f.api.apply({mode:'rain'}),error=>error.message==='Choose weather supported by the current room.'&&error.said.message.key==='cheats.refusal.weatherUnsupported');
});

test('failed storage leaves policy and native effect unchanged; corrupt stored data is ignored',()=>{
 const f=fixture();f.api.apply({mode:'rain'});const before=f.a.raw.slice();f.storage.setItem=()=>{throw Error('quota');};assert.throws(()=>f.api.apply({mode:'snow'}),/quota/);assert.deepEqual(f.a.raw,before);assert.equal(f.api.snapshot().mode,'rain');
 const api=createBrowserCheatRoomWeather(f.world,{storage:{getItem:()=>'{broken'}});assert.equal(api.snapshot().mode,'natural');
});

test('thunderstorms and fog use the outdoor rain controller and persist per room',()=>{
 const f=fixture(),yard=f.room('backYard'),snow=f.room('snowScene');
 f.world.nativeRareWeather=createNativeRareWeather(f.world,{thunder:{stop(){}}});
 f.shell.field368=1;
 f.world.global66a810.field4.fieldc=yard.area;
 assert.deepEqual(f.api.snapshot().choices.slice(-2),[{value:'thunderstorm',label:'Thunderstorm'},{value:'fog',label:'Fog'}]);
 assert.deepEqual(f.api.apply({mode:'thunderstorm'}).said.message,{key:'cheats.result.weather.thunderstorm',values:{}});
 assert.equal(yard.raw[0xc],1);
 yard.native.update(yard.raw,yard.area);
 assert.equal(f.api.snapshot().active,'thunderstorm');
 f.world.global66a810.field4.fieldc=snow.area;
 assert.equal(f.api.snapshot().active,'clear');
 assert.throws(()=>f.api.apply({mode:'thunderstorm'}),/supported/);
 f.api.apply({mode:'rain'});
 assert.deepEqual(f.api.apply({mode:'fog'}).said.message,{key:'cheats.result.weather.fog',values:{}});
 assert.equal(snow.raw[0xc]|snow.raw[0xd],0);
 snow.native.update(snow.raw,snow.area);
 const reload=createBrowserCheatRoomWeather(f.world,{storage:f.storage});
 assert.equal(reload.snapshot().active,'fog');
 assert.equal(reload.modeForController(snow.raw),'fog');
 f.shell.field4f8=0;
 assert.equal(reload.modeForController(snow.raw),null);
 snow.native.update(snow.raw,snow.area);
 assert.equal(reload.snapshot().active,'clear');
 assert.throws(()=>reload.apply({mode:'fog'}),/Weather Effects/);
 reload.apply({mode:'natural'});
 assert.deepEqual(JSON.parse(f.saved.get(BROWSER_ROOM_WEATHER_KEY)).rooms,{backYard:'thunderstorm'});
 f.shell.field4f8=1;
 f.world.global66a810.field4.fieldc=yard.area;
 assert.equal(reload.modeForController(yard.raw),'thunderstorm');
});

test('saved outdoor effects stay unavailable indoors or without a live rain maker',()=>{
 const f=fixture(),yard=f.room('backYard');
 f.world.global66a810.field4.fieldc=yard.area;
 f.api.apply({mode:'fog'});
 const noMaker=f.room('backYard');
 noMaker.record.field4=null;
 for(const room of [noMaker,f.room('backYard',{indoor:true}),f.room('backYard',{rain:false})]){
  f.world.global66a810.field4.fieldc=room.area;
  assert.equal(f.api.snapshot().mode,'natural');
  assert.equal(f.api.modeForController(room.raw),null);
  for(const mode of ['thunderstorm','fog'])assert.throws(()=>f.api.apply({mode}),/supported/);
 }
});

test('Wild West offers sandstorms without allocating rain or snow makers and saves the room override',()=>{
 const f=fixture(),west=f.room('wildWest',{rain:false,snow:false});f.world.global66a810.field4.fieldc=west.area;
 assert.deepEqual(f.api.snapshot().choices.map(c=>c.value),['natural','clear','sandstorm']);
 const before=f.heap.diagnostics();
 assert.deepEqual(f.api.apply({mode:'sandstorm'}).said.message,{key:'cheats.result.weather.sandstorm',values:{}});
 assert.equal(f.api.modeForController(west.raw),'sandstorm');assert.deepEqual(f.heap.diagnostics(),before);
 f.world.nativeSandstorm={active:true};assert.equal(f.api.snapshot().active,'sandstorm');
 const reloaded=createBrowserCheatRoomWeather(f.world,{storage:f.storage});assert.equal(reloaded.snapshot().mode,'sandstorm');
 f.world.global66a810.field4.fieldc=f.a.area;assert.equal(f.api.snapshot().mode,'natural');assert.throws(()=>f.api.apply({mode:'sandstorm'}),/supported/);
});

test('a sandstorm override stops existing rain and snow and never dispatches an unsupported native mode',()=>{
 const f=fixture(),west=f.room('wildWest');f.world.global66a810.field4.fieldc=west.area;
 f.api.apply({mode:'rain'});assert.equal(west.raw[0xc],1);
 f.api.apply({mode:'sandstorm'});assert.equal(west.raw[0xc],0);assert.equal(west.raw[0xd],0);
 assert.doesNotThrow(()=>west.native.update(west.raw));
 f.shell.field4f8=0;assert.throws(()=>f.api.apply({mode:'sandstorm'}),/Weather Effects/);
});

test('Wild West without a precipitation controller offers and runs persisted sandstorm choices',()=>{
 const f=fixture(),west=f.room('wildWest',{rain:false,snow:false});
 // Area::enter creates no controller when both precipitation flags are clear.
 west.area.field9b8=null;f.world.global66a810.field4.fieldc=west.area;
 Object.assign(f.shell,{field368:1,field2ac:{field0:0,field4:0,field8:1024,fieldc:768}});
 const storm=createNativeSandstorm(f.world,{surface:{}});f.world.nativeSandstorm=storm;
 assert.equal(f.api.snapshot().supported,true);
 assert.deepEqual(f.api.snapshot().choices.map(c=>c.value),['natural','clear','sandstorm']);
 const allocations=f.heap.diagnostics();f.api.apply({mode:'sandstorm'});
 assert.equal(f.api.modeForController(null),'sandstorm');storm.update(west.area);
 assert.equal(storm.active,true);assert.equal(f.api.snapshot().active,'sandstorm');
 const reload=createBrowserCheatRoomWeather(f.world,{storage:f.storage});
 assert.equal(reload.snapshot().mode,'sandstorm');assert.equal(reload.modeForController(null),'sandstorm');
 f.api.apply({mode:'clear'});f.shell.field368++;storm.update(west.area);assert.equal(storm.active,false);
 f.api.apply({mode:'natural'});assert.equal(f.api.modeForController(null),null);
 f.shell.field4f8=0;assert.throws(()=>f.api.apply({mode:'sandstorm'}),/Weather Effects/);
 f.a.area.field9b8=null;f.world.global66a810.field4.fieldc=f.a.area;
 assert.equal(f.api.snapshot().supported,false);assert.equal(f.api.modeForController(null),null);
 assert.deepEqual(f.heap.diagnostics(),allocations);storm.dispose();
});
