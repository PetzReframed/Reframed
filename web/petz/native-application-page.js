import {createCaseButtonColors} from './browser-case-text-color.js';
import {createBrowserPhotoFormatSettings} from './browser-photo-format-settings.js';
import {bindDesktopUpdate,checkDesktopUpdates} from '../shared/browser-desktop-update.js';
import {watchServerUpdate} from '../shared/browser-server-update.js';
import './browser-capabilities.js';
import {createBrowserWideRoom} from './browser-wide-room.js';
import {createDesktopScenePresentation} from './browser-desktop-scene.js';
import {createBrowserMusicBoxJukebox} from './browser-music-box-jukebox.js';
import {createBrowserCrashDialog} from '../shared/browser-crash-dialog.js';
import {createBrowserCrashAttachments} from './browser-crash-attachments.js';
import {createBrowserPetAutosaveSettings} from './browser-pet-autosave-settings.js';
import {browserHostRooms} from './browser-host-options.js';
import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {browserRefusalText} from '../shared/browser-refusal.js';
import {createBrowserPetLimitSetting,BROWSER_PET_LIMIT_CONTROL} from '../shared/browser-pet-limit-setting.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {createBrowserErrorReport,sampleBrowserErrorContext,bindBrowserErrorReportUpload} from '../shared/browser-error-report.js';
import {createBrowserRecoveredErrorReporter} from '../shared/browser-recovered-error-report.js';
import {createBrowserReportServer} from '../shared/browser-report-server.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserRateOverlaySetting,createBrowserRateOverlay} from '../shared/browser-rate-overlay.js';
import {BROWSER_FPS_OVERLAY_CONTROL,BROWSER_GPU_DRAWING_CONTROL,createBrowserGpuDrawingSetting,createBrowserVoiceFeedbackSetting,createBrowserBackupReminderSetting,BROWSER_BACKUP_REMINDERS_CONTROL,BROWSER_BACKUP_REMINDER_INTERVAL_KEY,BROWSER_BACKUP_REMINDER_STARTED_KEY,browserVoiceFeedbackHidden,createBrowserPigsBunniesSetting,BROWSER_PIGS_BUNNIES_CONTROL,createBrowserHorsesSetting,createBrowserNeglectOfflineSetting,createBrowserNeglectPutAwaySetting,createBrowserCatsEatMiceSetting,createBrowserCatsEatFishSetting,createBrowserGrowWhileAwaySetting,createBrowserNameTagsSetting,createBrowserWidescreenPlayroomsSetting,createBrowserSkipIntroSetting} from './browser-general-options-extension.js';
import {BROWSER_ROOM_SET_KEY,createBrowserGameplaySettings} from './browser-general-options-extension.js';
import {detectBrowserGpu} from './browser-gpu-detection.js';
import {browserImportPetKeys,browserImportFromKeys,BROWSER_LOCAL_PET_DELETE_KEY,browserPlayerFileKeys,browserPlayerFileCaption,browserLocalFilesKeys,browserPictureGalleryKeys,browserSelectSkinzKeys,attachBrowserIdleFileMenu,browserBreedState,browserPetManagerState,browserToyCaseState,browserPetEditorState,browserSceneRowKeys} from '../shared/browser-application-menu-platform.js';
import {createBrowserPetEditorSession} from './browser-pet-editor-session.js';
import {createBrowserPlayerTransferPanel} from './browser-player-transfer-panel.js';
import {readBrowserExportTarget,createBrowserExportTargetSelect,exportBrowserFilesForPetz4,exportBrowserFilesForPetz5,exportTargetLines,exportTargetNeededModule} from './browser-export-target.js';
import {BROWSER_SAVE_NOW,BROWSER_BACK_UP_NOW,browserSaveNowState,browserBackUpNowState,applyBrowserFileIcon,browserBackupSize,startBrowserBackupDownload,installBrowserBackUpNowStyle} from '../shared/browser-back-up-now.js';
import {createBrowserBackupReminder,createBackupReminderInterval} from '../shared/browser-backup-reminder.js';
import {createBrowserMobileControls} from './browser-mobile-controls.js';
import {createBrowserPhoneView} from './browser-phone-view.js';
import {BROWSER_GAME_AREA,BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {createBrowserMobileLayout} from '../shared/browser-mobile-layout.js';
import {createBrowserAudioUnlock} from './browser-audio-unlock.js';
import {createBrowserHelpViewer} from '../shared/browser-help-viewer.js';
import {browserHelpPortTopic,loadBrowserHelpPages} from '../shared/browser-help-pages.js';
import {loadBrowserHelpPage,createBrowserLicenceDialog,PETZ_HELP,PETZ_HELP_PAGES} from './browser-help-content.js';
import {createBrowserOptionsPanels} from './browser-options-panels.js';
import {createBrowserPortWindowStacking} from './browser-port-window-stacking.js';
import {followBrowserCursorPull} from './browser-cursor-pull.js';
import {createBrowserBackgroundMute,BROWSER_BACKGROUND_MUTE_CONTROL} from './browser-sound-options.js';
import {createBrowserSoundLevels} from '../shared/browser-sound-output.js';
import {resetBrowserGame} from './browser-game-reset.js';
import {createBrowserPicturePicker} from './browser-picture-picker.js';
import {createBrowserOpenFilePicker} from './browser-open-file-picker.js';
import {createBrowserRehoming} from './browser-rehoming.js';
import {createBrowserRehomeSetting,createBrowserReportSetting,createBrowserOnlineOptions,PUBLIC_REHOME_ORIGIN} from '../shared/browser-online-options.js';
import {createBrowserVaseSend} from './browser-vase-send.js';
import {createBrowserModBoot} from './browser-mod-boot.js';
import {resumeRecycleBin} from './browser-recycle-bin.js';
import {createBrowserSavedData,BROWSER_SAVED_DATA_CONTROL} from './browser-saved-data.js';
import {createBrowserGameStatus,createBrowserGameFrame,browserOptionsKept,suppressBrowserContextMenu} from '../shared/browser-game-page.js';
import {PETZ_LOADING_TIPS} from '../shared/browser-loading-tips.js';
import {LOADING_SCREEN_FOLDER,PETZ_LOADING_PICTURE_KEY,readSelectedLoadingScreen} from '../shared/browser-loading-picture.js';
// User activation creates/resumes audio before asynchronous resource preload.
// skipPregame still skips native Intro screens, but waits for audio activation before constructing the runtime.
// The Application runs in a dedicated worker when the page is cross-origin
// isolated; ?runtime=main, or a page without isolation, runs it on this thread.
// Run is centred over the game area until launch; loading progress (loader
// transport events, then startup phases) replaces it until the first update.
// File > Import From > Petz 5... asks this page to pick the file.
// WinHelpA (Help > Help... and the dialogs' Help buttons) asks this page to show its help viewer.
// Back up and Restore (port additions) move every stored pet, Editor
// playscene and photo, and the game settings, room contents and Case toys kept in
// localStorage, through one ZIP (browser-player-backup.js, loaded on first use).
// The original reads its pet and playscene folders only at startup, and a
// running game's own later saves would conflict with restored names, so
// Restore validates the archive, closes the Application, then merges stored
// files and reloads. Existing names are kept.
const BACKUP_PHASES=['idle','playing','stopped','closed'],RESTORE_PHASES=BACKUP_PHASES;
// Page-owned notices over the game (createBrowserGameStatus) and the page's frame are the game page's both games show.
export {createBrowserGameStatus};

// introPictures (app.js): settles when the Intro pages' JPEG XL pictures, decoded after the page has started, are in
// uiConfiguration.introPages; the game is made after it, or after INTRO_PICTURES_WAIT_MS, unless the start skips the
// Intro pages (browser-intro-pages.js).
const INTRO_PICTURES_WAIT_MS=2000;
import {showcaseOptions} from './desktop-showcase-storage.js';
import {desktopScreenSaverConfiguration,openDesktopScreenSaver} from './desktop-screen-saver.js';
export function mountNativeApplicationPage(root,{uiConfiguration={},helpMenu=null,language=null,locale='en',i18n=createBrowserI18n({locale}),introPictures=null,autoStart=false}={}){
 const doc=root.ownerDocument,view=doc.defaultView;if(!doc||!view)throw Error('Game page requires a DOM owner.');
 uiConfiguration={...desktopScreenSaverConfiguration(uiConfiguration,view),desktopBuild:view.__REFRAMED_DESKTOP__===true,desktopAssetEditor:view.__REFRAMED_DESKTOP__===true&&view.__REFRAMED_DESKTOP_ASSET_EDITOR__===true,desktopScene:view.__REFRAMED_PETZ_DESKTOP_SCENE__===true};
 // On desktop the player decides whether to see Welcome at each launch.
 if(uiConfiguration.desktopBuild)uiConfiguration={...uiConfiguration,introAlways:true,skipPregame:false};
 const {t}=i18n,availability=createUiAvailability(uiConfiguration);
 const showcase=uiConfiguration.desktopSaverMode==='showcase';
 let optionStorage=null,optionsNoticeSaid=false;try{optionStorage=showcase?showcaseOptions(view.localStorage):view.localStorage;}catch{}
 const caseButtonColors=createCaseButtonColors(optionStorage,colors=>application?.localFiles?.buttonColors(colors));
 // What this browser lacks is checked at Run, before the heavy load, and a start that ends before the game begins leaves
 // its last step in the tab's session storage (browser-capabilities.js; a view without it, as in unit tests, has neither).
 const capabilityApi=view.petzBrowserCapabilities??null;let tabStorage=null;try{tabStorage=view.sessionStorage;}catch{}
 const startRecord=capabilityApi?.startRecord(tabStorage)??null;let lastStartStep=null;
 const noteStartStep=step=>{if(step!==lastStartStep){lastStartStep=step;startRecord?.step(step);}};
 language??=createBrowserLanguageSettings({storage:optionStorage});doc.documentElement.lang=i18n.locale;
 const photoFormat=createBrowserPhotoFormatSettings({storage:optionStorage});
 const petAutosave=createBrowserPetAutosaveSettings({storage:optionStorage});
 const readPetLimit=()=>createBrowserPetLimitSetting({storage:optionStorage,defaultMaxPets:uiConfiguration.maxPets,maxPetsCap:uiConfiguration.maxPetsCap});
 let petLimit=readPetLimit();
 const launchConfiguration=()=>({...uiConfiguration,caseButtonColors:caseButtonColors.value,maxPets:petLimit.current,...(new URLSearchParams(view.location?.search??'').get('assets')==='all'?{assetDelivery:'all'}:{})});
 // The page's frame (shared/browser-game-page.js): the column, the game view and area, the start button with the game
 // icon and the loading picture with its progress bar (compact ring indicator key toolbar.loading_indicator for travel).
 const selectedLoadingPicture=showcase?null:readSelectedLoadingScreen(optionStorage,PETZ_LOADING_PICTURE_KEY);
 const customLoading=selectedLoadingPicture?{
  game:'petz',
  name:selectedLoadingPicture,
  async loadBytes(name){
   const local=await import('./browser-local-files-store.js');
   const store=await local.openBrowserLocalFilesStore({configuration:uiConfiguration});
   try{
    const file=await store.read(local.localFileKey(LOADING_SCREEN_FOLDER,name));
    return file?.bytes??null;
   }finally{store.close();}
  },
 }:null;
 const {page,viewport,workspace,overlay,start,progress,spinner,label,runFace,setLoading}=createBrowserGameFrame(doc,{t,gameLabel:t('aria.game'),loadingPicture:'/petz/loading.jxl',loadingTips:PETZ_LOADING_TIPS,loadingTipStorage:optionStorage,loadingTipKey:'petz-port.splash-tip-index',customLoading,fill:showcase}),fileInput=doc.createElement('input'),status=doc.createElement('p');
 if(showcase){
  page.dataset.petzShowcase='true';
  Object.assign(page.style,{position:'fixed',inset:'0',background:'black',overflow:'hidden',cursor:'none'});
  Object.assign(workspace.style,{marginTop:'0',height:'100%',background:'black'});
 }
 fileInput.type='file';fileInput.accept='.pet';fileInput.hidden=true;
 status.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 availability.apply(spinner,'toolbar.loading_indicator');
 // A start in this tab that ended before the game began (the browser ended the page, most often for memory) is said on
 // the next load, with the diagnostics page, until a start reaches the game.
 const interrupted=doc.createElement('p');interrupted.hidden=!startRecord?.previous;interrupted.dataset.startInterrupted='true';interrupted.setAttribute('role','status');
 Object.assign(interrupted.style,{position:'absolute',left:'50%',top:'64px',transform:'translateX(-50%)',boxSizing:'border-box',width:'max-content',maxWidth:'90%',margin:'0',padding:'8px 14px',background:'#000b',color:'#fff',font:'14px Tahoma, sans-serif',borderRadius:'4px',textAlign:'center',pointerEvents:'auto',zIndex:'21'});
 if(startRecord?.previous){const link=doc.createElement('a');link.href='/petz/diagnostics.html';link.textContent=t('capability.diagnostics');link.style.color='#9cf';interrupted.append(t('start.interrupted',{step:startRecord.previous.step}),' ',link);}
 viewport.append(interrupted);
 // Online Options' Crash and bug reports (port addition): whether Send report is offered and the server it sends to, the
 // page's own on the web by default and the public site on desktop, as Rehome's (browser-report-server.js). Each report
 // window asks it as it opens; the crash window's attachment choices and Send come with its answer.
 const onlineDefault=uiConfiguration.desktopBuild?PUBLIC_REHOME_ORIGIN:view.location?.origin??PUBLIC_REHOME_ORIGIN;
 const reportSetting=createBrowserReportSetting({storage:optionStorage,desktop:uiConfiguration.desktopBuild,defaultServer:onlineDefault,i18n});
 const reports=createBrowserReportServer({setting:reportSetting,configuration:uiConfiguration.crashReports,desktop:uiConfiguration.desktopBuild,fetch:(...args)=>view.fetch(...args),t});
 const crashDialog=createBrowserCrashDialog({document:doc,t,area:workspace,reload:()=>view.location.reload()});let crashTarget=null,crashAttachments=null;
 const {copy:copyError,download:downloadError,send:sendError,status:copyStatus,details:errorDetails,text:errorText}=crashDialog;
 let currentErrorReport=null;
 const crashUpload=bindBrowserErrorReportUpload({button:sendError,status:copyStatus,t,configuration:()=>crashTarget?.configuration,getReport:()=>currentErrorReport,onPending:value=>crashDialog.setPending(value),getAttachments:({signal}={})=>{const selected=crashDialog.selections();return crashAttachments.prepare(selected,{signal});},fetch:(...args)=>crashTarget.fetch(...args),setTimeout:(...args)=>view.setTimeout(...args),clearTimeout:id=>view.clearTimeout(id),AbortController:view.AbortController??globalThis.AbortController});
 downloadError.addEventListener('click',()=>{if(currentErrorReport)downloadFile({name:`petz-error-${currentErrorReport.code}.log`,bytes:new TextEncoder().encode(currentErrorReport.text)});});
 copyError.addEventListener('click',async()=>{try{if(typeof view.navigator.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(errorText.value);copyStatus.textContent=t('error.copied');}catch{errorDetails.open=true;errorText.focus();errorText.select();copyStatus.textContent=t('error.copyManual');}});
 // An error the game recovered from (port addition; shared/browser-recovered-error-report.js): the crash window's calm
 // form, once for each kind of error, one at a time and never over the crash window, with Petz 5's attachments.
 // recovered(reason, where): a port error caught while the game goes on; outside play the page's error handlers below
 // send theirs too, and the game and its asset loading send theirs (onRecoveredError; from the game worker in a message
 // of its own, recovered).
 const recoveredErrors=createBrowserRecoveredErrorReporter({document:doc,t,reports,area:workspace,context:()=>reportContext(phase),crashed:()=>phase==='failed',attachments:taken=>createBrowserCrashAttachments({document:doc,t,configuration:taken??{}}),download:file=>downloadFile(file),setTimeout:(...args)=>view.setTimeout(...args),clearTimeout:id=>view.clearTimeout(id),AbortController:view.AbortController??globalThis.AbortController});
 const recovered=(reason,where)=>{view.console.error(reason);recoveredErrors.report(reason,where);};
 const touchControls=doc.createElement('div'),idleMenu=doc.createElement('nav'),gameControls=doc.createElement('div');
 // Page-owned controls survive native workspace replacement. The idle File menu
 // lies over the top of the game area; the touch bar is the viewport's next
 // sibling, outside the game, so it never covers the play area: below the game,
 // or beside it where the layout finds that leaves the game larger.
 gameControls.dataset.gameControls='true';Object.assign(gameControls.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'15'});
 Object.assign(idleMenu.style,{position:'absolute',left:'0',top:'0',right:'0',pointerEvents:'auto'});
 touchControls.dataset.touchBar='true';Object.assign(touchControls.style,{boxSizing:'border-box',maxWidth:'100%'});
 gameControls.append(idleMenu);viewport.append(gameControls);page.append(viewport,touchControls,fileInput);root.replaceChildren(page);
 const gameStatus=createBrowserGameStatus({status,viewport});
 // The backup reminder (port addition; shared/browser-backup-reminder.js): a window in the game area with Download, the
 // time until the next one and "Don't show this again", which turns General Options' Backup reminders off. Its Download
 // makes the Reframed backup (backUpPlayer), whatever File > Backup...'s window was last set to. Its countdown is kept
 // (BROWSER_BACKUP_REMINDER_STARTED_KEY) and carries on while the game is closed; a start begins none anew.
 const backupReminders=createBrowserBackupReminderSetting({storage:optionStorage});
 const backupReminder=createBrowserBackupReminder({container:workspace,i18n,setting:backupReminders,interval:createBackupReminderInterval({storage:optionStorage,key:BROWSER_BACKUP_REMINDER_INTERVAL_KEY}),backup:()=>backUpPlayer(),allowed:canShowBackupReminder,storage:optionStorage,startedKey:BROWSER_BACKUP_REMINDER_STARTED_KEY});
 // While the game has a modal dialog open, the port's own windows wait under it, unavailable (browser-port-window-stacking.js).
 createBrowserPortWindowStacking({workspace,viewport});
 followBrowserCursorPull(workspace); // the hand drawn where the game pulled its pointer (SetCursorPos), kept on the real pointer
 // File > Restore... reloads the page, so what it restored and which playscenes it left out is said by the page that
 // starts next: restorePlayer leaves the sentence in this tab's session storage; it is shown here, and again once the
 // game has begun (the first scene clears the notices of the start). Shown as text only. Tools > Editor's Put back into
 // the game leaves its sentence there too when it starts the page again (petEditor below).
 let restoreNotice=null;try{restoreNotice=tabStorage?.getItem('petz-restore.notice')??null;tabStorage?.removeItem('petz-restore.notice');}catch{}
 if(typeof restoreNotice==='string'&&restoreNotice.length>0&&restoreNotice.length<=4000)gameStatus.show(restoreNotice,'status');else restoreNotice=null;
 // File > Local Files... after its own Reload game (reloadForLocalFiles below): the window's place, read once here and
 // removed, so a reload of the player's own never reopens the window; used once the started game is ready
 // (reopenLocalFiles below), never if it fails.
 const LOCAL_FILES_REOPEN_KEY='petz-local-files.reopen';let localFilesReopen=null;try{const kept=tabStorage?.getItem(LOCAL_FILES_REOPEN_KEY)??null;tabStorage?.removeItem(LOCAL_FILES_REOPEN_KEY);if(typeof kept==='string'&&kept.length<=32768)localFilesReopen=JSON.parse(kept);}catch{}
 // Saved data (port addition, key notice.saved_data; browser-saved-data.js): once the game has begun, the next touch or key
 // asks the browser to keep the site's data, and a tab on an iPhone or iPad whose saves may be deleted is told once.
 void resumeRecycleBin(view).catch(error=>recovered(error,'Recycle Bin'));
 const savedData=createBrowserSavedData({view,storage:optionStorage,capabilities:capabilityApi,t,area:viewport,hidden:availability.hidden(BROWSER_SAVED_DATA_CONTROL)});
 // Mods (port addition, PETZ_MODS_ENABLED; petz/interface/mods.md): what a start does about enabled packs (browser-mod-boot.js). The
 // installer is shared by the Mods window and the installed credits in Help > Licence.
 const modBoot=createBrowserModBoot({configuration:uiConfiguration,storage:optionStorage,view,t,notify:(text,role)=>gameStatus.show(text,role,{duration:role==='alert'?0:9000})});let modsPanel=null,modService=null;
 function installedModService(){
  modService??=import('./browser-mod-service.js').then(installer=>installer.createBrowserModService({config:uiConfiguration.mods,fetch:(...args)=>view.fetch(...args),origin:view.location.origin})).catch(error=>{modService=null;throw error;});
  return modService;
 }
 function openMods(){
  if(!modBoot.enabled||phase!=='playing'||saving||importing||!availability.allowed('menu.options')||!availability.allowed('menu.options.mods')||!availability.allowed('command.61205'))return;
  modsPanel??=Promise.all([import('./browser-mods-panel.js'),import('./browser-mod-service.js'),installedModService()]).then(([panel,installer,service])=>panel.createBrowserModsPanel({container:workspace,boot:modBoot,i18n,report:installer.modFailureReport,references:()=>modBoot.references(),service,restart:restartForMods,onError:reason=>recovered(reason,'Mods window')}));
  void modsPanel.then(panel=>phase==='playing'&&panel.open()).catch(reason=>{modsPanel=null;gameStatus.show(t('mods.error',{message:t('mods.error.store'),code:'unexpected'}),'alert');view.console.error(reason);});
 }
 function closeModWindows(){
  licenceDialog.close();
  void modsPanel?.then(panel=>panel.close()).catch(()=>{});
  void modService?.then(service=>service.close()).catch(()=>{});
  modsPanel=null;modService=null;
 }
 // Restart Now in the Mods window: the game's own save and close, then the page starts again with the new set.
 async function restartForMods(){if(await closeGame(null,{reset:true}))view.location.reload();}
 // Local Files (port addition, command 61403; browser-local-files-panel.js): File > Local Files... opens the window, and
 // its modules load then. One settings key (browser-local-files-store.js) says whether this browser holds local files:
 // without it a start loads no Local Files module and opens no store. Its Reload game is reloadForLocalFiles.
 // Its Petz folder imports pets with File > Import From's imports, each under that row's keys (browserImportFromKeys): a
 // Petz 5 pet with this page's own (importPet), the others with the game's (the window asks the game). The Petz 5 pets
 // it imported are listed there until the game starts again and has them. Its Delete keeps the key of Cheat Options'
 // former Delete pet... (BROWSER_LOCAL_PET_DELETE_KEY).
 let localFilesPanel=null,localFilesLoading=null;const localPetsImported=[];
 // The window's module, loaded once: a second import() of a loaded module is answered through several tasks of the
 // page, each of which waits behind the game's updates on the main-thread runtime. A failed load is tried again.
 const localFilesModule=()=>localFilesLoading??=import('./browser-local-files-panel.js').catch(reason=>{localFilesLoading=null;throw reason;});
 const localFilesStored=()=>{try{return optionStorage?.getItem('petz-local-files.active')!=null||optionStorage?.getItem('petz-port.pet-sounds')!=null;}catch{return false;}};
 const customBreedsStored=()=>{try{return optionStorage?.getItem('petz-custom-breeds.active')!=null;}catch{return false;}}; //players' breed and palette files, kept by Local Files (browser-local-files-store.js)
 // Once per browser that kept breed files before Local Files did: they move into its store (migrateBrowserCustomBreedFiles).
 const moveCustomBreeds=async()=>{try{if(!customBreedsStored()||optionStorage.getItem('petz-local-files.breeds-moved')!=null)return;const store=await import('./browser-local-files-store.js');const migration=await store.migrateBrowserCustomBreedFiles({configuration:uiConfiguration});const local=await store.openBrowserLocalFilesStore({configuration:uiConfiguration});try{const rows=await local.list();store.setBrowserLocalFilesActive(optionStorage,rows.length);store.setBrowserLocalBreedsActive(optionStorage,rows);}finally{local.close();}if(!migration.left.length)optionStorage.setItem('petz-local-files.breeds-moved','1');}catch(reason){view.console.error(reason);}};
 // Content the player switched off in the window (its check boxes; browser-local-files-store.js keeps the key): the
 // starting game is told, and leaves those files out. With nothing switched off nothing is passed and nothing loads.
 const localFilesOff=()=>{try{if(availability.hidden('local_files.switch'))return null; /*a deployment that hides the check boxes switches nothing off*/const value=JSON.parse(optionStorage?.getItem('petz-port.local-files-off')??'null');return value?.version===1&&Array.isArray(value.off)&&value.off.length?value.off.filter(item=>typeof item==='string').slice(0,2048):null;}catch{return null;}};
 // Reload game in the Local Files window: the game's own save and close, then the page starts again. The window's place
 // is left in this tab's session storage only when the reload follows, and the next start reopens the window there.
 // While the startup Intro pages are open (the Welcome page's Files button) closing would wait behind that modal task,
 // and play has not begun yet, so the page starts again at once.
 async function reloadForLocalFiles(place){if(phase!=='initializing'&&!await closeGame(null,{reset:true}))return false;try{tabStorage?.setItem(LOCAL_FILES_REOPEN_KEY,JSON.stringify(place??{}));}catch{}view.location.reload();return true;}
 // place: what Reload game left, to open the window as it was (browser-local-files-panel.js open).
 // Also before Run and after Close (the page's own File menu): a player whose files keep the game from starting can
 // delete them or switch them off there. Also from the Welcome page (its Files button, browser-intro-pages.js), the
 // startup Intro included: the game has started then (its files are in place), so the window has the game's side and
 // lists everything it lists while the game runs; what the game cannot do while an Intro page is up it refuses itself,
 // with the window's usual reason (browser-native-application.js: busy while it is not initialized or a modal dialog is
 // open), and the game's start is not changed.
 const introShown=()=>workspace.querySelector('[role=dialog][data-native-dialog-id="2006"],[role=dialog][data-native-dialog-id="2007"],[role=dialog][data-native-dialog-id="2000"]')!==null;
 // The Picture Gallery (port addition, command 61404; browser-picture-gallery-panel.js): File > Picture Gallery..., the
 // Case camera's alternate press and Select a Picture's Picture Gallery... open the window, and its modules load then. It reads the
 // stores itself (with no game too: before Run and after Close it works on them alone) and asks the running game
 // (application.pictureGallery) for what only the game knows or does: its frames, putting a picture in one, deleting.
 // choose: Select a Picture's picker (a stored picture's BMP as the frame reads it, or null).
 // A picture in an old form (one a start has not packed yet, a GIF photo), decoded by the browser's own decoder; the
 // files for the original Petz 5 (filesForGame) decode a GIF photo with it too.
 const decode=async(bytes,side=0,type='image/bmp')=>{const blob=new view.Blob([bytes],{type}),bitmap=await view.createImageBitmap(blob);try{const scale=side?Math.min(1,side/Math.max(bitmap.width,bitmap.height)):1,canvas=doc.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const g=canvas.getContext('2d');g.drawImage(bitmap,0,0,canvas.width,canvas.height);return{width:canvas.width,height:canvas.height,rgba:new Uint8Array(g.getImageData(0,0,canvas.width,canvas.height).data.buffer)};}finally{bitmap.close();}};
 let galleryPanel=null,pregamePanelToken=0;
 function closePregamePanels(except=null){
  if(phase==='playing')return;
  if(except!=='local-files')void localFilesPanel?.then(panel=>panel.close()).catch(()=>{});
  if(except!=='picture-gallery')void galleryPanel?.then(panel=>panel.close()).catch(()=>{});
  if(except!=='online')onlineOptions.close();
 }
 function openPictureGallery({choose=false}={}){
  if(!choose&&(!['playing','idle','closed'].includes(phase)||saving||importing||!browserPictureGalleryKeys().every(availability.allowed)))return null;
  const token=!choose&&phase!=='playing'?++pregamePanelToken:null;
  if(token!==null)closePregamePanels('picture-gallery');
  galleryPanel??=Promise.all([import('../shared/browser-picture-gallery-panel.js'),import('../shared/browser-picture-gallery.js'),import('./browser-picture-storage.js'),import('../shared/browser-native-photo-storage.js'),import('../shared/browser-picture-keep.js'),import('./browser-picture-picker.js')]).then(async([panel,data,frames,shots,keep,picker])=>{
   const [pictures,photos]=await Promise.all([frames.openBrowserPictureStorage(),shots.openBrowserNativePhotoStorage()]),keeper=keep.browserPictureKeeper();
   const gallery=data.createBrowserPictureGallery({stores:{pictures,photos},keeper,i18n,decodeGif:bytes=>decode(bytes,0,'image/gif')});
   return panel.createBrowserPictureGalleryPanel({container:workspace,i18n,gallery,game:()=>application?.pictureGallery??null,running:()=>phase==='playing'&&Boolean(application?.pictureGallery),references:()=>data.browserPictureFrameReferences(optionStorage),
    remove:gallery.remove,download:file=>startBrowserBackupDownload(view,file),
    normalize:bytes=>picker.normalizeBrowserPicture(new view.File([bytes],'picture.bmp',{type:'image/bmp'}),view,i18n),decode:(bytes,side)=>decode(bytes,side),
    // Add pictures...: a file of the player's, read and checked by the picture picker's reader (a BMP, PNG or JPEG XL file within its bounds) and stored as a frame picture, as one chosen in Select a Picture is.
    add:async file=>{const {picture,upload}=await picker.readBrowserPictureSelection(file,view,i18n),made=await pictures.commit(upload?{picture,upload}:picture);await made.stored;
     const label=data.browserPictureGalleryLabel(file.name.replace(/[.](?:bmp|png|jxl)$/i,''));if(label)await pictures.annotate({id:made.path.slice(made.path.lastIndexOf('\\')+1,-4),label});}, // its file name, without the extension, is the picture's name in the gallery
    preferences:{get:key=>optionStorage.getItem(key),set:(key,value)=>optionStorage.setItem(key,value)},notify:text=>gameStatus.show(text,'status',{duration:9000}),onError:reason=>recovered(reason,'Picture Gallery window')});
  });
  // Select a Picture's own window: the game area is inert while the game waits for that box's answer
  // (browser-native-save-boundary.js), so the window lifts that while it answers, as the game's own dialogs do.
  const opened=galleryPanel.then(async panel=>{if(!choose){if(token!==null&&(phase==='playing'||token!==pregamePanelToken))return null;if(token!==null)closePregamePanels('picture-gallery');return panel.open();}const inert=workspace.inert;workspace.inert=false;try{return await panel.choose();}finally{workspace.inert=inert;}});opened.catch(reason=>{galleryPanel=null;gameStatus.show(t('pictureGallery.error',{message:browserRefusalText(reason,t)}),'alert');view.console.error(reason);});return opened;
 }
 // After its Reload game the window opens again once the game is ready, so that it answers at once. A start's first
 // update builds the first scene; where it fetches the room's files first (the Adoption Center of a start without a pet
 // out) it is a task of the game's own, some seconds long, and the game area with every window in it is inert meanwhile
 // (browser-native-save-boundary.js). Ready is what the page sees of the game in both runtimes: an update has run
 // since the start (the game tick has moved, which also ends the progress line) and the game area
 // is not inert. A start that never gets there still gets its window, LOCAL_FILES_REOPEN_WAIT_MS after it began (the
 // window then takes the keyboard when the game area answers, browser-local-files-panel.js); a game that has failed
 // or closed meanwhile gets none. The window's modules are fetched during the wait, so that it is drawn at once.
 const LOCAL_FILES_REOPEN_WAIT_MS=30000;
 function reopenLocalFiles(place){
  const until=Date.now()+LOCAL_FILES_REOPEN_WAIT_MS;let first=null;void localFilesModule().catch(()=>{});
  const watch=()=>{if(phase!=='playing')return;const tick=application.currentTick(),moved=typeof tick==='number'&&tick!==(first??=tick);if(moved&&!workspace.inert||Date.now()>=until)openLocalFiles(place);else view.requestAnimationFrame(watch);};
  watch();
 }
 function openLocalFiles(place=null){
  if(!['playing','idle','closed','initializing'].includes(phase)||saving||importing||!browserLocalFilesKeys().every(availability.allowed))return;
  const token=phase!=='playing'?++pregamePanelToken:null;
  if(token!==null)closePregamePanels('local-files');
  localFilesPanel??=localFilesModule().then(m=>m.createBrowserLocalFilesPanel({container:workspace,i18n,editor:editorFiles,hexAllowed:()=>['menu.options','menu.options.hex_options','command.61214'].every(availability.allowed),configuration:uiConfiguration /*the deployment's File Manager total and number of files*/,switches:{hidden:availability.hidden('local_files.switch'),allowed:()=>availability.allowed('local_files.switch')} /*the content check boxes*/,skinUse:{hidden:browserSelectSkinzKeys().some(availability.hidden),allowed:()=>browserSelectSkinzKeys().every(availability.allowed)} /*the deployment's restriction of Select Skinz holds for the window's skin choice*/,storage:optionStorage,caseButtonColors,pigsBunnies:{on:which=>pigsBunniesSetting.enabled[which]===true,set:(which,value)=>pigsBunniesSetting.set(which,value),hidden:availability.hidden(BROWSER_PIGS_BUNNIES_CONTROL),allowed:()=>availability.allowed(BROWSER_PIGS_BUNNIES_CONTROL)} /*Breeds: Pigz and Bunnyz: whether the pig and whether the bunny are adoptable, read at load*/,game:()=>phase==='playing'||phase==='initializing'?application?.localFiles??null:null,running:()=>phase==='playing'||phase==='initializing',restart:reloadForLocalFiles,download:downloadFile,pets:{hidden:version=>browserImportFromKeys(version).some(availability.hidden),allowed:version=>browserImportFromKeys(version).every(availability.allowed),deletion:{hidden:availability.hidden(BROWSER_LOCAL_PET_DELETE_KEY),allowed:()=>availability.allowed(BROWSER_LOCAL_PET_DELETE_KEY)},importPetz5:async(file,pet)=>{if(phase==='playing'&&browserImportPetKeys().every(availability.allowed))return application.localFiles.pets('import5',{name:file.name,bytes:new Uint8Array(await file.arrayBuffer())});const done=await importPet(file);if(done===true)localPetsImported.push({file:file.name,size:file.size,name:pet.name,breed:pet.breed,kind:pet.kind});return done===true?{ok:true}:{ok:false,code:done===false?'pet-store':'busy'};},waiting:()=>localPetsImported.map(row=>({...row}))},voiceEngine:voiceEngineFiles() /*the Voice Commands Engine this browser keeps*/,onError:reason=>recovered(reason,'File Manager window')}));
  // Opened from an Intro page, the window is that dialog's own and comes above it: its holder is marked before the
  // stacking (browser-port-window-stacking.js) first sees it, which open() attaches before its first wait.
  const owned=introShown();
  void localFilesPanel.then(panel=>{if(token!==null&&(phase==='playing'||token!==pregamePanelToken))return;if(token!==null)closePregamePanels('local-files');const opening=panel.open(place),holder=workspace.querySelector('[data-browser-options="local-files"]');if(holder){if(owned)holder.dataset.portOwned='true';else delete holder.dataset.portOwned;}return opening;}).catch(reason=>{localFilesPanel=null;gameStatus.show(t('localFiles.error.open',{message:String(reason?.message??reason)}),'alert');view.console.error(reason);});
 }
 let gameAudio=null;
 let phase='idle',application=null,error=null,audio=null,audioUnlock=null,petStorage=null,playsceneStorage=null,photoStorage=null,uploadStorage=null,storagePromise=null,saving=false,importing=false;
 let optionsPanels=null,lastErrorSnapshot=null,loadingStage=null;
 let mobileLayout=null,wideRooms=null,initialRoomFrame=null;
 const phoneView=createBrowserPhoneView({storage:optionStorage});
 const isPregameFill=()=>!showcase&&(['idle','closed','loading','awaiting-audio'].includes(phase)||(phase==='initializing'&&workspace.querySelector('[role=menubar]')===null&&!introShown()));
 let lastPregameFill=null;
 const syncPregameFill=()=>{
  if(!mobileLayout)return;
  const next=isPregameFill();
  if(next!==lastPregameFill){lastPregameFill=next;mobileLayout.refresh();}
 };
 const mobileControls=createBrowserMobileControls({container:workspace,controls:touchControls,i18n,onChange:()=>{if(mobileLayout){mobileLayout.refresh();syncFileIcons();}},onRoomMode:value=>phoneView.set(value),onZoomLevel:value=>mobileLayout?.setZoomLevel(value),onSave:()=>void saveNow(),onBackUp:()=>void backUpNow(),onArrow:(code,held)=>{if(!application||phase!=='playing'||held&&workspace.querySelector('[aria-modal="true"]'))return;void Promise.resolve(application.setTouchArrow?.(code,held)).catch(reason=>recovered(reason,'touch bar arrow'));}});if(!showcase)mobileLayout=createBrowserMobileLayout({page,viewport,workspace,overlay,pregameFill:isPregameFill,roomView:phoneView,extendedRoom:{active:()=>wideRooms?.active(),arrange:args=>wideRooms?.arrange(args)??null,setPhoneNative:value=>wideRooms?.setPhoneNative(value),phoneDimensions:()=>wideRooms?.phoneDimensions(),phoneViewport:(...args)=>wideRooms?.phoneViewport(...args)},touchBar:{element:touchControls,capable:()=>view.__REFRAMED_DESKTOP_PETZ__===true?mobileControls.visible:mobileControls.capable},onRoomView:value=>{mobileControls.setPhoneView(value);if(mobileLayout)syncFileIcons();},onStage:()=>application?.stageChanged?.()});
 // The save and download icons (port additions; browser-back-up-now.js) of the game's menu bar, and in phone mode the touch bar's.
 installBrowserBackUpNowStyle(doc);mobileControls.save.dataset.portCommand=BROWSER_SAVE_NOW.kind;mobileControls.backUp.dataset.portCommand=BROWSER_BACK_UP_NOW.kind;
 // The port's help pages (web/content/help, listed by its contents.json) are topics of the help window, reread at each
 // opening, after the page help-menu.json's Help row may name; the windows' Help buttons open one by name (helpViewer.page).
 // A help picture that does not rebuild is a port error the game goes on after (the calm window, recoveredErrors).
 const helpPage=helpMenu?.helpPage??null,helpFetch=(...args)=>view.fetch(...args),helpViewer=createBrowserHelpViewer({container:workspace,i18n,game:PETZ_HELP,onError:reason=>recoveredErrors.report(reason,'Help viewer'),load:async()=>{const r=await view.fetch('/api/native-help');if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();},
  portPages:async help=>{const [own,listed]=await Promise.all([helpPage&&loadBrowserHelpPage(helpPage,helpFetch).catch(error=>error),loadBrowserHelpPages(helpFetch,PETZ_HELP_PAGES,name=>name!=='asset-editor'||uiConfiguration.desktopAssetEditor)]);
   return [...(helpPage?[{name:helpPage.replace(/\.md$/,''),source:own}]:[]),...listed].map(({name,source})=>browserHelpPortTopic(source,help,name,undefined,i18n));}});
 // Options > General Options > Presentation FPS (port setting): the player's choice, else PETZ_FPS.
 const frameRate=createBrowserFrameRateSetting({storage:optionStorage,defaultFps:uiConfiguration.fps??20});
 // Options > General Options > FPS / TPS overlay (port setting, off by default): shown over the game area while a game runs.
 const RATE_OVERLAY=BROWSER_FPS_OVERLAY_CONTROL,rateOverlaySetting=createBrowserRateOverlaySetting({storage:optionStorage});
 // Options > General Options > Use GPU drawing (port setting; hidden key: never used): on unless the player chose off where
 // a GPU is detected, else off with its check box disabled. The detection (browser-gpu-detection.js) runs once, when a game
 // start first reads the setting. While it is on, the overlay also names the drawing backend in use.
 const gpuDrawingSetting=availability.hidden(BROWSER_GPU_DRAWING_CONTROL)?null:createBrowserGpuDrawingSetting({storage:optionStorage,detect:()=>detectBrowserGpu(view)});
 const drawingNote=d=>d.backend==='gpu'?t(d.software?'overlay.gpuSoftware':'overlay.gpuOn'):t('overlay.gpuOff',{reason:t('overlay.gpuReason.'+d.reason)});
 const rateOverlay=createBrowserRateOverlay({container:workspace,i18n,menuBar:()=>workspace.querySelector('[data-desktop-menu]'),counters:()=>{const c=application.rateCounters();return c?.drawing?{...c,note:drawingNote(c.drawing)}:c;}});
 const syncRateOverlay=()=>{if(['playing','stopped'].includes(phase)&&rateOverlaySetting.enabled&&!availability.hidden(RATE_OVERLAY)&&typeof application?.rateCounters==='function')rateOverlay.start();else rateOverlay.stop();};
 rateOverlaySetting.subscribe(syncRateOverlay);
 // Sound Options > Mute when the game is in the background (port setting, off by default; hidden key: never mutes).
 const backgroundMute=createBrowserBackgroundMute({view,doc,storage:optionStorage,active:()=>!availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)});
 const mountedAt=Date.now(),breadcrumbs=[];
 const sampleErrorContext=()=>lastErrorSnapshot=sampleBrowserErrorContext(application,lastErrorSnapshot);
 function breadcrumb(action,fields={}){breadcrumbs.push({action,ms:Date.now()-mountedAt,...fields});if(breadcrumbs.length>24)breadcrumbs.shift();sampleErrorContext();}
 workspace.addEventListener('pointerdown',event=>{const rect=workspace.getBoundingClientRect?.();if(rect&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))breadcrumb('pointer',{x:Math.round(event.clientX-rect.left),y:Math.round(event.clientY-rect.top)});},{capture:true});
 workspace.addEventListener('click',event=>{const value=event.target?.closest?.('[data-command-id]')?.dataset?.commandId;if(value!==undefined&&/^\d+$/.test(value))breadcrumb('command',{command:Number(value)});},{capture:true});
 // Cancel the browser's own context menu across the page during event capture so
 // in-game menus and right-click actions run without opening browser options.
 suppressBrowserContextMenu(doc);
 workspace.addEventListener('contextmenu',event=>{
  event.preventDefault();
 },{capture:true});
 // Tools > Editor (port addition, browser-pet-editor-session.js): the one window of the port that pauses the game. The
 // game is paused and saved, and the editor (editor/pet-editor.js, loaded at the first opening) covers the whole browser
 // window over this page, which stays in memory, inert and unscrolled until Back to the game.
 let pageOverflow=null;
 const petEditor=createBrowserPetEditorSession({application:()=>application,save:()=>savePets(),
  mount:async({name,bytes,source,onBack,onPutBack})=>(await import('./editor/pet-editor.js')).mountPetEditor({document:doc,name,bytes,t,download:downloadFile,onBack,preview:request=>application.petEditor.preview(request),kind:source,putBack:onPutBack}),
  cover:on=>{const style=doc.documentElement.style;page.inert=on;if(on){pageOverflow=style.overflow;style.overflow='hidden';}else{style.overflow=pageOverflow??'';pageOverflow=null;}},
  confirm:text=>view.confirm(text),notify:text=>gameStatus.show(text,'status',{duration:9000}),t,
  // Put back into the game for one of the player's pets: the game's own save and close (as Local Files' Reload game),
  // the pet storage, and the page started again with its notice under the restore notice's tab key.
  close:()=>closeGame(null,{reset:true}),storage:()=>openBrowserNativePetStorage(),download:downloadFile,
  reload:notice=>{try{tabStorage?.setItem('petz-restore.notice',notice);}catch{}view.location.reload();}});
 // Not while the pet editor covers the page: the reminder waits until the player is back in the game.
 function canShowBackupReminder(){return !showcase&&!doc.hidden&&!saving&&!importing&&!petEditor.editing&&!availability.hidden(BROWSER_BACKUP_REMINDERS_CONTROL)&&browserPlayerFileKeys('backup').every(availability.allowed);}
 function sampleWhilePlaying(session=application){
  if(application!==session)return;
  if(phase==='playing'){
   sampleErrorContext();
   backupReminder.sample();
  }else if(phase!=='closing')return;
  // A player can cancel the exit dialog after one or more timer intervals.
  view.setTimeout(()=>sampleWhilePlaying(session),5000);
 }
 // The touch bar's Arrow keys drive the Red Toy Car and nothing else, so they are offered only while one stands in the room.
 function watchToyCar(session=application){
  if(application!==session)return;
  if(phase==='playing'){
   if(mobileControls.visible)mobileControls.setArrows(application.redToyCarOut());
  }else if(phase!=='closing')return;
  view.setTimeout(()=>watchToyCar(session),500);
 }

 const picturePicker=createBrowserPicturePicker({container:doc.body,area:workspace,i18n,gallery:browserPictureGalleryKeys().every(availability.allowed)?()=>openPictureGallery({choose:true}):null}),openFilePicker=createBrowserOpenFilePicker({container:doc.body,area:workspace,i18n});
 const licenceDialog=createBrowserLicenceDialog({container:viewport,i18n,installedMods:modBoot.enabled?installedModService:null,fetch:(...args)=>view.fetch(...args)});
 // One set of levels for Sound Options and the Music Box panel's Music volume: each hears the other's writes.
 const soundLevels=createBrowserSoundLevels({snapshot:()=>application.soundOptions.snapshot(),apply:value=>application.soundOptions.apply(value)});
 const jukeboxPanel=createBrowserMusicBoxJukebox({container:viewport,runtime:()=>application.jukebox,sound:()=>soundLevels,i18n});
 // Rehoming (port addition): the Adoption Center's Rehome a Pet and Petz Looking for a Home dialogs.
 const desktopOnline=view.__REFRAMED_DESKTOP__===true;
 const rehomeSetting=createBrowserRehomeSetting({storage:optionStorage,desktop:desktopOnline,defaultServer:onlineDefault,i18n});
 const onlineOptions=createBrowserOnlineOptions({container:workspace,i18n,rehome:rehomeSetting,reports:reportSetting,desktopFetch:desktopOnline?(...args)=>view.fetch(...args):null});
 const rehomingPanel=createBrowserRehoming({container:workspace,attachments:{
  collect:async bytes=>view.__REFRAMED_DESKTOP_RESOURCES__===true||localFilesStored()||customBreedsStored()||optionStorage?.getItem('petz-port.hex-options')!=null?
   (await import('./browser-rehoming-files.js')).collectRehomingFiles(bytes,{storage:optionStorage}):[],
  prepare:async (bytes,files)=>(await import('./browser-rehoming-install.js')).prepareRehomingInstall(bytes,files,{storage:optionStorage,localFiles:application?.localFiles,configuration:uiConfiguration})
 },playerSetting:rehomeSetting,origin:view.location?.origin,desktop:view.__REFRAMED_DESKTOP__===true,runtime:()=>phase==='playing'&&!saving&&!importing?application?.rehoming??null:null,uiConfiguration,i18n,fetch:(...args)=>view.fetch(...args),storage:optionStorage,notify:(text,role='status')=>text===null?gameStatus.hide():gameStatus.show(text,role,{duration:role==='alert'?0:9000}),setInterval:(...args)=>view.setInterval(...args),clearInterval:id=>view.clearInterval(id)});
 view.addEventListener?.('pagehide',()=>rehomingPanel.endVisit({keepalive:true})); //a visitor's claim is released as the page goes
 view.addEventListener?.('pagehide',()=>startRecord?.leave()); //a page the player leaves or reloads did not end by itself
 // Leave save (port addition): a hidden page may be frozen or discarded with no further event (a phone's app switch), so the
 // pet autosave is made due as the page is hidden, and its waiting request is withdrawn when the page is shown again
 // (browser-pet-autosave.js requestNow). pagehide asks too: a save already under way may still be written.
 const saveOnLeave=hidden=>{if(phase==='playing')try{application?.saveOnLeave?.(hidden);}catch(error){recovered(error,'save on leaving the page');}};
 doc.addEventListener?.('visibilitychange',()=>saveOnLeave(doc.visibilityState==='hidden'));
 view.addEventListener?.('pagehide',()=>saveOnLeave(true));
 // Vase send (port addition): the room list for a right-clicked Marble Vase with flowers.
 const vaseSendPanel=createBrowserVaseSend({container:workspace,runtime:()=>phase==='playing'&&!saving&&!importing?application?.vaseSend??null:null,i18n,notify:text=>gameStatus.show(text,'status',{duration:6000})});
 // Help > Report a Bug... (port addition, shared/browser-bug-report-dialog.js): the crash report's content, taken as it opens, with
 // the player's answers; the game keeps running under the dialog, whose module loads at the first opening. The picture it
 // may attach is held by an attachments owner of its own, made for each opening with the report server's settings, so a
 // crash meanwhile still has the crash popup's.
 let bugReport=null;
 function openBugReport(){
  if(!['playing','stopped'].includes(phase))return;const context={...reportContext(phase),now:new Date()};
  bugReport??=import('../shared/browser-bug-report-dialog.js').then(m=>m.createBrowserBugReportDialog({document:doc,i18n,reports,area:workspace,attachments:settings=>createBrowserCrashAttachments({document:doc,t,configuration:settings??{}}),download:downloadFile,setTimeout:(...args)=>view.setTimeout(...args),clearTimeout:id=>view.clearTimeout(id),AbortController:view.AbortController??globalThis.AbortController}));
  void bugReport.then(dialog=>{if(['playing','stopped'].includes(phase))dialog.open(context);}).catch(reason=>{bugReport=null;gameStatus.show(t('bugReport.openFailed',{message:String(reason?.message??reason)}),'alert');view.console.error(reason);});
 }
 function requestHelpContent(item){
  if(!availability.allowed('menu.help')||!availability.allowed('menu.help.'+item.key)||!availability.allowed('command.'+item.command))return;
  if(item.action==='licence')return licenceDialog.open(item.page);
  if(item.action==='bug-report')return openBugReport();
  if(item.action==='check-for-updates')return checkDesktopUpdates(view);
  if(item.url)view.open(item.url,'_blank','noopener,noreferrer'); //a url row; the other rows are native actions
 }
 // File > Back Up...'s window makes its download for the game chosen in it (browser-export-target.js): Reframed, the
 // backup; Petz 5 or Petz 4, the files for that game, with a note under the choice. The Back up now icon always makes
 // the Reframed backup.
 const playerTransfer=createBrowserPlayerTransferPanel({container:doc.body,area:()=>workspace,backup:()=>{const target=readBrowserExportTarget(optionStorage);return target==='reframed'?backUpPlayer():filesForGame(target);},restore:restorePlayer,i18n,
  choice:(panelDocument,changed)=>{const made=createBrowserExportTargetSelect(panelDocument,{t,storage:optionStorage,onChange:changed});return{...made,note:()=>made.select.value==='reframed'?'':t('exportTarget.note.'+made.select.value)};}});
 function requestPlayerFiles(kind){if(kind==='save')return savePets();if(kind===BROWSER_SAVE_NOW.kind)return saveNow();if(kind===BROWSER_BACK_UP_NOW.kind)return backUpNow();if(!['backup','restore'].includes(kind)||!browserPlayerFileKeys(kind).every(availability.allowed)||saving||importing||!BACKUP_PHASES.includes(phase))return;if(phase!=='playing'){++pregamePanelToken;closePregamePanels('transfer');}playerTransfer.open(kind);}
 // Before Run and after native Close: Local Files, the gallery, backup and Online Options, without Save Petz. What a row
 // fails at is said in the calm window, and a menu that cannot be built leaves the page as it is, Run included.
 try{attachBrowserIdleFileMenu(idleMenu,{i18n,uiConfiguration,playerFiles:requestPlayerFiles,online:()=>requestOptions('online'),pictureGallery:()=>void openPictureGallery(),localFiles:()=>openLocalFiles(),onError:reason=>recovered(reason,'File menu before the game')});}catch(reason){recovered(reason,'File menu before the game');}
 // Options > Voice Commands (port addition, off by default). Its modules load
 // only when the panel opens or the stored option is on (see startVoice).
 // Each heard result sent to the game is shown briefly over the game area,
 // unless General Options' voice command feedback switch (port setting, on by
 // default) is off or hidden; switching it off removes a shown line at once.
 let voice=null,voicePanel=null,voiceFeedback=null;
 const pigsBunniesSetting=createBrowserPigsBunniesSetting({storage:optionStorage,fallback:uiConfiguration.pigsBunnies===true}); //Adoptable pigs and bunnies (port setting, a choice per animal: File > Local Files' Pigz and Bunnyz boxes; read at load)
 const horsesSetting=createBrowserHorsesSetting({storage:optionStorage,fallback:uiConfiguration.horses!==false}); //Port species Horsez (.horse), on by default
 const neglectOfflineSetting=createBrowserNeglectOfflineSetting({storage:optionStorage,fallback:uiConfiguration.preventOfflineNeglect!==false});
 const neglectPutAwaySetting=createBrowserNeglectPutAwaySetting({storage:optionStorage,fallback:uiConfiguration.preventPutAwayNeglect!==false});
 const catsEatMiceSetting=createBrowserCatsEatMiceSetting({storage:optionStorage}); //Cats hunt and eat mice (port setting, Behavior Options; off by default)
 const catsEatFishSetting=createBrowserCatsEatFishSetting({storage:optionStorage,fallback:uiConfiguration.catsEatFish===true});
 const growWhileAwaySetting=createBrowserGrowWhileAwaySetting({storage:optionStorage,fallback:uiConfiguration.growWhileAway===true}); //Petz grow up while game is closed (port setting, Behavior Options; off by default; read when the game starts)
 const nameTagsSetting=createBrowserNameTagsSetting({storage:optionStorage,fallback:uiConfiguration.nameTags===true}); //Draw name tags on petz (port setting, General Options; off by default)
 const widescreenPlayroomsSetting=createBrowserWidescreenPlayroomsSetting({storage:optionStorage,navigator:view.navigator,desktopBuild:uiConfiguration.desktopBuild});
 if(!showcase)wideRooms=createBrowserWideRoom({page,viewport,workspace,setting:widescreenPlayroomsSetting,
  onViewport:()=>application?.stageChanged?.(),
  install:(key,wings,revision,windowPixels)=>application?.setWideRoom(key,wings,revision,windowPixels),
  refresh:()=>mobileLayout?.refresh()});
 const skipIntroSetting=createBrowserSkipIntroSetting({storage:optionStorage,fallback:uiConfiguration.desktopBuild});
 const gameplaySettings=createBrowserGameplaySettings({storage:optionStorage,uiConfiguration}); //General Options > Gameplay (port settings, each with its deployment default)
 const voiceFeedbackSetting=createBrowserVoiceFeedbackSetting({storage:optionStorage}),voiceFeedbackShown=()=>voiceFeedbackSetting.enabled&&!browserVoiceFeedbackHidden(availability);
 voiceFeedbackSetting.subscribe(on=>{if(!on)voiceFeedback?.hide();});
 async function voiceController(){
  const owner=application;
  if(!voice){const [{createBrowserVoiceCommands},{createBrowserVoicePanel},{createBrowserVoiceFeedback,browserVoiceFeedbackText}]=await Promise.all([import('../shared/browser-voice-capture.js'),import('../shared/browser-voice-panel.js'),import('./browser-voice-feedback.js')]);
   if(application!==owner||phase!=='playing')return null;
   voiceFeedback??=createBrowserVoiceFeedback({container:viewport});
   voice??=createBrowserVoiceCommands({view,application,onHeard:heard=>{if(voiceFeedbackShown())voiceFeedback.show(browserVoiceFeedbackText(heard,i18n));}});voicePanel??=createBrowserVoicePanel({container:workspace,voice,i18n});}
  return voice;
 }
 const voiceAllowed=()=>availability.allowed('menu.options')&&availability.allowed('menu.options.voice_commands')&&availability.allowed('command.61203');
 // File > Local Files' Voice Commands Engine row (none where the deployment hides Voice Commands): what this browser
 // keeps of the speech engine (browser-voice-engine-store.js), whether Voice Commands is on (in this game, or as
 // stored when none runs) and Delete, which turns Voice Commands off first: left on, the next start would download
 // the engine again.
 function voiceEngineFiles(){
  if(['menu.options','menu.options.voice_commands','command.61203'].some(availability.hidden))return null;
  const kept=()=>import('../shared/browser-voice-engine-store.js').then(m=>m.createBrowserVoiceEngineStore()),live=()=>voice&&phase==='playing'?voice:null;
  const stored=()=>{try{return JSON.parse(optionStorage?.getItem('petz-port.voice')??'null');}catch{return null;}};
  const desktop=view.__REFRAMED_DESKTOP__===true;
  async function nativeCache(method){const response=await view.fetch('/__desktop/voice',{method});if(!response.ok)throw Error('Voice cache: HTTP '+response.status);return response.status===204?null:response.json();}
  return{usage:async()=>{const browser=await (await kept()).usage();if(!desktop)return browser;
    const disk=await nativeCache('GET');return {files:browser.files+disk.files,bytes:browser.bytes+disk.bytes,complete:browser.complete||Object.values(disk.engines).some(e=>e.installed)};
   },on:()=>{const state=live()?.snapshot();return state?state.enabled||state.engine==='loading':stored()?.enabled===true;},
   remove:async()=>{const running=live(),option=stored();if(running)await running.disable();else if(option?.enabled===true)try{optionStorage.setItem('petz-port.voice',JSON.stringify({...option,enabled:false}));}catch{}const browser=await(await kept()).remove();if(!desktop)return browser;
    const disk=await nativeCache('GET');await nativeCache('DELETE');return {...browser,files:browser.files+disk.files,bytes:browser.bytes+disk.bytes};}};
 }
 async function startVoice(){
  if(!voiceAllowed())return;let stored=false;try{stored=JSON.parse(optionStorage.getItem('petz-port.voice')??'null')?.enabled===true;}catch{}
  if(stored)await (await voiceController())?.enable();
 }
 // Tools > Editor: the chooser's Open in the editor (petEditor above).
 async function openPetEditor(request){
  if(phase!=='playing'||saving||importing||!browserPetEditorState(availability).allowed)return{refused:{code:'busy',args:{}}};
  breadcrumb('pet-editor');
  const answer=await petEditor.open(request);
  if(answer?.opened)await optionsPanels?.close();
  return answer;
 }
 // The desktop payload supplies the workbench. Neither the web release nor its worker imports it.
 let editorLoad;
 function desktopEditor(){
  return editorLoad??=new Promise((resolve,reject)=>{
   const script=doc.createElement('script');
   script.type='module';script.src='/__desktop_editor/editor.js';
   script.onerror=()=>reject(Error('Could not load the desktop asset editor.'));
   script.onload=()=>resolve(view.__REFRAMED_ASSET_WORKBENCH__);
   doc.head.appendChild(script);
  }).then(async editor=>{
   const [form,keep,files]=await Promise.all([import('../shared/browser-packet-form.js'),import('../shared/browser-picture-keep.js'),import('./browser-local-files-store.js')]);
   return editor({application:()=>phase==='playing'&&!saving&&!importing?application:null,storage:optionStorage,files,configuration:uiConfiguration,
    mutePen:value=>backgroundMute.setTransientMute(value),
    download:downloadFile,helpViewer,pictureKeeper:keep.browserPictureKeeper(),rebuildNativeApplicationJxl:form.rebuildNativeApplicationJxl});
  }).catch(reason=>{editorLoad=null;throw reason;});
 }
 const editorFiles=uiConfiguration.desktopBuild&&uiConfiguration.desktopAssetEditor?{
  allowed:()=>phase==='playing'&&!saving&&!importing&&browserPetEditorState(availability).allowed,
  list:async snapshot=>(await desktopEditor()).list(snapshot),
  read:async entry=>(await desktopEditor()).read(entry),
  save:async snapshot=>(await desktopEditor()).save(snapshot),
  remove:async entry=>(await desktopEditor()).remove(entry),
  async open(entry){
   const editor=await desktopEditor();
   if(!editorFiles.allowed())throw Error('Return to a running room to open the editor.');
   await editor.open(entry);
   (await localFilesPanel)?.close();
  }
 }:null;
 function requestOptions(kind){
  if(kind==='asset-editor'){
   if(editorFiles?.allowed())
    void desktopEditor().then(editor=>editor.open()).catch(reason=>recovered(reason,'Desktop editor'));
   return;
  }
  if(kind?.roomSet==='classic'||kind?.roomSet==='restored'){
   // Apply at a game update after General Options has finished its modal continuation.
   const owner=application;
   view.setTimeout(()=>{if(application===owner&&phase==='playing')void switchRoomSet(kind.roomSet);},0);
   return;
  }
  if(kind==='online'){
   if(!saving&&!importing&&['idle','playing','stopped','closed'].includes(phase)&&['menu.options','menu.options.online_options','menu.online','menu.online.online_options','command.61210'].every(availability.allowed)){if(phase!=='playing'){++pregamePanelToken;closePregamePanels('online');}void onlineOptions.open('online');}
   return;
  }
  if(kind==='screensaver-activate'||kind==='screensaver-options'){
   const activate=kind==='screensaver-activate',menu=activate?'menu.file':'menu.options';
   if(phase==='playing'&&!saving&&!importing&&availability.allowed(menu)&&
      availability.allowed(menu+(activate?'.activate_screen_saver_now':'.screen_saver_options'))&&
      availability.allowed('command.'+(activate?20001:20012)))openDesktopScreenSaver(view,activate?'activate':'options');
   return;
  }
  breadcrumb('options');
  if(kind==='mods'){openMods();return;}
  if(kind==='local-files'){openLocalFiles();return;}
  if(kind==='picture-gallery'){void openPictureGallery();return;}
  if(kind==='voice'){if(phase==='playing'&&!saving&&!importing&&voiceAllowed())void voiceController().then(controller=>{if(controller&&controller===voice&&phase==='playing')voicePanel.open();}).catch(reason=>view.console.error(reason));return;}
  // Tools and Scene commands use their own menu keys when opening a panel.
  if(phase!=='playing'||saving||importing||(kind==='room-items'?!browserSceneRowKeys(kind).every(availability.allowed):kind==='pet-manager'?!browserPetManagerState(availability).allowed:kind==='cheat'?!browserToyCaseState(availability).allowed:kind==='editor'?!browserPetEditorState(availability).allowed:kind==='breed'?!browserBreedState(availability,uiConfiguration).allowed:!['debug','sound','hosts','behavior','keybind','mutation','hex'].includes(kind)||!availability.allowed('menu.options')||!availability.allowed('menu.options.'+kind+'_options')||!availability.allowed('command.'+({sound:61200,debug:61201,hosts:61204,keybind:61206,behavior:61207,mutation:61211,hex:61214}[kind]))))return;
  // Options panels open centred in the game area (workspace), as DS_CENTER does for General Options.
  optionsPanels??=createBrowserOptionsPanels({container:workspace,keybinds:{snapshot:()=>application.keybindOptions.snapshot(),apply:value=>application.keybindOptions.apply(value)},hosts:{get rooms(){return browserHostRooms(Boolean(restoredRoomSet));},snapshot:()=>application.hostOptions.snapshot(),apply:value=>application.hostOptions.apply(value),control:key=>({hidden:availability.hidden(key),allowed:availability.allowed(key)})},behavior:{snapshot:()=>application.behaviorOptions.snapshot(),apply:value=>application.behaviorOptions.apply(value),control:key=>({hidden:availability.hidden(key),allowed:availability.allowed(key)})},hex:{snapshot:()=>application.hexOptions.snapshot(),apply:value=>application.hexOptions.apply(value)},mutations:{snapshot:()=>application.mutationOptions.snapshot(),apply:value=>application.mutationOptions.apply(value)},breed:{snapshot:()=>application.breedOptions.snapshot(),apply:value=>application.breedOptions.apply(value)},editor:{snapshot:()=>application.petEditor.snapshot(),open:request=>openPetEditor(request)},i18n,
   sound:{snapshot:()=>soundLevels.snapshot(),apply:value=>soundLevels.apply(value),subscribe:listener=>soundLevels.subscribe(listener),backgroundMute:availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)?null:{enabled:()=>backgroundMute.enabled,set:value=>backgroundMute.set(value),allowed:()=>availability.allowed(BROWSER_BACKGROUND_MUTE_CONTROL)}},
   cheats:{snapshot:()=>application.cheatOptions.snapshot(),apply:value=>application.cheatOptions.apply(value),hostStatus:()=>application.cheatOptions.hostStatus(),control:key=>({hidden:availability.hidden(key),allowed:availability.allowed(key)}),i18n},
   debug:{...Object.fromEntries(['status','pause','resume','step','diagnosticsText','setGeometry'].map(name=>[name,(...args)=>application.debugOptions[name](...args)])),testCrash:uiConfiguration.testCrash!==true||availability.hidden('menu.options.debug_options.test_crash')?undefined:requestTestCrash,canTestCrash:()=>availability.allowed('menu.options.debug_options.test_crash'),touchControls:{shown:()=>mobileControls.visible,set:value=>mobileControls.setVisible(value)},backupReminder:browserPlayerFileKeys('backup').some(availability.hidden)?undefined:showBackupReminder},
   reset:resetGame,help:(name,over)=>void helpViewer.page(name,{over})});
  void optionsPanels.open(kind);
 }
 // Debug Options' Show backup reminder now: the panel closes (the reminder lies under an open panel) and the reminder
 // opens at once, whatever its clock and General Options' Backup reminders say.
 async function showBackupReminder(){await optionsPanels?.close();if(phase==='playing')backupReminder.open();}
 async function requestTestCrash(){
  if(phase!=='playing'||saving||importing||!availability.allowed('menu.options.debug_options.test_crash'))return false;
  if(!view.confirm(t('debug.testCrashConfirm')))return false;
  let state=await application.debugOptions.status();
  if(!state.ready||state.busy)throw Error(t('status.busy'));
  if(state.running){if(!state.canPause)throw Error(t('status.busy'));state=await application.debugOptions.pause();}
  if(!state.ready||state.busy||!state.paused||state.running)throw Error(t('debug.testCrashUnavailable'));
  if(phase!=='playing')return false;
  await optionsPanels?.close();
  const reason=Error('Intentional Debug test crash');reason.nativeCode=0x50545a54;
  failed(reason);return true;
 }
 async function resetGame(scope='rooms'){
  if(!['rooms','all'].includes(scope))throw Error(t('reset.choose'));
  if(phase!=='playing'||saving||importing)throw Error(t('status.busy'));
  const impact=scope==='all'?t('reset.all'):t('reset.rooms');
  if(!view.confirm(t('reset.confirm',{impact})))return false;
  optionsPanels.close();
  try{return await resetBrowserGame({scope,storage:optionStorage,offlineDefault:uiConfiguration.preventOfflineNeglect!==false,desktopFetch:view.__REFRAMED_DESKTOP_RESOURCES__===true?view.fetch.bind(view):null,indexedDB:view.indexedDB,close:()=>closeGame(null,{reset:true}),reload:()=>view.location.reload()});}
  catch(reason){gameStatus.show(t('reset.failed',{message:reason.message}),'alert');throw reason;}
 }
 let desktopUpdate=null;
 function syncFileControls(){
  syncPregameFill();
  for(const node of page.querySelectorAll('[data-port-command]')){
   const kind=node.dataset.portCommand;if(!['save','backup','restore'].includes(kind))continue;
   const text=browserPlayerFileCaption(kind,t);if(node.textContent!==text)node.textContent=text;
   node.disabled=!browserPlayerFileKeys(kind).every(availability.allowed)||saving||importing||(kind==='save'?phase!=='playing':!BACKUP_PHASES.includes(phase));
  }
  syncFileIcons();
  desktopUpdate?.sync();
 }
 // Native menus may be constructed in the worker and mounted after controls().
 // Update their real command nodes; there is no hidden external Save button.
 // The startup line gives way to an original dialog that waits for the player (the Intro pages): on a small
 // screen it would lie over that dialog, and nothing is starting while the player reads it.
 const syncProgress=()=>{progress.style.visibility=phase==='initializing'&&workspace.querySelector('[role=dialog][data-native-dialog-id]')?'hidden':'';};
 // A port window open before Run (Local Files, the Picture Gallery) covers the Run button, as it does on a desktop, where
 // it lies above it; on a phone the game area is a layer of its own under the button, so the button steps aside.
 // While the idle menu bar is shown, pre-game panels stay below the 22 px bar so switching between them works like Oddballz and Babyz.
 const coverStart=()=>{
  const panels=workspace.querySelectorAll?.(':scope > [data-browser-options]')??(workspace.querySelector(':scope > [data-browser-options]')?[workspace.querySelector(':scope > [data-browser-options]')]:[]);
  start.style.visibility=panels.length?'hidden':'';
  const top=idleMenu.hidden?'':`${BROWSER_GAME_TOP+22}px`;
  for(const panel of panels)if(panel.style&&panel.style.top!==top&&(top||panel.dataset?.idleInset==='true')){panel.style.top=top||`${BROWSER_GAME_TOP}px`;if(panel.dataset){if(top)panel.dataset.idleInset='true';else delete panel.dataset.idleInset;}}
 };
 const nativeMenuMounted=()=>workspace.querySelector('[role=menubar]')!==null;
 const syncIdleMenu=()=>{
  const show=['idle','closed','loading','awaiting-audio'].includes(phase)||(phase==='initializing'&&!nativeMenuMounted());
  idleMenu.hidden=!show;idleMenu.style.display=show?'flex':'none';
  if(idleMenu.parentElement)idleMenu.parentElement.style.zIndex=show?'10001':'15';
  if(!show)for(const panel of idleMenu.querySelectorAll('[role=menu]'))panel.remove();
 };
 const fileControlsObserver=typeof view.MutationObserver==='function'?new view.MutationObserver(()=>{syncIdleMenu();syncFileControls();syncProgress();coverStart();}):null;fileControlsObserver?.observe(page,{childList:true,subtree:true});
 function controls(){
  if(phase!=='playing'){mobileControls.releaseArrows();mobileControls.setArrows(false);}
  syncIdleMenu();
  availability.apply(start,'toolbar.start',{hidden:!['idle','awaiting-audio'].includes(phase),disabled:!['idle','awaiting-audio'].includes(phase)||importing});
  // The touch bar shows or hides before its file icons are synced: moving them refits the page, which measures the bar.
  touchControls.hidden=phase!=='playing';
  syncFileControls();
  overlay.style.display=start.hidden&&progress.hidden?'none':'flex';syncRateOverlay();
 }
 // Startup phases keep the Reframed loading picture centred over the game area until the first scene finishes (hidden
 // while native Intro dialogs are open); in-game scene travel and audio prompts use the compact loading line instead.
 let firstSceneLoaded=false;
 function showProgress(text,bottom=false,{splash=!firstSceneLoaded&&phase!=='awaiting-audio',fraction=null}={}){
  loadingStage=phase==='loading'?(loadingStage??'files'):phase==='playing'?'scene-build':phase;
  if(loadingStage==='scene-build')workspace.dataset.sceneLoading='true';else delete workspace.dataset.sceneLoading;
  setLoading(text,{splash,fraction:splash?fraction:null,bottom});controls();syncProgress();
 }
 function hideProgress(){if(phase==='playing'||phase==='initializing')firstSceneLoaded=true;loadingStage=null;delete workspace.dataset.sceneLoading;progress.hidden=true;overlay.style.zIndex='1';controls();}
 const prepared=new Map(),megabytes=n=>(n/1048576).toFixed(1),fileLabel=name=>({strings:t('progress.strings'),bytes:t('progress.bytes')})[name]??name.replace(/[A-Z]/g,c=>' '+c.toLowerCase());
 let loadingFraction=null;
 function loaderProgress(event){
  if(phase!=='loading')return;loadingStage=event.stage;if(event.stage==='prepare'){noteStartStep('prepare');loadingFraction=0.88;showProgress(t('progress.prepare'),false,{fraction:loadingFraction});return;}
  if(event.stage==='localFiles'){noteStartStep(`localFiles ${event.done} of ${event.total}`);loadingFraction=0.88+0.03*(event.total>0?event.done/event.total:0);showProgress(t('progress.localFiles',{done:event.done,total:event.total}),false,{fraction:loadingFraction});return;}
  if(event.stage==='retry'){showProgress(t('progress.retry',{attempt:event.attempt,count:event.attempts}),false,{fraction:loadingFraction});return;}
  const {files,bytes,images}=event,done=Math.min(files.done+(event.completed?0:1),files.count),count=`${done}/${files.count}`;
  noteStartStep(`${event.stage} ${event.resource??event.file} ${done} of ${files.count}${images?` image ${images.done} of ${images.count}`:''}`);
  // Several byte files are prepared at once, each with a count of its own parts (pictures, sprites, sounds, animations):
  // the line counts the parts of all of them together, so it only goes up.
  if(event.stage==='rebuild'){prepared.set(event.resource??event.file,images);let made=0,total=0;for(const row of prepared.values()){made+=row.done;total+=row.count;}loadingFraction=0.72+0.14*(total>0?made/total:0);showProgress(t('progress.images',{count,done:made,total}),false,{fraction:loadingFraction});return;}
  const transfer=bytes?.total>0?bytes.loaded/bytes.total:done/Math.max(1,files.count);
  loadingFraction=Math.max(loadingFraction??0,0.72*transfer);
  showProgress(event.stage==='verify'?t('progress.verify',{file:fileLabel(event.file),count}):t('progress.load',{file:fileLabel(event.file),count,loaded:megabytes(bytes.loaded),total:megabytes(bytes.total),percent:Math.floor(bytes.loaded*100/bytes.total)}),false,{fraction:loadingFraction});
 }
 // The first update builds the scene the original chose; progress stays until it has run.
 // A scene queued while playing (Go To, Adopt Now, the Case; SetArea 4ceb10) is built by the next timer: progress
 // stays from the request until an update after it has run, the new scene's first frame. Nothing is watched otherwise.
 let building=0,watching=false,roomWait=false; // roomWait: a room's files are being fetched (assetStatus below)
 function awaitUpdate(scene,tick){
  const own=++building;watching=true;showProgress(scene?t('progress.buildScene',{scene}):t('progress.buildFirst'),true,{fraction:0.96});
  const watch=()=>{if(own!==building)return;if((phase!=='playing'&&phase!=='initializing')||typeof tick!=='number'||application.currentTick()!==tick){watching=false;if(!roomWait)hideProgress();}else view.requestAnimationFrame(watch);};view.requestAnimationFrame(watch);
 }
 function awaitFirstUpdate(){const first=application.snapshot();awaitUpdate(first?.scene,first?.tick);}
 let desktopSceneActive=false;const presentDesktop=createDesktopScenePresentation(workspace,view);
 function setDesktopWindow(active,bounds){if(!uiConfiguration.desktopScene||active===desktopSceneActive)return;desktopSceneActive=active;presentDesktop(active);mobileLayout.setDesktopScene(active,bounds);view.location.assign('/__desktop/background/'+(active?'enter':'leave'));}
 // stage: the Playpen's stage the game applied, or the room size back (browser-native-stage.js).
 function sceneLoad({scene,tick,desktopMode,desktopBounds,stage,roomFrame}){if(roomFrame){if(phase==='initializing'||phase==='playing')wideRooms?.frame(roomFrame);else if(phase==='loading'){initialRoomFrame=roomFrame;wideRooms?.frame(roomFrame,false);}return;}if(stage){mobileLayout?.setPlaypen(stage.mode==='playpen'||stage.mode==='trial'?stage:null);return;}if(typeof desktopMode==='boolean'){setDesktopWindow(desktopMode,desktopBounds);return;}if(phase==='playing')awaitUpdate(scene,tick);}
 // Load on demand (native-asset-store.js): a room's files are fetched in the update that builds it (or, for the saved room, before the start); the world is held meanwhile.
 function assetStatus({state,room,percent}={}){
  if((phase!=='playing'&&phase!=='initializing')||!room)return;
  // 'ready' can arrive after the scene watch has seen the new room's first update: the line goes with whichever comes last.
  const started=phase==='playing'||application?.currentTick?.()!==null;
  if(state==='ready'){roomWait=false;if(started&&!watching)hideProgress();else showProgress(started?t('progress.buildScene',{scene:room}):t('progress.start'),true,{fraction:started?0.96:0.92});return;}
  if(state!=='loading'&&state!=='waiting'&&state!=='updated')return;
  roomWait=true;const roomFraction=state==='loading'?0.92+0.05*Math.max(0,Math.min(1,(percent??0)/100)):0.92;
  showProgress(state==='loading'?t('progress.loadRoom',{scene:room,percent:percent??0}):state==='waiting'?t('progress.waitRoom',{scene:room}):t('progress.updatedRoom'),true,{fraction:roomFraction});
 }
 // The start has reached the game once an update has run: its record is cleared and the note about an earlier start goes.
 function startReached(first){
  const session=application;
  function watch(){
   if(application!==session)return;
   if(phase==='playing'){
    const tick=session.currentTick();
    if(typeof tick==='number'&&tick!==(first??=tick)){
     startRecord?.finish();interrupted.hidden=true;savedData.begin();return;
    }
   }else if(phase!=='closing')return;
   view.setTimeout(watch,250);
  }
  watch();
 }
 // On the main thread, let the progress text paint before a long synchronous step.
 const painted=()=>new Promise(resolve=>view.requestAnimationFrame(()=>view.setTimeout(resolve,0)));
 function requestImport(){if(browserImportPetKeys().every(availability.allowed)&&(!importing||importingPet)&&!saving&&['idle','playing','stopped'].includes(phase))fileInput.click();}
 const storage=()=>storagePromise??=(openBrowserNativePetStorage().then(value=>petStorage=value));
 // What a report says about the game, the page and the browser at this moment (browser-error-report.js): a crash's, and a bug report's as its dialog opens.
 function reportContext(state){const snapshot=sampleErrorContext(),environment={};for(const [key,read]of Object.entries({userAgent:()=>view.navigator.userAgent,platform:()=>view.navigator.platform,pixelRatio:()=>view.devicePixelRatio,crossOriginIsolated:()=>view.crossOriginIsolated===true,wasm:()=>typeof view.WebAssembly==='object',capabilities:()=>capabilityApi?capabilityApi.summary(capabilityApi.probe(view)):undefined,deviceMemory:()=>view.navigator.deviceMemory,previousStart:()=>startRecord?.previous?.step,storagePersisted:()=>savedData.recorded()?.state})){try{environment[key]=read();}catch{}}
  return{phase:state,runtime:application?.runtime??(application?'main':'starting'),snapshot,viewport:{width:view.innerWidth,height:view.innerHeight},buildId:uiConfiguration.buildId??uiConfiguration.crashReports?.buildId,environment,elapsedMs:Date.now()-mountedAt,fps:frameRate.fps,frameInterpolation:uiConfiguration.frameInterpolation,loadingStage,breadcrumbs:[...breadcrumbs]};}
 function failed(reason){wideRooms?.frame({key:null});setDesktopWindow(false);if(phase==='failed')return;recoveredErrors.close();closeModWindows();backupReminder.close();mobileControls.releaseArrows();audioUnlock?.dispose();const previous=phase;error=reason;phase='failed';start.disabled=true;progress.hidden=true;gameStatus.hide();const context=reportContext(previous);startRecord?.finish();interrupted.hidden=true;savedData.hide();void bugReport?.then(dialog=>dialog.close({force:true})).catch(()=>{});
  const report=createBrowserErrorReport(reason,context);currentErrorReport=report;status.textContent=reason?.unsupported===true?report.message:t('error.failed',{code:report.code,message:report.message});errorText.value=report.text;copyStatus.textContent='';crashDialog.show(report,[status.textContent,rehomingPanel.recoveryNotice()].filter(Boolean).join(' '));
  // The report server's answer brings the attachment choices, the frozen game's picture and Send (browser-report-server.js).
  reports.lookup(target=>{crashTarget=target;crashAttachments=createBrowserCrashAttachments({document:doc,t,configuration:target.configuration??{}});crashDialog.offer(target.configuration);crashUpload.refresh();if(target.configuration?.enabled===true&&target.configuration.screenshotEnabled===true)crashAttachments.capture(workspace);},said=>{copyStatus.textContent=said;});
  view.console.error(reason);controls();}
 // Petz Profile Copy and editor exports: trigger a browser/desktop file download.
 function downloadFile({name,bytes}){const type=/\.zip$/i.test(name)?'application/zip':'application/octet-stream';const url=view.URL.createObjectURL(new view.Blob([bytes],{type})),link=doc.createElement('a');link.href=url;link.download=name;const attach=Boolean(doc.body?.appendChild&&typeof link.remove==='function');if(attach)doc.body.appendChild(link);link.click();if(attach)link.remove();view.setTimeout(()=>view.URL.revokeObjectURL(url),60000);}
 function activateAudio(){const attempt=audioUnlock.resume();void attempt.then(running=>{if(!running&&phase==='awaiting-audio'){label.textContent=t('audio.retry');}});return attempt;}
 async function launch(automatic=false,restarting=false,roomSwitch=false){
  if(desktopUpdate.pending)return;
  if(phase==='awaiting-audio'){void activateAudio();return;}
  if(!availability.allowed('toolbar.start')||phase!=='idle'||importing)return;
  const runtimeConfiguration=launchConfiguration();activeRoomConfiguration=runtimeConfiguration;
  let constructing=false,creationError=null,abandoned=false,roomNotice=null;
  if(restarting){runtimeConfiguration.skipPregame=true;runtimeConfiguration.introAlways=false;}
  gameStatus.hide();breadcrumb('run');phase='loading';firstSceneLoaded=false;loadingFraction=null;start.disabled=true;showProgress(t('progress.files'));
  try{
   // A browser that lacks something every runtime needs is told what, before anything large is loaded.
   const capabilities=capabilityApi?.probe(view)??null;
   if(capabilities?.missing.required.length)throw Object.assign(Error(t('capability.unsupported',{names:capabilities.missing.required.join(', ')})),{name:'UnsupportedBrowser',unsupported:true});
   if(runtimeConfiguration.desktopAssetEditor&&(optionStorage?.getItem('petz.editor.overlays')||optionStorage?.getItem('petz.editor.itemAdjectives'))){
    try{runtimeConfiguration.assetOverrides=await (await desktopEditor()).overrides((error,id)=>recovered(error,'Desktop appearance '+id));}
    catch(reason){recovered(reason,'Desktop appearance overrides');}
   }
   noteStartStep('start');
   if(!restarting){audio=new view.AudioContext();audioUnlock=createBrowserAudioUnlock({audio,target:view});}
   // A press starts the sound; the browser reports it a moment later. Wait that moment (at most 400 ms) before asking for a
   // second press, so the Start game button does not flash after the icon was pressed.
   if(automatic!==true){await Promise.race([activateAudio().catch(()=>false),new Promise(done=>view.setTimeout(done,400))]);if(phase!=='loading')return;}
   if(view.__REFRAMED_DESKTOP__===true||automatic===true){void activateAudio();}
   else if(audio.state!=='running'){
    phase='awaiting-audio';start.className='run-button';start.removeAttribute?.('aria-label');start.title='';start.textContent=t('audio.start');spinner.style.display='none';showProgress(t('audio.wait'));start.focus({preventScroll:true});
    const running=await audioUnlock.waitUntilRunning();if(phase==='failed')return;if(!running)throw Error('Audio activation ended before startup.');
    phase='loading';runFace();spinner.style.display='';showProgress(t('progress.files'));
   }
   if(!restarting){
    let preference;try{preference=optionStorage?.getItem(BROWSER_ROOM_SET_KEY);}catch{}
    const roomSet=['classic','restored'].includes(preference)?preference:runtimeConfiguration.roomSet??'restored';
    if(roomSet==='restored'){
     try{restoredRoomSet=await loadRoomSet();}
     catch(reason){roomNotice=reason.message;}
    }
   }
   runtimeConfiguration.roomSet=restoredRoomSet?'restored':'classic';
   if(restoredRoomSet)runtimeConfiguration.restoredRoomSet=restoredRoomSet;
   if(restoredRoomArt)runtimeConfiguration.restoredFamilyRoomArt=restoredRoomArt;
   Object.assign(runtimeConfiguration,modBoot.begin());if(view.__REFRAMED_DESKTOP_RESOURCES__!==true)await moveCustomBreeds();
   if(view.__REFRAMED_DESKTOP_RESOURCES__===true){
    const local=await import('./browser-local-files-store.js'),store=await local.openBrowserLocalFilesStore({configuration:uiConfiguration});
    try{const rows=await store.list();local.setBrowserLocalFilesActive(optionStorage,rows.length);local.setBrowserLocalBreedsActive(optionStorage,rows);}finally{store.close();}
    runtimeConfiguration.desktopResources=true;
   }
   runtimeConfiguration.customBreedsActive=customBreedsStored();runtimeConfiguration.localFilesOff=localFilesOff();runtimeConfiguration.localFilesActive=localFilesStored()||runtimeConfiguration.localFilesOff!==null;
   const owners={container:workspace,language,photoFormat,petAutosave,onAutosaveStatus,helpMenu,onHelpMenuRequest:requestHelpContent,onJukeboxRequest:value=>jukeboxPanel.open(value),onRehomeRequest:kind=>void rehomingPanel.open(kind),onRehomeConfirm:()=>rehomingPanel.confirmVisit(),onVaseSendRequest:value=>vaseSendPanel.open(value),optionStorage:optionStorage,audioContext:gameAudio??=backgroundMute.attach(audio),frameRate,rateOverlay:rateOverlaySetting,gpuDrawing:gpuDrawingSetting,voiceFeedback:voiceFeedbackSetting,backupReminders,pigsBunnies:pigsBunniesSetting,horses:horsesSetting,neglectOffline:neglectOfflineSetting,neglectPutAway:neglectPutAwaySetting,catsEatMice:catsEatMiceSetting,catsEatFish:catsEatFishSetting,growWhileAway:growWhileAwaySetting,nameTags:nameTagsSetting,skipIntro:skipIntroSetting,widescreenPlayrooms:widescreenPlayroomsSetting,rehome:rehomeSetting,onCloseRequest:request=>closeGame(request,{nativeExit:true}),onFailure:failed,onRecoveredError:recovered,onImportRequest:requestImport,onPlayerFilesRequest:requestPlayerFiles,onPictureRequest:intent=>picturePicker.open(intent),onOpenFileRequest:intent=>openFilePicker.open(intent),onFileDownload:downloadFile,onHelpRequest:request=>void helpViewer.request(request),onOptionsRequest:requestOptions,onProgress:loaderProgress,onSceneLoad:sceneLoad,onAssetStatus:assetStatus,viewport:mode=>{syncPregameFill();return mode==='room'?wideRooms?.viewport()??null:mode==='showcase'?{left:0,top:0,right:view.innerWidth,bottom:view.innerHeight}:mode==='monitor'?{left:0,top:0,right:view.screen.width,bottom:view.screen.height}:(mode==='playpen'||mode==='trial')&&mobileLayout?mobileLayout.playpenStage(mode==='trial'):isPregameFill()?{left:0,top:0,right:BROWSER_GAME_AREA.width,bottom:BROWSER_GAME_AREA.height}:{left:0,top:0,right:Math.max(BROWSER_GAME_AREA.width,workspace.clientWidth||0),bottom:Math.max(BROWSER_GAME_AREA.height,workspace.clientHeight||0)};}};
   owners.gameplay=gameplaySettings;
   // General Options saves a preference for the next game. The live Case keeps its original capacity.
   owners.petLimit={cap:petLimit.cap,snapshot:petLimit.snapshot,set(value){
    if(!availability.allowed(BROWSER_PET_LIMIT_CONTROL))return;
    try{petLimit.set(value);}catch(error){gameStatus.show(t('petLimit.saveFailed',{message:error.message}),'alert');}
   }};
   if(roomSwitch){
    owners.onRuntimeConstruction=()=>{constructing=true;};
    owners.onFailure=reason=>{
     if(abandoned)return;
     if(constructing||application)failed(reason);
     else creationError=reason;
    };
   }
   const host=view.crossOriginIsolated===true&&new URLSearchParams(view.location?.search??'').get('runtime')!=='main'?await import('./browser-native-application-host.js'):null;
   const introReady=()=>introPictures&&runtimeConfiguration.skipPregame!==true?Promise.race([introPictures,new Promise(resolve=>view.setTimeout(resolve,INTRO_PICTURES_WAIT_MS))]):null;
   if(host?.browserNativeApplicationWorkerAvailable(view)&&!capabilities?.missing.worker.length){await storage();await introReady();application=await host.createBrowserNativeApplicationWorker({uiConfiguration:runtimeConfiguration,...owners});}
   else application=await (await import('./native-asset-store.js')).withNativeApplicationAssets({delivery:runtimeConfiguration.assetDelivery,onProgress:loaderProgress,onStatus:assetStatus,onRecoveredError:recovered},async loading=>{
    // These three connections belong to this launch until the application is returned.
    // The cached pet store also serves the page's pre-Run imports and is borrowed here.
    const startupStores=new Set();let storageFailed=false,storageFailure;
    const keepStorage=store=>{if(storageFailed){try{store.close();}catch{}throw storageFailure;}startupStores.add(store);return store;};
    try{const [{createBrowserNativeApplication},{payload,assets}]=await Promise.all([import('./browser-native-application.js'),loading,storage(),import('./browser-native-playscene-storage.js').then(m=>m.openBrowserNativePlaysceneStorage()).then(value=>playsceneStorage=keepStorage(value)),import('../shared/browser-native-photo-storage.js').then(m=>m.openBrowserNativePhotoStorage()).then(value=>photoStorage=keepStorage(value)),import('./browser-native-upload-storage.js').then(m=>m.openBrowserNativeUploadStorage()).then(value=>uploadStorage=keepStorage(value))]);
    loaderProgress({stage:'prepare'});await painted();await introReady();return await createBrowserNativeApplication({uiConfiguration:runtimeConfiguration,payload,payloadOwned:true,assets,petStorage,playsceneStorage,photoStorage,uploadStorage,...owners});
    }catch(reason){
     storageFailed=true;storageFailure=reason;
     if(startupStores.has(playsceneStorage))playsceneStorage=null;if(startupStores.has(photoStorage))photoStorage=null;if(startupStores.has(uploadStorage))uploadStorage=null;
     for(const store of startupStores){try{store.close();}catch{}}startupStores.clear();throw reason;
    }
   });
   if(creationError)throw creationError;
   if(phase==='failed')return;phase='initializing';if(initialRoomFrame){wideRooms?.frame(initialRoomFrame);initialRoomFrame=null;}noteStartStep('initialize');loadingFraction=0.92;showProgress(t('progress.start'),true,{fraction:0.92});if(application.runtime!=='worker')await painted();if(phase==='failed')return;const initialized=await application.initialize();if(phase==='failed')return;if(initialized!==true)throw Error('Application initialization did not succeed.');
   const initialTick=application.currentTick();application.start();if(phase==='failed')return;noteStartStep('first scene');gameStatus.hide();awaitFirstUpdate();
   if(typeof application.startupIntro==='function'){await application.startupIntro();if(phase==='failed')return;}
   phase='playing';backupReminder.begin();controls();if(restoreNotice){gameStatus.show(restoreNotice,'status',{duration:20000});restoreNotice=null;}else if(!optionsNoticeSaid&&!browserOptionsKept(()=>optionStorage,'petz-port.storage-probe')){optionsNoticeSaid=true;gameStatus.show(t('storage.optionsNotKept'),'status',{duration:12000});} /*port addition: a browser whose site storage takes no write (full, or not saving) is said once, at the first start; one that gives no storage at all never gets here (browser-capabilities.js: Run is refused with what is missing)*/if(localFilesReopen){const place=localFilesReopen;localFilesReopen=null;reopenLocalFiles(place);}sampleWhilePlaying();watchToyCar();startReached(initialTick);modBoot.confirm(()=>application.currentTick(),()=>phase);if(runtimeConfiguration.localFilesActive)void Promise.resolve(application.localFiles?.snapshot()).then(held=>{if(phase==='playing'&&held?.failed.length)gameStatus.show(t('localFiles.notice.failed',{count:held.failed.length}),'status',{duration:12000});}).catch(reason=>recovered(reason,'File Manager at the start'));void startVoice().catch(reason=>view.console.error(reason));
   if(roomNotice)gameStatus.show(roomNotice,'alert');
  }catch(reason){
   if(roomSwitch&&!constructing&&!application&&phase!=='failed'){
    abandoned=true;
    // A rejected main-thread factory closes its auxiliary stores. The pet store can still be opening.
    await storagePromise?.catch(()=>{});
    try{petStorage?.close();petStorage=null;storagePromise=null;modBoot.release({cancelStart:true});}
    catch(teardown){failed(teardown);return;}
    throw reason;
   }
   failed(reason);
  }
 }
 let autosaveFailureMessage=null;
 function onAutosaveStatus(result){
  if(phase==='failed')return;
  if(result.state==='failed'){
   autosaveFailureMessage=t('autosave.failed',{saved:result.saved??0,failed:result.failed??0});
   gameStatus.show(autosaveFailureMessage,'alert');
  }else if(result.state==='saved'&&autosaveFailureMessage){
   if(status.textContent===autosaveFailureMessage)gameStatus.hide();
   autosaveFailureMessage=null;
  }
 }
 async function savePets(){
  if(!browserPlayerFileKeys('save').every(availability.allowed)||phase!=='playing'||saving||importing)return;breadcrumb('save');saving=true;controls();
  try{const result=await application.savePets();gameStatus.show(result.cancelled?t('save.cancelled',{count:result.saved,cancelled:result.cancelled}):result.saved?t('save.complete',{count:result.saved}):t('save.none'),'status',{duration:result.cancelled?0:6000});return result;}
  catch(reason){gameStatus.show(t('save.failed'),'alert');view.console.error(reason);if(application.snapshot().state==='failed')failed(reason);}
  finally{saving=false;controls();}
 }
 let restoredRoomArt=null,restoredRoomSet=null,activeRoomConfiguration=null,roomChangePending=false,restartPending=false;
 let roomSetDownload=null;
 function loadRoomSet(){
  if(!roomSetDownload){
   const pending=import('./browser-restored-room-set.js').then(module=>module.loadRestoredRoomSet(view.fetch.bind(view)));
   roomSetDownload=pending;
   pending.catch(()=>{if(roomSetDownload===pending)roomSetDownload=null;});
  }
  return roomSetDownload;
 }
 async function switchRoomSet(mode){
  if(!['classic','restored'].includes(mode)||phase!=='playing'||!availability.allowed('menu.options.general_options'))return false;
  if(roomChangePending||restartPending||saving||importing||backingUp||petEditor.editing){
   gameStatus.show(t('general.gameplay.roomSet.busy'),'status');return false;
  }
  if(mode===(restoredRoomSet?'restored':'classic')&&!restoredRoomArt)return true;
  const owner=application;
  roomChangePending=true;gameStatus.show(t('general.gameplay.roomSet.changing'),'status');
  try{
   const rooms=mode==='restored'?await loadRoomSet():null;
   if(application!==owner||phase!=='playing')return false;
   const applied=await owner.switchRoomSet(mode,rooms);
   if(application!==owner||phase!=='playing')return false;
   if(!applied){gameStatus.show(t('general.gameplay.roomSet.busy'),'status');return false;}
   restoredRoomSet=rooms;restoredRoomArt=null;
   activeRoomConfiguration.roomSet=mode;
   if(rooms)activeRoomConfiguration.restoredRoomSet=rooms;else delete activeRoomConfiguration.restoredRoomSet;
   delete activeRoomConfiguration.restoredFamilyRoomArt;
   gameStatus.hide();
   try{optionStorage?.setItem(BROWSER_ROOM_SET_KEY,mode);}catch{gameStatus.show(t('storage.optionsNotKept'),'status');}
   return true;
  }catch(reason){if(application===owner&&phase==='playing')gameStatus.show(reason?.message??String(reason),'alert');return false;}
  finally{roomChangePending=false;}
 }
 async function restartGame({restoredFamilyRoom,roomSet}={}){
  if(roomSet!==undefined)return switchRoomSet(roomSet);
  if(roomChangePending||restartPending||saving||importing||!availability.allowed('toolbar.start')||!['playing','stopped'].includes(phase)||backingUp||petEditor.editing)return false;
  restartPending=true;
  try{
   let art=restoredRoomArt,set=restoredRoomSet;
   try{
    if(restoredFamilyRoom!==undefined){set=null;art=restoredFamilyRoom?(art??await (await import('./browser-restored-family-room-art.js')).loadRestoredFamilyRoomArt(view.fetch.bind(view))):null;}
   }catch(reason){gameStatus.show(reason.message,'alert');return false;}
   if(!await closeGame(null,{restart:true}))return false;
   const previousArt=restoredRoomArt,previousSet=restoredRoomSet;
   restoredRoomArt=art;restoredRoomSet=set;
   application=null;
   petStorage=null;playsceneStorage=null;photoStorage=null;uploadStorage=null;storagePromise=null;
   voice=null;voicePanel=null;voiceFeedback=null;optionsPanels=null;localPetsImported.length=0;
   prepared.clear();lastErrorSnapshot=null;lastStartStep=null;loadingStage=null;
   ++building;watching=false;roomWait=false;autosaveFailureMessage=null;
   petLimit=readPetLimit();phase='idle';
   try{await launch(false,true,art!==previousArt||set!==previousSet);}
   catch(reason){
    restoredRoomArt=previousArt;restoredRoomSet=previousSet;
    phase='idle';prepared.clear();lastStartStep=null;loadingStage=null;
    try{await launch(false,true,true);}
    catch(fallback){failed(new AggregateError([reason,fallback],`${reason.message}; ${fallback.message}`));}
    if(phase==='playing')gameStatus.show(reason.message,'alert');
    return false;
   }
   return phase==='playing';
  }finally{restartPending=false;}
 }
 async function closeGame(request=null,{reset=false,restore=false,nativeExit=false,restart=false,update=false}={}){
  breadcrumb('close');
  if(!request&&!reset&&!restore&&!nativeExit&&!restart&&!update&&!availability.allowed('toolbar.close_game'))return false;
  if(!['playing','stopped'].includes(phase)||saving||(importing&&!restore)){if(request){const reason=Error('Native Exit requires an available Application close boundary.');try{request.commands.fail(reason);}catch(error){failed(error);}}return false;}
  const previous=phase;phase='closing';controls();
  try{const closed=await (update?application.close(request,{skipConfirmation:true}):application.close(request));if(!closed){phase=previous;return false;}
   initialRoomFrame=null;wideRooms?.frame({key:null});setDesktopWindow(false);onlineOptions.close();closeModWindows();backupReminder.close();jukeboxPanel.close();rehomingPanel.close();vaseSendPanel.close();rehomingPanel.endVisit();optionsPanels?.close();void localFilesPanel?.then(panel=>panel.close()).catch(()=>{});void bugReport?.then(dialog=>dialog.close({force:true})).catch(()=>{});modBoot.release();voicePanel?.close();voice?.dispose();voiceFeedback?.dispose();phase='closed';petStorage?.close();playsceneStorage?.close();photoStorage?.close();uploadStorage?.close();if(!restart){roomSetDownload=null;restoredRoomSet=null;delete activeRoomConfiguration.restoredRoomSet;audioUnlock?.dispose();await audio.close();gameAudio=null;}if(nativeExit&&view.__REFRAMED_DESKTOP__===true)view.location.assign('/__desktop/close');else if(!restart)gameStatus.show(t('status.closed'));return true;
  }catch(reason){failed(reason);return false;}
  finally{controls();}
 }
 // A pet file picked while another pet import runs waits for it, then imports (port: queued, not dropped).
 const queuedImports=[];let importingPet=false;
 async function importPet(file){
  if(importingPet)return new Promise(resolve=>queuedImports.push([file,resolve]));
  if(!browserImportPetKeys().every(availability.allowed)||importing||saving||!['idle','playing','stopped'].includes(phase))return;importing=true;importingPet=true;controls();
  try{
   const owner=await storage(),seconds=nativeUnixTime(Date.now());
   let bytes=new Uint8Array(await file.arrayBuffer()),name=file.name;
   if(bytes.length>0&&(bytes[0]===0x7b||bytes[0]===0xef||/\.json$/i.test(name))){
    const {isReframedPetSaveBytes,compileReframedPetToBinary}=await import('./reframed-pet-save.js');
    if(isReframedPetSaveBytes(bytes)){
     bytes=compileReframedPetToBinary(bytes,{target:'petz5'});
     name=name.replace(/\.pet\.json$/i,'.pet').replace(/\.json$/i,'.pet');
    }
   }
   await owner.commit({name,bytes,stat:{ctime:seconds,mtime:seconds},expectedId:null});gameStatus.show(phase==='idle'?t('import.idle'):t('import.reload'));return true;
  }
  catch(reason){gameStatus.show(reason.message.includes('conflicts')?t('import.conflict'):t('import.failed'),'alert');return false;}
  finally{importing=false;importingPet=false;controls();fileInput.value='';const next=queuedImports.shift();if(next)next[1](importPet(next[0]));}
 }
 // Each transfer opens its own store connections: before Run and after Close
 // game the page holds none. importing also blocks Run, saving and closing.
 async function playerBackup(work){
  importing=true;controls();let pets=null,playscenes=null,photos=null,uploads=null,localFiles=null,framePictures=null;
  try{const [backup,scenes,pictures,files]=await Promise.all([import('./browser-player-backup.js'),import('./browser-native-playscene-storage.js'),import('../shared/browser-native-photo-storage.js'),import('./browser-native-upload-storage.js')]);pets=await openBrowserNativePetStorage();playscenes=await scenes.openBrowserNativePlaysceneStorage();photos=await pictures.openBrowserNativePhotoStorage();uploads=await files.openBrowserNativeUploadStorage();const local=await import('./browser-local-files-store.js');localFiles=await local.openBrowserLocalFilesStore({configuration:uiConfiguration});framePictures=await(await import('./browser-picture-storage.js')).openBrowserPictureStorage(); //the pictures put into picture frames
   // The player's local files (File > Local Files...) travel in the same ZIP; afterwards the start-up key matches the store.
   const done=await work(backup,{pets,playscenes,photos,uploads,localFiles,framePictures,settings:optionStorage?backup.createBrowserSettingsBackupStore(optionStorage):null});const kept=await localFiles.list();local.setBrowserLocalFilesActive(optionStorage,kept.length);local.setBrowserLocalBreedsActive(optionStorage,kept);return done;}
  finally{pets?.close();playscenes?.close();photos?.close();uploads?.close();localFiles?.close();framePictures?.close();importing=false;controls();}
 }
 const count=(n,word)=>t('count.'+word.replace(' ','_'),{count:n}),report=(text,role='status',options)=>gameStatus.show(text,role,options);
 const items=i18n.list; //"1 pet, 1 playscene and 1 photo"
 // deliver (Back up now): given the made file, starts its download and answers true, or false to leave it to the link.
 async function backUpPlayer(deliver=null){
  if(!browserPlayerFileKeys('backup').every(availability.allowed)||importing||saving||!BACKUP_PHASES.includes(phase))return false;
  try{return await playerBackup(async(backup,stores)=>{const result=await backup.exportBrowserPlayerBackup({...stores,i18n,loadModLock:modBoot.enabled?async()=>(await installedModService()).backupSelection():null});
   if(!result.pets&&!result.playscenes&&!result.photos&&!result.uploads&&!result.localFiles&&!result.framePictures&&!result.settings&&!result.modSelection){report(t('backup.none'));return false;}
   backupReminder.restart();
   const said={items:items([count(result.pets,'pet'),count(result.playscenes,'playscene'),count(result.photos,'photo'),...(result.uploads?[count(result.uploads,'uploaded file')]:[]),...(result.localFiles?[t('backup.localFiles',{count:result.localFiles,size:megabytes(result.localFileBytes)})]:[]),...(result.framePictures?[count(result.framePictures,'frame picture')]:[]),...(result.settings?[t('backup.settings')]:[]),...(result.modSelection?[t('backup.modSelection')]:[])]),savedNote:(['playing','stopped'].includes(phase)?t('backup.savedNote'):'')+(result.framePicturesLeftOut?t('backup.framePicturesLeftOut',{count:result.framePicturesLeftOut}):'')};report(deliver?.(result.file)===true?t('backup.downloaded',{...said,size:browserBackupSize(result.file.size,t)}):t('backup.complete',said),'status',{duration:6000});return result;});}
  catch(reason){report(t('backup.failed',{message:browserRefusalText(reason,t)}),'alert');view.console.error(reason);throw reason;}
 }
 // Back Up with "Petz 5" or "Petz 4" chosen: the files that game can hold, in its forms, and what the window lists as
 // left out (browser-export-target.js). Petz 4's sentences are exportTarget.*, the original Petz 5's
 // exportTarget.petz5.*. No backup: the backup reminder's clock is not restarted.
 async function filesForGame(target){
  if(!browserPlayerFileKeys('backup').every(availability.allowed)||importing||saving||!BACKUP_PHASES.includes(phase))return false;
  const petz4=target==='petz4',texts=petz4?'exportTarget.':'exportTarget.petz5.';
  try{return await playerBackup(async(_backup,stores)=>{
   let resolveBreedParent=null;
   if(!petz4&&stores.localFiles){
    const parentMap=new Map();
    for(const row of await stores.localFiles.list()){
     if(row.folder!=='catz'&&row.folder!=='dogz')continue;
     let entry;try{entry=await stores.localFiles.backupEntry(row.key);}catch{continue;}
     if(!entry?.blob)continue;
     const head=new Uint8Array(await entry.blob.slice(0,256).arrayBuffer());
     if(head[0]!==0x7b&&head[0]!==0x50&&head[0]!==0xef)continue;
     const raw=new Uint8Array(await entry.blob.arrayBuffer());
     let needed=null;try{needed=exportTargetNeededModule('petz5',row.folder,({name:row.name,bytes:raw}));}catch{}
     if(!needed||parentMap.has(needed.container))continue;
     let modBytes=await application?.localFiles?.breedModule?.(needed.container)??null;
     if(!(modBytes instanceof Uint8Array)){
      const {loadNativeStockModuleBytes}=await import('./native-application-loader.js');
      modBytes=await loadNativeStockModuleBytes(needed.container).catch(()=>null);
     }
     if(modBytes instanceof Uint8Array)parentMap.set(needed.container,modBytes);
    }
    if(parentMap.size)resolveBreedParent=parent=>parentMap.get(parent)??null;
   }
   const result=await (petz4?exportBrowserFilesForPetz4:exportBrowserFilesForPetz5)({...stores,i18n,decodeGif:bytes=>decode(bytes,0,'image/gif'),resolveBreedParent,loadModLock:modBoot.enabled?async()=>(await installedModService()).backupSelection():null}),notes=exportTargetLines(result,t);
   if(!result.file&&!notes.length){report(t('backup.none'));return false;}
   const said=result.file?items(petz4?[count(result.pets,'pet'),count(result.photos,'photo'),t('exportTarget.songs',{count:result.songs})]:[count(result.pets,'pet'),count(result.playscenes,'playscene'),count(result.photos,'photo'),t('exportTarget.petz5.files',{count:result.files})]):null;
   report(said?t(texts+'complete',{items:said}):t(texts+'none'),'status',{duration:6000});
   return{file:result.file,said:said?t(texts+'ready',{items:said}):t(texts+'none'),notes,notesTitle:t('exportTarget.leftTitle')};});}
  catch(reason){report(t('backup.failed',{message:browserRefusalText(reason,t)}),'alert');view.console.error(reason);throw reason;}
 }
 // The menu bar's two icons (port additions; browser-back-up-now.js), or the touch bar's in phone mode. The save icon runs
 // File > Save Petz (savePets, with its messages) and is busy while a save runs. Back up now, the download icon, makes
 // File > Back Up...'s Reframed backup (backUpPlayer, with its messages), whatever that window's choice of game, and
 // starts the download in the same press. Once the
 // press's user activation has run out, File > Backup...'s window offers the made file by its Download button instead. Presses
 // meanwhile are ignored; a keyboard user's focus returns to the icon pressed (a disabled button loses it).
 const refocus=(node,kind)=>{if(node?.dataset?.portCommand===kind&&node.isConnected&&(!doc.activeElement||doc.activeElement===doc.body))node.focus({preventScroll:true});};
 async function saveNow(){
  if(!browserSaveNowState({policy:availability,phase,saving,importing}).allowed)return;
  const focused=doc.activeElement;try{await savePets();}finally{refocus(focused,BROWSER_SAVE_NOW.kind);}
 }
 let backingUp=false;
 async function backUpNow(){
  if(!browserBackUpNowState({policy:availability,phase,saving,importing,busy:backingUp}).allowed)return;
  const focused=doc.activeElement;let started=false;backingUp=true;syncFileIcons();
  try{const result=await backUpPlayer(file=>started=startBrowserBackupDownload(view,file));if(result&&!started)playerTransfer.open('backup',result);}
  catch{} //backUpPlayer has said why, as for File > Back Up...
  finally{backingUp=false;syncFileIcons();refocus(focused,BROWSER_BACK_UP_NOW.kind);}
 }
 // Phone mode (the layout fits the game to a small screen and the touch bar shows, as it does in play) puts the icons in
 // the touch bar; showing or hiding the touch bar's (and with them their line) refits the page.
 function syncFileIcons(){
  const phone=phase==='playing'&&mobileLayout?.snapshot()?.mobile===true&&mobileControls.visible;let moved=false;
  for(const node of page.querySelectorAll(`[data-port-command="${BROWSER_SAVE_NOW.kind}"],[data-port-command="${BROWSER_BACK_UP_NOW.kind}"]`)){const kind=node.dataset.portCommand,place=touchControls.contains(node)?'touchbar':'menubar',state=(kind===BROWSER_SAVE_NOW.kind?browserSaveNowState:browserBackUpNowState)({policy:availability,phase,saving,importing,busy:backingUp,phone,place});if(applyBrowserFileIcon(node,kind,state,t)&&place==='touchbar')moved=true;}
  for(const node of page.querySelectorAll('[role=menubar]>[data-port-command="full-screen"]'))if(node.hidden!==phone)node.hidden=phone; //phone mode: the touch bar's full screen icon instead
  if(moved){mobileControls.showFiles();mobileLayout?.refresh();}
 }
 // Files are only added. A backup's game settings, room contents and Case toys would replace this browser's, so the player is asked.
 // The settings question lists playscenes that will be skipped. The notice after reload lists skipped playscenes
 // and photos the codec could not store. Without session storage, that notice is an alert before the reload.
 async function restorePlayer(file,{requestModFile}={}){
  if(!browserPlayerFileKeys('restore').every(availability.allowed)||importing||saving||!RESTORE_PHASES.includes(phase))return false;
  try{const result=await playerBackup(async(backup,stores)=>{
    const done=await backup.restoreBrowserPlayerBackup({...stores,i18n,confirmSettings:found=>view.confirm(backup.browserRestoreQuestion(found,i18n)),file,
     async hasPackSkin(path){
      if(!modBoot.canMountNextStart())return false;
      try{return await (await installedModService()).hasPackSkin(path)&&modBoot.canMountNextStart();}
      catch(reason){view.console.error(reason);return false;}
     },
     activePackRooms:()=>backup.readBrowserRestorePackRooms(modBoot,installedModService),
     confirmFilesOnly:()=>view.confirm(t('restore.missingPackSkin')),
     prepareMods:(lock,incomingBreeds,incomingLocalBreeds)=>backup.prepareBrowserRestoreMods(lock,{installedModService,modBoot,view,t,requestModFile,incomingBreeds,incomingLocalBreeds}),
     beforeRestore:()=>['playing','stopped'].includes(phase)?closeGame(null,{restore:true}):true});
    if(done){const said=backup.browserRestoreNotice(done,i18n);try{tabStorage.setItem(backup.BROWSER_RESTORE_NOTICE_KEY,said);}catch{if(done.playscenes.skipped?.length||done.photos.skipped?.length)view.alert(said);}}
    return done;});
   if(!result)return false;
   view.location.reload();return result;}
  catch(reason){report(reason.code==='mod-room-collision'?t('restore.modRoomCollision',{room:reason.room}):t('restore.failed',{message:browserRefusalText(reason,t)}),'alert');view.console.error(reason);throw reason;}
 }
 fileInput.addEventListener('change',()=>{if(fileInput.files[0])void importPet(fileInput.files[0]);});
 desktopUpdate=bindDesktopUpdate(view,{phase:()=>phase,
  busy:()=>saving||importing||backingUp||roomWait||roomChangePending||restartPending||petEditor.editing||rehomingPanel.busy||vaseSendPanel.busy,
  finish:()=>closeGame(null,{update:true}),onError:reason=>gameStatus.show(reason.message,'alert'),
  menuBar:()=>['idle','closed'].includes(phase)?idleMenu:workspace.querySelector('[data-desktop-menu]'),t});
 if(!showcase&&!uiConfiguration.desktopBuild){
  watchServerUpdate({view,game:'petz',onReachable:()=>wideRooms?.retry?.(),onUpdate:()=>{
   if(phase==='failed')return;
   if(!status.hidden&&status.getAttribute('role')==='alert')return;
   gameStatus.show(t('update.available'),'status',{duration:15000});
  }});
 }
 start.addEventListener('click',launch);
 function runtimeFailed(reason){if(phase!=='playing')return;try{if(typeof application.fail==='function')application.fail(reason);else{try{application.stop();}finally{failed(reason);}}}catch(reportError){view.console.error(reportError);failed(reason);}}
 // "ResizeObserver loop completed with undelivered notifications" is the browser's notice that a resize observer's
 // callback changed layout; the rest are delivered next frame. It carries no error object and is not a failure.
 // An uncaught error stops a game that plays (the crash window); at any other time (before Start, while the game loads
 // or shows its Intro pages, after it closed) the page goes on, and the error is one it recovered from (recoveredErrors).
 // An error event without an error (a script of another origin: "Script error.") has nothing to report and opens nothing.
 view.addEventListener('error',event=>{if(event.error==null&&/^ResizeObserver loop/.test(String(event.message)))return;const reason=event.error??Error(event.message);if(phase==='playing')runtimeFailed(reason);else if(event.error!=null)recoveredErrors.report(reason,'page error');});
 view.addEventListener('unhandledrejection',event=>{if(phase==='playing')runtimeFailed(event.reason);else recoveredErrors.report(event.reason,'unhandled rejection');});
 mobileLayout?.refresh();
 controls();
 if(autoStart===true||view.__REFRAMED_DESKTOP__===true||uiConfiguration.skipPregame===true)void launch(true);
 return Object.freeze({get runtime(){return application;},get backgroundMute(){return backgroundMute.snapshot();},start:automatic=>launch(automatic),restart:restartGame,switchRoomSet,savePets,importPet,close:closeGame,stop:()=>{if(phase==='playing'){application.stop();phase='stopped';controls();}},snapshot:()=>({phase,error,roomSet:activeRoomConfiguration?.roomSet??'classic',restoredFamilyRoom:restoredRoomArt!==null||activeRoomConfiguration?.roomSet==='restored',petLimit:petLimit.snapshot(),loading:progress.hidden?null:label.textContent,application:application?.snapshot()??null})});
}
