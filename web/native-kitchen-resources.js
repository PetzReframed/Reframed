import {NATIVE_KITCHEN_RESOURCE_INVENTORY as inventory} from './native-kitchen-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'kitchen-startup-resources',label:'Native Kitchen resources',endpoint:'/api/native-kitchen-resources'});
export const createNativeKitchenResourcesFromPayload=provider.fromPayload;
export const loadNativeKitchenResources=provider.load;
