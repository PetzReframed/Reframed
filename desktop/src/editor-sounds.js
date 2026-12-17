import {prepareBrowserPetSoundFolder,readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {cleanLocalWave,localWaveFile} from '../../web/shared/browser-local-files-core.js';

const limit=640*1024;
const folder=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/;
const recording=/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\.wav$/i;
const tool={
 name:'create_sound_pack',
 description:'Stage a custom Petz voice as a .pzsound file. List recordings in game action order. The first use of a WAV filename needs base64 PCM audio. Repeat the name alone to reuse that recording. Keep the pack under 640 KiB. Pigz use dog and Bunnyz use cat.',
 inputSchema:{type:'object',additionalProperties:false,required:['name','species','clips'],properties:{
  name:{type:'string',pattern:folder.source,description:'Sound folder name without an extension.'},
  species:{type:'string',enum:['cat','dog']},
  clips:{type:'array',minItems:1,maxItems:1024,items:{
   type:'object',additionalProperties:false,required:['name'],properties:{
    name:{type:'string',pattern:'^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,75}\\.[wW][aA][vV]$'},
    wavBase64:{type:'string',maxLength:4*Math.ceil(limit/3),description:'Base64 of a PCM RIFF/WAVE file, without a data URL prefix.'}
   }
  }}
 }}
};

function member(name,bytes){
 return {name,size:bytes.length,arrayBuffer:async()=>bytes.buffer};
}
function wave(base64,remaining){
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

export const soundEditorTools=[tool];

export function createSoundTools(context){
 async function call(toolName,args){
  if(toolName!==tool.name||!args||Object.keys(args).some(key=>!Object.hasOwn(tool.inputSchema.properties,key)))throw Error('Unknown sound tool or argument.');
  const {name,species,clips}=args;
  if(typeof name!=='string'||!folder.test(name)||!['cat','dog'].includes(species))throw Error('Choose a sound folder and a cat or dog sound root.');
  if(!Array.isArray(clips)||!clips.length||clips.length>1024)throw Error('Supply 1 to 1024 sound list entries.');
  const files=[],known=new Map(),lines=['Sounds root path=ptzfiles\\'+species];
  let remaining=limit;
  for(const [index,clip] of clips.entries()){
   if(typeof clip?.name!=='string'||!recording.test(clip.name)||Object.keys(clip).some(key=>key!=='name'&&key!=='wavBase64'))throw Error('Invalid recording name or property at row '+(index+1)+'.');
   const key=clip.name.toLowerCase();
   if(known.has(key)){
    if(clip.wavBase64!==undefined)throw Error('Repeat only the name to reuse '+clip.name+'.');
   }else{
    try{
     const {length,pcm}=wave(clip.wavBase64,remaining);
     remaining-=length;
     const filename=clip.name.slice(0,-4)+'.wav';
     files.push(member(filename,pcm));known.set(key,filename);
    }catch(error){throw Error(clip.name+' could not be added. '+error.message);}
   }
   lines.push(known.get(key));
  }
  files.push(member(name+'snd.txt',new TextEncoder().encode(lines.join('\r\n')+'\r\n')));
  const pack=await prepareBrowserPetSoundFolder(name,files);
  if(pack.bytes.length>limit)throw Error('The sound pack including its list exceeds 640 KiB.');
  readBrowserPetSoundFolder(pack.bytes);
  const {id,assetId}=await context.stage({kind:'sound',name:pack.name,bytes:pack.bytes});
  const result={kind:'sound',name:pack.name,size:pack.bytes.length,clips:known.size,actions:clips.length};
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  return result;
 }
 return {tools:soundEditorTools,call};
}
