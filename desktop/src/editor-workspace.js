import {createAssetTools,inspectAsset,renderAsset,changedResources} from './editor-assets.js';
import {createTraitTools} from './editor-traits.js';
import {createOutfitTools} from './editor-outfit.js';
import {createPetTools} from './editor-pets.js';
import {createSoundTools} from './editor-sounds.js';
import {createExtraTools,isExtraKind,inspectExtra,renderExtra} from './editor-extras.js';
import {breedsForTarget,checkKind,forTarget,petOutput,profile,retailVoiceEntries,targetFile} from './editor-target.js';
import {appearanceDraft,bundle,createTransfers,petDraft,transferTools} from './editor-transfer.js';
import {petPictures,portraitTools} from './editor-portrait.js';
import {assetHash,overrideKind} from './editor-install.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const assetId={type:'string',pattern:'^draft-[0-9]+$'};
const paletteChoice={anyOf:[assetId,{const:'original'}]};
const tool=(name,description,properties={},required=[])=>({
 name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
});
const penTools=[
 tool('list_drafts','List editable copies in this workbench and their positions. Installed files and player saves are private.'),
 tool('validate_asset','Check the draft and linked files for the selected game. Returns the main file size, format and SHA-256.',{assetId},['assetId']),
 tool('pen_place','Place or move a draft in a 640 by 400 test pen. x,y are bottom center. For a pet choose a pose, optional palette or texture and texture slot. Rotate pets in degrees with yaw (turn), pitch (tip) and roll (spin). Preview blinks with eyeClosure from 0 (open) to 100 (closed), default 20. For a toy or clothing sprite, supply resource and sequence from inspect_toy_sprites to select a frame within that sequence. For filmstrips pass resource from inspect_filmstrip and frame without a sequence. Breed icons are static. Returns the resulting PNG.',{
  resource:{type:'string',minLength:1,maxLength:128},sequence:{type:'string',minLength:1,maxLength:128},
  assetId,stage:{type:'string',enum:['adult','juvenile']},x:integer(0,640),y:integer(0,400),size:integer(32,320),animation:integer(0,65535),frame:integer(0,65535),eyeClosure:integer(0,100),yaw:integer(-360,360),pitch:integer(-360,360),roll:integer(-360,360),paletteId:assetId,textureId:assetId,textureIndex:integer(0,255)
 },['assetId']),
 tool('pen_run','Show a staged .pet and an optional toy marked liveTrial by list_asset_templates in a private Test Pen. Use toyId for an edited draft or toyTemplateId to try a stock toy with a palette. Drag seeds out to plant them anywhere in the pen. The trial ends after five minutes. Linked breeds, textures, clothing, palettes and voices are included automatically. Pass one palette and one voice to try them without changing settings. Other supportIds may include cat, dog, texture, pig, bunny or already-worn clothing drafts. In itemPalettes use a selected toy or worn clothing templateId. Pass paletteId for the item and optionally addballzId for its extra balls. Each takes a palette draft ID or "original". Omitted extra balls follow the item. These settings apply only to the trial. Use pen_watch to view the trial and pen_end to remove the live pet.',{
  assetId,toyId:assetId,toyTemplateId:{type:'string',maxLength:128},itemPalettes:{type:'array',maxItems:18,items:{type:'object',additionalProperties:false,
   properties:{templateId:{type:'string',maxLength:128},paletteId:paletteChoice,addballzId:paletteChoice},
   required:['templateId'],anyOf:[{required:['paletteId']},{required:['addballzId']}]}
  },supportIds:{type:'array',items:assetId,maxItems:16,uniqueItems:true}
 },['assetId']),
 tool('pen_watch','Get the current game tick and a PNG of the running trial.'),
 tool('pen_end','Remove the live pet and toy, discard trial changes and keep the Test Pen open.'),
 tool('pen_view','See the test pen as a PNG and list its contents. Only the test area is captured.'),
 tool('pen_clear','Take one draft or every draft out of the pen. Keep their files.',{assetId}),
 tool('discard_draft','Discard an unlinked staged copy. Remove dependent drafts first. Files kept by the player are unaffected.',{assetId},['assetId']),
 tool('request_install','Select a verified draft for player review. Only the player can click Install. No files are written by this call.',{assetId},['assetId'])
];
const text=value=>({type:'text',text:JSON.stringify(value)});
const describe=({assetId,kind,name,bytes,templateId})=>({assetId,kind,name,size:bytes.length,templateId});
const idle=new AbortController().signal;
const abortIfClosed=signal=>{if(signal.aborted)throw Error('The editor session ended.');};

export function createWorkspace({application,templates,pen,trial,change}){
 const drafts=new Map(),positions=new Map(),transfers=createTransfers();
 let target='reframed';
 let serial=0;
 function get(id,kind){
  const asset=drafts.get(id);
  if(!asset||kind&&asset.kind!==kind)throw Error('Choose an existing '+(kind??'asset')+' draft.');
  return asset;
 }
 function drop(id){
  const item=get(id);
  const users=[...drafts.values()].filter(draft=>supportFor(draft).includes(item));
  if(users.length)throw Error('Still linked to '+users.map(draft=>draft.name+' ('+draft.assetId+')').join(', ')+'. Discard those drafts first.');
  drafts.delete(id);
  clear(id);
  for(const [other,position] of positions)if(position.paletteId===id||position.textureId===id)clear(other);
  change('removed',id);
 }
 function supportFor(asset,ids=[],toy){
  const support=new Set([...ids,...Object.values(asset.clothingDrafts??{})]);
  if(asset.breedDraft)support.add(asset.breedDraft);
  if(asset.paletteDraft&&!ids.some(id=>get(id).kind==='palette'))support.add(asset.paletteDraft);
  if(asset.soundDraft&&!ids.some(id=>get(id).kind==='sound'))support.add(asset.soundDraft);
  for(const draft of [asset,toy,...[...support].map(id=>get(id))]){
   for(const id of Object.values(draft?.textureDrafts??{}))support.add(id);
  }
  const files=[...support].map(id=>get(id));
  const textures=files.filter(file=>file.kind==='texture');
  if(new Set(textures.map(file=>file.name.toLowerCase())).size<textures.length)
   throw Error('Each linked texture revision must have a distinct filename.');
  return files;
 }
 function clear(id){
  pet.clearPreview(id);
  if(id===undefined)positions.clear();
  else positions.delete(id);
  pen.clear(id);
 }
 function stage(asset){
  const bytes=[...drafts.values()].reduce((n,item)=>n+item.bytes.length,0);
  if(!(asset.bytes instanceof Uint8Array)||!asset.bytes.length)throw Error('No asset data.');
  checkKind(target,asset.kind);
  // A linked file may have been discarded while an asynchronous edit was running.
  supportFor(asset);
  if(asset.kind==='pet')petOutput(asset.bytes,target);
  if(drafts.size>=32||bytes+asset.bytes.length>32*1024*1024)throw Error('Draft storage is full. Discard an unused draft.');
  const item={...asset,assetId:'draft-'+(++serial)};
  drafts.set(item.assetId,item);
  change('added',item.assetId);
  return describe(item);
 }
 const context={...templates,application,stage,get,supportFor,upload:transfers.upload,get target(){return target;}};
 const pet=createPetTools(context);
 const groups=[createPetTools,createAssetTools,createSoundTools,createExtraTools,createOutfitTools,createTraitTools].map(create=>({create,tools:create(context).tools}));
 const catalog=[tool('editor_target','Read the selected game and compatibility limits.'),...groups.flatMap(group=>group.tools),...portraitTools,...transferTools,...penTools];
 const tools=forTarget(catalog,target);
 function setTarget(value){
  const next=forTarget(catalog,value);
  tools.splice(0,tools.length,...next);
  target=value;
 }
 const list=()=>[...drafts.values()].map(asset=>({...describe(asset),position:positions.get(asset.assetId)}));
 async function validate(asset,game=target){
  if(asset.kind==='pet')readLocalSavedPet(asset.bytes);
  else if(asset.kind==='sound')readBrowserPetSoundFolder(asset.bytes);
  else if(isExtraKind(asset.kind))inspectExtra(asset);
  else{
   inspectAsset(asset);
   if(!asset.petz4&&overrideKind(asset.kind))changedResources(asset,await templates.template(asset.kind,asset.templateId));
  }
  const file=await targetFile(asset,game),linked=supportFor(asset);
  for(const item of linked){
   try{
    if(item.kind==='sound'&&game!=='reframed')retailVoiceEntries(item);
    else await targetFile(item,game);
   }catch(error){throw Error(item.name+': '+error.message+' Export the main file alone or change the target.');}
  }
  return {...describe(asset),target:game,dependencies:linked.map(describe),name:file.name,size:file.bytes.length,lost:file.lost,sha256:await assetHash(file.bytes)};
 }
 async function place(args,signal=idle){
  const asset=get(args.assetId);
  if(asset.kind==='sound'||asset.kind==='music')throw Error('Select this sound pack in the workbench and press Play.');
  await trial.stop();
  abortIfClosed(signal);
  const previous=positions.get(args.assetId);
  if(!previous&&positions.size>=12)throw Error('Clear space in the pen first.');
  const options={x:320,y:352,size:asset.kind==='pet'?234:asset.kind==='toy'?72:148,...previous,...args};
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
  const image=asset.kind==='pet'
   ?await pet.renderPet(asset,{width:size,height:size,stage:options.stage,palette,texture,textureIndex,frame,animation,eyeClosure,yaw,pitch,roll})
   :isExtraKind(asset.kind)?renderExtra(asset,{frame:frame??0}):renderAsset(asset,{frame:frame??0,resource:options.resource,sequence:options.sequence,palette:palette?readPaletteFile(palette.bytes):asset.templateId||asset.petz4?await templates.palette():undefined,
      templateBytes:asset.templateId?await templates.template(asset.kind,asset.templateId):undefined});
  abortIfClosed(signal);
  get(args.assetId);
  pen.place(options,image);
  positions.set(args.assetId,{...options,frames:image.frames,source:image.source,swatches:image.swatches?.filter(entry=>entry.changed)});
  change('placed',args.assetId);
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
  }
  if(name==='editor_target')return {content:[text(profile(target))]};
  if(['pen_end','pen_clear','discard_draft','request_install','pet_create','pet_breeds','pet_portrait','pet_views','pet_poses'].includes(name)){
   await trial.stop();
   abortIfClosed(signal);
  }
  const group=groups.find(group=>group.tools.some(tool=>tool.name===name));
  // A late response from a stopped client must not publish a new draft.
  const session={...context,stage:asset=>{abortIfClosed(signal);return stage(asset);}};
  if(transferTools.some(tool=>tool.name===name))return {content:[text(await transfers.call(name,args,session))]};
  if(portraitTools.some(tool=>tool.name===name))return petPictures(name,args,session,pet,signal);
  if(group){
   const result=await group.create(session).call(name,args);
   if(name==='pet_breeds')result.breeds=breedsForTarget(result.breeds,target);
   return {content:[text(result)]};
  }
  const {assetId:id}=args;
  if(name==='pen_run'){
   const {toyId,toyTemplateId,supportIds=[]}=args;
   if(!Array.isArray(supportIds)||supportIds.length>16||new Set(supportIds).size!==supportIds.length||supportIds.includes(toyId))
    throw Error('Choose up to 16 distinct supporting drafts.');
   if(toyTemplateId!==undefined&&toyId!==undefined)throw Error('Use either toyId or toyTemplateId.');
   if(toyTemplateId!==undefined&&(!trialToy(toyTemplateId)||!(await templates.templates('toy')).some(row=>row.id===toyTemplateId)))
    throw Error('Choose a stock toy marked liveTrial.');
   const toy=toyTemplateId!==undefined?{kind:'toy',templateId:toyTemplateId,stock:true}:toyId===undefined?undefined:get(toyId,'toy');
   const asset=get(id,'pet');
   const {itemPalettes=[]}=args;
   if(!Array.isArray(itemPalettes)||itemPalettes.length>18)throw Error('Choose up to 18 item palettes.');
   const resolve=id=>id===undefined?undefined:id==='original'?'':get(id,'palette');
   const items=itemPalettes.map(row=>{
    const {templateId,paletteId,addballzId}=row??{};
    if(!templateId||typeof templateId!=='string'||templateId.length>128||paletteId===undefined&&addballzId===undefined||
       Object.keys(row).some(key=>!['templateId','paletteId','addballzId'].includes(key)))throw Error('Choose an item template and palette.');
    return {templateId,palette:resolve(paletteId),addballz:resolve(addballzId)};
   });
   return {content:[text(await trial.run(asset,toy,signal,supportFor(asset,supportIds,toy),items))]};
  }
  if(name==='pen_watch'){
   const {tick,data}=trial.view();
   return {content:[text({tick}),{type:'image',mimeType:'image/png',data}]};
  }
  if(name==='pen_place')await place(args,signal);
  if(name==='discard_draft')drop(id);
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
  const content=[text(list())];
  if(name==='pen_place'||name==='pen_view')content.push({type:'image',mimeType:'image/png',data:pen.image()});
  return {content};
 }
 return {tools,invoke,get,drop,place,clear,list,validate,setTarget,supportFor,clearUploads:transfers.clear,
  async importAppearance(name,bytes){
   const selected=target;
   const asset=await appearanceDraft(context,name,bytes);
   if(selected!==target)throw Error('The game target changed. Open the file again.');
   return stage(asset);
  },
  exportFile:id=>targetFile(get(id),target),exportBundle:id=>bundle({...context,target},[id]),importPet(name,bytes){
  if(!/^[^\\/:*?"<>|\x00-\x1f]+\.pet$/i.test(name))throw Error('Choose a Petz save.');
  // A browser download can have a suffix or a different name. Petz uses the
  // name in the save for both its roster and the Test Pen.
  return stage(petDraft(bytes));
 }};
}
