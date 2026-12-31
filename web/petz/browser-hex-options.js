// PetzA-style rendering choices. Keep a missing palette name so disabling its file is reversible.
import {browserHexActorKey,browserHexPetKey,browserHexPetState} from './browser-hex-pets.js';
import {REFRAMED_HEX_DEFAULTS,resolveReframedHex,validReframedHex} from './reframed-hex.js';
import {paletteFileName} from '../shared/browser-palette-file.js';
export const BROWSER_HEX_OPTIONS_KEY='petz-port.hex-options';
const defaults={enablePaletteSwaps:true,defaultPalette:'',unlockPalette:false,tweakEyelidColors:false};
const legacy={...defaults,texturedIrises:false,enableTransparency:false};
function valid(value,shape=defaults,extended=true){
 if(!value)return false;
 const extra=extended&&Object.hasOwn(value,'reframed');
 if(extra&&!validReframedHex(value.reframed))return false;
 if(Object.keys(value).length!==Object.keys(shape).length+Number(extra)||Object.keys(shape).some(key=>typeof value[key]!==typeof shape[key]))return false;
 try{return !value.defaultPalette||paletteFileName(value.defaultPalette+'.bmp')===value.defaultPalette;}catch{return false;}
}
// Global defaults need no record. A personal default can explicitly turn off a shared effect.
function copy(value,global=false){
 const result={...value};
 if(result.reframed){
  const {opacity,...fields}=result.reframed;
  if(global)for(const key of Object.keys(fields))if(fields[key]===REFRAMED_HEX_DEFAULTS[key])delete fields[key];
  if(opacity&&Object.keys(opacity).length)fields.opacity={...opacity};
  if(Object.keys(fields).length)result.reframed=fields;else delete result.reframed;
 }
 return result;
}
export function validPetHexAppearance(value){
 return value&&typeof value==='object'&&!Array.isArray(value)&&!Object.hasOwn(value,'tweakEyelidColors')&&valid({...legacy,...value},legacy);
}
// Carry explicit choices, including shared effects, without exporting any other pet's settings.
// Blank fields still inherit at the destination. A pet palette has precedence over its breed's palette.
export function portablePetHex(snapshot,bytes){
 if(!snapshot?.options)return;
 const key=browserHexPetKey(bytes.subarray(0x320,0x330));
 const personal=key?snapshot.pets?.find(pet=>pet.key===key)?.options:undefined;
 return combinedAppearance(snapshot.options.reframed,personal);
}
function combinedAppearance(shared,personal){
 const value={...personal};
 if(shared){
  const opacity={...shared.opacity,...value.reframed?.opacity};
  value.reframed={...shared,...value.reframed};
  if(Object.keys(opacity).length)value.reframed.opacity=opacity;
 }
 return Object.keys(value).length?copy(value):null;
}
function itemKey(folder,file){
 if(typeof file!=='string'||/[\\/\0]/.test(file)||file.length>255)return null;
 if(folder==='toyz'?/\.toy$/i.test(file):folder==='clothes'&&/\.clo$/i.test(file))return folder+'/'+file.toLowerCase();
 return null;
}
export function createBrowserHexSettings({storage,palettes}){
 // Pet overrides follow a saved identity. Item palettes follow the module file across all copies.
 const options={...defaults},resolved=new Map(),imports=new Map();let overrides=new Map(),items=new Map(),previous=null;
 try{
  const record=JSON.parse(storage?.getItem(BROWSER_HEX_OPTIONS_KEY)??'null');
  const old=record?.version===1&&valid(record.options,legacy,false);
  if(old||record?.version===2&&valid(record.options)){
   if(old){for(const key of Object.keys(defaults))options[key]=record.options[key];}
   else Object.assign(options,copy(record.options,true));
   if(old&&(record.options.texturedIrises||record.options.enableTransparency)){
    previous={texturedIrises:record.options.texturedIrises,enableTransparency:record.options.enableTransparency};
   }
   for(const [id,name] of Object.entries(record.items??{})){
    const added=id.startsWith('addballz/'),key=added?id.slice('addballz/'.length):id;
    if(itemKey(...key.split('/'))===key&&(added||name)&&valid({...defaults,defaultPalette:name}))items.set(id,name);
   }
   for(const [key,source] of Object.entries(record.imports??{})){
    if(/^[0-9a-f]{32}$/.test(key)&&typeof source==='string'&&source.length<=96)imports.set(key,source);
   }
   for(const [id,value] of Object.entries(record.pets??{})){
    if(/^[0-9a-f]{32}$/.test(id)&&validPetHexAppearance(value))overrides.set(id,value);
   }
  }
 }catch{}
 // Resolve once per edit. Toys and other sprites also use the shared ball renderer.
 let ordinary,shared;
 function refresh(){
  ordinary=options.reframed?{...options}:options;
  if(ordinary!==options)delete ordinary.reframed;
  const reframed=resolveReframedHex(options.reframed);
  shared=reframed?{...ordinary,reframed}:ordinary;
  resolved.clear();
 }
 refresh();
 const snapshot=()=>({options:copy(options),palettes:palettes()});
 function save(value,pets,choices=items){
  storage?.setItem(BROWSER_HEX_OPTIONS_KEY,JSON.stringify({version:2,options:value,pets:Object.fromEntries(pets),items:Object.fromEntries(choices),...(imports.size?{imports:Object.fromEntries(imports)}:{})}));
 }
 // A reset must survive reopening an imported file before its first ordinary save.
 // The browser gives a fresh ordinal to a new admission even for byte-identical files.
 const sourceOf=file=>(file.ordinal??file.stat.ctime)+'/'+file.id;
 function importAppearance(key,value,file){
  const source=sourceOf(file);
  if(!key||imports.get(key)===source)return;
  imports.set(key,source);
  overrides.set(key,copy(value));
  resolved.delete(key);
  try{save(options,overrides);}catch(error){console.error(error);}
 }
 function migrateAppearance(files){
  if(imports.size){
   const mounted=new Set(files.map(sourceOf));
   for(const [key,source] of imports)if(!mounted.has(source))imports.delete(key);
  }
  // Convert old global drawing choices once, before adoptions or imports can add new pets.
  if(!previous)return;
  for(const {path,bytes} of files){
   if(!/[\\/]Adopted Petz[\\/][^\\/]+\.pet$/i.test(path))continue;
   const key=browserHexPetKey(bytes.subarray(0x320,0x330));
   if(key)overrides.set(key,{...previous,...overrides.get(key)});
  }
  previous=null;resolved.clear();
  // A full settings store must not prevent startup. The next settings change saves the map again.
  try{save(options,overrides);}catch(error){console.error(error);}
 }
 function apply(value){
  if(!valid(value))throw TypeError('Invalid hex options');
  const next=copy(value,true);
  save(next,overrides);
  delete options.reframed;
  Object.assign(options,next);refresh();
 }
 function petSnapshot(rows){
  const pets=rows.filter(row=>row.hexPetKey).map(({file,hexPetKey:key})=>({name:file,key,options:copy(overrides.get(key))}));
  return {...snapshot(),pets,items:Object.fromEntries(items)};
 }
 function itemApply(folder,file,name,added=false){
  const fileKey=itemKey(folder,file),inherit=added&&name===null;
  if(!fileKey||typeof added!=='boolean')throw TypeError('Invalid item palette');
  if(!inherit&&(!valid({...defaults,defaultPalette:name})||name&&!palettes().includes(name)))throw TypeError('Invalid item palette');
  const next=new Map(items),key=added?'addballz/'+fileKey:fileKey;
  if(inherit||!added&&!name)next.delete(key);else next.set(key,name);
  save(options,overrides,next);
  items=next;
 }
 function petApply(rows,name,value,key){
  if(!key||!rows.some(row=>row.file===name&&row.hexPetKey===key)||!validPetHexAppearance(value))throw TypeError('Invalid pet appearance');
  const next=new Map(overrides),personal=copy(value);
  if(Object.keys(personal).length)next.set(key,personal);else next.delete(key);
  save(options,next);
  overrides=next;
  resolved.delete(key);
 }
 function forFile(bytes){
  return combinedAppearance(options.reframed,overrides.get(browserHexPetKey(bytes.subarray(0x320,0x330))));
 }
 function forPet(actor){
  if(shared!==ordinary&&!browserHexPetState(actor))return ordinary;
  if(!overrides.size)return shared;
  const key=browserHexActorKey(actor),value=overrides.get(key);
  if(!value)return shared;
  if(!resolved.has(key)){
   const {reframed,...appearance}=value;
   const settings={...ordinary,...appearance,petPalette:value.defaultPalette};
   const effects=resolveReframedHex(options.reframed,reframed);
   if(effects)settings.reframed=effects;
   resolved.set(key,settings);
  }
  return resolved.get(key);
 }
 return {options,forPet,forFile,migrateAppearance,importAppearance,petSnapshot,petApply,itemApply,get items(){return items;},service:Object.freeze({snapshot,apply})};
}
