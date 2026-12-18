import {prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {cleanLocalWave,localWaveFile} from '../../web/shared/browser-local-files-core.js';

const limit=640*1024,packLimit=16*1024*1024;
const folder=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/;
const recording=/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\.wav$/i;
const tool={
 name:'create_sound_pack',
 description:'Stage a custom Petz voice as a .pzsound file. List recordings in game action order. Supply one source per new filename, wavBase64 (up to 640 KiB inline total), uploadId (PCM WAV) or musicId (a song draft). Repeat the name alone to reuse that recording. Packs may use up to 16 MiB including the list. Pigz use dog and Bunnyz use cat.',
 inputSchema:{type:'object',additionalProperties:false,required:['name','species','clips'],properties:{
  name:{type:'string',pattern:folder.source,description:'Sound folder name without an extension.'},
  species:{type:'string',enum:['cat','dog']},
  clips:{type:'array',minItems:1,maxItems:1024,items:{
   type:'object',additionalProperties:false,required:['name'],properties:{
    name:{type:'string',pattern:'^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\\.[wW][aA][vV]$'},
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
export const soundEditorTools=[tool,inspect];

export function createSoundTools(context){
 async function call(toolName,args){
  if(toolName===inspect.name){
   const clips=readBrowserPetSoundFolder(context.get(args.assetId,'sound').bytes);
   return {path:clips.list?.path,actions:clips.list?.rows??[],clips:clips.map(({name,bytes})=>({name,size:bytes.length}))};
  }
  if(toolName!==tool.name||!args||Object.keys(args).some(key=>!Object.hasOwn(tool.inputSchema.properties,key)))throw Error('Unknown sound tool or argument.');
  const {name,species,clips}=args;
  if(typeof name!=='string'||!folder.test(name)||!['cat','dog'].includes(species))throw Error('Choose a sound folder and a cat or dog sound root.');
  if(!Array.isArray(clips)||!clips.length||clips.length>1024)throw Error('Supply 1 to 1024 sound list entries.');
  const files=[],known=new Map(),lines=['Sounds root path=ptzfiles\\'+species];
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
   lines.push(known.get(key));
  }
  files.push(member(name+'snd.txt',new TextEncoder().encode(lines.join('\r\n')+'\r\n')));
  const pack=await prepareBrowserPetSoundFolder(name,files);
  if(pack.bytes.length>(staged?packLimit:limit))throw Error('The sound pack including its list exceeds '+(staged?'16 MiB.':'640 KiB. Use an uploaded WAV for larger packs.'));
  readBrowserPetSoundFolder(pack.bytes);
  const {id,assetId}=await context.stage({kind:'sound',name:pack.name,bytes:pack.bytes});
  const result={kind:'sound',name:pack.name,size:pack.bytes.length,clips:known.size,actions:clips.length};
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  return result;
 }
 return {tools:soundEditorTools,call};
}
