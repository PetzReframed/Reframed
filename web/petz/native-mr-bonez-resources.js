import {NATIVE_MR_BONEZ_RESOURCE_INVENTORY as inventory} from './native-mr-bonez-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Optional Mr Bonez tile and note art merged into the canonical Rez module; older bundles omit it.
const provider=createFixedNativeResourceProvider({inventory,scope:'mr-bonez-resources',label:'Native Mr Bonez resources',endpoint:'/api/native-mr-bonez-resources',maxResourceBytes:314970,maxTotalBytes:357148});
export const createNativeMrBonezResourcesFromPayload=provider.fromPayload;
