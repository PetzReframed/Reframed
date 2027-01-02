import {renderAsset,reopenBreed,reopenItem} from './editor-assets.js';
import {compileReframedItemToPe,inspectItemFile,isReframedItemBytes,ItemFileError} from '../../web/petz/browser-item-file.js';
import {compileReframedBreedToPe,CustomBreedError,inspectCustomBreedFile,isReframedBreedBytes,matchBreedProgram,readBreedModule,readItemModule} from '../../web/petz/custom-breed-file.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';
import {assetHash,folders} from './editor-install.js';
import {checkKind,hexSetup,retailVoiceEntries,targetFile} from './editor-target.js';
import {inspectExtra} from './editor-extras.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {checkLocalFile,identifyLocalFile,loadLocalBreedTools,localFileName,localFileNeedsBreedTools} from '../../web/petz/browser-local-files-types.js';
import {createBackupArchiveWriter} from '../../web/shared/browser-file-backup.js';
import {editablePetForPetz5} from '../../web/petz/browser-export-target.js';
import {compileReframedPlaysceneToEnv,isReframedPlaysceneBytes} from '../../web/petz/reframed-playscene-format.js';
import {compileReframedPetToBinary,isReframedPetSaveBytes} from '../../web/petz/reframed-pet-save.js';
import {savedPetFilename} from './editor-pets.js';

const max=16*1024*1024,chunk=384*1024;
const id={type:'string',pattern:'^draft-[0-9]+$'},uploadId={type:'string',pattern:'^upload-[0-9]+$'};
const workPath={type:'string',minLength:1,maxLength:240,description:'Relative file path inside the MCP work folder.'};
const exportFileName={type:'string',minLength:1,maxLength:128,description:'Optional output filename inside the MCP exports folder.'};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const data={type:'string',minLength:4,maxLength:chunk*4/3,description:'Base64 without a data URL. Each chunk is encoded separately.'};
const read={offset:integer(0,40*1024*1024),length:integer(1,chunk)};
const exportOptions={
 fileName:exportFileName,
 saveToExportFolder:{type:'boolean',description:'Write a copy into the MCP work folder exports directory when offset is 0 (default true when available).'},
 includeData:{type:'boolean',description:'Include base64 data in the reply (default true; set false when exporting only to exportFolder).'}
};
const tool=(name,description,properties={},required)=>({name,description,inputSchema:{type:'object',properties,...(required?{required}:{}),additionalProperties:false}});
export const transferTools=[
 tool('list_work_files','List files in the configured MCP work folder and its exports subfolder. Returns workFolder, exportFolder and file metadata.',{
  exportsOnly:{type:'boolean',description:'Only list files inside the exports subfolder.'}
 }),
 tool('stage_work_file','Read a file from the MCP work folder by relative path into an uploadId without base64 transfer. Use the returned uploadId with import_asset, import_appearance, create_texture, create_skin, create_playscene or create_sound_pack.',{
  path:workPath
 },['path']),
 tool('write_work_file','Write a file into the MCP work folder by relative path. Supply exactly one of data (base64), uploadId or assetId.',{
  path:workPath,data,uploadId,assetId:id,overwrite:{type:'boolean'}
 },['path']),
 tool('upload_chunk','Stage input bytes in memory only. First call includes size in bytes. Continue with the returned uploadId and next offset. Use import_asset or an authoring tool when complete, then discard_upload.',{uploadId,size:integer(1,max),offset:integer(0,max),data},['data']),
 tool('discard_upload','Release a temporary upload. Completed drafts stay available.',{uploadId},['uploadId']),
 tool('import_appearance','Reopen an exported Petz 5 or Reframed .cat, .dog, .toy, .clo, .pig, .bunny, .horse, .breed.json/.zip or .toy/.clo .json/.zip file by uploadId (with name) or by workFile from the MCP work folder. Custom names and IDs are preserved, and Pig.dog and Bunny.cat are accepted too. Only appearance and identity differences against the installed template are allowed. Supply any loose textures separately.',{
  name:{type:'string',minLength:1,maxLength:128},uploadId,workFile:workPath
 }),
 tool('import_asset','Stage a checked Petz 4 or 5 pet, palette, texture, voice, Case skin, custom playscene or song. Supply one of data, uploadId or workFile. Pet names come from the file. Other files require a filename including extension (derived automatically from workFile when omitted). For a .toy use kind toy to stage a read-only copy for pen_run. Use import_appearance for editable appearance files.',{
  kind:{type:'string',enum:['pet','toy','palette','texture','sound','skin','music','playscene']},name:{type:'string',maxLength:128},data,uploadId,workFile:workPath
 },['kind']),
 tool('export_asset','Export a shared draft in the selected game format. Automatically writes the file into the MCP work folder exports directory when available (returning exportedPath), and returns base64, total byte size and SHA-256 unless includeData is false. Continue at nextOffset until null.',{
  assetId:id,...read,...exportOptions
 },['assetId']),
 tool('export_bundle','Export a ZIP of selected drafts and their required linked assets (breeds, textures, garments, palettes and voices) in the target formats. Automatically writes the ZIP into the MCP work folder exports directory when available (returning exportedPath), and returns base64 chunks unless includeData is false. Retail bundles use game-relative paths. Pass the same ordered assetIds with nextOffset for each chunk.',{
  assetIds:{type:'array',minItems:1,maxItems:32,uniqueItems:true,items:id},
  includeLinked:{type:'boolean',description:'Include required linked drafts in the ZIP (default true).'},
  ...read,...exportOptions
 },['assetIds'])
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

function checkExportName(value){
 if(typeof value!=='string'||!value.length||value.length>128||/[\\/:*?"<>|\x00-\x1f]|^[. ]|[. ]$/.test(value))
  throw Error('Choose a safe export filename without directories.');
 return value;
}

export function createTransfers(){
 const uploads=new Map();
 let serial=0;
 function upload(id){
  const row=uploads.get(id);
  if(!row||row.used!==row.bytes.length)throw Error('Choose a complete upload from this session.');
  return row.bytes.slice();
 }
 function stageBytes(bytes){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>max)throw Error('Choose a file from 1 byte up to 16 MiB.');
  const total=[...uploads.values()].reduce((sum,row)=>sum+row.bytes.length,0);
  if(uploads.size>=32||bytes.length+total>max)throw Error('Temporary storage is full. Use discard_upload.');
  const nextId='upload-'+(++serial);
  uploads.set(nextId,{bytes:bytes.slice(),used:bytes.length});
  return {uploadId:nextId,size:bytes.length,nextOffset:bytes.length,complete:true};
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
  if(tool==='list_work_files'){
   if(!context.workFolder)throw Error('MCP work folder is unavailable.');
   const listed=await context.workFolder.list();
   const files=args.exportsOnly===true?(listed.files??[]).filter(item=>item.inExports):listed.files??[];
   return {workFolder:listed.workFolder,exportFolder:listed.exportFolder,isDefault:listed.isDefault,files};
  }
  if(tool==='stage_work_file'){
   const bytes=await context.readWorkFile(args.path);
   const staged=stageBytes(bytes);
   return {...staged,path:args.path,sha256:await assetHash(bytes)};
  }
  if(tool==='write_work_file'){
   if(!context.workFolder)throw Error('MCP work folder is unavailable.');
   const sources=[args.data,args.uploadId,args.assetId].filter(v=>v!==undefined);
   if(sources.length!==1)throw Error('Supply exactly one of data, uploadId or assetId.');
   const bytes=args.data!==undefined
    ?decode(args.data)
    :args.uploadId!==undefined
     ?upload(args.uploadId)
     :(await targetFile(context.get(args.assetId),context.target)).bytes;
   return context.workFolder.write(args.path,bytes,{overwrite:args.overwrite!==false});
  }
  if(tool==='upload_chunk')return write(args);
  if(tool==='discard_upload'){
   if(!uploads.delete(args.uploadId))throw Error('Unknown upload.');
   return {discarded:true};
  }
  if(tool==='import_appearance'){
   const hasUpload=args.uploadId!==undefined,hasWork=args.workFile!==undefined;
   if(hasUpload===hasWork)throw Error('Choose either uploadId or workFile.');
   const resolvedName=args.name??(hasWork?args.workFile.split(/[\\/]/).pop():undefined);
   if(typeof resolvedName!=='string'||!resolvedName.length||resolvedName.length>128)
    throw Error('Supply the appearance filename including extension.');
   const bytes=hasWork?await context.readWorkFile(args.workFile):upload(args.uploadId);
   return context.stage(await appearanceDraft(context,resolvedName,bytes));
  }
  if(tool==='import_asset'){
   const {kind,data,uploadId,workFile}=args;
   const name=args.name??(workFile!==undefined?workFile.split(/[\\/]/).pop():undefined);
   checkKind(context.target,kind);
   if([data,uploadId,workFile].filter(v=>v!==undefined).length!==1)throw Error('Choose one of data, uploadId or workFile.');
   const bytes=workFile!==undefined?await context.readWorkFile(workFile):data===undefined?upload(uploadId):decode(data);
   if(kind==='pet')return context.stage(petDraft(bytes));
   if(kind==='toy')return context.stage(openItemPreview('toy',name,bytes));
   if(!['palette','texture','sound','skin','music','playscene'].includes(kind)||!name)throw Error('Choose a supported data file and give its filename.');
   let fileName=name,fileBytes=bytes;
   if(kind==='texture'||kind==='music'||kind==='skin'||kind==='palette'||kind==='sound'||kind==='playscene'){
    if(localFileNeedsBreedTools(name,bytes,folders[kind]))await loadLocalBreedTools();
    const found=identifyLocalFile(name,bytes,{folder:folders[kind]});
    if(found.kind!==kind)throw Error('Choose a valid '+kind+' file.');
    fileName=found.name;fileBytes=found.bytes;
    if(kind==='playscene'&&isReframedPlaysceneBytes(fileBytes)){
     fileBytes=compileReframedPlaysceneToEnv(fileBytes).bytes;
    }
   }
   const asset={kind,name:fileName,bytes:fileBytes};
   if(kind==='playscene')inspectExtra(asset);
   else{
    if(kind==='palette')await loadLocalBreedTools();
    checkLocalFile(folders[kind],fileName,fileBytes);
    if(kind==='texture'&&fileBytes[28]===8&&indexedBitmap(fileBytes).indices.includes(253))asset.transparentIndex=253;
   }
   return context.stage(asset);
  }
  const file=tool==='export_bundle'
   ?await bundle(context,args.assetIds,{includeSupport:args.includeLinked!==false})
   :await targetFile(context.get(args.assetId),context.target);
  const outName=args.fileName!==undefined?checkExportName(args.fileName):file.name;
  if(tool==='export_bundle'&&!/\.zip$/i.test(outName))throw Error('Bundle export fileName must end with .zip.');
  const {offset=0,length=chunk,includeData=true,saveToExportFolder}=args;
  if(!includeData&&offset!==0)throw Error('Omit offset when includeData is false.');
  if(offset>=file.bytes.length)throw Error('Offset is outside this file.');
  const end=Math.min(offset+length,file.bytes.length);
  let saved=null;
  if(offset===0&&saveToExportFolder!==false){
   if(context.workFolder){
    if(saveToExportFolder===true){
     saved=await context.workFolder.writeExport(outName,file.bytes);
    }else if(await context.workFolder.info()){
     saved=await context.workFolder.writeExport(outName,file.bytes);
    }
   }else if(saveToExportFolder===true){
    throw Error('MCP work folder is unavailable.');
   }
  }
  if(!includeData&&!saved)throw Error('MCP work folder is unavailable; keep includeData true to read bytes.');
  return {
   target:context.target,
   name:outName,
   size:file.bytes.length,
   sha256:await assetHash(file.bytes),
   lost:file.lost,
   ...(saved?{exportedPath:saved.fullPath,exportFolder:saved.exportFolder}:{}),
   hexOptions:offset===0?(tool==='export_bundle'?file.hexOptions:hexSetup(context.target,[context.get(args.assetId)])):undefined,
   offset,
   nextOffset:!includeData||end===file.bytes.length?null:end,
   ...(includeData?{data:encode(file.bytes.subarray(offset,end))}:{})
  };
 }
 return {call,upload,stageBytes,clear:()=>uploads.clear()};
}

const blankPalette=new Uint8Array(1024);

// Only the worker mounts the visuals, after comparison with the installed
// original. A recognized behavior never grants permission to export code.
export function previewToy(name,bytes){
 const normalized=typeof name==='string'&&/\.toyz$/i.test(name)?name.slice(0,-1):name;
 if(typeof normalized!=='string'||!/^[^\\/:*?"<>|\x00-\x1f]+\.toy$/i.test(normalized))throw Error('Supply a .toy filename.');
 const {templateId,petz4}=inspectItemFile(normalized,bytes,true);
 if(!trialToy(templateId))throw Error('Choose a toy that supports live trials.');
 return {kind:'toy',name:normalized,bytes,petz4,templateId,previewOnly:true};
}

// A custom or cross-game item can open for read-only preview without executing
// its program. Live Test Pen trials still require a recognized trial template.
export function openItemPreview(kind,name,bytes){
 if(kind!=='toy'&&kind!=='clothes')throw Error('Choose a toy or clothing file.');
 const normalized=kind==='toy'&&typeof name==='string'&&/\.toyz$/i.test(name)?name.slice(0,-1):name;
 if(typeof normalized!=='string'||!new RegExp('^[^\\\\/:*?"<>|\\x00-\\x1f]+\\.'+(kind==='toy'?'toy':'clo')+'$','i').test(normalized))
  throw Error('Supply a '+(kind==='toy'?'.toy':'.clo')+' filename.');
 let module;
 try{module=readItemModule(bytes);}catch{throw Error('The toy or clothing file is damaged or too large.');}
 let info=null;
 try{
  const found=inspectItemFile(normalized,bytes,true);
  if(found.kind===kind)info=found;
 }catch(error){
  if(!(error instanceof ItemFileError))throw error;
 }
 const hasFilmstrip=module.resources.some(r=>r.type==='FLH')&&module.resources.some(r=>r.type==='FLM');
 const hasSprite=module.resources.some(r=>r.type==='SPR');
 const hasIdentity=module.resources.some(r=>r.type==='6'&&r.name==='63')&&module.resources.some(r=>r.type==='10'&&r.name==='1003');
 const hasDefinition=module.resources.some(r=>r.type===(kind==='clothes'?'CLZ':'LNZ'));
 const hasBitmap=module.resources.some(r=>r.type==='BMP');
 if(!hasFilmstrip&&!hasSprite&&!(hasIdentity&&(hasDefinition||hasBitmap)))
  throw Error('No readable filmstrip, sprite or item artwork found in this file.');
 const petz4=info?info.petz4:hasFilmstrip&&!hasSprite;
 const live=kind==='toy'&&info&&!!trialToy(info.templateId);
 const asset={kind,name:normalized,bytes,petz4,previewOnly:true,...(live?{templateId:info.templateId}:{})};
 renderAsset(asset,{palette:blankPalette});
 return asset;
}

export function openBreedPreview(kind,name,bytes){
 if(!['cat','dog','pig','bunny','horse'].includes(kind))throw Error('Choose a breed file.');
 const ext=typeof name==='string'?name.slice(name.lastIndexOf('.')).toLowerCase():'';
 let info=null,actualName=name,petz4=false,actualKind=kind;
 try{
  info=inspectCustomBreedFile(name,bytes);
 }catch(error){
  if(error instanceof CustomBreedError&&error.code==='name-mismatch'){
   try{
    actualName=localFileName(error.detail+ext,kind);
    info=inspectCustomBreedFile(actualName,bytes);
   }catch(again){
    if(!(again instanceof CustomBreedError)||again.code!=='unchanged')throw again;
   }
  }else if(!(error instanceof CustomBreedError)||error.code!=='unchanged')throw error;
 }
 if(info){
  actualKind=info.animal;
  actualName=info.fileName;
  petz4=info.petz4;
 }else{
  const module=readBreedModule(bytes),matched=matchBreedProgram(module,bytes);
  const hosted=PETZ_HOSTED_SPECIES.find(s=>s.original===matched.parent.name);
  actualKind=hosted?.animal??matched.parent.name.slice(-3);
  actualName=hosted?hosted.breed+hosted.extension:matched.parent.name;
  petz4=matched.petz4;
 }
 const asset={kind:actualKind,name:actualName,bytes,petz4,previewOnly:true};
 renderAsset(asset,{palette:blankPalette});
 return asset;
}

export function inspectReframedBreedName(name,bytes){
 try{return inspectCustomBreedFile(name,bytes);}
 catch(error){
  if(error instanceof CustomBreedError&&error.code==='name-mismatch'){
   const suffix=/\.zip$/i.test(String(name))?'.breed.zip':'.breed.json';
   return inspectCustomBreedFile(error.detail+suffix,bytes);
  }
  throw error;
 }
}

async function compileReframedBreed(context,name,bytes){
 const info=inspectReframedBreedName(name,bytes);
 const hosted=PETZ_HOSTED_SPECIES.find(row=>row.original===info.parent);
 const parentName=hosted?hosted.breed+hosted.extension:info.parent;
 const parentKind=info.animal==='horse'?'cat':info.animal;
 const catalog=await context.templates(parentKind);
 const parentRow=catalog.find(row=>
  row.name.toLowerCase()===parentName.toLowerCase()||
  row.name.toLowerCase()===info.parent.toLowerCase()||
  row.id.toLowerCase().endsWith('/'+info.parent.toLowerCase())
 );
 if(!parentRow)throw Error('Missing installed parent breed template '+info.parent+'.');
 const parentBytes=await context.template(parentKind,parentRow.id);
 const compiled=compileReframedBreedToPe(bytes,parentBytes,{target:'petz5',fileName:info.fileName});
 return {info,compiled};
}

async function compileReframedItem(context,name,bytes){
 const info=inspectItemFile(name,bytes,false);
 const catalog=await context.templates(info.kind);
 const template=catalog.find(row=>row.id===info.templateId||row.name.toLowerCase()===info.templateId.split('/').pop().toLowerCase());
 if(!template)throw Error('Use an exported toy or clothing file from a supported template.');
 const templateBytes=await context.template(info.kind,template.id);
 const compiled=compileReframedItemToPe(bytes,templateBytes,{target:'petz5',filename:info.name});
 return {info,template,templateBytes,compiled};
}

export async function openReframedBreedPreview(context,name,bytes){
 const {info,compiled}=await compileReframedBreed(context,name,bytes);
 return openBreedPreview(info.animal,info.fileName,compiled);
}

export async function openReframedItemPreview(context,name,bytes){
 const {info,compiled}=await compileReframedItem(context,name,bytes);
 return openItemPreview(info.kind,info.name,compiled);
}

export async function appearanceDraft(context,name,bytes,adjectives){
 if(context.target==='petz4')throw Error('Choose Reframed or Petz 5 to reopen a saved appearance.');
 if(isReframedBreedBytes(bytes)){
  const {info,compiled}=await compileReframedBreed(context,name,bytes);
  return reopenBreed(context,info.fileName,compiled);
 }
 if(isReframedItemBytes(bytes)){
  const {info,template,templateBytes,compiled}=await compileReframedItem(context,name,bytes);
  return reopenItem({kind:info.kind,name:info.name,templateId:template.id,bytes:compiled,adjectives:adjectives??info.adjectives},templateBytes);
 }
 const leaf=name.toLowerCase();
 if(/\.(cat|dog|pig|bunny|horse)$/.test(leaf))return reopenBreed(context,name,bytes);
 const kind=leaf.endsWith('.clo')?'clothes':leaf.endsWith('.toy')?'toy':null;
 if(!kind)throw Error('Choose a toy, clothing or breed appearance exported by the editor.');
 const catalog=await context.templates(kind);
 let template=null;
 try{
  const info=inspectItemFile(name,bytes,true);
  if(info.kind===kind&&!info.petz4){
   template=catalog.find(row=>row.id===info.templateId||row.name.toLowerCase()===info.templateId.split('/').pop().toLowerCase());
  }
 }catch(error){
  if(!(error instanceof ItemFileError))throw error;
 }
 template??=catalog.find(row=>row.name.toLowerCase()===leaf);
 if(!template){
  // Match a renamed synthetic test template only when its full-file replay
  // verifies against a single catalog template.
  const matches=[];
  for(const candidate of catalog){
   try{
    reopenItem({kind,name,templateId:candidate.id,bytes,adjectives},await context.template(kind,candidate.id));
    matches.push(candidate);
   }catch{}
  }
  if(matches.length===1)template=matches[0];
 }
 if(!template)throw Error('Use an exported toy or clothing file from a supported template.');
 return reopenItem({kind,name,templateId:template.id,bytes,adjectives},await context.template(kind,template.id));
}

export function petDraft(bytes){
 const binary=isReframedPetSaveBytes(bytes)?compileReframedPetToBinary(bytes):bytes;
 const data=editablePetForPetz5(binary);
 return {kind:'pet',name:savedPetFilename(data),bytes:data};
}

const retailFolders={
 pet:'Adopted Petz',music:'Resource/Songz',skin:'Skinz',playscene:'Resource/Area',
 cat:'Resource/Catz',bunny:'Resource/Catz',dog:'Resource/Dogz',pig:'Resource/Dogz',horse:'Resource/Horsez',
 wallpaper:'Resource/Wallpaper',toy:'Resource/Toyz',clothes:'Resource/Clothes',palette:'Resource/Palettes',texture:'Art/Textures'
};

function zipBaseStem(name,fallback){
 const stripped=String(name??'')
  .replace(/\.(?:breed|toy|clo|pet|palette|voice|playscene)\.(?:json|zip)$/i,'')
  .replace(/\.[^.]+$/,'')
  .replace(/[\\/:*?"<>|\x00-\x1f]+/g,'-')
  .trim();
 return stripped||fallback;
}

export async function bundle(context,ids,{includeSupport=true}={}){
 if(!Array.isArray(ids)||!ids.length||ids.length>32||new Set(ids).size!==ids.length)throw Error('Choose distinct draft IDs.');
 const writer=createBackupArchiveWriter(),seen=new Set(),lost=[];
 const drafts=ids.map(id=>context.get(id)),selected=new Set(drafts);
 if(includeSupport!==false){
  const support=typeof context.requiredSupportFor==='function'
   ?context.requiredSupportFor(drafts)
   :drafts.flatMap(draft=>context.supportFor(draft));
  for(const file of support)selected.add(file);
 }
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
  let folder='';
  if(context.target!=='reframed'){
   folder=retailFolders[asset.kind]+'/';
  }else if(asset.kind==='texture'){
   folder='Resource/Textures/';
  }else if(seen.has(name.toLowerCase())&&retailFolders[asset.kind]){
   folder=retailFolders[asset.kind]+'/';
  }
  add(folder+name,bytes);
 }
 const zipName=ids.length===1
  ?zipBaseStem(drafts[0].name,context.target)+'-'+context.target+'.zip'
  :context.target+'-assets.zip';
 return {name:zipName,lost,hexOptions:hexSetup(context.target,[...selected]),bytes:new Uint8Array(await new Blob(writer.finish()).arrayBuffer())};
}
