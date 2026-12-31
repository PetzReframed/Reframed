import {browserHexActorKey,browserHexPetKey} from './browser-hex-pets.js';
import {PET_STATE_BYTES} from './pet-save.js';
import {isCustomToyColor,NATIVE_TOY_COLOR_COUNT} from './toy-paint-color.js';

// Reframed settings travel in the player's backup. The native file carries
// just the closest palette index for each group (PetSavedColorInfo::StreamOut).
const KEY='petz-port.pet-paint.v1',EMPTY=Object.freeze({});
const FLAGS=PET_STATE_BYTES+4,GROUPS=FLAGS+6+4+512+4;
function savedGroups(bytes){
 if(bytes.length<GROUPS+15*4+4+512*4||!bytes[FLAGS]||bytes[FLAGS+1])return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(0x318,true)!==0x0acb0003||view.getInt32(FLAGS+6,true)!==512||
    view.getInt32(GROUPS-4,true)!==15||view.getInt32(GROUPS+15*4,true)!==512)return null;
 return view;
}
const petKey=bytes=>browserHexPetKey(bytes.subarray(0x320,0x330));
export function createPetPaintStorage(storage){
 const live=new Map(),saved=new Map();
 try{
  for(const [key,groups] of Object.entries(JSON.parse(storage?.getItem(KEY)??'{}'))){
   if(/^[0-9a-f]{32}$/.test(key)&&groups&&typeof groups==='object')saved.set(key,groups);
  }
 }catch{}
 function set(key,colors){
  const next={};
  for(let i=0;i<15;i++)if(isCustomToyColor(colors?.[i]))next[i]=colors[i];
  if(Object.keys(next).length)live.set(key,Object.freeze(next));
  else live.delete(key);
 }
 // The same GUID can come back from another game with different paint.
 // Preserve a matching group across edits to other groups or to the pet's profile.
 function mount(bytes){
  if(!saved.size&&!live.size)return;
  const key=petKey(bytes),groups=saved.get(key),view=groups&&savedGroups(bytes),colors={};
  if(view)for(let i=0;i<15;i++){
   const pair=groups[i],index=view.getInt32(GROUPS+4*i,true);
   if(index>=10&&index<10+10*NATIVE_TOY_COLOR_COUNT&&pair?.[0]===index)colors[i]=pair[1];
  }
  set(key,colors);
 }
 // Publish a change only after the corresponding native save succeeds.
 function committed(bytes){
  if(!saved.size&&!live.size)return;
  const key=petKey(bytes),colors=live.get(key);
  if(!colors&&!saved.has(key))return;
  const view=colors&&savedGroups(bytes),groups={};
  if(view)for(const [group,color] of Object.entries(colors)){
   const index=view.getInt32(GROUPS+4*group,true);
   if(index>=10&&index<10+10*NATIVE_TOY_COLOR_COUNT)groups[group]=[index,color];
  }
  const next=Object.keys(groups).length?groups:undefined;
  if(JSON.stringify(saved.get(key))===JSON.stringify(next))return;
  const data=Object.fromEntries(saved);
  if(next)data[key]=next;else delete data[key];
  try{
   if(next||saved.size>1)storage.setItem(KEY,JSON.stringify(data));
   else storage.removeItem(KEY);
  }catch(error){console.error(error);return;}
  // A refused settings write must be retried on the next pet save.
  if(next)saved.set(key,next);else saved.delete(key);
 }
 return {live,set,mount,committed,get size(){return live.size||saved.size;}};
}

export function readPetPaint(world,actor,missing=EMPTY){
 const live=world.nativePetPaint?.live;
 return live?.size?live.get(browserHexActorKey(actor))??missing:missing;
}
export function savePetPaint(world,actor,colors){
 const key=browserHexActorKey(actor);
 if(key)(world.nativePetPaint??=createPetPaintStorage()).set(key,colors);
}
