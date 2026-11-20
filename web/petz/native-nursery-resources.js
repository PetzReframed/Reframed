import {NATIVE_NURSERY_RESOURCE_INVENTORY as inventory} from './native-nursery-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'nursery-startup-resources',label:'Native Nursery resources',endpoint:'/api/native-nursery-resources'});
export const createNativeNurseryResourcesFromPayload=provider.fromPayload;
export const loadNativeNurseryResources=provider.load;
