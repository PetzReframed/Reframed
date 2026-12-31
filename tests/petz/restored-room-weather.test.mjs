import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {restoredRoomInventory} from '../../web/petz/native-restored-room-inventory.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {createNativeBackYardConstruction} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBeachConstruction} from '../../web/petz/native-beach-construction.js';
import {createNativeSnowSceneConstruction} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSouthSeasConstruction} from '../../web/petz/native-south-seas-construction.js';
import {createNativeFamilyRoomConstruction} from '../../web/petz/native-family-room-construction.js';
import {createNativeKitchenConstruction} from '../../web/petz/native-kitchen-construction.js';
import {createBrowserCheatRoomWeather} from '../../web/petz/browser-cheat-room-weather.js';
import {createNativeAreaWeather} from '../../web/petz/native-area-weather.js';
import {createNativeWeatherSpriteConstruction} from '../../web/petz/native-weather-sprite-construction.js';

const counterparts = [
  ['Adoption Center', createNativeDownloadAreaConstruction, 0xc84, ['rain','snow'], ['thunderstorm','fog']],
  ['Back Yard', createNativeBackYardConstruction, 0xd00, ['rain','snow'], ['thunderstorm','fog']],
  ['Beach', createNativeBeachConstruction, 0xcb4, ['rain'], ['thunderstorm','fog']],
  ['Snow Scene', createNativeSnowSceneConstruction, 0xcf4, ['rain','snow'], ['fog']],
  ['South Seas Island', createNativeSouthSeasConstruction, 0xcac, ['rain'], ['thunderstorm','fog']],
  ['Family Room', createNativeFamilyRoomConstruction, 0xc8c, ['rain','snow']],
  ['Kitchen', createNativeKitchenConstruction, 0xcc0, []],
];

for (const [room, factory, size, modes, rare=[]] of counterparts) {
  test(room + ' has the same weather choices in both room sets', () => {
    const heap = createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
    const shell = {field4f8:1, field4fc:3};
    const world = {...heap.hostServices, getShlGlobals:()=>shell, getScriptCallbackGlobals:()=>shell,
      getNativeAreaConstructionScratch:()=>new Uint8Array(52), getNativeNullSprite:()=>null,
      getLocalTime:out=>out.fill(0), nextRandom:()=>0, nextUnixTime:()=>1, mapNativeLoadInfoId:id=>id,
      dispatchWorldSpriteUpdate() {}};
    constructNativeAdoptionReference(heap, heap.registerStaticStorage(new Uint8Array(16)), world);
    const makers = createNativeWeatherSpriteConstruction(world);
    world.constructNativeRainMaker4f0c30 = raw=>makers.construct(raw,'rain',1);
    world.constructNativeSnowMaker4f11b0 = raw=>makers.construct(raw,'snow',1);
    const initMaker = (actor,id,indoor)=>{ actor.execution.flag3c7c=indoor; };
    world.initializeNativeRainMaker4f0e70 = world.initializeNativeSnowMaker4f13f0 = initMaker;
    const weather = createNativeAreaWeather(world);
    const cheat = createBrowserCheatRoomWeather(world);
    world.nativeRoomWeatherMode = cheat.modeForController;
    const [container,,sha256] = restoredRoomInventory[room].module;
    for (const restored of [false,true]) {
      world.restoredRoomSet = restored ? {[room]:{}} : null;
      world.restoredFamilyRoom = restored && room==='Family Room';
      const build = factory(world);
      const construct = room==='Adoption Center' ? build.constructAdoption : build.construct;
      const area = construct(world.allocateNativePetConstruction(size), {container,sha256});
      world.global66a810 = {field4:{fieldc:area}};
      if (restored) assert.equal(area.flag694,0,'keep the original Petz 4 room artwork');
      const indoor = Number(room==='Family Room');
      if (area.flag9bc || area.flag9bd) {
        const raw = world.allocateNativePetConstruction(0x44);
        weather.construct(raw);
        area.field9b8 = raw;
        weather.initialize(raw,area.flag9bd,area.flag9bc,area.flag9be);
        assert.equal(area.flag9be,indoor);
      }
      assert.deepEqual(cheat.snapshot().choices.map(choice=>choice.value),modes.length ? ['natural','clear',...modes,...rare] : []);
      for (const mode of modes) {
        cheat.apply({mode});
        weather.update(area.field9b8);
        assert.equal(cheat.snapshot().active,mode);
        shell.field4f8=0;
        weather.update(area.field9b8);
        assert.equal(cheat.snapshot().active,'clear');
        shell.field4f8=1;
        cheat.apply({mode:'natural'});
      }
    }
  });
}
