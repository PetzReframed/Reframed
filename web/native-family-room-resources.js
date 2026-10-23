import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY as inventory} from './native-family-room-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'family-room-startup-resources',label:'Native Family Room resources',endpoint:'/api/native-family-room-resources',maxResourceBytes:4300380});
export const createNativeFamilyRoomResourcesFromPayload=provider.fromPayload;
export const loadNativeFamilyRoomResources=provider.load;
