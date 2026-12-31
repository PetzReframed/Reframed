// A player's container file kept as a form (port addition; docs formats/converted-formats.md, "Containers"). A breed file
// (.cat / .dog, a program module) and a playscene made in the Editor (.env) hold Windows bitmaps and WAV sounds inside
// them. Where it is clearly smaller, such a file is kept in this browser as the byte-file form of the game's own
// files (../shared/browser-packet-form.js, 'PZJF'): the file without those parts, and each different part as a package of the
// picture keeper (browser-picture-keep.js: a bitmap as its JPEG XL package, a PCM sound as its sound package). The
// stores (Local Files, playscenes, mod packs) swap the file for its form and rebuild it, checked against the file's
// SHA-256, for the game, a download and a backup; record IDs, sizes and hashes stay the file's.
// - Places come from the container's own strict reader (custom-breed-file.js readBreedModule, browser-playscene-file.js
//   readEditorPlayscene): a file the reader refuses has none and stays as its bytes.
// - A part is taken only where its package, which the keeper has rebuilt and compared, is smaller than the part and
//   its row in the form; an ADPCM sound, a bitmap the packer cannot describe exactly and text stay where they are.
// - A form is kept only when it is smaller than the file by one part in BROWSER_CONTAINER_FORM_GAIN and by
//   BROWSER_CONTAINER_FORM_LEAST bytes: every read of the file, each start among them, rebuilds every part whatever it
//   saved (about a quarter of a second for each megabyte of bitmap, a twentieth for each megabyte of sound), so a file
//   with little to gain stays as it is. The form is rebuilt once and compared byte for byte before it is answered.
// - A stored form could be altered: the reader checks its layout against the file's size before anything is decoded
//   (browser-packet-form.js), each unpacker checks its package (browser-picture-jxl.js, browser-sound-flac.js), and
//   the rebuilt file is admitted by its SHA-256 only. A form never gives a wrong file.
import {rebuildNativeApplicationJxl,writeNativeApplicationJxl} from '../shared/browser-packet-form.js';
import {browserPictureKeeper,browserSoundFile,browserSoundKept} from '../shared/browser-picture-keep.js';
export const BROWSER_CONTAINER_FORM_GAIN=8,BROWSER_CONTAINER_FORM_LEAST=4096,BROWSER_CONTAINER_MAX_BYTES=64*1024*1024;
const ROW=17,PLACES=65536; //a place's 12 bytes, its package's length and kind; the reader's bound on places
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const refuse=reason=>{throw Object.assign(Error(`Unusable container form (${reason}).`),{reason});};
// A form, by its mark.
export const browserContainerKept=bytes=>bytes instanceof Uint8Array&&bytes.length>=16&&bytes[0]===0x50&&bytes[1]===0x5a&&bytes[2]===0x4a&&bytes[3]===0x46;
// Where a breed module's bitmaps (BMP and RT_BITMAP resources) and sounds lie; where a playscene's embedded pictures,
// its icon and its sounds lie. module: readBreedModule's answer; scene: readEditorPlayscene's.
export const breedContainerPlaces=module=>module.resources.filter(resource=>['WAV','BMP','2'].includes(resource.type)).map(resource=>({offset:resource.offset,length:resource.size}));
export const playsceneContainerPlaces=scene=>scene.files.map(file=>({offset:file.start,length:file.length}));
// The form of a container file whose convertible parts may lie at places [{offset, length}]; null when no form is
// smaller by the margin (the file stays as its bytes); undefined when the codec cannot run now (try again later).
export async function packBrowserContainer(bytes,places,keeper=browserPictureKeeper(),{background=false}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>BROWSER_CONTAINER_MAX_BYTES)return null;
 const most=bytes.length-Math.max(BROWSER_CONTAINER_FORM_LEAST,Math.ceil(bytes.length/BROWSER_CONTAINER_FORM_GAIN)),taken=[],seen=new Map();
 const wanted=places.filter(({offset,length})=>Number.isSafeInteger(offset)&&Number.isSafeInteger(length)&&offset>=0&&length>ROW&&offset+length<=bytes.length).sort((a,b)=>a.offset-b.offset||a.length-b.length);
 // A part's package, or null where it has none that is smaller than the part and its row; undefined: no codec now.
 // The keeper tells a sound from a bitmap by its content, and answers {reason} for what it does not take.
 async function packed(part){
  const id=await digest(part);if(seen.has(id))return seen.get(id);
  const answer=await keeper.pack(part,{background});if(answer===undefined)return undefined;
  const made=answer.packed instanceof Uint8Array&&answer.packed.length+ROW<part.length?answer.packed:null;seen.set(id,made);return made;
 }
 // The sounds first: they are quick to try, and with them it is known whether the bitmaps, were each to vanish, could
 // still bring the margin. Where they could not (a breed file of ADPCM sounds), the picture codec is never asked.
 let reach=0;
 for(const {offset,length} of wanted){
  const part=bytes.subarray(offset,offset+length);if(!browserSoundFile(part)){reach+=length;continue;}
  const made=await packed(part);if(made===undefined)return undefined;if(made)reach+=length-made.length;
 }
 if(reach<bytes.length-most)return null;
 let end=0;
 for(const {offset,length} of wanted){
  if(offset<end)continue; //a part named twice, or one that overlaps a part already taken
  const made=await packed(bytes.subarray(offset,offset+length));if(made===undefined)return undefined;if(!made)continue;
  taken.push({offset,length,package:made,kind:browserSoundKept(made)?2:0});end=offset+length;
 }
 if(!taken.length||taken.length>PLACES)return null;
 const form=writeNativeApplicationJxl(bytes,taken);if(form.length>most)return null;
 let back;try{back=await rebuildNativeApplicationJxl(form,bytes.length,keeper);}catch(error){if(error?.reason)return null;return undefined;}
 if(!(back instanceof Uint8Array)||back.length!==bytes.length)return null;for(let i=0;i<back.length;i++)if(back[i]!==bytes[i])return null;
 return form;
}
// The file a form rebuilds: size bytes whose SHA-256 is id (a caller that checks the file itself passes no id). Throws
// with Error.reason for a form that is not one, a package that does not unpack or a file that is not the one named;
// an error without a reason is the codec's (it did not load, the keeper closed).
export async function unpackBrowserContainer(form,size,keeper=browserPictureKeeper(),id=null){
 if(!Number.isSafeInteger(size)||size<1||size>BROWSER_CONTAINER_MAX_BYTES)refuse('size');
 const bytes=await rebuildNativeApplicationJxl(form,size,keeper);
 if(!(bytes instanceof Uint8Array)||bytes.length!==size||id!==null&&await digest(bytes)!==id)refuse('checksum');
 return bytes;
}
// A form as a record keeps it ({jxl, sum, size}, as a kept picture: the form, its SHA-256 and the file's length), and
// whether a record's form is, at rest and without decoding, the one that was stored.
export const browserContainerKeptForm=async(form,size)=>({jxl:form,sum:await digest(form),size});
export const browserContainerKeptCheck=async value=>browserContainerKept(value?.jxl)&&Number.isSafeInteger(value.size)&&value.size>0&&await digest(value.jxl)===value.sum;
// A breed file's and a playscene's form, through their readers (fetched when first needed): null also for a file its
// reader refuses.
export async function packBrowserBreedFile(bytes,keeper,options){
 if(!(bytes instanceof Uint8Array)||bytes.length<2||bytes[0]!==0x4d||bytes[1]!==0x5a)return null;
 const {readBreedModule}=await import('./custom-breed-file.js');let places;try{places=breedContainerPlaces(readBreedModule(bytes));}catch{return null;}
 return packBrowserContainer(bytes,places,keeper,options);
}
export async function packBrowserPlaysceneFile(bytes,keeper,options){
 const {readEditorPlayscene}=await import('./browser-playscene-file.js');let places;try{places=playsceneContainerPlaces(readEditorPlayscene(bytes));}catch{return null;}
 return packBrowserContainer(bytes,places,keeper,options);
}
// The containers a start finds still kept as their bytes, packed one after the other in the background (as
// createBrowserPictureConversion does for pictures). pending() answers the tokens to work on; read(token) answers
// {id, bytes} or null; pack(bytes) the form, null or undefined (packBrowserContainer); write(token, value, form) puts
// the form in the file's place and plain(token, value) marks a file that stays as its bytes, each in one transaction
// and only while the store still holds what was read. The function it answers never rejects.
export function createBrowserContainerConversion({pending,read,pack,write,plain,stopped=()=>false}){
 let running=Promise.resolve();
 async function one(token){
  if(stopped())return;const value=await read(token);if(!value)return;
  const form=await pack(value.bytes);if(form===undefined||stopped())return;
  if(form)await write(token,value,form);else await plain(token,value);
 }
 return tokens=>running=running.then(async()=>{try{for(const token of tokens??await pending())await one(token);}catch{}});
}
