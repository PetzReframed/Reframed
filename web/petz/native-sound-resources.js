import {NATIVE_SOUND_RESOURCE_INVENTORY as inventory} from './native-sound-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
import {spendNativeApplicationPacket} from './native-application-loader.js';
const providers=new Map(Object.entries(inventory).map(([kind,rows])=>[kind,createFixedNativeResourceProvider({inventory:rows,scope:`sound-playback-${kind}`,label:'Native sound resources',endpoint:`/api/native-sound-resources/${kind}`})]));
function provider(kind){const result=providers.get(kind);if(!result)throw Error('Unknown native sound module.');return result;}
export const createNativeSoundResourcesFromPayload=({kind,...options})=>provider(kind).fromPayload(options);
// Each kind is a separate provider packet. The loader decides which arrays
// can transfer using reference counts across all packets, including breeds.
export async function prepareNativeApplicationSounds(payload,owned,moduleRegistry,read=createNativeSoundResourcesFromPayload){
 const packets=payload.sounds,sounds=[];
 for(const kind of Object.keys(packets)){
  const packet=packets[kind];
  sounds.push(await read({kind,payload:owned?spendNativeApplicationPacket(packet):packet,moduleRegistry}));
  if(owned)packets[kind]=null;
 }
 if(owned)payload.sounds=null;
 return sounds;
}
export const loadNativeSoundResources=({kind,...options})=>provider(kind).load(options);
