import {NATIVE_WILD_WEST_RESOURCE_INVENTORY as inventory} from './native-wild-west-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Data transport only. Room construction and gameplay are separate owners.
const provider=createFixedNativeResourceProvider({inventory,scope:'wild-west-startup-resources',label:'Native Wild West resources',endpoint:'/api/native-wild-west-resources',maxResourceBytes:4801091,maxTotalBytes:16632441});
export const createNativeWildWestResourcesFromPayload=provider.fromPayload;
