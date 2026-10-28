import {NATIVE_GARMENT_RESOURCE_INVENTORY,NATIVE_GARMENT_REZ_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// The largest resource is 71908 bytes; the fourteen modules' closure is 696636 bytes and the
// Clothes model from Petz 5 Rez.dll 3640 more. The module rows come first (the platform's order).
const inventory=[...NATIVE_GARMENT_RESOURCE_INVENTORY,...NATIVE_GARMENT_REZ_RESOURCE_INVENTORY];
const provider=createFixedNativeResourceProvider({inventory,scope:'garment-resources',label:'Native garment resources',endpoint:'/api/native-garment-resources',maxResourceBytes:71908,maxTotalBytes:700276});
export const createNativeGarmentResourcesFromPayload=provider.fromPayload;
export const loadNativeGarmentResources=provider.load;
