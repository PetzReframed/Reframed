import {NATIVE_EDITOR_RESOURCE_INVENTORY as inventory} from './native-editor-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'editor-startup-resources',label:'Native Editor resources',endpoint:'/api/native-editor-resources'});
export const createNativeEditorResourcesFromPayload=provider.fromPayload;
export const loadNativeEditorResources=provider.load;
