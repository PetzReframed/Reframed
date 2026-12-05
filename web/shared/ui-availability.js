// Deployment restrictions only add to the native game's own availability rules.
import {BROWSER_PET_LIMIT_MAXIMUM,BROWSER_PET_LIMIT_DEFAULT_CAP} from './browser-pet-limit-setting.js';
export const menuControlKey=(parent,text)=>parent+'.'+text.split('\t')[0].replace(/&/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function createUiAvailability(config={}){
 const sets=['hidden','disabled'].map(name=>{const rows=config[name]??(name==='hidden'?['menu.help.how_to_order','intro.how_to_order']:[]);if(!Array.isArray(rows)||rows.some(x=>typeof x!=='string'))throw Error('Invalid UI availability configuration.');return new Set(rows);});
 if(config.desktopBuild===true){sets[0].add('menu.help.startup_screens');sets[0].add('command.20022');}
 if(config.desktopScreenSaver===false){sets[0].add('command.20001');sets[0].add('command.20012');}
 // The Carrying Case keeps its original Web rows grayed out, including for command dispatch.
 sets[1].add('command.11020');
 sets[1].add('command.11022');
 const matches=(set,key)=>{for(let p=key;p;p=p.includes('.')?p.slice(0,p.lastIndexOf('.')):'')if(set.has(p))return true;return false;};
 // hiddenNow(key): a rule the running game decides (Local Files' switched-off playscenes, native-content-switch.js), asked with the exact key.
 const live=typeof config.hiddenNow==='function'?config.hiddenNow:null,hidden=key=>matches(sets[0],key)||live!==null&&live(key)===true,allowed=key=>!hidden(key)&&!matches(sets[1],key);
 function apply(element,key,{hidden:runtimeHidden=false,disabled:runtimeDisabled=false}={}){element.dataset.uiControl=key;element.hidden=runtimeHidden||hidden(key);element.disabled=runtimeDisabled||!allowed(key);}
 return Object.freeze({hidden,allowed,apply});
}
export async function loadUiConfiguration(fetchImpl=globalThis.fetch){
 const response=await fetchImpl('/api/runtime-config',{cache:'no-store'});if(!response.ok)throw Error('Cannot load deployment settings.');
 const config=await response.json();createUiAvailability(config);if(config.skipPregame!==undefined&&typeof config.skipPregame!=='boolean')throw Error('Invalid pre-game skip setting.');if(config.introAlways!==undefined&&typeof config.introAlways!=='boolean')throw Error('Invalid always show Intro setting.');if(config.frameInterpolation!==undefined&&!['pose','translation','off'].includes(config.frameInterpolation))throw Error('Invalid frame interpolation setting.');if(config.fps!==undefined&&![20,40,60].includes(config.fps))throw Error('Invalid frame rate setting.');if(config.pigsBunnies!==undefined&&typeof config.pigsBunnies!=='boolean')throw Error('Invalid pigs and bunnies setting.');for(const key of ['preventOfflineNeglect','preventPutAwayNeglect'])if(config[key]!==undefined&&typeof config[key]!=='boolean')throw Error('Invalid away neglect setting.');if(config.catsEatMice!==undefined&&typeof config.catsEatMice!=='boolean')throw Error('Invalid cats eat mice setting.');if(config.catsEatFish!==undefined&&typeof config.catsEatFish!=='boolean')throw Error('Invalid cats eat fish setting.');if(config.growWhileAway!==undefined&&typeof config.growWhileAway!=='boolean')throw Error('Invalid grow while away setting.');if(config.nameTags!==undefined&&typeof config.nameTags!=='boolean')throw Error('Invalid name tags setting.');if(config.oddballzMaxCreatures!==undefined&&!(Number.isInteger(config.oddballzMaxCreatures)&&config.oddballzMaxCreatures>=1&&config.oddballzMaxCreatures<=(config.desktopStorage===true?100:80)))throw Error('Invalid Oddballz creatures setting.');const cap=config.maxPetsCap===undefined?BROWSER_PET_LIMIT_DEFAULT_CAP:config.maxPetsCap;if(!(Number.isInteger(cap)&&cap>=2&&cap<=BROWSER_PET_LIMIT_MAXIMUM)||config.maxPets!==undefined&&!(Number.isInteger(config.maxPets)&&config.maxPets>=2&&config.maxPets<=cap))throw Error('Invalid most pets out setting.');for(const [key,most] of [['localFilesMaxMb',4096],['localFilesMaxFiles',10000]])if(config[key]!==undefined&&!(Number.isInteger(config[key])&&config[key]>=16&&config[key]<=most))throw Error('Invalid local files limit setting.');if(config.maxHosts!==undefined&&![1,2].includes(config.maxHosts))throw Error('Invalid most hosts at once setting.');if(config.hostsWithManyPets!==undefined&&typeof config.hostsWithManyPets!=='boolean')throw Error('Invalid hosts with many pets setting.');if(config.assetDelivery!==undefined&&!['all','shadow','rooms'].includes(config.assetDelivery))throw Error('Invalid asset delivery setting.');if(config.assetBackground!==undefined&&typeof config.assetBackground!=='boolean')throw Error('Invalid asset background setting.');return config;
}

export function guardUiCommands(dispatch,menus,config={}){
 const policy=createUiAvailability(config);
 return(hwnd,message,wParam,lParam)=>{
  if(message===0x111&&!menus.allowsCommand(hwnd,wParam&65535))return 0;
  if(message===0x112){const key={0xf020:'window.minimize',0xf030:'window.maximize',0xf120:'window.maximize',0xf060:'window.close'}[wParam&0xfff0];if(key&&!policy.allowed(key))return 0;}
  return dispatch(hwnd,message,wParam,lParam);
 };
}
