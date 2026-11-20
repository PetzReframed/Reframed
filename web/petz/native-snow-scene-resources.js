import {NATIVE_SNOW_SCENE_RESOURCE_INVENTORY as inventory} from './native-snow-scene-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// Both backdrops, host LnZ, lights/smoke films, region map, text and ambient audio.
const provider=createFixedNativeResourceProvider({inventory,scope:'snow-scene-startup-resources',label:'Native Snow Scene resources',endpoint:'/api/native-snow-scene-resources',maxResourceBytes:2359352,maxTotalBytes:9446494});
export const createNativeSnowSceneResourcesFromPayload=provider.fromPayload;
export const loadNativeSnowSceneResources=provider.load;
