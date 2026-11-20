import {NATIVE_BEACH_RESOURCE_INVENTORY as inventory} from './native-beach-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// BeachWaves.spr is 4918784 bytes; the module's 41 data resources are 15319516 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'beach-startup-resources',label:'Native Beach resources',endpoint:'/api/native-beach-resources',maxResourceBytes:4918784,maxTotalBytes:15319516});
export const createNativeBeachResourcesFromPayload=provider.fromPayload;
export const loadNativeBeachResources=provider.load;
