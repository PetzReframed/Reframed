import {NATIVE_TOY_RESOURCE_INVENTORY as inventory} from './native-toy-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'adoption-toy-resources',label:'Native starter toy resources',endpoint:'/api/native-toy-resources'});
export const createNativeToyResourcesFromPayload=provider.fromPayload;
export const loadNativeToyResources=provider.load;
