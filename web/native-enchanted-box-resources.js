import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from './native-enchanted-box-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'enchanted-box-resources',label:'Native Enchanted Box resources',endpoint:'/api/native-enchanted-box-resources'});
export const createNativeEnchantedBoxResourcesFromPayload=provider.fromPayload;
export const loadNativeEnchantedBoxResources=provider.load;
