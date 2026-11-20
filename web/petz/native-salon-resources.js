import {NATIVE_SALON_RESOURCE_INVENTORY as inventory} from './native-salon-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Each backdrop BMP is 2359352 bytes; the closure is 14058418 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'salon-startup-resources',label:'Native Salon resources',endpoint:'/api/native-salon-resources',maxResourceBytes:2359352,maxTotalBytes:14058418});
export const createNativeSalonResourcesFromPayload=provider.fromPayload;
export const loadNativeSalonResources=provider.load;
