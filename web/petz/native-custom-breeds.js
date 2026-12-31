// Players' breed files (port addition): the game's side, on the page or in its worker (browser-native-application.js).
// Loaded only when the settings key says this browser holds breed files. The files are Local Files' (File > Local
// Files..., browser-local-files-store.js loadBrowserLocalBreedFiles): the application reads them from that store and
// passes them as files; with none passed there is nothing to prepare.
// prepareNativeCustomBreeds reads the stored files as a game starts, checks each again (custom-breed-file.js), builds
// its startup packet from the shipped breeds' packets and admits it as its parent module's child
// (native-breed-startup-values.js). The application then loads each packet beside the shipped breeds, binds the
// parent's reconstructed factory and puts the file in its folder, where the original's own catalog scan (4bbb70),
// sort and Pick A Pet menu find it like any other breed. A file named like a shipped breed, with that breed's ID,
// takes the shipped file's place for this game; the game's file comes from the server again at every start.
// A file that fails any check is left out and named in failed; whatever goes wrong, the game starts.
// A stored palette file (name.bmp) is read too: a breed whose adult definition names it is drawn with it
// (native-pet-palettes.js); a breed that names a palette the player has not added keeps the game's colours.
import {CustomBreedError,additiveBreedClash,createBreedStockIndex,prepareCustomBreedFileAsync} from './custom-breed-file.js';
import {admitNativeBreedChild} from './native-breed-startup-values.js';
import {PetPaletteError,petPaletteName,readPetPaletteFile} from './native-pet-palettes.js';

const reason=error=>error instanceof CustomBreedError||error instanceof PetPaletteError?{code:error.code,detail:error.detail}:{code:'load',detail:String(error?.message??error)};
const isPaletteFileName=name=>/\.(?:bmp|palette\.json)$/i.test(String(name));
export async function prepareNativeCustomBreeds({payload,files=[]}){
 const entries=[],failed=[];
 const palettes=new Map();
 for(const file of files.filter(file=>isPaletteFileName(file?.fileName))){
  try{palettes.set(petPaletteName(file.fileName),readPetPaletteFile(file.bytes));}catch(error){failed.push({fileName:String(file?.fileName??''),...reason(error)});}
 }
 const breedFiles=files.filter(file=>!isPaletteFileName(file?.fileName));
 const stockIndex=breedFiles.length?createBreedStockIndex(payload.breeds):null;
 for(const file of breedFiles){
  try{
   const {description,packet}=await prepareCustomBreedFileAsync({fileName:file.fileName,bytes:file.bytes,stockPackets:payload.breeds,stockIndex},entries.map(entry=>entry.description));
   admitNativeBreedChild(packet.modules[0].sha256,description.parentSha256);
   const moduleBytes=packet.breedModule?.encoded instanceof Uint8Array?packet.breedModule.encoded:file.bytes;
   entries.push({description,packet,bytes:moduleBytes,mounted:false,palette:description.palette===null?null:palettes.get(description.palette)??null});
  }catch(error){failed.push({fileName:String(file?.fileName??''),...reason(error)});}
 }
 const container=packet=>String(packet?.modules?.[0]?.container??'').toLowerCase();
 return Object.freeze({
  // Called only after a verified pack's immutable filesystem entries have been provisionally placed.
  // Bind every original factory before publishing any entry to the adoption catalog.
  async addPack(pack,files,bind){
   const pending=[],occupied=entries.map(entry=>entry.description),packIndex=stockIndex??createBreedStockIndex(payload.breeds);
   for(const file of files){
    const {description,packet}=await prepareCustomBreedFileAsync({fileName:file.fileName,bytes:file.bytes,stockPackets:payload.breeds,stockIndex:packIndex});
    const clash=additiveBreedClash(description,occupied);
    if(clash)throw new CustomBreedError(clash.code,clash.detail);
    occupied.push(description);
    const moduleBytes=packet.breedModule?.encoded instanceof Uint8Array?packet.breedModule.encoded:file.bytes;
    pending.push({pack,description,packet,bytes:moduleBytes,mounted:true,palette:description.palette===null?null:palettes.get(description.palette)??null});
   }
   const bound=[],undo=[];
   // Native startup runs before any actor or observer can acquire a staged library.
   try{
    for(const entry of pending){
     admitNativeBreedChild(entry.packet.modules[0].sha256,entry.description.parentSha256);
     bound.push(await bind(entry,action=>undo.push(action)));
    }
   }catch(error){for(const rollback of undo.reverse())rollback();throw error;}
   entries.push(...pending);
   return bound;
  },
  // The player's file that takes this shipped breed's place, or null.
  replacement:stockPacket=>entries.find(entry=>entry.description.replaces!==null&&container(entry.packet)===container(stockPacket))??null,
  // The breeds the catalog did not have.
  added:()=>entries.filter(entry=>entry.description.replaces===null),
  // The application could not load this one: it is left out and named.
  fail(entry,error){entry.mounted=false;if(!failed.some(row=>row.fileName===entry.description.fileName))failed.push({fileName:entry.description.fileName,...reason(error)});},
  mounted(entry){entry.mounted=true;},
  async replace(fileName,file,bind){
   const same=row=>row.fileName.toLowerCase()===fileName.toLowerCase();
   const prior=entries.find(entry=>same(entry.description)),others=entries.filter(entry=>entry!==prior);
   let next=null;
   if(file){
    const {description,packet}=await prepareCustomBreedFileAsync({fileName:file.name,bytes:file.bytes,stockPackets:payload.breeds,stockIndex:stockIndex??createBreedStockIndex(payload.breeds)},others.map(entry=>entry.description));
    admitNativeBreedChild(packet.modules[0].sha256,description.parentSha256);
    const moduleBytes=packet.breedModule?.encoded instanceof Uint8Array?packet.breedModule.encoded:file.bytes;
    next={description,packet,bytes:moduleBytes,mounted:true,palette:palettes.get(description.palette)??null};
   }
   await bind(next);
   if(prior)entries.splice(entries.indexOf(prior),1);
   if(next)entries.push(next);
   for(let i=failed.length-1;i>=0;i--)if(same(failed[i]))failed.splice(i,1);
  },
  setPalette(fileName,file){
   const name=petPaletteName(fileName);
   if(file)palettes.set(name,readPetPaletteFile(file.bytes));else palettes.delete(name);
   for(const entry of entries)if(entry.description.palette===name)entry.palette=palettes.get(name)??null;
  },
  palette:name=>palettes.get(name),
  // paletteFound: the breed names a palette and the player's file of that name is in use.
  snapshot:()=>({mounted:entries.filter(entry=>entry.mounted&&!entry.pack).map(entry=>({...entry.description,paletteFound:entry.palette!==null})),failed:failed.map(row=>({...row})),palettes:[...palettes.keys()]}),
 });
}
