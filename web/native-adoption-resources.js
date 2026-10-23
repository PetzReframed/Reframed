import {NATIVE_ADOPTION_RESOURCE_INVENTORY as inventory} from './native-adoption-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'adoption-startup-resources',label:'Native adoption resources',endpoint:'/api/native-adoption-resources'});
export const createNativeAdoptionResourcesFromPayload=provider.fromPayload;
export const loadNativeAdoptionResources=provider.load;
