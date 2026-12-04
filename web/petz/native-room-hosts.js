// Existing room visitors only. Future host support does not assign new animals.
// AsianTemple is the catalog spelling. The menus display Asian Temple.
const petz5OnlyRooms = new Set(['Salon', 'AsianTemple', 'Asian Temple', 'Haunted Mansion', 'Fantasy Castle']);
export const isPetz5OnlyRoom = name => petz5OnlyRooms.has(name);
const descriptions={
 'arabia-dog':'An explorer who visits Arabia.',
 'arabia-cat':'A Siamese visitor dressed as a Sphinx.',
 'southSeas-dog':'A Bulldog admiral who visits the South Seas.',
 'southSeas-cat':'A Tabby pirate who visits the South Seas.',
 'snowScene-dog':'A Sheepdog who visits the Snow Scene.',
 'snowScene-cat':'A Chinchilla Persian who visits the Snow Scene.',
 'circus-dog':'A Dachshund visitor who may bring a circus ball.',
 'circus-cat':'A Russian Blue visitor who may bring a circus ball.',
 'wildWest-dog':'A Chihuahua visitor who may bring an arrowhead or rattlesnake tail.',
 'wildWest-cat':'An Alley Cat visitor who may bring an arrowhead or rattlesnake tail.',
 'backYard-dog':'A Pig who visits the Back Yard.',
 'backYard-cat':'A Bunny who visits the Back Yard.',
};
const host=(room,species,breed,breedId,origin,lnz,banner,mix,details)=>Object.freeze({id:`${room}-${species}-${origin}`,animal:breed==='Pig'?'Pig':breed==='Bunny'?'Bunny':species==='dog'?'Dog':'Cat',species,breed,breedId,origin,lnz,banner,mix,description:descriptions[`${room}-${species}`],details});
const pair=(room,origin,dog,cat,details)=>Object.freeze([host(room,'dog',...dog.slice(0,2),origin,...dog.slice(2),details),host(room,'cat',...cat.slice(0,2),origin,...cat.slice(2),details)]);
const original={
 arabia:pair('arabia','original',['Mutt',0x3f5,'mt-arabhost.lnz','BEvent_Dog_Mt_arabhost.txt',0],['Siamese',0x3ec,'si-arabhost.lnz','BEvent_Cat_Si_arabhost.txt',1],'Original Arabia visitors: an explorer dog and a Sphinx-costumed cat.'),
 snowScene:pair('snowScene','original',['Sheepdog',0x3f9,'sd-snowhost.lnz','BEvent_Dog_Sd_snowhost.txt',0],['Chinchilla Persian',0x3ef,'rd-snowhost.lnz','BEvent_Cat_Rd_snowhost.txt',1],'Original Snow Scene visitors with the original room appearance and behavior.'),
 circus:pair('circus','original',['Dachshund',0x3fa,'dh-circhost.lnz','BEvent_Dog_Dh_circhost.txt',1],['Russian Blue',0x3f1,'rb-circhost.lnz','BEvent_Cat_Rb_circhost.txt',1],'Original Circus visitors; native visits can include a circus-ball gift.'),
 southSeas:pair('southSeas','original',['Bulldog',0x3f2,'bd-southhost.lnz','BEvent_Dog_bd_southhost.txt',0],['Tabby',0x3ee,'ta-southhost.lnz','BEvent_Cat_Ta_southhost.txt',0],'Original South Seas visitors: an admiral dog and a pirate cat.'),
 wildWest:pair('wildWest','original',['Chihuahua',0x3f3,'ch-westhost.lnz','BEvent_Dog_Ch_westhost.txt',0],['Alley Cat',0x3f0,'ac-westhost.lnz','BEvent_Cat_Ac_westhost.txt',1],'Original Wild West visitors; native visits can include an arrowhead or rattlesnake-tail gift.'),
};
original.backYard=pair('backYard','original',['Pig',0x3fc,'pg-FantCasthost.lnz','BEvent_Dog_pg_fantcasthost.txt',0],['Bunny',0x3fd,'bn-FantCasthost.lnz','BEvent_Cat_bn_fantcasthost.txt',0],'Original Pig and Bunny definitions; the existing port makes these Back Yard visitors visible.');
const futureRooms=new Set(['fantasyCastle','hauntedMansion','asianTemple']);
const rows=[['adoptionCenter','Adoption Center'],['familyRoom','Family Room'],['nursery','Nursery'],['kitchen','Kitchen'],['backYard','Back Yard'],['beach','Beach'],['southSeas','South Seas'],['arabia','Arabia'],['asianTemple','Asian Temple'],['fantasyCastle','Fantasy Castle'],['circus','Circus'],['wildWest','Wild West'],['snowScene','Snow Scene'],['hauntedMansion','Haunted Mansion'],['salon','Salon']];
const empty=Object.freeze([]);
export const NATIVE_ROOM_HOST_MODES=Object.freeze(['none','original','modded','all']);
export const NATIVE_ROOM_HOSTS=Object.freeze(rows.map(([key,label])=>Object.freeze({key,label,original:original[key]??empty,modded:empty,supportsHosts:Boolean(original[key])||futureRooms.has(key),futureSupport:futureRooms.has(key)})));
const roomsByKey=new Map(NATIVE_ROOM_HOSTS.map(row=>[row.key,row]));
export function nativeRoomHostInfo(key,mode='original'){
 const room=roomsByKey.get(key);if(!room)throw Error(`Unknown host room: ${key}`);if(!NATIVE_ROOM_HOST_MODES.includes(mode))throw Error(`Unknown host mode: ${mode}`);
 return {...room,mode,hosts:mode==='none'?[]:mode==='all'?[...room.original,...room.modded]:[...room[mode]]};
}
export const nativeRoomHostOriginAllowed=(mode,origin)=>mode==='all'||mode===origin;

export function nativeRoomHostKey(room){
 if(typeof room==='string'){
  const key=room.toLowerCase().replace(/[^a-z]/g,'');
  return NATIVE_ROOM_HOSTS.find(row=>row.key.toLowerCase()===key||row.label.toLowerCase().replace(/[^a-z]/g,'')===key)?.key??null;
 }
 return null;
}
