import {isRestoredTravelScene} from './native-restored-area-lifecycle.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
//4045c0..4046ac. The menu index argument is unread. Scene+dc is called
// even when the popup matches neither cached submenu at34 or38.
export function createNativeApplicationMenuPreparation(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application menu preparation requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native application menu preparation requires synchronous ${name}.`);return r;};
 function allowed(area){const table=area.field0;if(world.invokeNativeMenuAreaVirtual!==undefined)return call('invokeNativeMenuAreaVirtual',area,table,0xdc);if(isRestoredTravelScene(nativeSceneOfAreaTable(table))||table===NATIVE_AREA_TABLES.crib||table===NATIVE_SPECIAL_AREA_TABLES.transitory||isNativeAdoptionAreaTable(table))return 0;if(table===NATIVE_AREA_TABLES.root||isNativePlaypenAreaTable(table)||table===NATIVE_DOWNLOAD_AREA_TABLES.root||(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))||isNativeEditorAreaTable(table))return 1;throw Error('Native application menu preparation requires canonical Area+dc.');}
 function prepare(app,menu,index){const disabled=(Number(allowed(world.global66a820))&255)?0:1,edit=app.field34;if(menu===edit){call('enableMenuItem',edit,0x4e2e,disabled);return 1;}const options=app.field38;if(menu!==options)return 0;const captured=world.enableMenuItem;if(typeof captured!=='function')throw Error('Native application menu preparation requires enableMenuItem.');const enable=(...args)=>{const result=captured.call(world,...args);if(result?.then)throw Error('Native application menu preparation requires synchronous enableMenuItem.');};
  enable(options,5,disabled|0x400);const adoption=world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(world.global66a810,'Adoption Center'):call('findNativeArea4ced30',world.global66a810,'Adoption Center');const inactive=world.global66a820===adoption?0:1;enable(app.field38,0x4e43,inactive);
  const first=call('getShlGlobals').field278;enable(app.field38,0x4e45,first===1?1:disabled);const second=call('getShlGlobals').field278;enable(app.field38,0x4e44,second===0?1:disabled);enable(app.field38,0x4e46,disabled);enable(app.field38,0x4e92,1);return 1;
 }
 return{prepare};
}
