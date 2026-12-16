// Only the saved pet's own definitions can request loose files. Family names,
// profile text and the picture are never searched for filenames.
import {inspectPetAppearance} from './pet-save.js';
import {additiveBreedClash,inspectCustomBreedFile,lnzSections} from './custom-breed-file.js';
import {NATIVE_BREED_CODE_EVIDENCE} from './native-breed-code-evidence.js';
import {browserHexPetKey} from './browser-hex-pets.js';
import {createBrowserHexSettings} from './browser-hex-options.js';
import {BROWSER_PET_SOUND_KEY,checkBrowserPetSoundSettings,readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {localFileKey,openBrowserLocalFilesStore,readBrowserLocalFilesOff} from './browser-local-files-store.js';

export function rehomingFileReferences(bytes){
 const {definitionPath,appearance}=inspectPetAppearance(bytes,{needs:'report'});
 const [,,folder,name]=definitionPath.toLowerCase().split('\\');
 const sections=({offset,byteLength})=>lnzSections(bytes.subarray(offset,offset+byteLength));
 const adult=sections(appearance.adult),juvenile=sections(appearance.juvenile);
 const textures=new Set(),sounds=new Set();
 for(const stage of [adult,juvenile]){
  for(const row of stage.get('texture list')??[]){
   if(/^end\b/i.test(row))break;
   const file=row.match(/^(.+?\.bmp)\s+[-+]?\d+(?:\s|$)/i)?.[1];
   if(file)textures.add(file.split(/[\\/]/).at(-1).toLowerCase());
  }
  const list=stage.get('sounds')?.[0];
  if(list)sounds.add(list.toLowerCase().replaceAll('/','\\').replace(/^\\?/,'\\').replace(/^\\resource\\(cat|dog)z\\/,'\\ptzfiles\\$1\\'));
 }
 return {folder,name,textures,sounds,palette:adult.get('palette')?.[0]};
}

function soundAssignment(storage,key,breed){
 try{
  const {pets,breeds}=checkBrowserPetSoundSettings(JSON.parse(storage?.getItem(BROWSER_PET_SOUND_KEY)??'null'));
  return pets[key]??Object.entries(breeds).find(([path])=>path.toLowerCase()===breed)?.[1];
 }catch{return null;}
}

export async function collectRehomingFiles(bytes,{storage=globalThis.localStorage,open=openBrowserLocalFilesStore}={}){
 const {folder,name,textures,sounds,palette}=rehomingFileReferences(bytes);
 const key=browserHexPetKey(bytes.subarray(0x320,0x330)),off=readBrowserLocalFilesOff(storage);
 const files=[],store=await open();
 try{
  const rows=new Map((await store.list()).map(row=>[row.key,row]));
  let total=0;
  async function add(folder,name,accept){
   const id=localFileKey(folder,name),row=rows.get(id);
   // Switching off a breed hides its adoption offer. Existing pets still load it.
   if(!row||off.has(id)&&['textures','palettes'].includes(folder))return;
   if(folder==='palettes'&&row.name!==name)return;
   if(/^(?:\.|mod_|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\.)/i.test(row.name))return;
   if(files.length>=64||total+row.size>32*1024*1024)throw new RangeError('Rehome files exceed the package limit.');
   const file=await store.read(id);
   if(!file||file.id!==row.id||file.name!==row.name||file.bytes.length!==row.size)throw Error('Local file changed during Rehome.');
   if(accept&&!accept(file.bytes))return;
   total+=row.size;
   files.push({folder,name:file.name,bytes:file.bytes});
   return file;
  }
  let breed;
  if(folder==='catz'||folder==='dogz'){
   // A local replacement stays active even with its adoption offer hidden.
   // The recipient can only add breeds with their own file, listed name and ID.
   const stock=NATIVE_BREED_CODE_EVIDENCE.some(row=>row.name.toLowerCase()===name);
   if(stock&&rows.has(localFileKey(folder,name)))throw Object.assign(Error('Rehome cannot install a replacement breed.'),{code:'replacement'});
   if(!stock){
    const file=await add(folder,name);
    if(!file)throw Error('Missing custom breed.');
    breed=inspectCustomBreedFile(file.name,file.bytes);
    if(additiveBreedClash(breed,[]))throw Error('Custom breed conflicts with a game breed.');
   }
  }
  for(const texture of textures)await add('textures',texture);

  const hex=createBrowserHexSettings({storage,palettes:()=>[]}).petSnapshot([{hexPetKey:key}]);
  const override=hex.pets[0]?.options,options={...hex.options,...override};
  let selected;
  if(options.enablePaletteSwaps){
   selected=override?.defaultPalette??palette??breed?.palette??options.defaultPalette;
  }
  if(selected){
   const file=selected+'.bmp';
   if(!await add('palettes',file)&&override?.defaultPalette&&!off.has(localFileKey('palettes',file)))throw Error('Missing assigned pet palette.');
  }
  else if(options.unlockPalette&&override?.defaultPalette===undefined)await add('palettes','petz.bmp');

  const assigned=soundAssignment(storage,key,folder+'/'+name);
  // Only a File Manager assignment identifies a required local bank. The
  // game's own banks and the saved [Sounds] paths can resolve in the game.
  if(assigned){
   if(!assigned.startsWith('game:')&&!await add('sounds',assigned))throw Error('Missing assigned pet sound folder.');
  }
  else for(const path of sounds){
   const match=/^\\ptzfiles\\(?:cat|dog)\\([^\\]+)\\([^\\]+snd\.txt)$/.exec(path);
   if(!match)continue;
   const [,set,list]=match;
   if(await add('sounds',set+'.pzsound',data=>{
    const clips=readBrowserPetSoundFolder(data);
    return clips.list?clips.list.path===path:/^\w\w$/.test(set)&&list===set+'snd.txt';
   }))break;
  }
  if(!key&&files.some(file=>file.folder==='palettes'||file.folder==='sounds'))throw Error('Pet assignments require a saved identity.');
  return files;
 }finally{store.close();}
}
