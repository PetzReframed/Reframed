import {NATIVE_SOUTH_SEAS_RESOURCE_INVENTORY as inventory} from './native-south-seas-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// SOUTHSEAS.bmp is 2359352 bytes; the module's 30 data resources are 10103408 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'south-seas-startup-resources',label:'Native South Seas resources',endpoint:'/api/native-south-seas-resources',maxResourceBytes:2359352,maxTotalBytes:10103408});
export const createNativeSouthSeasResourcesFromPayload=provider.fromPayload;
export const loadNativeSouthSeasResources=provider.load;
