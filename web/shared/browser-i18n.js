import english from '../content/ui-en.json' with {type:'json'};
// Browser-shell presentation only. Never translate command/policy keys, native
// resource identifiers, saved bytes, filenames or user-authored Help/Intro text.
export const BROWSER_LOCALES=Object.freeze(['en']);
const own=(value,key)=>Object.hasOwn(value,key),plural=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const fields=text=>Array.from(text.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g),m=>m[1]).sort().join(',');
export function createBrowserI18n({locale='en',messages={}}={}){
 if(typeof locale!=='string'||!messages||typeof messages!=='object'||Array.isArray(messages))throw TypeError('Invalid browser language configuration.');
 // Only English is shipped. Unsupported preferences use English, not a pretend translation.
 const resolved=BROWSER_LOCALES.includes(locale)?locale:'en',catalog={...english};
 for(const [key,value]of Object.entries(messages)){
  if(!own(english,key))throw Error('Unknown browser message: '+key);
  const original=english[key];
  if(plural(original)){
   if(!plural(value)||Object.keys(value).sort().join(',')!=='one,other')throw TypeError('Invalid plural browser message: '+key);
   for(const form of ['one','other'])if(typeof value[form]!=='string'||fields(value[form])!==fields(original[form]))throw TypeError('Invalid message placeholders: '+key);
   catalog[key]=Object.freeze({...value});
  }else{if(typeof value!=='string'||fields(value)!==fields(original))throw TypeError('Invalid message placeholders: '+key);catalog[key]=value;}
 }
 function t(key,values={}){
  if(!own(catalog,key))throw Error('Unknown browser message: '+key);
  let text=catalog[key];
  if(plural(text)){if(!Number.isInteger(values.count)||values.count<0)throw TypeError('Message requires nonnegative integer count: '+key);text=text[values.count===1?'one':'other'];}
  return text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(_,name)=>{if(!own(values,name))throw Error('Missing message parameter '+name+': '+key);return String(values[name]);});
 }
 const list=items=>items.length>1?t('list.last',{items:items.slice(0,-1).join(t('list.separator')),last:items.at(-1)}):items[0]??'';
 return Object.freeze({locale:resolved,t,list});
}
