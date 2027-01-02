import {PETZ4_BREEDS} from '../../web/petz/browser-export-target.js';
import {localPetKind} from '../../web/petz/browser-local-pet-files.js';
import {prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {cleanLocalWave,localWaveFile} from '../../web/shared/browser-local-files-core.js';

const limit=640*1024,packLimit=16*1024*1024;
const folder=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/;
const recording=/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\.wav$/i;
const draftId={type:'string',pattern:'^draft-[0-9]+$'};
const workFilePath={type:'string',minLength:1,maxLength:240,description:'Relative path to a PCM WAV file inside the MCP work folder.'};
export const VOICE_CATEGORIES=Object.freeze([
 'angry','scream','pain','surprise','happy','sad','curious','eat','sleep','movement','young','toy','other'
]);
const CATEGORY_RULES=[
 ['scream',/(?:scream|flee|howl)/i],
 ['angry',/(?:hiss|growl|angr|yowl|fight|barka|bank(?!h)|barkl)/i],
 ['pain',/(?:pain|ouch|yelp|strugg|strug|disgu)/i],
 ['surprise',/(?:surpr|newsu)/i],
 ['happy',/(?:happy|hello|greet|play|pleas|purr|barkf|barkh|bankh|breed|comeout)/i],
 ['sad',/(?:whimp|whine|cry|sigh|moan|newwh)/i],
 ['curious',/(?:curio|sniff|grunt|newpo)/i],
 ['eat',/(?:chew|chomp|crnch|crunch|lapwater|swal|burp|hicc|heave|hair|barf|lick)/i],
 ['sleep',/(?:snor|yawn|newya|newsn|cough|sneez|pant)/i],
 ['movement',/(?:landing|scuffle|skid|claw|brush|itch|rub|pick)/i],
 ['young',/(?:kitten|kidle|kplay|infant|newborn|pup|suckl)/i],
 ['toy',/^toy\d+/i],
];

export function classifyVoiceClip(file){
 const stem=String(file||'').replace(/\.[^.]+$/,'');
 for(const [category,pattern] of CATEGORY_RULES)if(pattern.test(stem))return category;
 return 'other';
}

export function wavDiagnostics(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<44)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(0,false)!==0x52494646||view.getUint32(8,false)!==0x57415645)return null;
 let audioFormat=0,channels=0,sampleRate=0,bitsPerSample=0,dataOffset=-1,dataSize=0;
 let offset=12;
 while(offset+8<=bytes.length){
  const tag=String.fromCharCode(bytes[offset],bytes[offset+1],bytes[offset+2],bytes[offset+3]);
  const size=view.getUint32(offset+4,true),body=offset+8;
  if(body+size>bytes.length)break;
  if(tag==='fmt '&&size>=16){
   audioFormat=view.getUint16(body,true);
   channels=view.getUint16(body+2,true);
   sampleRate=view.getUint32(body+4,true);
   bitsPerSample=view.getUint16(body+14,true);
  }else if(tag==='data'){
   dataOffset=body;dataSize=size;
  }
  offset=body+size+(size&1);
 }
 if(!channels||!sampleRate||!bitsPerSample||dataOffset<0)return null;
 const bytesPerSample=bitsPerSample>>3;
 const frameSize=channels*bytesPerSample;
 const frames=frameSize>0?Math.floor(dataSize/frameSize):0;
 const durationMs=sampleRate>0?Math.round(frames*1000/sampleRate):0;
 const result={sampleRate,channels,bitsPerSample,durationMs};
 if(audioFormat===1&&[8,16,24,32].includes(bitsPerSample)&&frames>0){
  const sampleCount=frames*channels;
  let peak=0,sumSq=0;
  for(let i=0;i<sampleCount;i++){
   const at=dataOffset+i*bytesPerSample;
   let sample=0;
   if(bitsPerSample===8)sample=(bytes[at]-128)/128;
   else if(bitsPerSample===16)sample=view.getInt16(at,true)/32768;
   else if(bitsPerSample===24){
    let value=bytes[at]|(bytes[at+1]<<8)|(bytes[at+2]<<16);
    if(value&0x800000)value|=~0xffffff;
    sample=value/8388608;
   }else sample=view.getInt32(at,true)/2147483648;
   const abs=Math.abs(sample);
   if(abs>peak)peak=abs;
   sumSq+=sample*sample;
  }
  const rms=Math.sqrt(sumSq/sampleCount);
  result.peak=Math.round(peak*10000)/10000;
  result.rms=Math.round(rms*10000)/10000;
  result.silent=peak<0.001;
  result.clipped=peak>=0.999;
 }
 return result;
}

const tool={
 name:'create_sound_pack',
 description:'Stage a custom Petz voice as a .pzsound file, or pass replaceAssetId to replace an existing staged voice in place while keeping pet links intact. Use inspect_voice_template for action order. Either list every clip in order or supply actionCount, a default first clip (e.g. quiet audio) and rows on each remaining clip for zero-based overrides. Supply one source per new filename: wavBase64 (up to 640 KiB inline total), uploadId (PCM WAV), musicId (a song draft) or workFile (PCM WAV inside the MCP work folder). Repeat the name alone to reuse that recording. Packs may use up to 16 MiB including the list. Pigz use dog and Bunnyz use cat.',
 inputSchema:{type:'object',additionalProperties:false,required:['name','species','clips'],properties:{
  name:{type:'string',pattern:folder.source,description:'Sound folder name without an extension.'},
  species:{type:'string',enum:['cat','dog']},
  actionCount:{type:'integer',minimum:1,maximum:1024},
  replaceAssetId:{...draftId,description:'Replace this existing staged sound pack in place, keeping its assetId and any pet links.'},
  clips:{type:'array',minItems:1,maxItems:1024,items:{
   type:'object',additionalProperties:false,required:['name'],properties:{
    name:{type:'string',pattern:'^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\\.[wW][aA][vV]$'},
    rows:{type:'array',items:{type:'integer',minimum:0,maximum:1023},minItems:1,maxItems:1024,uniqueItems:true},
    uploadId:{type:'string',pattern:'^upload-[0-9]+$'},musicId:draftId,workFile:workFilePath,
    wavBase64:{type:'string',maxLength:4*Math.ceil(limit/3),description:'Base64 of a PCM RIFF/WAVE file, without a data URL prefix.'}
   }
  }}
 }}
};

function member(name,bytes){
 return {name,size:bytes.length,arrayBuffer:async()=>bytes.buffer};
}
async function wave({wavBase64:base64,musicId,uploadId,workFile},context,remaining){
 if([base64,musicId,uploadId,workFile].filter(value=>value!==undefined).length!==1)throw Error('Choose one source for this recording.');
 if(workFile!==undefined){
  if(typeof context.readWorkFile!=='function')throw Error('MCP work folder is unavailable.');
  const bytes=await context.readWorkFile(workFile);
  if(!localWaveFile(bytes))throw Error('Expected RIFF/WAVE audio.');
  return {length:0,pcm:cleanLocalWave(bytes).bytes};
 }
 if(musicId!==undefined||uploadId!==undefined){
  const bytes=musicId===undefined?context.upload(uploadId):context.get(musicId,'music').bytes;
  if(!localWaveFile(bytes))throw Error('Expected RIFF/WAVE audio.');
  return {length:0,pcm:cleanLocalWave(bytes).bytes};
 }
 if(typeof base64!=='string'||!base64.length||base64.length%4||base64.length>4*Math.ceil(remaining/3)||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('Supply valid base64 WAV data within the 640 KiB limit.');
 const raw=atob(base64);
 if(raw.length>remaining)throw Error('Recordings exceed 640 KiB.');
 const bytes=Uint8Array.from(raw,char=>char.charCodeAt(0));
 if(!localWaveFile(bytes))throw Error('Expected RIFF/WAVE audio.');
 // Use the game importer without the optional ADPCM decoder. Only PCM can
 // reach the pack, and ancillary RIFF metadata stays out of the output.
 return {length:bytes.length,pcm:cleanLocalWave(bytes).bytes};
}

const inspect={
 name:'inspect_sound_pack',description:'List recording names, sizes, PCM WAV diagnostics (sampleRate, channels, bitsPerSample, durationMs, peak, rms, silent, clipped), bound action rows, sound root and action list in playback order for a staged voice.',
 inputSchema:{type:'object',additionalProperties:false,required:['assetId'],properties:{assetId:draftId}}
};
const layout={
 name:'inspect_voice_template',
 description:'Find the action order for a breed or staged pet. Supply exactly one of templateId (from list_asset_templates, or a stock Petz 4 breed name), assetId (breed draft) or petAssetId (staged pet; infers kind automatically). Set grouped: true to return every action row grouped by semantic category and unique filename in one call, or filter by category or search and page with start. No recordings are copied.',
 inputSchema:{type:'object',additionalProperties:false,properties:{
  kind:{type:'string',enum:['cat','dog','pig','bunny']},templateId:{type:'string'},assetId:{type:'string'},
  petAssetId:draftId,search:{type:'string',maxLength:80},start:{type:'integer',minimum:0,maximum:1023},
  grouped:{type:'boolean',description:'Group all action rows by semantic category and unique filename in one call.'},
  category:{type:'string',enum:[...VOICE_CATEGORIES],description:'Filter action rows to one semantic category.'}
 }}
};

function isPetz4BreedName(kind,stem){
 const group=kind==='dog'||kind==='pig'?'dogz':'catz';
 return PETZ4_BREEDS[group].includes(stem.toLowerCase());
}

async function resolveStockTemplate(context,kind,identifier,legacy){
 if(typeof context.templates==='function'){
  const list=await context.templates(kind);
  const needle=identifier.trim().toLowerCase();
  const bare=needle.replace(/^(?:catz|dogz|pigz|bunnyz)[\\/]/,'').replace(/\.(?:cat|dog|pig|bunny)$/,'');
  const match=list.find(row=>{
   const rowId=row.id.toLowerCase(),rowName=row.name.toLowerCase(),rowStem=rowName.replace(/\.[^.]+$/,'');
   return rowId===needle||rowName===needle||rowStem===bare;
  });
  if(match){
   const stem=match.name.replace(/\.[^.]+$/,'');
   if(legacy&&!isPetz4BreedName(kind,stem))throw Error('Choose a Petz 4 breed template or verified Petz 4 breed draft.');
   return context.template(kind,match.id);
  }
 }
 if(legacy){
  const bare=identifier.trim().replace(/^(?:catz|dogz|pigz|bunnyz)[\\/]/i,'').replace(/\.(?:cat|dog|pig|bunny)$/i,'');
  if(!isPetz4BreedName(kind,bare))throw Error('Choose a Petz 4 breed template or verified Petz 4 breed draft.');
 }
 return context.template(kind,identifier);
}

async function voiceLayout(context,{kind,templateId,assetId,petAssetId,search='',start=0,grouped=false,category}){
 const sources=[templateId,assetId,petAssetId].filter(v=>v!==undefined);
 if(sources.length!==1)throw Error('Choose exactly one of templateId, assetId or petAssetId.');
 if(typeof grouped!=='boolean')throw Error('Use a boolean for grouped.');
 if(category!==undefined&&!VOICE_CATEGORIES.includes(category))throw Error('Unknown voice category.');
 const legacy=context.target==='petz4';
 let bytes,resolvedKind=kind,referenceSource=false;
 if(petAssetId!==undefined){
  const petDraft=context.get(petAssetId,'pet');
  const pet=inspectPetAppearance(petDraft.bytes);
  const inferred=localPetKind(pet.definitionPath,Number(pet.species==='dog'));
  if(resolvedKind!==undefined&&resolvedKind!==inferred)throw Error('The selected pet does not match kind '+resolvedKind+'.');
  resolvedKind=inferred;
  if(petDraft.breedDraft){
   const breedDraft=context.get(petDraft.breedDraft);
   bytes=breedDraft.bytes;
  }else{
   bytes=await resolveStockTemplate(context,resolvedKind,pet.breedName,legacy);
   referenceSource=legacy;
  }
 }else{
  if(!layout.inputSchema.properties.kind.enum.includes(resolvedKind))throw Error('Choose a breed kind.');
  if(assetId!==undefined){
   const draft=context.get(assetId,resolvedKind);
   if(Boolean(draft.petz4)!==legacy)throw Error('Choose a breed from the selected game.');
   bytes=draft.bytes;
  }else{
   bytes=await resolveStockTemplate(context,resolvedKind,templateId,legacy);
   referenceSource=legacy;
  }
 }
 const species=resolvedKind==='dog'||resolvedKind==='pig'?'dog':'cat';
 for(const {type,name,offset,size} of readBreedModule(bytes).resources){
  if(type!=='TXT'||!name.endsWith('SND')||size>512*1024)continue;
  const text=new TextDecoder().decode(bytes.subarray(offset,offset+size)).split('\0',1)[0].trim();
  const [header,...rows]=text.split(/\r\n?|\n/);
  if(!header.toLowerCase().replaceAll('/','\\').endsWith('\\'+species)||!rows.length||rows.length>1024)continue;
  if(typeof search!=='string'||search.length>80||!Number.isInteger(start)||start<0||start>=rows.length)
   throw Error('Choose a valid starting row and a search term up to 80 characters.');
  const term=search.toLowerCase();
  if(grouped){
   const categories={},fileMap=new Map();
   for(let row=0;row<rows.length;row++){
    const file=rows[row].trim().replaceAll('/','\\').split('\\').pop();
    const cat=classifyVoiceClip(file);
    if(category&&cat!==category)continue;
    if(term&&!file.toLowerCase().includes(term))continue;
    const key=file.toLowerCase();
    let fileEntry=fileMap.get(key);
    if(!fileEntry){
     fileEntry={file,category:cat,count:0,rows:[]};
     fileMap.set(key,fileEntry);
    }
    fileEntry.count++;
    fileEntry.rows.push(row);
    const group=(categories[cat]??={count:0,rows:[],files:new Map()});
    group.count++;
    group.rows.push(row);
    let catFile=group.files.get(key);
    if(!catFile){
     catFile={file,rows:[]};
     group.files.set(key,catFile);
    }
    catFile.rows.push(row);
   }
   const formattedCategories=Object.fromEntries(Object.entries(categories).map(([cat,group])=>[
    cat,{count:group.count,rows:group.rows,files:[...group.files.values()]}
   ]));
   return {
    resource:name,species,actionCount:rows.length,
    ...(referenceSource?{source:'built-in-reference'}:{}),
    categories:formattedCategories,
    byFile:[...fileMap.values()]
   };
  }
  const actions=[];
  let row=start;
  for(;row<rows.length&&actions.length<64;row++){
   const file=rows[row].trim().replaceAll('/','\\').split('\\').pop();
   const cat=classifyVoiceClip(file);
   if(category&&cat!==category)continue;
   if(file.toLowerCase().includes(term))actions.push({row,file,category:cat});
  }
  return {
   resource:name,species,actionCount:rows.length,
   ...(referenceSource?{source:'built-in-reference'}:{}),
   actions,nextRow:row<rows.length?row:null
  };
 }
 throw Error('This breed has no supported voice list.');
}

// Sound lists are positional. A sparse pack still needs a real row for
// every skipped slot, otherwise every later action plays the wrong clip.
function actionNames(clips,names,count){
 if(count===undefined){
  if(clips.some(clip=>clip.rows!==undefined))throw Error('Set actionCount to choose specific sound rows.');
  return names;
 }
 if(!Number.isInteger(count)||count<1||count>1024||clips[0].rows!==undefined)
  throw Error('Choose 1 to 1024 sound rows and leave rows off the first, default clip.');
 const result=Array(count).fill(names[0]),assigned=new Set();
 for(let index=1;index<clips.length;index++){
  const rows=clips[index].rows;
  if(!Array.isArray(rows)||!rows.length||rows.length>count)throw Error('Choose sound rows for '+names[index]+'.');
  for(const row of rows){
   if(!Number.isInteger(row)||row<0||row>=count||assigned.has(row))throw Error('Choose each sound row once within the list.');
   assigned.add(row);
   result[row]=names[index];
  }
 }
 return result;
}
export const soundEditorTools=[tool,inspect,layout];

export function createSoundTools(context){
 async function call(toolName,args){
  if(toolName===layout.name)return voiceLayout(context,args);
  if(toolName===inspect.name){
   const clips=readBrowserPetSoundFolder(context.get(args.assetId,'sound').bytes);
   const actionRows=clips.list?.rows??[];
   const rowsByClip=new Map();
   actionRows.forEach((entry,row)=>{
    const key=entry.split(/[\\/]/).pop().toLowerCase();
    const list=rowsByClip.get(key)??[];
    list.push(row);
    rowsByClip.set(key,list);
   });
   return {
    path:clips.list?.path,actions:actionRows,
    clips:clips.map(({name,bytes})=>({
     name,size:bytes.length,...(wavDiagnostics(bytes)??{}),
     rows:rowsByClip.get(name.toLowerCase())??[]
    }))
   };
  }
  if(toolName!==tool.name||!args||Object.keys(args).some(key=>!Object.hasOwn(tool.inputSchema.properties,key)))throw Error('Unknown sound tool or argument.');
  const {name,species,clips,replaceAssetId}=args;
  if(typeof name!=='string'||!folder.test(name)||!['cat','dog'].includes(species))throw Error('Choose a sound folder and a cat or dog sound root.');
  if(!Array.isArray(clips)||!clips.length||clips.length>1024)throw Error('Supply 1 to 1024 sound list entries.');
  const files=[],known=new Map(),names=[],lines=['Sounds root path=ptzfiles\\'+species];
  let remaining=limit,total=0,staged=false;
  for(const [index,clip] of clips.entries()){
   if(typeof clip?.name!=='string'||!recording.test(clip.name)||Object.keys(clip).some(key=>!Object.hasOwn(tool.inputSchema.properties.clips.items.properties,key)))throw Error('Invalid recording name or property at row '+(index+1)+'.');
   const key=clip.name.toLowerCase();
   if(known.has(key)){
    if(Object.keys(clip).length!==1)throw Error('Repeat only the name to reuse '+clip.name+'.');
   }else{
    try{
     const {length,pcm}=await wave(clip,context,remaining);
     if(!length)staged=true;
     if((total+=pcm.length)>packLimit)throw Error('Recordings exceed 16 MiB.');
     remaining-=length;
     const filename=clip.name.slice(0,-4)+'.wav';
     files.push(member(filename,pcm));known.set(key,filename);
    }catch(error){throw Error(clip.name+' could not be added. '+error.message);}
   }
   names.push(known.get(key));
  }
  lines.push(...actionNames(clips,names,args.actionCount));
  files.push(member(name+'snd.txt',new TextEncoder().encode(lines.join('\r\n')+'\r\n')));
  const pack=await prepareBrowserPetSoundFolder(name,files);
  if(pack.bytes.length>(staged?packLimit:limit))throw Error('The sound pack including its list exceeds '+(staged?'16 MiB.':'640 KiB. Use an uploaded WAV for larger packs.'));
  readBrowserPetSoundFolder(pack.bytes);
  const nextDraft={kind:'sound',name:pack.name,bytes:pack.bytes};
  let stagedResult;
  if(replaceAssetId!==undefined){
   if(!context.replace)throw Error('In-place draft replacement is unavailable.');
   stagedResult=await context.replace(replaceAssetId,nextDraft);
  }else stagedResult=await context.stage(nextDraft);
  const {id,assetId,replaced}=stagedResult;
  const result={kind:'sound',name:pack.name,size:pack.bytes.length,clips:known.size,actions:lines.length-1};
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  if(replaced)result.replaced=true;
  return result;
 }
 return {tools:soundEditorTools,call};
}
