import {NATIVE_GOTO_ICON_RESOURCE_INVENTORY as inventory} from './native-goto-icon-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'goto-icon-resources',label:'Native Goto icons',endpoint:'/api/native-goto-icon-resources'});
export const createNativeGotoIconResourcesFromPayload=provider.fromPayload;
