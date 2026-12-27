import {CUSTOM_BREED_LIMITS,customBreedSha256} from '../../web/petz/custom-breed-file.js';
import {itemTemplates} from './editor-item-templates.js';
import {NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';
import {legacyToyChildren} from '../../web/petz/native-legacy-toy-load-info.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';

// The original game loads these files as programs. Its export path accepts
// exact retail bytes and verified resource edits derived from them. A match
// on the program sections alone would leave the PE headers and overlay free.
// The workspace copies asset descriptors but retains their byte arrays.
const verified=new WeakMap();
function remember(asset,sha256,original=asset.bytes){
 verified.set(asset.bytes,{sha256,kind:asset.kind,name:asset.name,original});
 return asset;
}

const classify=name=>name.endsWith('.clo')?'clothes':name.endsWith('.toy')?'toy':
 name==='Pig.dog'?'pig':name==='Bunny.cat'?'bunny':name.endsWith('.cat')?'cat':'dog';
const stockItems=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>!row.petz4);
const legacyItems=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>row.petz4);
export function standaloneLegacyItem(kind,templateId){
 const row=stockItems.find(item=>item.templateId===templateId);
 const legacy=legacyItems.find(item=>item.templateId===templateId);
 if(!row||!legacy?.key||!('FLH:'+legacy.key.toUpperCase()+'_AWAY' in (legacy.visualHashes??{})))return false;
 return Boolean((row.flags&2)&&(kind==='toy'&&legacyToyChildren.has(templateId)||!row.variantIds?.length));
}
const breeds=Object.fromEntries(NATIVE_PETZ4_BREED_CODE_EVIDENCE.map(row=>[row.sha256,row.name]));
export function legacyTemplates(kind){
 const items=kind==='toy'||kind==='clothes';
 return Object.values(items?itemTemplates:breeds).filter(name=>{
  if(classify(name)!==kind)return false;
  if(!items)return true;
  return standaloneLegacyItem(kind,(kind==='toy'?'Toyz/':'Clothes/')+name);
 }).map(name=>{
  if(!items)return {name,importTool:'import_breed_template'};
  const templateId=(kind==='toy'?'Toyz/':'Clothes/')+name;
  return kind==='toy'
   ?{name,templateId,liveTrial:Boolean(trialToy(templateId)),importTool:'import_item_template'}
   :{name,templateId,importTool:'import_item_template'};
 });
}

function findTemplate(bytes,item){
 if(!(bytes instanceof Uint8Array)||bytes.length<512||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)
  throw Error('Supply a complete Petz 4 template up to 4 MiB.');
 const sha256=customBreedSha256(bytes);
 const name=(item?itemTemplates:breeds)[sha256];
 if(!name)return null;
 const kind=classify(name);
 const templateId=item?(kind==='toy'?'Toyz/':'Clothes/')+name:undefined;
 return remember({kind,name,...(templateId?{templateId}:{}),bytes,petz4:true},sha256);
}

export function importLegacyTemplate(bytes,item){
 const asset=findTemplate(bytes,item);
 if(!asset)throw Error('Use an unmodified original Petz 4 '+(item?'.toy or .clo':'.cat or .dog')+' file.');
 return asset;
}

export function matchLegacyTemplate(bytes,item){
 if(!(bytes instanceof Uint8Array)||bytes.length<512||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)return null;
 return findTemplate(bytes,item);
}

export function verifyLegacyTemplate(asset){
 if(asset?.previewOnly)throw Error('Custom Petz 4 filmstrips are for preview only.');
 const record=verified.get(asset?.bytes);
 if(!record||asset.petz4!==true||record.kind!==asset.kind||record.name!==asset.name||
    record.sha256!==customBreedSha256(asset.bytes))throw Error('Choose a verified Petz 4 template or its staged edit.');
}

// Keep the input for later verification without adding it to the draft
// descriptor. Only a player save needs a separate copy of the original.
export function legacyOriginal(asset){
 return verified.get(asset.bytes)?.original;
}

export function legacyTemplateEdit(source,edited,replay){
 verifyLegacyTemplate(source);
 const item=source.kind==='toy'||source.kind==='clothes';
 if(edited.kind!==source.kind||(!item&&edited.name!==source.name))
  throw Error('Keep the original Petz 4 template identity.');
 const originalBytes=legacyOriginal(source);
 const base=item?importLegacyTemplate(originalBytes,true):source;
 const next={...edited,petz4:true,...(item?{templateId:base.templateId}:{})};
 replay(next,item?originalBytes:source.bytes);
 return remember(next,customBreedSha256(next.bytes),originalBytes);
}
