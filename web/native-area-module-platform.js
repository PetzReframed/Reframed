import {NATIVE_WILD_WEST_RESOURCE_INVENTORY} from './native-wild-west-resource-inventory.js';
import {createNativeWildWestAreaInitialization} from './native-wild-west-area-initialization.js';
import {NATIVE_CIRCUS_RESOURCE_INVENTORY} from './native-circus-resource-inventory.js';
import {createNativeCircusAreaInitialization} from './native-circus-area-initialization.js';
import {NATIVE_SNOW_SCENE_RESOURCE_INVENTORY} from './native-snow-scene-resource-inventory.js';
import {createNativeSnowSceneInitialization} from './native-snow-scene-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeToyModulePlatform} from './native-starter-toy-module-platform.js';
import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY} from './native-family-room-resource-inventory.js';
import {NATIVE_ADOPTION_RESOURCE_INVENTORY} from './native-adoption-resource-inventory.js';
import {NATIVE_NURSERY_RESOURCE_INVENTORY} from './native-nursery-resource-inventory.js';
import {createNativeNurseryInitialization} from './native-nursery-initialization.js';
import {NATIVE_EDITOR_RESOURCE_INVENTORY} from './native-editor-resource-inventory.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeEditorAreaInitialization} from './native-editor-area-initialization.js';
import {NATIVE_KITCHEN_RESOURCE_INVENTORY} from './native-kitchen-resource-inventory.js';
import {createNativeKitchenInitialization} from './native-kitchen-initialization.js';
import {NATIVE_ARABIA_RESOURCE_INVENTORY} from './native-arabia-resource-inventory.js';
import {createNativeArabiaInitialization} from './native-arabia-initialization.js';
import {NATIVE_BACK_YARD_RESOURCE_INVENTORY} from './native-back-yard-resource-inventory.js';
import {createNativeBackYardInitialization} from './native-back-yard-initialization.js';
import {NATIVE_ASIAN_TEMPLE_RESOURCE_INVENTORY} from './native-asian-temple-resource-inventory.js';
import {createNativeAsianTempleInitialization} from './native-asian-temple-initialization.js';
import {NATIVE_FANTASY_CASTLE_RESOURCE_INVENTORY} from './native-fantasy-castle-resource-inventory.js';
import {createNativeFantasyCastleInitialization} from './native-fantasy-castle-initialization.js';
import {NATIVE_BEACH_RESOURCE_INVENTORY} from './native-beach-resource-inventory.js';
import {createNativeBeachInitialization} from './native-beach-initialization.js';
import {NATIVE_HAUNTED_MANSION_RESOURCE_INVENTORY} from './native-haunted-mansion-resource-inventory.js';
import {createNativeHauntedMansionInitialization} from './native-haunted-mansion-initialization.js';
import {NATIVE_SALON_RESOURCE_INVENTORY} from './native-salon-resource-inventory.js';
import {createNativeSalonInitialization} from './native-salon-initialization.js';
import {NATIVE_SOUTH_SEAS_RESOURCE_INVENTORY} from './native-south-seas-resource-inventory.js';
import {createNativeSouthSeasInitialization} from './native-south-seas-initialization.js';
// Original GetLoadInfo wrappers forward463880 then delete the library.
// Verified ENV exports call their native constructors and initialization bodies.
export function createNativeAreaModulePlatform({provider,world,resourceRoot}){
 const inventory=[NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY[0],NATIVE_ADOPTION_RESOURCE_INVENTORY[0],NATIVE_EDITOR_RESOURCE_INVENTORY[0],NATIVE_NURSERY_RESOURCE_INVENTORY[0],NATIVE_KITCHEN_RESOURCE_INVENTORY[0],NATIVE_ARABIA_RESOURCE_INVENTORY[0],NATIVE_BACK_YARD_RESOURCE_INVENTORY[0],NATIVE_ASIAN_TEMPLE_RESOURCE_INVENTORY[0],NATIVE_FANTASY_CASTLE_RESOURCE_INVENTORY[0],NATIVE_BEACH_RESOURCE_INVENTORY[0],NATIVE_SALON_RESOURCE_INVENTORY[0],NATIVE_HAUNTED_MANSION_RESOURCE_INVENTORY[0],NATIVE_SOUTH_SEAS_RESOURCE_INVENTORY[0],NATIVE_SNOW_SCENE_RESOURCE_INVENTORY[0],NATIVE_CIRCUS_RESOURCE_INVENTORY[0],NATIVE_WILD_WEST_RESOURCE_INVENTORY[0]],module=provider?.modules?.[0],row=inventory.find(x=>x.container===module?.container&&x.sha256===module?.sha256);if(!row)throw Error('Native Area module platform requires verified Family Room, Adoption, Editor, Nursery, Kitchen, Arabia, Back Yard, AsianTemple, Fantasy Castle, Beach, Salon, Haunted Mansion, South Seas, Snow Scene, Circus or Wild West module.');
 const entries=Object.fromEntries(['GetLoadInfo','GetDLLVersion','GetSprite'].map(name=>[name,Object.freeze({module,name})]));
 const factory={getProcAddress:(owner,name)=>owner===module?entries[name]??null:null,invokeExport(owner,entry,...args){if(owner!==module||entry!==entries[entry?.name])throw Error('Native Area module platform requires canonical captured export.');if(entry.name==='GetDLLVersion')return 0x44000004;if(entry.name==='GetSprite'){const api=row===inventory[0]?createNativeFamilyRoomInitialization(world):row===inventory[1]?createNativeAdoptionAreaInitialization(world):row===inventory[2]?createNativeEditorAreaInitialization(world):row===inventory[3]?createNativeNurseryInitialization(world):row===inventory[4]?createNativeKitchenInitialization(world):row===inventory[5]?createNativeArabiaInitialization(world):row===inventory[6]?createNativeBackYardInitialization(world):row===inventory[7]?createNativeAsianTempleInitialization(world):row===inventory[8]?createNativeFantasyCastleInitialization(world):row===inventory[10]?createNativeSalonInitialization(world):row===inventory[11]?createNativeHauntedMansionInitialization(world):row===inventory[12]?createNativeSouthSeasInitialization(world):row===inventory[13]?createNativeSnowSceneInitialization(world):row===inventory[14]?createNativeCircusAreaInitialization(world):row===inventory[15]?createNativeWildWestAreaInitialization(world):createNativeBeachInitialization(world);return api.getSprite(module,...args);}return createNativeBreedLoadInfo(world).getLoadInfo(...args);}};
 return createNativeToyModulePlatform({provider,factory,resourceRoot},[row]);
}
