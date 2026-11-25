// General Options keeps native controls/procedure and groups browser controls
// in the same client area. Changes apply live; OK keeps them, and so do the caption's X and Escape, which this
// dialog gets as IDOK (the dialog platform's closeCommand); the Cancel button puts back what the dialog opened with.
import {createUiAvailability} from '../shared/ui-availability.js';
import {BROWSER_LOCALES,createBrowserI18n} from '../shared/browser-i18n.js';
import {BROWSER_PET_AUTOSAVE_INTERVALS} from './browser-pet-autosave-settings.js';
export const BROWSER_LANGUAGE_CONTROL='menu.options.general_options.language';
export const BROWSER_PET_AUTOSAVE_CONTROL='menu.options.general_options.pet_autosave';
export const BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL='menu.options.general_options.pet_autosave_interval';
export const BROWSER_FPS_OVERLAY_CONTROL='menu.options.general_options.fps_overlay';
export const BROWSER_VOICE_FEEDBACK_CONTROL='menu.options.general_options.voice_feedback';
export const BROWSER_WEATHER_FAST_CONTROL='menu.options.general_options.weather_fast';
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
// Fast weather (port addition, deliberate deviation; on by default): idle
// weather particles skip the per-sprite passes that change nothing for them
// (native-weather-dormancy.js); off runs the original path. Kept per browser
// under its own key; the page and the worker read it without the game modules.
export const BROWSER_WEATHER_FAST_KEY='petz-port.weather-fast';
export function createBrowserWeatherFastSetting({storage=null}={}){
 let enabled=true;try{enabled=storage?.getItem(BROWSER_WEATHER_FAST_KEY)!=='false';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_WEATHER_FAST_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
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
// Coordinates are dialog units; native IDs and control procedures stay intact.
export const BROWSER_GENERAL_OPTIONS_RAISED=Object.freeze([0x527,0x40b,0x528,0x4f8,0x4f9,0x4fa,0x4fb]);
export const BROWSER_GENERAL_OPTIONS_LOGO=0x405;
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
// Skip the intro (port addition; off by default): on, a start shows none of the opening Intro pages, which the
// original shows on its First Time Run and a deployment's PETZ_INTRO_ALWAYS at every start
// (native-application-initialization.js, world.nativeIntroSkipped). Help > Startup Screens still shows them. Kept per
// browser under its own key; the game reads it when it starts, so a change applies at the next start.
export const BROWSER_SKIP_INTRO_CONTROL='menu.options.general_options.skip_intro';
export const BROWSER_SKIP_INTRO_KEY='petz-port.skip-intro';
export const createBrowserSkipIntroSetting=options=>booleanSetting(BROWSER_SKIP_INTRO_KEY,options);
const roomBackgroundKey='menu.options.general_options.room_background_downloads';
const roomDownloadKey='menu.options.general_options.download_remaining_rooms';
export function browserGeneralOptionsLayout(template,{roomDownloads=null,uiConfiguration={}}={}){
 const policy=createUiAvailability(uiConfiguration);
 const extra=roomDownloads&&(!policy.hidden(roomBackgroundKey)||!policy.hidden(roomDownloadKey))?62:0;
 const hide=c=>({...c,style:(c.style&~0x10000000)>>>0});
 const positions=new Map([[0x527,[182,64,170,50]],[0x40b,[190,75,154,12]],[0x528,[182,118,170,67]],
  [0x4f8,[190,130,154,12]],[0x4f9,[190,143,154,12]],[0x4fa,[190,157,154,12]],[0x4fb,[190,170,154,12]],
  [0x3ff,[8,147,160,12]],[0x400,[8,160,160,12]],
  [0x473,[8,191,28,13]],[1,[130,294+extra,70,15]],[2,[206,294+extra,70,15]],[9,[282,294+extra,70,15]],
  [0x406,[4,34,170,39]]]);
 const groups=new Map([['Supply Case',[4,4,170,26]],['Help',[4,77,170,56]],['Startup',[4,137,170,39]],['Warnings and Confirmations',[4,180,170,27]],['Turn All Warnings && Confirmations On',[40,194,128,11]]]);
 return{...template,width:360,height:317+extra,controls:template.controls.map(c=>{
  if(c.id===BROWSER_GENERAL_OPTIONS_LOGO)return{...hide(c),y:343};
  if(BROWSER_GENERAL_OPTIONS_SOUND.includes(c.id)||[0x3f9,0x3fc,0x3fe,0x52f].includes(c.id)||BROWSER_GENERAL_OPTIONS_CAMERA.includes(c.id)||c.id===0xffff&&['Sound Effects','Camera Options'].includes(c.title))return hide(c);
  const at=positions.get(c.id)??(c.id===0xffff?groups.get(c.title):null);
  return at?{...c,x:at[0],y:at[1],width:at[2],height:at[3]}:c;
 })};
}
export function createBrowserGeneralOptionsExtension({uiConfiguration={},frameRate=null,rateOverlay=null,gpuDrawing=null,nameTags=null,skipIntro=null,voiceFeedback=null,backupReminders=null,weatherFast=null,petAutosave=null,language=null,roomDownloads=null,i18n=createBrowserI18n()}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const fps=frameRate&&!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay=rateOverlay&&!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL),gpu=gpuDrawing&&!policy.hidden(BROWSER_GPU_DRAWING_CONTROL),feedback=voiceFeedback&&!browserVoiceFeedbackHidden(policy),weather=weatherFast&&!policy.hidden(BROWSER_WEATHER_FAST_CONTROL);
  const autosave=petAutosave&&!policy.hidden(BROWSER_PET_AUTOSAVE_CONTROL),autosaveInterval=petAutosave&&!policy.hidden(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL);
  const showLanguage=language&&!policy.hidden(BROWSER_LANGUAGE_CONTROL);
  const reminders=backupReminders&&!policy.hidden(BROWSER_BACKUP_REMINDERS_CONTROL),tags=nameTags&&!policy.hidden(BROWSER_NAME_TAGS_CONTROL),intro=skipIntro&&!policy.hidden(BROWSER_SKIP_INTRO_CONTROL);
  const roomBox=roomDownloads&&!policy.hidden(roomBackgroundKey),roomButton=roomDownloads&&!policy.hidden(roomDownloadKey);
  if(!roomBox&&!roomButton&&!reminders&&!tags&&!intro&&!showLanguage&&!fps&&!overlay&&!gpu&&!feedback&&!weather&&!autosave&&!autosaveInterval)return null;
  const node=doc.createElement('div'),controls=[],snapshots=[],unsubscribers=[];
  node.dataset.portGeneralOptions='true';node.dataset.nativeDialogClient='true';
  Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,x,y,w,h)=>Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box'});
  const group=(key,title,x,y,w,h)=>{const box=doc.createElement('div'),frame=doc.createElement('span'),label=doc.createElement('span');box.className='nd-group';box.dataset.optionsGroup=key;box.setAttribute('role','group');box.setAttribute('aria-label',title);frame.className='nd-frame';label.className='nd-label';label.textContent=title;box.appendChild(frame);box.appendChild(label);place(box,x,y,w,h);node.appendChild(box);};
  if(fps||overlay||gpu)group('display',i18n.t('general.display.title'),182,4,170,56);
  const row=(control,labelText,groupName,x,y,w)=>{const label=doc.createElement('label'),span=doc.createElement('span');span.textContent=labelText;label.dataset.optionsGroup=groupName;Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px',pointerEvents:'auto'});place(label,x,y,w,14);label.appendChild(control);label.appendChild(span);node.appendChild(label);controls.push(control);return span;};
  const observe=(service,read,update)=>{const chosen=service.chosen;snapshots.push(service.choose?()=>service.choose(chosen):()=>service.set(read));if(service.subscribe)unsubscribers.push(service.subscribe(update));};
  if(fps){
   const select=doc.createElement('select');select.setAttribute('aria-label',i18n.t('general.presentationFps'));select.className='nd-combo';
   for(const n of rates){const option=doc.createElement('option');option.value=String(n);option.textContent=n===20?i18n.t('general.originalRate'):String(n);option.disabled=!policy.allowed(rateCommand(n));select.appendChild(option);}
   const update=()=>{select.value=String(frameRate.fps);};update();select.disabled=!policy.allowed(FPS_CONTROL);
   select.addEventListener('change',()=>{const n=Number(select.value);if(policy.allowed(FPS_CONTROL)&&policy.allowed(rateCommand(n)))frameRate.set(n);update();});
   observe(frameRate,frameRate.fps,update);row(select,i18n.t('general.presentationFps'),'display',190,17,154);
  }
  // why, help: the reason shown when the service cannot be used at all (service.available false): why beside the name on the same line
  // (the groups have no room for a second one) and as the box's description, help as the tooltip. The box's name stays the option's name.
  const check=(service,key,label,groupName,x,y,w=154,why=null,help=why)=>{
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(key)||service.available===false;
   const update=()=>{box.checked=service.enabled;};update();box.addEventListener('change',()=>{if(policy.allowed(key))service.set(box.checked);update();});
   observe(service,service.enabled,update);const text=row(box,label,groupName,x,y,w);if(service.available!==false)return;text.className='nd-disabled'; //greyed like a native disabled control
   if(why){const note=doc.createElement('span');note.id='port-general-options-'+groupName+'-'+y+'-why';note.textContent=why;Object.assign(note.style,{marginLeft:'0.35em',whiteSpace:'nowrap'});text.appendChild(note);text.title=help;box.title=help;box.setAttribute('aria-describedby',note.id);}
  };
  if(overlay)check(rateOverlay,BROWSER_FPS_OVERLAY_CONTROL,i18n.t('general.fpsOverlay'),'display',190,gpu?31:37);
  if(gpu)check(gpuDrawing,BROWSER_GPU_DRAWING_CONTROL,i18n.t('general.gpuDrawing'),'display',190,45,154,i18n.t('general.gpuDrawing.unavailable'),i18n.t('general.gpuDrawing.unavailableHelp'));
  if(feedback)check(voiceFeedback,BROWSER_VOICE_FEEDBACK_CONTROL,i18n.t('general.voiceFeedback'),'help',8,108,160);
  if(reminders){
   group('backups',i18n.t('general.backups.title'),4,264,170,26);
   check(backupReminders,BROWSER_BACKUP_REMINDERS_CONTROL,i18n.t('general.backupReminders'),'backups',12,274,154);
  }
  // Beside Backups, under the right column: the Display group has no row left.
  if(tags){
   group('nameTags',i18n.t('general.nameTags.title'),182,264,170,26);
   check(nameTags,BROWSER_NAME_TAGS_CONTROL,i18n.t('general.nameTags'),'nameTags',190,274,154);
  }
  // Above Name Tags, under Pet autosave: the right column's one free row.
  if(intro){
   group('intro',i18n.t('general.intro.title'),182,237,170,25);
   check(skipIntro,BROWSER_SKIP_INTRO_CONTROL,i18n.t('general.skipIntro'),'intro',190,247,154);
  }
  if(weather)check(weatherFast,BROWSER_WEATHER_FAST_CONTROL,i18n.t('general.fastWeather'),'weather',190,94);
  if(showLanguage){
   group('language',i18n.t('general.language.title'),4,215,170,46);
   const select=doc.createElement('select');select.className='nd-combo';select.setAttribute('aria-label',i18n.t('general.language.label'));
   for(const locale of BROWSER_LOCALES){const option=doc.createElement('option');option.value=locale;option.textContent=i18n.t('general.language.'+locale);select.appendChild(option);}
   const update=()=>{select.value=language.locale;};update();select.disabled=!policy.allowed(BROWSER_LANGUAGE_CONTROL);
   select.addEventListener('change',()=>{if(policy.allowed(BROWSER_LANGUAGE_CONTROL)&&BROWSER_LOCALES.includes(select.value))language.set(select.value);update();});
   observe(language,language.locale,update);row(select,i18n.t('general.language.label'),'language',12,230,154);
  }
  if(autosave||autosaveInterval){
   // Under Day-Night Effects, where the Pets group was until its boxes moved to Behavior Options.
   group('pet autosave',i18n.t('general.autosave.title'),182,189,170,46);
   const opening=petAutosave.snapshot(),box=autosave?doc.createElement('input'):null,select=autosaveInterval?doc.createElement('select'):null;
   const update=()=>{const value=petAutosave.snapshot();if(box)box.checked=value.enabled;if(select){select.value=String(value.intervalSeconds);select.disabled=!value.enabled||!policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL);}};
   if(box){const label=i18n.t('general.autosave.enabled');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL);box.addEventListener('change',()=>{if(policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL))petAutosave.update({enabled:box.checked});update();});row(box,label,'autosave',190,200,154);}
   if(select){const label=i18n.t('general.autosave.interval');select.className='nd-combo';select.setAttribute('aria-label',label);for(const seconds of BROWSER_PET_AUTOSAVE_INTERVALS){const option=doc.createElement('option');option.value=String(seconds);option.textContent=i18n.t(seconds<60?'general.autosave.seconds':'general.autosave.minutes',{count:seconds<60?seconds:seconds/60});select.appendChild(option);}select.addEventListener('change',()=>{const intervalSeconds=Number(select.value);if(petAutosave.snapshot().enabled&&policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL)&&BROWSER_PET_AUTOSAVE_INTERVALS.includes(intervalSeconds))petAutosave.update({intervalSeconds});update();});row(select,label,'autosave',190,218,154);}
   update();snapshots.push(()=>petAutosave.update(opening));if(petAutosave.subscribe)unsubscribers.push(petAutosave.subscribe(update));
  }
  let finished=false,commitRoomPreference=null;
  if(roomBox||roomButton){
   group('roomDownloads',i18n.t('general.roomDownloads.title'),4,294,348,59);
   const opening=roomDownloads.snapshot().enabled;
   let edited=false,pending=false,failed=false;
   const box=roomBox?doc.createElement('input'):null,button=roomButton?doc.createElement('button'):null;
   const bytes=doc.createElement('span'),status=doc.createElement('span'),number=new Intl.NumberFormat(i18n.locale);
   bytes.dataset.optionsRow='true';status.dataset.optionsRow='true';
   place(bytes,12,324,332,13);place(status,12,338,332,14);node.appendChild(bytes);node.appendChild(status);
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
    row(box,label,'roomDownloads',12,306,177);
    snapshots.push(()=>{if(edited&&roomDownloads.snapshot().enabled!==opening)roomDownloads.setBackground(opening,{preview:true});});
    commitRoomPreference=()=>{if(edited&&box.checked!==opening)roomDownloads.setBackground(box.checked);};
   }
   if(button){
    button.type='button';button.dataset.optionsRow='true';button.textContent=i18n.t('general.roomDownloads.downloadAll');button.setAttribute('aria-label',button.textContent);
    button.style.pointerEvents='auto';place(button,194,306,150,17);node.appendChild(button);controls.push(button);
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
  node.finish=(_result,error,{commandId=null}={})=>{if(finished)return;finished=true;for(const stop of unsubscribers)stop();if(commandId!==1||error){for(const restore of snapshots)restore();}else commitRoomPreference?.();};
  return node;
 };
}
