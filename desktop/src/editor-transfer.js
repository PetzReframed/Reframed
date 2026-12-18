import {changedResources,reopenBreed} from './editor-assets.js';
import {inspectItemFile} from '../../web/petz/browser-item-file.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';
import {assetHash,folders} from './editor-install.js';
import {checkKind,hexSetup,retailVoiceEntries,targetFile} from './editor-target.js';
import {inspectExtra} from './editor-extras.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';
import {createBackupArchiveWriter} from '../../web/shared/browser-file-backup.js';
import {editablePetForPetz5} from '../../web/petz/browser-export-target.js';
import {savedPetFilename} from './editor-pets.js';

const max=16*1024*1024,chunk=384*1024;
const id={type:'string',pattern:'^draft-[0-9]+$'},uploadId={type:'string',pattern:'^upload-[0-9]+$'};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const data={type:'string',minLength:4,maxLength:chunk*4/3,description:'Base64 without a data URL. Each chunk is encoded separately.'};
const read={offset:integer(0,40*1024*1024),length:integer(1,chunk)};
const tool=(name,description,properties,required)=>({name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}});
export const transferTools=[
 tool('upload_chunk','Stage input bytes in memory only. First call includes size in bytes. Continue with the returned uploadId and next offset. Use import_asset or an authoring tool when complete, then discard_upload.',{uploadId,size:integer(1,max),offset:integer(0,max),data},['data']),
 tool('discard_upload','Release a temporary upload. Completed drafts stay available.',{uploadId},['uploadId']),
 tool('import_appearance','Reopen an exported Petz 5 or Reframed .cat, .dog, .toy, .clo, .pig or .bunny appearance by its original filename and uploadId. Pig.dog and Bunny.cat are accepted too. Only appearance differences against the installed template are allowed. Supply any loose textures separately.',{name:{type:'string',minLength:1,maxLength:128},uploadId},['name','uploadId']),
 tool('import_asset','Stage a checked Petz 4 or 5 pet, palette, texture, voice, Case skin, custom playscene or song. Supply one of data or uploadId. Pet names come from the file. Other files require a filename including extension. For a .toy use kind toy to stage a read-only copy for pen_run. Use import_appearance for editable appearance files.',{
  kind:{type:'string',enum:['pet','toy','palette','texture','sound','skin','music','playscene']},name:{type:'string',maxLength:128},data,uploadId
 },['kind']),
 tool('export_asset','Read a shared draft in the selected game format. Returns base64, total byte size and SHA-256. Continue at nextOffset until null. No file paths or installed library access.',{assetId:id,...read},['assetId']),
 tool('export_bundle','Read a ZIP of selected drafts in the target formats. Linked breeds, textures, garments, palettes and voices are included. Add other dependencies by ID. Retail bundles use game-relative paths. Pass the same ordered assetIds with nextOffset for each chunk.',{assetIds:{type:'array',minItems:1,maxItems:32,uniqueItems:true,items:id},...read},['assetIds'])
];

function decode(value){
 if(typeof value!=='string'||!value.length||value.length%4||value.length>chunk*4/3||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Supply a base64 chunk of up to 384 KiB.');
 return Uint8Array.from(atob(value),c=>c.charCodeAt(0));
}

function encode(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

export function createTransfers(){
 const uploads=new Map();
 let serial=0;
 function upload(id){
  const row=uploads.get(id);
  if(!row||row.used!==row.bytes.length)throw Error('Choose a complete upload from this session.');
  return row.bytes.slice();
 }
 function write({uploadId,size,offset=0,data}){
  const part=decode(data);
  if(uploadId===undefined){
   const total=[...uploads.values()].reduce((sum,row)=>sum+row.bytes.length,0);
   if(!Number.isSafeInteger(size)||size<part.length||size>max||offset!==0)throw Error('Start at offset 0 with the full size, up to 16 MiB.');
   if(uploads.size>=32||size+total>max)throw Error('Temporary storage is full. Use discard_upload.');
   uploadId='upload-'+(++serial);
   uploads.set(uploadId,{bytes:new Uint8Array(size),used:0});
  }
  const row=uploads.get(uploadId);
  if(!row||row.used!==offset||part.length+offset>row.bytes.length||size!==undefined&&size!==row.bytes.length)throw Error('Use the next upload offset and keep the original size.');
  row.bytes.set(part,offset);row.used+=part.length;
  return {uploadId,size:row.bytes.length,nextOffset:row.used,complete:row.used===row.bytes.length};
 }
 async function call(tool,args,context){
  if(tool==='upload_chunk')return write(args);
  if(tool==='discard_upload'){
   if(!uploads.delete(args.uploadId))throw Error('Unknown upload.');
   return {discarded:true};
  }
  if(tool==='import_appearance')return context.stage(await appearanceDraft(context,args.name,upload(args.uploadId)));
  if(tool==='import_asset'){
   const {kind,name,data,uploadId}=args;
   checkKind(context.target,kind);
   if((data===undefined)===(uploadId===undefined))throw Error('Choose either data or uploadId.');
   const bytes=data===undefined?upload(uploadId):decode(data);
   if(kind==='pet')return context.stage(petDraft(bytes));
   if(kind==='toy')return context.stage(previewToy(name,bytes));
   if(!['palette','texture','sound','skin','music','playscene'].includes(kind)||!name)throw Error('Choose a supported data file and give its filename.');
   const asset={kind,name,bytes};
   if(kind==='playscene')inspectExtra(asset);
   else{
    if(kind==='palette')await loadLocalBreedTools();
    checkLocalFile(folders[kind],name,bytes);
    if(kind==='texture'&&bytes[28]===8&&indexedBitmap(bytes).indices.includes(253))asset.transparentIndex=253;
   }
   return context.stage(asset);
  }
  const file=tool==='export_bundle'?await bundle(context,args.assetIds):await targetFile(context.get(args.assetId),context.target);
  const {offset=0,length=chunk}=args;
  if(offset>=file.bytes.length)throw Error('Offset is outside this file.');
  const end=Math.min(offset+length,file.bytes.length);
  return {target:context.target,name:file.name,size:file.bytes.length,sha256:await assetHash(file.bytes),lost:file.lost,
   hexOptions:offset===0?(tool==='export_bundle'?file.hexOptions:hexSetup(context.target,[context.get(args.assetId)])):undefined,
   offset,nextOffset:end===file.bytes.length?null:end,data:encode(file.bytes.subarray(offset,end))};
 }
 return {call,upload,clear:()=>uploads.clear()};
}

// Only the worker mounts the visuals, after comparison with the installed
// original. A recognized behavior never grants permission to export code.
export function previewToy(name,bytes){
 if(!/^[^\\/:*?"<>|\x00-\x1f]+\.toy$/i.test(name))throw Error('Supply a .toy filename.');
 const {templateId,petz4}=inspectItemFile(name,bytes,true);
 if(!trialToy(templateId))throw Error('Choose a toy that supports live trials.');
 return {kind:'toy',name,bytes,petz4,templateId,previewOnly:true};
}

export async function appearanceDraft(context,name,bytes,adjectives){
 if(context.target==='petz4')throw Error('Choose Reframed or Petz 5 to reopen a saved appearance.');
 const leaf=name.toLowerCase();
 const hosted=PETZ_HOSTED_SPECIES.find(row=>[row.original,row.breed+row.extension].some(file=>file.toLowerCase()===leaf));
 if(!hosted&&/\.(cat|dog)$/.test(leaf))return reopenBreed(context,name,bytes);
 const kind=hosted?.animal??(leaf.endsWith('.clo')?'clothes':leaf.endsWith('.toy')?'toy':null);
 if(!kind)throw Error('Choose a toy, clothing or breed appearance exported by the editor.');
 const file=hosted?hosted.breed+hosted.extension:name;
 const template=(await context.templates(kind)).find(row=>row.name.toLowerCase()===file.toLowerCase());
 if(!template)throw Error('Use the original template filename.');
 const asset={kind,name:template.name,templateId:template.id,bytes,...(adjectives?{adjectives}:{})};
 // Derive every editable range from the installed original before staging.
 changedResources(asset,await context.template(kind,template.id));
 return asset;
}

export function petDraft(bytes){
 const data=editablePetForPetz5(bytes);
 return {kind:'pet',name:savedPetFilename(data),bytes:data};
}

const retailFolders={
 pet:'Adopted Petz',music:'Resource/Songz',skin:'Skinz',playscene:'Resource/Area',
 cat:'Resource/Catz',bunny:'Resource/Catz',dog:'Resource/Dogz',pig:'Resource/Dogz',
 wallpaper:'Resource/Wallpaper',toy:'Resource/Toyz',clothes:'Resource/Clothes',palette:'Resource/Palettes',texture:'Art/Textures'
};

export async function bundle(context,ids){
 if(!Array.isArray(ids)||!ids.length||ids.length>32||new Set(ids).size!==ids.length)throw Error('Choose distinct draft IDs.');
 const writer=createBackupArchiveWriter(),seen=new Set(),lost=[];
 const drafts=ids.map(id=>context.get(id)),selected=new Set(drafts);
 for(const draft of drafts)for(const file of context.supportFor(draft))selected.add(file);
 function add(path,bytes){
  if(path.split('/').some(name=>!name||/[\\:*?"<>|\x00-\x1f]|[. ]$/.test(name))||seen.has(path.toLowerCase()))
   throw Error('Choose distinct, safe filenames for the bundle.');
  seen.add(path.toLowerCase());
  writer.add(path,{bytes});
 }
 for(const asset of selected){
  if(context.target!=='reframed'&&asset.kind==='sound'){
   for(const {name,bytes} of retailVoiceEntries(asset))add(name,bytes);
   continue;
  }
  const {name,bytes,lost:omitted=[]}=await targetFile(asset,context.target);
  for(const code of omitted)lost.push({code,name});
  if(name.includes('/'))throw Error('Choose a filename without directories.');
  // File Manager identifies loose textures by folder. Retail games follow the LNZ path.
  const folder=context.target==='reframed'?(asset.kind==='texture'?'Resource/Textures/':''):retailFolders[asset.kind]+'/';
  add(folder+name,bytes);
 }
 return {name:context.target+'-assets.zip',lost,hexOptions:hexSetup(context.target,[...selected]),bytes:new Uint8Array(await new Blob(writer.finish()).arrayBuffer())};
}
