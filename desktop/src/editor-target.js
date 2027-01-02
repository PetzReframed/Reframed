import {verifyLegacyTemplate} from './editor-legacy.js';
import {BROWSER_EXPORT_TARGETS,PETZ4_BREEDS,originalBreedPet,savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readPaletteFile,writePaletteBmp} from '../../web/shared/browser-palette-file.js';
import {createBackupArchiveWriter} from '../../web/shared/browser-file-backup.js';

export const targets=BROWSER_EXPORT_TARGETS;
export const targetNames={reframed:'Reframed',petz5:'Petz 5',petz4:'Petz 4'};
const modules=['cat','dog','pig','bunny','toy','clothes'];
const formats={
 pet:'Adopted Petz (.pet)',texture:'Indexed texture (.bmp)',palette:'256-color palette (.bmp)',
 sound:'Custom voice (.pzsound)',music:'Songz (.wav)',skin:'Case skin (.bmp)',playscene:'Playscene (.env)',
 cat:'Catz (.cat)',dog:'Dogz (.dog)',pig:'Pigz (.pig)',bunny:'Bunnyz (.bunny)',toy:'Toyz (.toy)',clothes:'Clothes (.clo)'
};

// A format can carry a palette name or an indexed BMP even when the target
// game needs additional rendering support. Never assume a patch is installed.
function hexOptions(target){
 const reframed=target==='reframed';
 return {
  compatibility:reframed
   ?'Reframed supports palette swaps, textured irises and color 253 transparency. Only palette swaps start enabled.'
   :target==='petz4'
    ?'The reviewed PetzA fork for English Petz 4.2 supports palette swaps, textured irises and color 253 transparency. Confirm the player uses a compatible build and has enabled them.'
    :'Petz 5 file compatibility does not guarantee custom palettes, textured irises or transparency. Confirm compatible rendering support with the player.',
  ...(reframed?{
   shared:'Options > Hex Options controls palette defaults. Unlock Palette uses petz.bmp. Alternate eyelid gene colors remap 91 to 45 and 30 to 115 globally without changing genes.',
   perPet:'File > File Manager > Petz > select the pet. Enable Palette Swaps uses the named palette unless overridden. Turn on Enable Transparency or Textured Irises for pets that use them.',
   items:'Test toy and clothing palettes with pen_run.itemPalettes. Choose permanent item and Addballz palettes in File Manager.'
  }:{stock:'For an unpatched game use normal palette indices, opaque textures and iris colors. Offer a separate enhanced version if requested.'}),
  modules:target==='petz4'
   ?'Use edit_asset.bitmaps for supported embedded textures. Keep the original dimensions and palette.'
   :'Use inspect_asset before edit_asset. Replace embedded textures with bitmaps or supply loose files through textures to replace existing rows. For breeds check appearances for appendable texture rows.',
  palette:'Inspect the game colors with inspect_palette. Use create_palette to edit individual indices or ramps. Pass its assetId as paletteId to create_texture for RGB matching and to pet_set_traits to link the palette to the pet at both ages. Keep the palette filename and case.',
  texture:'Make an indexed BMP with create_texture using PNG uploadId, raw pixels or rows and colors. Use edit_texture for patches. Inspect each age with pet_inspect. In pet_edit append appearance.textures with the texture assetId, then assign its zero-based index to a ball, marking or attachment. Use the returned pet ID for the next edit.',
  transparency:'For cutouts use a transparent grid symbol or alpha below alphaThreshold. The result is fully clear (253) or opaque. Use mode 0 to preserve color bands or 10–149 to remap one band. Mode 1 is for opaque textures only.',
  eyes:'For solid colors use appearance.irises. To texture an eye, use its pet_inspect eyes.left.iris or eyes.right.iris ball number in changes with field texture. Check each age and the blink separately.',
  trial:'Use pen_run.hexOptions to test enableTransparency, texturedIrises and enablePaletteSwaps, then pen_watch. Check iris textures in live play. The Test Pen uses Reframed and never saves these switches.',
  files:'Use validate_asset then export_bundle for linked assets. Install adds the draft and its required linked assets together. '+(reframed?'In File Manager use Textures for loose BMPs and Palettes for palettes.':'Use Art/Textures for loose textures and Resource/Palettes for palette files.')
 };
}

export function hexSetup(target,assets){
 const palettes=assets.filter(a=>a.kind==='palette').map(a=>a.name);
 const textures=assets.filter(a=>a.kind==='texture');
 if(!palettes.length&&!textures.length)return;
 const keyed=textures.filter(a=>a.transparentIndex===253).map(a=>a.name);
 const guide=hexOptions(target);
 return {palettes,textures:textures.map(a=>a.name),transparentTextures:keyed,
  ...(assets.some(a=>a.kind==='pet')?{trial:{...(palettes.length?{enablePaletteSwaps:true}:{}),...(keyed.length?{enableTransparency:true}:{})}}:{}),
  setup:target==='reframed'?guide.perPet:guide.compatibility,
  files:guide.files};
}

export function profile(target){
 if(!targets.includes(target))throw Error('Choose a game in the editor.');
 const files={...formats},notes=[
  'The Test Pen runs Reframed. Install always requires player confirmation in Reframed. Export uses the selected game.',
  'Templates preserve the original behavior. Editing a toy, garment or breed always creates a new standalone file with its own name and ID and never replaces existing game assets. Use list_asset_templates to find available modules.',
  'Use pet_skeleton for frame 3D coordinates, base BHD diameters, effective sizes and canonical ball names. Use pet_poses and pen_play for the Basic Petz Editor clips. For precise poses, set pose.actorRotation and pose.headRotation in 1/256 turns, pose.eyelids and pose.gaze. Native depthOrder and shading are on by default. Use pen_stage to preview juvenile, adult or saved age without editing the pet. Use pet_views with views, assetIds and contactSheet: true to inspect multiple poses or pets on one labeled PNG grid. Use pet_measure for a 1:1 image and pet_scale with height or percent to resize the pet itself.',
  'Create transparent textures with create_texture. Send a PNG uploadId or supply a pixel grid. Index 253 is the transparency key when enabled. Set alphaThreshold for partial alpha and use mode 0 or 10 to 149.',
  'Use replace: true on pet_edit, pet_set_traits, pet_scale, pet_dress, pet_portrait (with regenerate: true) and edit_texture, or replaceAssetId on create_texture, create_palette and create_sound_pack to update a staged draft in place while keeping its assetId and any pet links intact.',
  'Use pen_sound during an active pen_run pet trial to trigger a sound row or vocal alert live, or pass a staged sound/music assetId to audition a clip and inspect PCM WAV diagnostics.',
  'New pets created with pet_create automatically receive the editor Options "Your Name" and creation date (defaulting to today) reported in editor_target.petDefaults, and both can be overridden on pet_create or pet_edit.',
  'Use validate_asset to check linked files and export_bundle to include them. Only the player can approve installation.',
 ];
 if(target!=='reframed'){
  files.sound='ZIP containing the sound list and WAV files. Extract into the game folder.';
  files.palette='Palette BMP for a compatible palette utility';
  notes.push('Custom palettes need a compatible utility. Transparent index 253 requires compatible texture settings or a patch.');
  files.pig='Dogz (*.dog)';
  files.bunny='Catz (*.cat)';
 }
 if(target==='petz4'){
  files.wallpaper='Playpen wallpaper (Resource/Wallpaper/*.bmp)';
  for(const kind of ['playscene','skin'])delete files[kind];
  notes.push('Use list_asset_templates to check standalone-capable original Petz 4 filenames. Upload a matching unmodified original .toy or .clo with upload_chunk and import_item_template (or Open File), then edit with edit_filmstrip or edit_asset to create a new standalone item with its own itemName and itemId that never replaces the original file. Open preview-only custom drafts (including Petz 5 SPR items) can be read by assetId with inspect_toy_sprites, inspect_filmstrip and inspect_asset to extract or convert artwork onto a verified Petz 4 template. Use pen_run with the toy draft as assetId to see the game render, and pen_place for still frames.');
  notes.push('To edit a breed, upload an unmodified original Petz 4 .cat or .dog with upload_chunk and use import_breed_template. Verified breed appearance replacements are export only.');
  notes[1]='Only compatible pets can be exported. Unsupported breeds, clothing and litters are refused. Petz 5 modules, Case skins and playscenes cannot be used in Petz 4.';
 }
 notes.push('For toys and clothing, use inspect_item_adjectives and edit_item_adjectives to match the design. Use save_draft for each finished asset to keep it in File Manager. Raw item exports omit adjective overrides.');
 notes.push('Use the MCP work folder reported by editor_target (workFolder and exportFolder): list_work_files lists files in the work and exports folders, stage_work_file stages a work file into an uploadId without base64 transfer (or pass workFile directly to import_asset, import_appearance, create_texture, edit_texture, create_sound_pack, import_breed_template or import_item_template), write_work_file writes work files, and export_bundle / export_asset save exported ZIP bundles and files directly into exportFolder.');
 notes.push('Pass sessionId on session tools to target a specific workbench session, use list_sessions and switch_session to inspect or change sessions, or use move_drafts to move active drafts or Recycle Bin items into another session. If the active session changes in the editor between calls without sessionId, the editor stops and reports both sessions before making changes.');
 return {target,game:targetNames[target],files,notes,hexOptions:hexOptions(target),limits:{drafts:32,draftBytes:32*1024*1024,chunkBytes:384*1024,uploadBytes:16*1024*1024,textureSide:256,transparentIndex:253}};
}

export function checkKind(target,kind){
 if(!Object.hasOwn(profile(target).files,kind))throw Error('Cannot make '+kind+' for '+targetNames[target]+'. Use editor_target to check supported formats.');
}

export function forTarget(tools,target){
 const {game,files}=profile(target);
 const result=tools.filter(tool=>target==='petz4'
  ?!['import_appearance','edit_toy_sprites','inspect_skin','create_skin','create_playscene','inspect_playscene'].includes(tool.name)
  :!['import_breed_template','import_item_template','create_wallpaper'].includes(tool.name));
 return result.map(tool=>{
  if(tool.name==='editor_target')return {...tool,description:'Selected game is '+game+'. Call first for the active session, petDefaults (Your Name and creation date), MCP workFolder and exportFolder paths, formats, limits and hexOptions. Learn how to create and apply palettes, transparent textures and iris textures for this game. The player selects the target before starting MCP.'};
  if(target==='petz4'&&tool.name==='list_asset_templates')return {...tool,description:'List supported original Petz 4 file names. Supply a matching unmodified file through upload_chunk and the listed import tool. Editing a Petz 4 toy or garment always creates a new standalone file with its own name and ID.'};
  if(target==='petz4'&&tool.name==='inspect_toy_sprites'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.templateId;
   copy.inputSchema.required=[...new Set([...copy.inputSchema.required,'assetId'])];
   copy.description='Read SPR sprite resources, sequences and frame pixels from an open preview draft (such as a Petz 5 or Reframed custom toy or garment) by assetId, for inspection or conversion onto a verified Petz 4 template.';
   return copy;
  }
  if(target==='petz4'&&['inspect_filmstrip','edit_filmstrip'].includes(tool.name)){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.templateId;
   delete copy.inputSchema.properties.kind;
   copy.inputSchema.required.unshift('assetId');
   copy.description=tool.name==='inspect_filmstrip'
    ?'Inspect filmstrip resources and frame indices of an open Petz 4 item or preview draft by assetId. Index 253 is transparent.'
    :'Stage a new standalone Petz 4 toy or garment from a verified Petz 4 item draft by assetId. Always creates a new file with its own itemName and unused itemId rather than replacing the original item. Supply colors, a single frame with pixels (and optional x,y,width,height), or frames to replace and resize up to 512 frames across one or more filmstrips in one call. Index 253 is transparent.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='edit_item_adjectives'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.templateId;
   copy.inputSchema.required=[...new Set([...copy.inputSchema.required,'assetId'])];
   return copy;
  }
  if(target==='petz4'&&tool.name==='pet_create'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.breedAssetId;
   copy.inputSchema.required=[...new Set([...copy.inputSchema.required,'breed'])];
   copy.description='Generate a compatible pet from a pet_breeds index. Applies the editor Options Your Name and creation date (default today) unless overridden. Petz 4 replacements can be exported separately.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='pet_outfit'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.clothesId;
   copy.description='List the clothing worn by a pet draft. Optionally pass a Petz 4 stock garment templateId (for example Clothes/Pink Bow.clo) to check its Petz 4 slots and CLZ resource name.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='pet_dress'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.clothesId;
   copy.inputSchema.properties.slot.enum=copy.inputSchema.properties.slot.enum.filter(slot=>slot!=='Pant_Long');
   copy.description='Stage a copy wearing a Petz 4 stock garment templateId, remove one slot with remove: true and slot, or strip all worn clothing with clearAll: true. Pass replace: true to update this pet draft in place.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='inspect_voice_template'){
   const copy=structuredClone(tool);
   copy.inputSchema.properties.kind.enum=copy.inputSchema.properties.kind.enum.filter(k=>Object.hasOwn(files,k));
   copy.description='Find the action order for a Petz 4 breed template, verified Petz 4 breed draft (assetId), or staged Petz 4 pet (petAssetId). Set grouped: true to return every action row grouped by semantic category and unique filename in one call, or filter by category or search.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='pen_run'){
   const copy=structuredClone(tool);
   delete copy.inputSchema.properties.toyTemplateId;
   delete copy.inputSchema.properties.itemPalettes;
   copy.description='Pass a compatible toy draft as assetId to play with the toy by itself and get a game PNG. Or pass a pet as assetId and optionally a toy draft as toyId. Use pen_watch for later frames. Linked palettes, voices and textures follow the pet. Use hexOptions for temporary display switches. The Test Pen uses Reframed behavior and never executes uploaded programs.';
   return copy;
  }
  if(target==='petz4'&&tool.name==='import_asset')return {...tool,description:'Stage a checked pet, palette, texture, voice or song. Supply data, uploadId or workFile. Use kind toy with a .toy filename for a read-only preview and pen_run trial. Only pets have an embedded filename.',
   inputSchema:{...tool.inputSchema,properties:{...tool.inputSchema.properties,kind:{type:'string',enum:tool.inputSchema.properties.kind.enum.filter(k=>Object.hasOwn(files,k))}}}};
  if(target==='petz4'&&tool.name==='pen_place')return {...tool,description:'Arrange staged drafts in the Reframed still preview. Use pen_run for the in-game toy. For Petz 4 filmstrips supply resource and frame from inspect_filmstrip, without sequence.'};
  const kind=tool.inputSchema.properties?.kind;
  if(!kind?.enum)return tool;
  const copy=structuredClone(tool);
  copy.inputSchema.properties.kind.enum=kind.enum.filter(k=>Object.hasOwn(files,k));
  if(target==='petz4'&&['inspect_asset','edit_asset','extract_bitmap'].includes(tool.name)){
   for(const key of ['templateId','textures','breedName','breedId','breedDisplayName','appearance'])delete copy.inputSchema.properties[key];
   copy.inputSchema.required=[...new Set([...copy.inputSchema.required,'assetId'])];
   copy.description={
    inspect_asset:'Inspect definitions, embedded bitmaps and identity of a verified Petz 4 template or open preview draft. Use inspect_filmstrip or inspect_toy_sprites for animation frames.',
    edit_asset:'Change colors, numeric appearance fields or same-sized indexed bitmaps of a verified Petz 4 template. Toys and garments always create a new standalone item (with optional non-stock itemName and unused itemId); breeds keep their original name and identity and can set breedPicture. Use edit_filmstrip for animation pixels and frame bounds. Use pen_run to try a toy before export.',
    extract_bitmap:'Copy a bitmap from a verified Petz 4 template into a texture.'
   }[tool.name];
  }
  return copy;
 });
}

export function breedsForTarget(breeds,target){
 if(target!=='petz4')return breeds;
 return breeds.filter(({name,kind})=>PETZ4_BREEDS[kind==='dog'||kind==='pig'?'dogz':'catz'].includes(name.toLowerCase()));
}

export function petOutput(bytes,target){
 if(target==='reframed')return {bytes,lost:[]};
 const original=originalBreedPet(bytes);
 if(!original)throw Error('This pet needs a valid stock Pigz or Bunnyz breed to export to an original game.');
 if(original!==bytes)readLocalSavedPet(original);
 return target==='petz4'?savedPetForPetz4(original):{bytes:original,lost:[]};
}

export function retailVoiceEntries(asset){
 const clips=readBrowserPetSoundFolder(asset.bytes),list=clips.list;
 if(!list)throw Error('A retail voice needs a sound list.');
 const directory=asset.name.replace(/\.(?:pzsound|voice\.zip|voice\.json)$/i,'');
 const root='Resource/'+(list.path.startsWith('\\ptzfiles\\dog\\')?'Dogz':'Catz')+'/'+directory;
 const names=new Map(clips.map(clip=>[clip.name.toLowerCase(),clip.name]));
 const rows=list.rows.map(row=>{
  const name=names.get(row.split('\\').pop().toLowerCase());
  if(!name)throw Error('Missing recording for '+row+'.');
  return name;
 });
 const body=['Sounds root path='+root.replaceAll('/','\\'),...rows,''].join('\r\n');
 return [...clips,{name:list.name,bytes:new TextEncoder().encode(body)}].map(row=>({name:root+'/'+row.name,bytes:row.bytes}));
}

async function voiceFiles(asset){
 const writer=createBackupArchiveWriter();
 for(const {name,bytes} of retailVoiceEntries(asset))writer.add(name,{bytes});
 return {name:asset.name.replace(/\.(?:pzsound|voice\.zip|voice\.json)$/i,'')+'.zip',bytes:new Uint8Array(await new Blob(writer.finish()).arrayBuffer())};
}

export async function targetFile(asset,target){
 checkKind(target,asset.kind);
 if(asset.previewOnly)throw Error('Custom items are for preview only.');
 const output={name:asset.name,bytes:asset.bytes};
 if(asset.adjectives)output.lost=['itemAdjectives'];
 if(asset.petz4||target==='petz4'&&modules.includes(asset.kind)){
  if(target!=='petz4')throw Error('Switch to Petz 4 to export this template.');
  verifyLegacyTemplate(asset);
  return output;
 }
 if(asset.kind==='pet')return {...output,...petOutput(asset.bytes,target)};
 if(target!=='reframed'){
  if(asset.kind==='palette'&&/\.palette\.json$/i.test(asset.name))return {name:asset.name.replace(/\.palette\.json$/i,'.bmp'),bytes:writePaletteBmp(readPaletteFile(asset.bytes))};
  if(asset.kind==='sound')return voiceFiles(asset);
  const hosted=PETZ_HOSTED_SPECIES.find(row=>row.animal===asset.kind);
  if(hosted)output.name=asset.name.slice(0,asset.name.lastIndexOf('.'))+'.'+hosted.engine;
 }
 return output;
}
