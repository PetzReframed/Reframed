// File > Local Files... (port addition, command 61403): a small file explorer inside the game area for content
// files the player owns. Left, the content folders; right, the files of the chosen folder: the player's own, the
// game's own, and the game's own that one of the player's replaces. Upload... and files dropped on the window are
// each identified by their bytes (browser-local-files-types.js), checked, and put in the folder of their kind: the
// player never picks a folder. What happened to each file is listed; a file the game cannot use is refused with a
// sentence. The player's files can be downloaded, renamed and deleted; the game's cannot, but a file of the same
// name may take one's place after a warning, and deleting it brings the game's file back.
// Keys, with a file chosen: Up, Down, Home and End move, Delete deletes, F2 renames, Enter downloads; Escape leaves
// a question, then the window. Questions (delete, replace) and the rename box stay in this window.
// Every row begins with a check box column. In the Skinz folder it is the Case's skin, a single choice: the skin the
// Case wears is ticked (the player's, a built-in skin, or an enabled mod pack's, listed read-only), and
// ticking another (its box, Space or a double click) asks the running game to run the original's
// Select Skinz command with that file as its answer (game().skin, browser-native-application.js). The ticked skin
// cannot be unticked: another is ticked instead. skinUse carries the deployment's restriction of Select Skinz:
// hidden removes the choice, allowed() false refuses it.
// In a folder whose content can be switched (Music) the box says whether the game offers the file: everything starts
// ticked; unticking (the box or Space) greys the row and the running game no longer finds the file, the
// game's own included. Nothing is deleted; the choice is one settings key (browser-local-files-store.js). A file the
// game needs stays ticked and a line says why. switches carries the deployment's key for this (hidden, allowed()).
// In a folder whose boxes switch off an offer (Playscenes) nothing leaves any folder: the running game stops
// offering the content where the player would choose it anew (Go To), at once, and whatever is already in the game
// keeps working. The game refuses a box while it uses the content, with its reason (game().switch,
// native-content-switch.js).
// Hosts, the last folder, lists the hosts that visit the game's rooms, each by its room and breed with its LnZ resource
// as the tooltip. Its boxes switch off the offer of a visit: an unticked host is not made by its room. No file is a host.
// In the other folders the column is empty.
// The window keeps one size whatever is chosen or shown: the lists, the note (as tall as the longest note of any
// folder), the status lines and the list of what happened to added files have fixed heights and scroll inside, the
// restart notice shares the first line's place, and a question or the rename box lies over the top of the lists.
// Every row is one line: a name too long for its column is cut with an ellipsis and shown whole as the row's tooltip.
// The file runtime and native catalogs apply changes while the game runs.
// Reload game remains available for a manual restart. The window performs
// it after the game's own save and close, and the window then opens again as it was.
// Playscenes (made in the Playscene Editor) are the exception: their files are the running game's own playscene
// store, so the game adds, renames, replaces and deletes them (game().playscene, native-playscene-files.js). An added
// playscene is in Go To > Custom Scenes at once; the game refuses a change to one that is in use, with its reason.
// Breeds: Catz and Breeds: Dogz take breed files, and Palettes the colour palettes such breeds name. The breed loader's
// own inspection accepts or refuses each (its two modules are fetched when such a file is first met); two added
// breeds may not share a breed number or a listed name. The files are kept here like songs and are handed to the
// breed loader on import and when the game starts. A row shows its state: not loaded (choosing the row says why, in the loader's words), and for a breed that names a palette whether
// that palette is here. Deleting a breed one of the player's pets is of says first that the pet is not lost.
// Petz, the first folder, holds the player's pets: their saved files in Adopted Petz (the game's pet storage), one row
// each by the pet's name and breed, its file name as the tooltip, where it is in the Where column (game().pets,
// browser-local-files-pets.js). Upload... and a drop are the one way in: a pet file is identified by its bytes and read
// whole by a strict reader (browser-local-pet-files.js), then imported by File > Import From's import for the game it
// names: a Petz 5 pet by the page's own (pets.importPetz5), any other by the
// game's own command with the file already chosen (no dialog 168), whose dialogs after the file choice (Put Petz Away,
// the owner's name, the confirmation, Please wait, the game's error messages) are the original's and lie over this
// window. Petz 3 and Petz 4 pets cannot be told apart and both go to the Petz 3 importer, which takes either. A Dogz
// 1.0 dog is its dogz.ini and saved.lnz, added together (Dogz.exe may come with them); one without the other is
// refused, as is a file that looks like a pet whose game cannot be told or whose reader refuses it. Each line says
// which game a file was recognised as and whether it was imported.
// pets.hidden(version) and allowed(version) carry the deployment's restriction of that Import From row. Delete is the
// removal Cheat Options' Delete pet... had (the pet leaves the game, its file is deleted), asked here with that
// warning, refused with the game's reason (a mother caring for a newborn, a game window open), under that former
// button's key (pets.deletion). Download gives the pet's saved file. A pet keeps the name inside its file, so there
// is no rename. Pet switches update the live roster.
// Voice Commands Engine, below the folders, is no folder of the game's: its one row is the speech engine this browser
// downloaded for Options > Voice Commands... and keeps (browser-voice-engine-store.js), with its size and whether it is
// downloaded, partly downloaded or not. Delete (the button or the key, with the window's question) removes it and
// frees the space; Voice Commands is turned off first (voiceEngine.remove), since left on it would download the engine
// again at the next start. Nothing can be added, renamed or downloaded there, and its size is said after the usage
// line's own (it is not one of the player's files and not in a backup).
// Below the usage line, the storage summary says what this browser keeps of the site (createBrowserStorageSummary,
// browser-saved-data.js):
// what the game measured of the player's files, the browser's own estimate for the whole site, and whether the
// browser keeps the site's data, with a button that asks it again; where storage is unavailable, private, out of room
// (the browser refused a write) or nearly full, one sentence says to keep a copy with File > Backup.... The desktop
// games keep their files on disk and have no summary.
// File names are untrusted text: they are only ever set as text. Nothing is sent anywhere.
// Drawn as the other port panels (browser-classic-dialog-style.js); the phone layout reflows it through
// data-browser-options (browser-mobile-layout.js).
import {createRecycleBin} from './browser-recycle-bin.js';
import {openCaseTextColorPicker} from './browser-case-text-color-picker.js';
import {identifyLocalPetFile} from './browser-local-pet-files.js';
import {PETZ_SPECIES,PETZ_HOSTED_SPECIES} from './species.js';
import {browserCheatConfirm} from './browser-cheat-confirm.js';
import {browserCheatControlKey} from './browser-cheat-options.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {createFileManagerFolders,folderSwitchAction} from '../shared/browser-file-manager-folders.js';
import {createLocalFilesWindow,LOCAL_FILES_RESULTS_KEPT,localFilesSize} from '../shared/browser-local-files-window.js';
import {createBrowserStorageSummary} from './browser-saved-data.js';
import {editorFileCategory,editorFileType,LOCAL_FILE_FOLDERS,LOCAL_FILE_KINDS,LOCAL_FILE_LIMITS,localFileLimits,LocalFileError,identifyLocalFile,localFileName,localFileFolder,localFileOffKey,localFileKept,localFilesOff,loadLocalBreedTools,localFileNeedsBreedTools,preparePetFolders} from './browser-local-files-types.js';
import {openBrowserLocalFilesStore,setBrowserLocalFilesActive,setBrowserLocalBreedsActive,localFileKey,readBrowserLocalFilesOff,writeBrowserLocalFilesOff} from './browser-local-files-store.js';
import {readBrowserExportTarget,createBrowserExportTargetSelect,createBrowserExportForceCheck,exportTargetFile,exportTargetNeededModule,ExportTargetError} from './browser-export-target.js';
import {LOADING_SCREEN_DEFAULT_NAME,LOADING_SCREEN_FOLDER,PETZ_LOADING_PICTURE_KEY,cacheCustomLoadingScreen,clearCustomLoadingScreenCache,isJxlCandidate,isPngBytes,prepareLoadingScreenUpload,readBundledLoadingScreenBmp,readSelectedLoadingScreen,writeSelectedLoadingScreen} from '../shared/browser-loading-picture.js';
const MiB=1024*1024,RESULTS_KEPT=LOCAL_FILES_RESULTS_KEPT,VOICE='voice',EDITOR='editor',RECYCLE='recycle';
// Where the game keeps the pig and the bunny while each is off (native-pigs-bunnies.js): the window lists them in
// Breeds: Pigz and Breeds: Bunnyz all the same, and not in these folders; and the animal whose choice the box is.
const PIG_BUNNY_OFF=Object.freeze(Object.fromEntries(PETZ_HOSTED_SPECIES.map(s=>[s.key,[s.host,s.original.toLowerCase(),s.animal]])));
// The place Reload game left (the folder, the chosen row, where both lists were scrolled, the lines about the files added
// last), read back after the reload: it is checked and bounded like anything that crossed one.
function reopenedPlace(value){
 if(!value||typeof value!=='object')return null;
 const number=n=>Number.isFinite(n)?Math.max(0,Math.min(100000,Math.round(n))):0,text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const results=(Array.isArray(value.results)?value.results:[]).slice(-RESULTS_KEPT).filter(r=>r&&typeof r==='object'&&typeof r.kind==='string'&&typeof r.text==='string').map(r=>({kind:text(r.kind,20),name:text(r.name,300),text:text(r.text,600),...(typeof r.code==='string'?{code:text(r.code,80)}:{}),...(localFileFolder(r.folder)?{folder:r.folder}:{}),...(typeof r.ready==='boolean'?{ready:r.ready}:{})}));
 return{...(typeof value.subfolder==='string'&&value.subfolder.length<=128?{subfolder:value.subfolder}:{}),folder:localFileFolder(value.folder)||[VOICE,EDITOR,RECYCLE,'breeds'].includes(value.folder)?value.folder:LOCAL_FILE_FOLDERS[0].id,chosen:typeof value.chosen==='string'&&value.chosen.length<=600?value.chosen:null,list:number(value.list),folders:number(value.folders),results};
}
// The codes with a sentence of their own (localFiles.refused.<code>); any other code reads as "could not be stored".
export const BROWSER_LOCAL_FILE_REFUSALS=new Set(['folder-count','folder-quota','sound-size','sound-list','sound-list-name','sound-list-root','sound-list-count','sound-list-duplicate','sound-list-size','too-large','empty','unreadable','skin-size','skin-format','splash-size','splash-format','texture-format','png-unreadable','wave-damaged','wave-compressed','wave-channels','wave-bits','wave-rate','wave-empty','wave-long','wave-large','item','item-id','playscene-unsupported','playscene-damaged','playscene-picture','playscene-sound','scene-original','scene-current','scene-editing','scene-toys','busy','game-unavailable','pet','program','archive','mod-pack','unknown','exists','file-changed','original-name','missing','store-count','store-quota','store-count-over','store-over','browser-quota','store','skin-refused','skin-not-allowed','switch-not-allowed','pigs-not-allowed','off-pig-pet','off-bunny-pet','off-horse-pet','horsez-reframed-only','off-scene-current','off-scene-editing','off-scene-toys','off-toy-out','off-clothes-worn','off-breed-pet','off-breed-last','off-other','breed-tools','pet-damaged','pet-unknown','pet-exists','pet-adopted','pet-store','pet-waiting','pet-not-loaded','pet-window','pet-newborn','pet-mother','pet-put-away','pet-delete-failed','pet-action-not-allowed','pet-delete-not-allowed','import-not-allowed','dogz-companion','dogz-one','petz4-kind','petz4-breed','petz4-dressed','petz4-litter','petz4-newborn','petz4-unreadable','petz4-template','petz5-hosted','petz5-template']);
// The sentence for a refusal. Its code travels beside it for the checks (data-code).
export function browserLocalFileRefusal(error,t){
 const code=error instanceof LocalFileError||typeof error?.code==='string'?error.code:'other',detail=String(error?.detail??'').slice(0,80);
 if(code==='name')return t('localFiles.refused.name.'+(['empty','length','characters','reserved','playscene','playscene-length'].includes(detail)?detail:'characters'));
 // A breed or palette file is refused by the breed loader's inspection, with its sentence (customBreeds.refused.<code>).
 // A pet file that fails its game's reader names that game (browser-local-pet-files.js: error.version).
 if(code==='pet-damaged')return t('localFiles.refused.pet-damaged',{game:t('localFiles.version.'+(error?.version==='petz3'?'petz34':['petz5','petz2','catz1','dogz1'].includes(error?.version)?error.version:'pet')),detail});
 if(code.startsWith('breed:'))return t('customBreeds.refused.'+code.slice(6),{detail});
 if(code==='playscene-unsupported')return t('localFiles.refused.playscene-unsupported',{detail:t('localFiles.folder.area')});
 return t('localFiles.refused.'+(BROWSER_LOCAL_FILE_REFUSALS.has(code)?code:'other'),{detail});
}
// game(): the running game's side ({snapshot, sync}, browser-local-files-runtime.js) or null. storage: where the
// start-up key lives. restart(place): save, close, start again; place is what the window shows, for open(place) once
// the game is back. download({name,bytes}). pets: the Petz folder's page side ({hidden(version), allowed(version),
// importPetz5(file, pet) answering {ok, code}, waiting(): the Petz 5 pets imported since the start, deletion:
// {hidden, allowed()}}), null for none. pigsBunnies: whether the pig and whether the
// bunny are adoptable ({on(animal), set(animal, value), hidden, allowed()}, animal 'pig' or 'bunny'; read when the game
// starts): the box of the one row of Breeds: Pigz and of Breeds: Bunnyz, each its own; hidden, the rows have no box.
// configuration: the page's deployment settings, whose Local Files total and number of files bound the store and give
// the usage line its limit (localFileLimits). running(): whether a game runs (the window also opens before Run and after
// Close, from the page's File menu): without one the window works on the store alone, says so, and Reload game waits.
// voiceEngine: the Voice Commands Engine row ({usage() answering {files, bytes, complete}, on(): whether Voice Commands
// is on, remove(): turns it off and deletes the engine, answering what was kept}), null for no such row.
// editor: the desktop draft store and its installed file index. Only the desktop editor can open these entries.
// capabilities: browser-capabilities.js's object, whose storageKind tells the storage summary a private storage.
// The window itself (its frame, lists, buttons, questions, keys and layout) is ../shared/browser-local-files-window.js,
// the one Oddballz opens too; what follows is Petz 5's part of it, handed over as that window's session.
export function createBrowserLocalFilesPanel({container,game=()=>null,running=()=>true,storage=null,configuration=null,openStore=()=>openBrowserLocalFilesStore({configuration}),restart=null,download=null,pets=null,hexAllowed=()=>true,skinUse=null,caseButtonColors=null,switches=null,pigsBunnies=null,voiceEngine=null,editor=null,bin=createRecycleBin('files'),capabilities=container?.ownerDocument?.defaultView?.petzBrowserCapabilities??null,i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument)throw TypeError('File Manager requires a DOM container.');
 const {t}=i18n,limits=localFileLimits(configuration);
 let storageSummary=null; //the open window's storage summary (createBrowserStorageSummary), which its session tells what it lists
 // "Ignore errors" stands under the game a download is made for, at the toolbar's right end; it is greyed unless
 // that game is Petz 4: a download for Reframed or for the original Petz 5 is the file as this game holds it, never
 // refused for its form.
 const ignore={box:null},greyed=()=>{if(ignore.box)ignore.box.disabled=readBrowserExportTarget(storage)!=='petz4';};
 // The desktop editor uses the same accepts values to group drafts, across all build targets.
 const folders=[...LOCAL_FILE_FOLDERS];
 folders.splice(folders.findIndex(f=>f.parent==='breeds'),0,{id:'breeds',unsupported:'breeds',fixed:true});
 const categories=folders.map(folder=>editor&&(folder.accepts||folder.editorKind)
  ?{...folder,link:{to:EDITOR,matches:entry=>editorFileCategory(entry.editor.kind)===folder.id}}:folder);
 const listed=[...categories,...(editor?[{id:EDITOR,unsupported:EDITOR,uploads:false,linkedOnly:true}]:[]),...(voiceEngine?[Object.freeze({id:VOICE,unsupported:VOICE})]:[]),
  {id:RECYCLE,unsupported:RECYCLE,fixed:true,uploads:false}];
 function openEditor(entry,run){
  return run(async()=>{
   if(!editor.allowed())return t('localFiles.editor.start');
   try{await editor.open(entry.editor);}
   catch(reason){try{onError(reason);}catch{}return t('localFiles.editor.failedOpen',{name:entry.name});}
  });
 }
 const session=({p,node,size,megabytes,alive,chosen,run,refuse,message,result,refusedLine,render,focusList,ask,status,progress,view})=>{
  Object.assign(p,{game:null,gameFailed:false,voice:null,off:new Set()});const summary=storageSummary;
  const petsFolder=folder=>localFileFolder(folder)?.pets===true,external=folder=>localFileFolder(folder)?.external===true,prepared=folder=>localFileFolder(folder)?.prepared===true,offered=folder=>localFileFolder(folder)?.offer===true,pigsFolder=folder=>typeof localFileFolder(folder)?.pigsBunnies==='string',switchable=folder=>pigsFolder(folder)?Boolean(pigsBunnies)&&pigsBunnies.hidden!==true:(localFileFolder(folder)?.switch===true||offered(folder))&&switches?.hidden!==true;
  // A playscene change is the running game's to make; its refusal comes back as a code.
  async function scene(action,request){const owner=game();if(typeof owner?.playscene!=='function')throw new LocalFileError('game-unavailable');const made=await owner.playscene(action,request);if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other',made?.detail??'');return made;}
  // A content ID changes on replacement. Never infer a game's version from
  // the displayed name, which can be identical in two releases.
  const identities=new Map();
  function itemDescription({source,id,behavior},fallback,ending=''){
   return source+' · ID '+id+(behavior?t('localFiles.note.itemBehavior',{toy:behavior}):'')+
    (fallback?.length?'.'+t('localFiles.note.itemFallback'):ending);
  }
  async function itemIdentities(rows){
   const keys=new Set();
   for(const row of rows){
    if(!localFileFolder(row.folder)?.item)continue;
    keys.add(row.key);
    if(identities.get(row.key)?.digest===row.id)continue;
    const mounted=p.game?.mounted?.find(file=>file.key===row.key&&file.id===row.id&&file.source);
    if(mounted)identities.set(row.key,{digest:row.id,source:mounted.source,id:mounted.itemId,behavior:mounted.behavior,fallback:mounted.fallback});
    else{
     identities.delete(row.key);
     try{
      const file=await p.store.read(row.key);
      if(!file||file.id!==row.id)continue;
      const {source,id,behavior}=(await loadLocalBreedTools()).items.inspectItemFile(file.name,file.bytes,true);
      identities.set(row.key,{digest:row.id,source,id,behavior});
     }catch{} // A failed file must still be listed for removal.
    }
   }
   for(const key of identities.keys())if(!keys.has(key))identities.delete(key);
  }
  const held=()=>[...(p.game?.mounted??[]),...(p.game?.playscenes??[])];
  const versionText=version=>t('localFiles.version.'+version),petLabel=pet=>pet.breed?t('localFiles.pet.name',{name:pet.name,breed:pet.breed}):pet.name,importable=version=>pets?.hidden?.(version)!==true&&pets?.allowed?.(version)!==false;
  // Petz: the game's pet files (game().pets), then the Petz 5 pets imported since the start, which it takes at the next.
  function petEntries(folder){
   if(folder==='returned'||folder==='runaway')return (p.game?.[folder]??[]).map(r=>({id:folder+':'+r.file.toLowerCase(),key:folder+':'+r.file,path:localFileFolder(folder).path+'\\'+r.file,file:r.file,name:r.file,kind:r.kind,size:r.size,status:folder}));
   const base=localFileFolder('petz').path,rows=(p.game?.pets??[]).map(r=>({id:'pet:'+r.file.toLowerCase(),key:'pet:'+r.file,path:base+'\\'+r.file,file:r.file,name:r.name,label:petLabel(r),kind:r.kind,size:r.size,status:r.place??'unloaded',pet:r,failed:null,waiting:false,current:false}));
   for(const w of pets?.waiting?.()??[])if(!rows.some(r=>r.file.toLowerCase()===w.file.toLowerCase()))rows.push({id:'pet:'+w.file.toLowerCase(),key:null,path:base+'\\'+w.file,file:w.file,name:w.name,label:petLabel(w),kind:w.kind,size:w.size,status:'imported',pet:null,failed:null,waiting:true,current:false});
   for(const row of rows){
    row.off=switchable('petz')&&p.off.has(localFileOffKey('petz',row.file));
    const disabled=row.pet?.disabled===true;
    row.waiting||=row.off!==disabled;
    if(row.off)row.status='disabled';
    else if(disabled)row.status='enabled';
   }
   return rows.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  // Voice Commands Engine: the one row of what this browser keeps of it. It has a key, and so can be deleted, while
  // something is kept.
  function voiceEntries(){const bytes=p.voice?.bytes??0;return[{id:'voice:engine',key:bytes>0?'voice:engine':null,path:'',name:t('localFiles.voice.name'),size:bytes,status:bytes>0?p.voice.complete?'voice.kept':'voice.partial':'voice.none',failed:null,waiting:false,current:false}];}
  // Preserve the original module IDs in saved assignments and reload destinations.
  // Only the displayed path follows the species folders used by File Manager.
  let recordings=null,openedPack=null;
  // Cache only the most recently opened set for previews.
  function packedClips(row,inside){
   if(openedPack?.id===row.id&&openedPack.inside===inside)return openedPack.rows;
   const pack=openedPack={id:row.id,inside,rows:[]};
   void (async()=>{
    try{
     const {readBrowserPetSoundFolder}=await import('./browser-pet-sounds.js');
     if(!alive()||pack!==openedPack)return;
     const file=await p.store.read(row.key);
     const clips=readBrowserPetSoundFolder(file.bytes);
     pack.rows=clips.map(({name,bytes})=>({
      name,size:bytes.length,id:inside+'/'+name,key:null,status:'own',inside,preview:()=>bytes
     }));
     if(clips.list){
      const {name,body}=clips.list;
      pack.rows.unshift({name,size:body.length,id:inside+'/'+name,key:null,status:'own',inside,readList:()=>new TextDecoder().decode(body)});
     }
     if(alive()&&p.subfolder===inside&&pack===openedPack)render();
    }catch(error){if(alive()&&p.subfolder===inside&&pack===openedPack)refuse(error);}
   })();
   return pack.rows;
  }
  function previewButton(entry){
   const button=node('button');button.type='button';button.className='nd-push';
   button.dataset.soundPreview=entry.name;
   Object.assign(button.style,{flex:'none',width:'22px',minWidth:'0',minHeight:'18px',padding:'0',fontSize:'11px',margin:'0'});
   function show(playing){
    button.textContent=playing?'\u25a0':'\u25b6';
    button.title=t(playing?'localFiles.sounds.stop':'localFiles.sounds.preview',{name:entry.name});
    button.setAttribute('aria-label',button.title);
   }
   let current;
   show(false);
   button.addEventListener('click',async()=>{
    if(!alive()||p.busy)return;
    if(current){current();return;}
    p.stopPreview?.();
    let audio;
    function stop(){
     if(p.stopPreview!==stop)return;
     current=p.stopPreview=null;show(false);
     void audio?.close();
    }
    current=p.stopPreview=stop;show(true);
    try{
     // Open on the user gesture, before waiting for the worker's recording.
     audio=new view.AudioContext();
     const [bytes]=await Promise.all([entry.preview(),audio.resume()]);
     if(p.stopPreview!==stop)return;
     const buffer=await audio.decodeAudioData(bytes.slice().buffer);
     if(p.stopPreview!==stop)return;
     const source=audio.createBufferSource();
     source.buffer=buffer;source.connect(audio.destination);
     source.onended=stop;source.start();
    }catch{
     if(p.stopPreview===stop){stop();message(t('localFiles.sounds.failed',{name:entry.name}));}
    }
   });
   return button;
  }
  function soundFolders(ids){
   const groups=new Map(PETZ_SPECIES.map(s=>[s.folder,[]]));
   for(const id of ids){
    if(!id.startsWith('game:'))continue;
    const [host,file]=id.slice(5).split('/');
    const species=PETZ_HOSTED_SPECIES.find(s=>s.original===file)?.folder??host;
    groups.get(species).push({id,name:file.slice(0,-4)});
   }
   return groups;
  }
  function baseFolders(id){
   if(localFileFolder(id)?.hosts){
    const hosts=p.game?.folders.find(f=>f.id===id)?.originals??[];
    const rooms=new Set(hosts.map(host=>host.room));
    return [...rooms].map(room=>({id:'base/'+room,parent:'base',name:t('hosts.room.'+room)}));
   }
   if(id!=='sounds'||!recordings)return [];
   const folders=[];
   for(const [species,breeds] of soundFolders(recordings.map(bank=>bank.id))){
    if(!breeds.length)continue;
    const parent='base/'+species;
    folders.push({id:parent,parent:'base',name:species});
    for(const {id,name} of breeds)folders.push({id:'base/'+id.slice(5),parent,name});
   }
   return folders;
  }
  function entries(id){
   if(id==='breeds')return [];
   if(id==='sounds'&&p.folder===id&&p.subfolder.startsWith('base/')){
    const bank=recordings?.find(bank=>'base/'+bank.id.slice(5)===p.subfolder);
    if(bank){
     const rows=bank.clips.map(({name,size})=>({name,size,id:bank.id+'/'+name,key:null,status:'original',baseFolder:p.subfolder,preview:()=>game()?.previewSound(bank.id,name)}));
     if(bank.list)rows.unshift({...bank.list,id:bank.id+'/'+bank.list.name,key:null,status:'original',baseFolder:p.subfolder,readList:()=>game().previewSound(bank.id,bank.list.name)});
     return rows;
    }
   }
   if(id===RECYCLE)return recycled;
   if(id===EDITOR)return editorRows;
   if(id===VOICE)return voiceEntries();
   if(petsFolder(id))return petEntries(id);
   if(id===LOADING_SCREEN_FOLDER){
    const base=localFileFolder(id).path,chosenSplash=readSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY);
    const own=p.rows.filter(r=>r.folder===id).map(r=>({id:'own:'+r.key,key:r.key,path:base+'\\'+r.name,name:r.name,size:r.size,status:'own',failed:null,waiting:false,current:chosenSplash!==null&&r.name.toLowerCase()===chosenSplash.toLowerCase()}));
    const hasCustomCurrent=own.some(e=>e.current);
    const builtIn={id:'game:default.bmp',key:'default:splash',path:base+'\\'+LOADING_SCREEN_DEFAULT_NAME,name:LOADING_SCREEN_DEFAULT_NAME,size:0,status:'original',defaultSplash:true,failed:null,waiting:false,current:!hasCustomCurrent};
    return[...own,builtIn].sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
   }
   const base=localFileFolder(id).path,skins=id==='skinz'?p.game?.skins??null:null,plain=path=>String(path??'').toLowerCase().replace(/^c:\\petz(?=\\)/,''),current=skins?.current?plain(skins.current):null,listed=[...(p.game?.folders.find(f=>f.id===id)?.originals??[])];
   // A hidden stock breed stays in its engine folder until the species is enabled.
   const pig=localFileFolder(id).pigsBunnies;
   let adoptable=null;
   if(pig){
    const [from,other,animal]=PIG_BUNNY_OFF[id],here=listed.some(o=>o.name.toLowerCase()===pig.toLowerCase());
    const there=p.game?.folders.find(f=>f.id===from)?.originals.find(o=>o.name.toLowerCase()===other);
    if(!here&&there)listed.push({...there,name:pig});
    const on=pigsBunnies?.on?.(animal)===true;
    adoptable={off:Boolean(pigsBunnies)&&!on,waiting:Boolean(pigsBunnies)&&on!==(p.game?.adoptable?.[animal]??here)};
   }
   // Hosts: the room hosts as the game lists them (its order of rooms), each by its room and breed; its LnZ resource is
   // the name its box is kept by. A box applies at once, so nothing waits.
   if(localFileFolder(id).hosts===true)return listed.map(o=>({id:'game:'+o.name.toLowerCase(),key:null,path:base+'\\'+o.name,name:o.name,baseFolder:'base/'+o.room,label:o.breed,size:0,status:'host',failed:null,off:switchable(id)&&p.off.has(localFileOffKey(id,o.name)),waiting:false,current:false}));
   const away=Object.values(PIG_BUNNY_OFF).find(([folder])=>folder===id)?.[1]; //the pig or the bunny, listed in its own folder
   const originals=listed.filter(o=>!/^mod_[0-9a-f]{64}\./i.test(o.name)&&o.name.toLowerCase()!==away),mounted=new Map(held().map(m=>[m.key,m.id])),failed=p.game?.failed??[];
   const turned=switchable(id),now=offered(id),gone=new Set((p.game?.hidden??[]).filter(h=>h.folder===id).map(h=>h.name.toLowerCase())),unticked=name=>turned&&p.off.has(localFileOffKey(id,name))&&localFileKept(id,name)===null; //a stored list may name a file the game keeps on: it is shown as it is used, ticked
   const told=prepared(id)?p.game?.breeds??null:null,breedOf=name=>{if(!told)return null;const same=row=>String(row.fileName).toLowerCase()===name.toLowerCase(),refused=told.failed.find(same),taken=told.mounted.find(same);return refused?{failed:refused}:taken?{mounted:taken}:null;};
   const own=p.rows.filter(r=>r.folder===id).map(r=>{const left=failed.find(f=>f.folder===id&&f.name===r.name);if(unticked(r.name))return{id:'own:'+r.key,key:r.key,path:base+'\\'+r.name,name:r.name,size:r.size,status:originals.some(o=>o.name.toLowerCase()===r.name.toLowerCase())?'replaced':'own',failed:left?.code??null,off:true,waiting:!now&&!left&&Boolean(p.game)&&mounted.has(r.key)};return{id:'own:'+r.key,key:r.key,path:base+'\\'+r.name,name:r.name,size:r.size,status:originals.some(o=>o.name.toLowerCase()===r.name.toLowerCase())?'replaced':'own',failed:left?.code??null,waiting:!left&&Boolean(p.game)&&mounted.get(r.key)!==r.id,breed:breedOf(r.name)};});
   const taken=new Set(own.map(o=>o.name.toLowerCase())),rest=originals.filter(o=>!taken.has(o.name.toLowerCase())).map(o=>({id:'game:'+o.name.toLowerCase(),key:null,path:base+'\\'+o.name,name:o.name,size:o.size,status:'original',failed:null,off:unticked(o.name),waiting:turned&&!now&&Boolean(p.game)&&unticked(o.name)!==gone.has(o.name.toLowerCase())}));
   // A skin of an enabled mod pack: its file in Skinz, under the name the pack gives it.
   const packs=(skins?.mods??[]).map(m=>({id:'mod:'+m.path.toLowerCase(),key:null,path:m.path,name:m.label,size:listed.find(o=>m.path.toLowerCase().endsWith('\\'+o.name.toLowerCase()))?.size??0,status:'mod',failed:null,waiting:false}));
   const all=[...own,...rest,...packs];
   if(adoptable){
    const row=all.find(r=>r.name.toLowerCase()===pig.toLowerCase());
    if(row){row.off=adoptable.off;row.waiting||=adoptable.waiting;}
   }
   if(localFileFolder(id).item)for(const row of own)row.item=identities.get(row.key);
   if(id==='sounds')for(const entry of own){
    entry.collection='pack/'+entry.key;
    entry.label=entry.name.replace(/\.pzsound$/i,'');
    if(p.folder===id&&p.subfolder===entry.collection)all.push(...packedClips(p.rows.find(row=>row.key===entry.key),entry.collection));
   }
   // A skin chosen with the former picker lives outside Skinz (C:\\Uploads): it is listed while the Case wears it.
   if(current!==null&&!all.some(e=>plain(e.path)===current))all.push({id:'worn:'+current,key:null,path:skins.current,name:skins.current.slice(skins.current.lastIndexOf('\\')+1),size:0,status:'worn',failed:null,waiting:false});
   return all.map(e=>({...e,current:current!==null&&plain(e.path)===current})).sort((a,b)=>Boolean(b.readList)-Boolean(a.readList)||a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  const original=(folder,name)=>folder===LOADING_SCREEN_FOLDER?name.toLowerCase()===LOADING_SCREEN_DEFAULT_NAME.toLowerCase():localFileFolder(folder)?.pigsBunnies?.toLowerCase()===name.toLowerCase()||
   (p.game?.folders.find(f=>f.id===folder)?.originals??[]).some(o=>o.name.toLowerCase()===name.toLowerCase());
  // The store differs from what this game took at its start (a file left out at the start is not a pending change).
  const pending=()=>Boolean(p.game)&&(LOCAL_FILE_FOLDERS.some(f=>entries(f.id).some(e=>e.waiting))||p.game.mounted.some(m=>!p.rows.some(r=>r.key===m.key)));
  const skinChoice=skinUse?.hidden!==true,petDeletion=()=>Boolean(pets?.deletion)&&pets.deletion.hidden!==true&&pets.deletion.allowed?.()!==false;
  // A pet inherits each setting separately. The empty palette name explicitly chooses the game colors.
  let hex=null;
  function soundChoice(box,group,key){
   const settings=p.game?.petSounds;
   if(!key||!settings?.folders.length||!game()?.setPetSounds)return;
   const line=node('label'),select=node('select');
   Object.assign(line.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',alignItems:'center',gap:'6px',margin:'3px 0'});
   select.className='nd-combo';select.style.minWidth='0';select.dataset.soundFolder=group;
   const option=(value,text)=>{const item=node('option',text);item.value=value;select.append(item);};
   option('',t(group==='pets'?'localFiles.sounds.inherit':'localFiles.sounds.normal'));
   for(const file of settings.folders)if(!file.startsWith('game:'))option(file,file.replace(/\.pzsound$/i,''));
   for(const [species,breeds] of soundFolders(settings.folders)){
    for(const {id,name} of breeds)option(id,[t('localFiles.explorer.baseGame'),species,name].join(' / '));
   }
   select.value=settings[group][key]??'';select.disabled=p.busy||Boolean(p.question);
   select.addEventListener('change',()=>{
    if(!alive()||!box.isConnected||p.busy||!hexAllowed())return;
    const next={pets:{...settings.pets},breeds:{...settings.breeds}};
    if(select.value)next[group][key]=select.value;else delete next[group][key];
    void run(async()=>{await game().setPetSounds(next);});
   });
   line.append(node('span',t('localFiles.sounds.label')),select);box.append(line);
  }
  function breedDetails(entry,row,expanded){
   const title=t('localFiles.sounds.breed',{name:entry.name});
   row.setAttribute('aria-expanded',String(expanded));row.title=title;
   if(!expanded)return;
   const box=node('fieldset'),species=PETZ_SPECIES.find(s=>s.key===p.folder);
   box.id='local-files-breed-sounds';row.setAttribute('aria-controls',box.id);
   box.append(node('legend',title));box.style.flex='none';
   soundChoice(box,'breeds',species.folder+'/'+entry.name);
   return box;
  }
  function paletteChoices(option,palettes,selected){
   option('',t('hex.game'));for(const name of palettes)option(name,name);
   if(selected&&!palettes.includes(selected))option(selected,t('hex.missing',{name:selected}));
  }
  function itemDetails(entry,row,expanded){
   const folder=p.folder,state=p.game.hex,title=t('localFiles.hex.for',{name:entry.name});
   row.setAttribute('aria-expanded',String(expanded));row.title=title;
   if(!expanded)return;
   const box=node('fieldset'),key=folder+'/'+entry.name.toLowerCase();
   box.id='local-files-item-hex';row.setAttribute('aria-controls',box.id);box.style.flex='none';
   box.append(node('legend',title));
   for(const added of [false,true]){
    const line=node('label'),select=node('select');
    line.append(node('span',t(added?'localFiles.hex.addballz':'localFiles.hex.palette')),select);
    Object.assign(line.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',alignItems:'center',gap:'6px',margin:'3px 0'});
    select.className='nd-combo';select.style.minWidth='0';select.dataset[added?'addballzPalette':'itemPalette']=folder;
    const current=added?state.items['addballz/'+key]??':same':state.items[key]??'';
    function option(value,text){const item=node('option',text);item.value=value;select.append(item);}
    if(added)option(':same',t('localFiles.hex.sameBallz'));
    paletteChoices(option,state.palettes,current===':same'?'':current);
    select.value=current;select.disabled=p.busy||Boolean(p.question)||!state.options.enablePaletteSwaps;
    select.addEventListener('change',()=>{
     if(!alive()||!box.isConnected||p.busy||!hexAllowed()||select.disabled)return;
     const name=select.value===':same'?null:select.value;
     void run(async()=>{await game().itemPalette(folder,entry.name,name,added);});
    });
    box.append(line);
   }
   const systemLine=node('label'),systemSelect=node('select'),systemState=value=>t(value?'localFiles.hex.on':'localFiles.hex.off');
   systemLine.append(node('span',t('localFiles.hex.keepSystemColors')),systemSelect);
   Object.assign(systemLine.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',alignItems:'center',gap:'6px',margin:'3px 0'});
   systemSelect.className='nd-combo';systemSelect.style.minWidth='0';systemSelect.dataset.itemSystemColors=folder;
   for(const [value,text] of [[':',t('localFiles.hex.inherit',{value:systemState(state.options.keepItemSystemColors)})],['true',systemState(true)],['false',systemState(false)]]){
    const item=node('option',text);item.value=value;systemSelect.append(item);
   }
   systemSelect.value=state.items['system/'+key]??':';
   systemSelect.disabled=p.busy||Boolean(p.question)||!state.options.enablePaletteSwaps;
   systemSelect.addEventListener('change',()=>{
    if(!alive()||!box.isConnected||p.busy||!hexAllowed()||systemSelect.disabled)return;
    const value=systemSelect.value===':'?null:systemSelect.value;
    void run(async()=>{await game().itemPalette(folder,entry.name,value,'system');});
   });
   box.append(systemLine);
   return box;
  }
  function soundDetails(entry,row,expanded){
   if(!entry.readList)return;
   row.setAttribute('aria-expanded',String(expanded));
   if(!expanded)return;
   const text=node('textarea');
   text.className='nd-edit nd-sunken';text.readOnly=true;text.wrap='off';
   text.dataset.soundList=entry.name;text.setAttribute('aria-label',entry.name);
   Object.assign(text.style,{flex:'none',height:'130px',minWidth:'0',margin:'3px 6px',resize:'none',fontFamily:'monospace',overflow:'auto'});
   Promise.resolve(entry.readList()).then(value=>{text.value=value;},error=>{if(alive()&&text.isConnected)refuse(error);});
   return text;
  }
  function details(folder){
   if(folder==='sounds'&&(p.subfolder.startsWith('pack/')||p.subfolder.startsWith('base/')))return soundDetails;
   if(!hexAllowed())return null;
   if(folder==='petz'&&hex)return petDetails;
   if((folder==='toyz'||folder==='clothes')&&p.game?.hex?.items&&game()?.itemPalette)return itemDetails;
   if(p.game?.petSounds?.folders.length&&game()?.setPetSounds&&PETZ_SPECIES.some(s=>s.key===folder&&!s.breed))return breedDetails;
   return null;
  }
  function petDetails(entry,row,expanded){
   const pet=hex.pets.get(entry.file.toLowerCase());if(!pet)return;
   const title=t('localFiles.hex.for',{name:entry.name});
   row.setAttribute('aria-expanded',String(expanded));row.setAttribute('aria-label',row.getAttribute('aria-label')+', '+title);
   if(!expanded)return;
   const box=node('fieldset'),fields={},inherit=':'; // A colon cannot be a palette name.
   box.id='local-files-pet-hex';row.setAttribute('aria-controls',box.id);box.append(node('legend',title));
   Object.assign(box.style,{flex:'none',minWidth:'0',margin:'3px 6px 5px',padding:'3px 8px 6px',background:'#d4d0c8',color:'#000'});
   const state=value=>t(value?'localFiles.hex.on':'localFiles.hex.off');
   for(const key of ['enablePaletteSwaps','defaultPalette','unlockPalette','texturedIrises','enableTransparency']){
    const palette=key==='defaultPalette',name=t(palette?'localFiles.hex.palette':'hex.'+key),line=node('label'),select=node('select');
    Object.assign(line.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',alignItems:'center',gap:'6px',margin:'3px 0'});
    select.className='nd-combo';select.style.minWidth='0';select.dataset.petHex=key;select.setAttribute('aria-label',name);
    const option=(value,text)=>{const item=node('option',text);item.value=value;select.append(item);};
    const personal=key==='texturedIrises'||key==='enableTransparency';
    if(!personal)option(inherit,palette?t('localFiles.hex.auto'):t('localFiles.hex.inherit',{value:state(hex.options[key])}));
    if(palette)paletteChoices(option,hex.palettes,pet.options[key]);
    else{option('true',state(true));option('false',state(false));}
    select.value=Object.hasOwn(pet.options,key)?String(pet.options[key]):personal?'false':inherit;
    fields[key]=select;line.append(node('span',name),select);box.append(line);
    select.addEventListener('change',async()=>{
     if(!alive()||p.busy||!box.isConnected)return;
     if(!hexAllowed()){render();return;}
     const before=pet.options,next={...before};
     if(select.value===inherit||personal&&select.value==='false')delete next[key];else next[key]=palette?select.value:select.value==='true';
     pet.options=next;sync();
     try{await game().hexApply(entry.file,next,pet.key);}
     catch(error){
      if(pet.options===next){pet.options=before;if(alive())render();}
      if(alive())refuse(error);
     }
    });
   }
   function sync(){for(const [key,field] of Object.entries(fields))field.disabled=p.busy||Boolean(p.question)||key==='defaultPalette'&&!(pet.options.enablePaletteSwaps??hex.options.enablePaletteSwaps);}
   soundChoice(box,'pets',pet.key);
   sync();return box;
  }
  let editorRows=[],editorFailed=false;
  function breedCount(folder){
   const matches=id=>folder==='breeds'?localFileFolder(id)?.parent==='breeds':id===folder;
   // Installed breed files have a store key. Drafts and appearance overrides only appear under Editor.
   return p.rows.filter(row=>matches(row.folder)).length+
    editorRows.filter(row=>!row.editor.key&&matches(editorFileCategory(row.editor.kind))).length;
  }
  async function refreshEditor(){
   if(!editor)return;
   try{
    const assets=await editor.list({rows:p.rows,game:p.game});
    editorRows=assets.map(asset=>({id:'editor:'+asset.id,key:asset.installed?null:asset.id,name:asset.name,size:asset.size,status:asset.installed?'installed':'savedDraft',editor:asset}));
    editorFailed=false;
   }catch(reason){editorRows=[];editorFailed=true;try{onError(reason);}catch{}}
  }
  let recycled=[];
  async function refreshBin(){
   recycled=(await bin.list()).map(item=>({...item,key:null,status:RECYCLE,fixed:true,restore:()=>recover(item)}));
  }
  p.stopWatching=bin.watch(async()=>{
   await refreshBin();
   if(alive()&&!p.busy)render();
  });
  async function refresh(){
   try{await refreshBin();}catch(error){recycled=[];onError(error);}
   p.voice=voiceEngine?await Promise.resolve().then(()=>voiceEngine.usage()).catch(reason=>{try{onError(reason);}catch{}return null;}):null;
   const stored=await p.store.list();setBrowserLocalFilesActive(storage,stored.length);setBrowserLocalBreedsActive(storage,stored);p.rows=stored;p.off=readBrowserLocalFilesOff(storage,grouped);
   hex=null;const owner=game();if(!owner){p.game=null;p.gameFailed=running();await itemIdentities(stored);summary?.files(measured());await refreshEditor();return;}
   try{p.game=await owner.snapshot();p.gameFailed=false;
    if(!recordings&&p.game?.petSounds?.folders.some(id=>id.startsWith('game:'))&&owner.petSounds)recordings=(await owner.petSounds()).originals;}catch(reason){p.game=null;p.gameFailed=true;try{onError(reason);}catch{}}
   await itemIdentities(stored);
   const state=p.game?.hex;
   if(state?.pets.length&&hexAllowed()&&owner.hexApply)hex={...state,pets:new Map(state.pets.map(pet=>[pet.name.toLowerCase(),pet]))};
   p.rows=[...stored,...(p.game?.playscenes??[])];summary?.files(measured());await refreshEditor();
  }
  // The storage summary's first part: the player's files the window lists, by folder, with the bytes the game measured
  // of them (the store's records, the running game's pets and playscenes). A folder without any is left out.
  const measured=()=>LOCAL_FILE_FOLDERS.map(f=>({folder:f.id,rows:petsFolder(f.id)?petEntries(f.id):p.rows.filter(r=>r.folder===f.id)})).filter(m=>m.rows.length).map(m=>({folder:m.folder,bytes:m.rows.reduce((n,r)=>n+(r.size||0),0)}));
  // Synchronize a stored change with the current runtime.
  async function sync(folder,name,previousName){if(!localFileFolder(folder)?.live)return false;try{return(await game()?.sync({folder,name,...(previousName?{previousName}:{})}))?.applied===true;}catch(reason){try{onError(reason);}catch{}return false;}}
  // The worker reads the stored file at its next safe boundary. If that
  // boundary is busy, keep the previous item available for another try.
  async function changeFile(folder,name,write=null,source=null){
   const key=localFileKey(folder,name),liveItem=localFileFolder(folder)?.item&&game()?.sync;
   let previous=source?.bytes?source:null;
   if(liveItem&&write?.replace){
    try{previous=await p.store.read(key);}
    catch(error){if(error.code!=='stored')throw error;} // A damaged file can still be replaced.
   }
   if(write)await p.store.put({folder,name,...write});
   else await p.store.remove(key,source.id);
   const ready=await sync(folder,name);
   if(!ready&&liveItem){
    if(previous)await p.store.put({...previous,replace:Boolean(write)});
    else if(write)await p.store.remove(key);
    else return false;
    throw new LocalFileError('busy');
   }
   return ready;
  }
  async function keep(found,replace){
   if(external(found.folder)){
    const made=await scene('add',{name:found.name,bytes:found.bytes,replace});
    result(replace?'replaced':'added',made.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:made.name,folder:t('localFiles.folder.'+found.folder),note:t('localFiles.note.sceneReady')+(made.supplied>0?t('localFiles.note.sceneFiles'):'')}),{folder:found.folder,ready:true});
    p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,made.name);return;
   }
   let about='';
   if(localFileFolder(found.folder)?.item){
    const {id}=found.info,key=localFileKey(found.folder,found.name);
    await itemIdentities(await p.store.list());
    for(const [other,item] of identities)if(other!==key&&item.id===id)throw new LocalFileError('item-id',String(id));
    const owner=game(),checked=await owner?.sync?.({folder:found.folder,name:found.name,checkItem:found.bytes});
    if(checked?.verified===false)throw new LocalFileError('item',checked.reason);
    if(owner?.sync&&!checked?.verified)throw new LocalFileError('busy');
    about=' '+itemDescription(found.info,checked?.fallback,'.');
   }else if(PETZ_SPECIES.some(s=>s.animal===found.kind)){
    const tools=await loadLocalBreedTools(),others=[],d=found.info,parent=String(d.parent).replace(/\.(cat|dog)$/i,'');
    for(const r of (await p.store.list()).filter(r=>PETZ_SPECIES.some(s=>s.key===r.folder)&&r.key!==localFileKey(found.folder,found.name))){const other=await p.store.read(r.key);if(other)others.push(tools.inspect(other.name,other.bytes));}
    const clash=tools.clash(d,others);if(clash)throw new LocalFileError('breed:'+clash.code,clash.detail);
    about=(found.renamed?t('localFiles.note.breedNamed',{name:found.name}):'')+' '+t('customBreeds.accepted',{name:d.breedName,parent,id:d.id})+(d.petz4?' '+t('customBreeds.petz4',{name:d.breedName,parent}):'')+(d.replaces?' '+t('customBreeds.replaces',{name:d.breedName,parent}):'')+(d.palette!==null&&!(await p.store.list()).some(r=>r.folder==='palettes'&&[d.palette.toLowerCase()+'.bmp',d.palette.toLowerCase()+'.palette.json'].includes(r.name.toLowerCase()))?' '+t('customBreeds.palette.missing',{name:d.breedName,palette:d.palette}):'');
   }
   const now=nativeUnixTime(Date.now()),ready=await changeFile(found.folder,found.name,{bytes:found.bytes,stat:{ctime:now,mtime:now},replace});
   if(found.folder===LOADING_SCREEN_FOLDER){
    writeSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY,found.name);
    await cacheCustomLoadingScreen(view,'petz',found.name,found.bytes);
    const notes=(found.converted?t('localFiles.note.convertedSplash'):'')+t('localFiles.note.splashReady');
    result(replace?'replaced':'added',found.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+found.folder),note:notes}),{folder:found.folder,ready:true});
    p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,found.name);
    return;
   }
   const notes=about+(found.converted&&found.kind!=='texture'?t(found.kind==='skin'?'localFiles.note.convertedSkin':'localFiles.note.convertedMusic'):'')+t(ready?(found.folder==='sounds'?'localFiles.note.soundReady':found.folder==='skinz'?'localFiles.note.ready':'localFiles.note.available'):running()?'localFiles.note.restart':'localFiles.note.start');
   result(replace?'replaced':'added',found.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+found.folder),note:notes}),{folder:found.folder,ready});
   p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,found.name);
  }
  // A pet: the import of its game (Petz 3 and Petz 4 share the Petz 3 importer; the Petz 4 row is used where only it is
  // allowed), under that Import From row's restriction. given: the files the import takes, file: the one named.
  async function addPet(found,given,file){
   const version=found.version==='petz3'&&!importable('petz3')&&importable('petz4')?'petz4':found.version;
   const from=versionText(found.version==='petz3'?'petz34':found.version); //a Petz 3 or Petz 4 pet: the bytes cannot say which
   if(!importable(version))throw new LocalFileError('import-not-allowed',from);
   progress.textContent=t('localFiles.progress.importing',{name:file.name});
   if(version==='petz5'){
    if(entries('petz').some(e=>e.file.toLowerCase()===file.name.toLowerCase()))throw new LocalFileError('pet-exists');
    const made=await pets.importPetz5(file,found.pet);if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'pet-store');
    result('added',file.name,t(made.ready?'localFiles.result.petImportedNow':'localFiles.result.petImported',{name:file.name,pet:petLabel(found.pet),version:versionText('petz5')}),{code:made.ready?'pet-imported-now':'pet-imported',folder:'petz',ready:!!made.ready});p.folder='petz';p.chosen='pet:'+file.name.toLowerCase();return;
   }
   const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');
   const made=await owner.pets('import',{version,files:given});if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');
   result(made.imported?'added':'refused',file.name,t(made.imported?'localFiles.result.petImportedNow':'localFiles.result.petNotImported',{name:file.name,pet:petLabel(found.pet),version:from}),{code:made.imported?'pet-imported-now':'pet-not-imported',folder:'petz',ready:true});p.folder='petz';
  }
  // The files of one Upload or drop, each as the window hands it over. dogz: the parts of a Dogz 1.0 dog met so far.
  let dogz=[];
  async function addFile(file,given,conflicts,folder){
   if(folder===LOADING_SCREEN_FOLDER&&((given[0]===0x42&&given[1]===0x4d)||isPngBytes(given)||isJxlCandidate(file.name,given)||/\.(?:bmp|png|jxl)$/i.test(file.name))){
    const preparedSplash=await prepareLoadingScreenUpload(file.name,given);
    const splashName=localFileName(preparedSplash.name,'splash');
    await addFound({kind:'splash',folder:LOADING_SCREEN_FOLDER,name:splashName,bytes:preparedSplash.bytes,info:{width:preparedSplash.width,height:preparedSplash.height},converted:preparedSplash.converted||splashName!==file.name},conflicts);
    return;
   }
   if(localFileNeedsBreedTools(file.name,given,folder))await loadLocalBreedTools();
   let found;
   try{found=identifyLocalFile(file.name,given,{folder});}catch(reason){
    // Not a content file: a pet of a game Import From knows goes to Petz. A Dogz 1.0 dog (dogz.ini and saved.lnz, and the
    // Dogz.exe of their folder if it comes) is imported after the other files, as one.
    const pet=pets&&['pet','unknown','program'].includes(reason?.code)?identifyLocalPetFile(file.name,given):null;
    if(pet?.version==='dogz1'||!pet&&['program','unknown'].includes(reason?.code)&&/^dogz\.exe$/i.test(file.name)&&pets){dogz.push({pet,file,given,reason});return;}
    if(!pet)throw reason;
    const petBytes=pet.compiledBytes??given;
    const petInput=pet.compiledBytes?new File([petBytes],pet.name,{lastModified:file.lastModified}):file;
    await addPet(pet,[{name:petInput.name,bytes:petBytes,mtime:file.lastModified}],petInput);return;
   }
   await addFound(found,conflicts);
  }
  async function addDirectory(name,files,conflicts){
   const {prepareBrowserPetSoundFolder}=await import('./browser-pet-sounds.js');
   const found=await prepareBrowserPetSoundFolder(name,files);
   if(alive())await addFound(found,conflicts);
  }
  async function addFound(found,conflicts){
   const rows=external(found.folder)?p.rows:await p.store.list();
   if(localFileFolder(found.folder)?.item&&!found.info.replaces){
    await itemIdentities(rows);
    const existing=rows.find(row=>row.folder===found.folder&&identities.get(row.key)?.id===found.info.id);
    if(existing)found.name=existing.name;
    else if(identities.has(localFileKey(found.folder,found.name))){
     found.name=(await loadLocalBreedTools()).items.itemNameWithId(found.name,found.info.id);
     if(identities.has(localFileKey(found.folder,found.name))||original(found.folder,found.name))throw new LocalFileError('exists');
    }
   }
   const key=localFileKey(found.folder,found.name),mine=rows.some(r=>r.key===key),theirs=original(found.folder,found.name);
   if(theirs&&external(found.folder))throw new LocalFileError('scene-original');
   if(mine||theirs||conflicts.some(c=>c.key===key)){conflicts.push({found,key,mine,game:theirs});return;}
   await keep(found,false);
  }
  // The importer reads a dog's dogz.ini and saved.lnz by those names from one folder, the shared C:\Uploads here: the two
  // are taken only together, so that it never reads another dog's colours left there by an earlier import.
  async function addEnd(){
   const ini=dogz.filter(d=>d.pet&&!d.pet.part),colours=dogz.filter(d=>d.pet?.part==='colours');
   if(ini.length&&colours.length){
    const [dog]=ini,[lnz]=colours;try{await addPet(dog.pet,[{name:'dogz.ini',bytes:dog.given,mtime:dog.file.lastModified},{name:'saved.lnz',bytes:lnz.given,mtime:lnz.file.lastModified}],dog.file);}catch(reason){refusedLine(dog.file.name,reason);}
    for(const d of [...ini.slice(1),...colours.slice(1)])refusedLine(d.file.name,new LocalFileError('dogz-one'));
   }else{const part=ini.length+colours.length>0;for(const d of dogz)refusedLine(d.file.name,part?new LocalFileError('dogz-companion'):d.reason);}
  }
  // Deleting a breed: the running game is asked whether one of the player's pets is of it, and the question says so.
  // True: the question (or the refusal) is made here; false: the window asks its plain question.
  function askDelete(entries){
   if(petsFolder(p.folder)){askDeletePet(entries??[chosen()]);return true;}
   const entry=chosen();if(!entry?.key||p.busy)return false;
   const owner=game();
   if(prepared(p.folder)&&offered(p.folder)&&entry.status==='own'&&typeof owner?.switch==='function'){p.renaming=null;void Promise.resolve().then(()=>owner.switch({ask:true,untick:{folder:p.folder,name:entry.name}})).then(made=>made?.code==='breed-pet',()=>false).then(pets=>{if(alive()&&!p.busy&&chosen()?.id===entry.id)ask({kind:'delete',entry,pets});});return true;}
   return false;
  }
  // Deleting a pet: what the game would refuse is said at once (the game asks again when it removes the pet); otherwise
  // the question, with the warning Cheat Options' Delete pet... gave.
  function askDeletePet(entries){
   if(!entries[0]||p.busy)return;p.renaming=null;
   for(const entry of entries){
    const why=entry.status==='runaway'||!petDeletion()?'pet-delete-not-allowed':!entry.key?'pet-waiting':entry.pet?.id===null?'pet-not-loaded':entry.pet?.leave===false?'pet-mother':null;
    if(why){
     p.question=null;render();refuse(new LocalFileError(why));
     if(entries.length>1)status.textContent=t('localFiles.result.notDeleted',{name:entry.file,reason:status.textContent});
     return;
    }
   }
   ask(entries.length===1?{kind:'delete',entry:entries[0]}:{kind:'delete',entries});
  }
  const petRequest=entry=>entry.status==='returned'?{file:entry.file,returned:true}:entry.status==='runaway'?{file:entry.file,runaway:true}:{file:entry.file};
  // Archive the original file before asking its own store to remove it. The
  // Download action may convert a file for an older game and cannot be used here.
  async function remove(q){
   const folder=p.folder,{entry}=q;
   if(folder===VOICE)return removeFile(q);
   if(petsFolder(folder)&&!petDeletion())throw new LocalFileError('pet-delete-not-allowed');
   const name=entry.file??entry.name,subfolder=tree.category(folder).folder(entry.editor?.id??name);
   let data,source;
   if(folder===EDITOR)data=await editor.read(entry.editor);
   else if(petsFolder(folder))data=(await petFile(entry)).bytes;
   else if(external(folder))data=(await scene('read',{name})).bytes;
   else{
    const expectedId=q.expectedId??p.rows.find(row=>row.key===entry.key)?.id;
    if(!expectedId)throw new LocalFileError('missing');
    try{source=await p.store.read(entry.key);}
    catch(error){
     // Only a failed integrity check permits a separate permanent deletion.
     // Retry the read on confirmation in case the file has been repaired.
     if(!(error instanceof LocalFileError)||error.code!=='stored'||!['checksum','size'].includes(error.detail))throw error;
     if(!q.permanent)return {confirm:{...q,permanent:true,expectedId}};
     return removeFile(q,{id:expectedId});
    }
    if(!source)throw new LocalFileError('missing');
    if(source.id!==expectedId)throw new LocalFileError('file-changed');
    data=source.bytes;
   }
   if(!data)throw new LocalFileError('missing');
   const item=await bin.add({folder,name,subfolder,size:entry.size},data);
   try{return await removeFile(q,source);}
   catch(error){
    // A failed desktop sync or live-item rollback can leave the file gone.
    // Keep its backup unless the original is still readable or deletion was refused as stale.
    if(source&&error?.code!=='file-changed'){
     const current=await p.store.read(entry.key).catch(()=>null);
     if(current?.id!==source.id)throw error;
    }
    await bin.erase(item.id);throw error;
   }
  }
  function recover({id,folder,name,subfolder}){
   return run(async()=>{
    await bin.restore(id,async data=>{
     if(folder===EDITOR){
      if(!editor)throw new LocalFileError('game-unavailable');
      await editor.save(data);
     }else if(folder==='returned'){
      const restored=await game()?.pets('restoreReturned',{file:name,bytes:data});
      if(!restored?.ok)throw new LocalFileError(restored?.code??'game-unavailable');
     }else if(folder==='petz'){
      const pet=identifyLocalPetFile(name,data);
      if(pet?.version!=='petz5'||!pets)throw new LocalFileError('pet-store');
      const petBytes=pet.compiledBytes??data,petName=pet.name??name;
      await addPet(pet,[],{name:petName,arrayBuffer:async()=>petBytes});
     }else{
      if(localFileNeedsBreedTools(name,data,folder))await loadLocalBreedTools();
      const found=identifyLocalFile(name,data,{exact:true,folder});
      if(found.folder!==folder||found.name!==name||found.converted)throw new LocalFileError('stored');
      await keep(found,false);
     }
    });
    p.folder=RECYCLE;p.chosen=null;
    return t('localFiles.done.recovered',{name,folder:t('localFiles.folder.'+folder)});
   },()=>{
    const category=tree.category(folder);
    if(subfolder&&category.list().some(item=>item.id===subfolder))category.assign(name,subfolder);
   });
  }
  async function removeFile(q,source){
   if(p.folder===EDITOR){
    if(!q.entry.editor||q.entry.editor.installed)throw new LocalFileError('readonly');
    await editor.remove(q.entry.editor);p.chosen=null;return t('localFiles.done.deleted',{name:q.entry.name});
   }
   if(p.folder===VOICE){const freed=await voiceEngine.remove();p.chosen=null;return t('localFiles.done.deletedVoice',{size:size(freed?.bytes??q.entry.size)});}
   if(petsFolder(p.folder)){
    const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');
    const {entry}=q,request=petRequest(entry);
    if(entry.pet){request.id=entry.pet.id;request.hexPetKey=entry.pet.hexPetKey;}
    const made=await owner.pets('remove',request);
    if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');
    await carry(p.folder,entry.file);p.chosen=null;
    return t(entry.status==='returned'?'localFiles.done.deleted':'localFiles.done.deletedPet',{name:made.name??entry.name});
   }
   if(external(p.folder)){await scene('remove',{name:q.entry.name});await carry(p.folder,q.entry.name);p.chosen=null;return t('localFiles.done.deletedScene',{name:q.entry.name});}
   // A new ID has no stock file to fall back to. Keep it until the
   // player puts away the toy or removes the garment from the pet.
   if(localFileFolder(p.folder)?.item&&q.entry.status==='own'&&game()?.switch){
    const made=await game().switch({ask:true,untick:{folder:p.folder,name:q.entry.name}});
    if(!made?.ok)throw new LocalFileError(made?.code==='busy'?'busy':'off-'+(made?.code??'other'),q.entry.name);
   }
   await changeFile(p.folder,q.entry.name,null,source);
   if(p.folder===LOADING_SCREEN_FOLDER&&readSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY)?.toLowerCase()===q.entry.name.toLowerCase()){
    writeSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY,null);
    await clearCustomLoadingScreenCache(view,'petz');
   }
   await carry(p.folder,q.entry.name);p.chosen=null;return t(q.entry.status==='replaced'?'localFiles.done.deletedRestored':'localFiles.done.deleted',{name:q.entry.name});
  }
  async function rename(entry,typed,folder){
   const kind=localFileFolder(folder).accepts,ending=folder==='palettes'&&/\.palette\.json$/i.test(entry.name)?'.palette.json':LOCAL_FILE_KINDS[kind].extension;
   const name=localFileName((typed.toLowerCase().endsWith(ending)?typed.slice(0,-ending.length):typed)+ending,kind);
   if(name===entry.name)return'';
   if(name.toLowerCase()!==entry.name.toLowerCase()&&original(folder,name))throw new LocalFileError(external(folder)?'scene-original':'original-name');
   if(external(folder)){const made=await scene('rename',{name:entry.name,to:name});await carry(folder,entry.name,made.name);p.chosen='own:'+localFileKey(folder,made.name);return t('localFiles.done.renamed',{old:entry.name,name:made.name});}
   await p.store.rename({key:entry.key,name});
   if(folder===LOADING_SCREEN_FOLDER&&readSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY)?.toLowerCase()===entry.name.toLowerCase()){
    writeSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY,name);
    const renamedFile=await p.store.read(localFileKey(folder,name));
    if(renamedFile)await cacheCustomLoadingScreen(view,'petz',renamedFile.name,renamedFile.bytes);
   }
   if(folder==='sounds')await sync(folder,name,entry.name);else{await sync(folder,entry.name);await sync(folder,name);}await carry(folder,entry.name,name);p.chosen='own:'+localFileKey(folder,name);
   return t('localFiles.done.renamed',{old:entry.name,name});
  }
  // Ticking a skin: the running game runs Select Skinz's own command with this skin as its answer.
  async function useSkin(){
   const entry=chosen();if(!entry||p.folder!=='skinz'||!skinChoice||p.busy)return;
   if(skinUse?.allowed?.()===false){refuse(new LocalFileError('skin-not-allowed'));return;}
   await run(async()=>{const owner=game();if(typeof owner?.skin!=='function')throw new LocalFileError('game-unavailable');const made=await owner.skin({path:entry.path});if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');return t('localFiles.done.skinUsed',{name:entry.name});});
   if(alive())focusList();
  }
  // A switched folder's box: off keeps the file out of play, on brings it back. A file the game needs stays on.
  // A folder whose boxes switch off the game's offer (offer) asks the running game, which refuses a box while it uses
  // the content and otherwise applies it at once; nothing waits for a restart there.
  const grouped=new Map();
  function folderAction(id,files){
   const folder=p.folder;
   if(!switchable(folder)||switches?.allowed?.()===false)return null;
   return folderSwitchAction(id,files,grouped,entry=>localFileOffKey(folder,entry.file??entry.name),
    entry=>entry.status!=='mod'&&entry.name.toLowerCase()!==localFileFolder(folder).pigsBunnies?.toLowerCase()&&localFileKept(folder,entry.name)===null);
  }
  function folderSpace(id,files){
   const folder=p.folder,action=folderAction(id,files);
   if(!action)return false;
   const {checked,rows}=action,next=new Set(p.off),groups=new Map(grouped);
   for(const row of rows){
    const key=localFileOffKey(folder,row.file??row.name);
    if(checked)next.add(key);else next.delete(key);
    const directory=id??action.folders.get(row);
    if(checked&&directory)groups.set(key,directory);else groups.delete(key);
   }
   void run(async()=>{
    if(!offered(folder)&&localFilesOff([...next]).size!==next.size)throw new LocalFileError('off-other');
    const request=checked&&offered(folder)?{disableFolder:{folder,names:rows.map(row=>row.name),off:[...p.off]}}:{off:[...next]};
    await saveSwitch(folder,next,groups,request);
   }).then(()=>{if(alive())focusList();});
   return true;
  }
  async function saveSwitch(folder,next,groups,request){
   const owner=game();
   if(offered(folder)||running()){
    if(typeof owner?.switch!=='function')throw new LocalFileError('game-unavailable');
    const made=await owner.switch({folder,...request});
    if(made?.ok!==true){const code=typeof made?.code==='string'?made.code:'other';throw new LocalFileError(BROWSER_LOCAL_FILE_REFUSALS.has('off-'+code)?'off-'+code:code,made?.name??request.untick?.name);}
    if(request.disableFolder){
     if(!Array.isArray(made.off))throw new LocalFileError('off-other');
     next=new Set(made.off);
    }
   }
   try{p.off=writeBrowserLocalFilesOff(storage,next,groups);}
   catch(reason){if(owner)try{await owner.switch({folder,off:[...p.off],untick:null});}catch{}try{onError(reason);}catch{}throw new LocalFileError('browser-quota');}
  }
  function toggle(entry){
   delete status.dataset.code;
   // The pig's or the bunny's box: whether that animal is adoptable. It stays ticked
   // while the player keeps one (the running game's roster, read when the window took its snapshot).
   if(pigsFolder(p.folder)&&entry.name.toLowerCase()===localFileFolder(p.folder).pigsBunnies.toLowerCase()){
    const animal=PIG_BUNNY_OFF[p.folder][2];
    if(!pigsBunnies||pigsBunnies.allowed?.()===false){refuse(new LocalFileError('pigs-not-allowed'));return;}
    if(!entry.off&&p.game?.pigsBunnies?.[animal]===true){refuse(new LocalFileError('off-'+animal+'-pet'));return;}
    void run(async()=>{
     if(running()){
      const made=await game()?.switch?.({animal,enabled:entry.off});
      if(!made?.ok)throw new LocalFileError(made?.code??'game-unavailable');
     }
     pigsBunnies.set(animal,entry.off);p.chosen=entry.id;
     return t('localFiles.done.'+animal+(entry.off?'On':'Off'));
    }).then(()=>{if(alive())focusList();});return;
   }
   if(switches?.allowed?.()===false){refuse(new LocalFileError('switch-not-allowed'));return;}
   const kept=localFileKept(p.folder,entry.name);if(!entry.off&&kept){message(t('localFiles.kept.'+kept,{name:entry.name}));status.dataset.code='kept';return;}
   const next=new Set(p.off),key=localFileOffKey(p.folder,entry.file??entry.name),folder=p.folder;if(entry.off)next.delete(key);else next.add(key);
   if(offered(folder)){
    void run(async()=>{
     await saveSwitch(folder,next,grouped,{off:[...next],untick:entry.off?null:{folder,name:entry.name}});
     p.chosen=entry.id;return t((entry.off?'localFiles.done.onNow.':'localFiles.done.offNow.')+(PETZ_SPECIES.some(s=>s.key===folder)?'breed':folder),{name:entry.label??entry.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   if(!entry.off&&localFilesOff([...next]).size!==next.size){refuse(new LocalFileError('off-other'));return;}
   void run(async()=>{
    const groups=new Map(grouped);groups.delete(key);
    await saveSwitch(folder,next,groups,{off:[...next]});
    p.chosen=entry.id;return t(entry.off?'localFiles.done.on':'localFiles.done.off',{name:entry.name});
   }).then(()=>{if(alive())focusList();});
  }
  // A file that was deleted or renamed takes its box along: the old name is ticked again for whatever comes next.
  async function carry(folder,name,to=null){
   const key=localFileOffKey(folder,name);if(!p.off.has(key))return;const next=new Set(p.off);next.delete(key);if(to!==null)next.add(localFileOffKey(folder,to));
   if(to!==null&&grouped.has(key))grouped.set(localFileOffKey(folder,to),grouped.get(key));
   try{p.off=writeBrowserLocalFilesOff(storage,next,grouped);await game()?.switch?.({folder,off:[...next],untick:null});}catch(reason){try{onError(reason);}catch{}}
  }
  // Choosing a breed the loader left out says why, in its words; one whose palette is not here says which to add.
  function explain(entry){
   if(entry.item){
    message(itemDescription(entry.item,entry.item.fallback));
    return;
   }
   const told=entry.waiting?null:entry.breed;if(!told)return;delete status.dataset.code;
   if(told.failed){status.textContent=t('customBreeds.refused.'+told.failed.code,{detail:String(told.failed.detail??'').slice(0,80)});status.style.color='#a00000';status.dataset.code='breed:'+told.failed.code;}
   else if(told.mounted.palette&&!told.mounted.paletteFound)message(t('customBreeds.palette.missing',{name:told.mounted.breedName,palette:told.mounted.palette}));
  }
  // The Case always wears one skin: the ticked one stays ticked until another is.
  function tick(entry){if(entry.current){message(t('localFiles.skinKeep'));return Promise.resolve();}p.chosen=entry.id;return useSkin();}
  async function tickSplash(entry){
   if(entry.current){message(t('localFiles.splashKeep'));return;}
   p.chosen=entry.id;
   await run(async()=>{
    if(entry.defaultSplash){
     writeSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY,null);
     await clearCustomLoadingScreenCache(view,'petz');
     return t('localFiles.done.splashDefault');
    }
    const file=await p.store.read(entry.key);
    if(!file)throw new LocalFileError('missing');
    writeSelectedLoadingScreen(storage,PETZ_LOADING_PICTURE_KEY,file.name);
    await cacheCustomLoadingScreen(view,'petz',file.name,file.bytes);
    return t('localFiles.done.splashUsed',{name:file.name});
   });
   if(alive())focusList();
  }
  // A pet's download is its saved file as the game's folder holds it (game().pets read).
  async function petFile(entry){const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');const made=await owner.pets('read',petRequest(entry));if(made?.ok!==true||!(made.bytes instanceof Uint8Array))throw new LocalFileError('missing');return made;}
  // Download gives the file for the game chosen at the first line's right end (browser-export-target.js): with
  // Reframed the stored file, with Petz 5 the original breed path, and with Petz 4
  // a pet in Petz 4's form and a song as it is; a file Petz 4 has no form of is refused with the reason, before it is
  // read. With "Ignore errors" ticked such a file is downloaded all the same, and the status line says what was
  // passed over.
  const read=async entry=>{
   const target=readBrowserExportTarget(storage),folder=petsFolder(p.folder)?'petz':p.folder,force=ignore.box?.checked===true;
   try{
    if(target==='petz4'&&['skinz',LOADING_SCREEN_FOLDER,'palettes','textures','area'].includes(folder))exportTargetFile(target,folder,null,{force});
    const file=entry.defaultSplash?{name:LOADING_SCREEN_DEFAULT_NAME,bytes:await readBundledLoadingScreenBmp('/petz/loading.jxl',{view})}:petsFolder(p.folder)?await petFile(entry):external(p.folder)?await scene('read',{name:entry.name}):await p.store.read(entry.key);
    let resolveBreedParent=null,resolveItemTemplate=null;
    if(file&&target==='petz5'){
     const needed=exportTargetNeededModule(target,folder,file);
     if(needed?.kind==='breed'){
      let parentBytes=await game()?.breedModule?.(needed.container)??null;
      if(!(parentBytes instanceof Uint8Array)){
       const {loadNativeStockModuleBytes}=await import('./native-application-loader.js');
       parentBytes=await loadNativeStockModuleBytes(needed.container).catch(()=>null);
      }
      resolveBreedParent=()=>parentBytes;
     }else if(needed?.kind==='item'){
      const {loadNativeStockModuleBytes}=await import('./native-application-loader.js');
      const templateBytes=await loadNativeStockModuleBytes(needed.container).catch(()=>null);
      resolveItemTemplate=()=>templateBytes;
     }
    }
    const made=file&&exportTargetFile(target,folder,file,{force,resolveBreedParent,resolveItemTemplate});
    return made?.ignored?{...made,done:t('localFiles.done.forced',{name:made.name,items:made.ignored.map(row=>t('localFiles.forced.'+row.code,{detail:row.detail})).join('; ')})}:made;
   }catch(error){if(error instanceof ExportTargetError)throw new LocalFileError(target+'-'+error.code,error.detail);throw error;}
  };
  // Whose a file is, and what the box cannot show: a change waiting for a reload, a file left out, a breed's state. On or
  // off (and, in Skinz, the skin the Case wears) is the box's to show.
  function texts(entry){
   if(entry.status===RECYCLE)return[entry.name,t('localFiles.folder.'+entry.folder),size(entry.size),new Date(entry.expires).toLocaleString()];
   if(entry.editor){
    return[entry.name,editorFileType(t,entry.editor.kind),Number.isFinite(entry.size)?size(entry.size):'',t('localFiles.status.'+entry.status,{target:entry.editor.target})];
   }
   const pet=petsFolder(p.folder),whose=t((pet?'localFiles.status.pet.':'localFiles.status.')+entry.status),state=entry.failed?t('localFiles.status.failed',{status:whose,code:entry.failed}):entry.waiting?t('localFiles.status.waiting',{status:whose}):entry.breed?.failed?t('localFiles.status.breedFailed',{status:whose}):entry.breed?.mounted?.palette?t(entry.breed.mounted.paletteFound?'localFiles.status.palette':'localFiles.status.paletteMissing',{status:whose,palette:entry.breed.mounted.palette}):whose;
   return[entry.label??entry.name,t(entry.readList?'localFiles.type.soundList':entry.preview?'localFiles.type.wav':pet?'localFiles.type.pet.'+entry.kind:'localFiles.type.'+p.folder),entry.size?size(entry.size):'',entry.item?entry.item.source+' · '+state:state];
  }
  // The check box column. In Skinz it is the Case's skin, ticked on the one it wears; in a switched folder, whether the
  // game offers the file. null: the row has no box.
  function check(entry){if(p.folder===LOADING_SCREEN_FOLDER)return entry.current===true;const skin=p.folder==='skinz'&&skinChoice;if(!skin&&!(switchable(p.folder)&&entry.status!=='mod'))return null;return skin?entry.current===true:entry.off!==true;}
  function pressed(entry,{boxed,twice}){
   if(entry.status===RECYCLE){if(twice)void entry.restore();return;}
   if(entry.editor){if(twice){p.clicked=null;void openEditor(entry,run);}return;}
   if(p.folder===LOADING_SCREEN_FOLDER&&(boxed||twice)){p.clicked=null;void tickSplash(entry);}
   else if(p.folder==='skinz'&&skinChoice&&(boxed||twice)){p.clicked=null;void tick(entry);}else if(boxed&&switchable(p.folder))toggle(entry);else explain(entry);}
  function space(entry){if(p.folder===LOADING_SCREEN_FOLDER){void tickSplash(entry);return true;}if(p.folder==='skinz'&&skinChoice){void tick(entry);return true;}if(switchable(p.folder)){toggle(entry);return true;}return false;}
  // Delete, F2 or Enter on a row that has no such action: the window says why.
  function keyRefused(entry,key){
   if(entry.status===RECYCLE){if(key==='Enter')void entry.restore();return true;}
   if(entry.editor){
    if(key==='Delete'&&entry.key)return false;
    if(key==='Enter')void openEditor(entry,run);
    else message(t(key==='Delete'?'localFiles.editor.installed':'localFiles.editor.rename'));
    return true;
   }
   if(entry.defaultSplash){if(key==='Enter')return false;message(t('localFiles.readonlySplash'));return true;}
   if(entry.readList&&key==='Enter'){p.expanded=entry.id;render();focusList();return true;}
   if(p.folder===VOICE&&(key!=='Delete'||!entry.key)){message(t(entry.key?'localFiles.voice.only':'localFiles.voice.none'));return true;}
   if(petsFolder(p.folder)&&key==='F2'){message(t('localFiles.petRename'));return true;} //a pet's name is in its file; the Petz Profile renames it
   if(!entry.key&&petsFolder(p.folder)){refuse(new LocalFileError('pet-waiting'));return true;}
   if(!entry.key){message(t(entry.status==='mod'?'localFiles.readonlyMod':entry.status==='worn'?'localFiles.readonlyWorn':entry.status==='host'?'localFiles.readonlyHost':external(p.folder)?'localFiles.readonlyScene':'localFiles.readonly'));return true;}
   return false;
  }
  function deleteQuestion(q){
   if(q.entries)return t(p.folder==='returned'?'localFiles.confirm.deleteReturnedSelection':'localFiles.confirm.deletePetSelection',
    {count:q.entries.length,names:i18n.list(q.entries.map(entry=>entry.file))});
   return q.permanent?t('localFiles.confirm.deleteDamaged',{name:q.entry.name}):p.folder===EDITOR?t('localFiles.confirm.deleteDraft',{name:q.entry.name}):p.folder===VOICE?t(voiceEngine.on()?'localFiles.confirm.deleteVoiceOn':'localFiles.confirm.deleteVoice',{size:size(q.entry.size)}):t(q.entry.status==='returned'?'localFiles.confirm.deleteReturned':petsFolder(p.folder)?'localFiles.confirm.deletePet':q.pets?'localFiles.confirm.deleteBreedPets':external(p.folder)?'localFiles.confirm.deleteScene':q.entry.status==='replaced'?'localFiles.confirm.deleteReplaced':'localFiles.confirm.recycle',{name:q.entry.name});
  }
  function usage(){
   if(p.folder===EDITOR&&editorFailed)return t('localFiles.editor.failedList');
   if(p.folder===EDITOR&&!editor.allowed())return t('localFiles.editor.start');
   const left=p.game?.failed.filter(f=>!p.rows.some(r=>r.folder===f.folder&&r.name===f.name))??[];
   const counted=p.rows.filter(r=>!external(r.folder)); //the store's own files: playscenes are kept with the game's
   return t(Number.isFinite(limits.totalBytes)?'localFiles.usage':'localFiles.desktopUsage',{files:t('localFiles.count',{count:counted.length}),size:megabytes(counted.reduce((n,r)=>n+r.size,0)),limit:limits.totalBytes/MiB})+(p.store?.path?' '+t('localFiles.desktopPath',{path:p.store.path}):'')+(p.voice?.bytes?' '+t('localFiles.usage.voice',{size:size(p.voice.bytes)}):'')+(p.gameFailed&&!p.game?' '+t('localFiles.gameUnavailable'):'')+(!running()?' '+t('localFiles.notRunning'):'')+(left.length?' '+t('localFiles.leftOut',{code:left[0].code,names:i18n.list(left.map(f=>f.name||'?').slice(0,4))}):'');
  }
  return{previewButton,baseFolders,entries,refresh,texts,check,pressed,space,details,prepareFolders:preparePetFolders,acceptsDirectory:folder=>folder==='sounds',addDirectory,keyRefused,addFile,addEnd,keep,askDelete,deleteQuestion,remove,rename,read,pending,usage,
   folderCheck:(id,files)=>folderAction(id,files)?.checked??null,folderSpace,
   addBegin:()=>{dogz=[];},
   // The number beside a folder's name: the player's files there (the engine's size is in its row and in the usage line).
   count:f=>f.id===RECYCLE?recycled.length:f.id===VOICE?0:f.id==='breeds'||f.parent==='breeds'?breedCount(f.id):
    f.id==='wallpapers'?editorRows.filter(row=>row.editor.kind==='wallpaper').length:petsFolder(f.id)?petEntries(f.id).length:p.rows.filter(r=>r.folder===f.id).length,
   opened:folder=>folder===VOICE?'voice:engine':null, //its one row
   fileKey:entry=>entry.editor?.id??entry.file??entry.name,
   rowName:entry=>entry.collection?entry.label:entry.file??entry.name,
   statusColumn:folder=>folder===RECYCLE?'localFiles.column.expires':folder===EDITOR?'localFiles.column.editorStatus':petsFolder(folder)?'localFiles.column.where':'localFiles.column.status', //a pet's place, not whose it is
   decorate:(row,entry)=>{if(entry.breed)row.dataset.breed=entry.breed.failed?'failed:'+entry.breed.failed.code:'mounted';},
   deletesMultiple:folder=>folder==='petz'||folder==='returned',
   downloads:folder=>folder!==EDITOR&&folder!==VOICE,renames:folder=>folder!==EDITOR&&!petsFolder(folder)&&folder!==VOICE&&!localFileFolder(folder)?.item,deletes:folder=>!petsFolder(folder)||folder!=='runaway'&&petDeletion()};
 };
 // A store that cannot be opened is said by the window; the storage summary adds its sentence. So is a write the browser
 // refused for want of room (browser-quota): every refusal the window shows passes through refusal.
 const opened=async()=>{try{return await openStore();}catch(reason){storageSummary?.unavailable();throw reason;}};
 const refusal=(reason,t)=>{if(reason?.code==='browser-quota')storageSummary?.quota();return browserLocalFileRefusal(reason,t);};
 const tree=createFileManagerFolders({storage,game:'petz'});
 // Keep the former Neglect and Restore restrictions. Returned already had its own Move to Petz action.
 const policy=createUiAvailability(configuration??{});
 const gates=action=>['command.61202',browserCheatControlKey(action)];
 const neglect=gates('neglect-pet'),restore=gates('restore-pet');
 const restorePet={
  folder:restore.some(policy.hidden)?'returned':['returned','runaway'],label:t('localFiles.action.moveToPetz'),
  allowed:entry=>entry?.status==='returned'||entry?.status==='runaway'&&restore.every(policy.allowed),
  open:(_button,{run,entry})=>{
   let restored;
   return run(async()=>{
    const made=await game()?.pets('restore',entry.status==='runaway'?{file:entry.file,runaway:true}:{file:entry.file});
    if(made?.reason)return t(made.reason.key,made.reason.values);
    if(!made?.ok)throw new LocalFileError(made?.code??'game-unavailable');
    restored=made.file;
    return t('cheats.result.restored',{name:made.name});
   },()=>{
    if(!restored)return;
    tree.category('petz').removeFile(restored);
    tree.category(entry.status).removeFile(entry.file);
   });
  },
 };
 const folderActions=[restorePet,{
  folder:RECYCLE,label:t('localFiles.action.restore'),allowed:entry=>entry?.status===RECYCLE,
  open:(_button,{entry})=>entry.restore(),
 }];
 if(!neglect.some(policy.hidden))folderActions.push({
  folder:'petz',label:t('cheats.neglectPet'),
  allowed:entry=>Boolean(entry?.pet?.canNeglect&&!entry.waiting&&!entry.off&&neglect.every(policy.allowed)),
  open(_button,{entry,run,overlay,alive}){
   const {file,name,pet:{id,hexPetKey}}=entry;
   let left=false;
   return run(async()=>{
    const confirmed=await browserCheatConfirm(overlay,{
     title:t('cheats.confirm.neglectTitle',{name}),message:t('cheats.confirm.neglect',{name}),
     yes:t('cheats.confirm.yes'),no:t('cheats.confirm.no'),closeLabel:t('dialog.closeWindow'),
    });
    if(!confirmed||!alive())return;
    // The game must receive input while it shows the Runaway Petz dialog.
    const display=overlay.style.display;
    overlay.style.display='none';
    try{
     const made=await game()?.pets('neglect',{file,id,hexPetKey});
     if(made?.reason)return t(made.reason.key,made.reason.values);
     if(!made?.ok)throw new LocalFileError(made?.code??'game-unavailable');
     left=true;
     return t('cheats.result.ranAway',{name:made.name});
    }finally{overlay.style.display=display;}
   },()=>{if(left)tree.category('petz').removeFile(file);});
  },
 });
 if(editor)folderActions.push({
  folder:EDITOR,label:t('localFiles.action.openInEditor'),allowed:entry=>Boolean(entry?.editor)&&editor.allowed(),
  open:(_button,{entry,run})=>openEditor(entry,run),
 });
 if(skinUse?.hidden!==true&&caseButtonColors)folderActions.push({
  folder:'skinz',label:t('caseText.color.button'),allowed:()=>skinUse?.allowed?.()!==false,
  open:button=>openCaseTextColorPicker(button,caseButtonColors,t),
 });
 return createLocalFilesWindow({container,tree,folders:listed,bounds:LOCAL_FILE_LIMITS,openStore:opened,download,introKey:globalThis.__REFRAMED_DESKTOP_RESOURCES__===true?'localFiles.desktopIntro':'localFiles.intro',
  folderActions,
  topTool:panelDocument=>createBrowserExportTargetSelect(panelDocument,{t,storage,onChange:greyed}).element,
  tool:panelDocument=>{const made=createBrowserExportForceCheck(panelDocument,{t});ignore.box=made.box;greyed();return made.element;},
  summary:globalThis.__REFRAMED_DESKTOP_RESOURCES__===true?null:panelDocument=>(storageSummary=createBrowserStorageSummary(panelDocument,{view:panelDocument.defaultView,storage,capabilities,i18n,size:n=>localFilesSize(t,n)})).element,
  restart,running,place:reopenedPlace,refusal,session,i18n,onError});
}
