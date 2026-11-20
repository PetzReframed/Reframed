import {NATIVE_ARABIA_RESOURCE_INVENTORY as inventory} from './native-arabia-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'arabia-startup-resources',label:'Native Arabia resources',endpoint:'/api/native-arabia-resources'});
export const createNativeArabiaResourcesFromPayload=provider.fromPayload;
export const loadNativeArabiaResources=provider.load;
