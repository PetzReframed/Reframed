import {NATIVE_SOUND_RESOURCE_INVENTORY as inventory} from './native-sound-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const providers=new Map(Object.entries(inventory).map(([kind,rows])=>[kind,createFixedNativeResourceProvider({inventory:rows,scope:`sound-playback-${kind}`,label:'Native sound resources',endpoint:`/api/native-sound-resources/${kind}`})]));
function provider(kind){const result=providers.get(kind);if(!result)throw Error('Unknown native sound module.');return result;}
export const createNativeSoundResourcesFromPayload=({kind,...options})=>provider(kind).fromPayload(options);
export const loadNativeSoundResources=({kind,...options})=>provider(kind).load(options);
