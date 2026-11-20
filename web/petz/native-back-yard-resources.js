import {NATIVE_BACK_YARD_RESOURCE_INVENTORY as inventory} from './native-back-yard-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'back-yard-startup-resources',label:'Native Back Yard resources',endpoint:'/api/native-back-yard-resources'});
export const createNativeBackYardResourcesFromPayload=provider.fromPayload;
export const loadNativeBackYardResources=provider.load;
