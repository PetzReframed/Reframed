// Editable adoption suggestions, and the names of Tools > Breed's kids. This UI RNG never consumes the simulation RNG.
export const BROWSER_PET_NAME_FILES=Object.freeze({
  "Alley Cat": "alley-cat",
  "B+W Shorthair": "b-and-w-shorthair",
  "Bunny": "bunny",
  "Calico": "calico",
  "Chinchilla Persian": "chinchilla-persian",
  "Desert Lynx": "desert-lynx",
  "Egyptian Mau": "egyptian-mau",
  "Honey Bear": "honey-bear",
  "Japanese Bobtail": "japanese-bobtail",
  "Maine Coon": "maine-coon",
  "Orange Shorthair": "orange-shorthair",
  "Persian": "persian",
  "Russian Blue": "russian-blue",
  "Scottish Fold": "scottish-fold",
  "Siamese": "siamese",
  "Tabby": "tabby",
  "Bulldog": "bulldog",
  "Chihuahua": "chihuahua",
  "Dachshund": "dachshund",
  "Dalmatian": "dalmatian",
  "German Shepherd": "german-shepherd",
  "Golden Retriever": "golden-retriever",
  "Great Dane": "great-dane",
  "Jack Russell": "jack-russell",
  "Labrador": "labrador",
  "Mutt": "mutt",
  "Papillon": "papillon",
  "Pig": "pig",
  "Poodle": "poodle",
  "Pug": "pug",
  "Scottie": "scottie",
  "Sheepdog": "sheepdog"
});
// A breed with no list of its own (a player's breed from Local Files, the Mixed Breed label or any other) borrows its
// animal's list: the Alley Cat's for a cat and the Mutt's for a dog, the breeds of no pedigree, and the pig's and the
// bunny's own. Without an animal there is no suggestion.
export const BROWSER_PET_NAME_FALLBACKS=Object.freeze({cat:'Alley Cat',dog:'Mutt',pig:'Pig',bunny:'Bunny'});
// The naming dialog's OK check (40e940) refuses a name one of the player's pets has (taken: their roster names,
// LoadInfo +2). It cuts the trailing spaces of the typed name only, and folds A-Z alone to lower case on both sides.
const fold=name=>name.replace(/[A-Z]/g,c=>c.toLowerCase());
export function validateBrowserPetNames(value,breed){
 if(!value||value.breed!==breed||!Array.isArray(value.names)||value.names.length<2||value.names.length>4096)throw TypeError('Pet names require the matching breed and 2 to 4096 names.');
 const seen=new Set();
 const names=value.names.map(name=>{
  if(typeof name!=='string'||name!==name.trim()||!name.length||name.length>255||/[^\x20-\x7e]|[\\\\/:*?<>|"&]/.test(name))throw TypeError('Pet names must be printable ASCII, at most 255 characters, without filename punctuation or ampersands.');
  const key=name.toLowerCase();if(seen.has(key))throw TypeError('Pet names must be unique within their breed.');seen.add(key);return name;
 });
 return Object.freeze(names);
}
export function createBrowserPetNames({fetchImpl=globalThis.fetch,random=Math.random}={}){
 const pending=new Map();
 async function names(breed){
  if(!Object.hasOwn(BROWSER_PET_NAME_FILES,breed))return null;
  if(!pending.has(breed)){
   const request=(async()=>{const response=await fetchImpl('/content/pet-names/en/'+BROWSER_PET_NAME_FILES[breed]+'.json',{cache:'no-store'});
    if(!response.ok)throw Error('Pet names could not be loaded (HTTP '+response.status+').');
    return validateBrowserPetNames(await response.json(),breed);
   })();
   pending.set(breed,request);request.catch(()=>{if(pending.get(breed)===request)pending.delete(breed);});
  }
  return pending.get(breed);
 }
 return Object.freeze({async suggest({breed,animal,taken=[],currentName=''}){const list=await names(Object.hasOwn(BROWSER_PET_NAME_FILES,breed)?breed:Object.hasOwn(BROWSER_PET_NAME_FALLBACKS,animal)?BROWSER_PET_NAME_FALLBACKS[animal]:null);if(!list)return null;
  // A pet's name is skipped while another name is free. With every name taken, only the name in the field is skipped.
  const others=list.filter(name=>name.toLowerCase()!==String(currentName).trim().toLowerCase()),used=new Set(taken.map(fold));
  const free=others.filter(name=>!used.has(fold(name.replace(/ +$/,'')))),choices=free.length?free:others,sample=random();
  if(!Number.isFinite(sample)||sample<0||sample>=1)throw RangeError('Name randomness must be between zero and one.');
  return choices[Math.floor(sample*choices.length)];
 }});
}
// Tools > Breed (port addition): the names the tool gives its kids, one list for pets of every kind
// (browser-breed-tool.js). Its names are one word of letters A to Z (either case), at most 64: the longest name a pet
// given to another player may have (browser-rehoming-pet-file.js), so each is also a valid pet file name and passes the
// naming dialog's filter. Each is in the list once in any letter case.
export const BROWSER_KID_NAMES_FILE='/content/pet-names/kids-en.json';
export function validateBrowserKidNames(value){
 if(!Array.isArray(value)||!value.length||value.length>65536)throw TypeError('The kids\' names require a list of 1 to 65536 names.');
 const seen=new Set();
 return Object.freeze(value.map(name=>{
  if(typeof name!=='string'||!/^[A-Za-z]{1,64}$/.test(name))throw TypeError('A kid\'s name must be one word of 1 to 64 letters A to Z.');
  const key=fold(name);if(seen.has(key))throw TypeError('The kids\' names must differ in any letter case.');seen.add(key);return name;
 }));
}
export function createBrowserKidNames({fetchImpl=globalThis.fetch,random=Math.random}={}){
 let pending=null;
 return Object.freeze({
  // The list, fetched once a session when it is first needed; null when it cannot be loaded (asked for again next time).
  load(){
   if(!pending){
    const request=(async()=>{const response=await fetchImpl(BROWSER_KID_NAMES_FILE,{cache:'no-store'});
     if(!response.ok)throw Error('The kids\' names could not be loaded (HTTP '+response.status+').');
     return validateBrowserKidNames(await response.json());
    })();
    pending=request;request.catch(()=>{if(pending===request)pending=null;});
   }
   return pending.catch(()=>null);
  },
  // A name of the list that none of taken has, compared as the dice compares (a name of the list has no space to cut),
  // drawn by this randomness; null when every name is taken.
  draw(list,taken){
   const used=new Set(taken.map(fold)),free=list.filter(name=>!used.has(fold(name)));if(!free.length)return null;
   const sample=random();if(!Number.isFinite(sample)||sample<0||sample>=1)throw RangeError('Name randomness must be between zero and one.');
   return free[Math.floor(sample*free.length)];
  },
 });
}

