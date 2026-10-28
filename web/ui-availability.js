// Deployment restrictions only add to the native game's own availability rules.
export const menuControlKey=(parent,text)=>parent+'.'+text.split('\t')[0].replace(/&/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function createUiAvailability(config={}){
 const sets=['hidden','disabled'].map(name=>{const rows=config[name]??[];if(!Array.isArray(rows)||rows.some(x=>typeof x!=='string'))throw Error('Invalid UI availability configuration.');return new Set(rows);});
 const matches=(set,key)=>{for(let p=key;p;p=p.includes('.')?p.slice(0,p.lastIndexOf('.')):'')if(set.has(p))return true;return false;};
 const hidden=key=>matches(sets[0],key),allowed=key=>!hidden(key)&&!matches(sets[1],key);
 function apply(element,key,{hidden:runtimeHidden=false,disabled:runtimeDisabled=false}={}){element.dataset.uiControl=key;element.hidden=runtimeHidden||hidden(key);element.disabled=runtimeDisabled||!allowed(key);}
 return Object.freeze({hidden,allowed,apply});
}
export async function loadUiConfiguration(fetchImpl=globalThis.fetch){
 const response=await fetchImpl('/api/runtime-config',{cache:'no-store'});if(!response.ok)throw Error('Cannot load deployment settings.');
 const config=await response.json();createUiAvailability(config);if(config.skipPregame!==undefined&&typeof config.skipPregame!=='boolean')throw Error('Invalid pre-game skip setting.');if(config.frameInterpolation!==undefined&&!['pose','translation','off'].includes(config.frameInterpolation))throw Error('Invalid frame interpolation setting.');if(config.fps!==undefined&&![20,40,60].includes(config.fps))throw Error('Invalid frame rate setting.');if(config.introWelcome!=null&&typeof config.introWelcome!=='string')throw Error('Invalid Welcome page text.');return config;
}
// Port addition: intro-welcome.txt (served as introWelcome) replaces the
// Welcome page's feature texts. Blank lines separate paragraphs, and the lines
// of one paragraph join with a space. A missing or blank file keeps the
// original texts (null).
export function introWelcomeParagraphs(text){
 if(typeof text!=='string')return null;
 const rows=text.replace(/\r\n?/g,'\n').split(/\n[ \t]*\n/).map(p=>p.split('\n').map(line=>line.trim()).filter(Boolean).join(' ')).filter(Boolean);
 return rows.length?rows:null;
}

export function guardUiCommands(dispatch,menus,config={}){
 const policy=createUiAvailability(config);
 return(hwnd,message,wParam,lParam)=>{
  if(message===0x111&&!menus.allowsCommand(hwnd,wParam&65535))return 0;
  if(message===0x112){const key={0xf020:'window.minimize',0xf030:'window.maximize',0xf120:'window.maximize',0xf060:'window.close'}[wParam&0xfff0];if(key&&!policy.allowed(key))return 0;}
  return dispatch(hwnd,message,wParam,lParam);
 };
}
