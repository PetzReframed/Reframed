// Editable adoption suggestions. This UI RNG never consumes the simulation RNG.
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
 return Object.freeze({async suggest({breed,currentName=''}){const list=await names(breed);if(!list)return null;
  const choices=list.filter(name=>name.toLowerCase()!==String(currentName).trim().toLowerCase()),sample=random();
  if(!Number.isFinite(sample)||sample<0||sample>=1)throw RangeError('Name randomness must be between zero and one.');
  return choices[Math.floor(sample*choices.length)];
 }});
}

