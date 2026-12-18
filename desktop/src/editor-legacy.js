import {CUSTOM_BREED_LIMITS,customBreedSha256} from '../../web/petz/custom-breed-file.js';
import {itemTemplates} from './editor-item-templates.js';
import {NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';

// The original game loads these files as programs. Its export path accepts
// exact retail bytes and fixed-size resource edits derived from them. A match
// on the program sections alone would leave the PE headers and overlay free.
// The workspace copies asset descriptors but retains their byte arrays.
const verified=new WeakMap();
function remember(asset,sha256,original=asset.bytes){
 verified.set(asset.bytes,{sha256,kind:asset.kind,name:asset.name,original});
 return asset;
}

const classify=name=>name.endsWith('.clo')?'clothes':name.endsWith('.toy')?'toy':
 name==='Pig.dog'?'pig':name==='Bunny.cat'?'bunny':name.endsWith('.cat')?'cat':'dog';
const breeds=Object.fromEntries(NATIVE_PETZ4_BREED_CODE_EVIDENCE.map(row=>[row.sha256,row.name]));
export function legacyTemplates(kind){
 const items=kind==='toy'||kind==='clothes';
 return Object.values(items?itemTemplates:breeds).filter(name=>classify(name)===kind)
  .map(name=>({name,importTool:items?'import_item_template':'import_breed_template'}));
}

export function importLegacyTemplate(bytes,item){
 if(!(bytes instanceof Uint8Array)||bytes.length<512||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)
  throw Error('Supply a complete Petz 4 template up to 4 MiB.');
 const sha256=customBreedSha256(bytes);
 const name=(item?itemTemplates:breeds)[sha256];
 if(!name)throw Error('Use an unmodified original Petz 4 '+(item?'.toy or .clo':'.cat or .dog')+' file.');
 return remember({kind:classify(name),name,bytes,petz4:true},sha256);
}

export function verifyLegacyTemplate(asset){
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
 if(edited.kind!==source.kind||edited.name!==source.name)throw Error('Keep the original Petz 4 template identity.');
 const next={...edited,petz4:true};
 replay(next,source.bytes);
 return remember(next,customBreedSha256(next.bytes),legacyOriginal(source));
}
