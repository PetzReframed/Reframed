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
// Original GetLoadInfo wrappers forward463880 then delete the library.
// Verified ENV exports call their native constructors and initialization bodies.
export function createNativeAreaModulePlatform({provider,world,resourceRoot}){
 const inventory=[NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY[0],NATIVE_ADOPTION_RESOURCE_INVENTORY[0],NATIVE_EDITOR_RESOURCE_INVENTORY[0],NATIVE_NURSERY_RESOURCE_INVENTORY[0],NATIVE_KITCHEN_RESOURCE_INVENTORY[0],NATIVE_ARABIA_RESOURCE_INVENTORY[0],NATIVE_BACK_YARD_RESOURCE_INVENTORY[0]],module=provider?.modules?.[0],row=inventory.find(x=>x.container===module?.container&&x.sha256===module?.sha256);if(!row)throw Error('Native Area module platform requires verified Family Room, Adoption, Editor, Nursery, Kitchen, Arabia or Back Yard module.');
 const entries=Object.fromEntries(['GetLoadInfo','GetDLLVersion','GetSprite'].map(name=>[name,Object.freeze({module,name})]));
 const factory={getProcAddress:(owner,name)=>owner===module?entries[name]??null:null,invokeExport(owner,entry,...args){if(owner!==module||entry!==entries[entry?.name])throw Error('Native Area module platform requires canonical captured export.');if(entry.name==='GetDLLVersion')return 0x44000004;if(entry.name==='GetSprite'){const api=row===inventory[0]?createNativeFamilyRoomInitialization(world):row===inventory[1]?createNativeAdoptionAreaInitialization(world):row===inventory[2]?createNativeEditorAreaInitialization(world):row===inventory[3]?createNativeNurseryInitialization(world):row===inventory[4]?createNativeKitchenInitialization(world):row===inventory[5]?createNativeArabiaInitialization(world):createNativeBackYardInitialization(world);return api.getSprite(module,...args);}return createNativeBreedLoadInfo(world).getLoadInfo(...args);}};
 return createNativeToyModulePlatform({provider,factory,resourceRoot},[row]);
}
