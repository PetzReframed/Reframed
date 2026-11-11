import {createBrowserPhotoFormatSettings} from './browser-photo-format-settings.js';
import {createBrowserMusicBoxJukebox} from './browser-music-box-jukebox.js';
import {createBrowserCrashDialog} from './browser-crash-dialog.js';
import {createBrowserCrashAttachments} from './browser-crash-attachments.js';
import {createBrowserPetAutosaveSettings} from './browser-pet-autosave-settings.js';
import {BROWSER_HOST_ROOMS} from './browser-host-options.js';
import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserI18n} from './browser-i18n.js';
import {createBrowserPetLimitSetting,BROWSER_PET_LIMIT_CONTROL} from './browser-pet-limit-setting.js';
import {createUiAvailability} from './ui-availability.js';
import {createBrowserErrorReport,sampleBrowserErrorContext,bindBrowserErrorReportUpload} from './browser-error-report.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {nativeUnixTime} from './browser-system-time.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserRateOverlaySetting,createBrowserRateOverlay} from './browser-rate-overlay.js';
import {BROWSER_FPS_OVERLAY_CONTROL,createBrowserVoiceFeedbackSetting,browserVoiceFeedbackHidden,createBrowserWeatherFastSetting,createBrowserPigsBunniesSetting,createBrowserNeglectOfflineSetting,createBrowserNeglectPutAwaySetting} from './browser-general-options-extension.js';
import {browserImportPetKeys,browserPlayerFileKeys,createBrowserApplicationMenuPlatform} from './browser-application-menu-platform.js';
import {createBrowserPlayerTransferPanel} from './browser-player-transfer-panel.js';
import {createBrowserMobileControls} from './browser-mobile-controls.js';
import {createBrowserMobileLayout} from './browser-mobile-layout.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createBrowserAudioUnlock} from './browser-audio-unlock.js';
import {createBrowserHelpViewer} from './browser-help-viewer.js';
import {browserHelpPortTopic,loadBrowserHelpPage,createBrowserLicenceDialog} from './browser-help-content.js';
import {createBrowserOptionsPanels} from './browser-options-panels.js';
import {createBrowserBackgroundMute,BROWSER_BACKGROUND_MUTE_CONTROL} from './browser-sound-options.js';
import {resetBrowserGame} from './browser-game-reset.js';
import {createBrowserPicturePicker} from './browser-picture-picker.js';
import {createBrowserOpenFilePicker} from './browser-open-file-picker.js';
import {createBrowserRehoming} from './browser-rehoming.js';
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
// Page-owned notices sit over the visible game, outside native mount/replaceChildren.
// They never change native geometry, capture input or replace the loading/crash UI.
export function createBrowserGameStatus({status,viewport}){
 const view=status.ownerDocument.defaultView;let timer=null,revision=0;
 Object.assign(status.style,{position:'absolute',zIndex:'19',margin:'0',padding:'10px 14px',boxSizing:'border-box',background:'#d4d0c8',color:'#000',border:'2px outset #fff',borderRadius:'0',boxShadow:'1px 1px 0 #000',font:'16px/22px Tahoma, sans-serif',textAlign:'center',overflowWrap:'anywhere',pointerEvents:'none',transform:'translateX(-50%)'});
 status.dataset.gameStatus='true';viewport.append(status);
 function position(){
  if(status.hidden)return;
  const r=viewport.getBoundingClientRect?.();if(!r)return;
  const visual=view.visualViewport,x=visual?.offsetLeft??0,y=visual?.offsetTop??0,w=visual?.width??view.innerWidth,h=visual?.height??view.innerHeight;
  const left=Math.max(r.left,x),right=Math.min(r.right??r.left+r.width,x+w),top=Math.max(r.top,y),bottom=Math.min(r.bottom??r.top+r.height,y+h),width=right-left,height=bottom-top;
  status.style.visibility=width>24&&height>24?'visible':'hidden';
  status.style.maxWidth=Math.max(1,width-24)+'px';status.style.maxHeight=Math.max(1,height-16)+'px';status.style.overflow='hidden';
  status.style.left=((viewport.scrollLeft??0)+left-r.left+width/2)+'px';
  const noticeHeight=status.offsetHeight||44;
  status.style.top=((viewport.scrollTop??0)+Math.max(top-r.top+8,Math.min(Math.max(56,top-r.top+8),bottom-r.top-noticeHeight-8)))+'px';
 }
 function hide(){revision++;if(timer!==null)view.clearTimeout?.(timer);timer=null;status.hidden=true;}
 function show(text,role='status',{duration=0}={}){
  hide();status.textContent=text;status.setAttribute('role',role);status.setAttribute('aria-live',role==='alert'?'assertive':'polite');status.hidden=false;position();
  if(role!=='alert'&&duration>0&&typeof view.setTimeout==='function'){const current=revision;timer=view.setTimeout(()=>{if(current===revision)hide();},duration);}
 }
 view.addEventListener?.('resize',position);view.addEventListener?.('scroll',position,true);viewport.addEventListener?.('scroll',position);view.visualViewport?.addEventListener('resize',position);view.visualViewport?.addEventListener('scroll',position);
 return Object.freeze({show,hide,position});
}

export function mountNativeApplicationPage(root,{uiConfiguration={},helpMenu=null,language=null,locale='en',i18n=createBrowserI18n({locale})}={}){
 const {t}=i18n,availability=createUiAvailability(uiConfiguration);
 const doc=root.ownerDocument,view=doc.defaultView;if(!doc||!view)throw Error('Game page requires a DOM owner.');
 let optionStorage=null;try{optionStorage=view.localStorage;}catch{}
 language??=createBrowserLanguageSettings({storage:optionStorage});doc.documentElement.lang=i18n.locale;
 const photoFormat=createBrowserPhotoFormatSettings({storage:optionStorage});
 const petAutosave=createBrowserPetAutosaveSettings({storage:optionStorage});
 const petLimit=createBrowserPetLimitSetting({storage:optionStorage,defaultMaxPets:uiConfiguration.maxPets}),runtimeConfiguration={...uiConfiguration,maxPets:petLimit.current};
 const page=doc.createElement('main'),start=doc.createElement('button'),fileInput=doc.createElement('input'),status=doc.createElement('p'),viewport=doc.createElement('div'),workspace=doc.createElement('div'),overlay=doc.createElement('div'),progress=doc.createElement('p');
 fileInput.type='file';fileInput.accept='.pet';fileInput.hidden=true;
 start.type='button';start.textContent=t('action.run');progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');progress.hidden=true;status.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 // Native scene maps and backdrop coordinates cover1024x768. Keep that logical
 // desktop fixed; the outer viewport scrolls when the browser is narrower.
 // The game area is at the top; failures open a page-owned top-layer report dialog.
 // The viewport (the game view) shows the workspace from row BROWSER_GAME_TOP down: the workspace sits that far above
 // the viewport's top, whose overflow clips the main window's caption strip, so the menu bar is the game's top edge.
 Object.assign(page.style,{maxWidth:'1056px',boxSizing:'border-box',padding:'16px',margin:'0 auto'});Object.assign(viewport.style,{overflow:'auto',width:'100%',position:'relative',marginBottom:'8px'});viewport.dataset.gameView='true';Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',marginTop:-BROWSER_GAME_TOP+'px',background:'#285b60',overflow:'hidden'});workspace.setAttribute('aria-label',t('aria.game'));
 Object.assign(overlay.style,{position:'absolute',inset:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'16px',pointerEvents:'none',zIndex:'20'});
 Object.assign(start.style,{pointerEvents:'auto',font:'bold 20px Tahoma, sans-serif',padding:'12px 48px',cursor:'pointer'});
 Object.assign(progress.style,{margin:'0',padding:'8px 14px',maxWidth:'90%',background:'#000b',color:'#fff',font:'14px Tahoma, sans-serif',borderRadius:'4px',textAlign:'center'});
 // Loading indicator (port addition, key toolbar.loading_indicator): a 16 px ring before the loading text, shown and
 // hidden with it. A CSS transform animation on its own layer turns it on the compositor, so it keeps turning while
 // the main-thread runtime runs a long step; reduced motion pulses its opacity instead. No script drives it.
 const spinner=doc.createElement('span'),label=doc.createElement('span');spinner.className='petz-loading-indicator';spinner.setAttribute('aria-hidden','true');availability.apply(spinner,'toolbar.loading_indicator');progress.append(spinner,label);
 // The page's CSP blocks <style> elements, so the rules are a constructed sheet adopted by the document.
 // On a small screen the rows of the File, Options, Web and Help menus are 44-pixel touch targets (the bar itself keeps its height).
 if(typeof view.CSSStyleSheet==='function'){const css=new view.CSSStyleSheet();css.replaceSync('.petz-loading-indicator{display:inline-block;box-sizing:border-box;width:16px;height:16px;margin:0 8px 0 0;vertical-align:-3px;border:2px solid #fff6;border-top-color:#fff;border-radius:50%;will-change:transform;animation:petz-loading-turn .9s linear infinite}.petz-loading-indicator[hidden]{display:none}@keyframes petz-loading-turn{to{transform:rotate(360deg)}}@keyframes petz-loading-pulse{to{opacity:.3}}@media (prefers-reduced-motion:reduce){.petz-loading-indicator{border-color:#fff;will-change:opacity;animation:petz-loading-pulse 1.2s ease-in-out infinite alternate}}@media (max-width:1055px){[role=menubar] [role=menu] [role^=menuitem]{min-height:44px}}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,css];}
 overlay.append(start,progress);viewport.append(workspace,overlay);
 const crashDialog=createBrowserCrashDialog({document:doc,t,configuration:uiConfiguration.crashReports,area:workspace,reload:()=>view.location.reload()}),crashAttachments=createBrowserCrashAttachments({document:doc,configuration:uiConfiguration.crashReports});
 const {copy:copyError,download:downloadError,send:sendError,status:copyStatus,details:errorDetails,text:errorText}=crashDialog;
 let currentErrorReport=null;
 bindBrowserErrorReportUpload({button:sendError,status:copyStatus,t,configuration:uiConfiguration.crashReports,getReport:()=>currentErrorReport,onPending:value=>crashDialog.setPending(value),getAttachments:({signal}={})=>{const selected=crashDialog.selections();return crashAttachments.prepare(selected,{signal});},fetch:(...args)=>view.fetch(...args),setTimeout:(...args)=>view.setTimeout(...args),clearTimeout:id=>view.clearTimeout(id),AbortController:view.AbortController??globalThis.AbortController});
 downloadError.addEventListener('click',()=>{if(currentErrorReport)downloadFile({name:`petz-error-${currentErrorReport.code}.log`,bytes:new TextEncoder().encode(currentErrorReport.text)});});
 copyError.addEventListener('click',async()=>{try{if(typeof view.navigator.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await view.navigator.clipboard.writeText(errorText.value);copyStatus.textContent=t('error.copied');}catch{errorDetails.open=true;errorText.focus();errorText.select();copyStatus.textContent=t('error.copyManual');}});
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
 let mobileLayout=null;
 const mobileControls=createBrowserMobileControls({container:workspace,controls:touchControls,i18n,onChange:()=>mobileLayout?.refresh(),onZoom:()=>mobileLayout?.toggleZoom(),onArrow:(code,held)=>{if(!application||phase!=='playing'||held&&workspace.querySelector('[aria-modal="true"]'))return;void Promise.resolve(application.setTouchArrow?.(code,held)).catch(reason=>view.console.error(reason));}});mobileLayout=createBrowserMobileLayout({page,viewport,workspace,touchBar:{element:touchControls,capable:()=>mobileControls.capable},onZoom:value=>mobileControls.setZoom(value)});
 // help-menu.json's Help page (help.md) is one more topic of the help window, reread at each opening.
 const helpPage=helpMenu?.helpPage??null,helpViewer=createBrowserHelpViewer({container:workspace,i18n,load:async()=>{const r=await view.fetch('/api/native-help');if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();},portTopic:helpPage&&(async help=>browserHelpPortTopic(await loadBrowserHelpPage(helpPage,(...args)=>view.fetch(...args)).catch(error=>error),help,helpPage))});
 // Options > General Options > Presentation FPS (port setting): the player's choice, else PETZ_FPS.
 const frameRate=createBrowserFrameRateSetting({storage:optionStorage,defaultFps:uiConfiguration.fps??20});
 // Options > General Options > FPS / TPS overlay (port setting, off by default): shown over the game area while a game runs.
 const RATE_OVERLAY=BROWSER_FPS_OVERLAY_CONTROL,rateOverlaySetting=createBrowserRateOverlaySetting({storage:optionStorage});
 const rateOverlay=createBrowserRateOverlay({container:viewport,counters:()=>application.rateCounters()});
 const syncRateOverlay=()=>{if(['playing','stopped'].includes(phase)&&rateOverlaySetting.enabled&&!availability.hidden(RATE_OVERLAY)&&typeof application?.rateCounters==='function')rateOverlay.start();else rateOverlay.stop();};
 rateOverlaySetting.subscribe(syncRateOverlay);
 // Sound Options > Mute when the game is in the background (port setting, off by default; hidden key: never mutes).
 const backgroundMute=createBrowserBackgroundMute({view,doc,storage:optionStorage,active:()=>!availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)});
 let phase='idle',application=null,error=null,audio=null,audioUnlock=null,petStorage=null,playsceneStorage=null,photoStorage=null,uploadStorage=null,storagePromise=null,saving=false,importing=false;
 let optionsPanels=null,lastErrorSnapshot=null,loadingStage=null;
 const mountedAt=Date.now(),breadcrumbs=[];
 const sampleErrorContext=()=>lastErrorSnapshot=sampleBrowserErrorContext(application,lastErrorSnapshot);
 function breadcrumb(action,fields={}){breadcrumbs.push({action,ms:Date.now()-mountedAt,...fields});if(breadcrumbs.length>24)breadcrumbs.shift();sampleErrorContext();}
 workspace.addEventListener('pointerdown',event=>{const rect=workspace.getBoundingClientRect?.();if(rect&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))breadcrumb('pointer',{x:Math.round(event.clientX-rect.left),y:Math.round(event.clientY-rect.top)});},{capture:true});
 workspace.addEventListener('click',event=>{const value=event.target?.closest?.('[data-command-id]')?.dataset?.commandId;if(value!==undefined&&/^\d+$/.test(value))breadcrumb('command',{command:Number(value)});},{capture:true});
 function sampleWhilePlaying(){if(phase!=='playing')return;sampleErrorContext();view.setTimeout(sampleWhilePlaying,5000);}
 // The touch bar's Arrow keys drive the Red Toy Car and nothing else, so they are offered only while one stands in the room.
 function watchToyCar(){if(phase!=='playing')return;if(mobileControls.visible)mobileControls.setArrows(application.snapshot()?.redToyCar===true);view.setTimeout(watchToyCar,500);}

 const picturePicker=createBrowserPicturePicker({container:doc.body,area:workspace,i18n}),openFilePicker=createBrowserOpenFilePicker({container:doc.body,area:workspace,i18n});
 const licenceDialog=createBrowserLicenceDialog({container:viewport,i18n,fetch:(...args)=>view.fetch(...args)});
 const jukeboxPanel=createBrowserMusicBoxJukebox({container:viewport,runtime:()=>application.jukebox,sound:()=>application.soundOptions,i18n});
 // Rehoming (port addition): the Adoption Center's Rehome a Pet and Petz Looking for a Home dialogs.
 const rehomingPanel=createBrowserRehoming({container:workspace,runtime:()=>phase==='playing'&&!saving&&!importing?application?.rehoming??null:null,uiConfiguration,i18n,fetch:(...args)=>view.fetch(...args),storage:optionStorage,notify:(text,role='status')=>text===null?gameStatus.hide():gameStatus.show(text,role,{duration:role==='alert'?0:9000}),setInterval:(...args)=>view.setInterval(...args),clearInterval:id=>view.clearInterval(id)});
 view.addEventListener?.('pagehide',()=>rehomingPanel.endVisit({keepalive:true})); //a visitor's claim is released as the page goes
 function requestHelpContent(item){
  if(!availability.allowed('menu.help')||!availability.allowed('menu.help.'+item.key)||!availability.allowed('command.'+item.command))return;
  if(item.action==='licence')return licenceDialog.open(item.page);
  if(item.url)view.open(item.url,'_blank','noopener,noreferrer'); //a url row; the other rows are native actions
 }
 const playerTransfer=createBrowserPlayerTransferPanel({container:doc.body,backup:backUpPlayer,restore:restorePlayer,i18n});
 function requestPlayerFiles(kind){if(kind==='save')return savePets();if(!['backup','restore'].includes(kind)||!browserPlayerFileKeys(kind).every(availability.allowed)||saving||importing||!BACKUP_PHASES.includes(phase))return;playerTransfer.open(kind);}
 // Keep File access before Run and after native Close, when no native menu owns it.
 const idleFile={},idleRoot={};createBrowserApplicationMenuPlatform({menuItems:handle=>handle===idleRoot?[{text:'File',children:idleFile,flags:0}]:[]},{uiConfiguration,sendMessage:()=>0,playerFiles:requestPlayerFiles}).attachMenu(idleRoot,idleMenu,idleRoot);
 // Options > Voice Commands (port addition, off by default). Its modules load
 // only when the panel opens or the stored option is on (see startVoice).
 // Each heard result sent to the game is shown briefly over the game area,
 // unless General Options' voice command feedback switch (port setting, on by
 // default) is off or hidden; switching it off removes a shown line at once.
 let voice=null,voicePanel=null,voiceFeedback=null;
 const weatherFastSetting=createBrowserWeatherFastSetting({storage:optionStorage}); //Fast weather (port setting, General Options)
 const pigsBunniesSetting=createBrowserPigsBunniesSetting({storage:optionStorage,fallback:uiConfiguration.pigsBunnies===true}); //Adoptable pigs and bunnies (port setting, General Options; read at load)
 const neglectOfflineSetting=createBrowserNeglectOfflineSetting({storage:optionStorage,fallback:uiConfiguration.preventOfflineNeglect===true});
 const neglectPutAwaySetting=createBrowserNeglectPutAwaySetting({storage:optionStorage,fallback:uiConfiguration.preventPutAwayNeglect===true});
 const voiceFeedbackSetting=createBrowserVoiceFeedbackSetting({storage:optionStorage}),voiceFeedbackShown=()=>voiceFeedbackSetting.enabled&&!browserVoiceFeedbackHidden(availability);
 voiceFeedbackSetting.subscribe(on=>{if(!on)voiceFeedback?.hide();});
 async function voiceController(){
  if(!voice){const [{createBrowserVoiceCommands},{createBrowserVoicePanel},{createBrowserVoiceFeedback,browserVoiceFeedbackText}]=await Promise.all([import('./browser-voice-capture.js'),import('./browser-voice-panel.js'),import('./browser-voice-feedback.js')]);
   voiceFeedback??=createBrowserVoiceFeedback({container:viewport});
   voice??=createBrowserVoiceCommands({view,application,onHeard:heard=>{if(voiceFeedbackShown())voiceFeedback.show(browserVoiceFeedbackText(heard,i18n));}});voicePanel??=createBrowserVoicePanel({container:workspace,voice,i18n});}
  return voice;
 }
 const voiceAllowed=()=>availability.allowed('menu.options')&&availability.allowed('menu.options.voice_commands')&&availability.allowed('command.61203');
 async function startVoice(){
  if(!voiceAllowed())return;let stored=false;try{stored=JSON.parse(optionStorage.getItem('petz-port.voice')??'null')?.enabled===true;}catch{}
  if(stored)await (await voiceController()).enable();
 }
 function requestOptions(kind){
  breadcrumb('options');
  if(kind==='voice'){if(phase==='playing'&&!saving&&!importing&&voiceAllowed())void voiceController().then(()=>voicePanel.open()).catch(reason=>view.console.error(reason));return;}
  if(phase!=='playing'||saving||importing||!['debug','sound','cheat','hosts'].includes(kind)||!availability.allowed('menu.options')||!availability.allowed('menu.options.'+kind+'_options')||!availability.allowed('command.'+({sound:61200,debug:61201,cheat:61202,hosts:61204}[kind])))return;
  // Options panels open centred in the game area (workspace), as DS_CENTER does for General Options.
  optionsPanels??=createBrowserOptionsPanels({container:workspace,hosts:{rooms:BROWSER_HOST_ROOMS,snapshot:()=>application.hostOptions.snapshot(),apply:value=>application.hostOptions.apply(value)},i18n,
   sound:{snapshot:()=>application.soundOptions.snapshot(),apply:value=>application.soundOptions.apply(value),backgroundMute:availability.hidden(BROWSER_BACKGROUND_MUTE_CONTROL)?null:{enabled:()=>backgroundMute.enabled,set:value=>backgroundMute.set(value),allowed:()=>availability.allowed(BROWSER_BACKGROUND_MUTE_CONTROL)}},
   cheats:{snapshot:()=>application.cheatOptions.snapshot(),apply:value=>application.cheatOptions.apply(value),control:key=>({hidden:availability.hidden(key),allowed:availability.allowed(key)}),i18n,petLimit:{snapshot:petLimit.snapshot,set:value=>{if(!availability.allowed(BROWSER_PET_LIMIT_CONTROL))throw Error(t('petLimit.disabled'));try{return petLimit.set(value);}catch(error){throw Error(t('petLimit.saveFailed',{message:error.message}));}}}},
   debug:{...Object.fromEntries(['status','pause','resume','step','diagnosticsText'].map(name=>[name,()=>application.debugOptions[name]()])),testCrash:availability.hidden('menu.options.debug_options.test_crash')?undefined:requestTestCrash,canTestCrash:()=>availability.allowed('menu.options.debug_options.test_crash'),touchControls:{shown:()=>mobileControls.visible,set:value=>mobileControls.setVisible(value)}},
   reset:resetGame});
  void optionsPanels.open(kind);
 }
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
  try{return await resetBrowserGame({scope,storage:optionStorage,indexedDB:view.indexedDB,close:()=>closeGame(null,{reset:true}),reload:()=>view.location.reload()});}
  catch(reason){gameStatus.show(t('reset.failed',{message:reason.message}),'alert');throw reason;}
 }
 function syncFileControls(){
  for(const node of page.querySelectorAll('[data-port-command]')){
   const kind=node.dataset.portCommand;if(!['save','backup','restore'].includes(kind))continue;
   const text=t(kind==='save'?'action.save':kind==='backup'?'action.backup':'action.restore')+(kind==='save'?'':'...');if(node.textContent!==text)node.textContent=text;
   node.disabled=!browserPlayerFileKeys(kind).every(availability.allowed)||saving||importing||(kind==='save'?phase!=='playing':!BACKUP_PHASES.includes(phase));
  }
 }
 // Native menus may be constructed in the worker and mounted after controls().
 // Update their real command nodes; there is no hidden external Save button.
 // The startup line gives way to an original dialog that waits for the player (the Intro pages): on a small
 // screen it would lie over that dialog, and nothing is starting while the player reads it.
 const syncProgress=()=>{progress.style.visibility=phase==='initializing'&&workspace.querySelector('[role=dialog][data-native-dialog-id]')?'hidden':'';};
 const fileControlsObserver=typeof view.MutationObserver==='function'?new view.MutationObserver(()=>{syncFileControls();syncProgress();}):null;fileControlsObserver?.observe(page,{childList:true,subtree:true});
 function controls(){
  if(phase!=='playing'){mobileControls.releaseArrows();mobileControls.setArrows(false);}
  idleMenu.hidden=!['idle','closed'].includes(phase);idleMenu.style.display=idleMenu.hidden?'none':'flex';
  availability.apply(start,'toolbar.start',{hidden:!['idle','awaiting-audio'].includes(phase),disabled:!['idle','awaiting-audio'].includes(phase)||importing});
  syncFileControls();
  touchControls.hidden=phase!=='playing';
  overlay.style.display=start.hidden&&progress.hidden?'none':'flex';syncRateOverlay();
 }
 // Startup phases sit at the bottom of the game area so the original splash
 // and Intro pages stay visible; resource loading is shown centred.
 function showProgress(text,bottom=false){loadingStage=phase==='loading'?(loadingStage??'files'):phase==='playing'?'scene-build':phase;label.textContent=text;progress.hidden=false;overlay.style.justifyContent=bottom?'flex-end':'center';controls();syncProgress();}
 function hideProgress(){loadingStage=null;progress.hidden=true;controls();}
 const megabytes=n=>(n/1048576).toFixed(1),fileLabel=name=>({strings:t('progress.strings'),bytes:t('progress.bytes')})[name]??name.replace(/[A-Z]/g,c=>' '+c.toLowerCase());
 function loaderProgress(event){
  if(phase!=='loading')return;loadingStage=event.stage;if(event.stage==='prepare'){showProgress(t('progress.prepare'));return;}
  const {files,bytes}=event,count=`${Math.min(files.done+1,files.count)}/${files.count}`;
  showProgress(event.stage==='verify'?t('progress.verify',{file:fileLabel(event.file),count}):t('progress.load',{file:fileLabel(event.file),count,loaded:megabytes(bytes.loaded),total:megabytes(bytes.total),percent:Math.floor(bytes.loaded*100/bytes.total)}));
 }
 // The first update builds the scene the original chose; progress stays until it has run.
 // A scene queued while playing (Go To, Adopt Now, the Case; SetArea 4ceb10) is built by the next timer: progress
 // stays from the request until an update after it has run, the new scene's first frame. Nothing is watched otherwise.
 let building=0;
 function awaitUpdate(scene,tick){
  const own=++building;showProgress(scene?t('progress.buildScene',{scene}):t('progress.buildFirst'),true);
  const watch=()=>{if(own!==building)return;const current=application.snapshot();if(phase!=='playing'||typeof tick!=='number'||current?.state==='failed'||current?.tick!==tick)hideProgress();else view.requestAnimationFrame(watch);};view.requestAnimationFrame(watch);
 }
 function awaitFirstUpdate(){const first=application.snapshot();awaitUpdate(first?.scene,first?.tick);}
 function sceneLoad({scene,tick}){if(phase==='playing')awaitUpdate(scene,tick);}
 // On the main thread, let the progress text paint before a long synchronous step.
 const painted=()=>new Promise(resolve=>view.requestAnimationFrame(()=>view.setTimeout(resolve,0)));
 function requestImport(){if(browserImportPetKeys().every(availability.allowed)&&(!importing||importingPet)&&!saving&&['idle','playing','stopped'].includes(phase))fileInput.click();}
 const storage=()=>storagePromise??=(openBrowserNativePetStorage().then(value=>petStorage=value));
 function failed(reason){if(phase==='failed')return;mobileControls.releaseArrows();audioUnlock?.dispose();const previous=phase;error=reason;phase='failed';start.disabled=true;progress.hidden=true;gameStatus.hide();const snapshot=sampleErrorContext(),environment={};for(const [key,read]of Object.entries({userAgent:()=>view.navigator.userAgent,platform:()=>view.navigator.platform,pixelRatio:()=>view.devicePixelRatio,crossOriginIsolated:()=>view.crossOriginIsolated===true,wasm:()=>typeof view.WebAssembly==='object'})){try{environment[key]=read();}catch{}}
  const report=createBrowserErrorReport(reason,{phase:previous,runtime:application?.runtime??(application?'main':'starting'),snapshot,viewport:{width:view.innerWidth,height:view.innerHeight},buildId:uiConfiguration.buildId??uiConfiguration.crashReports?.buildId,environment,elapsedMs:Date.now()-mountedAt,fps:frameRate.fps,frameInterpolation:uiConfiguration.frameInterpolation,loadingStage,breadcrumbs});currentErrorReport=report;status.textContent=t('error.failed',{code:report.code,message:report.message});errorText.value=report.text;copyStatus.textContent='';if(uiConfiguration.crashReports?.enabled===true&&uiConfiguration.crashReports.screenshotEnabled===true)crashAttachments.capture(workspace);crashDialog.show(report,status.textContent);view.console.error(reason);controls();}
 // Petz Profile Copy: the pet file's exact bytes as a browser download.
 function downloadFile({name,bytes}){const url=view.URL.createObjectURL(new view.Blob([bytes],{type:'application/octet-stream'})),link=doc.createElement('a');link.href=url;link.download=name;link.click();view.setTimeout(()=>view.URL.revokeObjectURL(url),60000);}
 function activateAudio(){const attempt=audioUnlock.resume();void attempt.then(running=>{if(!running&&phase==='awaiting-audio'){label.textContent=t('audio.retry');}});return attempt;}
 async function launch(automatic=false){
  if(phase==='awaiting-audio'){void activateAudio();return;}
  if(!availability.allowed('toolbar.start')||phase!=='idle'||importing)return;gameStatus.hide();breadcrumb('run');phase='loading';start.disabled=true;showProgress(t('progress.files'));
  try{
   audio=new view.AudioContext();audioUnlock=createBrowserAudioUnlock({audio,target:view});if(automatic!==true)void activateAudio();
   if(audio.state!=='running'){
    phase='awaiting-audio';start.textContent=t('audio.start');spinner.style.display='none';showProgress(t('audio.wait'));start.focus({preventScroll:true});
    const running=await audioUnlock.waitUntilRunning();if(phase==='failed')return;if(!running)throw Error('Audio activation ended before startup.');
    phase='loading';start.textContent=t('action.run');spinner.style.display='';showProgress(t('progress.files'));
   }
   const owners={container:workspace,language,photoFormat,petAutosave,onAutosaveStatus,helpMenu,onHelpMenuRequest:requestHelpContent,onJukeboxRequest:value=>jukeboxPanel.open(value),onRehomeRequest:kind=>void rehomingPanel.open(kind),onRehomeConfirm:()=>rehomingPanel.confirmVisit(),optionStorage:optionStorage,audioContext:backgroundMute.attach(audio),frameRate,rateOverlay:rateOverlaySetting,voiceFeedback:voiceFeedbackSetting,weatherFast:weatherFastSetting,pigsBunnies:pigsBunniesSetting,neglectOffline:neglectOfflineSetting,neglectPutAway:neglectPutAwaySetting,onCloseRequest:request=>closeGame(request,{nativeExit:true}),onFailure:failed,onImportRequest:requestImport,onPlayerFilesRequest:requestPlayerFiles,onPictureRequest:intent=>picturePicker.open(intent),onOpenFileRequest:intent=>openFilePicker.open(intent),onFileDownload:downloadFile,onHelpRequest:request=>void helpViewer.request(request),onOptionsRequest:requestOptions,onProgress:loaderProgress,onSceneLoad:sceneLoad,viewport:()=>({left:0,top:0,right:workspace.clientWidth,bottom:workspace.clientHeight})};
   const host=view.crossOriginIsolated===true&&new URLSearchParams(view.location?.search??'').get('runtime')!=='main'?await import('./browser-native-application-host.js'):null;
   if(host?.browserNativeApplicationWorkerAvailable(view)){await storage();application=await host.createBrowserNativeApplicationWorker({uiConfiguration:runtimeConfiguration,...owners});}
   else{const [{createBrowserNativeApplication},payload]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload({onProgress:loaderProgress}),storage(),import('./browser-native-playscene-storage.js').then(m=>m.openBrowserNativePlaysceneStorage()).then(value=>playsceneStorage=value),import('./browser-native-photo-storage.js').then(m=>m.openBrowserNativePhotoStorage()).then(value=>photoStorage=value),import('./browser-native-upload-storage.js').then(m=>m.openBrowserNativeUploadStorage()).then(value=>uploadStorage=value)]);
    loaderProgress({stage:'prepare'});await painted();application=await createBrowserNativeApplication({uiConfiguration:runtimeConfiguration,payload,petStorage,playsceneStorage,photoStorage,uploadStorage,...owners});}
   if(phase==='failed')return;phase='initializing';showProgress(t('progress.start'),true);if(application.runtime!=='worker')await painted();if(phase==='failed')return;const initialized=await application.initialize();if(phase==='failed')return;if(initialized!==true)throw Error('Application initialization did not succeed.');
   application.start();if(phase==='failed')return;phase='playing';gameStatus.hide();sampleWhilePlaying();watchToyCar();awaitFirstUpdate();void startVoice().catch(reason=>view.console.error(reason));
  }catch(reason){failed(reason);}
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
 async function closeGame(request=null,{reset=false,restore=false,nativeExit=false}={}){
  breadcrumb('close');
  if(!request&&!reset&&!restore&&!nativeExit&&!availability.allowed('toolbar.close_game'))return false;
  if(!['playing','stopped'].includes(phase)||saving||(importing&&!restore)){if(request){const reason=Error('Native Exit requires an available Application close boundary.');try{request.commands.fail(reason);}catch(error){failed(error);}}return false;}
  const previous=phase;phase='closing';controls();
  try{const closed=await application.close(request);if(!closed){phase=previous;return false;}
   jukeboxPanel.close();rehomingPanel.close();rehomingPanel.endVisit();optionsPanels?.close();voicePanel?.close();voice?.dispose();voiceFeedback?.dispose();phase='closed';petStorage?.close();playsceneStorage?.close();photoStorage?.close();uploadStorage?.close();audioUnlock?.dispose();await audio.close();gameStatus.show(t('status.closed'));return true;
  }catch(reason){failed(reason);return false;}
  finally{controls();}
 }
 // A pet file picked while another pet import runs waits for it, then imports (port: queued, not dropped).
 const queuedImports=[];let importingPet=false;
 async function importPet(file){
  if(importingPet)return new Promise(resolve=>queuedImports.push([file,resolve]));
  if(!browserImportPetKeys().every(availability.allowed)||importing||saving||!['idle','playing','stopped'].includes(phase))return;importing=true;importingPet=true;controls();
  try{const owner=await storage(),seconds=nativeUnixTime(Date.now());await owner.commit({name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),stat:{ctime:seconds,mtime:seconds},expectedId:null});gameStatus.show(phase==='idle'?t('import.idle'):t('import.reload'));return true;}
  catch(reason){gameStatus.show(reason.message.includes('conflicts')?t('import.conflict'):t('import.failed'),'alert');return false;}
  finally{importing=false;importingPet=false;controls();fileInput.value='';const next=queuedImports.shift();if(next)next[1](importPet(next[0]));}
 }
 // Each transfer opens its own store connections: before Run and after Close
 // game the page holds none. importing also blocks Run, saving and closing.
 async function playerBackup(work){
  importing=true;controls();let pets=null,playscenes=null,photos=null,uploads=null;
  try{const [backup,scenes,pictures,files]=await Promise.all([import('./browser-player-backup.js'),import('./browser-native-playscene-storage.js'),import('./browser-native-photo-storage.js'),import('./browser-native-upload-storage.js')]);pets=await openBrowserNativePetStorage();playscenes=await scenes.openBrowserNativePlaysceneStorage();photos=await pictures.openBrowserNativePhotoStorage();uploads=await files.openBrowserNativeUploadStorage();return await work(backup,{pets,playscenes,photos,uploads,settings:optionStorage?backup.createBrowserSettingsBackupStore(optionStorage):null});}
  finally{pets?.close();playscenes?.close();photos?.close();uploads?.close();importing=false;controls();}
 }
 const count=(n,word)=>t('count.'+word.replace(' ','_'),{count:n}),report=(text,role='status',options)=>gameStatus.show(text,role,options);
 const items=i18n.list; //"1 pet, 1 playscene and 1 photo"
 async function backUpPlayer(){
  if(!browserPlayerFileKeys('backup').every(availability.allowed)||importing||saving||!BACKUP_PHASES.includes(phase))return false;
  try{return await playerBackup(async(backup,stores)=>{const result=await backup.exportBrowserPlayerBackup(stores);
   if(!result.pets&&!result.playscenes&&!result.photos&&!result.uploads&&!result.settings){report(t('backup.none'));return false;}
   report(t('backup.complete',{items:items([count(result.pets,'pet'),count(result.playscenes,'playscene'),count(result.photos,'photo'),...(result.uploads?[count(result.uploads,'uploaded file')]:[]),...(result.settings?[t('backup.settings')]:[])]),savedNote:['playing','stopped'].includes(phase)?t('backup.savedNote'):''}),'status',{duration:6000});return result;});}
  catch(reason){report(t('backup.failed',{message:reason.message}),'alert');view.console.error(reason);throw reason;}
 }
 // Files are only added. A backup's game settings, room contents and Case toys would replace this browser's, so the player is asked.
 async function restorePlayer(file){
  if(!browserPlayerFileKeys('restore').every(availability.allowed)||importing||saving||!RESTORE_PHASES.includes(phase))return false;
  try{const result=await playerBackup((backup,stores)=>backup.restoreBrowserPlayerBackup({...stores,confirmSettings:()=>view.confirm(t('restore.settingsConfirm')),file,beforeRestore:()=>['playing','stopped'].includes(phase)?closeGame(null,{restore:true}):true}));
   if(!result)return false;
   view.location.reload();return result;}
  catch(reason){report(t('restore.failed',{message:reason.message}),'alert');view.console.error(reason);throw reason;}
 }
 fileInput.addEventListener('change',()=>{if(fileInput.files[0])void importPet(fileInput.files[0]);});
 start.addEventListener('click',launch);
 function runtimeFailed(reason){if(phase!=='playing')return;try{if(typeof application.fail==='function')application.fail(reason);else{try{application.stop();}finally{failed(reason);}}}catch(reportError){view.console.error(reportError);failed(reason);}}
 view.addEventListener('error',event=>runtimeFailed(event.error??Error(event.message)));
 view.addEventListener('unhandledrejection',event=>runtimeFailed(event.reason));
 controls();
 if(uiConfiguration.skipPregame===true)void launch(true);
 return Object.freeze({get runtime(){return application;},get backgroundMute(){return backgroundMute.snapshot();},start:launch,savePets,importPet,close:closeGame,stop:()=>{if(phase==='playing'){application.stop();phase='stopped';controls();}},snapshot:()=>({phase,error,petLimit:petLimit.snapshot(),loading:progress.hidden?null:label.textContent,application:application?.snapshot()??null})});
}
