// Everything Oddballz keeps in a browser, by name (port addition). Oddballz and Petz 5 are served from one origin, so
// their data is told apart by name alone: every database, cache and settings key of Oddballz starts with "oddballz."
// and none of Petz 5's does (they start with "petz-"). Petz 5's reset and backup touch only names of their own
// (browser-game-reset.js, browser-player-backup.js), and the reset here touches only names with this prefix.
import {completeOddballzLearnedBrain} from './brain.js';
import {OddballzEggVisitDateConflict,possibleOddballzVisitDate} from './egg-profile-import.js';
import {browserOptionsKept} from '../shared/browser-game-page.js';
import {clearCustomLoadingScreenCache} from '../shared/browser-loading-picture.js';
export const ODDBALLZ_STORAGE_PREFIX='oddballz.';
// The name of a cache or a settings key: "files.v1" -> "oddballz.files.v1".
export const oddballzStorageName=name=>{if(typeof name!=='string'||!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(name))throw TypeError('Invalid Oddballz storage name.');return ODDBALLZ_STORAGE_PREFIX+name;};
// Keep shared panel preferences under this game's prefix. Reading localStorage
// inside get/set also lets the panel handle a browser that denies access.
export function oddballzLocalPreferences(win){
 return {
  get:key=>win.localStorage.getItem(oddballzStorageName(key)),
  set:(key,value)=>win.localStorage.setItem(oddballzStorageName(key),value),
  remove:key=>win.localStorage.removeItem(oddballzStorageName(key))
 };
}
// The same preferences as the storage a shared module asks for (the sound levels: shared/browser-sound-output.js;
// Online Options' report setting, shared/browser-online-options.js, which removes its server's key when the default is
// chosen again). A browser that denies access keeps nothing: the choice then lasts for the visit.
export function oddballzPreferenceStorage(win){
 const kept=oddballzLocalPreferences(win);
 return {getItem:key=>{try{return kept.get(key);}catch{return null;}},setItem:(key,value)=>{try{kept.set(key,value);}catch{}},removeItem:key=>{try{kept.remove(key);}catch{}}};
}
// Whether those preferences will be there at the next start (shared/browser-game-page.js browserOptionsKept: a write
// of a name of this game's, taken out again). The page asks once, at its start, and tells the player when not.
export const oddballzOptionsKept=win=>browserOptionsKept(()=>win.localStorage,oddballzStorageName('storage-probe'));
// One preference written through such a storage (or none: a page without one keeps the choice for the visit).
export const keepOddballzPreference=(storage,key,value)=>{storage?.setItem(key,value);};
export const ODDBALLZ_DATABASE=oddballzStorageName('game.v1'),ODDBALLZ_STORAGE_FORMAT='oddballz-storage-v1';
const STORE='records',VERSION_RECORD='version';
// Brain reinforcements can replace a response ID and its strength together.
// Preserve a peer's independent rows without splitting a native record.
function changedBrainRows(current,previous,next){
 if(!current||!previous)return next;
 // A complete live Brain repairs a rejected file as a whole. If another
 // visit has already repaired it, merge native rows against our hatch baseline.
 if(completeOddballzLearnedBrain(next,next)&&!completeOddballzLearnedBrain(current,next))return next;
 // IndexedDB returns an owned copy. Submit it only if this visit contributed a row.
 let changed=false;
 for(const [bank,width] of [['events',20],['responses',4],['groups',24]]){
  const incoming=next[bank];
  if(!incoming)continue;
  const before=previous[bank],stored=current[bank];
  if(before?.length!==incoming.length||stored?.length!==incoming.length){current[bank]=incoming;changed=true;continue;}
  for(let start=0;start<incoming.length;start+=width){
   const end=Math.min(start+width,incoming.length);
   for(let i=start;i<end;i++)if(before[i]!==incoming[i]){
    stored.set(incoming.subarray(start,end),start);changed=true;break;
   }
  }
 }
 return changed?current:null;
}
// Native SAV colour rows omit the ball ID, while material rows explicitly
// name it. Compare a colour/paint flag and its optional material as one edit.
function coatRows(text,ids){
 if(typeof text!=='string')return null;
 const lines=text.split('\r\n'),end=ids.length+2;
 if(!/^-?\d+$/.test(lines[0])||lines[1]!==''||lines.length<end+3||
    lines[end]!==''||lines.at(-2)!==''||lines.at(-1)!=='')return null;
 const colours=lines.slice(2,end);
 if(!colours.every(row=>/^-?\d+ -?\d+$/.test(row)))return null;
 const textures=new Map();
 let previous=-1;
 for(let i=end+1;i<lines.length-2;i++){
  const match=/^(\d+) \S+ -?\d+$/.exec(lines[i]);
  const id=match?Number(match[1]):-1;
  if(id<=previous||!ids.includes(id))return null;
  previous=id;textures.set(id,lines[i]);
 }
 return {lid:lines[0],colours,textures};
}
const samePaintLayout=(a,b)=>a?.length===b.length&&b.every((id,i)=>a[i]===id);
// The list of egg copies as 'toy/203' holds it (egg-copies.js): 'HK~1@2/2,HK~2@2/3', each copy its type's code, its
// number among that type's copies, and its tray and slot (both from 1). A value that is not such a list is not read.
export const ODDBALLZ_EGG_COPY=/^([A-Z0-9]{1,8})~([1-9]\d{0,2})@([1-9]\d{0,3})\/([1-9]|1[0-2])$/;
export const oddballzEggCopiesText=value=>typeof value==='string'&&value.split(',').every(token=>ODDBALLZ_EGG_COPY.test(token));
// Whether a row is one of an egg copy's own (egg-copies.js; writeEggCopies below): its slot's values and name, and
// what is kept under its key ('HK~1'): what it learned, its coat and its forms' coats, its Egg Info notes.
const eggCopyRow=(id,{tray,slot,key})=>typeof id==='string'&&(id==='slider/'+tray+'/'+slot||id==='egg-name/'+tray+'/'+slot||
 id==='brain/'+key||id==='paint/'+key||id.startsWith('paint/'+key+'/')||id==='egg-notes/eggz/'+key);
function mergeCoat(row,previous,next,ids){
 if(!row||row.paint===previous||row.paint===next||!ids||!samePaintLayout(row.paintBallIds,ids))return next;
 const base=coatRows(previous,ids),local=coatRows(next,ids),stored=coatRows(row.paint,ids);
 if(!base||!local||!stored)return next;
 const textures=[];
 for(let i=0;i<ids.length;i++){
  const id=ids[i],changed=local.colours[i]!==base.colours[i]||local.textures.get(id)!==base.textures.get(id);
  const owner=changed?local:stored;
  stored.colours[i]=owner.colours[i];
  if(owner.textures.has(id))textures.push(owner.textures.get(id));
 }
 return [local.lid===base.lid?stored.lid:local.lid,'',...stored.colours,'',...textures,'',''].join('\r\n');
}
const desktopProfiles=()=>globalThis.__REFRAMED_DESKTOP__===true;
async function nativeProfileDatabase(){
 const {openDesktopOddballzProfiles}=await import('./desktop-profiles.js');
 return openDesktopOddballzProfiles();
}
export async function openOddballzStorage({indexedDB=globalThis.indexedDB,onVersionChange,desktop=desktopProfiles()}={}){
 if(!desktop&&!indexedDB)throw new DOMException('IndexedDB is unavailable.','NotSupportedError');
 const db=desktop?await nativeProfileDatabase():await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,1);let blocked=false;
  request.onblocked=()=>{blocked=true;reject(Error('Oddballz storage is in use by another tab.'));};
  request.onupgradeneeded=()=>{if(blocked)request.transaction.abort();else request.result.createObjectStore(STORE,{keyPath:'id'});};
  request.onsuccess=()=>{
   const connection=request.result;
   if(blocked){connection.close();return;}
   connection.onversionchange=event=>{connection.close();onVersionChange?.(event);};
   resolve(connection);
  };
  request.onerror=()=>reject(request.error);
 });
 // Slot rows put by a transaction that was aborted: what slotRows (below) holds of them may not be what is stored.
 const doubted=new Set();
 // A transaction with its own notes: the slot rows it merged (rows: a second merge of a row in one transaction starts
 // from the first) and those it put (puts). settled is called once it ends, with the error of an abort.
 function begin(mode,settled){
  const tx=db.transaction(STORE,mode),own={tx,store:tx.objectStore(STORE),rows:new Map(),puts:new Set()};
  tx.oncomplete=()=>{for(const id of own.puts)doubted.delete(id);settled();};
  tx.onabort=()=>{for(const id of own.puts)doubted.add(id);settled(tx.error??Error('Oddballz storage transaction aborted.'));};
  tx.onerror=()=>{};
  return own;
 }
 // The transaction of together() while its work runs: made at the first write that joins it, or before that when a
 // hidden or leaving page makes another transaction first (run).
 let group=null;
 // commitNow: every request was issued by work itself, so the transaction is asked to commit at once instead of
 // after its requests' callbacks (a page that is leaving runs no later task).
 // joins: a write that shares the transaction of together() while that call's work runs, when both commit alike. A
 // write that throws while it issues its requests aborts the transaction it is in, shared or not.
 const run=(mode,work,commitNow=false,joins=false)=>new Promise((resolve,reject)=>{
  let request;
  const settle=error=>error?reject(error):resolve(request?.result);
  const open=group&&!group.dead?group:null,shared=joins&&open?.commitNow===commitNow?open:null;
  // The shared transaction is made before any transaction of its own that is made while a hidden or leaving page's
  // together() runs (a guarded option row, which waits for its read). A store's transactions run in the order they
  // were made, and one that waits for a handler never ends on a page that is torn down: made behind it, the shared
  // transaction would be lost with it although its commit was asked for.
  if(shared||open?.commitNow)open.own??=begin('readwrite',error=>{for(const waiting of open.waiting)waiting(error);});
  if(shared)shared.waiting.push(settle);
  const own=shared?shared.own:begin(mode,settle);
  try{request=work(own.store,own);if(commitNow&&!shared)own.tx.commit?.();}
  catch(error){if(shared)shared.dead=true;own.tx.abort();reject(error);}
 });
 // What this playpen last saw or successfully submitted, independently of
 // what other connections may have committed since. Never alias the live Cat.
 const seenIntegers=new Map(),brains=new Map(),coats=new Map(),paintLayouts=new Map();
 // Each slot's row as this connection last read or wrote it ('slider/<tray>/<slot>' to its values): what a write
 // made while the page leaves is merged into, since it cannot wait for a read.
 const slotRows=new Map();
 // Slot rows whose stored values this build cannot read (readCreatureProfiles): they are never written over.
 const unreadableSlots=new Set();
 let committedShelf,committedTray;
 let loaded=false;
 function remember({tray,slot,values,code,brain,paintStem,paint,paintBallIds},defaults=false){
  const save=(map,key,value)=>{if(!defaults||!map.has(key))map.set(key,value);};
  for(const [id,value] of values??[])save(seenIntegers,tray+'/'+slot+'/'+id,value);
  if(brain){
   const previous=brains.get(code);
   if(!defaults||!previous||(completeOddballzLearnedBrain(brain,brain)&&!completeOddballzLearnedBrain(previous,brain)))
    brains.set(code,defaults?structuredClone(brain):brain);
  }
  if(paint!=null)save(coats,paintStem,paint);
  if(paintBallIds){
   const known=paintLayouts.get(paintStem);
   // A shared transformation stem can come from a different installed egg.
   // When a stem changes layout, its unnumbered rows cannot be reconciled.
   if(known===undefined)paintLayouts.set(paintStem,paintBallIds.slice());
   else if(known&&!samePaintLayout(known,paintBallIds))paintLayouts.set(paintStem,null);
  }
 }
 const refuseUnreadable=id=>{if(unreadableSlots.has(id))throw Error('The saved row '+id+' cannot be read, so it is left as it is.');};
 // immediate (a write made while the page leaves): the row is put by this call, merged into the row this connection
 // last read or wrote. A request's success handler is a later task, which a page being torn down never runs: a put
 // issued there is lost, and with it the visit's age. Rows another tab wrote to the same slot since are not seen.
 // own: the transaction (begin). A row an aborted transaction put is put again by the next immediate merge, changed
 // or not: slotRows took that transaction's values when it merged, so they no longer count as a change.
 function mergeSlotRows(own,tray,slot,rows,checkpoint=false,acceptMerged,immediate=false){
  const id='slider/'+tray+'/'+slot,{store}=own;
  refuseUnreadable(id);
  const merge=stored=>{
   const merged=new Map(stored),changes=new Map(rows),prefix=tray+'/'+slot+'/';
   const changed=key=>!merged.has(key)||seenIntegers.get(prefix+key)!==changes.get(key);
   const date=[55,56,57],wholeDate=date.every(key=>changes.has(key));
   const changedDate=wholeDate&&date.some(changed);
   let dirty=false;
   for(const [key,value] of changes){
    if(checkpoint&&!(wholeDate&&date.includes(key)?changedDate:changed(key)))continue;
    if(!merged.has(key)||merged.get(key)!==value){merged.set(key,value);dirty=true;}
   }
   if(acceptMerged&&!acceptMerged(merged))return;
   slotRows.set(id,merged);own.rows.set(id,merged);
   if(dirty||immediate&&doubted.has(id)){store.put({id,values:[...merged]});own.puts.add(id);}
  };
  if(immediate){merge(slotRows.get(id));return;}
  const read=store.get(id);
  read.onsuccess=()=>merge(own.rows.get(id)??read.result?.values);
 }
 return Object.freeze({
  // The version record says what wrote this database: the storage format and the milestone of the page.
  writeVersion:({milestone})=>run('readwrite',store=>store.put({id:VERSION_RECORD,format:ODDBALLZ_STORAGE_FORMAT,milestone})).then(()=>{}),
  readVersion:()=>run('readonly',store=>store.get(VERSION_RECORD)).then(record=>record??null),
  async readCreatureProfiles(){
   const records=await run('readonly',store=>store.getAll());
   const integers=new Map(),learned=new Map(),paint=new Map(),toyOptions=new Map();
   const profiles={integers,learned,paint,toyOptions};
   // A row this build cannot read (the shape of another build, damage) stays in the database as it is and the game
   // starts with that item's defaults: one row never fails a start, and nothing is deleted to recover. Each is named
   // in the console. A row whose name this build does not know is passed over without a word, as before.
   const skip=(row,what)=>{globalThis.console?.warn('Oddballz cannot read a saved row and leaves it as it is ('+what+'): '+String(row?.id));};
   const whole=Number.isSafeInteger,text=value=>typeof value==='string';
   for(const row of records){
    const id=row?.id;
    if(!text(id)){skip(row,'its name');continue;}
    if(id.startsWith('slider/')){
     const slot=id.slice(7),pairs=row.values;
     if(!Array.isArray(pairs)||!pairs.every(pair=>Array.isArray(pair)&&pair.length===2)){unreadableSlots.add(id);skip(row,'the values of a slot');continue;}
     slotRows.set(id,new Map(pairs));
     for(const [key,value] of pairs){
      if(whole(key)&&whole(value))integers.set(slot+'/'+key,value);
      else skip(row,'value '+String(key));
     }
    }else if(id.startsWith('brain/')){
     if(row.brain!==null&&typeof row.brain==='object')learned.set(id.slice(6),row.brain);else skip(row,'what an egg learned');
    }else if(id.startsWith('paint/')){
     if(text(row.paint))paint.set(id.slice(6),row.paint);else skip(row,'a coat');
    // 21 to 24 are a Food owner's four sliders (stage-contents.js). 200 to 202 are rows of the port's own
    // (kept-playpen.js: the Switch, the toys left out, the food colours). 203 is the list of egg copies, a text
    // (egg-copies.js): a player who never copied an egg has no such row.
    }else if(/^toy\/(?:1|2[1-4]|40|43|46|47|48|50|58|68|96|10[0-8]|129|138|20[0-3])$/.test(id)){
     const key=Number(id.slice(4)),value=row.value;
     if(key===203?oddballzEggCopiesText(value):Number.isFinite(value)||text(value)||typeof value==='boolean'||((key===1||key===201||key===202)&&Array.isArray(value)&&value.every(Number.isInteger)))toyOptions.set(key,value);
     else skip(row,'an option');
    }else if(id==='pop-box/imports'){
     if(row.files instanceof Map){
      const files=profiles.popBoxFiles=new Map();
      for(const [name,file] of row.files){
       // A file that cannot be read is reported where it is read (app.js: the song is unavailable for the visit).
       if(text(name))files.set(name,file);else skip(row,'a song name');
      }
     }else skip(row,'the imported songs');
    }else if(id==='pop-box/excluded'){
     if(Array.isArray(row.names))profiles.excludedPopBoxTunes=row.names.filter(text);else skip(row,'the songs left out');
    }else if(id.startsWith('egg-name/')){
     if(text(row.text))(profiles.eggNames??=new Map()).set(id.slice(9),row.text);else skip(row,'an egg name');
    }else if(id.startsWith('egg-notes/')){
     if(text(row.text))(profiles.eggNotes??=new Map()).set(id.slice(10),row.text);else skip(row,'egg notes');
    }
   }
   if(!loaded){
    for(const [key,value] of integers)seenIntegers.set(key,value);
    for(const [key,value] of learned)brains.set(key,structuredClone(value));
    for(const [key,value] of paint)coats.set(key,value);
    loaded=true;
   }
   return profiles;
  },
  rememberCreatureDefaults:defaults=>remember(defaults,true),
  // 11b8:2c65 writes the slot's profile string 45 and the page's TXU separately.
  // Separate keys also preserve another tab's notes when only the name changes.
  async writeEggInfo({tray,slot,name,notesKey,notes}){
   if(name!==undefined&&(typeof name!=='string'||!Number.isSafeInteger(tray)||tray<1||
      !Number.isSafeInteger(slot)||slot<0))throw TypeError('Egg names require a valid tray and slot.');
   if(notes!==undefined&&(typeof notes!=='string'||typeof notesKey!=='string'||!notesKey))
    throw TypeError('Egg notes require a page key and text.');
   if(name===undefined&&notes===undefined)return;
   await run('readwrite',store=>{
    if(name!==undefined)store.put({id:'egg-name/'+tray+'/'+slot,text:name});
    if(notes!==undefined)store.put({id:'egg-notes/'+notesKey,text:notes});
   });
  },
  // immediate: the page is leaving (app.js, as for writeCreatureProfile). Rows put by this call are then committed at
  // once, so a tray or Shelf move made just before leaving is kept. A guarded row still waits for its read (the guard
  // exists to consult what another tab stored), so on a page that is torn down it is not written.
  async writeToyOptions(changes,guard,{immediate=false}={}){
   let shelfWrite,trayWrite;
   const commitNow=immediate&&!(guard&&changes.has(guard.key??46));
   const result=await run('readwrite',store=>{
    let read;
    for(const [id,value] of changes){
     const key='toy/'+id;
     const put=()=>{
      store.put({id:key,value});
      if(id===1&&Array.isArray(value))shelfWrite=value.slice();
      if(id===0x81)trayWrite=value;
     };
     if(guard&&id===(guard.key??46)){
      read=store.get(key);
      read.onsuccess=()=>{
       const previous=read.result?.value;
       let expected=guard.expected;
       if(id===1&&committedShelf!==undefined)expected=committedShelf;
       if(id===0x81&&committedTray!==undefined)expected=committedTray;
       if(previous===expected||(id===1&&Array.isArray(previous)&&Array.isArray(expected)&&
          previous.length===expected.length&&previous.every((word,i)=>word===expected[i])))put();
      };
     }else put();
    }
    return read;
   },commitNow,true);
   // Publish our Shelf and tray baselines only after IndexedDB commits the write.
   // A rejected transaction or a comparison that observed a peer owns none.
   if(shelfWrite)committedShelf=shelfWrite;
   if(trayWrite!==undefined)committedTray=trayWrite;
   return result;
  },
  writePopBoxSelection:(names,changes)=>run('readwrite',store=>{
   const id='pop-box/excluded';
   if(changes===undefined)return store.put({id,names});
   const read=store.get(id),excluded=new Set(names);
   read.onsuccess=()=>{
    // Merge only the player's edits into the latest committed selection.
    const merged=new Set(read.result?.names);
    for(const name of changes){
     if(excluded.has(name))merged.add(name);
     else merged.delete(name);
    }
    store.put({id,names:[...merged]});
   };
  }),
  // An earlier build kept the songs a player added to the Pop Box in one row here, 'pop-box/imports': a Map
  // of '\songs\<name>' to the WAV file as a Blob. They are kept in the Local Files store now (local-files-runtime.js),
  // which moves each song there and, once its copy is verified, takes it out of this row with this call: one
  // transaction, which removes the name only while the row still holds a file of that size under it, and deletes the
  // row with its last song. Answers whether the song was taken out. Nothing adds to the row any more.
  async takePopBoxImport(filename,size){
   if(desktop){
    const legacy=await openOddballzStorage({indexedDB,desktop:false});
    try{return await legacy.takePopBoxImport(filename,size);}finally{legacy.close();}
   }
   let taken=false;
   await run('readwrite',store=>{
    const id='pop-box/imports',read=store.get(id);
    read.onsuccess=()=>{
     const files=read.result?.files;
     if(!(files instanceof Map)||files.get(filename)?.size!==size)return;
     files.delete(filename);taken=true;
     if(files.size)store.put({id,files});else store.delete(id);
    };
   });
   return taken;
  },
  async importEggProfile({tray,slot,values,name}){
   if(!Number.isSafeInteger(tray)||tray<1||!Number.isSafeInteger(slot)||slot<0)
    throw TypeError('Egg profile import requires a valid tray and slot.');
   if(name!==undefined&&typeof name!=='string')throw TypeError('An egg name must be text.');
   const changes=new Map(values);
   for(const [key,value] of changes)if(!Number.isSafeInteger(key)||!Number.isSafeInteger(value))
    throw TypeError('Egg profile rows must contain integers.');
   if(!changes.size&&name===undefined)return;
   const editsDate=changes.has(55)||changes.has(56)||changes.has(57);
   let invalidDate=false,visitDate;
   await run('readwrite',(store,own)=>{
    const saveName=()=>{if(name!==undefined)store.put({id:'egg-name/'+tray+'/'+slot,text:name});};
    if(!editsDate){
     if(changes.size)mergeSlotRows(own,tray,slot,changes);
     saveName();
     return;
    }
    // Check the latest committed slot inside the write transaction before
    // queuing either record. A peer can have changed the omitted date words.
    mergeSlotRows(own,tray,slot,changes,false,merged=>{
     invalidDate=!possibleOddballzVisitDate(merged);
     if(!invalidDate){
      visitDate=[55,56,57].filter(id=>merged.has(id)).map(id=>[id,merged.get(id)]);
      saveName();
     }
     return !invalidDate;
    });
   });
   if(invalidDate)throw new OddballzEggVisitDateConflict();
   remember({tray,slot,values:changes});
   if(visitDate){
    for(const id of [55,56,57])seenIntegers.delete(tray+'/'+slot+'/'+id);
    remember({tray,slot,values:visitDate});
    return {visitDate};
   }
  },
  // immediate: the page is leaving (app.js, pagehide and a hidden page). Every row is then put by this call, from
  // what this connection last saw, and the transaction is committed at once: nothing waits for a read.
  async writeCreatureProfile({tray,slot,values,code,brain,paintStem,paint,newEggSlots=[]},{immediate=false}={}){
   const changes=new Map(values);
   if(!changes.size&&brain==null&&paint==null&&!newEggSlots.length)return;
   if(brain)brain=structuredClone(brain); // Owned while the transaction waits for an earlier writer.
   // The slot rows this save merges into, each [tray, slot, rows, checkpoint]. One that cannot be read refuses the
   // save before any request is issued, so a save in a shared transaction (together) fails by itself.
   const slots=[];
   for(const egg of newEggSlots){
    if(egg.tray===tray&&egg.slot===slot)changes.set(137,0);
    else slots.push([egg.tray,egg.slot,[[137,0]],false]);
   }
   if(changes.size)slots.push([tray,slot,changes,true]);
   for(const [eggTray,eggSlot] of slots)refuseUnreadable('slider/'+eggTray+'/'+eggSlot);
   await run('readwrite',(store,own)=>{
    if(brain!=null){
     const id='brain/'+code;
     const merge=stored=>{
      const updated=changedBrainRows(stored,brains.get(code),brain);
      if(updated)store.put({id,brain:updated});
     };
     if(immediate){const seen=brains.get(code);merge(seen&&structuredClone(seen));}
     else{const read=store.get(id);read.onsuccess=()=>merge(read.result?.brain);}
    }
    if(paint!=null){
     const id='paint/'+paintStem,ids=paintLayouts.get(paintStem);
     if(immediate){
      if(coats.get(paintStem)!==paint)store.put({id,paint,...(ids&&{paintBallIds:ids})});
     }else{
      const read=store.get(id);
      read.onsuccess=()=>{
       const row=read.result,previous=coats.get(paintStem);
       if(row&&previous===paint)return;
       const merged=mergeCoat(row,previous,paint,ids);
       if(!row||row.paint!==merged)store.put({id,paint:merged,...(ids&&{paintBallIds:ids})});
      };
     }
    }
    for(const [eggTray,eggSlot,rows,checkpoint] of slots)mergeSlotRows(own,eggTray,eggSlot,rows,checkpoint,undefined,immediate);
   },immediate,true);
   remember({tray,slot,values:changes,code,brain,paintStem,paint});
   for(const egg of newEggSlots)remember({...egg,values:[[137,0]]});
  },
  // One transaction for every creature save and option write issued while work runs (app.js: the page's checkpoint
  // with the unfinished saves it tries again): each write merges and guards as it does alone, and they are stored
  // together or not at all. An abort rejects every one of them and leaves the stored rows as they were. immediate
  // says how those writes commit (a leaving or hidden page). A write that commits otherwise takes a transaction of
  // its own, as before: on a leaving page that is a guarded option row, which must wait for its read, and whose
  // transaction is made after the shared one (run), so that the shared one never waits behind it. Each brain
  // and each coat is expected once among the writes (app.js keeps the unfinished saves apart); two saves of one
  // slot's rows are merged one into the other. Nothing is opened when no write is issued. Answers what work answers.
  together(work,{immediate=false}={}){
   if(group)return work();
   const mine=group={own:null,waiting:[],commitNow:immediate,dead:false};
   try{return work();}
   finally{group=null;if(immediate&&mine.own&&!mine.dead)mine.own.tx.commit?.();}
  },
  // Port addition (egg-copies.js): the list of egg copies, the text of 'toy/203', replaced in one transaction with
  // the rows of the copies it makes or deletes taken out (clear: each {tray, slot (from 0), key}): the slot's values
  // and name, what the copy learned, its coats and its notes. A new copy so starts with nothing saved and a deleted
  // one leaves nothing. Nothing is written when the stored list is not the one this page read (expected: another
  // tab changed the eggs since). An empty list leaves no row. Answers whether it was written.
  async writeEggCopies({text,expected,clear=[]}){
   let written=false;
   await run('readwrite',store=>{
    const read=store.getAll();
    read.onsuccess=()=>{
     if(read.result.find(row=>row?.id==='toy/203')?.value!==expected)return;
     if(text)store.put({id:'toy/203',value:text});else store.delete('toy/203');
     for(const row of read.result)if(clear.some(copy=>eggCopyRow(row?.id,copy)))store.delete(row.id);
     written=true;
    };
   });
   if(written)for(const {tray,slot,key} of clear){
    const id='slider/'+tray+'/'+slot,prefix=tray+'/'+slot+'/',mine=stem=>stem===key||stem.startsWith(key+'/');
    for(const seen of [...seenIntegers.keys()])if(seen.startsWith(prefix))seenIntegers.delete(seen);
    slotRows.delete(id);unreadableSlots.delete(id);brains.delete(key);
    for(const map of [coats,paintLayouts])for(const stem of [...map.keys()])if(mine(stem))map.delete(stem);
   }
   return written;
  },
  close:()=>db.close()});
}
// Back Up and Restore (backup.js, backup-page.js). What a player would lose of ODDBALLZ_DATABASE is every row
// readCreatureProfiles reads but two: the version record (what wrote the database, written again at every start) and
// 'pop-box/imports' (an older build's songs: files, which a backup carries as songs). These are the rows a backup holds
// and a restore replaces, by their names: a slot's values, what an egg learned, a coat, a toy option, the tunes left
// out of the box, an egg's name and its notes.
export const oddballzBackupRowName=id=>typeof id==='string'&&(/^(?:slider|brain|paint|toy|egg-name|egg-notes)\/./.test(id)||id==='pop-box/excluded');
// A database of this game opened only where the browser has it: the upgrade of a missing one is aborted, which
// leaves none. Answers the connection, or null.
function openExistingDatabase(indexedDB,name){
 return new Promise(resolve=>{
  const request=indexedDB.open(name);
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onsuccess=()=>resolve(request.result);
  request.onerror=event=>{event?.preventDefault?.();resolve(null);};
 });
}
export async function oddballzDatabaseExists(name,{indexedDB=globalThis.indexedDB}={}){
 if(!indexedDB||typeof name!=='string'||!name.startsWith(ODDBALLZ_STORAGE_PREFIX))return false;
 const db=await openExistingDatabase(indexedDB,name);
 db?.close();return Boolean(db);
}
// The player's rows as they are stored, in the order of their names, and the songs an older build's row still holds
// (oldSongs: '\songs\<name>' to the file). Reads only: a browser without the database has neither, and gets none.
export async function readOddballzBackupRows({indexedDB=globalThis.indexedDB,desktop=desktopProfiles()}={}){
 const found={rows:[],oldSongs:new Map()};
 if(!desktop&&!indexedDB)return found;
 const db=desktop?await nativeProfileDatabase():await openExistingDatabase(indexedDB,ODDBALLZ_DATABASE);
 if(!db)return found;
 try{
  const records=await assetTransaction(db,STORE,'storage','readonly',(store,done)=>{
   const read=store.getAll();read.onsuccess=()=>done(read.result);
  });
  for(const row of records){
   if(oddballzBackupRowName(row?.id))found.rows.push(row);
   else if(row?.id==='pop-box/imports'&&row.files instanceof Map)for(const [name,file] of row.files)if(typeof name==='string')found.oldSongs.set(name,file);
  }
  found.rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return found;
 }finally{db.close();}
}
// Restore: the player's rows replaced as one set, in one transaction. Every stored row with such a name is deleted
// and every row given is put, so the database holds the old set or the new one and never a mix; a row of another
// name (the version record, an older build's songs, a row this build does not know) is left as it is. The rows are
// checked by the caller (backup.js); only their names are checked again here.
export async function replaceOddballzBackupRows(rows,{indexedDB=globalThis.indexedDB,desktop=desktopProfiles()}={}){
 if(!desktop&&!indexedDB)throw new DOMException('IndexedDB is unavailable.','NotSupportedError');
 const names=new Set();
 for(const row of rows){
  if(!oddballzBackupRowName(row?.id)||names.has(row.id))throw TypeError('A backup row must be one of the player\'s saved rows, once.');
  names.add(row.id);
 }
 const db=desktop?await nativeProfileDatabase():await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,1);
  request.onblocked=()=>reject(Error('Oddballz storage is in use by another tab.'));
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 try{
  return await assetTransaction(db,STORE,'storage','readwrite',(store,done)=>{
   const read=store.getAll();
   read.onsuccess=()=>{
    let removed=0;
    for(const row of read.result)if(oddballzBackupRowName(row?.id)){store.delete(row.id);removed++;}
    for(const row of rows)store.put(row);
    done({rows:rows.length,removed});
   };
  });
 }finally{db.close();}
}
// This game's settings keys of the browser's local storage, as a backup keeps them: every key with the game's prefix
// (the sound levels and mutes, the photo options, the Picture Gallery's and the Welcome page's choices). The game
// keeps no cache and nothing derived there. create(storage, accepts): the shared maker of a settings backup store
// (shared/browser-backup-core.js createBackupSettingsStore), handed in so that this module needs none of that
// module at a start. storage: the Storage, the window's own by default. Null where the browser denies it.
// One key is this browser's own and no setting: when the backup reminder's countdown last started (backup-page.js). No
// backup carries it and no restore changes it, so a backup restored in another browser brings no countdown with it.
export const ODDBALLZ_BACKUP_REMINDER_STARTED_KEY='backup-reminder-started';
export const oddballzSettingsKey=key=>typeof key==='string'&&key.startsWith(ODDBALLZ_STORAGE_PREFIX)&&key!==ODDBALLZ_STORAGE_PREFIX+ODDBALLZ_BACKUP_REMINDER_STARTED_KEY&&/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(key.slice(ODDBALLZ_STORAGE_PREFIX.length));
export function oddballzSettingsBackupStore(create,{win=null,storage=null}={}){
 try{return create(storage??win.localStorage,oddballzSettingsKey);}catch{return null;}
}
// What a restore did, said by the page that starts next (a restore ends in a reload): one sentence kept for this tab
// alone. leave(text) answers whether it was kept; take() answers it once, or null.
export function oddballzRestoreNotice(win){
 const key=oddballzStorageName('restore-notice');
 return{
  leave(text){try{win.sessionStorage.setItem(key,String(text));return true;}catch{return false;}},
  take(){
   try{const text=win.sessionStorage.getItem(key);win.sessionStorage.removeItem(key);return typeof text==='string'&&text.length>0&&text.length<=4000?text:null;}
   catch{return null;}
  }};
}
export const ODDBALLZ_PHOTO_DATABASE=oddballzStorageName('photos.v1');
export const ODDBALLZ_GALLERY_DATABASE=oddballzStorageName('gallery.v1');
export const ODDBALLZ_EGG_PACK_DATABASE=oddballzStorageName('egg-packs.v1');
export const ODDBALLZ_PORTRAIT_DATABASE=oddballzStorageName('egg-info-portraits.v1');
// The player's own files (the songs added to the Pop Box): the Local Files store both games share, opened on this
// name by local-files-runtime.js with the IndexedDB the page hands it.
export const ODDBALLZ_LOCAL_FILES_DATABASE=oddballzStorageName('local-files.v1');
const photoStore='photos';
const photoName=name=>typeof name==='string'&&/^oddz(0|[1-9]\d*)\.bmp$/.test(name);

// Photos and Egg Info portraits each open a separate database on demand.
// A creature-profile read never opens either asset database.
async function openAssetDatabase(indexedDB,database,storeName,label){
 if(!indexedDB)throw new DOMException('IndexedDB is unavailable.','NotSupportedError');
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);let blocked=false;
  request.onblocked=()=>{blocked=true;reject(Error('Oddballz '+label+' are in use by another tab.'));};
  request.onupgradeneeded=()=>{if(blocked)request.transaction.abort();else request.result.createObjectStore(storeName);};
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;if(blocked){db.close();return;}
   db.onversionchange=()=>db.close();resolve(db);
  };
 });
}
function assetTransaction(db,storeName,label,mode,work){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(storeName,mode);let result,failure;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure??tx.error??Error('Oddballz '+label+' transaction aborted.'));
   tx.onerror=()=>{};
   const abort=error=>{failure=error;tx.abort();};
   try{work(tx.objectStore(storeName),value=>{result=value;},abort);}
   catch(error){abort(error);}
  });
}
async function readPhotoArchive(indexedDB,work){
 const db=await openAssetDatabase(indexedDB,ODDBALLZ_PHOTO_DATABASE,photoStore,'photos');
 try{return await assetTransaction(db,photoStore,'photo','readonly',work);}finally{db.close();}
}
// Slot +40 names a complete ART/TEMP frame set. Store it separately from
// startup profile getAll() and open only when a species card asks to paint.
const portraitStore='portraits';
const portraitBytes=(value,length)=>value instanceof Uint8Array&&value.length===length&&value.buffer.byteLength===length;
function completePortrait(record){
 const d=record?.display;
 if(!d||d.width!==177||d.height!==175||!portraitBytes(d.palette,768)||!Array.isArray(d.frames)||
    !Number.isInteger(record.count)||record.count<0||record.count>30||d.frames.length!==record.count)return false;
 for(const frame of d.frames)if(frame?.width!==180||frame.height!==175||!portraitBytes(frame.pixels,180*175))return false;
 return true;
}
export async function cachedOddballzPortrait(stem,generate,signal,indexedDB){
 if(signal?.aborted)return null;
 if(typeof stem!=='string'||!/^[A-Z0-9_]{1,8}$/.test(stem))return generate();
 let db;
 try{
  try{
   db=await openAssetDatabase(indexedDB??globalThis.indexedDB,ODDBALLZ_PORTRAIT_DATABASE,portraitStore,'Egg Info portraits');
   if(signal?.aborted)return null;
   const record=await assetTransaction(db,portraitStore,'portrait','readonly',(store,done)=>{
    const req=store.get(stem);req.onsuccess=()=>done(req.result);
   });
   if(signal?.aborted)return null;
   if(completePortrait(record))return record.display;
  }catch{db?.close();db=null;}
  if(signal?.aborted)return null;
  const display=await generate();
  if(signal?.aborted)return null;
  const record={count:display?.frames.length,display};
  if(!db||!completePortrait(record))return display;
  try{
   return await assetTransaction(db,portraitStore,'portrait','readwrite',(store,done)=>{
    const read=store.get(stem);
    read.onsuccess=()=>{
     if(signal?.aborted){done(null);return;}
     if(completePortrait(read.result)){done(read.result.display);return;}
     const keys=store.getAllKeys();
     keys.onsuccess=()=>{
      if(signal?.aborted){done(null);return;}
      // Up to thirteen installed and thirteen advertised stems. A custom
      // roster beyond this cache budget can still display every card.
      if(keys.result.includes(stem)||keys.result.length<26)store.put(record,stem);
      done(display);
     };
    };
   });
  }catch{return signal?.aborted?null:display;}
 }finally{db?.close();}
}
// An earlier build kept the eggs a player installed from prepared packs in this database, one 'base/<SHA-256>'
// row per served manifest listing the packs and one Blob per file. Every egg ships now and no start reads it, so it is
// deleted once every egg it names is shipped (shipped: the codes the served bundle hatches); a pack of another egg is
// left alone. Creature profiles were never in it (they are in ODDBALLZ_DATABASE, by tray slot and code). A browser
// without the database gets none: the upgrade of a missing one is aborted. True when the database was deleted.
export async function removeOddballzInstalledEggPacks(shipped,{indexedDB=globalThis.indexedDB}={}){
 if(!indexedDB)return false;
 const db=await new Promise(resolve=>{
  const request=indexedDB.open(ODDBALLZ_EGG_PACK_DATABASE);
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onsuccess=()=>resolve(request.result);
  request.onerror=event=>{event?.preventDefault?.();resolve(null);};
 });
 if(!db)return false;
 let codes;
 try{
  const rows=await assetTransaction(db,'packs','egg pack','readonly',(store,done)=>{
   const read=store.getAll();read.onsuccess=()=>done(read.result);
  });
  codes=rows.flatMap(row=>Array.isArray(row)?row.map(pack=>pack?.egg?.code):[]);
 }catch{return false;}
 finally{db.close();}
 const ships=new Set(shipped);
 if(!codes.every(code=>ships.has(code)))return false;
 return new Promise(resolve=>{
  const request=indexedDB.deleteDatabase(ODDBALLZ_EGG_PACK_DATABASE);
  request.onsuccess=()=>resolve(true);request.onerror=request.onblocked=()=>resolve(false);
 });
}

export async function listOddballzAutoPhotos({indexedDB=globalThis.indexedDB}={}){
 return readPhotoArchive(indexedDB,(store,done)=>{
  const keys=store.getAllKeys();
  keys.onsuccess=()=>done(keys.result.filter(photoName).sort((a,b)=>a.length-b.length||(a<b?-1:a>b?1:0)));
 });
}
export async function readOddballzAutoPhoto(name,{indexedDB=globalThis.indexedDB}={}){
 if(!photoName(name))throw TypeError('Invalid Oddballz photo name.');
 return readPhotoArchive(indexedDB,(store,done)=>{
  const read=store.get(name);read.onsuccess=()=>done(read.result??null);
 });
}

// Remove Oddballz databases and the game's prefixed cache and settings keys.
export async function resetOddballzStorage({storage,indexedDB=globalThis.indexedDB,cacheStorage=(()=>{try{return globalThis.caches??null;}catch{return null;}})()}){
 if(desktopProfiles()){
  const {removeDesktopOddballzProfiles}=await import('./desktop-profiles.js');
  await removeDesktopOddballzProfiles();
 }
 for(const name of [ODDBALLZ_DATABASE,ODDBALLZ_PHOTO_DATABASE,ODDBALLZ_GALLERY_DATABASE,ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_PORTRAIT_DATABASE,ODDBALLZ_LOCAL_FILES_DATABASE])await new Promise((resolve,reject)=>{
  const request=indexedDB.deleteDatabase(name);
  request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Oddballz storage is in use by another tab.'));
 });
 for(const name of await cacheStorage?.keys()??[])if(name.startsWith(ODDBALLZ_STORAGE_PREFIX))await cacheStorage.delete(name);
 await clearCustomLoadingScreenCache({caches:cacheStorage},'oddballz');
 const keys=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(ODDBALLZ_STORAGE_PREFIX))keys.push(key);}
 for(const key of keys)storage.removeItem(key);
}
