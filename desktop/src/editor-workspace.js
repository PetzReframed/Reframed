import {createAssetTools,inspectAsset,renderAsset,changedResources} from './editor-assets.js';
import {createPetTools} from './editor-pets.js';
import {createSoundTools} from './editor-sounds.js';
import {assetHash,overrideKind} from './editor-install.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const assetId={type:'string',pattern:'^draft-[0-9]+$'};
const tool=(name,description,properties={},required=[])=>({
 name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
});
const penTools=[
 tool('list_drafts','List editable copies in this workbench and their positions. Installed files and player saves are private.'),
 tool('validate_asset','Recheck the staged bytes with Petz readers. Returns file size, format and SHA-256.',{assetId},['assetId']),
 tool('pen_place','Place or move a draft in a 640 by 400 test pen. x,y are bottom center. For a pet choose a pose, optional palette or texture and texture slot. Rotate pets in degrees with yaw (turn), pitch (tip) and roll (spin). Preview blinks with eyeClosure from 0 (open) to 100 (closed), default 20. For a toy, supply resource and sequence from inspect_toy_sprites to select a frame within that sequence. Breed icons are static. Returns the resulting PNG.',{
  resource:{type:'string',minLength:1,maxLength:128},sequence:{type:'string',minLength:1,maxLength:128},
  assetId,x:integer(0,640),y:integer(0,400),size:integer(32,320),animation:integer(0,65535),frame:integer(0,65535),eyeClosure:integer(0,100),yaw:integer(-360,360),pitch:integer(-360,360),roll:integer(-360,360),paletteId:assetId,textureId:assetId,textureIndex:integer(0,255)
 },['assetId']),
 tool('pen_run','Show a staged .pet and an optional edited starter toy or seed packet in a private Test Pen. Drag seeds out to plant them anywhere in the pen. The trial ends after five minutes. Pass any required staged cat, dog, palette, texture, pig, bunny or already-worn clothing drafts in supportIds. Use pen_watch to view the trial and pen_end to remove the live pet.',{
  assetId,toyId:assetId,supportIds:{type:'array',items:assetId,maxItems:16,uniqueItems:true}
 },['assetId']),
 tool('pen_watch','Get the current game tick and a PNG of the running trial.'),
 tool('pen_end','Remove the live pet and toy, discard trial changes and keep the Test Pen open.'),
 tool('pen_view','See the test pen as a PNG and list its contents. Only the test area is captured.'),
 tool('pen_clear','Take one draft or every draft out of the pen. Keep their files.',{assetId}),
 tool('discard_draft','Discard a staged copy. This cannot remove a file kept by the player.',{assetId},['assetId']),
 tool('request_install','Select a verified draft for player review. Only the player can click Install. No files are written by this call.',{assetId},['assetId'])
];
const text=value=>({type:'text',text:JSON.stringify(value)});
const describe=({assetId,kind,name,bytes,templateId})=>({assetId,kind,name,size:bytes.length,templateId});
const idle=new AbortController().signal;
const abortIfClosed=signal=>{if(signal.aborted)throw Error('The editor session ended.');};

export function createWorkspace({application,templates,pen,trial,change}){
 const drafts=new Map(),positions=new Map();
 let serial=0;
 function get(id,kind){
  const asset=drafts.get(id);
  if(!asset||kind&&asset.kind!==kind)throw Error('Choose an existing '+(kind??'asset')+' draft.');
  return asset;
 }
 function drop(id){
  get(id);
  drafts.delete(id);
  clear(id);
  for(const [other,position] of positions)if(position.paletteId===id||position.textureId===id)clear(other);
  change('removed',id);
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
  if(drafts.size>=32||bytes+asset.bytes.length>32*1024*1024)throw Error('Draft storage is full. Discard an unused draft.');
  const item={...asset,assetId:'draft-'+(++serial)};
  drafts.set(item.assetId,item);
  change('added',item.assetId);
  return describe(item);
 }
 const context={...templates,application,stage,get};
 const pet=createPetTools(context);
 const groups=[createPetTools,createAssetTools,createSoundTools].map(create=>({create,tools:create(context).tools}));
 const tools=[...groups.flatMap(group=>group.tools),...penTools];
 const list=()=>[...drafts.values()].map(asset=>({...describe(asset),position:positions.get(asset.assetId)}));
 async function validate(asset){
  if(asset.kind==='pet')readLocalSavedPet(asset.bytes);
  else if(asset.kind==='sound')readBrowserPetSoundFolder(asset.bytes);
  else{
   inspectAsset(asset);
   if(overrideKind(asset.kind))changedResources(asset,await templates.template(asset.kind,asset.templateId));
  }
  return {...describe(asset),sha256:await assetHash(asset.bytes)};
 }
 async function place(args,signal=idle){
  const asset=get(args.assetId);
  if(asset.kind==='sound')throw Error('Select this sound pack in the workbench and press Play.');
  await trial.stop();
  abortIfClosed(signal);
  const previous=positions.get(args.assetId);
  if(!previous&&positions.size>=12)throw Error('Clear space in the pen first.');
  const options={x:320,y:352,size:asset.kind==='pet'?234:asset.kind==='toy'?72:148,...previous,...args};
  if(args.resource!==undefined||args.sequence!==undefined){
   if(asset.kind!=='toy'||!args.resource||!args.sequence)throw Error('Choose a toy resource and sequence.');
   options.frame=args.frame??0;
  }else if(args.frame!==undefined){
   delete options.resource;
   delete options.sequence;
  }
  const {size,paletteId,textureId,textureIndex,frame,animation,eyeClosure,yaw,pitch,roll}=options;
  const palette=paletteId===undefined?undefined:get(paletteId,'palette');
  const texture=textureId===undefined?undefined:get(textureId,'texture');
  const image=asset.kind==='pet'
   ?await pet.renderPet(asset,{width:size,height:size,palette,texture,textureIndex,frame,animation,eyeClosure,yaw,pitch,roll})
   :renderAsset(asset,{frame:frame??0,resource:options.resource,sequence:options.sequence,palette:palette?readPaletteFile(palette.bytes):asset.templateId?await templates.palette():undefined,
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
   if(prop.type==='integer'&&(!Number.isSafeInteger(value)||value<prop.minimum||value>prop.maximum))throw Error('Out of range: '+key);
   if(prop.type==='string'&&typeof value!=='string')throw Error('Expected text for '+key+'.');
  }
  if(['pen_end','pen_clear','discard_draft','request_install','pet_create','pet_breeds'].includes(name)){
   await trial.stop();
   abortIfClosed(signal);
  }
  const group=groups.find(group=>group.tools.some(tool=>tool.name===name));
  if(group){
   // A late response from a stopped client must not publish a new draft.
   const session={...context,stage:asset=>{abortIfClosed(signal);return stage(asset);}};
   const actions=group.create(session);
   return {content:[text(await actions.call(name,args))]};
  }
  const {assetId:id}=args;
  if(name==='pen_run'){
   const {toyId,supportIds=[]}=args;
   if(!Array.isArray(supportIds)||supportIds.length>16||new Set(supportIds).size!==supportIds.length||supportIds.includes(toyId))
    throw Error('Choose up to 16 distinct supporting drafts.');
   const toy=toyId===undefined?undefined:get(toyId,'toy');
   return {content:[text(await trial.run(get(id,'pet'),toy,signal,supportIds.map(value=>get(value))))]};
  }
  if(name==='pen_watch'){
   const {tick,data}=trial.view();
   return {content:[text({tick}),{type:'image',mimeType:'image/png',data}]};
  }
  if(name==='pen_place')await place(args,signal);
  if(name==='discard_draft')drop(id);
  if(name==='pen_clear'){if(id!==undefined)get(id);clear(id);}
  if(name==='validate_asset'||name==='request_install'){
   const details=await validate(get(id));
   abortIfClosed(signal);
   if(name==='request_install'){get(id);change('review',id);details.status='Awaiting player approval';}
   return {content:[text(details)]};
  }
  const content=[text(list())];
  if(name==='pen_place'||name==='pen_view')content.push({type:'image',mimeType:'image/png',data:pen.image()});
  return {content};
 }
 return {tools,invoke,get,drop,place,clear,list,validate,importPet(name,bytes){
  if(!/^[^\\/:*?"<>|\x00-\x1f]+\.pet$/i.test(name))throw Error('Choose a Petz save.');
  // A browser download can have a suffix or a different name. Petz uses the
  // name in the save for both its roster and the Test Pen.
  return stage({kind:'pet',name:readLocalSavedPet(bytes).name+'.pet',bytes});
 }};
}
