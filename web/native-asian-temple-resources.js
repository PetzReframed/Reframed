import {NATIVE_ASIAN_TEMPLE_RESOURCE_INVENTORY as inventory} from './native-asian-temple-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
// DayToCloudy.spr is 7264791 bytes; with the Sleeping Monkey strip (Petz 5 Rez.dll) the closure is 19558026 bytes.
const provider=createFixedNativeResourceProvider({inventory,scope:'asian-temple-startup-resources',label:'Native AsianTemple resources',endpoint:'/api/native-asian-temple-resources',maxResourceBytes:7264791,maxTotalBytes:19558026});
export const createNativeAsianTempleResourcesFromPayload=provider.fromPayload;
export const loadNativeAsianTempleResources=provider.load;
