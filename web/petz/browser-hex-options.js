// PetzA-style rendering choices. Keep a missing palette name so disabling its file is reversible.
import {browserHexActorKey,browserHexPetKey} from './browser-hex-pets.js';
import {paletteFileName} from '../shared/browser-palette-file.js';
export const BROWSER_HEX_OPTIONS_KEY='petz-port.hex-options';
const defaults={enablePaletteSwaps:true,defaultPalette:'',unlockPalette:false,keepItemSystemColors:false,tweakEyelidColors:false};
const legacy={...defaults,texturedIrises:false,enableTransparency:false};
function valid(value,shape=defaults){
 if(!value||Object.keys(value).length!==Object.keys(shape).length||Object.keys(shape).some(key=>typeof value[key]!==typeof shape[key]))return false;
 try{return !value.defaultPalette||paletteFileName(value.defaultPalette+'.bmp')===value.defaultPalette;}catch{return false;}
}
function validStored(value,shape=defaults){
 return Boolean(value)&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).every(key=>Object.hasOwn(shape,key))&&valid({keepItemSystemColors:false,...value},shape);
}
function appearance(value){
 return value&&typeof value==='object'&&!Array.isArray(value)&&!Object.hasOwn(value,'tweakEyelidColors')&&!Object.hasOwn(value,'keepItemSystemColors')&&valid({...legacy,...value},legacy);
}
function itemKey(folder,file){
 if(typeof file!=='string'||/[\\/\0]/.test(file)||file.length>255)return null;
 if(folder==='toyz'?/\.toy$/i.test(file):folder==='clothes'&&/\.clo$/i.test(file))return folder+'/'+file.toLowerCase();
 return null;
}
export function createBrowserHexSettings({storage,palettes}){
 // Pet overrides follow a saved identity. Item palettes follow the module file across all copies.
 const options={...defaults},resolved=new Map();let overrides=new Map(),items=new Map(),previous=null;
 try{
  const record=JSON.parse(storage?.getItem(BROWSER_HEX_OPTIONS_KEY)??'null');
  const old=record?.version===1&&validStored(record.options,legacy);
  if(old||record?.version===2&&validStored(record.options)){
   for(const key of Object.keys(defaults))if(Object.hasOwn(record.options,key))options[key]=record.options[key];
   if(old&&(record.options.texturedIrises||record.options.enableTransparency)){
    previous={texturedIrises:record.options.texturedIrises,enableTransparency:record.options.enableTransparency};
   }
   for(const [id,name] of Object.entries(record.items??{})){
    if(id.startsWith('system/')){
     const key=id.slice('system/'.length);
     if(itemKey(...key.split('/'))===key&&(name==='true'||name==='false'))items.set(id,name);
     continue;
    }
    const added=id.startsWith('addballz/'),key=added?id.slice('addballz/'.length):id;
    if(itemKey(...key.split('/'))===key&&(added||name)&&valid({...defaults,defaultPalette:name}))items.set(id,name);
   }
   for(const [id,value] of Object.entries(record.pets??{})){
    if(/^[0-9a-f]{32}$/.test(id)&&appearance(value))overrides.set(id,value);
   }
  }
 }catch{}
 const snapshot=()=>({options:{...options},palettes:palettes()});
 function save(value,pets,choices=items){
  storage?.setItem(BROWSER_HEX_OPTIONS_KEY,JSON.stringify({version:2,options:value,pets:Object.fromEntries(pets),items:Object.fromEntries(choices)}));
 }
 // Convert old global drawing choices once, before adoptions or imports can add new pets.
 function migrateAppearance(files){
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
  save(value,overrides);
  Object.assign(options,value);resolved.clear();
 }
 function petSnapshot(rows){
  const pets=rows.filter(row=>row.hexPetKey).map(({file,hexPetKey:key})=>({name:file,key,options:{...overrides.get(key)}}));
  return {...snapshot(),pets,items:Object.fromEntries(items)};
 }
 function itemApply(folder,file,name,added=false){
  const fileKey=itemKey(folder,file);
  if(!fileKey)throw TypeError('Invalid item palette');
  if(added==='system'){
   if(name!==null&&name!=='true'&&name!=='false'&&typeof name!=='boolean')throw TypeError('Invalid item palette');
   const next=new Map(items),key='system/'+fileKey;
   if(name===null)next.delete(key);else next.set(key,String(name));
   save(options,overrides,next);
   items=next;
   return;
  }
  const inherit=added&&name===null;
  if(typeof added!=='boolean')throw TypeError('Invalid item palette');
  if(!inherit&&(!valid({...defaults,defaultPalette:name})||name&&!palettes().includes(name)))throw TypeError('Invalid item palette');
  const next=new Map(items),key=added?'addballz/'+fileKey:fileKey;
  if(inherit||!added&&!name)next.delete(key);else next.set(key,name);
  save(options,overrides,next);
  items=next;
 }
 function petApply(rows,name,value,key){
  if(!key||!rows.some(row=>row.file===name&&row.hexPetKey===key)||!appearance(value))throw TypeError('Invalid pet appearance');
  const next=new Map(overrides);
  if(Object.keys(value).length)next.set(key,{...value});else next.delete(key);
  save(options,next);
  overrides=next;
  resolved.delete(key);
 }
 function forPet(actor){
  if(!overrides.size)return options;
  const key=browserHexActorKey(actor),value=overrides.get(key);
  if(!value)return options;
  if(!resolved.has(key))resolved.set(key,{...options,...value,petPalette:value.defaultPalette});
  return resolved.get(key);
 }
 return {options,forPet,migrateAppearance,petSnapshot,petApply,itemApply,get items(){return items;},service:Object.freeze({snapshot,apply})};
}
