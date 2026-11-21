// Everything Oddballz keeps in a browser, by name (port addition). Oddballz and Petz 5 are served from one origin, so
// their data is told apart by name alone: every database, cache and settings key of Oddballz starts with "oddballz."
// and none of Petz 5's does (they start with "petz-"). Petz 5's reset and backup touch only names of their own
// (browser-game-reset.js, browser-player-backup.js), and the reset here touches only names with this prefix.
import {popBoxCapacity,popBoxImportBytes} from './pop-box-tunes.js';
import {completeOddballzLearnedBrain} from './brain.js';
import {OddballzEggVisitDateConflict,possibleOddballzVisitDate} from './egg-profile-import.js';
export const ODDBALLZ_STORAGE_PREFIX='oddballz.';
// The name of a cache or a settings key: "files.v1" -> "oddballz.files.v1".
export const oddballzStorageName=name=>{if(typeof name!=='string'||!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(name))throw TypeError('Invalid Oddballz storage name.');return ODDBALLZ_STORAGE_PREFIX+name;};
// Keep shared panel preferences under this game's prefix. Reading localStorage
// inside get/set also lets the panel handle a browser that denies access.
export function oddballzLocalPreferences(win){
 return {
  get:key=>win.localStorage.getItem(oddballzStorageName(key)),
  set:(key,value)=>win.localStorage.setItem(oddballzStorageName(key),value)
 };
}
// The same preferences as the storage a shared module asks for (the sound levels: shared/browser-sound-output.js).
// A browser that denies access keeps nothing: the choice then lasts for the visit.
export function oddballzPreferenceStorage(win){
 const kept=oddballzLocalPreferences(win);
 return {getItem:key=>{try{return kept.get(key);}catch{return null;}},setItem:(key,value)=>{try{kept.set(key,value);}catch{}}};
}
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
export async function openOddballzStorage({indexedDB=globalThis.indexedDB,onVersionChange}={}){
 if(!indexedDB)throw new DOMException('IndexedDB is unavailable.','NotSupportedError');
 const db=await new Promise((resolve,reject)=>{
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
 // commitNow: every request was issued by work itself, so the transaction is asked to commit at once instead of
 // after its requests' callbacks (a page that is leaving runs no later task).
 const run=(mode,work,commitNow=false)=>new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode);let request;
  tx.oncomplete=()=>resolve(request?.result);tx.onabort=()=>reject(tx.error??Error('Oddballz storage transaction aborted.'));tx.onerror=()=>{};
  try{request=work(tx.objectStore(STORE));if(commitNow)tx.commit?.();}catch(error){tx.abort();reject(error);}
 });
 // What this playpen last saw or successfully submitted, independently of
 // what other connections may have committed since. Never alias the live Cat.
 const seenIntegers=new Map(),brains=new Map(),coats=new Map(),paintLayouts=new Map();
 // Each slot's row as this connection last read or wrote it ('slider/<tray>/<slot>' to its values): what a write
 // made while the page leaves is merged into, since it cannot wait for a read.
 const slotRows=new Map();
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
 // immediate (a write made while the page leaves): the row is put by this call, merged into the row this connection
 // last read or wrote. A request's success handler is a later task, which a page being torn down never runs: a put
 // issued there is lost, and with it the visit's age. Rows another tab wrote to the same slot since are not seen.
 function mergeSlotRows(store,tray,slot,rows,checkpoint=false,acceptMerged,immediate=false){
  const id='slider/'+tray+'/'+slot;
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
   slotRows.set(id,merged);
   if(dirty)store.put({id,values:[...merged]});
  };
  if(immediate){merge(slotRows.get(id));return;}
  const read=store.get(id);
  read.onsuccess=()=>merge(read.result?.values);
 }
 return Object.freeze({
  // The version record says what wrote this database: the storage format and the milestone of the page.
  writeVersion:({milestone})=>run('readwrite',store=>store.put({id:VERSION_RECORD,format:ODDBALLZ_STORAGE_FORMAT,milestone})).then(()=>{}),
  readVersion:()=>run('readonly',store=>store.get(VERSION_RECORD)).then(record=>record??null),
  async readCreatureProfiles(){
   const records=await run('readonly',store=>store.getAll());
   const integers=new Map(),learned=new Map(),paint=new Map(),toyOptions=new Map();
   const profiles={integers,learned,paint,toyOptions};
   for(const row of records){
    if(row.id.startsWith('slider/')){
     const slot=row.id.slice(7);
     slotRows.set(row.id,new Map(row.values));
     for(const [id,value] of row.values)integers.set(slot+'/'+id,value);
    }else if(row.id.startsWith('brain/'))learned.set(row.id.slice(6),row.brain);
    else if(row.id.startsWith('paint/'))paint.set(row.id.slice(6),row.paint);
    else if(/^toy\/(?:1|40|43|46|47|48|50|58|68|96|10[0-8]|129|138)$/.test(row.id))toyOptions.set(Number(row.id.slice(4)),row.value);
    else if(row.id==='pop-box/imports')profiles.popBoxFiles=row.files;
    else if(row.id==='pop-box/excluded')profiles.excludedPopBoxTunes=row.names;
    else if(row.id.startsWith('egg-name/'))(profiles.eggNames??=new Map()).set(row.id.slice(9),row.text);
    else if(row.id.startsWith('egg-notes/'))(profiles.eggNotes??=new Map()).set(row.id.slice(10),row.text);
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
   },commitNow);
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
  async addPopBoxSong(filename,file,stockCount){
   let problem;
   // Check and append in the same readwrite transaction across open tabs.
   // IndexedDB copies Blob references when reading the catalogue.
   await run('readwrite',store=>{
    const id='pop-box/imports',read=store.get(id);
    read.onsuccess=()=>{
     const files=read.result?.files??new Map();
     if([...files.keys()].some(key=>key.toUpperCase()===filename.toUpperCase()))
      problem='A song with this name already exists.';
     else if(files.size+stockCount>=popBoxCapacity)problem='The Pop Box song list is full.';
     else if([...files.values()].reduce((total,blob)=>total+blob.size,file.size)>popBoxImportBytes)
      problem='The Pop Box can keep up to 64 MiB of imported songs.';
     else{files.set(filename,file);store.put({id,files});}
    };
   });
   if(problem)throw Error(problem);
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
   await run('readwrite',store=>{
    const saveName=()=>{if(name!==undefined)store.put({id:'egg-name/'+tray+'/'+slot,text:name});};
    if(!editsDate){
     if(changes.size)mergeSlotRows(store,tray,slot,changes);
     saveName();
     return;
    }
    // Check the latest committed slot inside the write transaction before
    // queuing either record. A peer can have changed the omitted date words.
    mergeSlotRows(store,tray,slot,changes,false,merged=>{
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
   await run('readwrite',store=>{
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
    for(const egg of newEggSlots){
     if(egg.tray===tray&&egg.slot===slot)changes.set(137,0);
     else mergeSlotRows(store,egg.tray,egg.slot,[[137,0]],false,undefined,immediate);
    }
    if(changes.size)mergeSlotRows(store,tray,slot,changes,true,undefined,immediate);
   },immediate);
   remember({tray,slot,values:changes,code,brain,paintStem,paint});
   for(const egg of newEggSlots)remember({...egg,values:[[137,0]]});
  },
  close:()=>db.close()});
}
export const ODDBALLZ_PHOTO_DATABASE=oddballzStorageName('photos.v1');
export const ODDBALLZ_GALLERY_DATABASE=oddballzStorageName('gallery.v1');
export const ODDBALLZ_EGG_PACK_DATABASE=oddballzStorageName('egg-packs.v1');
export const ODDBALLZ_PORTRAIT_DATABASE=oddballzStorageName('egg-info-portraits.v1');
const photoStore='photos';
const photoName=name=>typeof name==='string'&&/^oddz(0|[1-9]\d*)\.bmp$/.test(name);

// Photos and installed egg packs each open a separate database on demand.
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
export async function openOddballzEggPackStorage({indexedDB=globalThis.indexedDB}={}){
 const db=await openAssetDatabase(indexedDB,ODDBALLZ_EGG_PACK_DATABASE,'packs','egg packs');
 const run=(mode,work)=>assetTransaction(db,'packs','egg pack',mode,work);
 return Object.freeze({
  getEggPacks:base=>readPackRecord(run,'base/'+packDigest(base)).then(value=>value??[]),
  getEggPackBlob:sha=>readPackRecord(run,'blob/'+packDigest(sha)).then(value=>value??null),
  installEggPack:(base,pack,blobs,expectedCodes)=>installEggPack(run,base,pack,blobs,expectedCodes),
  close:()=>db.close(),
 });
}
function packDigest(value){
 if(typeof value!=='string'||!/^[0-9a-f]{64}$/.test(value))throw TypeError('Invalid Oddballz egg pack SHA-256.');
 return value;
}
function readPackRecord(run,key){
 return run('readonly',(store,done)=>{
  const request=store.get(key);request.onsuccess=()=>done(request.result);
 });
}
// Pack parsing, descriptor verification and hashing happen before this call.
// Blob/File references keep large payloads out of the manifest and profile scans.
async function installEggPack(run,base,pack,blobs,expectedCodes){
 const key='base/'+packDigest(base),manifest=structuredClone(pack),code=manifest?.egg?.code;
 if(manifest?.format!=='oddballz-egg-pack-v1'||manifest.baseManifestSha256!==base||typeof code!=='string'||!/^[A-Z]{2}$/.test(code))
  throw TypeError('Invalid Oddballz egg pack identity.');
 const payloads=new Map(blobs),expected=expectedCodes===undefined?null:new Set(expectedCodes);
 for(const [sha,blob] of payloads){
  packDigest(sha);
  if(!(blob instanceof Blob)||!blob.size)throw TypeError('Missing Oddballz egg pack blob.');
 }
 await run('readwrite',(store,_done,abort)=>{
  const read=store.get(key);
  read.onsuccess=()=>{
   try{
    const packs=read.result??[];
    if(expected&&(expected.size!==packs.length||packs.some(p=>!expected.has(p.egg.code))))
     throw Object.assign(Error('Installed Oddballz egg packs changed in another tab.'),{code:'oddballz-egg-roster-changed'});
    if(packs.some(p=>p.egg.code===code))throw Error('Oddballz egg pack is already installed.');
    for(const [sha,blob] of payloads)store.put(blob,'blob/'+sha);
    store.put([...packs,manifest],key);
   }catch(error){abort(error);}
  };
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
 for(const name of [ODDBALLZ_DATABASE,ODDBALLZ_PHOTO_DATABASE,ODDBALLZ_GALLERY_DATABASE,ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_PORTRAIT_DATABASE])await new Promise((resolve,reject)=>{
  const request=indexedDB.deleteDatabase(name);
  request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Oddballz storage is in use by another tab.'));
 });
 for(const name of await cacheStorage?.keys()??[])if(name.startsWith(ODDBALLZ_STORAGE_PREFIX))await cacheStorage.delete(name);
 const keys=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(ODDBALLZ_STORAGE_PREFIX))keys.push(key);}
 for(const key of keys)storage.removeItem(key);
}
