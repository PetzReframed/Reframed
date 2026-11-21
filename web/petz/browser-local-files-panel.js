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
// Case wears is ticked (the player's, the game's own Default.bmp, or an enabled mod pack's, listed read-only), and
// ticking another (its box, Space or a double click) asks the running game to run the original's
// Select Skinz command with that file as its answer (game().skin, browser-native-application.js). The ticked skin
// cannot be unticked: another is ticked instead. skinUse carries the deployment's restriction of Select Skinz:
// hidden removes the choice, allowed() false refuses it.
// In a folder whose content can be switched (Music) the box says whether the game offers the file: everything starts
// ticked; unticking (the box or Space) greys the row and a game that starts afterwards does not find the file, the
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
// A skin with a name of its own enters the running game at once; everything else is used by the next start, which
// the window says. Reload game (bottom left, always there, greyed with its reason while it cannot be pressed) performs
// it after the game's own save and close, and the window then opens again as it was.
// Playscenes (made in the Playscene Editor) are the exception: their files are the running game's own playscene
// store, so the game adds, renames, replaces and deletes them (game().playscene, native-playscene-files.js). An added
// playscene is in Go To > Custom Scenes at once; the game refuses a change to one that is in use, with its reason.
// Breeds: Catz and Breeds: Dogz take breed files, and Palettes the colour palettes such breeds name. The breed loader's
// own inspection accepts or refuses each (its two modules are fetched when such a file is first met); two added
// breeds may not share a breed number or a listed name. The files are kept here like songs and are handed to the
// breed loader when the game starts, so they are used after a restart. A row says what became of the file at this
// start: not loaded (choosing the row says why, in the loader's words), and for a breed that names a palette whether
// that palette is here. Deleting a breed one of the player's pets is of says first that the pet is not lost.
// Petz, the first folder, holds the player's pets: their saved files in Adopted Petz (the game's pet storage), one row
// each by the pet's name and breed, its file name as the tooltip, where it is in the Where column (game().pets,
// browser-local-files-pets.js). Upload... and a drop are the one way in: a pet file is identified by its bytes and read
// whole by a strict reader (browser-local-pet-files.js), then imported by File > Import From's import for the game it
// names: a Petz 5 pet by the page's own (pets.importPetz5; it joins the game at the next start), any other by the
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
// is no rename, and Petz has no check boxes.
// Voice Commands Engine, below the folders, is no folder of the game's: its one row is the speech engine this browser
// downloaded for Options > Voice Commands... and keeps (browser-voice-engine-store.js), with its size and whether it is
// downloaded, partly downloaded or not. Delete (the button or the key, with the window's question) removes it and
// frees the space; Voice Commands is turned off first (voiceEngine.remove), since left on it would download the engine
// again at the next start. Nothing can be added, renamed or downloaded there, and its size is said after the usage
// line's own (it is not one of the player's files and not in a backup).
// File names are untrusted text: they are only ever set as text. Nothing is sent anywhere.
// Drawn as the other port panels (browser-classic-dialog-style.js); the phone layout reflows it through
// data-browser-options (browser-mobile-layout.js).
import {classicPortPanel,classicPushButton} from '../shared/browser-classic-dialog-style.js';
import {identifyLocalPetFile} from './browser-local-pet-files.js';
import {PETZ_SPECIES,PETZ_HOSTED_SPECIES} from './species.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {LOCAL_FILE_FOLDERS,LOCAL_FILE_KINDS,LOCAL_FILE_LIMITS,localFileLimits,LocalFileError,identifyLocalFile,localFileName,localFileFolder,localFileOffKey,localFileKept,loadLocalBreedTools,localFileNeedsBreedTools} from './browser-local-files-types.js';
import {openBrowserLocalFilesStore,setBrowserLocalFilesActive,setBrowserLocalBreedsActive,localFileKey,readBrowserLocalFilesOff,writeBrowserLocalFilesOff} from './browser-local-files-store.js';
const MiB=1024*1024,MAX_AT_ONCE=32,RESULTS_KEPT=16,VOICE='voice';
// Where the game keeps the pig and the bunny while each is off (native-pigs-bunnies.js): the window lists them in
// Breeds: Pigz and Breeds: Bunnyz all the same, and not in these folders; and the animal whose choice the box is.
const PIG_BUNNY_OFF=Object.freeze(Object.fromEntries(PETZ_HOSTED_SPECIES.map(s=>[s.key,[s.host,s.original.toLowerCase(),s.animal]])));
// The place Reload game left (the folder, the chosen row, where both lists were scrolled, the lines about the files added
// last), read back after the reload: it is checked and bounded like anything that crossed one.
function reopenedPlace(value){
 if(!value||typeof value!=='object')return null;
 const number=n=>Number.isFinite(n)?Math.max(0,Math.min(100000,Math.round(n))):0,text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const results=(Array.isArray(value.results)?value.results:[]).slice(-RESULTS_KEPT).filter(r=>r&&typeof r==='object'&&typeof r.kind==='string'&&typeof r.text==='string').map(r=>({kind:text(r.kind,20),name:text(r.name,300),text:text(r.text,600),...(typeof r.code==='string'?{code:text(r.code,80)}:{}),...(localFileFolder(r.folder)?{folder:r.folder}:{}),...(typeof r.ready==='boolean'?{ready:r.ready}:{})}));
 return{folder:localFileFolder(value.folder)||value.folder===VOICE?value.folder:LOCAL_FILE_FOLDERS[0].id,chosen:typeof value.chosen==='string'&&value.chosen.length<=600?value.chosen:null,list:number(value.list),folders:number(value.folders),results};
}
// The codes with a sentence of their own (localFiles.refused.<code>); any other code reads as "could not be stored".
export const BROWSER_LOCAL_FILE_REFUSALS=new Set(['too-large','empty','unreadable','skin-size','skin-format','png-unreadable','wave-damaged','wave-compressed','wave-channels','wave-bits','wave-rate','wave-empty','wave-long','wave-large','breed-unsupported','toy-unsupported','clothes-unsupported','playscene-unsupported','playscene-damaged','playscene-picture','playscene-sound','scene-original','scene-current','scene-editing','scene-toys','busy','game-unavailable','pet','program','archive','mod-pack','unknown','exists','original-name','missing','store-count','store-quota','store-count-over','store-over','browser-quota','store','skin-refused','skin-not-allowed','switch-not-allowed','pigs-not-allowed','off-pig-pet','off-bunny-pet','off-scene-current','off-scene-editing','off-scene-toys','off-toy-out','off-clothes-worn','off-breed-pet','off-breed-last','off-other','breed-tools','pet-damaged','pet-unknown','pet-exists','pet-store','pet-waiting','pet-not-loaded','pet-window','pet-newborn','pet-mother','pet-put-away','pet-delete-failed','pet-delete-not-allowed','import-not-allowed','dogz-companion','dogz-one']);
// The sentence for a refusal. Its code travels beside it for the checks (data-code).
export function browserLocalFileRefusal(error,t){
 const code=error instanceof LocalFileError||typeof error?.code==='string'?error.code:'other',detail=String(error?.detail??'').slice(0,80);
 if(code==='name')return t('localFiles.refused.name.'+(['empty','length','characters','reserved','playscene','playscene-length'].includes(detail)?detail:'characters'));
 // A breed or palette file is refused by the breed loader's inspection, with its sentence (customBreeds.refused.<code>).
 // A pet file that fails its game's reader names that game (browser-local-pet-files.js: error.version).
 if(code==='pet-damaged')return t('localFiles.refused.pet-damaged',{game:t('localFiles.version.'+(error?.version==='petz3'?'petz34':['petz5','petz2','catz1','dogz1'].includes(error?.version)?error.version:'pet')),detail});
 if(code.startsWith('breed:'))return t('customBreeds.refused.'+code.slice(6),{detail});
 // A module's refusal names the folder its kind belongs in.
 if(code.endsWith('-unsupported')&&BROWSER_LOCAL_FILE_REFUSALS.has(code))return t('localFiles.refused.'+code,{detail:LOCAL_FILE_FOLDERS.some(f=>f.id===detail)?t('localFiles.folder.'+detail):t('localFiles.folder.'+({'breed-unsupported':'catz','toy-unsupported':'toyz','clothes-unsupported':'clothes','playscene-unsupported':'area'})[code])});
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
export function createBrowserLocalFilesPanel({container,game=()=>null,running=()=>true,storage=null,configuration=null,openStore=()=>openBrowserLocalFilesStore({configuration}),restart=null,download=null,pets=null,skinUse=null,switches=null,pigsBunnies=null,voiceEngine=null,i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument)throw TypeError('Local Files requires a DOM container.');
 const {t}=i18n,doc=container.ownerDocument,view=doc.defaultView,limits=localFileLimits(configuration);let active=null;
 // The rows of the folder list: the game's folders, then the Voice Commands Engine.
 const listed=[...LOCAL_FILE_FOLDERS,...(voiceEngine?[Object.freeze({id:VOICE,unsupported:VOICE})]:[])];
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const megabytes=n=>(Math.max(0,n)/MiB).toFixed(1),size=n=>n<MiB?t('localFiles.size.kb',{size:Math.max(1,Math.round(n/1024))}):t('localFiles.size.mb',{size:megabytes(n)});
 function close(){const p=active;if(!p)return true;active=null;try{p.store?.close();}catch{}p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();return true;}
 // place: what a Reload game left (reopenedPlace), to open the window as it was; null for a plain open.
 async function open(place=null){
  close();const back=reopenedPlace(place);
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('localFiles.title'),close,t('dialog.closeWindow'));
  overlay.dataset.browserOptions='local-files';dialog.style.width='760px';
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('localFiles.title'));dialog.tabIndex=-1;
  const p={overlay,dialog,previous,store:null,busy:false,rows:[],game:null,gameFailed:false,voice:null,folder:back&&listed.some(f=>f.id===back.folder)?back.folder:LOCAL_FILE_FOLDERS[0].id,chosen:null,question:null,renaming:null,results:back?.results??[],adding:false,next:null,loaded:false,drawn:0,ticking:null,clicked:null,off:new Set()};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  const alive=()=>active===p,controls=[],petsFolder=folder=>localFileFolder(folder)?.pets===true,external=folder=>localFileFolder(folder)?.external===true,prepared=folder=>localFileFolder(folder)?.prepared===true,offered=folder=>localFileFolder(folder)?.offer===true,pigsFolder=folder=>typeof localFileFolder(folder)?.pigsBunnies==='string',switchable=folder=>pigsFolder(folder)?Boolean(pigsBunnies)&&pigsBunnies.hidden!==true:(localFileFolder(folder)?.switch===true||offered(folder))&&switches?.hidden!==true;
  // A playscene change is the running game's to make; its refusal comes back as a code.
  async function scene(action,request){const owner=game();if(typeof owner?.playscene!=='function')throw new LocalFileError('game-unavailable');const made=await owner.playscene(action,request);if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other',made?.detail??'');return made;}
  const held=()=>[...(p.game?.mounted??[]),...(p.game?.playscenes??[])];
  const button=(label,action,allowed=()=>true)=>{const b=classicPushButton(doc,label);controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled&&alive())void action();});return b;};
  const row=(...children)=>{const r=node('div');Object.assign(r.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});r.append(...children);return r;};
  // Petz: the game's pet files (game().pets), then the Petz 5 pets imported since the start, which it takes at the next.
  function petEntries(){
   const base=localFileFolder('petz').path,rows=(p.game?.pets??[]).map(r=>({id:'pet:'+r.file.toLowerCase(),key:'pet:'+r.file,path:base+'\\'+r.file,file:r.file,name:r.name,label:petLabel(r),kind:r.kind,size:r.size,status:r.place??'unloaded',pet:r,failed:null,waiting:false,current:false}));
   for(const w of pets?.waiting?.()??[])if(!rows.some(r=>r.file.toLowerCase()===w.file.toLowerCase()))rows.push({id:'pet:'+w.file.toLowerCase(),key:null,path:base+'\\'+w.file,file:w.file,name:w.name,label:petLabel(w),kind:w.kind,size:w.size,status:'imported',pet:null,failed:null,waiting:true,current:false});
   return rows.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  // Voice Commands Engine: the one row of what this browser keeps of it. It has a key, and so can be deleted, while
  // something is kept.
  function voiceEntries(){const bytes=p.voice?.bytes??0;return[{id:'voice:engine',key:bytes>0?'voice:engine':null,path:'',name:t('localFiles.voice.name'),size:bytes,status:bytes>0?p.voice.complete?'voice.kept':'voice.partial':'voice.none',failed:null,waiting:false,current:false}];}
  // What the chosen folder shows: the player's files first by name with the game's, each with whose it is.
  function entries(id){
   if(id===VOICE)return voiceEntries();
   if(petsFolder(id))return petEntries();
   const base=localFileFolder(id).path,skins=id==='skinz'?p.game?.skins??null:null,plain=path=>String(path??'').toLowerCase().replace(/^c:\\petz(?=\\)/,''),current=skins?.current?plain(skins.current):null,listed=p.game?.folders.find(f=>f.id===id)?.originals??[];
   // Breeds: Pigz and Bunnyz: their one breed, wherever this game keeps it; ticked while the choice is on, and waiting
   // while it differs from what this game started with (the game has Pig.pig in Pigz exactly when it started with it on).
   const pig=localFileFolder(id).pigsBunnies;
   if(typeof pig==='string'){
    const [from,other,animal]=PIG_BUNNY_OFF[id],here=listed.find(o=>o.name.toLowerCase()===pig.toLowerCase()),there=(p.game?.folders.find(f=>f.id===from)?.originals??[]).find(o=>o.name.toLowerCase()===other);
    if(!here&&!there)return[];const on=pigsBunnies?.on?.(animal)===true;
    return[{id:'game:'+pig.toLowerCase(),key:null,path:base+'\\'+pig,name:pig,size:(here??there).size,status:'original',failed:null,off:Boolean(pigsBunnies)&&!on,waiting:Boolean(pigsBunnies)&&on!==Boolean(here),current:false}];
   }
   // Hosts: the room hosts as the game lists them (its order of rooms), each by its room and breed; its LnZ resource is
   // the name its box is kept by. A box applies at once, so nothing waits.
   if(localFileFolder(id).hosts===true)return listed.map(o=>({id:'game:'+o.name.toLowerCase(),key:null,path:base+'\\'+o.name,name:o.name,label:t('localFiles.host.name',{room:t('hosts.room.'+o.room),breed:o.breed}),size:0,status:'host',failed:null,off:switchable(id)&&p.off.has(localFileOffKey(id,o.name)),waiting:false,current:false}));
   const away=Object.values(PIG_BUNNY_OFF).find(([folder])=>folder===id)?.[1]; //the pig or the bunny, listed in its own folder
   const originals=(p.game?.folders.find(f=>f.id===id)?.originals??[]).filter(o=>!/^mod_[0-9a-f]{64}\./i.test(o.name)&&o.name.toLowerCase()!==away),mounted=new Map(held().map(m=>[m.key,m.id])),failed=p.game?.failed??[];
   const turned=switchable(id),now=offered(id),gone=new Set((p.game?.hidden??[]).filter(h=>h.folder===id).map(h=>h.name.toLowerCase())),unticked=name=>turned&&p.off.has(localFileOffKey(id,name))&&localFileKept(id,name)===null; //a stored list may name a file the game keeps on: it is shown as it is used, ticked
   const told=prepared(id)?p.game?.breeds??null:null,breedOf=name=>{if(!told)return null;const same=row=>String(row.fileName).toLowerCase()===name.toLowerCase(),refused=told.failed.find(same),taken=told.mounted.find(same);return refused?{failed:refused}:taken?{mounted:taken}:null;};
   const own=p.rows.filter(r=>r.folder===id).map(r=>{const left=failed.find(f=>f.folder===id&&f.name===r.name);if(unticked(r.name))return{id:'own:'+r.key,key:r.key,path:base+'\\'+r.name,name:r.name,size:r.size,status:originals.some(o=>o.name.toLowerCase()===r.name.toLowerCase())?'replaced':'own',failed:left?.code??null,off:true,waiting:!now&&!left&&Boolean(p.game)&&mounted.has(r.key)};return{id:'own:'+r.key,key:r.key,path:base+'\\'+r.name,name:r.name,size:r.size,status:originals.some(o=>o.name.toLowerCase()===r.name.toLowerCase())?'replaced':'own',failed:left?.code??null,waiting:!left&&Boolean(p.game)&&mounted.get(r.key)!==r.id,breed:breedOf(r.name)};});
   const taken=new Set(own.map(o=>o.name.toLowerCase())),rest=originals.filter(o=>!taken.has(o.name.toLowerCase())).map(o=>({id:'game:'+o.name.toLowerCase(),key:null,path:base+'\\'+o.name,name:o.name,size:o.size,status:'original',failed:null,off:unticked(o.name),waiting:turned&&!now&&Boolean(p.game)&&unticked(o.name)!==gone.has(o.name.toLowerCase())}));
   // A skin of an enabled mod pack: its file in Skinz, under the name the pack gives it.
   const packs=(skins?.mods??[]).map(m=>({id:'mod:'+m.path.toLowerCase(),key:null,path:m.path,name:m.label,size:listed.find(o=>m.path.toLowerCase().endsWith('\\'+o.name.toLowerCase()))?.size??0,status:'mod',failed:null,waiting:false}));
   const all=[...own,...rest,...packs];
   // A skin chosen with the former picker lives outside Skinz (C:\\Uploads): it is listed while the Case wears it.
   if(current!==null&&!all.some(e=>plain(e.path)===current))all.push({id:'worn:'+current,key:null,path:skins.current,name:skins.current.slice(skins.current.lastIndexOf('\\')+1),size:0,status:'worn',failed:null,waiting:false});
   return all.map(e=>({...e,current:current!==null&&plain(e.path)===current})).sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  const original=(folder,name)=>(p.game?.folders.find(f=>f.id===folder)?.originals??[]).some(o=>o.name.toLowerCase()===name.toLowerCase());
  const chosen=()=>entries(p.folder).find(e=>e.id===p.chosen)??null;
  // The store differs from what this game took at its start (a file left out at the start is not a pending change).
  const pending=()=>Boolean(p.game)&&(LOCAL_FILE_FOLDERS.some(f=>entries(f.id).some(e=>e.waiting))||p.game.mounted.some(m=>!p.rows.some(r=>r.key===m.key)));
  // The toolbar.
  const fileInput=node('input');fileInput.type='file';fileInput.multiple=true;fileInput.hidden=true;fileInput.setAttribute('aria-label',t('localFiles.upload.label'));
  const skinChoice=skinUse?.hidden!==true,petDeletion=()=>Boolean(pets?.deletion)&&pets.deletion.hidden!==true&&pets.deletion.allowed?.()!==false;
  const uploadButton=button(t('localFiles.action.upload'),async()=>fileInput.click()),downloadButton=button(t('localFiles.action.download'),()=>save(),()=>Boolean(chosen()?.key)&&typeof download==='function'&&p.folder!==VOICE),renameButton=button(t('localFiles.action.rename'),async()=>askRename(),()=>Boolean(chosen()?.key)&&!petsFolder(p.folder)&&p.folder!==VOICE),deleteButton=button(t('localFiles.action.delete'),async()=>askDelete(),()=>Boolean(chosen()?.key)&&(!petsFolder(p.folder)||petDeletion()));
  fileInput.addEventListener('change',()=>{const files=[...(fileInput.files??[])];fileInput.value='';if(files.length&&alive())void add(files);});
  const toolbar=row(uploadButton,downloadButton,renameButton,deleteButton,fileInput);toolbar.dataset.localFilesToolbar='true';toolbar.style.margin='0 0 6px';
  // Places that never change size. stack(): elements that share one place, which is as tall as the tallest of them;
  // show() leaves one of them visible. lines(): a fixed number of text lines, scrolling inside.
  const stack=(...children)=>{const s=node('div');Object.assign(s.style,{display:'grid'});for(const c of children){c.style.gridArea='1 / 1';c.style.minWidth='0';s.append(c);}return s;},show=(element,on)=>{element.style.visibility=on?'visible':'hidden';},lines=(element,count)=>Object.assign(element.style,{boxSizing:'content-box',height:count+'lh',overflowY:'auto',overflowWrap:'anywhere'});
  const banner=node('div'),bannerText=node('span',t('localFiles.pending'));banner.dataset.localFilesBanner='true';banner.setAttribute('role','status');Object.assign(banner.style,{display:'flex',alignItems:'center',gap:'6px',padding:'2px 6px',background:'#ffffe1',border:'1px solid #000'});bannerText.style.flex='1 1 auto';banner.append(bannerText);
  // The two panes: list boxes whose rows are buttons.
  const panes=node('div'),folders=node('div'),right=node('div'),header=node('div'),list=node('div'),note=node('p');
  Object.assign(panes.style,{position:'relative',display:'flex',flexWrap:'wrap',gap:'6px',alignItems:'stretch'});Object.assign(right.style,{flex:'1000 1 300px',minWidth:'0',display:'flex',flexDirection:'column'});
  folders.className='nd-list nd-sunken nd-scroll';folders.setAttribute('role','listbox');folders.setAttribute('aria-label',t('localFiles.folders'));folders.dataset.localFilesFolders='true';Object.assign(folders.style,{flex:'1 0 140px',minWidth:'0',height:'201px',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
  list.className='nd-list nd-sunken nd-scroll';list.setAttribute('role','listbox');list.dataset.localFilesList='true';Object.assign(list.style,{position:'relative',height:'201px',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
  for(const box of [folders,list])for(const type of ['pointerdown','wheel','keydown','touchstart'])box.addEventListener(type,()=>{p.scrollTo=null;},{passive:true}); //the player moves a list: a reopened window stops putting it back
  const COLUMNS=[['name','1 1 190px'],['type','0 1 62px'],['size','0 0 50px'],['status','0 1 215px']],CHECK='0 0 17px',cell=(text,basis,name)=>{const c=node('span',text);c.dataset.column=name;Object.assign(c.style,{flex:basis,minWidth:'0',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',textAlign:name==='size'?'right':'left'});return c;};
  // The check box column, as wide in every folder. In Skinz it is the Case's skin, ticked on the one it wears;
  // a click on a box selects its row and ticks it (the row's own click runs next).
  const box=entry=>{const c=node('span');c.dataset.column='check';Object.assign(c.style,{flex:CHECK,display:'flex',alignItems:'center',minWidth:'0'});const skin=p.folder==='skinz'&&skinChoice;if(!skin&&!(switchable(p.folder)&&entry.status!=='mod'))return c;
   const on=skin?entry.current===true:entry.off!==true,mark=node('span');mark.className='nd-box';mark.style.margin='0';c.className='nd-check';c.setAttribute('aria-checked',String(on));c.dataset.localFilesCheck=String(on);c.append(mark);c.addEventListener('click',()=>{p.ticking=entry.id;});return c;};
  header.setAttribute('aria-hidden','true');header.dataset.localFilesHeader='true';Object.assign(header.style,{flex:'none',position:'sticky',top:'-2px',zIndex:'1',display:'flex',gap:'0 6px',padding:'1px 3px',background:'#d4d0c8',color:'#000',boxShadow:'inset -1px -1px #808080,inset 1px 1px #fff'});header.append(cell('',CHECK,'check'));for(const [name,basis]of COLUMNS)header.append(cell(t('localFiles.column.'+name),basis,name));
  right.append(list);panes.append(folders,right);
  // One note per folder in one place, as tall as the longest; the chosen folder's is the one shown. A folder that
  // takes files ends its note with a short "What files work?" line; the full rules are in the refusal sentences.
  const notes=new Map(listed.map(f=>{const n=node('p',f.accepts?t('localFiles.note.'+f.id):t('localFiles.unsupported.'+f.unsupported));Object.assign(n.style,{margin:'0',whiteSpace:'normal'});n.dataset.supported=String(Boolean(f.accepts));
   if(f.accepts){const works=node('span'),label=node('b',t('localFiles.works'));works.dataset.localFilesWorks='true';Object.assign(works.style,{display:'block',marginTop:'2px',color:'#404040'});label.style.color='#000';works.append(label,' '+t('localFiles.works.'+f.id));n.append(works);}return[f.id,n];})),noteArea=stack(...notes.values());noteArea.style.margin='4px 0 0';
  const option=(label,selected,choose)=>{const b=node('button',label);b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;Object.assign(b.style,{flex:'none',font:'inherit',letterSpacing:'inherit',textAlign:'left',border:'0',borderRadius:'0',margin:'0',padding:'1px 3px',minHeight:'15px',background:selected?'#0a246a':'#fff',color:selected?'#fff':'#000',cursor:'default',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'});b.addEventListener('click',()=>{if(alive())choose();});return b;};
  const move=(box,e)=>{const rows=[...box.querySelectorAll('[role=option]')],at=rows.indexOf(doc.activeElement);if(!rows.length)return false;const to=e.key==='ArrowDown'?Math.min(rows.length-1,at+1):e.key==='ArrowUp'?Math.max(0,at-1):e.key==='Home'?0:e.key==='End'?rows.length-1:-1;if(to<0)return false;e.preventDefault();rows[to].focus();rows[to].click();return true;};
  folders.addEventListener('keydown',e=>{if(move(folders,e))return;if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();(list.querySelector('[aria-selected=true]')??list.querySelector('[role=option]'))?.focus();}});
  list.addEventListener('keydown',e=>{
   if(move(list,e)||p.busy)return;const entry=chosen();
   if(e.key==='ArrowLeft'){e.preventDefault();folders.querySelector('[aria-selected=true]')?.focus();return;}
   if(e.key===' '&&p.folder==='skinz'&&skinChoice&&entry){e.preventDefault();void tick(entry);return;}
   if(e.key===' '&&switchable(p.folder)&&entry){e.preventDefault();toggle(entry);return;}
   if(!entry||!['Delete','F2','Enter'].includes(e.key))return;e.preventDefault();
   if(p.folder===VOICE&&(e.key!=='Delete'||!entry.key)){message(t(entry.key?'localFiles.voice.only':'localFiles.voice.none'));return;}
   if(petsFolder(p.folder)&&e.key==='F2'){message(t('localFiles.petRename'));return;} //a pet's name is in its file; the Petz Profile renames it
   if(!entry.key&&petsFolder(p.folder)){refuse(new LocalFileError('pet-waiting'));return;}
   if(!entry.key){message(t(entry.status==='mod'?'localFiles.readonlyMod':entry.status==='worn'?'localFiles.readonlyWorn':entry.status==='host'?'localFiles.readonlyHost':external(p.folder)?'localFiles.readonlyScene':'localFiles.readonly'));return;}
   if(e.key==='Delete')askDelete();else if(e.key==='F2')askRename();else void save();
  });
  // A question (delete, replace) and the rename box: one at a time, laid over the top of the lists.
  const question=node('div'),questionText=node('span'),questionButtons=node('span');question.dataset.localFilesConfirm='true';question.setAttribute('role','alertdialog');question.setAttribute('aria-label',t('localFiles.title'));Object.assign(question.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});Object.assign(questionText.style,{flex:'1 1 240px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});Object.assign(questionButtons.style,{display:'flex',gap:'6px',flexWrap:'wrap'});question.append(questionText,questionButtons);
  const renameRow=node('div'),renameLabel=node('span'),renameInput=node('input'),renameOk=button(t('localFiles.action.ok'),()=>rename()),renameCancel=button(t('localFiles.action.cancel'),async()=>{p.renaming=null;render();focusList();});renameRow.dataset.localFilesRename='true';Object.assign(renameRow.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});
  renameInput.type='text';renameInput.className='nd-edit nd-sunken';renameInput.maxLength=LOCAL_FILE_LIMITS.nameLength;renameInput.spellcheck=false;Object.assign(renameInput.style,{flex:'1 1 160px',height:'21px',minWidth:'0'});Object.assign(renameLabel.style,{flex:'0 1 auto',overflowWrap:'anywhere'});renameRow.append(renameLabel,renameInput,renameOk,renameCancel);controls.push({element:renameInput,allowed:()=>true});
  renameInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!p.busy)void rename();}});
  const drop=node('div'),dropIdle=node('span',t('localFiles.drop')),dropOver=node('span',t('localFiles.dropActive')),progress=node('p'),status=node('p'),results=node('div'),usage=node('p');drop.dataset.localFilesDrop='true';drop.append(stack(dropIdle,dropOver));show(dropOver,false);Object.assign(drop.style,{margin:'6px 0 0',padding:'4px 6px',border:'1px dashed #808080'});
  progress.dataset.localFilesProgress='true';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');Object.assign(progress.style,{margin:'0'});show(progress,false);
  status.dataset.localFilesStatus='true';status.setAttribute('role','status');Object.assign(status.style,{margin:'0',whiteSpace:'pre-wrap'});lines(status,2);lines(progress,2);
  const statusArea=stack(status,progress);statusArea.style.margin='6px 0 0';
  results.dataset.localFilesResults='true';results.setAttribute('role','log');results.setAttribute('aria-label',t('localFiles.results'));results.className='nd-scroll';Object.assign(results.style,{margin:'6px 0 0',padding:'2px 4px',background:'#fff',border:'1px solid #808080'});
  lines(results,4);usage.dataset.localFilesUsage='true';Object.assign(usage.style,{margin:'6px 0 0',color:'#404040'});lines(usage,2);
  // Reload game, left, mirrors Close, right: always there; while it cannot be pressed, the reason stands between them.
  const footer=node('div'),reloadButton=button(t('localFiles.action.reload'),()=>reload(),()=>reloadWhy()===''),reloadReason=node('span'),closeButton=classicPushButton(doc,t('localFiles.action.close'));reloadButton.dataset.localFilesReload='true';reloadReason.dataset.localFilesReloadReason='true';reloadReason.id='local-files-reload-reason';reloadButton.setAttribute('aria-describedby',reloadReason.id);
  Object.assign(reloadReason.style,{flex:'1 1 auto',minWidth:'0',color:'#404040',overflowWrap:'anywhere'});Object.assign(footer.style,{display:'flex',flexWrap:'nowrap',alignItems:'center',gap:'6px',marginTop:'10px'});closeButton.addEventListener('click',close);footer.append(reloadButton,reloadReason,closeButton);
  const intro=node('p',t('localFiles.intro'));Object.assign(intro.style,{margin:'0',alignSelf:'center'});const top=stack(intro,banner);top.style.margin='0 0 6px';panes.append(question,renameRow);
  body.append(top,toolbar,panes,noteArea,statusArea,drop,results,usage,footer);
  overlay.addEventListener('keydown',e=>{e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();if(p.question&&!p.busy)answer(false);else if(p.renaming){p.renaming=null;render();focusList();}else close();return;}
   if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x=>!x.disabled&&!x.hidden&&x.tabIndex!==-1&&x.offsetParent!==null&&view.getComputedStyle(x).visibility!=='hidden');if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  // Files dropped anywhere on the window are added; the page itself never opens a dropped file.
  let over=0;const dragging=e=>[...(e.dataTransfer?.types??[])].includes('Files');
  overlay.addEventListener('dragenter',e=>{if(!dragging(e))return;e.preventDefault();over++;show(dropIdle,false);show(dropOver,true);drop.style.background='#ffffe1';});
  overlay.addEventListener('dragover',e=>{if(!dragging(e))return;e.preventDefault();e.dataTransfer.dropEffect=p.busy?'none':'copy';});
  const calm=()=>{over=0;show(dropOver,false);show(dropIdle,true);drop.style.background='';};
  overlay.addEventListener('dragleave',e=>{if(dragging(e)&&--over<=0)calm();});
  overlay.addEventListener('drop',e=>{if(!dragging(e))return;e.preventDefault();calm();const files=[...(e.dataTransfer.files??[])];if(files.length&&alive()&&!p.busy)void add(files);});
  function enable(){for(const {element,allowed}of controls)element.disabled=p.busy||!allowed();dialog.setAttribute('aria-busy',String(p.busy));const focused=doc.activeElement;if(alive()&&(!focused||focused===doc.body||!focused.isConnected||focused.disabled&&dialog.contains(focused)))dialog.focus();}
  function message(text){status.textContent=text;status.style.color='';}
  // Why Reload game cannot be pressed now ('' when it can).
  function reloadWhy(){return typeof restart!=='function'?t('localFiles.reload.unavailable'):!running()?t('localFiles.reload.notRunning'):p.busy?t(p.adding?'localFiles.reload.adding':'localFiles.reload.busy'):p.question?t('localFiles.reload.question'):p.renaming?t('localFiles.reload.renaming'):'';}
  // Reload game: the game saves, closes and starts again (restart). What the window shows goes with it (the folder, the
  // chosen row, where both lists are scrolled, what happened to the files added last), so that it opens again as it was.
  async function reload(){
   if(!alive()||reloadWhy())return;
   const place={folder:p.folder,chosen:p.chosen,list:Math.round(list.scrollTop),folders:Math.round(folders.scrollTop),results:p.results.slice(-RESULTS_KEPT).map(({kind,name,text,code,folder,ready})=>({kind,name,text,code,folder,ready}))};
   p.busy=true;render();try{await restart(place);}catch(reason){try{onError(reason);}catch{}}finally{if(alive()){p.busy=false;render();}}
  }
  function refuse(reason){status.textContent=browserLocalFileRefusal(reason,t);status.style.color='#a00000';status.dataset.code=typeof reason?.code==='string'?reason.code:'other';if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}}
  const focusList=()=>(list.querySelector('[aria-selected=true]')??list.querySelector('[role=option]')??dialog).focus({preventScroll:true});
  const pause=()=>new Promise(resolve=>view.setTimeout(resolve,0));
  async function refresh(){
   p.voice=voiceEngine?await Promise.resolve().then(()=>voiceEngine.usage()).catch(reason=>{try{onError(reason);}catch{}return null;}):null;
   const stored=await p.store.list();setBrowserLocalFilesActive(storage,stored.length);setBrowserLocalBreedsActive(storage,stored);p.rows=stored;p.off=readBrowserLocalFilesOff(storage);
   const owner=game();if(!owner){p.game=null;p.gameFailed=running();return;}
   try{p.game=await owner.snapshot();p.gameFailed=false;}catch(reason){p.game=null;p.gameFailed=true;try{onError(reason);}catch{}}
   p.rows=[...stored,...(p.game?.playscenes??[])];
  }
  // One operation at a time; whatever happens, the lists are read again afterwards.
  async function run(work){
   if(!alive()||p.busy||!p.store)return;p.busy=true;p.question=null;p.renaming=null;message('');delete status.dataset.code;progress.textContent=t('localFiles.progress.working');show(status,false);show(progress,true);render();let text='';
   try{text=await work()??'';}catch(reason){if(alive())refuse(reason);}
   finally{if(alive()){p.busy=false;show(progress,false);show(status,true);try{await refresh();}catch(reason){refuse(reason);}if(text)message(text);render();}}
  }
  // The running game takes a skin with a name of its own at once; false means the next start.
  async function sync(folder,name){if(!localFileFolder(folder)?.live)return false;try{return(await game()?.sync({folder,name}))?.applied===true;}catch(reason){try{onError(reason);}catch{}return false;}}
  function result(kind,name,text,fields={}){p.results.push({kind,name,text,...fields});if(p.results.length>64)p.results.shift();}
  async function keep(found,replace){
   if(external(found.folder)){
    const made=await scene('add',{name:found.name,bytes:found.bytes,replace});
    result(replace?'replaced':'added',made.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:made.name,folder:t('localFiles.folder.'+found.folder),note:t('localFiles.note.sceneReady')+(made.supplied>0?t('localFiles.note.sceneFiles'):'')}),{folder:found.folder,ready:true});
    p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,made.name);return;
   }
   let about='';
   if(found.kind==='cat'||found.kind==='dog'){
    const tools=await loadLocalBreedTools(),others=[],d=found.info,parent=String(d.parent).replace(/\.(cat|dog)$/i,'');
    for(const r of (await p.store.list()).filter(r=>(r.folder==='catz'||r.folder==='dogz')&&r.key!==localFileKey(found.folder,found.name))){const other=await p.store.read(r.key);if(other)others.push(tools.inspect(other.name,other.bytes));}
    const clash=tools.clash(d,others);if(clash)throw new LocalFileError('breed:'+clash.code,clash.detail);
    about=(found.renamed?t('localFiles.note.breedNamed',{name:found.name}):'')+' '+t('customBreeds.accepted',{name:d.breedName,parent,id:d.id})+(d.petz4?' '+t('customBreeds.petz4',{name:d.breedName,parent}):'')+(d.replaces?' '+t('customBreeds.replaces',{name:d.breedName,parent}):'')+(d.palette!==null&&!(await p.store.list()).some(r=>r.folder==='palettes'&&r.name.toLowerCase()===(d.palette+'.bmp').toLowerCase())?' '+t('customBreeds.palette.missing',{name:d.breedName,palette:d.palette}):'');
   }
   const now=nativeUnixTime(Date.now());await p.store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{ctime:now,mtime:now},replace});
   const ready=await sync(found.folder,found.name),notes=about+(found.converted?t(found.kind==='skin'?'localFiles.note.convertedSkin':'localFiles.note.convertedMusic'):'')+t(ready?'localFiles.note.ready':running()?'localFiles.note.restart':'localFiles.note.start');
   result(replace?'replaced':'added',found.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+found.folder),note:notes}),{folder:found.folder,ready});
   p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,found.name);
  }
  // A pet: the import of its game (Petz 3 and Petz 4 share the Petz 3 importer; the Petz 4 row is used where only it is
  // allowed), under that Import From row's restriction. given: the files the import takes, file: the one named.
  const versionText=version=>t('localFiles.version.'+version),petLabel=pet=>pet.breed?t('localFiles.pet.name',{name:pet.name,breed:pet.breed}):pet.name,importable=version=>pets?.hidden?.(version)!==true&&pets?.allowed?.(version)!==false;
  async function addPet(found,given,file){
   const version=found.version==='petz3'&&!importable('petz3')&&importable('petz4')?'petz4':found.version;
   const from=versionText(found.version==='petz3'?'petz34':found.version); //a Petz 3 or Petz 4 pet: the bytes cannot say which
   if(!importable(version))throw new LocalFileError('import-not-allowed',from);
   progress.textContent=t('localFiles.progress.importing',{name:file.name});
   if(version==='petz5'){
    if(entries('petz').some(e=>e.file.toLowerCase()===file.name.toLowerCase()))throw new LocalFileError('pet-exists');
    const made=await pets.importPetz5(file,found.pet);if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'pet-store');
    result('added',file.name,t('localFiles.result.petImported',{name:file.name,pet:petLabel(found.pet)}),{code:'pet-imported',folder:'petz',ready:false});p.folder='petz';p.chosen='pet:'+file.name.toLowerCase();return;
   }
   const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');
   const made=await owner.pets('import',{version,files:given});if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');
   result(made.imported?'added':'refused',file.name,t(made.imported?'localFiles.result.petImportedNow':'localFiles.result.petNotImported',{name:file.name,pet:petLabel(found.pet),version:from}),{code:made.imported?'pet-imported-now':'pet-not-imported',folder:'petz',ready:true});p.folder='petz';
  }
  const refusedLine=(name,reason)=>{result('refused',name,t('localFiles.result.refused',{name,reason:browserLocalFileRefusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}};
  async function add(files){
   p.adding=true;try{await run(async()=>{
    p.results=[];const taken=files.slice(0,MAX_AT_ONCE),conflicts=[],dogz=[];
    for(const [index,file]of taken.entries()){
     if(!alive())return'';progress.textContent=t('localFiles.progress.reading',{name:file.name,index:index+1,total:taken.length});await pause();
     try{
      if(file.size>LOCAL_FILE_LIMITS.fileBytes)throw new LocalFileError('too-large',String(LOCAL_FILE_LIMITS.fileBytes/MiB));
      const given=new Uint8Array(await file.arrayBuffer());if(localFileNeedsBreedTools(file.name,given))await loadLocalBreedTools();
      let found;
      try{found=identifyLocalFile(file.name,given);}catch(reason){
       // Not a content file: a pet of a game Import From knows goes to Petz. A Dogz 1.0 dog (dogz.ini and saved.lnz, and the
       // Dogz.exe of their folder if it comes) is imported after the other files, as one.
       const pet=pets&&['pet','unknown','program'].includes(reason?.code)?identifyLocalPetFile(file.name,given):null;
       if(pet?.version==='dogz1'||!pet&&['program','unknown'].includes(reason?.code)&&/^dogz\.exe$/i.test(file.name)&&pets){dogz.push({pet,file,given,reason});continue;}
       if(!pet)throw reason;
       await addPet(pet,[{name:file.name,bytes:given,mtime:file.lastModified}],file);continue;
      }
      const key=localFileKey(found.folder,found.name),rows=external(found.folder)?p.rows:await p.store.list(),mine=rows.some(r=>r.key===key),theirs=original(found.folder,found.name);
      if(theirs&&external(found.folder))throw new LocalFileError('scene-original');
      if(mine||theirs||conflicts.some(c=>c.key===key)){conflicts.push({found,key,mine,game:theirs});continue;}
      await keep(found,false);
     }catch(reason){refusedLine(file.name,reason);}
    }
    // The importer reads a dog's dogz.ini and saved.lnz by those names from one folder, the shared C:\Uploads here: the two
    // are taken only together, so that it never reads another dog's colours left there by an earlier import.
    const ini=dogz.filter(d=>d.pet&&!d.pet.part),colours=dogz.filter(d=>d.pet?.part==='colours');
    if(ini.length&&colours.length){
     const [dog]=ini,[lnz]=colours;try{await addPet(dog.pet,[{name:'dogz.ini',bytes:dog.given,mtime:dog.file.lastModified},{name:'saved.lnz',bytes:lnz.given,mtime:lnz.file.lastModified}],dog.file);}catch(reason){refusedLine(dog.file.name,reason);}
     for(const d of [...ini.slice(1),...colours.slice(1)])refusedLine(d.file.name,new LocalFileError('dogz-one'));
    }else{const part=ini.length+colours.length>0;for(const d of dogz)refusedLine(d.file.name,part?new LocalFileError('dogz-companion'):d.reason);}
    if(files.length>taken.length)result('refused','',t('localFiles.result.tooMany',{count:taken.length}),{code:'too-many'});
    if(conflicts.length)p.next={kind:'replace',conflicts};
    return'';
   });}finally{p.adding=false;}
   if(alive()&&p.next){p.question=p.next;p.next=null;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();}
   else if(alive()&&p.results.length&&body.scrollHeight>body.clientHeight)body.scrollTop=Math.max(0,results.offsetTop-body.offsetTop-8);
  }
  // Deleting a breed: the running game is asked whether one of the player's pets is of it, and the question says so.
  function askDelete(){
   if(petsFolder(p.folder))return askDeletePet();
   const entry=chosen();if(!entry?.key||p.busy)return;p.renaming=null;
   const ask=pets=>{p.question={kind:'delete',entry,pets};render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();},owner=game();
   if(prepared(p.folder)&&offered(p.folder)&&entry.status==='own'&&typeof owner?.switch==='function'){void Promise.resolve().then(()=>owner.switch({ask:true,untick:{folder:p.folder,name:entry.name}})).then(made=>made?.code==='breed-pet',()=>false).then(pets=>{if(alive()&&!p.busy&&chosen()?.id===entry.id)ask(pets);});return;}
   ask(false);
  }
  // Deleting a pet: what the game would refuse is said at once (the game asks again when it removes the pet); otherwise
  // the question, with the warning Cheat Options' Delete pet... gave.
  function askDeletePet(){
   const entry=chosen();if(!entry||p.busy)return;p.renaming=null;
   const why=!petDeletion()?'pet-delete-not-allowed':!entry.key?'pet-waiting':entry.pet?.id===null?'pet-not-loaded':entry.pet?.leave===false?'pet-mother':null;
   if(why){p.question=null;render();refuse(new LocalFileError(why));return;}
   p.question={kind:'delete',entry,pets:false};render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();
  }
  function askRename(){const entry=chosen();if(!entry?.key||p.busy||petsFolder(p.folder)||p.folder===VOICE)return;p.question=null;p.renaming=entry;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);renameInput.value=entry.name.replace(/\.[^.]+$/,'');renameInput.focus();renameInput.select();}
  function answer(yes){
   const q=p.question;if(!q||p.busy)return;p.question=null;
   if(q.kind==='delete'){if(!yes){render();focusList();return;}
    void run(async()=>{if(p.folder===VOICE){const freed=await voiceEngine.remove();p.chosen=null;return t('localFiles.done.deletedVoice',{size:size(freed?.bytes??q.entry.size)});}
     if(petsFolder(p.folder)){const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');const made=await owner.pets('remove',{file:q.entry.file});if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');p.chosen=null;return t('localFiles.done.deletedPet',{name:made.name??q.entry.name});}
     if(external(p.folder)){await scene('remove',{name:q.entry.name});await carry(p.folder,q.entry.name);p.chosen=null;return t('localFiles.done.deletedScene',{name:q.entry.name});}
     await p.store.remove(q.entry.key);await sync(p.folder,q.entry.name);await carry(p.folder,q.entry.name);p.chosen=null;return t(q.entry.status==='replaced'?'localFiles.done.deletedRestored':'localFiles.done.deleted',{name:q.entry.name});}).then(()=>{if(alive())focusList();});return;}
   void run(async()=>{for(const c of q.conflicts){if(!yes){result('skipped',c.found.name,t('localFiles.result.skipped',{name:c.found.name}),{code:'skipped'});continue;}
    try{await keep(c.found,true);}catch(reason){result('refused',c.found.name,t('localFiles.result.refused',{name:c.found.name,reason:browserLocalFileRefusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});}}return'';}).then(()=>{if(alive())focusList();});
  }
  async function rename(){
   const entry=p.renaming;if(!entry)return;const kind=localFileFolder(p.folder).accepts,ending=LOCAL_FILE_KINDS[kind].extension,typed=renameInput.value.trim(),folder=p.folder;
   await run(async()=>{
    const name=localFileName((typed.toLowerCase().endsWith(ending)?typed.slice(0,-ending.length):typed)+ending,kind);
    if(name===entry.name)return'';
    if(name.toLowerCase()!==entry.name.toLowerCase()&&original(folder,name))throw new LocalFileError(external(folder)?'scene-original':'original-name');
    if(external(folder)){const made=await scene('rename',{name:entry.name,to:name});await carry(folder,entry.name,made.name);p.chosen='own:'+localFileKey(folder,made.name);return t('localFiles.done.renamed',{old:entry.name,name:made.name});}
    await p.store.rename({key:entry.key,name});await sync(folder,entry.name);await sync(folder,name);await carry(folder,entry.name,name);p.chosen='own:'+localFileKey(folder,name);
    return t('localFiles.done.renamed',{old:entry.name,name});
   });
   if(alive())focusList();
  }
  // Ticking a skin: the running game runs Select Skinz's own command with this skin as its answer.
  async function useSkin(){
   const entry=chosen();if(!entry||p.folder!=='skinz'||!skinChoice||p.busy)return;
   if(skinUse?.allowed?.()===false){refuse(new LocalFileError('skin-not-allowed'));return;}
   await run(async()=>{const owner=game();if(typeof owner?.skin!=='function')throw new LocalFileError('game-unavailable');const made=await owner.skin({path:entry.path});if(made?.ok!==true)throw new LocalFileError(typeof made?.code==='string'?made.code:'other');return t('localFiles.done.skinUsed',{name:entry.name});});
   if(alive())focusList();
  }
  // A switched folder's box: off keeps the file out of the next game, on brings it back. A file the game needs stays on.
  // A folder whose boxes switch off the game's offer (offer) asks the running game, which refuses a box while it uses
  // the content and otherwise applies it at once; nothing waits for a restart there.
  function toggle(entry){
   delete status.dataset.code;
   // The pig's or the bunny's box: whether that animal is adoptable, used when the game starts again. It stays ticked
   // while the player keeps one (the running game's roster, read when the window took its snapshot).
   if(pigsFolder(p.folder)){
    const animal=PIG_BUNNY_OFF[p.folder][2];
    if(!pigsBunnies||pigsBunnies.allowed?.()===false){refuse(new LocalFileError('pigs-not-allowed'));return;}
    if(!entry.off&&p.game?.pigsBunnies?.[animal]===true){refuse(new LocalFileError('off-'+animal+'-pet'));return;}
    pigsBunnies.set(animal,entry.off);p.chosen=entry.id;message(t('localFiles.done.'+animal+(entry.off?'On':'Off')));render();focusList();return;
   }
   if(switches?.allowed?.()===false){refuse(new LocalFileError('switch-not-allowed'));return;}
   const kept=localFileKept(p.folder,entry.name);if(!entry.off&&kept){message(t('localFiles.kept.'+kept,{name:entry.name}));status.dataset.code='kept';return;}
   const next=new Set(p.off),key=localFileOffKey(p.folder,entry.name),folder=p.folder;if(entry.off)next.delete(key);else next.add(key);
   if(offered(folder)){
    void run(async()=>{
     const owner=game();if(typeof owner?.switch!=='function')throw new LocalFileError('game-unavailable');
     const made=await owner.switch({off:[...next],untick:entry.off?null:{folder,name:entry.name}});
     if(made?.ok!==true){const code=typeof made?.code==='string'?made.code:'other';throw new LocalFileError(BROWSER_LOCAL_FILE_REFUSALS.has('off-'+code)?'off-'+code:code,entry.name);}
     try{p.off=writeBrowserLocalFilesOff(storage,next);}catch(reason){try{await owner.switch({off:[...p.off],untick:null});}catch{}try{onError(reason);}catch{}throw new LocalFileError('browser-quota');}
     p.chosen=entry.id;return t((entry.off?'localFiles.done.onNow.':'localFiles.done.offNow.')+(PETZ_SPECIES.some(s=>s.key===folder)?'breed':folder),{name:entry.label??entry.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   try{p.off=writeBrowserLocalFilesOff(storage,next);}catch(reason){refuse(new LocalFileError('browser-quota'));try{onError(reason);}catch{}return;}
   p.chosen=entry.id;message(t(entry.off?'localFiles.done.on':'localFiles.done.off',{name:entry.name}));render();focusList();
  }
  // A file that was deleted or renamed takes its box along: the old name is ticked again for whatever comes next.
  async function carry(folder,name,to=null){
   const key=localFileOffKey(folder,name);if(!p.off.has(key))return;const next=new Set(p.off);next.delete(key);if(to!==null)next.add(localFileOffKey(folder,to));
   try{p.off=writeBrowserLocalFilesOff(storage,next);if(offered(folder))await game()?.switch?.({off:[...next],untick:null});}catch(reason){try{onError(reason);}catch{}}
  }
  // Choosing a breed the loader left out says why, in its words; one whose palette is not here says which to add.
  function explain(entry){
   const told=entry.waiting?null:entry.breed;if(!told)return;delete status.dataset.code;
   if(told.failed){status.textContent=t('customBreeds.refused.'+told.failed.code,{detail:String(told.failed.detail??'').slice(0,80)});status.style.color='#a00000';status.dataset.code='breed:'+told.failed.code;}
   else if(told.mounted.palette&&!told.mounted.paletteFound)message(t('customBreeds.palette.missing',{name:told.mounted.breedName,palette:told.mounted.palette}));
  }
  // The Case always wears one skin: the ticked one stays ticked until another is.
  function tick(entry){if(entry.current){message(t('localFiles.skinKeep'));return Promise.resolve();}p.chosen=entry.id;return useSkin();}
  // A pet's download is its saved file as the game's folder holds it (game().pets read).
  async function petFile(entry){const owner=game();if(typeof owner?.pets!=='function')throw new LocalFileError('game-unavailable');const made=await owner.pets('read',{file:entry.file});if(made?.ok!==true||!(made.bytes instanceof Uint8Array))throw new LocalFileError('missing');return made;}
  async function save(){const entry=chosen();if(!entry?.key||typeof download!=='function'||p.folder===VOICE)return;await run(async()=>{const file=petsFolder(p.folder)?await petFile(entry):external(p.folder)?await scene('read',{name:entry.name}):await p.store.read(entry.key);if(!file)throw new LocalFileError('missing');download({name:file.name,bytes:file.bytes});return t('localFiles.done.downloaded',{name:file.name});});if(alive())focusList();}
  function render(){
   if(!alive())return;
   const focusFolders=folders.contains(doc.activeElement),focusFiles=list.contains(doc.activeElement),where=localFileFolder(p.folder),rows=entries(p.folder);
   if(!rows.some(e=>e.id===p.chosen))p.chosen=null;
   const listTop=p.scrollTo?.list??list.scrollTop,foldersTop=p.scrollTo?.folders??folders.scrollTop; //scrollTo: where a reopened window's lists were
   folders.replaceChildren();for(const f of listed){const mine=f.id===VOICE?0 /*its size is in its row and in the usage line*/:petsFolder(f.id)?petEntries().length:p.rows.filter(r=>r.folder===f.id).length,b=option(t('localFiles.folder.'+f.id)+(mine?' ('+mine+')':''),f.id===p.folder,()=>{if(p.busy)return;p.folder=f.id;p.chosen=f.id===VOICE?'voice:engine':null; /*its one row*/p.question=null;p.renaming=null;render();});b.dataset.localFilesFolder=f.id;folders.append(b);}
   list.replaceChildren(header);list.setAttribute('aria-label',t('localFiles.files',{folder:t('localFiles.folder.'+p.folder)}));header.querySelector('[data-column=status]').textContent=t(petsFolder(p.folder)?'localFiles.column.where':'localFiles.column.status'); //a pet's place, not whose it is
   // Whose a file is, and what the box cannot show: a change waiting for a reload, a file left out, a breed's state. On or
   // off (and, in Skinz, the skin the Case wears) is the box's to show.
   for(const entry of rows){
    const selected=entry.id===p.chosen,pet=petsFolder(p.folder),whose=t((pet?'localFiles.status.pet.':'localFiles.status.')+entry.status),state=entry.failed?t('localFiles.status.failed',{status:whose,code:entry.failed}):entry.waiting?t('localFiles.status.waiting',{status:whose}):entry.breed?.failed?t('localFiles.status.breedFailed',{status:whose}):entry.breed?.mounted?.palette?t(entry.breed.mounted.paletteFound?'localFiles.status.palette':'localFiles.status.paletteMissing',{status:whose,palette:entry.breed.mounted.palette}):whose,texts=[entry.label??entry.name,t(pet?'localFiles.type.pet.'+entry.kind:'localFiles.type.'+p.folder),entry.size?size(entry.size):'',state];
    const b=option('',selected,()=>{const now=Date.now(),twice=p.clicked?.id===entry.id&&now-p.clicked.at<500;p.clicked={id:entry.id,at:now}; /*a click redraws the rows, so the browser reports no double click: two clicks on one row within half a second are one*/p.chosen=entry.id;if(p.question?.kind==='delete')p.question=null;p.renaming=null;render();const boxed=p.ticking===entry.id;p.ticking=null;if(p.busy)return;if(p.folder==='skinz'&&skinChoice&&(boxed||twice)){p.clicked=null;void tick(entry);}else if(boxed&&switchable(p.folder))toggle(entry);else explain(entry);});b.style.display='flex';b.style.gap='0 6px';b.title=pet?entry.file:entry.name;b.setAttribute('aria-label',t('localFiles.row',{name:texts[0],type:texts[1],size:texts[2],status:texts[3]}));
    b.dataset.localFilesRow=pet?entry.file:entry.name;b.dataset.status=entry.status;b.dataset.waiting=String(entry.waiting);b.dataset.current=String(entry.current===true);b.dataset.off=String(entry.off===true);if(entry.breed)b.dataset.breed=entry.breed.failed?'failed:'+entry.breed.failed.code:'mounted';if(entry.off&&!selected)b.style.color='#808080';if(entry.failed)b.dataset.failed=entry.failed;b.append(box(entry));COLUMNS.forEach(([name,basis],i)=>b.append(cell(texts[i],basis,name)));list.append(b);
   }
   if(!rows.length){const empty=node('div',t(p.loaded?'localFiles.empty':'localFiles.loading'));empty.style.padding='2px 3px';empty.style.color='#808080';list.append(empty);}
   for(const [id,n]of notes){show(n,id===p.folder);if(id===p.folder)n.dataset.localFilesNote='true';else delete n.dataset.localFilesNote;}
   show(banner,pending());show(intro,!pending());const why=reloadWhy();reloadReason.textContent=why;reloadButton.title=why;
   const q=p.question;question.style.display=q?'flex':'none';questionButtons.replaceChildren();
   for(let i=controls.length-1;i>=0;i--)if(!controls[i].element.isConnected&&controls[i].question)controls.splice(i,1);
   if(q){
    const ask=(label,yes)=>{const b=button(label,async()=>answer(yes));controls.at(-1).question=true;questionButtons.append(b);return b;};
    if(q.kind==='delete'){questionText.textContent=p.folder===VOICE?t(voiceEngine.on()?'localFiles.confirm.deleteVoiceOn':'localFiles.confirm.deleteVoice',{size:size(q.entry.size)}):t(petsFolder(p.folder)?'localFiles.confirm.deletePet':q.pets?'localFiles.confirm.deleteBreedPets':external(p.folder)?'localFiles.confirm.deleteScene':q.entry.status==='replaced'?'localFiles.confirm.deleteReplaced':'localFiles.confirm.delete',{name:q.entry.name});ask(t('localFiles.action.delete'),true);ask(t('localFiles.action.cancel'),false);}
    else{const theirs=q.conflicts.filter(c=>c.game&&!c.mine).map(c=>c.found.name),mine=q.conflicts.filter(c=>c.mine||!c.game).map(c=>c.found.name);questionText.textContent=[theirs.length?t('localFiles.confirm.replaceOriginal',{names:i18n.list(theirs)}):'',mine.length?t('localFiles.confirm.replaceOwn',{names:i18n.list(mine)}):''].filter(Boolean).join('\n');ask(t('localFiles.action.replace'),true);ask(t('localFiles.action.skip'),false);}
    question.dataset.kind=q.kind;
   }
   renameRow.style.display=p.renaming?'flex':'none';if(p.renaming){const label=t('localFiles.rename.label',{name:p.renaming.name});renameLabel.textContent=label;renameInput.setAttribute('aria-label',label);}
   results.replaceChildren();if(!p.results.length){results.textContent=t('localFiles.results.empty');results.style.color='#808080';}else results.style.color='';for(const r of p.results){const line=node('div',r.text);line.dataset.result=r.kind;line.dataset.name=r.name;if(r.code)line.dataset.code=r.code;if(r.folder)line.dataset.folder=r.folder;if(r.ready!==undefined)line.dataset.ready=String(r.ready);if(r.kind==='refused'||r.code==='pet-refused')line.style.color='#a00000';results.append(line);}
   const left=p.game?.failed.filter(f=>!p.rows.some(r=>r.folder===f.folder&&r.name===f.name))??[];
   const counted=p.rows.filter(r=>!external(r.folder)); //the store's own files: playscenes are kept with the game's
   usage.textContent=t('localFiles.usage',{files:t('localFiles.count',{count:counted.length}),size:megabytes(counted.reduce((n,r)=>n+r.size,0)),limit:limits.totalBytes/MiB})+(p.voice?.bytes?' '+t('localFiles.usage.voice',{size:size(p.voice.bytes)}):'')+(p.gameFailed&&!p.game?' '+t('localFiles.gameUnavailable'):'')+(!running()?' '+t('localFiles.notRunning'):'')+(left.length?' '+t('localFiles.leftOut',{code:left[0].code,names:i18n.list(left.map(f=>f.name||'?').slice(0,4))}):'');
   // The lists keep their place and show the chosen row; again two frames later, once a phone layout has resized the rows.
   // A reopened window's place (scrollTo) is applied again each frame until the list is tall enough to hold it: a phone
   // layout sizes the rows only once it has laid out the game area, which at a start can take longer.
   const place=()=>{folders.scrollTop=foldersTop;list.scrollTop=listTop;const shown=list.querySelector('[aria-selected=true]');if(shown){const top=shown.offsetTop-header.offsetHeight,bottom=shown.offsetTop+shown.offsetHeight;if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;}},drawn=++p.drawn;
   const again=()=>{if(!alive()||drawn!==p.drawn)return;place();if(p.scrollTo&&Math.abs(list.scrollTop-listTop)>1&&Date.now()<p.scrollTo.until)view.requestAnimationFrame(again);else p.scrollTo=null;};
   place();view.requestAnimationFrame(()=>view.requestAnimationFrame(again));
   if(focusFolders)folders.querySelector('[aria-selected=true]')?.focus({preventScroll:true});else if(focusFiles)focusList();
   const first=list.querySelector('[role=option]');if(first&&!list.querySelector('[tabindex="0"]'))first.tabIndex=0;
   enable();
  }
  overlay.append(dialog);container.append(overlay);active=p;dialog.focus();render();
  try{p.store=await openStore();if(!alive()){p.store.close();return;}await refresh();p.loaded=true;}catch(reason){if(alive()){p.loaded=true;refuse(reason);status.textContent=t('localFiles.error.open',{message:browserLocalFileRefusal(reason,t)});for(const c of controls)c.allowed=()=>false;}}
  // Reopened after Reload game: the chosen row again, both lists where they were (for up to three seconds, until a phone
  // layout has resized the rows, or until the player touches a list), the focus on that row.
  // The game area is inert while the game is in a save or a task of its own (browser-native-save-boundary.js), as it is
  // for the first seconds of a start: a window opened then is refused the focus, and the boundary gives the focus back
  // to what had it before (the game's picture, or the window's frame). The window takes it once the game area answers
  // again: on the second frame that finds it so, after the boundary's own giving back.
  if(alive()){
   if(back){p.chosen=back.chosen;p.scrollTo={list:back.list,folders:back.folders,until:Date.now()+3000};}render();
   const aim=()=>{if(back?.chosen&&list.querySelector('[aria-selected=true]'))focusList();else folders.querySelector('[aria-selected=true]')?.focus();};
   const answering=answered=>{if(!alive())return;const inert=dialog.closest('[inert]')!==null;if(inert||!answered)view.requestAnimationFrame(()=>answering(!inert));else if(doc.activeElement===dialog||!dialog.contains(doc.activeElement))aim();};
   aim();if(dialog.closest('[inert]'))answering(false);
  }
 }
 return{open,close,get isOpen(){return active!==null;}};
}
