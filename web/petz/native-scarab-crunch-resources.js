import {NATIVE_SCARAB_CRUNCH_RESOURCE_INVENTORY as inventory} from './native-scarab-crunch-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Optional Scarab Crunch art merged into the canonical Rez module; older bundles omit it.
const provider=createFixedNativeResourceProvider({inventory,scope:'scarab-crunch-resources',label:'Native Scarab Crunch resources',endpoint:'/api/native-scarab-crunch-resources',maxResourceBytes:1692817,maxTotalBytes:1966624});
export const createNativeScarabCrunchResourcesFromPayload=provider.fromPayload;
