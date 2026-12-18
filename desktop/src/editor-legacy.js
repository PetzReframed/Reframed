import {CUSTOM_BREED_LIMITS,customBreedSha256} from '../../web/petz/custom-breed-file.js';
import {NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';

// The original game loads these files as programs. Its export path accepts
// exact retail bytes and fixed-size resource edits derived from them. A match
// on the program sections alone would leave the PE headers and overlay free.
// The workspace copies asset descriptors but retains their byte arrays.
const verified=new WeakMap();
function remember(asset,sha256){
 verified.set(asset.bytes,{sha256,kind:asset.kind,name:asset.name});
 return asset;
}

export function importLegacyBreed(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<512||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)
  throw Error('Supply a complete Petz 4 breed module up to 4 MiB.');
 const sha256=customBreedSha256(bytes);
 const source=NATIVE_PETZ4_BREED_CODE_EVIDENCE.find(row=>row.sha256===sha256);
 if(!source)throw Error('Use an unmodified original Petz 4 .cat or .dog file.');
 const {name}=source;
 const kind=name==='Pig.dog'?'pig':name==='Bunny.cat'?'bunny':name.endsWith('.cat')?'cat':'dog';
 return remember({kind,name,bytes,petz4:true},sha256);
}

export function verifyLegacyBreed(asset){
 const record=verified.get(asset?.bytes);
 if(!record||asset.petz4!==true||record.kind!==asset.kind||record.name!==asset.name||
    record.sha256!==customBreedSha256(asset.bytes))throw Error('Choose a verified Petz 4 breed template or its staged edit.');
}

export function legacyBreedEdit(source,edited,replay){
 verifyLegacyBreed(source);
 if(edited.kind!==source.kind||edited.name!==source.name)throw Error('Keep the original Petz 4 breed identity.');
 const next={...edited,petz4:true};
 replay(next,source.bytes);
 return remember(next,customBreedSha256(next.bytes));
}
