import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as toys,NATIVE_FAMILY_ROOM_TOY_COMMON_RESOURCE_INVENTORY as common} from './native-family-room-toy-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory:[...toys,common],scope:'family-room-toy-resources',label:'Native Family Room toys',endpoint:'/api/native-family-room-toy-resources'});
export const createNativeFamilyRoomToyResourcesFromPayload=provider.fromPayload;
export const loadNativeFamilyRoomToyResources=provider.load;
