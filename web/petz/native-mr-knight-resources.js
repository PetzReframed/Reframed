import {NATIVE_MR_KNIGHT_RESOURCE_INVENTORY as inventory} from './native-mr-knight-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Optional Mr Knight art merged into the canonical Rez module; older bundles omit it.
const provider=createFixedNativeResourceProvider({inventory,scope:'mr-knight-resources',label:'Native Mr Knight resources',endpoint:'/api/native-mr-knight-resources',maxResourceBytes:551667,maxTotalBytes:667186});
export const createNativeMrKnightResourcesFromPayload=provider.fromPayload;
