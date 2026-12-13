import {isNativeBreedVtable} from './native-breed-startup-values.js';

// The saved GUID is shared by the file header (+320) and the pet's own ancestry (+1c).
// A renamed pet keeps it, while a copied pet can be assigned a new one in place.
export function browserHexPetKey(guid){
 if(!(guid instanceof Uint8Array)||guid.length!==16||!guid.some(Boolean))return null;
 return Array.from(guid,byte=>byte.toString(16).padStart(2,'0')).join('');
}

// Avoid building a new string for each draw. Check the live bytes on reuse
// because duplicate identity repair can change an existing ancestry record.
const keys=new WeakMap();
export function browserHexPetState(actor){
 const state=actor?.execution,table=state?.field0;
 if(!isNativeBreedVtable(table)&&table?.address!==0x5b7e28&&table?.address!==0x5b88c0&&table?.address!==0x5b92d8)return null;
 if(state.flag3e14||state.flag1c8)return null;
 return state;
}
export function browserHexActorKey(actor){
 const guid=browserHexPetState(actor)?.field4b64?.field5bbb4?.field1c;
 if(!(guid instanceof Uint8Array)||guid.length!==16)return null;
 const cached=keys.get(guid);
 if(cached){
  let i=0;
  while(i<16&&cached.bytes[i]===guid[i])i++;
  if(i===16)return cached.key;
 }
 const key=browserHexPetKey(guid);
 keys.set(guid,{bytes:guid.slice(),key});
 return key;
}
