// Port addition: copies of an egg (docs oddballz/several-creatures-out.md, "Egg copies"). The original has one egg of a type: an
// egg is an installed file, and its tray and slot are its own TAG's. Here a player may have several eggs of a
// type: the installed one and copies of it, made and deleted in File > Local Files > Egg Profiles
// (local-files-page.js). A copy is the egg of its type (the same creature, voice, Brain tables and pictures) in a slot
// of its own, the first free one after the installed eggs, and it starts as a fresh egg: nothing learned, the type's
// coat, no name, no age. What it saves from then on is its own:
// - by its tray and slot, as every egg's: its values ('slider/<tray>/<slot>') and its name ('egg-name/<tray>/<slot>');
// - by its key in place of the type's code ('HK~1' for the first copy of HK): what it learned ('brain/HK~1'), its coat
//   and its forms' coats ('paint/HK~1', 'paint/HK~1/COW') and its Egg Info notes ('egg-notes/eggz/HK~1'). An
//   installed egg has no key and is saved under its type's code, so its rows are named as they always were (world.js
//   bindCreature, egg-info.js).
// The copies a player has are one saved row, 'toy/203': a text that lists them (storage.js ODDBALLZ_EGG_COPY). It is
// read with the other saved rows before the playpen is made, and written when a copy is made or deleted, in one
// transaction with the removal of that copy's rows (storage.js writeEggCopies). Back Up carries it with the copies'
// rows; a backup without it restores a crate without copies. For a player who has no such row nothing here does
// anything: the list is looked up once at a start and found empty.
import {ODDBALLZ_EGG_COPY} from './storage.js';
import {oddballzEggTrayCount} from './shelf-contents.js';
export const ODDBALLZ_EGG_COPIES_ROW=203;
// How many copies the saved list holds. A type has no limit of its own and the crate gains a tray whenever its last
// one fills. What does end somewhere is what a backup carries: 4,096 saved rows (backup.js), and a copy that has
// been played keeps about ten (its values, name, notes, what it learned, its coat and its forms' coats). Past this
// many copies Copy Egg says so, rather than leave a player with eggs no backup can hold.
export const ODDBALLZ_EGG_COPIES_MOST=400;
export const oddballzEggCopyKey=copy=>copy.code+'~'+copy.n;
// The saved text as its copies, each {code, n, tray, slot (from 1)}, and the copies as that text.
export function readOddballzEggCopies(text){
 if(typeof text!=='string')return [];
 return text.split(',').map(token=>ODDBALLZ_EGG_COPY.exec(token)).filter(Boolean).map(([,code,n,tray,slot])=>({code,n:Number(n),tray:Number(tray),slot:Number(slot)}));
}
export const writeOddballzEggCopies=copies=>copies.map(copy=>oddballzEggCopyKey(copy)+'@'+copy.tray+'/'+copy.slot).join(',');
// A copy as an egg of the crate: its type's egg in the copy's slot, with its key and its number.
const eggOf=(type,copy)=>({...type,tray:copy.tray,slot:copy.slot,key:oddballzEggCopyKey(copy),copy:copy.n});
// At a start, before the crate is made of the scene's eggs (app.js): the copies of the saved list are added after
// the installed eggs. A listed copy is left out, and stays listed, when this game cannot hold it: its type is not
// installed, or its slot or key is taken.
export function addOddballzEggCopies(scene){
 const {eggs}=scene;
 for(const copy of readOddballzEggCopies(scene.creatureProfiles?.toyOptions?.get(ODDBALLZ_EGG_COPIES_ROW))){
  const type=eggs.find(egg=>egg.code===copy.code&&!egg.key),key=oddballzEggCopyKey(copy);
  if(type&&!eggs.some(egg=>egg.tray===copy.tray&&egg.slot===copy.slot||egg.key===key))eggs.push(eggOf(type,copy));
 }
}
// The slot a new copy takes: the first free one after the last installed egg, slot by slot, then tray by tray (twelve
// slots a tray). listed: the copies of the saved list, whose slots count as taken even when one is not in this crate.
export function oddballzEggCopySlot(eggs,listed=[]){
 let tray=1,slot=0;
 for(const egg of eggs)if(!egg.key&&(egg.tray>tray||egg.tray===tray&&egg.slot>slot)){tray=egg.tray;slot=egg.slot;}
 for(;;){
  if(++slot>12){tray++;slot=1;}
  if(![...eggs,...listed].some(other=>other.tray===tray&&other.slot===slot))return{tray,slot};
 }
}
// Whether this session can save (app.js bindOddballzCreatureProfiles: a storage that opened and has not closed).
const usable=world=>Boolean(world.scene.writeEggCopies&&world.scene.creatureProfiles?.toyOptions)&&world.scene.canWriteEggInfo?.()!==false;
// The new list saved with one copy's rows taken out (storage.js writeEggCopies), then the same in what the page
// holds of the saved rows (the maps of storage.js readCreatureProfiles). Answers whether the list was written.
async function save(world,listed,{tray,slot,key}){
 const profiles=world.scene.creatureProfiles,options=profiles.toyOptions,text=writeOddballzEggCopies(listed);
 if(!await world.scene.writeEggCopies({text,expected:options.get(ODDBALLZ_EGG_COPIES_ROW),clear:[{tray,slot,key}]}))return false;
 if(text)options.set(ODDBALLZ_EGG_COPIES_ROW,text);else options.delete(ODDBALLZ_EGG_COPIES_ROW);
 const place=tray+'/'+slot,mine=stem=>stem===key||stem.startsWith(key+'/');
 for(const id of [...profiles.integers?.keys()??[]])if(id.startsWith(place+'/'))profiles.integers.delete(id);
 for(const stem of [...profiles.paint?.keys()??[]])if(mine(stem))profiles.paint.delete(stem);
 profiles.eggNames?.delete(place);profiles.eggNotes?.delete('eggz/'+key);profiles.learned?.delete(key);
 return true;
}
// Copy: another egg of that egg's type, in the crate at once. Answers {egg}, the crate's new egg, or {refused}:
// 'unavailable' (this session cannot save, or the type is not installed), 'full' (the saved list holds as many
// copies as it may), 'changed' (the saved list is not the one this page read: another tab changed the eggs).
export async function copyOddballzEgg(world,egg){
 const {scene,crate}=world,type=crate.eggs.find(other=>other.code===egg.code&&!other.key),of=row=>row.code===egg.code;
 if(!usable(world)||!type)return{refused:'unavailable'};
 const listed=readOddballzEggCopies(scene.creatureProfiles.toyOptions.get(ODDBALLZ_EGG_COPIES_ROW));
 if(listed.length>=ODDBALLZ_EGG_COPIES_MOST)return{refused:'full'};
 let n=1;while(listed.some(copy=>of(copy)&&copy.n===n))n++;
 const copy={code:egg.code,n,...oddballzEggCopySlot(crate.eggs,listed)},made=eggOf(type,copy);
 if(!await save(world,[...listed,copy],{tray:copy.tray,slot:copy.slot-1,key:made.key}))return{refused:'changed'};
 // The crate's rows are its own (egg.js createOddballzCrate); the scene's list has the egg too, as at a start.
 crate.eggs.push(made);scene.eggs?.push({...made});
 return{egg:made};
}
// Delete: a copy with everything it saved. egg: the crate's own row of it. Answers {} or {refused}: 'stock' (an
// installed egg is never deleted), 'out' (the egg or its creature is out of the tray), 'unavailable', 'changed'.
// The egg leaves the crate before the write is asked for, so that it cannot be taken out meanwhile, and is put back
// when nothing was written. A tray that the copy alone made is gone with it: the crate then shows the last tray.
export async function deleteOddballzEggCopy(world,egg){
 const {scene,crate}=world,at=crate.eggs.indexOf(egg);
 if(!egg.key)return{refused:'stock'};
 if(!usable(world)||at<0)return{refused:'unavailable'};
 if(crate.out.some(out=>out.tray===egg.tray&&out.slot+1===egg.slot))return{refused:'out'};
 const listed=readOddballzEggCopies(scene.creatureProfiles.toyOptions.get(ODDBALLZ_EGG_COPIES_ROW)).filter(copy=>oddballzEggCopyKey(copy)!==egg.key);
 crate.eggs.splice(at,1);
 let saved=false;
 try{saved=await save(world,listed,{tray:egg.tray,slot:egg.slot-1,key:egg.key});}
 finally{if(!saved)crate.eggs.splice(at,0,egg);}
 if(!saved)return{refused:'changed'};
 const listedAt=scene.eggs?.findIndex(other=>other.key===egg.key)??-1;
 if(listedAt>=0)scene.eggs.splice(listedAt,1);
 crate.tray=Math.min(crate.tray,oddballzEggTrayCount(crate));
 return{};
}
