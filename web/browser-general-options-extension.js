import {BROWSER_PHOTO_FORMATS} from './browser-photo-format-settings.js';
// General Options keeps native controls/procedure and groups browser controls
// in the same client area. Changes preview live; only OK keeps browser settings.
import {createUiAvailability} from './ui-availability.js';
import {BROWSER_LOCALES,createBrowserI18n} from './browser-i18n.js';
import {BROWSER_PET_AUTOSAVE_INTERVALS} from './browser-pet-autosave-settings.js';
export const BROWSER_PHOTO_FORMAT_CONTROL='menu.options.general_options.photo_format';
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
// Fast weather (port addition, owner-approved deviation; on by default): idle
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
// Adoptable pigs and bunnies (port addition, owner-approved deviation; on by
// default from PETZ_PIGS_BUNNIES): Pick a Pet lists Pig and Bunny, they arrive
// able to breed and same-breed pairs can mate (native-pigs-bunnies.js). It is
// read when the game loads (the breed catalog 4bbb70 is built at startup), so a
// change applies on reload. Kept per browser; without a stored choice the
// deployment default (fallback) applies.
export const BROWSER_PIGS_BUNNIES_CONTROL='menu.options.general_options.pigs_bunnies';
export const BROWSER_PIGS_BUNNIES_KEY='petz-port.pigs-bunnies';
export function createBrowserPigsBunniesSetting({storage=null,fallback=true}={}){
 let enabled=fallback!==false;try{const stored=storage?.getItem(BROWSER_PIGS_BUNNIES_KEY);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_PIGS_BUNNIES_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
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
export const BROWSER_NEGLECT_PUT_AWAY_CONTROL='menu.options.general_options.neglect_put_away';
export const BROWSER_NEGLECT_OFFLINE_CONTROL='menu.options.general_options.neglect_offline';
export const BROWSER_NEGLECT_PUT_AWAY_KEY='petz-port.neglect-put-away';
export const BROWSER_NEGLECT_OFFLINE_KEY='petz-port.neglect-offline';
function neglectSetting(key,{storage=null,fallback=false}={}){
 let enabled=fallback===true;try{const stored=storage?.getItem(key);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 const listeners=new Set();
 return Object.freeze({get enabled(){return enabled;},set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(key,String(value));}catch{}for(const listener of listeners)listener(value);},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
export const createBrowserNeglectPutAwaySetting=options=>neglectSetting(BROWSER_NEGLECT_PUT_AWAY_KEY,options);
export const createBrowserNeglectOfflineSetting=options=>neglectSetting(BROWSER_NEGLECT_OFFLINE_KEY,options);
export function browserGeneralOptionsLayout(template){
 const hide=c=>({...c,style:(c.style&~0x10000000)>>>0});
 const positions=new Map([[0x527,[182,64,170,50]],[0x40b,[190,75,154,12]],[0x528,[182,118,170,67]],
  [0x4f8,[190,130,154,12]],[0x4f9,[190,143,154,12]],[0x4fa,[190,157,154,12]],[0x4fb,[190,170,154,12]],
  [0x3fa,[8,147,160,12]],[0x402,[8,160,160,12]],[0x3ff,[8,210,160,12]],[0x400,[8,223,160,12]],
  [0x473,[8,254,28,13]],[1,[130,332,70,15]],[2,[206,332,70,15]],[9,[282,332,70,15]],
  [0x406,[4,34,170,39]]]);
 const groups=new Map([['Supply Case',[4,4,170,26]],['Help',[4,77,170,56]],['Camera Options',[4,137,170,59]],['Startup',[4,200,170,39]],['Warnings and Confirmations',[4,243,170,27]],['Turn All Warnings && Confirmations On',[40,257,128,11]]]);
 return{...template,width:360,height:355,controls:template.controls.map(c=>{
  if(c.id===BROWSER_GENERAL_OPTIONS_LOGO)return{...hide(c),y:363};
  if(BROWSER_GENERAL_OPTIONS_SOUND.includes(c.id)||[0x3f9,0x3fc,0x3fe,0x52f].includes(c.id)||c.id===0xffff&&c.title==='Sound Effects')return hide(c);
  const at=positions.get(c.id)??(c.id===0xffff?groups.get(c.title):null);
  return at?{...c,x:at[0],y:at[1],width:at[2],height:at[3]}:c;
 })};
}
export function createBrowserGeneralOptionsExtension({uiConfiguration={},frameRate=null,rateOverlay=null,voiceFeedback=null,weatherFast=null,pigsBunnies=null,neglectPutAway=null,neglectOffline=null,petAutosave=null,language=null,photoFormat=null,i18n=createBrowserI18n()}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const fps=frameRate&&!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay=rateOverlay&&!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL),feedback=voiceFeedback&&!browserVoiceFeedbackHidden(policy),weather=weatherFast&&!policy.hidden(BROWSER_WEATHER_FAST_CONTROL),pigs=pigsBunnies&&!policy.hidden(BROWSER_PIGS_BUNNIES_CONTROL),putAway=neglectPutAway&&!policy.hidden(BROWSER_NEGLECT_PUT_AWAY_CONTROL),offline=neglectOffline&&!policy.hidden(BROWSER_NEGLECT_OFFLINE_CONTROL);
  const autosave=petAutosave&&!policy.hidden(BROWSER_PET_AUTOSAVE_CONTROL),autosaveInterval=petAutosave&&!policy.hidden(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL);
  const showPhotoFormat=photoFormat&&!policy.hidden(BROWSER_PHOTO_FORMAT_CONTROL);
  const showLanguage=language&&!policy.hidden(BROWSER_LANGUAGE_CONTROL);
  if(!showPhotoFormat&&!showLanguage&&!fps&&!overlay&&!feedback&&!weather&&!pigs&&!putAway&&!offline&&!autosave&&!autosaveInterval)return null;
  const node=doc.createElement('div'),controls=[],snapshots=[],unsubscribers=[];
  node.dataset.portGeneralOptions='true';node.dataset.nativeDialogClient='true';
  Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,x,y,w,h)=>Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box'});
  const group=(key,title,x,y,w,h)=>{const box=doc.createElement('div'),frame=doc.createElement('span'),label=doc.createElement('span');box.className='nd-group';box.dataset.optionsGroup=key;box.setAttribute('role','group');box.setAttribute('aria-label',title);frame.className='nd-frame';label.className='nd-label';label.textContent=title;box.appendChild(frame);box.appendChild(label);place(box,x,y,w,h);node.appendChild(box);};
  if(fps||overlay)group('display',i18n.t('general.display.title'),182,4,170,56);
  if(pigs||putAway||offline)group('pets',i18n.t('general.pets.title'),182,189,170,65);
  const row=(control,labelText,groupName,x,y,w)=>{const label=doc.createElement('label'),span=doc.createElement('span');span.textContent=labelText;label.dataset.optionsGroup=groupName;Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px',pointerEvents:'auto'});place(label,x,y,w,14);label.appendChild(control);label.appendChild(span);node.appendChild(label);controls.push(control);};
  const observe=(service,read,update)=>{snapshots.push(()=>service.set(read));if(service.subscribe)unsubscribers.push(service.subscribe(update));};
  if(fps){
   const select=doc.createElement('select');select.setAttribute('aria-label',i18n.t('general.presentationFps'));select.className='nd-combo';
   for(const n of rates){const option=doc.createElement('option');option.value=String(n);option.textContent=n===20?i18n.t('general.originalRate'):String(n);option.disabled=!policy.allowed(rateCommand(n));select.appendChild(option);}
   const update=()=>{select.value=String(frameRate.fps);};update();select.disabled=!policy.allowed(FPS_CONTROL);
   select.addEventListener('change',()=>{const n=Number(select.value);if(policy.allowed(FPS_CONTROL)&&policy.allowed(rateCommand(n)))frameRate.set(n);update();});
   observe(frameRate,frameRate.fps,update);row(select,i18n.t('general.presentationFps'),'display',190,17,154);
  }
  const check=(service,key,label,groupName,x,y,w=154)=>{
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(key);
   const update=()=>{box.checked=service.enabled;};update();box.addEventListener('change',()=>{if(policy.allowed(key))service.set(box.checked);update();});
   observe(service,service.enabled,update);row(box,label,groupName,x,y,w);
  };
  if(overlay)check(rateOverlay,BROWSER_FPS_OVERLAY_CONTROL,i18n.t('general.fpsOverlay'),'display',190,37);
  if(feedback)check(voiceFeedback,BROWSER_VOICE_FEEDBACK_CONTROL,i18n.t('general.voiceFeedback'),'help',8,108,160);
  if(weather)check(weatherFast,BROWSER_WEATHER_FAST_CONTROL,i18n.t('general.fastWeather'),'weather',190,94);
  if(pigs)check(pigsBunnies,BROWSER_PIGS_BUNNIES_CONTROL,i18n.t('general.adoptablePigsBunnies'),'pets',190,201);
  if(putAway)check(neglectPutAway,BROWSER_NEGLECT_PUT_AWAY_CONTROL,i18n.t('general.neglectPutAway'),'pets',190,219);
  if(offline)check(neglectOffline,BROWSER_NEGLECT_OFFLINE_CONTROL,i18n.t('general.neglectOffline'),'pets',190,237);
  if(showPhotoFormat){
   const select=doc.createElement('select');select.className='nd-combo';select.setAttribute('aria-label',i18n.t('general.camera.format'));
   for(const format of BROWSER_PHOTO_FORMATS){const option=doc.createElement('option');option.value=format;option.textContent=i18n.t('general.camera.'+format);select.appendChild(option);}
   const update=()=>{select.value=photoFormat.format;};update();select.disabled=!policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL);
   select.addEventListener('change',()=>{if(policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL)&&BROWSER_PHOTO_FORMATS.includes(select.value))photoFormat.set(select.value);update();});
   observe(photoFormat,photoFormat.format,update);row(select,i18n.t('general.camera.format'),'camera',8,176,160);
  }
  if(showLanguage){
   group('language',i18n.t('general.language.title'),4,278,170,46);
   const select=doc.createElement('select');select.className='nd-combo';select.setAttribute('aria-label',i18n.t('general.language.label'));
   for(const locale of BROWSER_LOCALES){const option=doc.createElement('option');option.value=locale;option.textContent=i18n.t('general.language.'+locale);select.appendChild(option);}
   const update=()=>{select.value=language.locale;};update();select.disabled=!policy.allowed(BROWSER_LANGUAGE_CONTROL);
   select.addEventListener('change',()=>{if(policy.allowed(BROWSER_LANGUAGE_CONTROL)&&BROWSER_LOCALES.includes(select.value))language.set(select.value);update();});
   observe(language,language.locale,update);row(select,i18n.t('general.language.label'),'language',12,293,154);
  }
  if(autosave||autosaveInterval){
   group('pet autosave',i18n.t('general.autosave.title'),182,278,170,46);
   const opening=petAutosave.snapshot(),box=autosave?doc.createElement('input'):null,select=autosaveInterval?doc.createElement('select'):null;
   const update=()=>{const value=petAutosave.snapshot();if(box)box.checked=value.enabled;if(select){select.value=String(value.intervalSeconds);select.disabled=!value.enabled||!policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL);}};
   if(box){const label=i18n.t('general.autosave.enabled');box.type='checkbox';box.setAttribute('aria-label',label);box.disabled=!policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL);box.addEventListener('change',()=>{if(policy.allowed(BROWSER_PET_AUTOSAVE_CONTROL))petAutosave.update({enabled:box.checked});update();});row(box,label,'autosave',190,289,154);}
   if(select){const label=i18n.t('general.autosave.interval');select.className='nd-combo';select.setAttribute('aria-label',label);for(const seconds of BROWSER_PET_AUTOSAVE_INTERVALS){const option=doc.createElement('option');option.value=String(seconds);option.textContent=i18n.t(seconds<60?'general.autosave.seconds':'general.autosave.minutes',{count:seconds<60?seconds:seconds/60});select.appendChild(option);}select.addEventListener('change',()=>{const intervalSeconds=Number(select.value);if(petAutosave.snapshot().enabled&&policy.allowed(BROWSER_PET_AUTOSAVE_INTERVAL_CONTROL)&&BROWSER_PET_AUTOSAVE_INTERVALS.includes(intervalSeconds))petAutosave.update({intervalSeconds});update();});row(select,label,'autosave',190,307,154);}
   update();snapshots.push(()=>petAutosave.update(opening));if(petAutosave.subscribe)unsubscribers.push(petAutosave.subscribe(update));
  }
  node.focusable=()=>controls.filter(c=>!c.disabled);
  let finished=false;node.finish=(_result,error,{commandId=null}={})=>{if(finished)return;finished=true;for(const stop of unsubscribers)stop();if(commandId!==1||error)for(const restore of snapshots)restore();};
  return node;
 };
}
