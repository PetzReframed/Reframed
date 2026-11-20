import {NATIVE_FANTASY_CASTLE_RESOURCE_INVENTORY as inventory} from './native-fantasy-castle-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// MagicBook.spr is 5156992 bytes; with the knight strips (Petz 5 Rez.dll) the closure is 10557033 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'fantasy-castle-startup-resources',label:'Native Fantasy Castle resources',endpoint:'/api/native-fantasy-castle-resources',maxResourceBytes:5156992,maxTotalBytes:10557033});
export const createNativeFantasyCastleResourcesFromPayload=provider.fromPayload;
export const loadNativeFantasyCastleResources=provider.load;
