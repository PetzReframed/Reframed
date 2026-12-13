// PetzA-style rendering choices. Keep a missing palette name so disabling its file is reversible.
import {browserHexActorKey} from './browser-hex-pets.js';
import {paletteFileName} from '../shared/browser-palette-file.js';
export const BROWSER_HEX_OPTIONS_KEY='petz-port.hex-options';
const defaults={enablePaletteSwaps:true,defaultPalette:'',unlockPalette:false,texturedIrises:false,enableTransparency:false,tweakEyelidColors:false};
function valid(value){
 if(!value||Object.keys(value).length!==Object.keys(defaults).length||Object.keys(defaults).some(key=>typeof value[key]!==typeof defaults[key]))return false;
 try{return !value.defaultPalette||paletteFileName(value.defaultPalette+'.bmp')===value.defaultPalette;}catch{return false;}
}
// Store appearance by saved identity. A file name can change or be reused by another pet.
function appearance(value){
 return value&&typeof value==='object'&&!Array.isArray(value)&&!Object.hasOwn(value,'tweakEyelidColors')&&valid({...defaults,...value});
}
export function createBrowserHexSettings({storage,palettes}){
 const options={...defaults},resolved=new Map();let overrides=new Map();
 try{
  const record=JSON.parse(storage?.getItem(BROWSER_HEX_OPTIONS_KEY)??'null');
  if(record?.version===1&&valid(record.options)){
   Object.assign(options,record.options);
   for(const [id,value] of Object.entries(record.pets??{})){
    if(/^[0-9a-f]{32}$/.test(id)&&appearance(value))overrides.set(id,value);
   }
  }
 }catch{}
 const snapshot=()=>({options:{...options},palettes:palettes()});
 function save(value,pets){
  storage?.setItem(BROWSER_HEX_OPTIONS_KEY,JSON.stringify({version:1,options:value,pets:Object.fromEntries(pets)}));
 }
 function apply(value){
  if(!valid(value))throw TypeError('Invalid hex options');
  save(value,overrides);
  Object.assign(options,value);resolved.clear();
 }
 function petSnapshot(rows){
  const pets=rows.filter(row=>row.hexPetKey).map(({file,hexPetKey:key})=>({name:file,key,options:{...overrides.get(key)}}));
  return {...snapshot(),pets};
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
 return {options,forPet,petSnapshot,petApply,service:Object.freeze({snapshot,apply})};
}
