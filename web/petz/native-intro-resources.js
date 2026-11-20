import {NATIVE_INTRO_RESOURCE_INVENTORY as inventory} from './native-intro-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const fixed=createFixedNativeResourceProvider({inventory,scope:'intro-retail-resources',label:'Native Intro Retail resources',endpoint:'/api/native-intro-resources'});
export const createNativeIntroResourcesFromPayload=fixed.fromPayload;
export const loadNativeIntroResources=fixed.load;
