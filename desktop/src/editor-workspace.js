import {checkNewItemIdentity,createAssetTools,ensureNewItemDraft,inspectAsset,itemDetails,renderAsset,changedResources,reopenLegacyAsset,standaloneItemTemplate,verifyStandaloneLegacyItem} from './editor-assets.js';
import {createTraitTools} from './editor-traits.js';
import {createOutfitTools} from './editor-outfit.js';
import {createPetTools,localTodayDate} from './editor-pets.js';
import {checkPose,poseFields} from './editor-pose.js';
import {playClip} from './editor-playback.js';
import {legacyOriginal,matchLegacyTemplate,verifyLegacyTemplate} from './editor-legacy.js';
import {checkLocalFile,editorFileCategory,identifyLocalFile,loadLocalBreedTools,localFileFolder,localFileName,localFileNeedsBreedTools,LOCAL_FILE_FOLDERS,LOCAL_FILE_KINDS} from '../../web/petz/browser-local-files-types.js';
import {CUSTOM_BREED_LIMITS,CustomBreedError,inspectCustomBreedFile,isReframedBreedBytes,readBreedModule,readItemModule} from '../../web/petz/custom-breed-file.js';
import {readSavedPetSections} from '../../web/petz/browser-export-target.js';
import {inspectLnzFields} from '../../web/petz/editor/lnz-fields.js';
import {decodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {createSoundTools,wavDiagnostics} from './editor-sounds.js';
import {createExtraTools,isExtraKind,inspectExtra,renderExtra} from './editor-extras.js';
import {breedsForTarget,checkKind,forTarget,hexSetup,petOutput,profile,retailVoiceEntries,targetFile,targets} from './editor-target.js';
import {appearanceDraft,bundle,createTransfers,inspectReframedBreedName,openBreedPreview,openItemPreview,openReframedBreedPreview,openReframedItemPreview,petDraft,previewToy,transferTools} from './editor-transfer.js';
import {petPictures,portraitTools} from './editor-portrait.js';
import {assetHash,folders} from './editor-install.js';
import {inspectItemFile,isReframedItemBytes,ItemFileError,checkedItemAdjectives,itemAdjectiveFields,itemAdjectiveRange} from '../../web/petz/browser-item-file.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {copyTrialHexOptions} from '../../web/petz/browser-asset-trial-files.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {isReframedPetSaveBytes} from '../../web/petz/reframed-pet-save.js';
import {compileReframedPlaysceneToEnv,isReframedPlaysceneBytes} from '../../web/petz/reframed-playscene-format.js';
import {isReframedVoiceBytes} from '../../web/petz/reframed-voice-format.js';
import {isReframedPaletteJsonBytes,paletteFileName,readPaletteFile} from '../../web/shared/browser-palette-file.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const assetId={type:'string',pattern:'^draft-[0-9]+$'};
const recycleId={type:'string',minLength:1,maxLength:64};
const sessionId={type:'string',minLength:1,maxLength:64};
const targetSessionId={...sessionId,description:'Optional workbench session ID from editor_target or list_sessions. Targets that session (switching to it if needed) instead of relying on whichever session is open in the UI.'};
const sessionTitle={type:'string',minLength:1,maxLength:80};
const globalTools=new Set(['pet_breeds','list_asset_templates','list_work_files']);
const untargetedTools=new Set([...globalTools,'editor_target','list_sessions','create_session','switch_session','rename_session','delete_session']);
const paletteChoice={anyOf:[assetId,{const:'original'}]};
const tool=(name,description,properties={},required=[])=>({
 name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
});
const itemSelector={assetId,kind:{type:'string',enum:['toy','clothes']},templateId:{type:'string',maxLength:128}};
const adjectives={type:'object',minProperties:1,additionalProperties:false,
 properties:Object.fromEntries(Object.keys(itemAdjectiveFields).map(key=>[key,integer(...itemAdjectiveRange(key))]))};
const draftFolders=['breeds',...LOCAL_FILE_FOLDERS.filter(f=>f.accepts||f.editorKind).map(f=>f.id)];
const trialStage={type:'string',enum:['juvenile','adult','saved']};
const petPlacement={assetId,...poseFields,stage:{type:'string',enum:['adult','juvenile']},x:integer(0,640),y:integer(0,400),size:integer(32,320),
 animation:integer(0,65535),frame:integer(0,65535),eyeClosure:integer(0,100),yaw:integer(-360,360),pitch:integer(-360,360),roll:integer(-360,360),
 paletteId:assetId,textureId:assetId,textureIndex:integer(0,255)};
const penTools=[
 tool('inspect_item_adjectives','Read Reframed default game traits and staged overrides. Choose assetId or a stock templateId and kind. Random values show their range or choices. A missing default is unknown.',itemSelector),
 tool('edit_item_adjectives','Stage a new toy or garment copy with game traits matching the artwork. Always creates a new standalone item on Reframed and Petz 5 rather than replacing an existing game item. Choose assetId or a stock templateId and kind, and optionally supply itemName (file stem) and an unused itemId. Supply adjectives such as {"color":5,"material":9} for blue rubber. Omitted fields keep their values. Use save_draft to keep these in File Manager. Raw .toy and .clo exports omit overrides.',{...itemSelector,itemName:{type:'string',minLength:1,maxLength:128},itemId:integer(1,65534),adjectives},['adjectives']),
 tool('save_draft','Save a copy with linked files and return its exact savedName and File Manager location. To save a linked breed separately under Breeds, use the breedAssetId from the pet as assetId. This does not install or export it.',{assetId},['assetId']),
 tool('list_drafts','List open drafts and their positions. Use folder breeds for all breeds or catz, dogz, pigz or bunnyz for one species. A pet with a linked breed includes breedAssetId. Installed files and private saves are excluded.',{folder:{type:'string',enum:draftFolders}}),
 tool('validate_asset','Check the draft and linked files for the selected game. Returns the main file size, format and SHA-256.',{assetId},['assetId']),
 tool('pen_place','Place or move a still preview in a 640 by 400 test pen. For a live toy use pen_run with its assetId. x,y are bottom center. For a pet choose a pose, optional palette or texture and texture slot. Rotate pets in degrees with yaw (turn), pitch (tip) and roll (spin). Preview blinks with eyeClosure from 0 (open) to 100 (closed), default 20. For a toy or clothing sprite, supply resource and sequence from inspect_toy_sprites to select a frame within that sequence. For filmstrips pass resource from inspect_filmstrip and frame without a sequence. Breed icons are static. Returns the resulting PNG with a transparent background by default or the chosen Test Pen background.',{
  resource:{type:'string',minLength:1,maxLength:128},sequence:{type:'string',minLength:1,maxLength:128},
  ...petPlacement
 },['assetId']),
 tool('pen_stage','Preview a pet as a child (juvenile), adult or at its saved age (saved). Keeps the pose, rotation and clip playback. Ends a live trial and returns the new Test Pen position and PNG. The draft is unchanged.',{
  assetId,stage:trialStage
 },['assetId','stage']),
 tool('pen_play','Play any nonempty numbered clip from pet_poses in the Test Pen at 15 fps. Starts on frame 0 and loops by default. Choose speed 0 to hold a frame, 0.5, 1 or 2 to play. Set loop false to stop on the last frame. Returns the first PNG and playback position. Pass pose for native body and head turns in 1/256 turns, gaze and separate eyelids. Use pen_view for current frames and pen_end to stop. Use pet_measure to check actual game dimensions.',{
  ...petPlacement,speed:{type:'number',enum:[0,0.5,1,2]},loop:{type:'boolean'}
 },['assetId','animation']),
 tool('pen_run','Pass a toy draft as assetId to play with it alone and get a PNG from the game renderer. Or pass a pet draft as assetId and optionally a toy marked liveTrial. Use toyId for an edited draft or toyTemplateId to try a stock toy with a palette. Drag seeds out to plant them anywhere in the pen. The trial uses the pet’s selected preview age unless stage overrides it. The trial ends after five minutes. Linked breeds, textures, clothing, palettes and voices are included automatically. Pass one palette and one voice to try them without changing settings. Other supportIds may include cat, dog, texture, pig, bunny or already-worn clothing drafts. In itemPalettes use a selected toy or worn clothing templateId. Pass paletteId for the item and optionally addballzId for its extra balls. Each takes a palette draft ID or "original". Omitted extra balls follow the item. Use hexOptions to try transparency, textured irises and pet palette swaps. Explicit false overrides automatic choices. These settings apply only to the trial. Use pen_watch to view the trial and pen_end to remove the live drafts.',{
  assetId,stage:trialStage,lockInput:{type:'boolean',description:'Block player pointer input in the live Test Pen until Unlock Pen or the trial ends. Off by default.'},
  hexOptions:{type:'object',additionalProperties:false,description:'Temporary Reframed rendering options for this trial only.',
   properties:{enableTransparency:{type:'boolean',description:'Leave palette index 253 transparent.'},
    texturedIrises:{type:'boolean',description:'Apply the iris ball texture behind the eyelid.'},
    enablePaletteSwaps:{type:'boolean',description:'Allow pet palette swaps. Item palettes are independent.'}}},
  toyId:assetId,toyTemplateId:{type:'string',maxLength:128},itemPalettes:{type:'array',maxItems:18,items:{type:'object',additionalProperties:false,
   properties:{templateId:{type:'string',maxLength:128},paletteId:paletteChoice,addballzId:paletteChoice},
   required:['templateId'],anyOf:[{required:['paletteId']},{required:['addballzId']}]}
  },supportIds:{type:'array',items:assetId,maxItems:16,uniqueItems:true}
 },['assetId']),
 tool('pen_watch','Get the current tick and a 640 by 400 PNG from the latest game frame, even in a background tab. Uses a transparent background by default or the chosen Test Pen background. Use zoom 0 to fit the visible subjects, 1 for the full room (default), or 2 to 32 to follow them at fixed magnification. For a fixed center with zoom 2 to 32 supply x,y from the full image.',{
  zoom:integer(0,32),x:integer(0,639),y:integer(0,399)
 }),
 tool('pen_sound','Trigger a sound on the live pet in pen_run or audition a staged sound pack or song draft. During an active pen_run pet trial (omit assetId), pass row (0 to 1023, optional volume 0 to 100 and pan -100 to 100) to play that sound row directly, or event (1 to 57) to trigger a native vocal alert. For a staged sound or music draft, pass its assetId (and optional clip filename or zero-based row for sound packs) to audition it and inspect PCM WAV diagnostics.',{
  assetId,
  clip:{type:'string',minLength:1,maxLength:128,description:'Recording filename inside a staged sound pack (requires assetId).'},
  row:integer(0,1023),
  event:integer(1,57),
  volume:integer(0,100),
  pan:integer(-100,100)
 }),
 tool('pen_end','Stop clip playback on the current frame or end a live pet and toy trial. Keep the Test Pen open.'),
 tool('pen_view','See the test pen as a PNG and list its contents. Only the test area is captured.'),
 tool('pen_clear','Take one draft or every draft out of the pen. Keep their files.',{assetId}),
 tool('discard_draft','Move one or more unlinked staged copies to this session’s Recycle Bin. Pass assetId for one draft or assetIds for multiple drafts (dependents selected together are discarded in order). Files kept by the player are unaffected.',{assetId,assetIds:{type:'array',items:assetId,minItems:1,maxItems:32,uniqueItems:true}}),
 tool('list_recycle_bin','List discarded drafts in the current session’s Recycle Bin. Restore copies with restore_draft or remove them permanently with delete_recycled_draft.'),
 tool('restore_draft','Restore one or more discarded drafts and their linked files from the current session’s Recycle Bin into the open workbench with fresh draft IDs.',{recycleId,recycleIds:{type:'array',items:recycleId,minItems:1,maxItems:32,uniqueItems:true}}),
 tool('delete_recycled_draft','Permanently delete discarded drafts from the current session’s Recycle Bin. Pass recycleId, recycleIds, or all: true to empty the bin.',{recycleId,recycleIds:{type:'array',items:recycleId,minItems:1,maxItems:512,uniqueItems:true},all:{type:'boolean'}}),
 tool('list_sessions','List saved workbench sessions (newest first) with draft counts, target game and which session is active.'),
 tool('create_session','Save the current session, create a new empty session for the current target game and switch the workbench to it.',{title:sessionTitle}),
 tool('switch_session','Save the current session and switch the workbench and its Recycle Bin to another saved session. Sessions with a different target game require stopping MCP and switching in the editor.',{sessionId},['sessionId']),
 tool('rename_session','Rename the current session or a specified saved session.',{title:sessionTitle,sessionId},['title']),
 tool('delete_session','Permanently delete a saved session and its per-session Recycle Bin. Deleting the active session switches to another saved session or creates a fresh empty one.',{sessionId},['sessionId']),
 tool('move_drafts','Move one or more open drafts (carrying copies of any linked files they need) or discarded Recycle Bin items from this session into another saved session or a newly created session. Pass assetId or assetIds for active drafts, or recycleId or recycleIds for Recycle Bin items. Choose an existing destination with toSessionId or create one with newSessionTitle. Set switchTo: true to switch the workbench to the destination session afterward.',{
  assetId,
  assetIds:{type:'array',items:assetId,minItems:1,maxItems:32,uniqueItems:true},
  recycleId,
  recycleIds:{type:'array',items:recycleId,minItems:1,maxItems:512,uniqueItems:true},
  toSessionId:sessionId,
  newSessionTitle:sessionTitle,
  switchTo:{type:'boolean'}
 }),
 tool('request_install','Select a verified draft for player review. Only the player can click Install, which installs the draft and any required linked files together. No files are written by this call.',{assetId},['assetId'])
];
const text=value=>({type:'text',text:JSON.stringify(value)});
const describe=({assetId,kind,name,bytes,templateId,transparentIndex,liveTrial,adjectives})=>({assetId,kind,name,size:bytes.length,templateId,transparentIndex,liveTrial,adjectives});

async function itemDefaults(asset){
 const {kind,name}=asset,container=asset.templateId??(kind==='toy'?'Toyz/':'Clothes/')+name;
 let rows;
 if(kind==='clothes'){
  const {NATIVE_GARMENT_MODULES}=await import('../../web/petz/native-garment-factory.js');
  const garment=NATIVE_GARMENT_MODULES.find(row=>row.container===container);
  if(garment){
   const {garmentAdjectiveRows}=await import('../../web/petz/native-garment-sprite.js');
   rows=garmentAdjectiveRows(garment.six,garment.seven);
  }
 }else{
  const {ballAdjectiveRows}=await import('../../web/petz/native-adoption-ball-initialization.js');
  const {starterAdjectiveRows}=await import('../../web/petz/native-adoption-starter-toy-initialization.js');
  rows=ballAdjectiveRows(container)??starterAdjectiveRows(container);
 }
 if(!rows)return null;
 const names={2:'category',6:'color',7:'material',8:'weight'};
 return Object.fromEntries(rows.map(([index,value,count])=>[names[index]??index,
  count?{min:value,max:value+count-1}:Array.isArray(value)?{choices:value}:value]));
}

// A readable Case picture alone does not identify a playable toy.
function registerDraft(drafts,item){
 if(item.kind==='toy'){
  let template=item.templateId;
  if(!template){
   try{template=inspectItemFile(item.name,item.bytes,true).templateId;}
   catch(error){if(!(error instanceof ItemFileError))throw error;}
  }
  item.liveTrial=!!trialToy(template);
  if(item.previewOnly&&item.liveTrial)item.templateId=template;
 }
 drafts.set(item.assetId,item);
}
const idle=new AbortController().signal;
const abortIfClosed=signal=>{if(signal.aborted)throw Error('The editor session ended.');};

const limits=profile('reframed').limits;
const breedKinds=['cat','dog','pig','bunny'];
const itemKinds=['toy','clothes'];
const moduleKind=kind=>breedKinds.includes(kind)||itemKinds.includes(kind);
// Petz 4 uses Pig.dog and Bunny.cat. Several folders accept the same BMP.
function openTypes(target,folder){
 const types={'.pet':'pet','.bmp':'texture','.toyz':'toy'};
 for(const kind of Object.keys(profile(target).files)){
  if(target==='petz4'&&(kind==='pig'||kind==='bunny'))continue;
  const extension=kind==='wallpaper'?'.bmp':LOCAL_FILE_KINDS[kind]?.extension;
  if(extension&&(extension!=='.bmp'||folder===kind||folder===editorFileCategory(kind)))types[extension]=kind;
 }
 if(target!=='petz4')types['.png']='skin';
 return types;
}
function draftSize(items){
 const files=new Set();
 for(const item of items){
  files.add(item.bytes);
  if(item.petz4&&!item.previewOnly)files.add(legacyOriginal(item));
 }
 let bytes=0;
 for(const file of files)bytes+=file.length;
 return bytes;
}

// Reopen saved data through the same readers as new uploads. In particular,
// never trust a persisted template ID or a flag claiming a verified program.
async function reopen({kind,name,bytes,legacyOriginal,adjectives},target,templates){
 checkKind(target,kind);
 if(typeof name!=='string'||!name)throw Error('Invalid saved draft name.');
 const asset={kind,name,bytes};
 if(kind==='pet'){
  petOutput(bytes,target);
  return petDraft(bytes);
 }
 if(moduleKind(kind)){
  if(target==='petz4')return reopenLegacyAsset({kind,name,bytes,legacyOriginal});
  return appearanceDraft({...templates,target},name,bytes,adjectives);
 }
 if(kind==='sound'){
  checkLocalFile('sounds',name,bytes);
  if(target!=='reframed')retailVoiceEntries(asset);
 }else if(isExtraKind(kind)){
  if(kind==='wallpaper'&&localFileName(name,'texture')!==name)throw Error('Invalid wallpaper filename.');
  inspectExtra(asset);
 }else{
  inspectAsset(asset);
  if(kind==='texture'&&bytes[28]===8&&indexedBitmap(bytes).indices.includes(253))asset.transparentIndex=253;
 }
 return asset;
}

function checkTextureNames(files){
 const textures=files.filter(file=>file.kind==='texture');
 if(new Set(textures.map(file=>file.name.toLowerCase())).size<textures.length)
  throw Error('Each linked texture revision must have a distinct filename.');
}

export function createWorkspace({application,templates,pen,trial,change,saveDraft,recycle,recycleBin,sessions,workFolder=null,petDefaults=null,auditionSound=null,onPenAction,fail}){
 const drafts=new Map(),positions=new Map(),transfers=createTransfers(),discarding=new Set();
 const centeredPet={x:320,y:352,size:234};
 let target='reframed';
 let serial=0;
 let sessionEpoch=0;
 let mcpSessionId=null;
 function get(id,kind){
  const asset=drafts.get(id);
  if(!asset||kind&&asset.kind!==kind)throw Error('Choose an existing '+(kind??'asset')+' draft.');
  return asset;
 }
 function copySize(copy){
  return copy.assets.reduce((sum,item)=>sum+item.bytes.length+(item.legacyOriginal?.length??0),0);
 }
 function drop(id){
  const item=get(id),epoch=sessionEpoch;
  const users=[...drafts.values()].filter(draft=>supportFor(draft).includes(item));
  if(users.length)throw Error('Still linked to '+users.map(draft=>draft.name+' ('+draft.assetId+')').join(', ')+'. Discard those drafts first.');
  function remove(){
   if(sessionEpoch!==epoch)return;
   drafts.delete(id);
   clear(id);
   for(const [other,position] of positions)if(position.paletteId===id||position.textureId===id)clear(other);
   change('removed',id);
  }
  if(!recycle)return remove();
  if(discarding.has(id))throw Error('This draft is already moving to the Recycle Bin.');
  const copy=snapshot(id,true);
  const size=copySize(copy);
  discarding.add(id);
  return Promise.resolve().then(()=>recycle({name:item.name,kind:item.kind,size},copy))
   .then(remove).finally(()=>discarding.delete(id));
 }
 async function dropMany(ids){
  if(!Array.isArray(ids)||!ids.length)throw Error('Choose at least one draft.');
  const unique=[...new Set(ids)];
  const selected=new Set(unique.map(id=>get(id)));
  for(const item of selected){
   if(discarding.has(item.assetId))throw Error('This draft is already moving to the Recycle Bin.');
  }
  const blockers=[];
  for(const draft of drafts.values()){
   if(selected.has(draft))continue;
   if(supportFor(draft).some(dep=>selected.has(dep)))blockers.push(draft);
  }
  if(blockers.length)throw Error('Still linked to '+blockers.map(draft=>draft.name+' ('+draft.assetId+')').join(', ')+'. Discard those drafts first.');
  const remaining=new Set(selected),ordered=[];
  while(remaining.size){
   const batch=[...remaining].filter(item=>![...remaining].some(other=>other!==item&&supportFor(other).includes(item)));
   if(!batch.length)throw Error('Could not determine discard order for linked drafts.');
   for(const item of batch){ordered.push(item);remaining.delete(item);}
  }
  for(const item of ordered)await drop(item.assetId);
  return ordered.map(item=>item.assetId);
 }
 function supportFor(asset,ids=[],toy){
  const support=new Set([...ids,...Object.values(asset.clothingDrafts??{})]);
  if(asset.breedDraft)support.add(asset.breedDraft);
  if(asset.paletteDraft&&!ids.some(id=>get(id).kind==='palette'))support.add(asset.paletteDraft);
  if(asset.soundDraft&&!ids.some(id=>get(id).kind==='sound'))support.add(asset.soundDraft);
  for(const draft of [asset,toy,...[...support].map(id=>get(id))]){
   if(draft?.paletteDraft&&!ids.some(id=>get(id).kind==='palette'))support.add(draft.paletteDraft);
   for(const id of Object.values(draft?.textureDrafts??{}))support.add(id);
  }
  const files=[...support].map(id=>get(id));
  checkTextureNames(files);
  return files;
 }
 function canonicalVoicePath(value){
  return String(value).trim().replaceAll('/','\\').replace(/^\\?/,'\\').toLowerCase()
   .replace(/^\\resource\\(cat|dog)z(?=\\|$)/,'\\ptzfiles\\$1');
 }
 function findUniqueDraft(predicate){
  let found=null;
  for(const candidate of drafts.values()){
   if(candidate.previewOnly||discarding.has(candidate.assetId)||!predicate(candidate))continue;
   if(found&&found!==candidate)return null;
   found=candidate;
  }
  return found;
 }
 function inferredRefsFor(asset){
  const extra=[];
  if(!asset||asset.previewOnly)return extra;
  if(asset.kind==='pet'){
   let pet;
   try{pet=inspectPetAppearance(asset.bytes);}catch{return extra;}
   if(!asset.breedDraft){
    const breed=findUniqueDraft(d=>!d.petz4&&breedKinds.includes(d.kind)&&(()=>{
     try{
      const info=inspectCustomBreedFile(d.name,d.bytes);
      return info.species===pet.species&&info.breedName.toLowerCase()===pet.breedName.toLowerCase();
     }catch{return false;}
    })());
    if(breed)extra.push(breed);
   }
   let rawPalette=null,rawVoice=null;
   const texNames=new Set();
   for(const stage of ['adult','juvenile']){
    const {offset,byteLength}=pet.appearance[stage];
    const lnz=inspectLnzFields(asset.bytes.subarray(offset,offset+byteLength));
    for(const row of lnz.sections.get('texture list')??[]){
     const file=row.text.split(/\s+/)[0]?.split(/[\\/]/).pop();
     if(file)texNames.add(file.toLowerCase());
    }
    if(stage==='adult')rawPalette=lnz.sections.get('palette')?.[0]?.text?.trim()??null;
    rawVoice??=lnz.sections.get('sounds')?.[0]?.text?.trim()??null;
   }
   if(!asset.paletteDraft&&rawPalette){
    const pal=findUniqueDraft(d=>d.kind==='palette'&&paletteFileName(d.name).toLowerCase()===rawPalette.toLowerCase());
    if(pal)extra.push(pal);
   }
   if(!asset.soundDraft&&rawVoice){
    const wanted=canonicalVoicePath(rawVoice);
    const snd=findUniqueDraft(d=>{
     if(d.kind!=='sound')return false;
     try{return readBrowserPetSoundFolder(d.bytes).list?.path===wanted;}catch{return false;}
    });
    if(snd)extra.push(snd);
   }
   try{
    const {slots:[start]}=readSavedPetSections(asset.bytes),view=new DataView(asset.bytes.buffer,asset.bytes.byteOffset,asset.bytes.length);
    const linkedClothes=new Set(Object.values(asset.clothingDrafts??{}).map(id=>drafts.get(id)?.name?.toLowerCase()).filter(Boolean));
    for(let i=1;i<18;i++){
     const at=start+196*i,path=asset.bytes.subarray(at+4,at+68),end=path.indexOf(0);
     if(end<=0||!asset.bytes[at+68]||view.getInt32(at,true)!==i)continue;
     const file=String.fromCharCode(...path.subarray(0,end)).split(/[\\/]/).pop();
     if(!file||linkedClothes.has(file.toLowerCase()))continue;
     const clo=findUniqueDraft(d=>!d.petz4&&d.kind==='clothes'&&d.name.toLowerCase()===file.toLowerCase());
     if(clo)extra.push(clo);
    }
   }catch{}
   const linkedTexNames=new Set(Object.values(asset.textureDrafts??{}).map(id=>drafts.get(id)?.name?.toLowerCase()).filter(Boolean));
   for(const lower of texNames){
    if(linkedTexNames.has(lower))continue;
    const tex=findUniqueDraft(d=>d.kind==='texture'&&d.name.toLowerCase()===lower);
    if(tex)extra.push(tex);
   }
  }else if(!asset.petz4&&moduleKind(asset.kind)){
   try{
    const resources=readBreedModule(asset.bytes).resources;
    const embedded=new Set(resources.filter(r=>r.type==='BMP').map(r=>r.name.toUpperCase()+'.BMP'));
    const linkedTexNames=new Set(Object.values(asset.textureDrafts??{}).map(id=>drafts.get(id)?.name?.toLowerCase()).filter(Boolean));
    for(const row of resources){
     if(row.type!=='LNZ'&&row.type!=='CLZ')continue;
     const text=decodeLnzText(asset.bytes.subarray(row.offset,row.offset+row.size));
     for(const match of text.matchAll(/^\s*(?:[^\s]*[\\/])?([a-z0-9_-]+\.bmp)[ \t]+[-+]?\d+(?=\s|$)/gim)){
      const file=match[1];
      if(embedded.has(file.toUpperCase())||linkedTexNames.has(file.toLowerCase()))continue;
      const tex=findUniqueDraft(d=>d.kind==='texture'&&d.name.toLowerCase()===file.toLowerCase());
      if(tex)extra.push(tex);
     }
     if(breedKinds.includes(asset.kind)){
      const lnz=inspectLnzFields(asset.bytes.subarray(row.offset,row.offset+row.size));
      const palName=lnz.sections.get('palette')?.[0]?.text?.trim();
      if(palName){
       const pal=findUniqueDraft(d=>d.kind==='palette'&&paletteFileName(d.name).toLowerCase()===palName.toLowerCase());
       if(pal)extra.push(pal);
      }
     }
    }
   }catch{}
  }
  return extra;
 }
 function requiredSupportFor(items){
  const roots=Array.isArray(items)?items:[items];
  const rootSet=new Set(roots),collected=new Set(),queue=[...roots];
  while(queue.length){
   const current=queue.shift();
   for(const dep of [...supportFor(current),...inferredRefsFor(current)]){
    if(!rootSet.has(dep)&&!collected.has(dep)){
     collected.add(dep);
     queue.push(dep);
    }
   }
  }
  const files=[...collected];
  checkTextureNames(files);
  return files;
 }
 let playback,revision=0;
 function stopPlayback(id){
  revision++;
  if(playback&&(id===undefined||id===playback.position.assetId)){
   playback.stop();
   playback=null;
  }
 }
 function clear(id){
  stopPlayback(id);
  pet.clearPreview(id);
  if(id===undefined)positions.clear();
  else positions.delete(id);
  pen.clear(id);
 }
 function stage(asset){
  if(!(asset.bytes instanceof Uint8Array)||!asset.bytes.length)throw Error('No asset data.');
  checkKind(target,asset.kind);
  // A linked file may have been discarded while an asynchronous edit was running.
  if(supportFor(asset).some(file=>discarding.has(file.assetId)))throw Error('A linked draft is moving to the Recycle Bin.');
  if(asset.kind==='pet')petOutput(asset.bytes,target);
  if(drafts.size>=limits.drafts||draftSize([...drafts.values(),asset])>limits.draftBytes)throw Error('Draft storage is full. Discard an unused draft.');
  const item={...asset,assetId:'draft-'+(++serial)};
  registerDraft(drafts,item);
  change('added',item.assetId);
  return describe(item);
 }
 function replaceDraft(id,asset){
  const existing=get(id);
  if(!(asset.bytes instanceof Uint8Array)||!asset.bytes.length)throw Error('No asset data.');
  if(existing.previewOnly)throw Error('Custom preview drafts cannot be replaced in place.');
  if(discarding.has(id))throw Error('This draft is moving to the Recycle Bin.');
  if(asset.kind!==existing.kind)throw Error('In-place replacement must keep the same asset kind.');
  checkKind(target,asset.kind);
  if(supportFor(asset).some(file=>discarding.has(file.assetId)))throw Error('A linked draft is moving to the Recycle Bin.');
  if(asset.kind==='pet')petOutput(asset.bytes,target);
  const users=[...drafts.values()].filter(draft=>draft!==existing&&supportFor(draft).includes(existing));
  if(users.length){
   const names=users.map(d=>d.assetId).join(', ');
   if(asset.kind==='texture'){
    if(asset.name.slice(0,-4).toUpperCase()!==existing.name.slice(0,-4).toUpperCase())
     throw Error('Cannot rename texture '+existing.name+' while linked to '+names+'. Keep the same filename or stage a new draft.');
   }else if(asset.kind==='palette'){
    if(paletteFileName(asset.name).toLowerCase()!==paletteFileName(existing.name).toLowerCase())
     throw Error('Cannot rename palette '+existing.name+' while linked to '+names+'. Keep the same filename or stage a new draft.');
   }else if(asset.kind==='sound'){
    const oldPath=readBrowserPetSoundFolder(existing.bytes).list?.path;
    const newPath=readBrowserPetSoundFolder(asset.bytes).list?.path;
    if(asset.name.toLowerCase()!==existing.name.toLowerCase()||oldPath!==newPath)
     throw Error('Cannot change sound folder or species for '+existing.name+' while linked to '+names+'. Keep the same name and species or stage a new draft.');
   }
  }
  const nextItems=[...drafts.values()].map(entry=>entry===existing?asset:entry);
  if(draftSize(nextItems)>limits.draftBytes)throw Error('Draft storage is full. Discard an unused draft.');
  const item={...asset,assetId:id};
  registerDraft(drafts,item);
  stopPlayback(id);
  pet.clearPreview(id);
  for(const user of users){
   stopPlayback(user.assetId);
   pet.clearPreview(user.assetId);
  }
  change('updated',id);
  return {...describe(item),replaced:true};
 }
 function resolvedPetDefaults(){
  const raw=typeof petDefaults==='function'?petDefaults():petDefaults;
  const owner=typeof raw?.ownerName==='string'&&raw.ownerName.trim()?raw.ownerName.trim():null;
  const mode=raw?.creationDateMode==='custom'&&typeof raw?.creationDate==='string'&&raw.creationDate? 'custom':'today';
  const date=mode==='custom'?raw.creationDate:localTodayDate();
  return {ownerName:owner,creationDateMode:mode,creationDate:date};
 }
 function serializeItem(item){
  // A typed array can share a buffer with bytes outside the selected file.
  // Only copy the view, even when the storage layer clones entire buffers.
  const {bytes,...metadata}=item,original=item.petz4&&!item.previewOnly&&legacyOriginal(item);
  const copy={...structuredClone(metadata),bytes:new Uint8Array(bytes)};
  if(original&&original!==bytes)copy.legacyOriginal=new Uint8Array(original);
  return copy;
 }
 // Save one draft. Its dependencies were staged earlier, so
 // insertion order puts them before their users even after newer edits.
 function snapshot(id,recycling=false){
  const selected=new Set([get(id)]);
  for(const item of selected){
   for(const dependency of supportFor(item))selected.add(dependency);
   // Discard also keeps read-only previews and drafts from a different game.
   if(recycling)continue;
   checkKind(target,item.kind);
   if(item.previewOnly){
    if(item.kind!=='toy'||!item.liveTrial)throw Error('Custom items are for preview only.');
    previewToy(item.name,item.bytes);
    continue;
   }
   if(item.petz4)verifyLegacyTemplate(item);
   if(moduleKind(item.kind)&&!!item.petz4!==(target==='petz4'))throw Error('Choose the correct game for this template.');
   if(item.kind==='pet')petOutput(item.bytes,target);
   if(item.kind==='sound'&&target!=='reframed')retailVoiceEntries(item);
  }
  const assets=[...drafts.values()].filter(item=>selected.has(item)).map(serializeItem);
  return {target,assets};
 }
 function exportSession(){
  return {target,serial,assets:[...drafts.values()].map(serializeItem)};
 }
 async function reopenSavedAsset(saved,{format,pending,used,sizeBox,assignId,allowPreview}){
  const {assetId:id,kind,name,bytes}=saved;
  if(typeof id!=='string'||id.length>22||!/^draft-[1-9]\d*$/.test(id)||pending.has(id))throw Error('Invalid or duplicate saved draft ID.');
  if(!(bytes instanceof Uint8Array)||!bytes.length||(sizeBox.size+=bytes.length)>limits.draftBytes)throw Error('Invalid saved draft size.');
  const original=saved.legacyOriginal;
  const itemModule=itemKinds.includes(kind);
  if(original!==undefined&&(!(original instanceof Uint8Array)||format!=='petz4'||!moduleKind(kind)||
     !original.length||original.length>CUSTOM_BREED_LIMITS.fileBytes||(!itemModule&&original.length!==bytes.length)||
     (sizeBox.size+=original.length)>limits.draftBytes))throw Error('Invalid saved Petz 4 original.');
  checkKind(format,kind);
  const itemPreview=allowPreview&&saved.previewOnly&&['toy','clothes'].includes(kind);
  const breedPreview=allowPreview&&saved.previewOnly&&['cat','dog','pig','bunny'].includes(kind);
  if(saved.previewOnly&&(!itemPreview&&!breedPreview&&kind!=='toy'||original||saved.textureDrafts))throw Error('Invalid saved preview.');
  const adjectives=saved.adjectives===undefined?undefined:checkedItemAdjectives(kind,saved.adjectives);
  const copy=new Uint8Array(bytes);
  const asset=itemPreview?openItemPreview(kind,name,copy):breedPreview?openBreedPreview(kind,name,copy):saved.previewOnly?previewToy(name,copy):
   await reopen({kind,name,bytes:copy,legacyOriginal:original&&new Uint8Array(original),adjectives},format,templates);
  if(adjectives)asset.adjectives=adjectives;
  if(asset.kind!==kind||asset.name!==name||asset.templateId!==saved.templateId||!!asset.petz4!==!!saved.petz4||!!asset.previewOnly!==!!saved.previewOnly)
   throw Error('Saved draft identity does not match its file.');
  asset.assetId=assignId(id);
  function link(ref,expectedKind){
   const item=pending.get(ref);
   if(!item||item.kind!==expectedKind)throw Error('Missing or incompatible saved draft link.');
   used?.add(ref);
   return item;
  }
  function links(map){
   if(!map||Object.getPrototypeOf(map)!==Object.prototype)throw Error('Invalid saved draft links.');
   return Object.entries(map);
  }
  if(saved.textureDrafts!==undefined){
   if(kind!=='pet'&&(!moduleKind(kind)||asset.petz4))throw Error('Unexpected texture links.');
   asset.textureDrafts=Object.fromEntries(links(saved.textureDrafts).map(([key,ref])=>{
    const texture=link(ref,'texture');
    if(texture.name.slice(0,-4).toUpperCase()!==key)throw Error('The linked texture name changed.');
    return [key,texture.assetId];
   }));
  }
  if(['paletteDraft','soundDraft','breedDraft','clothingDrafts'].some(key=>saved[key]!==undefined)){
   if(kind!=='pet')throw Error('Unexpected pet links.');
   if(saved.paletteDraft!==undefined)asset.paletteDraft=link(saved.paletteDraft,'palette').assetId;
   if(saved.soundDraft!==undefined)asset.soundDraft=link(saved.soundDraft,'sound').assetId;
   if(saved.breedDraft!==undefined){
    const pet=inspectPetAppearance(asset.bytes);
    const breed=pending.get(saved.breedDraft);
    if(!breed||!breedKinds.includes(breed.kind))throw Error('Missing or incompatible saved draft link.');
    used?.add(saved.breedDraft);
    const breedInfo=!breed.petz4&&inspectCustomBreedFile(breed.name,breed.bytes);
    if(!breedInfo||breedInfo.species!==pet.species||breedInfo.breedName.toLowerCase()!==pet.breedName.toLowerCase())
     throw Error('The linked breed does not match the pet.');
    asset.breedDraft=breed.assetId;
   }
   if(saved.clothingDrafts!==undefined){
    const {worn}=await createOutfitTools({get:()=>asset}).call('pet_outfit',{assetId:asset.assetId});
    asset.clothingDrafts=Object.fromEntries(links(saved.clothingDrafts).map(([slot,ref])=>{
     const clothes=link(ref,'clothes');
     if(clothes.petz4||!worn.some(row=>row.slot===slot&&row.file===clothes.name))throw Error('The linked garment is not worn.');
     return [slot,clothes.assetId];
    }));
   }
  }
  pending.set(id,asset);
 }
 async function restore({target:game,assets},recovering=false){
  if(!recovering&&drafts.size)throw Error('Open saved drafts in an empty editor.');
  if(!Array.isArray(assets)||!assets.length||assets.length>limits.drafts)throw Error('Invalid saved draft count.');
  const start=serial,previous=target,epoch=sessionEpoch,count=drafts.size,pending=new Map(),used=new Set();
  if(count+assets.length>limits.drafts)throw Error('Draft storage is full. Discard an unused draft.');
  const sizeBox={size:draftSize(drafts.values())};
  for(const saved of assets){
   // Recovery reads each file in its own format without changing Build for.
   const format=recovering?(saved.petz4||saved.kind==='wallpaper'?'petz4':'reframed'):game;
   await reopenSavedAsset(saved,{format,pending,used,sizeBox,assignId:()=>'draft-'+(start+pending.size+1),allowPreview:recovering});
  }
  // Every earlier file must be referenced by a later one. No unrelated
  // private drafts enter the workbench, even from a malformed collection.
  if(used.size!==pending.size-1)throw Error('Unexpected unlinked saved draft.');
  checkTextureNames([...pending.values()]);
  if(serial!==start||drafts.size!==count||target!==previous||sessionEpoch!==epoch)throw Error('The editor changed. Open the saved draft again.');
  if(!recovering)setTarget(game);
  for(const item of pending.values())registerDraft(drafts,item);
  serial+=pending.size;
  for(const item of pending.values())change('added',item.assetId);
  return 'draft-'+serial;
 }
 async function validateSession({target:game='reframed',serial:savedSerial=0,assets=[]}={}){
  if(!targets.includes(game))throw Error('Choose a game in the editor.');
  if(!Array.isArray(assets)||assets.length>limits.drafts)throw Error('Invalid saved session.');
  if(!Number.isSafeInteger(savedSerial)||savedSerial<0)throw Error('Invalid saved session serial.');
  const pending=new Map(),sizeBox={size:0};
  let highest=savedSerial;
  for(const saved of assets){
   const format=saved.petz4||saved.kind==='wallpaper'?'petz4':'reframed';
   await reopenSavedAsset(saved,{format,pending,sizeBox,assignId:id=>id,allowPreview:true});
   const num=Number(saved.assetId.slice(6));
   if(num>highest)highest=num;
  }
  const byId=new Map([...pending.values()].map(item=>[item.assetId,item]));
  for(const item of byId.values()){
   const deps=new Set(Object.values(item.clothingDrafts??{}));
   if(item.breedDraft)deps.add(item.breedDraft);
   if(item.paletteDraft)deps.add(item.paletteDraft);
   if(item.soundDraft)deps.add(item.soundDraft);
   for(const holder of [item,...[...deps].map(id=>byId.get(id))]){
    for(const id of Object.values(holder?.textureDrafts??{}))deps.add(id);
   }
   checkTextureNames([...deps].map(id=>byId.get(id)));
  }
  return {game,highest,pending};
 }
 async function loadSession(state={}){
  const {game,highest,pending}=await validateSession(state);
  sessionEpoch++;
  clear();
  transfers.clear();
  drafts.clear();
  discarding.clear();
  setTarget(game);
  serial=highest;
  for(const item of pending.values())registerDraft(drafts,item);
  return {target,serial,count:drafts.size};
 }
 function prepareMove(ids){
  if(!Array.isArray(ids)||!ids.length)throw Error('Choose at least one draft.');
  const unique=[...new Set(ids)];
  const selected=new Set(unique.map(id=>get(id)));
  for(const item of selected){
   if(discarding.has(item.assetId))throw Error('This draft is already moving to the Recycle Bin.');
  }
  const blockers=[];
  for(const draft of drafts.values()){
   if(selected.has(draft))continue;
   if(supportFor(draft).some(dep=>selected.has(dep)))blockers.push(draft);
  }
  if(blockers.length)throw Error('Still linked to '+blockers.map(draft=>draft.name+' ('+draft.assetId+')').join(', ')+'. Move or discard those drafts first.');
  const needed=new Set(selected);
  for(const item of needed){
   for(const dep of supportFor(item))needed.add(dep);
  }
  const ordered=[],visited=new Set(),visiting=new Set();
  function visit(item){
   if(visited.has(item))return;
   if(visiting.has(item))throw Error('Circular draft dependency.');
   visiting.add(item);
   for(const dep of supportFor(item))if(needed.has(dep))visit(dep);
   visiting.delete(item);
   visited.add(item);
   ordered.push(item);
  }
  for(const item of drafts.values())if(needed.has(item))visit(item);
  const selectedIds=[...selected].map(item=>item.assetId);
  return {epoch:sessionEpoch,selectedIds,closure:ordered.map(serializeItem)};
 }
 async function mergeMovedDrafts(plan,{target:destTarget='reframed',serial:savedSerial=0,assets:existing=[]}={}){
  if(!Array.isArray(existing))throw Error('Invalid saved session.');
  if(existing.length+plan.closure.length>limits.drafts)
   throw Error('Destination session cannot hold more than '+limits.drafts+' drafts ('+existing.length+' present, '+plan.closure.length+' needed with linked files).');
  let nextSerial=Number.isSafeInteger(savedSerial)&&savedSerial>=0?savedSerial:0;
  for(const item of existing){
   const num=typeof item?.assetId==='string'&&item.assetId.startsWith('draft-')?Number(item.assetId.slice(6)):0;
   if(num>nextSerial)nextSerial=num;
  }
  const idMap=new Map(),selectedSet=new Set(plan.selectedIds),moved=[],copiedDependencies=[];
  const appended=plan.closure.map(raw=>{
   const item=serializeItem(raw);
   const fromAssetId=item.assetId,toAssetId='draft-'+(++nextSerial);
   idMap.set(fromAssetId,toAssetId);
   item.assetId=toAssetId;
   if(item.textureDrafts)item.textureDrafts=Object.fromEntries(Object.entries(item.textureDrafts).map(([k,v])=>[k,idMap.get(v)??v]));
   if(item.clothingDrafts)item.clothingDrafts=Object.fromEntries(Object.entries(item.clothingDrafts).map(([k,v])=>[k,idMap.get(v)??v]));
   if(item.breedDraft)item.breedDraft=idMap.get(item.breedDraft)??item.breedDraft;
   if(item.paletteDraft)item.paletteDraft=idMap.get(item.paletteDraft)??item.paletteDraft;
   if(item.soundDraft)item.soundDraft=idMap.get(item.soundDraft)??item.soundDraft;
   const summary={fromAssetId,toAssetId,kind:item.kind,name:item.name,folder:editorFileCategory(item.kind),size:item.bytes.length};
   if(selectedSet.has(fromAssetId))moved.push(summary);
   else copiedDependencies.push(summary);
   return item;
  });
  const nextState={target:targets.includes(destTarget)?destTarget:'reframed',serial:nextSerial,assets:[...existing,...appended]};
  const totalBytes=nextState.assets.reduce((sum,item)=>sum+(item.bytes?.length??0)+(item.legacyOriginal?.length??0),0);
  if(totalBytes>limits.draftBytes)throw Error('Destination session storage is full. Discard an unused draft there first.');
  await validateSession(nextState);
  return {state:nextState,moved,copiedDependencies};
 }
 function completeMove(ids,expectedEpoch){
  if(expectedEpoch!==undefined&&sessionEpoch!==expectedEpoch)
   throw Error('The active session changed before the move finished.');
  for(const id of ids){
   if(!drafts.has(id))continue;
   drafts.delete(id);
   clear(id);
   for(const [other,position] of positions)if(position.paletteId===id||position.textureId===id)clear(other);
   change('moved',id);
  }
 }
 async function activeSession(){
  if(!sessions)return null;
  if(sessions.current)return sessions.current();
  const {activeSessionId:id,sessions:rows}=await sessions.list();
  return rows.find(row=>row.sessionId===id)??null;
 }
 async function sessionChangedError(expectedId,current){
  const {sessions:rows}=await sessions.list();
  const previous=rows.find(row=>row.sessionId===expectedId);
  const now='"'+current.title+'" ('+current.sessionId+')';
  if(previous){
   return Error('Active session changed in the editor from "'+previous.title+'" ('+previous.sessionId+') to '+now+'. Pass sessionId to target a specific session, or call list_sessions or switch_session before continuing.');
  }
  return Error('Previous session ('+expectedId+') is no longer active; the editor is now on '+now+'. Pass sessionId to target a specific session, or call list_sessions or switch_session before continuing.');
 }
 async function ensureSession(requested,signal){
  if(requested!==undefined){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   if(typeof requested!=='string'||!requested||requested.length>64)throw Error('Choose an existing session.');
   const current=await activeSession();
   abortIfClosed(signal);
   if(!current||current.sessionId!==requested){
    await sessions.switchTo(requested,{fromMcp:true,preview:false});
    abortIfClosed(signal);
   }
   mcpSessionId=requested;
   return;
  }
  if(!sessions)return;
  const current=await activeSession();
  abortIfClosed(signal);
  if(!current)return;
  if(mcpSessionId&&mcpSessionId!==current.sessionId)throw await sessionChangedError(mcpSessionId,current);
  mcpSessionId=current.sessionId;
 }
 function usedIdentities(kind,excludeId){
  const names=new Set(),ids=new Set();
  const breedGroup=breedKinds.includes(kind);
  for(const draft of drafts.values()){
   if(draft.assetId===excludeId||draft.previewOnly||draft.petz4&&(breedGroup||legacyOriginal(draft)===draft.bytes))continue;
   if(breedGroup?!breedKinds.includes(draft.kind):draft.kind!==kind)continue;
   names.add(draft.name.toLowerCase());
   try{
    const rows=readItemModule(draft.bytes).resources;
    const rec=rows.find(r=>r.type==='10'&&r.name==='1003');
    if(rec&&rec.size>=76)ids.add(new DataView(draft.bytes.buffer,draft.bytes.byteOffset+rec.offset,rec.size).getInt32(68,true));
   }catch{}
  }
  return {names,ids};
 }
 function readWorkFile(relativePath){
  if(!workFolder)throw Error('MCP work folder is unavailable.');
  return workFolder.read(relativePath);
 }
 const context={...templates,application,stage,replace:replaceDraft,get,supportFor,requiredSupportFor,usedIdentities,workFolder,readWorkFile,petDefaults:resolvedPetDefaults,upload:transfers.upload,get target(){return target;}};
 const pet=createPetTools(context);
 const groups=[createPetTools,createAssetTools,createSoundTools,createExtraTools,createOutfitTools,createTraitTools].map(create=>({create,tools:create(context).tools}));
 const catalog=[tool('editor_target','Read the selected game and compatibility limits.'),...groups.flatMap(group=>group.tools),...portraitTools,...transferTools,...penTools];
 // Keep the game metadata separate from the artwork codecs. The same
 // optional fields can accompany a new import or an edit of an older draft.
 const toolsFor=game=>forTarget(catalog,game).map(entry=>{
  let next=entry;
  if(['edit_asset','edit_filmstrip','edit_toy_sprites','import_item_template','import_appearance','import_asset'].includes(next.name)){
   const schema=next.inputSchema;
   next={...next,description:next.description+' For toys and clothing, set adjectives to match the design. Save finished work with save_draft.',
    inputSchema:{...schema,properties:{...schema.properties,adjectives}}};
  }
  if(!untargetedTools.has(next.name)){
   const schema=next.inputSchema;
   next={...next,inputSchema:{...schema,properties:{...schema.properties,sessionId:targetSessionId}}};
  }
  return next;
 });
 const tools=toolsFor(target);
 function setTarget(value){
  const next=toolsFor(value);
  tools.splice(0,tools.length,...next);
  target=value;
 }
 function list(folder){
  const rows=[...drafts.values()].map(asset=>({...describe(asset),folder:editorFileCategory(asset.kind),
   breedAssetId:asset.breedDraft,petz4:asset.petz4,position:positions.get(asset.assetId)}));
  return folder?rows.filter(row=>row.folder===folder||localFileFolder(row.folder)?.parent===folder):rows;
 }
 async function validate(asset,game=target){
  if(asset.kind==='pet')readLocalSavedPet(asset.bytes);
  else if(asset.kind==='sound')readBrowserPetSoundFolder(asset.bytes);
  else if(isExtraKind(asset.kind))inspectExtra(asset);
  else{
   if(asset.previewOnly)throw Error('Custom items are for preview only.');
   inspectAsset(asset);
   if(!asset.petz4&&breedKinds.includes(asset.kind)){
    const info=inspectCustomBreedFile(asset.name,asset.bytes);
    if(info.replaces!==null)throw Error('Built-in breeds cannot be replaced. Edit the draft with a new breedName and breedId.');
   }
   if(asset.petz4&&itemKinds.includes(asset.kind)){
    verifyStandaloneLegacyItem(asset,legacyOriginal(asset));
   }
   if(!asset.petz4&&itemKinds.includes(asset.kind)){
    const originalBytes=await templates.template(asset.kind,asset.templateId);
    changedResources(asset,originalBytes);
    checkNewItemIdentity(asset,originalBytes);
   }
  }
  const file=await targetFile(asset,game),linked=requiredSupportFor([asset]);
  for(const item of linked){
   try{
    if(item.kind==='sound'&&game!=='reframed')retailVoiceEntries(item);
    else await targetFile(item,game);
   }catch(error){throw Error(item.name+': '+error.message+' Export the main file alone or change the target.');}
  }
  return {...describe(asset),target:game,dependencies:linked.map(describe),hexOptions:hexSetup(game,[asset,...linked]),name:file.name,size:file.bytes.length,lost:file.lost,sha256:await assetHash(file.bytes)};
 }
 function trialPet(asset,stage=positions.get(asset.assetId)?.stage??'saved'){
  return {...asset,trialStage:stage};
 }
 async function place(args,signal=idle,mode='pen_place'){
  const play=mode==='pen_play',switching=mode==='pen_stage',epoch=sessionEpoch;
  const asset=get(args.assetId,play||switching?'pet':undefined);
  if(play&&args.loop!==undefined&&typeof args.loop!=='boolean')throw Error('Expected a boolean for loop.');
  if(asset.kind!=='pet'&&Object.keys(poseFields).some(key=>key in args))throw Error('Select a pet for pose controls.');
  const current=++revision;
  if(asset.kind==='sound'||asset.kind==='music')throw Error('Select this sound pack in the workbench and press Play.');
  await trial.stop();
  abortIfClosed(signal);
  if(sessionEpoch!==epoch)throw Error('The active session changed before this operation finished.');
  playback?.sync();
  const previous=positions.get(args.assetId);
  if(!previous&&positions.size>=12)throw Error('Clear space in the pen first.');
  const options={...centeredPet,size:asset.kind==='pet'?centeredPet.size:asset.kind==='toy'?72:148,...previous,...args};
  if(switching&&args.stage==='saved')delete options.stage;
  // A new native turn replaces the previous camera drag. Supplied degree offsets still apply.
  if(args.pose?.actorRotation)for(const axis of ['yaw','pitch','roll'])options[axis]=args[axis]??0;
  if(asset.kind==='pet'&&!switching){
   delete options.playing;
   delete options.loop;
   delete options.speed;
   if(play||args.animation!==undefined&&args.animation!==previous?.animation)options.frame=args.frame??0;
  }
  if(args.resource!==undefined||args.sequence!==undefined){
   if(!['toy','clothes'].includes(asset.kind)||!args.resource)throw Error('Choose a toy or clothing resource.');
   // renderAsset checks the sequence against the actual sprite or filmstrip format.
   if(args.sequence===undefined)delete options.sequence;
   options.frame=args.frame??0;
  }else if(args.frame!==undefined){
   delete options.resource;
   delete options.sequence;
  }
  const {size,paletteId=asset.paletteDraft,textureId,textureIndex,frame,animation,eyeClosure,yaw,pitch,roll}=options;
  const palette=paletteId===undefined?undefined:get(paletteId,'palette');
  const texture=textureId===undefined?undefined:get(textureId,'texture');
  const pose={width:size,height:size,nativeView:options.x===centeredPet.x&&options.y===centeredPet.y&&size===centeredPet.size,
   stage:options.stage,palette,texture,textureIndex,frame,animation,eyeClosure,yaw,pitch,roll,
   pose:options.pose,depthOrder:options.depthOrder,shading:options.shading,globalFrame:args.globalFrame};
  if(play||switching&&previous?.playing!==undefined){
   const clip=await pet.prepareClip(asset,pose);
   if(current!==revision||signal.aborted||sessionEpoch!==epoch){clip.dispose();throw Error('Playback was cancelled.');}
   // The old clip may have advanced or ended while the other stage loaded.
   if(switching){
    playback?.sync();
    options.frame=previous.frame;
    options.globalFrame=clip.firstGlobalFrame+options.frame;
    options.playing=previous.playing;
   }else{
    options.loop=args.loop??true;
    options.speed=args.speed??1;
   }
   if(options.playing===false){
    try{pen.place(options,clip.draw(options.frame));}finally{clip.dispose();}
   }else{
    stopPlayback();
    playback=playClip(clip,options,pen,signal,fail);
   }
   positions.set(args.assetId,options);
   change('placed',args.assetId);
   return options;
  }
  const image=asset.kind==='pet'
   ?await pet.renderPet(asset,pose)
   :isExtraKind(asset.kind)?renderExtra(asset,{frame:frame??0}):renderAsset(asset,{frame:frame??0,resource:options.resource,sequence:options.sequence,palette:palette?readPaletteFile(palette.bytes):moduleKind(asset.kind)?await templates.palette?.():undefined,
      templateBytes:asset.templateId&&!asset.previewOnly?await templates.template(asset.kind,asset.templateId):undefined});
  abortIfClosed(signal);
  if(sessionEpoch!==epoch)throw Error('The active session changed before this operation finished.');
  get(args.assetId);
  if(current!==revision)return;
  stopPlayback(args.assetId);
  if(asset.kind==='pet')options.globalFrame=image.globalFrame;
  pen.place(options,image);
  positions.set(args.assetId,{...options,frames:image.frames,source:image.source,swatches:image.swatches?.filter(entry=>entry.changed)});
  change('placed',args.assetId);
  return options;
 }
 async function invoke(name,args={},signal=idle){
  abortIfClosed(signal);
  const definition=tools.find(t=>t.name===name)?.inputSchema;
  if(!definition||!args||typeof args!=='object'||Array.isArray(args))throw Error('Unknown tool or invalid arguments.');
  for(const key of definition.required??[])if(!Object.hasOwn(args,key))throw Error('Missing '+key+'.');
  for(const [key,value] of Object.entries(args)){
   if(!Object.hasOwn(definition.properties,key))throw Error('Unexpected argument '+key+'.');
   const prop=definition.properties[key];
   if(prop.enum&&!prop.enum.includes(value))throw Error('Unsupported '+key+' for '+profile(target).game+'.');
   if(prop.type==='integer'&&(!Number.isSafeInteger(value)||value<prop.minimum||value>prop.maximum))throw Error('Out of range: '+key);
   if(prop.type==='string'&&typeof value!=='string')throw Error('Expected text for '+key+'.');
   if(prop.type==='boolean'&&typeof value!=='boolean')throw Error('Expected a boolean for '+key+'.');
  }
  if(definition.properties.pose)checkPose(args);
  if(name==='editor_target'){
   const info=profile(target);
   info.petDefaults=resolvedPetDefaults();
   if(sessions){
    const current=await activeSession();
    abortIfClosed(signal);
    if(current){
     info.session=current;
     mcpSessionId=current.sessionId;
    }
   }
   if(workFolder){
    const folderInfo=await workFolder.info();
    abortIfClosed(signal);
    if(folderInfo){
     info.workFolder=folderInfo.workFolder;
     info.exportFolder=folderInfo.exportFolder;
     info.defaultWorkFolder=folderInfo.defaultWorkFolder;
     info.isDefaultWorkFolder=folderInfo.isDefault;
    }
   }
   return {content:[text(info)]};
  }
  if(name==='list_sessions'){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   const listed=await sessions.list();
   abortIfClosed(signal);
   mcpSessionId=listed.activeSessionId??null;
   return {content:[text(listed)]};
  }
  if(name==='create_session'){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   await trial.stop();
   abortIfClosed(signal);
   const session=await sessions.create(args.title);
   mcpSessionId=session?.sessionId??null;
   return {content:[text({session,drafts:list()})]};
  }
  if(name==='switch_session'){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   await trial.stop();
   abortIfClosed(signal);
   const session=await sessions.switchTo(args.sessionId,{fromMcp:true});
   mcpSessionId=session?.sessionId??null;
   return {content:[text({session,drafts:list()})]};
  }
  if(name==='rename_session'){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   if(args.sessionId===undefined)await ensureSession(undefined,signal);
   const session=await sessions.rename(args.sessionId,args.title);
   return {content:[text({session})]};
  }
  if(name==='delete_session'){
   if(!sessions)throw Error('Workbench sessions are unavailable.');
   await trial.stop();
   abortIfClosed(signal);
   const result=await sessions.remove(args.sessionId,{fromMcp:true});
   mcpSessionId=result.activeSession?.sessionId??null;
   return {content:[text({...result,drafts:list()})]};
  }
  let toolArgs=args;
  if(!globalTools.has(name)){
   const {sessionId:requestedSession,...rest}=args;
   await ensureSession(requestedSession,signal);
   toolArgs=requestedSession===undefined?args:rest;
  }
  if(['pen_place','pen_play','pen_stage','pen_end','pen_run','pen_clear'].includes(name))onPenAction?.();
  if(name==='pen_end'){playback?.sync();stopPlayback();}
  if(name==='edit_asset'&&toolArgs.breedPicture?.petAssetId!==undefined||
     ['pen_end','pen_clear','discard_draft','restore_draft','request_install','pet_create','pet_breeds','pet_portrait','pet_views','pet_poses','pet_skeleton','pet_measure'].includes(name)||name==='pet_scale'&&toolArgs.height!==undefined){
   await trial.stop();
   abortIfClosed(signal);
  }
  const epoch=sessionEpoch;
  const group=groups.find(group=>group.tools.some(tool=>tool.name===name));
  // A late response from a stopped client must not publish a new draft.
  const {adjectives:values,...artwork}=toolArgs;
  const session={...context,measurePet:pet.measurePet,renderPet:pet.renderPet,stage:asset=>{
   abortIfClosed(signal);
   if(sessionEpoch!==epoch)throw Error('The active session changed before this operation finished.');
   if(values===undefined)return stage(asset);
   return stage({...asset,adjectives:{...asset.adjectives,...checkedItemAdjectives(asset.kind,values)}});
  },replace:(targetId,asset)=>{
   abortIfClosed(signal);
   if(sessionEpoch!==epoch)throw Error('The active session changed before this operation finished.');
   if(values===undefined)return replaceDraft(targetId,asset);
   return replaceDraft(targetId,{...asset,adjectives:{...asset.adjectives,...checkedItemAdjectives(asset.kind,values)}});
  }};
  if(transferTools.some(tool=>tool.name===name))return {content:[text(await transfers.call(name,artwork,session))]};
  if(portraitTools.some(tool=>tool.name===name))return petPictures(name,toolArgs,session,pet,signal);
  if(group){
   const result=await group.create(session).call(name,artwork);
   if(values!==undefined&&result.assetId)result.adjectives=get(result.assetId).adjectives;
   if(name==='pet_breeds')result.breeds=breedsForTarget(result.breeds,target);
   return {content:[text(result)]};
  }
  const {assetId:id}=toolArgs;
  if(name==='inspect_item_adjectives'||name==='edit_item_adjectives'){
   const {templateId,kind='toy'}=toolArgs;
   if((id===undefined)===(templateId===undefined))throw Error('Choose one assetId or templateId.');
   let item;
   if(id!==undefined)item=get(id,toolArgs.kind);
   else{
    if(target==='petz4')throw Error('Import a Petz 4 template and choose its assetId.');
    const row=(await templates.templates(kind)).find(row=>row.id===templateId);
    if(!row)throw Error('Unknown item template.');
    item={kind,templateId,name:row.name,bytes:await templates.template(kind,templateId)};
   }
   if(!['toy','clothes'].includes(item.kind))throw Error('Choose a toy or garment.');
   if(name==='inspect_item_adjectives'){
    const defaults=await itemDefaults(item);
    return {content:[text({kind:item.kind,name:item.name,fields:itemAdjectiveFields,defaults,overrides:item.adjectives??{},
     effective:{...defaults,...item.adjectives},rawExportIncludesOverrides:false})]};
   }
   if(item.previewOnly&&!item.liveTrial)throw Error('Custom items are for preview only.');
   if(values===undefined)throw Error('Supply item adjectives.');
   let next=item;
   if(item.previewOnly){
    if(toolArgs.itemName!==undefined||toolArgs.itemId!==undefined)throw Error('Custom preview items keep their original filename and ID.');
   }else if(item.petz4){
    next=ensureNewItemDraft(context,item,null,{itemName:toolArgs.itemName,itemId:toolArgs.itemId});
   }else{
    if(!standaloneItemTemplate(item.kind,item.templateId))throw Error('This template cannot be made into a separate item. Choose one from list_asset_templates.');
    let original;
    if(id===undefined)original=item;
    else{
     const row=(await templates.templates(item.kind)).find(entry=>entry.id===item.templateId);
     if(!row)throw Error('Unknown item template.');
     original={kind:item.kind,templateId:item.templateId,name:row.name,bytes:await templates.template(item.kind,item.templateId)};
    }
    next=ensureNewItemDraft(context,item,original,{itemName:toolArgs.itemName,itemId:toolArgs.itemId});
   }
   const staged=session.stage(next);
   if(!next.previewOnly){
    const details=itemDetails(next.bytes);
    if(details)Object.assign(staged,details);
   }
   return {content:[text(staged)]};
  }
  if(name==='save_draft'){
   if(!saveDraft)throw Error('File Manager is unavailable.');
   const copy=snapshot(id);
   const {location,savedName}=await saveDraft(copy);
   const saved=copy.assets.at(-1);
   return {content:[text({assetId:id,saved:true,location,savedName,folder:editorFileCategory(saved.kind),
    breedAssetId:saved.breedDraft,target:copy.target,files:copy.assets.length})]};
  }
  if(name==='pen_run'){
   const {toyId,toyTemplateId,supportIds=[],lockInput=false}=toolArgs;
   if(typeof lockInput!=='boolean')throw Error('Expected a boolean for lockInput.');
   const hexOptions=copyTrialHexOptions(toolArgs.hexOptions);
   if(!Array.isArray(supportIds)||supportIds.length>16||new Set(supportIds).size!==supportIds.length||supportIds.includes(toyId))
    throw Error('Choose up to 16 distinct supporting drafts.');
   if(toyTemplateId!==undefined&&toyId!==undefined)throw Error('Use either toyId or toyTemplateId.');
   if(toyTemplateId!==undefined&&(!trialToy(toyTemplateId)||!(await templates.templates('toy')).some(row=>row.id===toyTemplateId)))
    throw Error('Choose a stock toy marked liveTrial.');
   const asset=get(id),alone=asset.kind==='toy';
   if(!alone&&asset.kind!=='pet')throw Error('Choose a pet or toy draft.');
   if(alone&&toolArgs.stage!==undefined)throw Error('Choose a pet to set the trial age.');
   if(alone&&(toyId!==undefined||toyTemplateId!==undefined))throw Error('Choose one toy per trial.');
   const toy=alone?asset:toyTemplateId!==undefined?{kind:'toy',templateId:toyTemplateId,stock:true}:toyId===undefined?undefined:get(toyId,'toy');
   if(toy&&!toy.stock&&!toy.liveTrial)throw Error('This toy only supports a still preview.');
   const {itemPalettes=[]}=toolArgs;
   if(!Array.isArray(itemPalettes)||itemPalettes.length>18)throw Error('Choose up to 18 item palettes.');
   const resolve=id=>id===undefined?undefined:id==='original'?'':get(id,'palette');
   const items=itemPalettes.map(row=>{
    const {templateId,paletteId,addballzId}=row??{};
    if(!templateId||typeof templateId!=='string'||templateId.length>128||paletteId===undefined&&addballzId===undefined||
       Object.keys(row).some(key=>!['templateId','paletteId','addballzId'].includes(key)))throw Error('Choose an item template and palette.');
    return {templateId,palette:resolve(paletteId),addballz:resolve(addballzId)};
   });
   const support=supportFor(asset,supportIds,toy);
   if(alone&&support.some(file=>file.kind!=='texture'))throw Error('Only textures can support a toy on its own. Use itemPalettes for colors.');
   stopPlayback();
   if(asset.kind==='pet'||asset.liveTrial)change('running',id);
   const result=await trial.run(alone?null:trialPet(asset,toolArgs.stage),toy,signal,support,items,hexOptions,lockInput);
   const content=[text(result)];
   if(alone){
    const frame=await trial.view();
    abortIfClosed(signal);
    content.push({type:'image',mimeType:'image/png',data:frame.data});
   }
   return {content};
  }
  if(name==='pen_watch'){
   const {tick,data}=await trial.view(toolArgs);
   abortIfClosed(signal);
   return {content:[text({tick}),{type:'image',mimeType:'image/png',data}]};
  }
  if(name==='pen_sound'){
   const {assetId:soundAssetId,clip,row,event,volume=100,pan=0}=toolArgs;
   if(soundAssetId!==undefined){
    if(event!==undefined)throw Error('event applies only to a live Test Pen pet trial (omit assetId).');
    const asset=get(soundAssetId);
    if(asset.kind==='music'){
     if(clip!==undefined||row!==undefined)throw Error('clip and row apply only to staged sound packs.');
     const diag=wavDiagnostics(asset.bytes)??{};
     let played=false;
     if(auditionSound){
      await auditionSound(asset.bytes,{assetId:asset.assetId,name:asset.name,clip:asset.name});
      played=true;
     }
     return {content:[text({mode:'audition',assetId:asset.assetId,kind:'music',name:asset.name,clip:asset.name,size:asset.bytes.length,played,...diag})]};
    }
    if(asset.kind!=='sound')throw Error('Choose a staged sound pack or song draft, or omit assetId to play a sound on the live Test Pen pet.');
    if(clip!==undefined&&row!==undefined)throw Error('Choose either clip or row when auditioning a sound pack.');
    const clips=readBrowserPetSoundFolder(asset.bytes),actionRows=clips.list?.rows??[];
    let targetClip=null;
    if(row!==undefined){
     if(row<0||row>=actionRows.length)throw Error('Sound row '+row+' is outside this sound pack (0 to '+(actionRows.length-1)+').');
     const wanted=actionRows[row].split(/[\\/]/).pop().toLowerCase();
     targetClip=clips.find(entry=>entry.name.toLowerCase()===wanted)??null;
     if(!targetClip)throw Error('Recording for row '+row+' ('+actionRows[row]+') is missing from the sound pack.');
    }else if(clip!==undefined){
     const wanted=clip.trim().toLowerCase();
     targetClip=clips.find(entry=>entry.name.toLowerCase()===wanted)??null;
     if(!targetClip)throw Error('Recording '+clip+' was not found in '+asset.name+'.');
    }else targetClip=clips[0]??null;
    if(!targetClip)throw Error('This sound pack contains no recordings.');
    const diag=wavDiagnostics(targetClip.bytes)??{};
    let played=false;
    if(auditionSound){
     await auditionSound(targetClip.bytes,{assetId:asset.assetId,name:asset.name,clip:targetClip.name,row});
     played=true;
    }
    return {content:[text({mode:'audition',assetId:asset.assetId,kind:'sound',name:asset.name,clip:targetClip.name,...(row!==undefined?{row}:{}),size:targetClip.bytes.length,played,...diag})]};
   }
   if(clip!==undefined)throw Error('clip requires a staged sound pack assetId.');
   if((row===undefined)===(event===undefined))throw Error('Supply row (0 to 1023) or event (1 to 57) to play a sound in the live Test Pen, or pass assetId to audition a staged sound draft.');
   if(typeof trial.playSound!=='function')throw Error('Live sound playback is unavailable.');
   const result=await trial.playSound({...(row!==undefined?{row}:{}),...(event!==undefined?{event}:{}),volume,pan});
   abortIfClosed(signal);
   return {content:[text({mode:'trial',...result})]};
  }
  if(name==='pen_play'||name==='pen_stage'){
   const position=await place(toolArgs,signal,name);
   if(!position)throw Error('The preview changed.');
   const result=name==='pen_stage'?{...position,stage:position.stage??'saved'}:position;
   return {content:[text(result),{type:'image',mimeType:'image/png',data:pen.image()}]};
  }
  if(name==='list_recycle_bin'){
   if(!recycleBin)throw Error('Recycle Bin is unavailable.');
   const items=await recycleBin.list();
   return {content:[text(items.map(({id,name,kind,size,expires})=>({recycleId:id,name,kind,folder:editorFileCategory(kind),size,expires})))]};
  }
  if(name==='restore_draft'){
   if(!recycleBin)throw Error('Recycle Bin is unavailable.');
   const {recycleId:one,recycleIds:many}=toolArgs;
   if((one===undefined)===(many===undefined))throw Error('Choose recycleId or recycleIds.');
   const ids=one!==undefined?[one]:many;
   if(!Array.isArray(ids)||!ids.length||ids.length>32||new Set(ids).size!==ids.length||ids.some(v=>typeof v!=='string'||!v))
    throw Error('Choose 1 to 32 distinct recycle IDs.');
   const restored=[];
   for(const itemId of ids){
    abortIfClosed(signal);
    const assetId=await recycleBin.restore(itemId);
    restored.push({recycleId:itemId,...describe(get(assetId))});
   }
   return {content:[text({restored,drafts:list()})]};
  }
  if(name==='delete_recycled_draft'){
   if(!recycleBin)throw Error('Recycle Bin is unavailable.');
   const {recycleId:one,recycleIds:many,all}=toolArgs;
   const modes=(one!==undefined?1:0)+(many!==undefined?1:0)+(all===true?1:0);
   if(modes!==1||all!==undefined&&typeof all!=='boolean')throw Error('Choose recycleId, recycleIds, or all: true.');
   let deleted;
   if(all)deleted=await recycleBin.clear();
   else{
    const ids=one!==undefined?[one]:many;
    if(!Array.isArray(ids)||!ids.length||ids.length>512||new Set(ids).size!==ids.length||ids.some(v=>typeof v!=='string'||!v))
     throw Error('Choose 1 to 512 distinct recycle IDs.');
    deleted=await recycleBin.eraseMany(ids);
   }
   const remaining=(await recycleBin.list()).length;
   return {content:[text({deleted,remaining})]};
  }
  if(name==='move_drafts'){
   if(!sessions?.move)throw Error('Workbench sessions are unavailable.');
   const {assetId:oneAsset,assetIds:manyAssets,recycleId:oneRecycle,recycleIds:manyRecycles,toSessionId,newSessionTitle,switchTo}=toolArgs;
   const assetCount=(oneAsset!==undefined?1:0)+(manyAssets!==undefined?1:0);
   const recycleCount=(oneRecycle!==undefined?1:0)+(manyRecycles!==undefined?1:0);
   if(assetCount+recycleCount!==1)throw Error('Choose one of assetId, assetIds, recycleId, or recycleIds.');
   if((toSessionId===undefined)===(newSessionTitle===undefined))throw Error('Choose toSessionId or newSessionTitle.');
   if(toSessionId!==undefined&&(!toSessionId||toSessionId.length>64))throw Error('Choose an existing session.');
   if(switchTo!==undefined&&typeof switchTo!=='boolean')throw Error('Expected a boolean for switchTo.');
   let assetIds,recycleIds;
   if(assetCount){
    assetIds=oneAsset!==undefined?[oneAsset]:manyAssets;
    if(!Array.isArray(assetIds)||!assetIds.length||assetIds.length>32||new Set(assetIds).size!==assetIds.length||assetIds.some(v=>typeof v!=='string'||!/^draft-[0-9]+$/.test(v)))
     throw Error('Choose 1 to 32 distinct draft IDs.');
    await trial.stop();
    abortIfClosed(signal);
   }else{
    recycleIds=oneRecycle!==undefined?[oneRecycle]:manyRecycles;
    if(!Array.isArray(recycleIds)||!recycleIds.length||recycleIds.length>512||new Set(recycleIds).size!==recycleIds.length||recycleIds.some(v=>typeof v!=='string'||!v))
     throw Error('Choose 1 to 512 distinct recycle IDs.');
   }
   const movedResult=await sessions.move({assetIds,recycleIds,toSessionId,newSessionTitle,switchTo:switchTo===true,fromMcp:true});
   if(movedResult.switched&&movedResult.toSession?.sessionId)mcpSessionId=movedResult.toSession.sessionId;
   return {content:[text(movedResult)]};
  }
  if(name==='pen_view'||name==='list_drafts')playback?.sync();
  if(name==='pen_place')await place(toolArgs,signal);
  if(name==='discard_draft'){
   const {assetIds}=toolArgs;
   if((id===undefined)===(assetIds===undefined))throw Error('Choose assetId or assetIds.');
   if(assetIds!==undefined){
    if(!Array.isArray(assetIds)||!assetIds.length||assetIds.length>32||new Set(assetIds).size!==assetIds.length||assetIds.some(v=>typeof v!=='string'||!/^draft-[0-9]+$/.test(v)))
     throw Error('Choose 1 to 32 distinct draft IDs.');
    await dropMany(assetIds);
   }else await drop(id);
  }
  if(name==='pen_clear'){if(id!==undefined)get(id);clear(id);}
  if(name==='validate_asset'||name==='request_install'){
   const item=get(id),install=name==='request_install';
   if(install&&(item.petz4||item.kind==='wallpaper'))throw Error('Petz 4 templates are for export only.');
   const details=await validate(item,install?'reframed':target);
   abortIfClosed(signal);
   if(install){
    get(id);
    change('review',id);
    details.status='Awaiting player approval';
   }
   return {content:[text(details)]};
  }
  const content=[text(list(name==='list_drafts'?toolArgs.folder:undefined))];
  if(name==='pen_place'||name==='pen_view'){
   const data=trial.running?(await trial.view()).data:pen.image();
   abortIfClosed(signal);
   content.push({type:'image',mimeType:'image/png',data});
  }
  return {content};
 }
 return {tools,invoke,get,replace:replaceDraft,drop,dropMany,place,clear,list,trialPet,stopPlayback,validate,setTarget,supportFor,requiredSupportFor,snapshot,exportSession,loadSession,prepareMove,mergeMovedDrafts,completeMove,restore,recover:copy=>restore(copy,true),clearUploads:transfers.clear,
  resetMcpSession(){mcpSessionId=null;},
  get accept(){return [...Object.keys(openTypes(target)),'.json','.zip','.act'].join(',');},
  async openFile(name,bytes,folder){
   const selected=target,epoch=sessionEpoch,ext=name.slice(name.lastIndexOf('.')).toLowerCase();
   let kind=openTypes(target,folder)[ext];
   const modern=!kind&&(ext==='.json'||ext==='.zip'||ext==='.act');
   if(modern){
    if(isReframedPetSaveBytes(bytes))kind='pet';
    else if(isReframedBreedBytes(bytes))kind=inspectReframedBreedName(name,bytes).animal;
    else if(isReframedItemBytes(bytes))kind=inspectItemFile(name,bytes,false).kind;
    else if(isReframedPlaysceneBytes(bytes))kind=selected==='petz4'?null:'playscene';
    else if(isReframedVoiceBytes(bytes))kind='sound';
    else if(isReframedPaletteJsonBytes(bytes)||ext==='.act')kind='palette';
   }
   if(!kind)throw Error('Choose a supported file for the selected game.');
   if(kind==='pet')return this.importPet(name,bytes);
   let asset;
   if(kind==='toy'||kind==='clothes'){
    if(isReframedItemBytes(bytes)){
     if(selected==='petz4')asset=await openReframedItemPreview(templates,name,bytes);
     else{
      try{asset=await appearanceDraft({...templates,target:selected},name,bytes);}
      catch(error){
       try{asset=await openReframedItemPreview(templates,name,bytes);}
       catch{throw error;}
      }
     }
    }else if(selected==='petz4')asset=matchLegacyTemplate(bytes,true)??openItemPreview(kind,name,bytes);
    else{
     const normalized=kind==='toy'&&ext==='.toyz'?name.slice(0,-1):name;
     try{asset=await appearanceDraft({...templates,target:selected},normalized,bytes);}
     catch(error){
      try{asset=openItemPreview(kind,normalized,bytes);}
      catch{throw error;}
     }
    }
   }else if(moduleKind(kind)){
    if(isReframedBreedBytes(bytes)){
     if(selected==='petz4')asset=await openReframedBreedPreview(templates,name,bytes);
     else{
      try{asset=await appearanceDraft({...templates,target:selected},name,bytes);}
      catch(error){
       try{asset=await openReframedBreedPreview(templates,name,bytes);}
       catch{throw error;}
      }
     }
    }else if(selected==='petz4'){
     try{asset=reopenLegacyAsset({kind,bytes});}
     catch(error){
      try{asset=openBreedPreview(kind,name,bytes);}
      catch{throw error;}
     }
    }else{
     try{asset=await appearanceDraft({...templates,target:selected},name,bytes);}
     catch(error){
      let reopened=null;
      if(error instanceof CustomBreedError&&error.code==='name-mismatch'){
       try{reopened=await appearanceDraft({...templates,target:selected},localFileName(error.detail+ext,kind),bytes);}
       catch{}
      }
      if(reopened)asset=reopened;
      else{
       try{asset=openBreedPreview(kind,name,bytes);}
       catch{throw error;}
      }
     }
    }
   }else if(kind==='texture'||kind==='music'||kind==='skin'||(modern&&(kind==='palette'||kind==='sound'||kind==='playscene'))){
    if(localFileNeedsBreedTools(name,bytes,folders[kind]))await loadLocalBreedTools();
    const found=identifyLocalFile(name,bytes,{folder:folders[kind]});
    if(found.kind!==kind)throw Error('Choose a valid '+kind+' file.');
    const fileBytes=kind==='playscene'&&isReframedPlaysceneBytes(found.bytes)?compileReframedPlaysceneToEnv(found.bytes).bytes:found.bytes;
    asset=await reopen({kind,name:found.name,bytes:fileBytes},selected,templates);
   }else asset=await reopen({kind,name,bytes},selected,templates);
   if(selected!==target||epoch!==sessionEpoch)throw Error('The active session or game target changed. Open the file again.');
   return stage(asset);
  },
  exportFile:id=>targetFile(get(id),target),exportBundle:(ids,options)=>bundle({...context,target},Array.isArray(ids)?ids:[ids],options),importPet(name,bytes){
  if(!/^[^\\/:*?"<>|\x00-\x1f]+\.pet$/i.test(name)&&!(isReframedPetSaveBytes(bytes)&&/^[^\\/:*?"<>|\x00-\x1f]+\.json$/i.test(name)))throw Error('Choose a Petz save.');
  // A browser download can have a suffix or a different name. Petz uses the
  // name in the save for both its roster and the Test Pen.
  return stage(petDraft(bytes));
 }};
}
