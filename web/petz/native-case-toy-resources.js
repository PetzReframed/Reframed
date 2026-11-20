import {NATIVE_CASE_TOY_RESOURCE_INVENTORY as inventory} from './native-case-toy-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'case-toy-resources',label:'Native Case toys',endpoint:'/api/native-case-toy-resources'});
export const createNativeCaseToyResourcesFromPayload=provider.fromPayload;
export const loadNativeCaseToyResources=provider.load;
