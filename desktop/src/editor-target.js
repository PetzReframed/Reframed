import {verifyLegacyBreed} from './editor-legacy.js';
import {BROWSER_EXPORT_TARGETS,PETZ4_BREEDS,savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {createBackupArchiveWriter} from '../../web/shared/browser-file-backup.js';
import {PET_HEADER_BYTES} from '../../web/petz/pet-save.js';

export const targets=BROWSER_EXPORT_TARGETS;
export const targetNames={reframed:'Reframed',petz5:'Petz 5',petz4:'Petz 4'};
const modules=['cat','dog','pig','bunny','toy','clothes'];
const formats={
 pet:'Adopted Petz (.pet)',texture:'Indexed texture (.bmp)',palette:'256-color palette (.bmp)',
 sound:'Custom voice (.pzsound)',music:'Songz (.wav)',skin:'Case skin (.bmp)',playscene:'Playscene (.env)',
 cat:'Catz (.cat)',dog:'Dogz (.dog)',pig:'Pigz (.pig)',bunny:'Bunnyz (.bunny)',toy:'Toyz (.toy)',clothes:'Clothes (.clo)'
};

export function profile(target){
 if(!targets.includes(target))throw Error('Choose a game in the editor.');
 const files={...formats},notes=[
  'The Test Pen runs Reframed. Install always requires player confirmation in Reframed. Export uses the selected game.',
  'Templates preserve the original behavior. Use list_asset_templates to find available modules.',
 ];
 if(target!=='reframed'){
  files.sound='ZIP containing the sound list and WAV files. Extract into the game folder.';
  files.palette='Palette BMP for a compatible palette utility';
  notes.push('Custom palettes need a compatible utility. Transparent index 253 requires compatible texture settings or a patch.');
  files.pig='Dogz/Pig.dog';
  files.bunny='Catz/Bunny.cat';
 }
 if(target==='petz4'){
  for(const kind of ['toy','clothes','playscene','skin'])delete files[kind];
  notes.push('To edit a breed, upload an unmodified original Petz 4 .cat or .dog with upload_chunk and use import_breed_template. Verified appearance replacements are export only.');
  notes[1]='Only compatible pets can be exported. Unsupported breeds, clothing and litters are refused. Petz 5 modules, Case skins and playscenes cannot be used in Petz 4.';
 }
 return {target,game:targetNames[target],files,notes,limits:{drafts:32,draftBytes:32*1024*1024,chunkBytes:384*1024}};
}

export function checkKind(target,kind){
 if(!Object.hasOwn(profile(target).files,kind))throw Error('Cannot make '+kind+' for '+targetNames[target]+'. Use editor_target to check supported formats.');
}

export function forTarget(tools,target){
 const {game,files}=profile(target);
 const result=tools.filter(tool=>target==='petz4'
  ?!['list_asset_templates','pet_dress','pet_outfit','inspect_toy_sprites','edit_toy_sprites','inspect_skin','create_skin','create_playscene','inspect_playscene'].includes(tool.name)
  :tool.name!=='import_breed_template');
 return result.map(tool=>{
  if(tool.name==='editor_target')return {...tool,description:'Selected game is '+game+'. Call first for formats, limits and compatibility. The player selects the target before starting MCP.'};
  const kind=tool.inputSchema.properties?.kind;
  if(!kind?.enum)return tool;
  const copy=structuredClone(tool);
  copy.inputSchema.properties.kind.enum=kind.enum.filter(k=>Object.hasOwn(files,k));
  if(target==='petz4'&&['inspect_asset','edit_asset','extract_bitmap'].includes(tool.name)){
   for(const key of ['templateId','textures','breedName','breedId'])delete copy.inputSchema.properties[key];
   copy.inputSchema.required=[...new Set([...copy.inputSchema.required,'assetId'])];
   copy.description={
    inspect_asset:'Inspect definitions and embedded bitmaps of a verified Petz 4 breed draft.',
    edit_asset:'Change colors, numeric appearance fields or same-sized indexed bitmaps of a verified Petz 4 breed. Keep its filename and breed identity. Export only.',
    extract_bitmap:'Copy a bitmap from a verified Petz 4 breed draft into a texture.'
   }[tool.name];
  }
  return copy;
 });
}

export function breedsForTarget(breeds,target){
 if(target!=='petz4')return breeds;
 return breeds.filter(({name,kind})=>PETZ4_BREEDS[kind==='dog'||kind==='pig'?'dogz':'catz'].includes(name.toLowerCase()));
}

// The two hosted species use stock breed modules under different paths in
// Reframed. Only their exact original files can move back to the retail paths.
function retailPet(bytes){
 const path=String.fromCharCode(...bytes.subarray(0x202,0x306)).split('\0')[0].toLowerCase();
 if(!/^\\resource\\(?:pigz|bunnyz)\\/.test(path))return bytes;
 const species=PETZ_HOSTED_SPECIES.find(row=>row.path.slice(7).toLowerCase()===path);
 if(!species)throw Error('This pet needs a custom Pigz or Bunnyz breed available only in Reframed.');
 const copy=bytes.slice(),header=new DataView(copy.buffer);
 copy.fill(0,0x202,0x306);
 copy.set(new TextEncoder().encode(species.originalPath.slice(7)),0x202);
 header.setUint16(0x31c,0,true);
 header.setUint16(0x31c,copy.subarray(0,PET_HEADER_BYTES).reduce((n,b)=>n+b,0)&65535,true);
 readLocalSavedPet(copy);
 return copy;
}

export function petOutput(bytes,target){
 if(target==='reframed')return {bytes,lost:[]};
 const original=retailPet(bytes);
 return target==='petz4'?savedPetForPetz4(original):{bytes:original,lost:[]};
}

async function voiceFiles(asset){
 const clips=readBrowserPetSoundFolder(asset.bytes),list=clips.list;
 if(!list)throw Error('A retail voice needs a sound list.');
 const directory=asset.name.slice(0,-8),writer=createBackupArchiveWriter();
 const root='Resource/'+(list.path.startsWith('\\ptzfiles\\dog\\')?'Dogz':'Catz')+'/'+directory;
 const names=new Map(clips.map(clip=>[clip.name.toLowerCase(),clip.name]));
 const rows=list.rows.map(row=>{
  const name=names.get(row.split('\\').pop().toLowerCase());
  if(!name)throw Error('Missing recording for '+row+'.');
  return name;
 });
 const body=['Sounds root path='+root.replaceAll('/','\\'),...rows,''].join('\r\n');
 for(const row of [...clips,{name:list.name,bytes:new TextEncoder().encode(body)}])writer.add(root+'/'+row.name,{bytes:row.bytes});
 return {name:directory+'.zip',bytes:new Uint8Array(await new Blob(writer.finish()).arrayBuffer())};
}

export async function targetFile(asset,target){
 checkKind(target,asset.kind);
 const output={name:asset.name,bytes:asset.bytes};
 if(asset.petz4||target==='petz4'&&modules.includes(asset.kind)){
  if(target!=='petz4')throw Error('Switch to Petz 4 to export this template.');
  verifyLegacyBreed(asset);
  return output;
 }
 if(asset.kind==='pet')return {...output,...petOutput(asset.bytes,target)};
 if(target!=='reframed'){
  if(asset.kind==='sound')return voiceFiles(asset);
  const hosted=PETZ_HOSTED_SPECIES.find(row=>row.animal===asset.kind);
  if(hosted)output.name=hosted.original;
 }
 return output;
}
