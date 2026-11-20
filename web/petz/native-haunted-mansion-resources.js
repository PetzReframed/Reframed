import {NATIVE_HAUNTED_MANSION_RESOURCE_INVENTORY as inventory} from './native-haunted-mansion-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// The backdrop HAUNTEDMANSION is 2359352 bytes; with the clock parts and MrBonez the closure is 5680969 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'haunted-mansion-startup-resources',label:'Native Haunted Mansion resources',endpoint:'/api/native-haunted-mansion-resources',maxResourceBytes:2359352,maxTotalBytes:5680969});
export const createNativeHauntedMansionResourcesFromPayload=provider.fromPayload;
export const loadNativeHauntedMansionResources=provider.load;
