// Local Files' check boxes for the game's content (port addition; File > Local Files...,
// browser-local-files-panel.js): the game's side of a box that switches off an OFFER and never a file. An
// unticked playscene stays what it was for every loader: its module is admitted, its file is in its folder and
// whatever a saved game names loads as before. What changes is only where the game offers content to the player to
// choose anew, and each such place asks here:
// - Playscenes: the Go To menu, its overflow list (dialog 215) and the Vase sender's room list leave the row out,
//   through the deployment's own rule for a hidden Go To row (ui-availability.js hiddenNow: goto.<label> for a room
//   of the game, goto.custom_scenes.<label> for one made in the Editor). The Area and its catalog row are untouched,
//   so a room that is off is still entered by whatever leads there without the menu.
// - Toys: the Case's shelves leave the toy out, through the view the Case's name search already draws, presses and
//   scrolls by (browser-case-search.js view(): a list of row indices). The Case's rows (+3dc8) and its saved list
//   (Case NameInfo) are untouched, so a toy put into the Case while it is off is kept and shown when it is on again.
//   Nothing else is changed: a room's first toys (Host::InitFillToyz 4c0a80 places them once and saves that it
//   did), what a toy turns into and what a pet makes are the game's own course, not an offer to the player.
// - Clothes: the Salon's closet leaves the garment out, through the view its search and kind filter already draw,
//   press and scroll by (browser-clothes-closet-filter.js view()). The closet's rows (+3ca4) and its saved list are
//   untouched; a pet keeps what it wears, and a garment taken off a pet goes back into the closet as before.
// - Breeds: the Adoption Center does not offer a pet of the breed: Pick A Pet has no row for it (the other rows keep
//   their command IDs, 3000 + catalog row), Random and a stray that walks in are of a breed that is on, and pets
//   other players share are listed only for breeds that are on. The breed catalog (66a598) is untouched, so every
//   pet the player has is loaded, shown and bred as before: a litter takes after its parents, whose breeds exist,
//   and is not an offer. A breed file a player adds is a catalog row like any other and is covered by its file.
// - Hosts: a room does not make a host that is off (CreateHostCharacter, native-host-character.js, asks has('hostz',
//   the host's LnZ name)): the room's other host comes in its place when that one is on and may come, and none
//   otherwise; Call in Hosts Options lists only hosts that are on (browser-cheat-hosts.js). A host that is here stays
//   until it leaves by itself, so a box is never refused. Hosts Options' room choices are untouched and apply first.
// The choice is the list the window keeps ("folder\name" in lower case, browser-local-files-types.js localFilesOff);
// set() replaces it and every place reads it the next time it offers, so a box applies at once.
// refusal(): why a box cannot be unticked now, decided from what the running game knows (nothing reads saved files):
// - kept: the game cannot do without the offer (localFileKept);
// - scene-current, scene-editing, scene-toys: the player is in the playscene or on the way there, it is open in the
//   Editor, or toys lie in it: the rule the Playscenes folder has for Delete (native-playscene-files.js use()).
//   Toys hold only a playscene made in the Editor: every room of the game has toys from its first fill
//   (Host::InitFillToyz 4c0a80), so that reason would keep each of them ticked for good; they stay where they are.
// - toy-out: a toy of that file is in the game now: in a room (every Area is a live Host from the start), held,
//   or inside another toy. Each is a sprite of the manager's list that carries its file's LoadInfo (+3694, the
//   path at +3896). A toy that is only on the Case's shelves is no sprite: that is the offer the box switches.
// - clothes-worn: a pet that is in the game now wears the garment (its Clothing rows each name their file, +8), or
//   the garment is out of the closet as a sprite (toy-out's test in the Clothes folder). What a pet that is put
//   away wears is not known here and is not asked: the file stays, so that pet is dressed as before.
// - breed-pet: a pet of the player's roster (66aa00: out, put away, run away or returned) is of that breed, by the
//   breed name the Case's Pick A Pet list shows for it (4db140); a mixed-breed pet names no breed and holds none.
// - breed-last: no other breed the Adoption Center may offer would be on.
// Loaded only when something is switched off at the start, or when the window first asks.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativePlaysceneAreas} from './native-playscene-files.js';
import {createNativeCaseSearch} from './browser-case-search.js';
import {createNativeClothesClosetFilter} from './browser-clothes-closet-filter.js';
import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView} from './native-lnz-clothing-construction.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeAdoptionEligibleBreedCount} from './native-adoption-pet-menu.js';
import {menuControlKey} from '../shared/ui-availability.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';
import {PETZ_SPECIES,PETZ_HOSTED_SPECIES} from './species.js';
import {LOCAL_FILE_FOLDERS,localFileFolder,localFilesOff,localFileOffKey,localFileKept} from './browser-local-files-types.js';

const nil=x=>x===null||x===0||x===undefined;
const text=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
// The folder of the window a game path lies in ("...\Resource\Toyz\Ball.toy" is toyz) and its file name, or null.
const DIRECTORIES=new Map(LOCAL_FILE_FOLDERS.filter(f=>f.offer===true&&f.hosts!==true /*a host is no file of its folder*/).map(f=>[f.path.slice(f.path.lastIndexOf('\\')+1).toLowerCase(),f.id]));
export function nativeContentSwitchKey(path){
 const cut=path.lastIndexOf('\\'),folder=cut<1?undefined:DIRECTORIES.get(path.slice(path.lastIndexOf('\\',cut-1)+1,cut).toLowerCase());
 if(folder&&localFileFolder(folder).pigsBunnies?.toLowerCase()===path.slice(cut+1).toLowerCase())return null;
 return folder===undefined?null:localFileOffKey(folder,path.slice(cut+1));
}
export function createNativeContentSwitch(world,{off=null}={}){
 let unticked=localFilesOff(off),keys=null,version=1,counts=null;
 // Both the initial scan and live rescans use the current File Manager choices.
 const petOff=file=>unticked.has(localFileOffKey('petz',nativeAnsiDisplay(file)));
 // The Case's view exists even where a deployment leaves the name search out (browser-case-search.js makes none then).
 if(!world.nativeCaseSearch)world.nativeCaseSearch=createNativeCaseSearch(world);
 if(!world.nativeClothesClosetFilter)world.nativeClothesClosetFilter=createNativeClothesClosetFilter(world);
 if(!world.nativeToyClosetFilter)world.nativeToyClosetFilter=createNativeClothesClosetFilter(world,{toys:true});
 const has=(folder,name)=>unticked.has(localFileOffKey(folder,name))&&localFileKept(folder,name)===null;
 // A LoadInfo row's file (+202) is switched off.
 const pathOff=path=>{if(unticked.size===0)return false;const key=nativeContentSwitchKey(typeof path==='string'?path:text(path));return key!==null&&unticked.has(key)&&localFileKept(...key.split('\\'))===null;};
 // How many files of a folder are off (kept ones are never counted off by pathOff or has).
 function count(folder){if(counts===null){counts=new Map();for(const key of unticked){const id=key.slice(0,key.indexOf('\\'));counts.set(id,(counts.get(id)??0)+1);}}return counts.get(folder)??0;}
 const any=folder=>count(folder)>0;
 function set(list){unticked=localFilesOff(list);keys=null;counts=null;version++;return unticked.size;}
 // Playscenes. The game's rooms are the Area catalog's rows (66a578: name +102, file +202); the Editor's are the
 // files of the custom list (66a360, AreaFileList 4bb460: the file name up to its first dot).
 const label=name=>{const b=new Uint8Array(256);for(let i=0;i<name.length&&i<255;i++)b[i]=name.charCodeAt(i)&255;translateNativeShellLabel(world.getShlGlobals(),b,world);return text(b);};
 function rooms(){
  const out=[],source=world.global66a578;
  if(!nil(source))for(let i=0;i<world.global66a57c;i++){const row=Array.isArray(source)?source[i]:nativeLoadInfoRows(source)[i],path=text(row.field202);out.push({file:path.slice(path.lastIndexOf('\\')+1),name:text(row.field102),custom:false});}
  const files=world.global66a360;
  if(world.global66a368>0&&!nil(files)){const heap=nativeRuntimeMemoryFor(files);for(let i=0;i<world.global66a368;i++){const file=text(heap.bytes(heap.readPointer(files,4),Math.imul(i,0x208),260)),dot=file.indexOf('.');out.push({file,name:dot<0?file:file.slice(0,dot),custom:true});}}
  return out;
 }
 const room=name=>rooms().find(r=>r.file.toLowerCase()===String(name).toLowerCase())??null;
 function hidden(key){
  if(unticked.size===0||!key.startsWith('goto.'))return false;
  if(keys===null){keys=new Set();if(any('area'))for(const r of rooms())if(has('area',r.file))keys.add(menuControlKey(r.custom?'goto.custom_scenes':'goto',label(r.name)));}
  return keys.has(key);
 }
 // Toys (and garments out of the closet). A sprite made from a module carries the file's LoadInfo: its path is at +3896.
 function toyOut(name,directory='toyz'){
  const manager=world.global66a810,actors=manager.actors,want=('\\resource\\'+directory+'\\'+name).toLowerCase();
  for(let i=0;i<manager.actorCount;i++){
   const actor=actors[i];if(nil(actor)||!actor.execution)continue;const heap=nativeRuntimeMemoryFor(actor);if(!heap)continue;
   const bytes=heap.bytes(actor);if(bytes.length<0x3896+260)continue;const path=bytes.subarray(0x3896,0x3896+260);
   if(path[want.length]===0&&path.indexOf(0)===want.length&&text(path).toLowerCase()===want)return true;
  }
  return false;
 }
 // Clothes. The pets in the game (PetSprite +4b64 +462c: the worn Clothing; +0 flat rows, +c added rows, each with its
 // file at +8 as RemoveItemFromPet 42a650 hands it on).
 const pet=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address); //a breed's sprite, or the EXE's own pet classes (as native-vase-send.js tells a pet)
 function worn(name){
  const manager=world.global66a810,actors=manager.actors,rows=createNativeLnzClothingConstruction(world),want=name.toLowerCase();
  for(let i=0;i<manager.actorCount;i++){
   const e=actors[i]?.execution;if(!e||!pet(e.field0))continue;const held=e.field4b64?.field462c;if(nil(held))continue;const c=nativeLnzClothingAllocationView(held);
   for(const [offset,kind,count]of[[0,'flat',c.field4],[0xc,'added',c.field10]])for(let j=0;j<count;j++){const file=text(rows.vectorEntry(c,offset,kind,j).field8).toLowerCase();if(file===want||file.endsWith('\\'+want)||file.endsWith('/'+want))return true;}
  }
  return false;
 }
 // Breeds. The breed catalog's rows (66a598: file +202, names +102 and +330), in Pick A Pet's order.
 const BREEDS=PETZ_SPECIES.map(s=>s.key),breedsOff=()=>BREEDS.some(folder=>count(folder)>0);
 const breedRow=i=>{const source=world.global66a598;return Array.isArray(source)?source[i]:nativeLoadInfoRows(source)[i];};
 // A custom pig or bunny is catalogued by its engine but stored in its own File Manager folder.
 function breedKey(i){
  const row=breedRow(i),path=text(row.field202);
  if(row.field314&8){
   const species=PETZ_HOSTED_SPECIES.find(s=>s.type===row.field310);
   if(species)return localFileOffKey(species.key,path.slice(path.lastIndexOf('\\')+1,path.lastIndexOf('.'))+species.extension);
  }
  return nativeContentSwitchKey(path);
 }
 const breedOff=row=>unticked.size>0&&breedsOff()&&unticked.has(breedKey(row));
 // The row to use in place of a drawn one among the first size rows: the same share of the rows that are on, -1 when none is.
 function breedOffered(index,size){
  if(unticked.size===0||!breedsOff())return index;const on=[];for(let i=0;i<size;i++)if(!breedOff(i))on.push(i);
  return on.length===0?-1:on[Math.min(on.length-1,Math.floor(index*on.length/size))];
 }
 function breedRefusal(folder,name,pending){
  const key=localFileOffKey(folder,name),total=world.global66a59c|0;let found=-1;
  for(let i=0;i<total;i++)if(breedKey(i)===key){found=i;break;}
  if(found<0)return null;
  const names=new Set([text(breedRow(found).field102),text(breedRow(found).field330)].map(n=>n.toLowerCase())),popup=createNativeCasePetPopup(world);
  for(let i=0;i<(world.global66aa04|0);i++){const shown=popup.displayName(i);if(names.has(text(nativeRuntimeMemoryFor(shown)?.bytes(shown)??shown).toLowerCase()))return'breed-pet';}
  const eligible=nativeAdoptionEligibleBreedCount(world);if(found>=eligible)return null;
  for(let i=0;i<eligible;i++)if(i!==found&&!breedOff(i)&&!pending?.has(breedKey(i)))return null;
  return'breed-last';
 }
 function refusal({folder,name}={},pending=null){
  const where=localFileFolder(folder);if(where?.offer!==true||typeof name!=='string')return'other';
  if(localFileKept(folder,name)!==null)return'kept';
  if(folder==='area'){const r=room(name);if(r===null)return null;const why=createNativePlaysceneAreas(world).use(r.name,createNativeAreaLookup(world).find(world.global66a810,r.name));return why==='scene-toys'&&!r.custom?null:why;}
  if(folder==='toyz')return toyOut(name)?'toy-out':null;
  if(folder==='clothes')return worn(name)||toyOut(name,'clothes')?'clothes-worn':null;
  if(BREEDS.includes(folder))return breedRefusal(folder,name,pending);
  return null;
 }
 // Check a folder against one live scene. Later breed decisions account for
 // earlier ones, and the running game sees one change to the offer list.
 function disableFolder({folder,names,off:previous}){
  const next=previous?localFilesOff(previous):new Set(unticked),before=next.size;
  let first=null;
  for(const name of names){
   const code=refusal({folder,name},next);
   if(code===null)next.add(localFileOffKey(folder,name));
   else first??={code,name};
  }
  if(next.size===before)return {ok:false,...first};
  const off=[...next];
  if(localFilesOff(off).size!==next.size)return {ok:false,code:'other'};
  set(off);
  return {ok:true,off};
 }
 return Object.freeze({set,has,petOff,get off(){return [...unticked];},pathOff,any,count,hidden,refusal,disableFolder,breedOff,breedOffered,get size(){return unticked.size;},get version(){return version;}});
}
