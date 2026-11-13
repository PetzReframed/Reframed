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
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {browserCheatRemovable} from './browser-cheat-neglect.js';
import {listLocalFilesFolder} from './browser-local-files-runtime.js';
import {localPetKind} from './browser-local-pet-files.js';
const FOLDER='C:\\Petz\\Adopted Petz';
const text=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
export function createBrowserLocalFilesPets({world,filesystem,cheatPets}){
 if(!filesystem||typeof filesystem.fileBytes!=='function'||typeof cheatPets?.remove!=='function'||typeof cheatPets?.owned!=='function')throw TypeError('Local Files pets require the game filesystem and the pet removal.');
 const files=()=>listLocalFilesFolder(filesystem,FOLDER).filter(row=>/\.pet$/i.test(row.name));
 function roster(){
  const count=world.global66aa04|0,source=world.global66aa00,out=[];if(!count||source===null||source===undefined||source===0)return out;
  const rows=Array.isArray(source)?source:nativeLoadInfoRows(source),infos=world.global66aa10,places=new Map(cheatPets.owned().map(p=>[p.id,p.out])),popup=createNativeCasePetPopup(world);
  for(let i=0;i<count;i++){
   const row=rows[i],id=row.field0&65535,info=Array.isArray(infos)?infos[i]??null:nativeRuntimeMemoryFor(infos)?.readPointer(infos,i*16+12)??null;
   let breed=text(row.field330)||text(row.field102);try{const shown=popup.displayName(i);breed=text(nativeRuntimeMemoryFor(shown)?.bytes(shown)??shown)||breed;}catch{} //the Case's own words; a pet without its records keeps the LoadInfo's
   out.push({id,name:text(row.field2),breed,kind:localPetKind(text(row.field202),row.field310),guid:row.field320.slice(0,16),out:places.get(id)??null,leave:info?browserCheatRemovable(info):false});
  }
  return out;
 }
 function list(){
  const pets=roster();
  return files().map(file=>{
   const bytes=filesystem.fileBytes(FOLDER+'\\'+file.name)??new Uint8Array(),head=bytes.length>=0x330?bytes.subarray(0,0x330):null,guid=head?.subarray(0x320,0x330),view=head?new DataView(head.buffer,head.byteOffset,head.byteLength):null;
   const pet=head?pets.find(p=>(p.name+'.pet').toLowerCase()===file.name.toLowerCase()&&p.guid.every((b,i)=>b===guid[i])):null;
   if(pet)return{file:file.name,size:file.size,name:pet.name,breed:pet.breed,kind:pet.kind,place:pet.out===false?'case':'out',id:pet.id,leave:pet.leave};
   return{file:file.name,size:file.size,name:head?text(head.subarray(2,0x102)):file.name.replace(/\.pet$/i,''),breed:head?text(head.subarray(0x102,0x202)):'',kind:head?localPetKind(text(head.subarray(0x202,0x306)),view.getInt32(0x310,true)):'cat',place:null,id:null,leave:false};
  }).sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.file<b.file?-1:1));
 }
 const find=name=>typeof name==='string'?files().find(row=>row.name.toLowerCase()===name.toLowerCase())??null:null;
 function read({file}={}){const found=find(file);if(!found)return{ok:false,code:'missing'};const bytes=filesystem.fileBytes(FOLDER+'\\'+found.name);return bytes?{ok:true,name:found.name,bytes}:{ok:false,code:'missing'};}
 const CODES={window:'pet-window',newborn:'pet-newborn',mother:'pet-mother',missing:'busy','put-away':'pet-put-away',failed:'pet-delete-failed'};
 async function remove({file}={}){
  const row=find(file)?list().find(p=>p.file.toLowerCase()===file.toLowerCase()):null;if(!row)return{ok:false,code:'missing'};if(row.id===null)return{ok:false,code:'pet-not-loaded'};
  const made=await cheatPets.remove(row.id);return made?.ok===true?{ok:true,name:made.name,file:row.file}:{ok:false,code:CODES[made?.code]??'pet-delete-failed'};
 }
 return Object.freeze({list,read,remove});
}
