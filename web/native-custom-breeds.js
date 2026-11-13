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
import {CustomBreedError,buildBreedStartupPacket,customBreedClash,inspectCustomBreedFile} from './custom-breed-file.js';
import {admitNativeBreedChild} from './native-breed-startup-values.js';
import {PetPaletteError,petPaletteName,readPetPaletteFile} from './native-pet-palettes.js';

const reason=error=>error instanceof CustomBreedError||error instanceof PetPaletteError?{code:error.code,detail:error.detail}:{code:'load',detail:String(error?.message??error)};
export async function prepareNativeCustomBreeds({payload,files=[]}){
 const entries=[],failed=[];
 const palettes=new Map();
 for(const file of files.filter(file=>/\.bmp$/i.test(String(file?.fileName)))){
  try{palettes.set(petPaletteName(file.fileName),readPetPaletteFile(file.bytes));}catch(error){failed.push({fileName:String(file?.fileName??''),...reason(error)});}
 }
 for(const file of files.filter(file=>!/\.bmp$/i.test(String(file?.fileName)))){
  try{
   const description=inspectCustomBreedFile(file.fileName,file.bytes),clash=customBreedClash(description,entries.map(entry=>entry.description));
   if(clash)throw new CustomBreedError(clash.code,clash.detail);
   const packet=buildBreedStartupPacket({fileName:file.fileName,bytes:file.bytes,stockPackets:payload.breeds});
   admitNativeBreedChild(description.sha256,description.parentSha256);
   entries.push({description,packet,bytes:file.bytes,mounted:false,palette:description.palette===null?null:palettes.get(description.palette)??null});
  }catch(error){failed.push({fileName:String(file?.fileName??''),...reason(error)});}
 }
 const container=packet=>String(packet?.modules?.[0]?.container??'').toLowerCase();
 return Object.freeze({
  // The player's file that takes this shipped breed's place, or null.
  replacement:stockPacket=>entries.find(entry=>entry.description.replaces!==null&&container(entry.packet)===container(stockPacket))??null,
  // The breeds the catalog did not have.
  added:()=>entries.filter(entry=>entry.description.replaces===null),
  // The application could not load this one: it is left out and named.
  fail(entry,error){entry.mounted=false;if(!failed.some(row=>row.fileName===entry.description.fileName))failed.push({fileName:entry.description.fileName,...reason(error)});},
  mounted(entry){entry.mounted=true;},
  // paletteFound: the breed names a palette and the player's file of that name is in use.
  snapshot:()=>({mounted:entries.filter(entry=>entry.mounted).map(entry=>({...entry.description,paletteFound:entry.palette!==null})),failed:failed.map(row=>({...row})),palettes:[...palettes.keys()]}),
 });
}
