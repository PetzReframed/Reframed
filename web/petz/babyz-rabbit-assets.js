import {openNativeApplicationBundle} from './native-application-loader.js';

export const BABYZ_RABBIT_BREED_CONTAINERS=Object.freeze(['Catz/Bunny.cat','Bunnyz/Bunny.bunny']);

// Optional scene, mini-game and garment packets omitted by the embedded Babyz rabbit world.
export const OMITTED_RABBIT_PACKETS=Object.freeze([
 'kitchen','arabia','backYard','asianTemple','fantasyCastle','beach','salon',
 'hauntedMansion','southSeas','snowScene','circus','wildWest',
 'miniGames','scarabCrunch','mrBonez','mrKnight','obstacleCourse','garments',
]);

const CORE_ROOMS=new Set([
 'c:/petz/resource/area/family room.env',
 'c:/petz/resource/area/adoption center.env',
 'c:/petz/resource/area/nursery.env',
 'c:/petz/resource/area/editor.env',
]);

function referencedToyPaths(payload){
 const paths=new Set();
 for(const key of ['case','familyToys','adoptionToys','nursery','enchantedBox']){
  const modules=payload?.[key]?.modules;
  if(!Array.isArray(modules))continue;
  for(const mod of modules){
   if(typeof mod?.container==='string'&&mod.container.toLowerCase().endsWith('.toy')){
    paths.add(('c:/petz/resource/'+mod.container).toLowerCase());
   }
  }
 }
 return paths;
}

function shouldKeepMountedFile(path,toyPaths){
 if(typeof path!=='string')return false;
 const normalized=path.replaceAll('\\','/').toLowerCase();
 if(normalized.startsWith('c:/petz/resource/@heads/'))return false;
 if(normalized.startsWith('c:/petz/skinz/'))return true;
 if(normalized==='c:/petz/resource/translationkit.txt'||normalized==='c:/petz/resource/translationkitunicode.txt')return true;
 if(normalized==='c:/petz/resource/wallpaper/logo.bmp')return true;
 if(normalized==='c:/petz/resource/catz/bunny.cat'||normalized==='c:/petz/resource/bunnyz/bunny.bunny')return true;
 if(CORE_ROOMS.has(normalized))return true;
 if(toyPaths.has(normalized))return true;
 if(normalized.startsWith('c:/petz/resource/art/sprites/toyz/ebox'))return true;
 return false;
}

// Walk a partial payload and collect every unresolved $nativeBytes file reference,
// optionally discarding references from dropped packets so the loader releases their counts.
function walkNativeByteReferences(value,onReference){
 if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return;
 if(Array.isArray(value)){
  for(const item of value)walkNativeByteReferences(item,onReference);
  return;
 }
 if(Array.isArray(value.$nativeBytes)&&typeof value.$nativeBytes[0]==='string'){
  onReference(value);
  return;
 }
 for(const key of Object.keys(value))walkNativeByteReferences(value[key],onReference);
}

// Trim a partial Petz startup payload down to the single Bunny breed (mounted at runtime as Bunnyz/Bunny.bunny),
// cat/common sounds, bunny looks and core startup containers, returning the exact v2 byte files still needed.
export function trimBabyzRabbitPayload(payload,{discard=null}={}){
 if(!payload||typeof payload!=='object')throw TypeError('Rabbit payload trim requires a startup payload object.');
 const drop=branch=>{if(discard&&branch)discard(branch);};

 for(const key of OMITTED_RABBIT_PACKETS){
  if(payload[key]!==undefined){
   drop(payload[key]);
   delete payload[key];
  }
 }
 if(payload.clothes!==undefined){
  drop(payload.clothes);
  payload.clothes=[];
 }
 if(Array.isArray(payload.breeds)){
  const kept=[];
  let hair6Resource=null;
  for(const breed of payload.breeds){
   if(BABYZ_RABBIT_BREED_CONTAINERS.includes(breed?.modules?.[0]?.container)){
    kept.push(breed);
    continue;
   }
   if(!hair6Resource&&Array.isArray(breed?.modules)){
    const rez=breed.modules.find(mod=>mod?.container==='Petz 5 Rez.dll'&&Array.isArray(mod.resources));
    const idx=rez?rez.resources.findIndex(r=>r?.type==='BMP'&&String(r.name).toUpperCase()==='HAIR6'):-1;
    if(idx>=0)hair6Resource=rez.resources.splice(idx,1)[0];
   }
   drop(breed);
  }
  if(!kept.length){
   if(hair6Resource)drop(hair6Resource);
   throw Error('Petz bundle does not contain Bunnyz/Bunny.bunny (Catz/Bunny.cat).');
  }
  const bunny=kept[0];
  const bunnyRez=Array.isArray(bunny?.modules)?bunny.modules.find(mod=>mod?.container==='Petz 5 Rez.dll'&&Array.isArray(mod.resources)):null;
  if(hair6Resource&&bunnyRez&&Array.isArray(bunny.textures)&&!bunnyRez.resources.some(r=>r?.type==='BMP'&&String(r.name).toUpperCase()==='HAIR6')){
   bunny.textures.push({index:bunny.textures.length,name:'HAIR6',type:'BMP',mode:1});
   bunnyRez.resources.push(hair6Resource);
  }else if(hair6Resource){
   drop(hair6Resource);
  }
  payload.breeds=kept;
 }
 if(payload.sounds&&typeof payload.sounds==='object'&&payload.sounds.dog!==undefined){
  drop(payload.sounds.dog);
  delete payload.sounds.dog;
 }
 if(Array.isArray(payload.files)){
  const toyPaths=referencedToyPaths(payload);
  const keptFiles=[];
  for(const file of payload.files){
   if(shouldKeepMountedFile(file?.path,toyPaths))keptFiles.push(file);
   else drop(file);
  }
  payload.files=keptFiles;
 }

 const byteFiles=new Set();
 walkNativeByteReferences(payload,ref=>byteFiles.add(ref.$nativeBytes[0]));
 return [...byteFiles];
}

// Open the shared Petz native application bundle and download only the byte files
// required for the Babyz Back Yard rabbit runtime, reusing Cache Storage across visits.
export async function loadBabyzRabbitAssets({
 base='/api/native-application/',
 fetchImpl,
 cryptoImpl=globalThis.crypto,
 cacheStorage,
 signal,
 onProgress=()=>{},
}={}){
 const normalizedBase=base.endsWith('/')?base:base+'/';
 const bundle=await openNativeApplicationBundle({
  manifestUrl:normalizedBase+'manifest.json',
  ...(fetchImpl?{fetchImpl}:{}),
  cryptoImpl,
  ...(cacheStorage!==undefined?{cacheStorage}:{}),
  signal,
  onProgress,
 });
 const payload=bundle.payload({partial:true});
 const byteFiles=trimBabyzRabbitPayload(payload,{discard:value=>bundle.discard(value)});
 if(byteFiles.length){
  await bundle.loadModules(byteFiles,{onProgress});
 }
 bundle.attach(payload);
 return {payload,byteFiles};
}
