import {NATIVE_GARMENT_RESOURCE_INVENTORY,NATIVE_GARMENT_REZ_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// The largest resource is 94747 bytes; the 196 modules' closure (187 original and nine
// imported earlier-game garments) and the Clothes model from Petz 5 Rez.dll total 7692742 bytes in 1648 resources. The module rows come first (the platform's order).
const inventory=[...NATIVE_GARMENT_RESOURCE_INVENTORY,...NATIVE_GARMENT_REZ_RESOURCE_INVENTORY];
const provider=createFixedNativeResourceProvider({inventory,scope:'garment-resources',label:'Native garment resources',endpoint:'/api/native-garment-resources',maxResourceBytes:94747,maxTotalBytes:7692742,maxResources:1648});
export const createNativeGarmentResourcesFromPayload=provider.fromPayload;
export const loadNativeGarmentResources=provider.load;
