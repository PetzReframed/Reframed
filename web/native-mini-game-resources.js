import {NATIVE_MINI_GAME_RESOURCE_INVENTORY as inventory} from './native-mini-game-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const provider=createFixedNativeResourceProvider({inventory,scope:'mini-game-common-resources',label:'Native MiniGame resources',endpoint:'/api/native-mini-game-resources',maxResourceBytes:9414554,maxTotalBytes:24120470});
export const createNativeMiniGameResourcesFromPayload=provider.fromPayload;
