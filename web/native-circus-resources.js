import {NATIVE_CIRCUS_RESOURCE_INVENTORY as inventory} from './native-circus-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Both backdrops, host LnZ, band/machine/dial/handle films, regions and audio.
const provider=createFixedNativeResourceProvider({inventory,scope:'circus-startup-resources',label:'Native Circus resources',endpoint:'/api/native-circus-resources',maxResourceBytes:2359352,maxTotalBytes:8928160});
export const createNativeCircusResourcesFromPayload=provider.fromPayload;
export const loadNativeCircusResources=provider.load;
