import {NATIVE_MOUSE_RESOURCE_INVENTORY as inventory} from './native-mouse-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const fixed=createFixedNativeResourceProvider({inventory,scope:'mouse-startup-resources',label:'Native MouseSprite resources',endpoint:'/api/native-mouse-resources'});
export const createNativeMouseResourcesFromPayload=fixed.fromPayload;
export const loadNativeMouseResources=fixed.load;
