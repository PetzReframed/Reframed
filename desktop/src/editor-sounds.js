import {prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';
import {cleanLocalWave,localWaveFile} from '../../web/shared/browser-local-files-core.js';

const limit=640*1024,packLimit=16*1024*1024;
const folder=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/;
const recording=/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\.wav$/i;
const tool={
 name:'create_sound_pack',
 description:'Stage a custom Petz voice as a .pzsound file. Use inspect_voice_template for action order. Either list every clip in order or supply actionCount, a default first clip (e.g. quiet audio) and rows on each remaining clip for zero-based overrides. Supply one source per new filename, wavBase64 (up to 640 KiB inline total), uploadId (PCM WAV) or musicId (a song draft). Repeat the name alone to reuse that recording. Packs may use up to 16 MiB including the list. Pigz use dog and Bunnyz use cat.',
 inputSchema:{type:'object',additionalProperties:false,required:['name','species','clips'],properties:{
  name:{type:'string',pattern:folder.source,description:'Sound folder name without an extension.'},
  species:{type:'string',enum:['cat','dog']},
  actionCount:{type:'integer',minimum:1,maximum:1024},
  clips:{type:'array',minItems:1,maxItems:1024,items:{
   type:'object',additionalProperties:false,required:['name'],properties:{
    name:{type:'string',pattern:'^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\\.[wW][aA][vV]$'},
    rows:{type:'array',items:{type:'integer',minimum:0,maximum:1023},minItems:1,maxItems:1024,uniqueItems:true},
    uploadId:{type:'string',pattern:'^upload-[0-9]+$'},musicId:{type:'string',pattern:'^draft-[0-9]+$'},
    wavBase64:{type:'string',maxLength:4*Math.ceil(limit/3),description:'Base64 of a PCM RIFF/WAVE file, without a data URL prefix.'}
   }
  }}
 }}
};

function member(name,bytes){
 return {name,size:bytes.length,arrayBuffer:async()=>bytes.buffer};
}
function wave({wavBase64:base64,musicId,uploadId},context,remaining){
 if([base64,musicId,uploadId].filter(value=>value!==undefined).length!==1)throw Error('Choose one source for this recording.');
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
 name:'inspect_sound_pack',description:'List recording names, sizes, sound root and action rows in playback order for a staged voice.',
 inputSchema:{type:'object',additionalProperties:false,required:['assetId'],properties:{assetId:{type:'string',pattern:'^draft-[0-9]+$'}}}
};
const layout={
 name:'inspect_voice_template',
 description:'Find the action order for a breed. Choose kind and either templateId from list_asset_templates or assetId of a breed draft. Returns zero-based rows and original sound names. Use search to filter by part of a name such as greet. Start at nextRow to continue. No recordings are copied.',
 inputSchema:{type:'object',additionalProperties:false,required:['kind'],properties:{
  kind:{type:'string',enum:['cat','dog','pig','bunny','horse']},templateId:{type:'string'},assetId:{type:'string'},
  search:{type:'string',maxLength:80},start:{type:'integer',minimum:0,maximum:1023}
 }}
};
async function voiceLayout(context,{kind,templateId,assetId,search='',start=0}){
 if((templateId===undefined)===(assetId===undefined)||!layout.inputSchema.properties.kind.enum.includes(kind))
  throw Error('Choose one breed template or breed draft.');
 const legacy=context.target==='petz4';
 if(legacy&&assetId===undefined)throw Error('Choose a verified Petz 4 breed draft.');
 const draft=assetId===undefined?null:context.get(assetId,kind);
 if(draft&&Boolean(draft.petz4)!==legacy)throw Error('Choose a breed from the selected game.');
 const bytes=draft?draft.bytes:await context.template(kind,templateId);
 const species=kind==='dog'||kind==='pig'?'dog':'cat';
 for(const {type,name,offset,size} of readBreedModule(bytes).resources){
  if(type!=='TXT'||!name.endsWith('SND')||size>512*1024)continue;
  const text=new TextDecoder().decode(bytes.subarray(offset,offset+size)).split('\0',1)[0].trim();
  const [header,...rows]=text.split(/\r\n?|\n/);
  if(!header.toLowerCase().replaceAll('/','\\').endsWith('\\'+species)||!rows.length||rows.length>1024)continue;
  if(typeof search!=='string'||search.length>80||!Number.isInteger(start)||start<0||start>=rows.length)
   throw Error('Choose a valid starting row and a search term up to 80 characters.');
  const term=search.toLowerCase(),actions=[];
  let row=start;
  for(;row<rows.length&&actions.length<64;row++){
   const file=rows[row].trim().replaceAll('/','\\').split('\\').pop();
   if(file.toLowerCase().includes(term))actions.push({row,file});
  }
  return {resource:name,species,actionCount:rows.length,actions,nextRow:row<rows.length?row:null};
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
   return {path:clips.list?.path,actions:clips.list?.rows??[],clips:clips.map(({name,bytes})=>({name,size:bytes.length}))};
  }
  if(toolName!==tool.name||!args||Object.keys(args).some(key=>!Object.hasOwn(tool.inputSchema.properties,key)))throw Error('Unknown sound tool or argument.');
  const {name,species,clips}=args;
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
     const {length,pcm}=wave(clip,context,remaining);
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
  const {id,assetId}=await context.stage({kind:'sound',name:pack.name,bytes:pack.bytes});
  const result={kind:'sound',name:pack.name,size:pack.bytes.length,clips:known.size,actions:lines.length-1};
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  return result;
 }
 return {tools:soundEditorTools,call};
}
