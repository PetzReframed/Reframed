// Egg profiles on the page: what File > Local Files' Egg Profiles folder (local-files-page.js) does with an egg's
// saved values. An egg profile is the original program's INI text of a slot's values (egg-profile-import.js: the
// section ODDBALLZ with the sliders, the name, the last visit and the two first-time flags). The game keeps no such
// file: the values are rows of its own database (storage.js importEggProfile), so a file that is added is read into
// the chosen egg's rows and a download is written from them. In an earlier build this was File > Import Egg Profile...,
// a dialog of its own with a file box and a list of eggs (now one place for a player's files, with no overlaps).
import {isReframedOddballzEggBytes,readOddballzEggProfile,readReframedOddballzEggProfile,writeOddballzEggProfile,writeReframedOddballzEggProfile,oddballzEggProfileLabel,ODDBALLZ_EGG_PROFILE_FIELDS} from './egg-profile-import.js';

export function guardPendingEggWrite(win){
 const pending=event=>{event.preventDefault();event.returnValue=true;};
 win?.addEventListener?.('beforeunload',pending);
 return ()=>win?.removeEventListener?.('beforeunload',pending);
}
// The eggs of the crate as the folder lists them: each with its tray and slot, its breed (the egg's own name) and, where
// the player named the creature, that name with the breed as the window title has it. A copy of an egg
// (egg-copies.js) says so, with its number among its type's copies.
export function oddballzEggProfileRows(world,t){
 const names=world.scene.creatureProfiles?.eggNames;
 return world.crate.eggs.map(egg=>{
  const name=names?.get(egg.tray+'/'+(egg.slot-1)),label=name?t('oddballz.windowTitle.named',{name,breed:egg.name}):egg.name;
  return{egg,key:egg.tray+'/'+egg.slot,label:egg.key?t('oddballz.localFiles.copy.label',{egg:label,number:egg.copy}):label};
 });
}
// Why a profile cannot be written or read now, or null: 'out' while an egg or creature is out of the tray (the one
// that is out has values in play that its slot's rows do not hold yet, and its checkpoint would write over an
// import), 'unavailable' when the playpen cannot save.
export const oddballzEggProfileBlocked=world=>world.crate.out.length?'out':
 !world.scene.importEggProfile||world.scene.canWriteEggInfo?.()===false?'unavailable':null;
// Whether a file a player adds is offered as an egg profile: an INI file by its name, or text that begins with a
// section (after blank lines and comments). The reader then says whether it is one the game can use.
export const oddballzEggProfileLike=(name,bytes)=>/\.(?:ini|egg\.json)$/i.test(String(name))||isReframedOddballzEggBytes(bytes)||/^\s*(;[^\n]*\n\s*)*\[/.test(new TextDecoder('windows-1252').decode(bytes.subarray(0,512)));
// What a profile holds, in a sentence: every value, then what it does to the saved name.
export function describeOddballzEggProfile(profile,t){
 const summary=profile.values.map(([id,value])=>t('oddballz.import.value',{field:oddballzEggProfileLabel(id),value})).join(', ');
 const name=profile.name===undefined?'':profile.name?t('oddballz.import.name',{name:profile.name}):t('oddballz.import.clearName');
 return[summary,name].filter(Boolean).join(' ');
}
// Writes a profile into an egg's slot (scene.importEggProfile: one transaction, with its check of the visit date). The
// page is guarded against being left while the write is on its way.
export async function importOddballzEggProfile(world,egg,profile,win){
 const release=guardPendingEggWrite(win);
 try{await world.scene.importEggProfile({tray:egg.tray,slot:egg.slot-1,...profile});}
 finally{release();}
}
// An egg's saved values as the original's file: every field of the format that the slot has a row for, and the saved
// name. The file is read back before it is given: a download is always a file that Add takes, with the same values.
// It throws the writer's or the reader's reason for a slot whose rows no such file can hold (nothing saved yet, a
// value outside its field's range, a name with a character the file's code page lacks).
export function exportOddballzEggProfile(world,egg,{target='original'}={}){
 const profiles=world.scene.creatureProfiles,prefix=egg.tray+'/'+(egg.slot-1),values=[];
 for(const id of ODDBALLZ_EGG_PROFILE_FIELDS){
  const value=profiles?.integers?.get(prefix+'/'+id);
  if(id!==45&&value!==undefined)values.push([id,value]);
 }
 const name=profiles?.eggNames?.get(prefix);
 const safeStem=egg.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
 if(target==='reframed'){
  const bytes=writeReframedOddballzEggProfile({values,creature:egg.name,...(typeof name==='string'&&{name})});
  const back=readReframedOddballzEggProfile(bytes),same=back.name===(typeof name==='string'?name:undefined)&&back.values.length===values.length&&
   values.every(([id,value])=>back.values.some(([otherId,other])=>otherId===id&&other===value));
  if(!same)throw Error('The file does not read back as it was written.');
  return{name:safeStem+'.egg.json',bytes};
 }
 const bytes=writeOddballzEggProfile({values,...(typeof name==='string'&&{name})});
 const back=readOddballzEggProfile(bytes),same=back.name===(typeof name==='string'?name:undefined)&&back.values.length===values.length&&
  values.every(([id,value])=>back.values.some(([otherId,other])=>otherId===id&&other===value));
 if(!same)throw Error('The file does not read back as it was written.');
 return{name:safeStem+'.ini',bytes};
}
