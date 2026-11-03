import {createUiAvailability} from './ui-availability.js';
import {createBrowserErrorReport} from './browser-error-report.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {nativeUnixTime} from './browser-system-time.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserRateOverlaySetting,createBrowserRateOverlay} from './browser-rate-overlay.js';
import {BROWSER_FPS_OVERLAY_CONTROL,createBrowserVoiceFeedbackSetting,browserVoiceFeedbackHidden,createBrowserWeatherFastSetting,createBrowserPigsBunniesSetting} from './browser-general-options-extension.js';
import {browserImportPetKeys} from './browser-application-menu-platform.js';
import {createBrowserHelpViewer} from './browser-help-viewer.js';
import {browserHelpPortTopic,loadBrowserHelpPage} from './browser-help-content.js';
import {createBrowserOptionsPanels} from './browser-options-panels.js';
import {createBrowserBackgroundMute,BROWSER_BACKGROUND_MUTE_CONTROL} from './browser-sound-options.js';
import {resetBrowserGame} from './browser-game-reset.js';
import {createBrowserPicturePicker} from './browser-picture-picker.js';
import {createBrowserOpenFilePicker} from './browser-open-file-picker.js';
// User activation creates/resumes audio before asynchronous resource preload.
// skipPregame launches on mount without activation, so audio resumes on the first pointer or key input.
// The Application runs in a dedicated worker when the page is cross-origin
// isolated; ?runtime=main, or a page without isolation, runs it on this thread.
// Run is centred over the game area until launch; loading progress (loader
// transport events, then startup phases) replaces it until the first update.
// File > Import From > Petz 5 Pet (.pet)... asks this page to pick the file.
// WinHelpA (Help > Help... and the dialogs' Help buttons) asks this page to show its help viewer.
// Back up and Restore (port additions) move every stored pet, Editor
// playscene and photo through one ZIP (browser-player-backup.js, loaded on first use).
// The original reads its pet and playscene folders only at startup, and a
// running game's own later saves would conflict with restored names, so
// Restore runs only while no game runs: before Run, or after Close game.
const BACKUP_PHASES=['idle','playing','stopped','closed'],RESTORE_PHASES=['idle','closed'];
export function mountNativeApplicationPage(root,{uiConfiguration={},helpMenu=null}={}){
 const availability=createUiAvailability(uiConfiguration);
 const doc=root.ownerDocument,view=doc.defaultView;if(!doc||!view)throw Error('Game page requires a DOM owner.');
 const page=doc.createElement('main'),start=doc.createElement('button'),save=doc.createElement('button'),closeButton=doc.createElement('button'),fileInput=doc.createElement('input'),status=doc.createElement('p'),viewport=doc.createElement('div'),workspace=doc.createElement('div'),overlay=doc.createElement('div'),progress=doc.createElement('p');
 fileInput.type='file';fileInput.accept='.pet';fileInput.hidden=true;
 closeButton.type='button';closeButton.textContent='Close game';closeButton.hidden=true;
 save.type='button';save.textContent='Save pets';save.hidden=true;
 const backUp=doc.createElement('button'),restore=doc.createElement('button');
 backUp.type='button';backUp.textContent='Back up';backUp.title='Download one file with every pet and playscene saved in this browser.';
 restore.type='button';restore.textContent='Restore';restore.title='Add the pets and playscenes of a backup file; stored ones with the same name are kept. Available before Run or after Close game.';
 start.type='button';start.textContent='Run';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');progress.hidden=true;status.textContent='Development build. Gameplay is incomplete. Use Save pets to keep changes in this browser.';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 // Native scene maps and backdrop coordinates cover1024x768. Keep that logical
 // desktop fixed; the outer viewport scrolls when the browser is narrower.
 // The game area is at the top; the page buttons, status line and error report follow below it.
 Object.assign(page.style,{maxWidth:'1056px',boxSizing:'border-box',padding:'16px',margin:'0 auto'});Object.assign(viewport.style,{overflow:'auto',width:'100%',position:'relative',marginBottom:'8px'});Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',background:'#285b60',overflow:'hidden'});workspace.setAttribute('aria-label','Petz game');
 Object.assign(overlay.style,{position:'absolute',inset:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'16px',pointerEvents:'none',zIndex:'20'});
 Object.assign(start.style,{pointerEvents:'auto',font:'bold 20px Tahoma, sans-serif',padding:'12px 48px',cursor:'pointer'});
 Object.assign(progress.style,{margin:'0',padding:'8px 14px',maxWidth:'90%',background:'#000b',color:'#fff',font:'14px Tahoma, sans-serif',borderRadius:'4px',textAlign:'center'});
 // Loading indicator (port addition, key toolbar.loading_indicator): a 16 px ring before the loading text, shown and
 // hidden with it. A CSS transform animation on its own layer turns it on the compositor, so it keeps turning while
 // the main-thread runtime runs a long step; reduced motion pulses its opacity instead. No script drives it.
 const spinner=doc.createElement('span'),label=doc.createElement('span');spinner.className='petz-loading-indicator';spinner.setAttribute('aria-hidden','true');availability.apply(spinner,'toolbar.loading_indicator');progress.append(spinner,label);
 // The page's CSP blocks <style> elements, so the rules are a constructed sheet adopted by the document.
 if(typeof view.CSSStyleSheet==='function'){const css=new view.CSSStyleSheet();css.replaceSync('.petz-loading-indicator{display:inline-block;box-sizing:border-box;width:16px;height:16px;margin:0 8px 0 0;vertical-align:-3px;border:2px solid #fff6;border-top-color:#fff;border-radius:50%;will-change:transform;animation:petz-loading-turn .9s linear infinite}.petz-loading-indicator[hidden]{display:none}@keyframes petz-loading-turn{to{transform:rotate(360deg)}}@keyframes petz-loading-pulse{to{opacity:.3}}@media (prefers-reduced-motion:reduce){.petz-loading-indicator{border-color:#fff;will-change:opacity;animation:petz-loading-pulse 1.2s ease-in-out infinite alternate}}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,css];}
 overlay.append(start,progress);viewport.append(workspace,overlay);
 const errorPanel=doc.createElement('section'),copyError=doc.createElement('button'),copyStatus=doc.createElement('span'),errorDetails=doc.createElement('details'),errorSummary=doc.createElement('summary'),errorText=doc.createElement('textarea');
 errorPanel.hidden=true;errorPanel.setAttribute('aria-label','Game error report');copyError.type='button';copyError.textContent='Copy error report';copyStatus.setAttribute('role','status');copyStatus.style.marginLeft='8px';errorSummary.textContent='Error details';errorText.readOnly=true;errorText.rows=10;errorText.setAttribute('aria-label','Error report');Object.assign(errorText.style,{width:'100%',boxSizing:'border-box',font:'12px monospace'});errorPanel.style.marginTop='12px';errorText.addEventListener('click',()=>errorText.select());errorDetails.append(errorSummary,errorText);errorPanel.append(copyError,copyStatus,errorDetails);
 copyError.addEventListener('click',async()=>{try{if(typeof view.navigator.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(errorText.value);copyStatus.textContent='Copied.';}catch{errorDetails.open=true;errorText.focus();errorText.select();copyStatus.textContent='Press Ctrl+C to copy the selected report.';}});
 page.append(viewport,save,closeButton,backUp,restore,fileInput,status,errorPanel);root.replaceChildren(page);
 let started=false;
 // help-menu.json's Help page (help.md) is one more topic of the help window, reread at each opening.
 const helpPage=helpMenu?.helpPage??null,helpViewer=createBrowserHelpViewer({container:workspace,load:async()=>{const r=await view.fetch('/api/native-help');if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();},portTopic:helpPage&&(async help=>browserHelpPortTopic(await loadBrowserHelpPage(helpPage,(...args)=>view.fetch(...args)).catch(error=>error),help,helpPage))});
 // Options > General Options > Presentation FPS (port setting): the player's choice, else PETZ_FPS.
 const frameRate=createBrowserFrameRateSetting({storage:view.localStorage,defaultFps:uiConfiguration.fps??20});
 // Options > General Options > FPS / TPS overlay (port setting, off by default): shown over the game area while a game runs.
 const RATE_OVERLAY=BROWSER_FPS_OVERLAY_CONTROL,rateOverlaySetting=createBrowserRateOverlaySetting({storage:view.localStorage});
 const rateOverlay=createBrowserRateOverlay({container:viewport,counters:()=>application.rateCounters()});
 const syncRateOverlay=()=>{if(['playing','stopped'].includes(phase)&&rateOverlaySetting.enabled&&!availability.hidden(RATE_OVERLAY)&&typeof application?.rateCounters==='function')rateOverlay.start();else rateOverlay.stop();};
 rateOverlaySetting.subscribe(syncRateOverlay);
 // Sound Options > Mute when the game is in the background (port setting, off by default; hidden key: never mutes).
 const backgroundMute=createBrowserBackgroundMute({view,doc,storage:view.localStorage,active:()=>!availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)});
 let phase='idle',application=null,error=null,audio=null,petStorage=null,playsceneStorage=null,photoStorage=null,uploadStorage=null,storagePromise=null,saving=false,importing=false;
 let optionsPanels=null;
 const picturePicker=createBrowserPicturePicker({container:doc.body,area:workspace}),openFilePicker=createBrowserOpenFilePicker({container:doc.body,area:workspace});
 function requestHelpContent(item){
  if(!availability.allowed('menu.help')||!availability.allowed('menu.help.'+item.key)||!availability.allowed('command.'+item.command))return;
  if(item.url)view.open(item.url,'_blank','noopener,noreferrer'); //a url row; the other rows are native actions
 }
 // Options > Voice Commands (port addition, off by default). Its modules load
 // only when the panel opens or the stored option is on (see startVoice).
 // Each heard result sent to the game is shown briefly over the game area,
 // unless General Options' voice command feedback switch (port setting, on by
 // default) is off or hidden; switching it off removes a shown line at once.
 let voice=null,voicePanel=null,voiceFeedback=null;
 const weatherFastSetting=createBrowserWeatherFastSetting({storage:view.localStorage}); //Fast weather (port setting, General Options)
 const pigsBunniesSetting=createBrowserPigsBunniesSetting({storage:view.localStorage,fallback:uiConfiguration.pigsBunnies===true}); //Adoptable pigs and bunnies (port setting, General Options; read at load)
 const voiceFeedbackSetting=createBrowserVoiceFeedbackSetting({storage:view.localStorage}),voiceFeedbackShown=()=>voiceFeedbackSetting.enabled&&!browserVoiceFeedbackHidden(availability);
 voiceFeedbackSetting.subscribe(on=>{if(!on)voiceFeedback?.hide();});
 async function voiceController(){
  if(!voice){const [{createBrowserVoiceCommands},{createBrowserVoicePanel},{createBrowserVoiceFeedback,browserVoiceFeedbackText}]=await Promise.all([import('./browser-voice-capture.js'),import('./browser-voice-panel.js'),import('./browser-voice-feedback.js')]);
   voiceFeedback??=createBrowserVoiceFeedback({container:viewport});
   voice??=createBrowserVoiceCommands({view,application,onHeard:heard=>{if(voiceFeedbackShown())voiceFeedback.show(browserVoiceFeedbackText(heard));}});voicePanel??=createBrowserVoicePanel({container:workspace,voice});}
  return voice;
 }
 const voiceAllowed=()=>availability.allowed('menu.options')&&availability.allowed('menu.options.voice_commands')&&availability.allowed('command.61203');
 async function startVoice(){
  if(!voiceAllowed())return;let stored=false;try{stored=JSON.parse(view.localStorage.getItem('petz-port.voice')??'null')?.enabled===true;}catch{}
  if(stored)await (await voiceController()).enable();
 }
 function requestOptions(kind){
  if(kind==='voice'){if(phase==='playing'&&!saving&&!importing&&voiceAllowed())void voiceController().then(()=>voicePanel.open()).catch(reason=>view.console.error(reason));return;}
  if(phase!=='playing'||saving||importing||!['debug','sound','cheat'].includes(kind)||!availability.allowed('menu.options')||!availability.allowed('menu.options.'+kind+'_options')||!availability.allowed('command.'+({sound:61200,debug:61201,cheat:61202}[kind])))return;
  // Options panels open centred in the game area (workspace), as DS_CENTER does for General Options.
  optionsPanels??=createBrowserOptionsPanels({container:workspace,
   sound:{snapshot:()=>application.soundOptions.snapshot(),apply:value=>application.soundOptions.apply(value),backgroundMute:availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)?null:{enabled:()=>backgroundMute.enabled,set:value=>backgroundMute.set(value),allowed:()=>availability.allowed(BROWSER_BACKGROUND_MUTE_CONTROL)}},
   cheats:{snapshot:()=>application.cheatOptions.snapshot(),apply:value=>application.cheatOptions.apply(value),control:key=>({hidden:availability.hidden(key),allowed:availability.allowed(key)})},
   debug:Object.fromEntries(['status','pause','resume','step','diagnosticsText'].map(name=>[name,()=>application.debugOptions[name]()])),
   reset:resetGame});
  void optionsPanels.open(kind);
 }
 async function resetGame(scope='rooms'){
  if(!['rooms','all'].includes(scope))throw Error('Choose what to reset.');
  if(phase!=='playing'||saving||importing)throw Error('The game is busy. Try again when the current operation finishes.');
  const impact=scope==='all'?'Permanently delete ALL saved and imported pets and reset rooms and settings in this browser? This cannot be undone. Original files on disk and imported breed files are kept.':'Reset room contents and settings in this browser? Saved and imported pets will be kept.';
  if(!view.confirm(impact+' Close other game tabs first. The game will close and reload.'))return false;
  optionsPanels.close();
  try{return await resetBrowserGame({scope,storage:view.localStorage,indexedDB:view.indexedDB,close:()=>closeGame(null,{reset:true}),reload:()=>view.location.reload()});}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent='Game reset did not finish: '+reason.message;throw reason;}
 }
 function controls(){
  availability.apply(start,'toolbar.start',{hidden:phase!=='idle',disabled:phase!=='idle'||importing});
  availability.apply(save,'toolbar.save_pets',{hidden:!started,disabled:phase!=='playing'||saving||importing});
  availability.apply(closeButton,'toolbar.close_game',{hidden:!started,disabled:!['playing','stopped'].includes(phase)||saving||importing});
  availability.apply(backUp,'toolbar.back_up',{disabled:!BACKUP_PHASES.includes(phase)||saving||importing});
  availability.apply(restore,'toolbar.restore',{disabled:!RESTORE_PHASES.includes(phase)||saving||importing});
  overlay.style.display=start.hidden&&progress.hidden?'none':'flex';syncRateOverlay();
 }
 // Startup phases sit at the bottom of the game area so the original splash
 // and Intro pages stay visible; resource loading is shown centred.
 function showProgress(text,bottom=false){label.textContent=text;progress.hidden=false;overlay.style.justifyContent=bottom?'flex-end':'center';controls();}
 function hideProgress(){progress.hidden=true;controls();}
 const megabytes=n=>(n/1048576).toFixed(1),fileLabel=name=>({strings:'resource strings',bytes:'resource data'})[name]??name.replace(/[A-Z]/g,c=>' '+c.toLowerCase());
 function loaderProgress(event){
  if(phase!=='loading')return;if(event.stage==='prepare'){showProgress('Preparing game resources…');return;}
  const {files,bytes}=event,count=`${Math.min(files.done+1,files.count)}/${files.count}`;
  showProgress(event.stage==='verify'?`Verifying ${fileLabel(event.file)} (file ${count})…`:`Loading ${fileLabel(event.file)} (file ${count}) · ${megabytes(bytes.loaded)} of ${megabytes(bytes.total)} MB (${Math.floor(bytes.loaded*100/bytes.total)}%)`);
 }
 // The first update builds the scene the original chose; progress stays until it has run.
 // A scene queued while playing (Go To, Adopt Now, the Case; SetArea 4ceb10) is built by the next timer: progress
 // stays from the request until an update after it has run, the new scene's first frame. Nothing is watched otherwise.
 let building=0;
 function awaitUpdate(scene,tick){
  const own=++building;showProgress(scene?`Building ${scene}…`:'Building the first scene…',true);
  const watch=()=>{if(own!==building)return;const current=application.snapshot();if(phase!=='playing'||typeof tick!=='number'||current?.state==='failed'||current?.tick!==tick)hideProgress();else view.requestAnimationFrame(watch);};view.requestAnimationFrame(watch);
 }
 function awaitFirstUpdate(){const first=application.snapshot();awaitUpdate(first?.scene,first?.tick);}
 function sceneLoad({scene,tick}){if(phase==='playing')awaitUpdate(scene,tick);}
 // On the main thread, let the progress text paint before a long synchronous step.
 const painted=()=>new Promise(resolve=>view.requestAnimationFrame(()=>view.setTimeout(resolve,0)));
 function requestImport(){if(browserImportPetKeys().every(availability.allowed)&&(!importing||importingPet)&&!saving&&['idle','playing','stopped'].includes(phase))fileInput.click();}
 const storage=()=>storagePromise??=(openBrowserNativePetStorage().then(value=>petStorage=value));
 function failed(reason){if(phase==='failed')return;const previous=phase;error=reason;phase='failed';start.disabled=true;save.disabled=true;closeButton.disabled=true;progress.hidden=true;status.hidden=false;status.setAttribute('role','alert');let snapshot=null;try{snapshot=application?.snapshot()??null;}catch{}const report=createBrowserErrorReport(reason,{phase:previous,runtime:application?.runtime??(application?'main':'starting'),snapshot,viewport:{width:view.innerWidth,height:view.innerHeight}});status.textContent=`The game could not continue. Error ${report.code}: ${report.message} Reload this page to try again.`;errorText.value=report.text;copyStatus.textContent='';errorPanel.hidden=false;view.console.error(reason);controls();}
 // Petz Profile Copy: the pet file's exact bytes as a browser download.
 function downloadFile({name,bytes}){const url=view.URL.createObjectURL(new view.Blob([bytes],{type:'application/octet-stream'})),link=doc.createElement('a');link.href=url;link.download=name;link.click();view.setTimeout(()=>view.URL.revokeObjectURL(url),60000);}
 async function launch(automatic=false){
  if(!availability.allowed('toolbar.start')||phase!=='idle'||importing)return;phase='loading';start.disabled=true;showProgress('Loading game files…');
  try{
   audio=new view.AudioContext();if(automatic===true){const resume=()=>{if(audio.state==='suspended')void audio.resume();};for(const type of ['pointerdown','keydown'])view.addEventListener(type,resume,{once:true,capture:true});}else await audio.resume();
   const owners={container:workspace,helpMenu,onHelpMenuRequest:requestHelpContent,optionStorage:view.localStorage,audioContext:backgroundMute.attach(audio),frameRate,rateOverlay:rateOverlaySetting,voiceFeedback:voiceFeedbackSetting,weatherFast:weatherFastSetting,pigsBunnies:pigsBunniesSetting,onCloseRequest:request=>closeGame(request),onFailure:failed,onImportRequest:requestImport,onPictureRequest:intent=>picturePicker.open(intent),onOpenFileRequest:intent=>openFilePicker.open(intent),onFileDownload:downloadFile,onHelpRequest:request=>void helpViewer.request(request),onOptionsRequest:requestOptions,onProgress:loaderProgress,onSceneLoad:sceneLoad,viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:workspace.clientHeight})};
   const host=view.crossOriginIsolated===true&&new URLSearchParams(view.location?.search??'').get('runtime')!=='main'?await import('./browser-native-application-host.js'):null;
   if(host?.browserNativeApplicationWorkerAvailable(view)){await storage();application=await host.createBrowserNativeApplicationWorker({uiConfiguration,...owners});}
   else{const [{createBrowserNativeApplication},payload]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload({onProgress:loaderProgress}),storage(),import('./browser-native-playscene-storage.js').then(m=>m.openBrowserNativePlaysceneStorage()).then(value=>playsceneStorage=value),import('./browser-native-photo-storage.js').then(m=>m.openBrowserNativePhotoStorage()).then(value=>photoStorage=value),import('./browser-native-upload-storage.js').then(m=>m.openBrowserNativeUploadStorage()).then(value=>uploadStorage=value)]);
    loaderProgress({stage:'prepare'});await painted();application=await createBrowserNativeApplication({uiConfiguration,payload,petStorage,playsceneStorage,photoStorage,uploadStorage,...owners});}
   if(phase==='failed')return;phase='initializing';showProgress('Starting native application…',true);if(application.runtime!=='worker')await painted();if(phase==='failed')return;const initialized=await application.initialize();if(phase==='failed')return;if(initialized!==true)throw Error('Application initialization did not succeed.');
   application.start();if(phase==='failed')return;phase='playing';started=true;save.hidden=false;closeButton.hidden=false;status.hidden=true;awaitFirstUpdate();void startVoice().catch(reason=>view.console.error(reason));
  }catch(reason){failed(reason);}
 }
 async function savePets(){
  if(!availability.allowed('toolbar.save_pets')||phase!=='playing'||saving)return;saving=true;save.disabled=true;controls();
  try{const result=await application.savePets();status.hidden=false;status.setAttribute('role','status');status.textContent=result.cancelled?`Saved ${result.saved} pet${result.saved===1?'':'s'}; ${result.cancelled} could not be saved.`:result.saved?`Saved ${result.saved} pet${result.saved===1?'':'s'} in this browser.`:'No pets are ready to save.';return result;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent='Saving could not finish. Some changes may not have been saved.';view.console.error(reason);if(application.snapshot().state==='failed')failed(reason);}
  finally{saving=false;controls();}
 }
 async function closeGame(request=null,{reset=false}={}){
  if(!request&&!reset&&!availability.allowed('toolbar.close_game'))return false;
  if(!['playing','stopped'].includes(phase)||saving||importing){if(request){const reason=Error('Native Exit requires an available Application close boundary.');try{request.commands.fail(reason);}catch(error){failed(error);}}return false;}
  const previous=phase;phase='closing';controls();
  try{const closed=await application.close(request);if(!closed){phase=previous;return false;}
   optionsPanels?.close();voicePanel?.close();voice?.dispose();voiceFeedback?.dispose();phase='closed';petStorage?.close();playsceneStorage?.close();photoStorage?.close();uploadStorage?.close();await audio.close();status.hidden=false;status.setAttribute('role','status');status.textContent='Game closed.';return true;
  }catch(reason){failed(reason);return false;}
  finally{controls();}
 }
 // A pet file picked while another pet import runs waits for it, then imports (port: queued, not dropped).
 const queuedImports=[];let importingPet=false;
 async function importPet(file){
  if(importingPet)return new Promise(resolve=>queuedImports.push([file,resolve]));
  if(!browserImportPetKeys().every(availability.allowed)||importing||saving||!['idle','playing','stopped'].includes(phase))return;importing=true;importingPet=true;controls();
  try{const owner=await storage(),seconds=nativeUnixTime(Date.now());await owner.commit({name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),stat:{ctime:seconds,mtime:seconds},expectedId:null});status.hidden=false;status.setAttribute('role','status');status.textContent=phase==='idle'?'Pet imported. Run the game to make it available.':'Pet imported. Reload this page to make it available.';return true;}
  catch(reason){status.hidden=false;status.setAttribute('role','alert');status.textContent=reason.message.includes('conflicts')?'A pet with that filename is already stored. Import a different filename to keep both.':'This pet could not be imported. Existing pets are unchanged.';return false;}
  finally{importing=false;importingPet=false;controls();fileInput.value='';const next=queuedImports.shift();if(next)next[1](importPet(next[0]));}
 }
 // Each transfer opens its own store connections: before Run and after Close
 // game the page holds none. importing also blocks Run, saving and closing.
 async function playerBackup(work){
  importing=true;controls();let pets=null,playscenes=null,photos=null,uploads=null;
  try{const [backup,scenes,pictures,files]=await Promise.all([import('./browser-player-backup.js'),import('./browser-native-playscene-storage.js'),import('./browser-native-photo-storage.js'),import('./browser-native-upload-storage.js')]);pets=await openBrowserNativePetStorage();playscenes=await scenes.openBrowserNativePlaysceneStorage();photos=await pictures.openBrowserNativePhotoStorage();uploads=await files.openBrowserNativeUploadStorage();return await work(backup,{pets,playscenes,photos,uploads});}
  finally{pets?.close();playscenes?.close();photos?.close();uploads?.close();importing=false;controls();}
 }
 const count=(n,word)=>`${n} ${word}${n===1?'':'s'}`,report=(text,role='status')=>{status.hidden=false;status.setAttribute('role',role);status.textContent=text;};
 const items=list=>list.length>1?list.slice(0,-1).join(', ')+' and '+list.at(-1):list[0]; //"1 pet, 1 playscene and 1 photo"
 async function backUpPlayer(){
  if(!availability.allowed('toolbar.back_up')||importing||saving||!BACKUP_PHASES.includes(phase))return false;
  try{return await playerBackup(async(backup,stores)=>{const result=await backup.exportBrowserPlayerBackup(stores);
   if(!result.pets&&!result.playscenes&&!result.photos&&!result.uploads){report('There are no saved pets, playscenes or photos to back up.');return false;}
   const url=view.URL.createObjectURL(result.file),link=doc.createElement('a');link.href=url;link.download=result.file.name;link.click();view.setTimeout(()=>view.URL.revokeObjectURL(url),60000);
   report(`Backed up ${items([count(result.pets,'pet'),count(result.playscenes,'playscene'),count(result.photos,'photo'),...(result.uploads?[count(result.uploads,'uploaded file')]:[])])}.${['playing','stopped'].includes(phase)?' Pets are included as last saved.':''} Keep the file outside this browser.`);return true;});}
  catch(reason){report('The backup could not be made: '+reason.message,'alert');view.console.error(reason);return false;}
 }
 async function restorePlayer(file){
  if(!availability.allowed('toolbar.restore')||importing||saving||!RESTORE_PHASES.includes(phase))return false;
  try{const result=await playerBackup((backup,stores)=>backup.restoreBrowserPlayerBackup({...stores,file})),kept=result.pets.total-result.pets.imported+result.playscenes.total-result.playscenes.imported+result.photos.total-result.photos.imported+(result.uploads?result.uploads.total-result.uploads.imported:0);
   report(`Restored ${items([count(result.pets.imported,'pet'),count(result.playscenes.imported,'playscene'),count(result.photos.imported,'photo'),...(result.uploads?.imported?[count(result.uploads.imported,'uploaded file')]:[])])}.${kept?` ${count(kept,'item')} already stored under the same name ${kept===1?'was':'were'} kept.`:''} ${phase==='idle'?'Run the game to make them available.':'Reload this page to make them available.'}`);return result;}
  catch(reason){report(`This backup could not be restored: ${reason.message} Stored pets, playscenes and photos were not replaced.`,'alert');view.console.error(reason);return false;}
 }
 function requestRestore(){
  if(!availability.allowed('toolbar.restore')||importing||saving||!RESTORE_PHASES.includes(phase))return;
  const picker=doc.createElement('input');picker.type='file';picker.accept='.zip,application/zip';picker.addEventListener('change',()=>{if(picker.files[0])void restorePlayer(picker.files[0]);});picker.click();
 }
 fileInput.addEventListener('change',()=>{if(fileInput.files[0])void importPet(fileInput.files[0]);});
 backUp.addEventListener('pointerdown',event=>event.preventDefault());backUp.addEventListener('click',backUpPlayer);restore.addEventListener('click',requestRestore);
 save.addEventListener('pointerdown',event=>event.preventDefault());save.addEventListener('click',savePets);
 closeButton.addEventListener('pointerdown',event=>event.preventDefault());closeButton.addEventListener('click',()=>closeGame());
 start.addEventListener('click',launch);
 view.addEventListener('error',event=>{if(phase==='playing'){const reason=event.error??Error(event.message);try{application.stop();}catch(stopError){view.console.error(stopError);}finally{failed(reason);}}});
 controls();
 if(uiConfiguration.skipPregame===true)void launch(true);
 return Object.freeze({get runtime(){return application;},get backgroundMute(){return backgroundMute.snapshot();},start:launch,savePets,importPet,close:closeGame,stop:()=>{if(phase==='playing'){application.stop();phase='stopped';controls();}},snapshot:()=>({phase,error,loading:progress.hidden?null:label.textContent,application:application?.snapshot()??null})});
}
