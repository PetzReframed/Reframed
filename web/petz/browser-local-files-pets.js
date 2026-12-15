// File > Local Files' Petz folder (port addition, browser-local-files-panel.js): the game's side, on the page or in its
// worker (browser-native-application.js). The folder lists the player's pets: the pet files of the game's Adopted Petz
// folder (the game's pet storage, browser-native-pet-storage.js, mounted at every start), each with the name and breed
// its file holds. A file is this game's pet when the roster has a pet of that name (the game saves a pet as
// "<name>.pet") and the same saved GUID (LoadInfo +320); such a row also says whether the pet is out in the game or in
// the Case, gives the breed the Case's Pick A Pet list shows for it (4db140) and whether the game would let it go
// (browserCheatRemovable: never a mother caring for a newborn). A newborn that depends on its mother is kept in her file
// and is not a row of its own.
// - read: a pet's file as the folder holds it now, which is the game's last save of the pet.
// - remove: the pet leaves the game for good, exactly as Cheat Options' Delete pet... did before it moved here
//   (browser-cheat-neglect.js remove: put away if out, then the Petz Profile's Return with the file deleted,
//   native-pet-removal.js). A file that is not one of this game's pets is refused (pet-not-loaded).
// A file is named by its name in the folder, which is looked up in the folder's own list and never used as a path.
import {nativeAnsiDisplay,nativeAnsiText} from './native-ansi-text.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {BrowserCheatRefusal} from './browser-cheat-options.js';
import {browserCheatRemovable} from './browser-cheat-neglect.js';
import {listLocalFilesFolder} from './browser-local-files-runtime.js';
import {localFileOffKey,localFilesOff} from './browser-local-files-types.js';
import {localPetKind,identifyLocalPetFile} from './browser-local-pet-files.js';
import {browserHexPetKey} from './browser-hex-pets.js';
const RETURNED='C:\\Petz\\Returned Petz';
const FOLDER='C:\\Petz\\Adopted Petz';
const text=bytes=>{const end=bytes.indexOf(0);return nativeAnsiText(end<0?bytes:bytes.subarray(0,end));};
export function createBrowserLocalFilesPets({world,filesystem,cheatPets,persistence}){
 if(!filesystem||typeof filesystem.fileBytes!=='function'||typeof cheatPets?.remove!=='function'||typeof cheatPets?.owned!=='function')throw TypeError('Local Files pets require the game filesystem and the pet removal.');
 const files=(folder=FOLDER)=>listLocalFilesFolder(filesystem,folder).filter(row=>/\.pet$/i.test(row.name));
 function roster(){
  const count=world.global66aa04|0,source=world.global66aa00,out=new Map();if(!count||source===null||source===undefined||source===0)return out;
  const rows=Array.isArray(source)?source:nativeLoadInfoRows(source),infos=world.global66aa10,places=new Map(cheatPets.owned().map(p=>[p.id,p.out])),popup=createNativeCasePetPopup(world);
  for(let i=0;i<count;i++){
   const row=rows[i],id=row.field0&65535,info=Array.isArray(infos)?infos[i]??null:nativeRuntimeMemoryFor(infos)?.readPointer(infos,i*16+12)??null;
   let breed=text(row.field330)||text(row.field102);try{const shown=popup.displayName(i);breed=text(nativeRuntimeMemoryFor(shown)?.bytes(shown)??shown)||breed;}catch{} //the Case's own words; a pet without its records keeps the LoadInfo's
   const name=text(row.field2),key=(name+'.pet').toLowerCase();
   const pet={id,name,breed,kind:localPetKind(text(row.field202),row.field310),guid:row.field320.slice(0,16),out:places.get(id)??null,leave:info?browserCheatRemovable(info):false};
   const matches=out.get(key);
   if(matches)matches.push(pet);else out.set(key,[pet]);
  }
  return out;
 }
 function list({returned=false}={}){
  const host=filesystem.hostServices;
  const stream=typeof host?.fopen==='function'&&typeof host.fread==='function'&&typeof host.fclose==='function';
  let scratch;
  function header(path){
   if(!stream){
    const bytes=filesystem.fileBytes(path);
    return bytes?.length>=0x330?bytes.subarray(0,0x330):null;
   }
   const file=host.fopen(path,'rb');if(!file)return null;
   try{
    scratch??=new Uint8Array(0x330);
    return host.fread(scratch,1,scratch.length,file)===scratch.length?scratch:null;
   }finally{host.fclose(file);}
  }
  const folder=returned?RETURNED:FOLDER,pets=returned?null:roster();
  return files(folder).map(file=>{
   const filename=nativeAnsiDisplay(file.name);
   const head=header(folder+'\\'+file.name),guid=head?.subarray(0x320,0x330),view=head?new DataView(head.buffer,head.byteOffset,head.byteLength):null;
   const pet=head&&pets?pets.get(filename.toLowerCase())?.find(p=>p.guid.every((b,i)=>b===guid[i])):null;
   if(pet)return{file:filename,size:file.size,name:pet.name,breed:pet.breed,kind:pet.kind,place:pet.out===false?'case':'out',id:pet.id,leave:pet.leave,hexPetKey:browserHexPetKey(pet.guid)};
   return{file:filename,size:file.size,name:head?text(head.subarray(2,0x102)):filename.replace(/\.pet$/i,''),breed:head?text(head.subarray(0x102,0x202)):'',kind:head?localPetKind(text(head.subarray(0x202,0x306)),view.getInt32(0x310,true)):'cat',place:null,id:null,leave:false,...(!returned&&world.nativeContentSwitch?.petOff?.(file.name)?{disabled:true,hexPetKey:browserHexPetKey(guid)}:{})};
  }).sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.file<b.file?-1:1));
 }
 const find=(name,folder)=>typeof name==='string'?files(folder).find(row=>nativeAnsiDisplay(row.name).toLowerCase()===name.toLowerCase())??null:null;
 function read({file,returned=false}={}){const folder=returned?RETURNED:FOLDER,found=find(file,folder);if(!found)return{ok:false,code:'missing'};const bytes=filesystem.fileBytes(folder+'\\'+found.name);return bytes?{ok:true,name:nativeAnsiDisplay(found.name),bytes}:{ok:false,code:'missing'};}
 const CODES={window:'pet-window',newborn:'pet-newborn',mother:'pet-mother',missing:'busy','put-away':'pet-put-away',failed:'pet-delete-failed'};
 async function remove({file,returned=false}={}){
  // Returned copies can share a name and GUID with a live pet. Never use roster removal here.
  if(returned){
   const found=find(file,RETURNED);if(!found)return{ok:false,code:'missing'};
   const deleted=await persistence.save(persistence.hostServices.deleteNativePetFileTask(RETURNED+'\\'+found.name));
   return deleted?{ok:true,name:nativeAnsiDisplay(found.name)}:{ok:false,code:'pet-delete-failed'};
  }
  const row=find(file)?list().find(p=>p.file.toLowerCase()===file.toLowerCase()):null;if(!row)return{ok:false,code:'missing'};if(row.id===null)return{ok:false,code:'pet-not-loaded'};
  const made=await cheatPets.remove(row.id);return made?.ok===true?{ok:true,name:nativeAnsiDisplay(made.name),file:row.file}:{ok:false,code:CODES[made?.code]??'pet-delete-failed'};
 }
 async function restore({file}={}){
  const found=find(file,RETURNED);if(!found)return{ok:false,code:'missing'};
  const bytes=filesystem.fileBytes(RETURNED+'\\'+found.name);
  if(!bytes||bytes.length<0x330)return{ok:false,code:'pet-store'};
  const key=browserHexPetKey(bytes.subarray(0x320,0x330));
  // The roster omits disabled files. Check those identities before moving anything.
  if(key&&list().some(row=>row.hexPetKey===key))return{ok:false,code:'pet-adopted'};
  try{
   const restored=await cheatPets.apply({action:'restore-pet',petId:'returned:'+found.name});
   const name=nativeAnsiDisplay(restored.name);
   return{ok:true,name,file:name+'.pet'};
  }catch(error){
   if(!(error instanceof BrowserCheatRefusal))throw error;
   return{ok:false,reason:error.said.message};
  }
 }
 async function switchPets(off){
  const owner=world.nativeContentSwitch,next=localFilesOff(off),rows=list();
  const enabled=row=>!next.has(localFileOffKey('petz',row.file));
  const ids=rows.filter(row=>row.id!==null&&!enabled(row)).map(row=>row.id);
  const joining=rows.filter(row=>row.disabled&&enabled(row));
  const previous=owner.off;
  if(ids.length){
   const result=await cheatPets.unload(ids);
   if(!result.ok)return result;
  }
  owner.set(off);
  if(joining.length){
   await cheatPets.rescan();
   const loaded=new Set(list().filter(r=>r.id!==null).map(r=>r.file));
   if(joining.some(r=>!loaded.has(r.file))){
    const added=list().filter(r=>r.id!==null&&joining.some(j=>j.file===r.file));
    if(added.length)await cheatPets.unload(added.map(r=>r.id));
    owner.set(previous);
    if(ids.length)await cheatPets.rescan();
    return{ok:false,code:'pet-not-loaded'};
   }
  }
  return{ok:true};
 }
 async function import5({name,bytes}){
  if(find(name))return{ok:false,code:'pet-exists'};
  try{
   if(identifyLocalPetFile(name,bytes)?.version!=='petz5')return{ok:false,code:'pet-store'};
   await persistence.importPet(name,bytes);
  }catch{return{ok:false,code:'pet-store'};}
  await cheatPets.rescan();
  return{ok:true,ready:list().some(row=>row.file.toLowerCase()===name.toLowerCase()&&row.id!==null)};
 }
 return Object.freeze({list,read,remove,restore,switchPets,import5});
}
