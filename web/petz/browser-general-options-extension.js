// General Options keeps native controls/procedure and groups browser controls
// in the same client area. Every option applies as it is changed and the window has no OK button: the caption's X,
// Escape and Enter keep the changes (this dialog gets X and Escape as IDOK, the dialog platform's closeCommand, and
// Enter presses the hidden default OK), and the Cancel button puts back what the dialog opened with.
import {createUiAvailability} from '../shared/ui-availability.js';
import {BROWSER_LOCALES,createBrowserI18n} from '../shared/browser-i18n.js';
import {BROWSER_PET_AUTOSAVE_INTERVALS} from './browser-pet-autosave-settings.js';
export const BROWSER_LANGUAGE_CONTROL='menu.options.general_options.language';
export const BROWSER_ROOM_SET_KEY='petz-port.room-set';
export const BROWSER_PET_AUTOSAVE_CONTROL='menu.options.general_options.pet_autosave';
export const BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL='menu.options.general_options.pet_autosave_interval';
export const BROWSER_FPS_OVERLAY_CONTROL='menu.options.general_options.fps_overlay';
export const BROWSER_VOICE_FEEDBACK_CONTROL='menu.options.general_options.voice_feedback';
// Voice commands' "Heard: ..." line (browser-voice-feedback.js), on by default:
// kept per browser under its own storage key, like the FPS / TPS overlay. It is
// here, not in the voice modules, so the page and worker read it without
// loading them.
export const BROWSER_VOICE_FEEDBACK_KEY='petz-port.voice-feedback';
export function createBrowserVoiceFeedbackSetting({storage=null}={}){
 let enabled=true;try{enabled=storage?.getItem(BROWSER_VOICE_FEEDBACK_KEY)!=='false';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_VOICE_FEEDBACK_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// Legacy preference removed by Reset Game.
export const BROWSER_WEATHER_FAST_KEY='petz-port.weather-fast';
// Adoptable pigs and bunnies (port addition, deliberate deviation; on by
// default from PETZ_PIGS_BUNNIES): one choice for the pig and one for the bunny.
// On, Pick a Pet lists that animal, it arrives able to breed and a pair of it can
// mate (native-pigs-bunnies.js). Read when the game loads (the breed catalog
// 4bbb70 is built at startup), so a change applies on reload. Kept per browser
// under petz-port.pigs and petz-port.bunnies; a choice the former single switch
// stored (petz-port.pigs-bunnies) sets both, once; without a stored choice the
// deployment default (fallback) applies to each, and initial ({pig, bunny}, or a
// boolean for both) replaces storage and default. enabled is {pig, bunny}. The
// check boxes are the rows of File > Local Files' Breeds: Pigz and Breeds: Bunnyz
// (browser-local-files-panel.js); the deployment key keeps its name and hides or
// locks both.
export const BROWSER_PIGS_BUNNIES_CONTROL='menu.options.general_options.pigs_bunnies';
export const BROWSER_PIGS_BUNNIES_KEY='petz-port.pigs-bunnies';
export const BROWSER_PIGS_BUNNIES_KEYS=Object.freeze({pig:'petz-port.pigs',bunny:'petz-port.bunnies'});
export function createBrowserPigsBunniesSetting({storage=null,fallback=true,initial=null}={}){
 const on={pig:fallback!==false,bunny:fallback!==false};
 if(initial!==null&&initial!==undefined)for(const which of ['pig','bunny'])on[which]=typeof initial==='object'?initial[which]===true:initial===true;
 else{
  try{const old=storage?.getItem(BROWSER_PIGS_BUNNIES_KEY);if(old==='true'||old==='false'){for(const key of Object.values(BROWSER_PIGS_BUNNIES_KEYS))if(storage.getItem(key)==null)storage.setItem(key,old);storage.removeItem?.(BROWSER_PIGS_BUNNIES_KEY);}}catch{}
  for(const [which,key] of Object.entries(BROWSER_PIGS_BUNNIES_KEYS)){try{const stored=storage?.getItem(key);if(stored==='true'||stored==='false')on[which]=stored==='true';}catch{}}
 }
 const listeners=new Set(),value=()=>({pig:on.pig,bunny:on.bunny});
 return Object.freeze({
  get enabled(){return value();},
  set(which,state){
   if(which!=='pig'&&which!=='bunny')return;state=state===true;if(state===on[which])return;on[which]=state;
   try{storage?.setItem(BROWSER_PIGS_BUNNIES_KEYS[which],String(state));}catch{}
   for(const listener of listeners)listener(value());
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
export const browserVoiceFeedbackHidden=policy=>[BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'].some(key=>policy.hidden(key));
const FPS_CONTROL='menu.options.frame_rate',rateCommand=n=>'command.'+(61000+n);
// Coordinates are dialog units; native IDs and control procedures stay intact (generalOptionsPlan below).
export const BROWSER_GENERAL_OPTIONS_RAISED=Object.freeze([0x527,0x40b,0x528,0x4f8,0x4f9,0x4fa,0x4fb]);
export const BROWSER_GENERAL_OPTIONS_SOUND=Object.freeze([0x3f8,0x401,0x403]);
// Auto Save Photos and Include Background In Photos: the Petz Photo dialog owns them.
export const BROWSER_GENERAL_OPTIONS_CAMERA=Object.freeze([0x3fa,0x402]);
// The pet rules of the port (the two neglect switches, Cats hunt and eat mice, Petz grow up while game is closed):
// their boxes are in Options > Behavior Options' Reframed sections (browser-behavior-panel.js), not
// in this dialog. Their services and storage keys stay here unchanged; their control keys are Behavior Options'
// (the server still accepts the earlier menu.options.general_options.* names, runtime_config.py RENAMED_CONTROLS).
export const BROWSER_NEGLECT_PUT_AWAY_CONTROL='menu.options.behavior_options.neglect_put_away';
export const BROWSER_NEGLECT_OFFLINE_CONTROL='menu.options.behavior_options.neglect_offline';
export const BROWSER_NEGLECT_PUT_AWAY_KEY='petz-port.neglect-put-away';
export const BROWSER_NEGLECT_OFFLINE_KEY='petz-port.neglect-offline';
export const BROWSER_BACKUP_REMINDERS_CONTROL='menu.options.general_options.backup_reminders';
export const BROWSER_BACKUP_REMINDERS_KEY='petz-port.backup-reminders';
export const createBrowserBackupReminderSetting=options=>booleanSetting(BROWSER_BACKUP_REMINDERS_KEY,{fallback:true,...options});
// The time until the next backup reminder, chosen in the reminder itself (shared/browser-backup-reminder.js createBackupReminderInterval).
export const BROWSER_BACKUP_REMINDER_INTERVAL_KEY='petz-port.backup-reminder-interval';
// When the reminder's countdown last started (shared/browser-backup-reminder.js createBackupReminderClock), so that it
// carries on while the game is closed. This browser's own, as the petz-local-files.* marks are: outside the petz-port.
// prefix, so no backup carries it and no restore changes it (a backup restored elsewhere brings no countdown).
export const BROWSER_BACKUP_REMINDER_STARTED_KEY='petz-backup-reminder.started';
function booleanSetting(key,{storage=null,fallback=false}={}){
 let enabled=fallback===true;try{const stored=storage?.getItem(key);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 const listeners=new Set();
 return Object.freeze({get enabled(){return enabled;},set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(key,String(value));}catch{}for(const listener of listeners)listener(value);},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
export const createBrowserNeglectPutAwaySetting=options=>booleanSetting(BROWSER_NEGLECT_PUT_AWAY_KEY,options);
export const createBrowserNeglectOfflineSetting=options=>booleanSetting(BROWSER_NEGLECT_OFFLINE_KEY,options);
// Cats hunt and eat mice (port addition, deliberate deviation; off by default from PETZ_CATS_EAT_MICE): on, a
// hungry cat whose Liveliness is 90 or more may hunt a Mouse for food (native-cat-mouse-food.js). Kept per
// browser under its own key; a change applies at once.
export const BROWSER_CATS_EAT_MICE_CONTROL='menu.options.behavior_options.cats_eat_mice';
export const BROWSER_CATS_EAT_MICE_KEY='petz-port.cats-eat-mice';
export const createBrowserCatsEatMiceSetting=options=>booleanSetting(BROWSER_CATS_EAT_MICE_KEY,options);
// Petz grow up while game is closed (port addition, deliberate deviation; off by default from
// PETZ_GROW_WHILE_AWAY): on, a start on a new day gives every pet the original's launch-day growth step once for
// each calendar day since the last start, not once (native-pet-registry-normalization.js). Kept per browser under
// its own key; the game reads it when it starts, so a change applies at the next start.
export const BROWSER_GROW_WHILE_AWAY_CONTROL='menu.options.behavior_options.grow_while_away';
export const BROWSER_GROW_WHILE_AWAY_KEY='petz-port.grow-while-away';
export const createBrowserGrowWhileAwaySetting=options=>booleanSetting(BROWSER_GROW_WHILE_AWAY_KEY,options);
// Use GPU drawing (port addition): the frame presenter composes in-between frames in WebGL2
// (browser-frame-gpu.js) and falls back to its canvas path by itself. Kept per browser under its own key; a
// change applies at once. Three stored states: no key (never chosen), 'true' and 'false'. chosen is that state
// (null, true or false). detect() says whether the browser has a GPU (browser-gpu-detection.js); it is called
// once, at the first read of available or enabled, and a throw or anything but true counts as no GPU.
// With a GPU the option is on unless the player chose off; without one it is off and cannot be changed, and
// what is stored stays as it is. The default is never written: set(value) is the player's choice and stores
// only a change; choose(value) puts a stored state back (General Options' Cancel; null removes the key).
export const BROWSER_GPU_DRAWING_CONTROL='menu.options.general_options.gpu_drawing';
export const BROWSER_GPU_DRAWING_KEY='petz-port.gpu-drawing';
export function createBrowserGpuDrawingSetting({storage=null,detect=null}={}){
 let chosen=null,available=null;try{const stored=storage?.getItem(BROWSER_GPU_DRAWING_KEY);if(stored==='true'||stored==='false')chosen=stored==='true';}catch{}
 const listeners=new Set();
 const usable=()=>{if(available===null){available=false;try{available=detect?.()===true;}catch{}}return available;},enabled=()=>chosen!==false&&usable();
 function choose(value){
  value=value===true||value===false?value:null;if(value===chosen)return;const before=enabled();chosen=value;
  try{if(value===null)storage?.removeItem(BROWSER_GPU_DRAWING_KEY);else storage?.setItem(BROWSER_GPU_DRAWING_KEY,String(value));}catch{}
  if(enabled()!==before)for(const listener of listeners)listener(!before);
 }
 return Object.freeze({
  get available(){return usable();},get enabled(){return enabled();},get chosen(){return chosen;},
  set(value){value=value===true;if(usable()&&value!==enabled())choose(value);},choose,
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// Draw name tags on petz (port addition, after the PetzA add-on's "Draw name tags on pets";
// off by default from PETZ_NAME_TAGS): on, each named pet out in the room has its name above its head
// (browser-pet-name-tags.js; the look is shared/browser-name-tags.js's, the port's own). Presentation only. Kept
// per browser under its own key; a change applies at once.
export const BROWSER_NAME_TAGS_CONTROL='menu.options.general_options.name_tags';
export const BROWSER_NAME_TAGS_KEY='petz-port.name-tags';
export const createBrowserNameTagsSetting=options=>booleanSetting(BROWSER_NAME_TAGS_KEY,options);
// Skip the intro (on by default on desktop): on, a start shows none of the opening Intro pages, which the
// original shows on its First Time Run and a deployment's PETZ_INTRO_ALWAYS at every start
// (native-application-initialization.js, world.nativeIntroSkipped). Help > Startup Screens opens them in the browser. Kept per
// browser under its own key; the game reads it when it starts, so a change applies at the next start.
export const BROWSER_SKIP_INTRO_CONTROL='menu.options.general_options.skip_intro';
export const BROWSER_SKIP_INTRO_KEY='petz-port.skip-intro';
export const createBrowserSkipIntroSetting=options=>booleanSetting(BROWSER_SKIP_INTRO_KEY,options);
const roomBackgroundKey='menu.options.general_options.room_background_downloads';
const roomDownloadKey='menu.options.general_options.download_remaining_rooms';
// General Options > Gameplay (port addition): the group's toggles, one entry each, so that a toggle is added here and
// nowhere else. key names it (its setting below and its flag in world.nativeGameplay), label and help are its texts in
// ui-en.json (help is its row's tooltip), storage its petz-port.* key (Back Up carries it, Reset rooms and settings
// removes it), control its deployment key (PETZ_UI_HIDDEN / PETZ_UI_DISABLED), config the runtime-configuration field
// of its deployment default, fallback the default without one, and applies whether the game reads it at once ('now')
// or when it starts ('start').
// - hideCertificate, "Don't show the Happy Pet Certificate" (PETZ_HIDE_HAPPY_PET_CERTIFICATE): a pet earns the
//   certificate exactly as before, but its window (dialog 235) and its music do not come (native-happy-pet-certificate.js,
//   docs petz/pets/adoption.md).
export const BROWSER_GAMEPLAY_TOGGLES=Object.freeze([
 Object.freeze({key:'hideCertificate',label:'general.gameplay.hideCertificate',help:'general.gameplay.hideCertificate.help',storage:'petz-port.hide-happy-pet-certificate',control:'menu.options.general_options.hide_happy_pet_certificate',config:'hideHappyPetCertificate',fallback:false,applies:'now'}),
]);
// The toggles' settings, by key. The page's keep the player's choices in storage, with the deployment default
// (uiConfiguration[config]) while none is stored. The game's worker gets the page's values (initial) and tells the page
// each change made there (onChange), and the page stores it.
export function createBrowserGameplaySettings({storage=null,uiConfiguration={},initial=null,onChange=null}={}){
 const settings={};
 for(const toggle of BROWSER_GAMEPLAY_TOGGLES){
  const fallback=typeof uiConfiguration?.[toggle.config]==='boolean'?uiConfiguration[toggle.config]:toggle.fallback;
  const setting=booleanSetting(toggle.storage,{storage:initial?{getItem:()=>String(initial[toggle.key]===true),setItem(){}}:storage,fallback});
  if(onChange)setting.subscribe(value=>onChange(toggle.key,value));
  settings[toggle.key]=setting;
 }
 return Object.freeze(settings);
}
export const browserGameplayValues=gameplay=>Object.fromEntries(BROWSER_GAMEPLAY_TOGGLES.map(toggle=>[toggle.key,gameplay?.[toggle.key]?.enabled===true]));
// What the game reads (world.nativeGameplay): a toggle that applies at once is read live, one that applies at the next
// start as it was when the game started.
export function browserGameplayWorldFlags(gameplay){
 const flags={};
 for(const toggle of BROWSER_GAMEPLAY_TOGGLES){
  const setting=gameplay?.[toggle.key];
  if(toggle.applies==='now')Object.defineProperty(flags,toggle.key,{enumerable:true,get:()=>setting?.enabled===true});
  else flags[toggle.key]=setting?.enabled===true;
 }
 return Object.freeze(flags);
}
// The Gameplay group's place: the third column under Playpen Wallpaper, 170 units wide. Its rows stand on the grid of
// the other groups, as many a line as its width holds (154 wide and 24 apart, as Display's two: one here).
const GAMEPLAY={x:356,y:122,width:170},GAMEPLAY_PER_LINE=Math.max(1,Math.floor((GAMEPLAY.width-16+24)/178));
// The port's arrangement of dialog 128, in dialog units: one plan for the native controls (browserGeneralOptionsLayout:
// by ID, and by title for the anonymous group boxes and the Warnings text) and for the port's own groups and rows (the
// extension), so that the two always agree. It reads the deployment's keys only (shown): a row the deployment hides is
// left out, its group with it when that was the group's only row, and what stands below it in its column moves up.
// - One grid for every row: a group's first row stands 10 units under the group's top edge, each further row 13 lower,
//   and the group ends 4 units under its last row, so a group of n rows is 13n+13 high (26 for one row, as the
//   original's Supply Case is). Groups are 4 units apart. A row is 12 high (the original's check box) and 154 wide, 8
//   units in from its group's left edge; Reset keeps its 28 by 13, with its text beside it.
// - Display spans both columns at the top: its first row (Presentation FPS) at the left, its other rows at the right.
// - The left column has the original's left groups in their order (Supply Case, Play Scenes, Help with voice command
//   feedback, Startup, Warnings and Confirmations), then Pet autosave. The right column has the original's right ones
//   (Weather Effects, Day-Night Effects), then Name Tags, Intro (beside Startup), Language and Backups (beside Pet
//   autosave). With every row shown, both columns hold nine rows in six groups and end together.
// - Room downloads spans both columns under them; Cancel and Help stand at the right under everything, with the hidden
//   OK before them (the options apply as they are changed, above).
// - A third column at the right holds the Playpen Wallpaper group from the top, at Petz 4's size (92 by 114) with its
//   preview, scroll bar and name where Petz 4's dialog 128 places them in it (docs petz/world/playpen.md), and under it
//   the Gameplay group (above), which makes the column 170 wide: the window is then 530 units wide, else 452.
function generalOptionsPlan(policy,roomDownloads,roomSet){
 const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
 const shown={fps:!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay:!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL),gpu:!policy.hidden(BROWSER_GPU_DRAWING_CONTROL),
  feedback:!browserVoiceFeedbackHidden(policy),autosave:!policy.hidden(BROWSER_PET_AUTOSAVE_CONTROL),interval:!policy.hidden(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL),
  tags:!policy.hidden(BROWSER_NAME_TAGS_CONTROL),skipIntro:!policy.hidden(BROWSER_SKIP_INTRO_CONTROL),locale:!policy.hidden(BROWSER_LANGUAGE_CONTROL),
  reminders:!policy.hidden(BROWSER_BACKUP_REMINDERS_CONTROL),roomBox:Boolean(roomDownloads)&&!policy.hidden(roomBackgroundKey),roomButton:Boolean(roomDownloads)&&!policy.hidden(roomDownloadKey)};
 for(const toggle of BROWSER_GAMEPLAY_TOGGLES)shown['gameplay.'+toggle.key]=!policy.hidden(toggle.control);
 const places=new Map(),put=(key,x,y,width,height)=>places.set(key,[x,y,width,height]),high=rows=>13*rows+13;
 let top=4;
 const display=['fps','overlay','gpu'].filter(key=>shown[key]);
 if(display.length){
  const height=high(Math.max(1,display.length-1));put('display',4,top,348,height);
  display.forEach((key,i)=>put(key,i?190:12,top+10+13*Math.max(0,i-1),154,12));
  top+=height+4;
 }
 // Each group by its key (a native ID, a template title or the port's name for it) with the keys of its rows: a native
 // ID is always there, a port row is there while shown names it. Groups and rows share one map of places, so a row's key
 // is never its group's (the Intro group's row is skipIntro, the Language group's locale).
 const column=(x,groups)=>{
  let y=top;
  for(const [key,keys] of groups){
   const rows=keys.filter(row=>typeof row==='number'||shown[row]);if(!rows.length)continue;
   put(key,x,y,170,high(rows.length));
   rows.forEach((row,i)=>put(row,x+8,y+10+13*i,row===0x473?28:154,row===0x473?13:12));
   y+=high(rows.length)+4;
  }
  return y;
 };
 const left=column(4,[['Supply Case',[0x404]],[0x406,[0x3fb]],['Help',[0x3fd,'feedback']],['Startup',[0x3ff,0x400]],['Warnings and Confirmations',[0x473]],['pet autosave',['autosave','interval']]]);
 const right=column(182,[[0x527,[0x40b]],[0x528,[0x4f8,0x4f9,0x4fa,0x4fb]],['nameTags',['tags']],['intro',['skipIntro']],['language',['locale']],['backups',['reminders']]]);
 const [x,y]=places.get(0x473);put('Turn All Warnings && Confirmations On',x+32,y+3,122,11);
 let bottom=Math.max(left,right);
 if(shown.roomBox||shown.roomButton){
  put('roomDownloads',4,bottom,348,60);put('roomBox',12,bottom+10,177,12);put('roomButton',194,bottom+8,150,17);put('roomBytes',12,bottom+28,332,13);put('roomStatus',12,bottom+42,332,14);
  bottom+=64;
 }
 put(0x52f,356,4,92,114);put(0x405,364,17,76,60);put(0x3fc,364,82,76,17);put(0x3fe,366,104,71,8);
 const gameplay=BROWSER_GAMEPLAY_TOGGLES.filter(toggle=>shown['gameplay.'+toggle.key]),toggleLines=Math.ceil(gameplay.length/GAMEPLAY_PER_LINE);
 const hasRoomSet=roomSet==='classic'||roomSet==='restored',lines=toggleLines+(hasRoomSet?1:0);
 if(lines){
  put('gameplay',GAMEPLAY.x,GAMEPLAY.y,GAMEPLAY.width,high(lines));
  gameplay.forEach((toggle,i)=>put('gameplay.'+toggle.key,GAMEPLAY.x+8+178*(i%GAMEPLAY_PER_LINE),GAMEPLAY.y+10+13*Math.floor(i/GAMEPLAY_PER_LINE),154,12));
  if(hasRoomSet)put('roomSet',GAMEPLAY.x+8,GAMEPLAY.y+10+13*toggleLines,154,13);
  bottom=Math.max(bottom,GAMEPLAY.y+high(lines)+4);
 }
 const width=lines?GAMEPLAY.x+GAMEPLAY.width+4:452;
 put(1,width-226,bottom,70,15);put(2,width-150,bottom,70,15);put(9,width-74,bottom,70,15);
 return{shown,places,width,height:bottom+23};
}
export function browserGeneralOptionsLayout(template,{roomDownloads=null,uiConfiguration={}}={}){
 const plan=generalOptionsPlan(createUiAvailability(uiConfiguration),roomDownloads,uiConfiguration.roomSet);
 const hide=c=>({...c,style:(c.style&~0x10000000)>>>0}),move=(c,[x,y,width,height])=>({...c,x,y,width,height});
 return{...template,width:plan.width,height:plan.height,controls:template.controls.map(c=>{
  // No OK button: the options apply as they are changed. The control stays, hidden, for the IDOK that the caption's X,
  // Escape and Enter send: the original OK step, which keeps them.
  if(c.id===1)return move(hide(c),plan.places.get(1));
  if(BROWSER_GENERAL_OPTIONS_SOUND.includes(c.id)||c.id===0x3f9||BROWSER_GENERAL_OPTIONS_CAMERA.includes(c.id)||c.id===0xffff&&['Sound Effects','Camera Options'].includes(c.title))return hide(c);
  const at=plan.places.get(c.id===0xffff?c.title:c.id);
  return at?move(c,at):c;
 })};
}
export function createBrowserGeneralOptionsExtension({uiConfiguration={},onOptionsRequest=null,frameRate=null,rateOverlay=null,gpuDrawing=null,nameTags=null,skipIntro=null,gameplay=null,voiceFeedback=null,backupReminders=null,petAutosave=null,language=null,roomDownloads=null,i18n=createBrowserI18n()}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  // The places come from the deployment's keys alone, as the native controls' do (generalOptionsPlan): a service not
  // given here leaves its place empty.
  const {shown,places}=generalOptionsPlan(policy,roomDownloads,uiConfiguration.roomSet),rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const roomSet=onOptionsRequest&&places.has('roomSet');
  const fps=frameRate&&shown.fps,overlay=rateOverlay&&shown.overlay,gpu=gpuDrawing&&shown.gpu,feedback=voiceFeedback&&shown.feedback;
  const autosave=petAutosave&&shown.autosave,autosaveInterval=petAutosave&&shown.interval;
  const showLanguage=language&&shown.locale;
  const reminders=backupReminders&&shown.reminders,tags=nameTags&&shown.tags,intro=skipIntro&&shown.skipIntro;
  const roomBox=shown.roomBox,roomButton=shown.roomButton;
  const toggles=BROWSER_GAMEPLAY_TOGGLES.filter(toggle=>gameplay?.[toggle.key]&&shown['gameplay.'+toggle.key]);
  if(!roomSet&&!roomBox&&!roomButton&&!reminders&&!tags&&!intro&&!showLanguage&&!fps&&!overlay&&!gpu&&!feedback&&!autosave&&!autosaveInterval&&!toggles.length)return null;
  const node=doc.createElement('div'),controls=[],snapshots=[],unsubscribers=[];
  node.dataset.portGeneralOptions='true';node.dataset.nativeDialogClient='true';
  Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,key)=>{const [x,y,w,h]=places.get(key);Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box'});};
  const group=(key,title)=>{const box=doc.createElement('div'),frame=doc.createElement('span'),label=doc.createElement('span');box.className='nd-group';box.dataset.optionsGroup=key;box.setAttribute('role','group');box.setAttribute('aria-label',title);frame.className='nd-frame';label.className='nd-label';label.textContent=title;box.appendChild(frame);box.appendChild(label);place(box,key);node.appendChild(box);};
  if(fps||overlay||gpu)group('display',i18n.t('general.display.title'));
  // A row at the plan's place of its key: the control, then its name.
  const row=(control,labelText,groupName,key)=>{const label=doc.createElement('label'),span=doc.createElement('span');span.textContent=labelText;label.dataset.optionsGroup=groupName;Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px',pointerEvents:'auto'});place(label,key);label.appendChild(control);label.appendChild(span);node.appendChild(label);controls.push(control);return span;};
  const observe=(service,read,update)=>{const chosen=service.chosen;snapshots.push(service.choose?()=>service.choose(chosen):()=>service.set(read));if(service.subscribe)unsubscribers.push(service.subscribe(update));};
  if(fps){
   const select=doc.createElement('select');select.setAttribute('aria-label',i18n.t('general.presentationFps'));select.className='nd-combo';
   for(const n of rates){const option=doc.createElement('option');option.value=String(n);option.textContent=n===20?i18n.t('general.originalRate'):String(n);option.disabled=!policy.allowed(rateCommand(n));select.appendChild(option);}
   const update=()=>{select.value=String(frameRate.fps);};update();select.disabled=!policy.allowed(FPS_CONTROL);
   select.addEventListener('change',()=>{const n=Number(select.value);if(policy.allowed(FPS_CONTROL)&&policy.allowed(rateCommand(n)))frameRate.set(n);update();});
   observe(frameRate,frameRate.fps,update);row(select,i18n.t('general.presentationFps'),'display','fps');
  }
  // why, help: the reason shown when the service cannot be used at all (service.available false): why beside the name on the same line
  // (the groups have no room for a second one) and as the box's description, help as the tooltip. The box's name stays the option's name.
  const check=(service,key,label,groupName,rowKey,why=null,help=why)=>{
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(key)||service.available===false;
   const update=()=>{box.checked=service.enabled;};update();box.addEventListener('change',()=>{if(policy.allowed(key))service.set(box.checked);update();});
   observe(service,service.enabled,update);const text=row(box,label,groupName,rowKey);if(service.available!==false)return;text.className='nd-disabled'; //greyed like a native disabled control
   if(why){const note=doc.createElement('span');note.id='port-general-options-'+rowKey+'-why';note.textContent=why;Object.assign(note.style,{marginLeft:'0.35em',whiteSpace:'nowrap'});text.appendChild(note);text.title=help;box.title=help;box.setAttribute('aria-describedby',note.id);}
  };
  if(overlay)check(rateOverlay,BROWSER_FPS_OVERLAY_CONTROL,i18n.t('general.fpsOverlay'),'display','overlay');
  if(gpu)check(gpuDrawing,BROWSER_GPU_DRAWING_CONTROL,i18n.t('general.gpuDrawing'),'display','gpu',i18n.t('general.gpuDrawing.unavailable'),i18n.t('general.gpuDrawing.unavailableHelp'));
  // In the original's Help group, under Show On-screen Tips.
  if(feedback)check(voiceFeedback,BROWSER_VOICE_FEEDBACK_CONTROL,i18n.t('general.voiceFeedback'),'help','feedback');
  if(reminders){
   group('backups',i18n.t('general.backups.title'));
   check(backupReminders,BROWSER_BACKUP_REMINDERS_CONTROL,i18n.t('general.backupReminders'),'backups','reminders');
  }
  if(tags){
   group('nameTags',i18n.t('general.nameTags.title'));
   check(nameTags,BROWSER_NAME_TAGS_CONTROL,i18n.t('general.nameTags'),'nameTags','tags');
  }
  if(intro){
   group('intro',i18n.t('general.intro.title'));
   check(skipIntro,BROWSER_SKIP_INTRO_CONTROL,i18n.t('general.skipIntro'),'intro','skipIntro');
  }
  if(showLanguage){
   group('language',i18n.t('general.language.title'));
   const select=doc.createElement('select');select.className='nd-combo';select.setAttribute('aria-label',i18n.t('general.language.label'));
   for(const locale of BROWSER_LOCALES){const option=doc.createElement('option');option.value=locale;option.textContent=i18n.t('general.language.'+locale);select.appendChild(option);}
   const update=()=>{select.value=language.locale;};update();select.disabled=!policy.allowed(BROWSER_LANGUAGE_CONTROL);
   select.addEventListener('change',()=>{if(policy.allowed(BROWSER_LANGUAGE_CONTROL)&&BROWSER_LOCALES.includes(select.value))language.set(select.value);update();});
   observe(language,language.locale,update);row(select,i18n.t('general.language.label'),'language','locale');
  }
  if(autosave||autosaveInterval){
   group('pet autosave',i18n.t('general.autosave.title'));
   const opening=petAutosave.snapshot(),box=autosave?doc.createElement('input'):null,select=autosaveInterval?doc.createElement('select'):null;
   const update=()=>{const value=petAutosave.snapshot();if(box)box.checked=value.enabled;if(select){select.value=String(value.intervalSeconds);select.disabled=!value.enabled||!policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL);}};
   if(box){const label=i18n.t('general.autosave.enabled');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL);box.addEventListener('change',()=>{if(policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL))petAutosave.update({enabled:box.checked});update();});row(box,label,'autosave','autosave');}
   if(select){const label=i18n.t('general.autosave.interval');select.className='nd-combo';select.setAttribute('aria-label',label);for(const seconds of BROWSER_PET_AUTOSAVE_INTERVALS){const option=doc.createElement('option');option.value=String(seconds);option.textContent=i18n.t(seconds<60?'general.autosave.seconds':'general.autosave.minutes',{count:seconds<60?seconds:seconds/60});select.appendChild(option);}select.addEventListener('change',()=>{const intervalSeconds=Number(select.value);if(petAutosave.snapshot().enabled&&policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL)&&BROWSER_PET_AUTOSAVE_INTERVALS.includes(intervalSeconds))petAutosave.update({intervalSeconds});update();});row(select,label,'autosave','interval');}
   update();snapshots.push(()=>petAutosave.update(opening));if(petAutosave.subscribe)unsubscribers.push(petAutosave.subscribe(update));
  }
  // Gameplay (port addition): a check box a toggle of BROWSER_GAMEPLAY_TOGGLES, its help the row's tooltip. A change
  // applies as it is made and Cancel puts back what the window opened with, as for the other rows.
  let commitRoomSet=null;
  if(toggles.length||roomSet){
   group('gameplay',i18n.t('general.gameplay.title'));
   for(const toggle of toggles){
    const service=gameplay[toggle.key],label=i18n.t(toggle.label),help=i18n.t(toggle.help),box=doc.createElement('input');
    box.type='checkbox';box.setAttribute('aria-label',label);box.title=help;box.disabled=!policy.allowed(toggle.control);
    const update=()=>{box.checked=service.enabled;};update();box.addEventListener('change',()=>{if(policy.allowed(toggle.control))service.set(box.checked);update();});
    observe(service,service.enabled,update);row(box,label,'gameplay','gameplay.'+toggle.key).title=help;
   }
   if(roomSet){
    const select=doc.createElement('select'),label=i18n.t('general.gameplay.roomSet');
    select.className='nd-combo';select.setAttribute('aria-label',label);
    for(const [value,title] of [['classic','Petz 5'],['restored','Petz 4']]){
     const option=doc.createElement('option');option.value=value;option.textContent=title;select.appendChild(option);
    }
    select.value=uiConfiguration.roomSet;select.disabled=!policy.allowed('menu.options.general_options');
    select.title=i18n.t('general.gameplay.roomSet.help');row(select,label,'gameplay','roomSet').title=select.title;
    commitRoomSet=()=>{const value=select.value;if(!select.disabled&&value!==uiConfiguration.roomSet&&['classic','restored'].includes(value))onOptionsRequest({roomSet:value});};
   }
  }
  let finished=false,commitRoomPreference=null;
  if(roomBox||roomButton){
   group('roomDownloads',i18n.t('general.roomDownloads.title'));
   const opening=roomDownloads.snapshot().enabled;
   let edited=false,pending=false,failed=false;
   const box=roomBox?doc.createElement('input'):null,button=roomButton?doc.createElement('button'):null;
   const bytes=doc.createElement('span'),status=doc.createElement('span'),number=new Intl.NumberFormat(i18n.locale);
   bytes.dataset.optionsRow='true';status.dataset.optionsRow='true';
   place(bytes,'roomBytes');place(status,'roomStatus');node.appendChild(bytes);node.appendChild(status);
   const blocked=s=>pending||s.downloading||s.complete||s.background==='unavailable'||s.background==='updated'||s.background==='stopped';
   const update=()=>{
    if(finished)return;
    const s=roomDownloads.snapshot();
    if(box)box.checked=s.enabled;
    if(button)button.disabled=!policy.allowed(roomDownloadKey)||blocked(s);
    bytes.textContent=i18n.t('general.roomDownloads.bytes',{loaded:number.format(s.loaded),total:number.format(s.total)});
    const message=failed?'failed':s.background;
    status.textContent=i18n.t('general.roomDownloads.'+message);
   };
   if(box){
    const label=i18n.t('general.roomDownloads.background');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(roomBackgroundKey);
    box.addEventListener('change',()=>{if(policy.allowed(roomBackgroundKey)&&roomDownloads.snapshot().enabled!==box.checked){edited=true;roomDownloads.setBackground(box.checked,{preview:true});}update();});
    row(box,label,'roomDownloads','roomBox');
    snapshots.push(()=>{if(edited&&roomDownloads.snapshot().enabled!==opening)roomDownloads.setBackground(opening,{preview:true});});
    commitRoomPreference=()=>{if(edited&&box.checked!==opening)roomDownloads.setBackground(box.checked);};
   }
   if(button){
    button.type='button';button.dataset.optionsRow='true';button.textContent=i18n.t('general.roomDownloads.downloadAll');button.setAttribute('aria-label',button.textContent);
    button.style.pointerEvents='auto';place(button,'roomButton');node.appendChild(button);controls.push(button);
    const download=async()=>{
     if(finished||!policy.allowed(roomDownloadKey)||blocked(roomDownloads.snapshot()))return;
     pending=true;failed=false;update();
     try{await roomDownloads.downloadAll();}catch{failed=true;}finally{pending=false;update();}
    };
    // The worker DOM bridge serializes the event listener's return value.
    button.addEventListener('click',()=>{void download();});
   }
   update();unsubscribers.push(roomDownloads.subscribe(update));
  }
  node.focusable=()=>controls.filter(c=>!c.disabled);
  // The wallpaper scroll bar is named by its group ("Playpen Wallpaper") and tells the wallpaper's name (0x3fe) as its value.
  node.mount=({control})=>{
   const bar=control(0x3fc),group=control(0x52f),name=control(0x3fe);if(!bar)return;
   if(group){group.id||='port-general-options-wallpaper';bar.setAttribute('aria-labelledby',group.id);}
   if(!name)return;const tell=()=>bar.setAttribute('aria-valuetext',name.textContent);tell();
   const Watch=doc.defaultView?.MutationObserver;if(typeof Watch==='function'){const watch=new Watch(tell);watch.observe(name,{childList:true,characterData:true,subtree:true});unsubscribers.push(()=>watch.disconnect());}
  };
  node.finish=(_result,error,{commandId=null}={})=>{if(finished)return;finished=true;for(const stop of unsubscribers)stop();if(commandId!==1||error){for(const restore of snapshots)restore();}else{commitRoomPreference?.();commitRoomSet?.();}};
  return node;
 };
}
