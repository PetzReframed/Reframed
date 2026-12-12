// PetzA-style rendering choices. Keep a missing palette name so disabling its file is reversible.
import {paletteFileName} from '../shared/browser-palette-file.js';
export const BROWSER_HEX_OPTIONS_KEY='petz-port.hex-options';
const defaults={enablePaletteSwaps:true,defaultPalette:'',unlockPalette:false,texturedIrises:false,enableTransparency:false,tweakEyelidColors:false};
function valid(value){
 if(!value||Object.keys(value).length!==Object.keys(defaults).length||Object.keys(defaults).some(key=>typeof value[key]!==typeof defaults[key]))return false;
 try{return !value.defaultPalette||paletteFileName(value.defaultPalette+'.bmp')===value.defaultPalette;}catch{return false;}
}
export function createBrowserHexSettings({storage,palettes}){
 const options={...defaults};
 try{const record=JSON.parse(storage?.getItem(BROWSER_HEX_OPTIONS_KEY)??'null');if(record?.version===1&&valid(record.options))Object.assign(options,record.options);}catch{}
 const snapshot=()=>({options:{...options},palettes:palettes()});
 function apply(value){
  if(!valid(value))throw TypeError('Invalid hex options');
  storage?.setItem(BROWSER_HEX_OPTIONS_KEY,JSON.stringify({version:1,options:value}));
  Object.assign(options,value);
 }
 return {options,service:Object.freeze({snapshot,apply})};
}
