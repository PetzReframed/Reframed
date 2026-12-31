// Local Files (port addition; File > Local Files..., browser-local-files-panel.js): the Playscenes folder on the game's
// side. The playscenes a player makes in the Editor, or adds from a file, are the files of the playscene store
// (browser-native-playscene-storage.js), which the running game owns: every change the window asks for is made here,
// in the game, so the store, the folder C:\Petz\Resource\Area and Go To > Custom Scenes never disagree.
// - add: the file is read whole by the strict reader (browser-playscene-file.js) and its name checked; the store takes
//   it, the folder gets it, and it is registered as the Editor's own save does after writing a file (10010550's tail:
//   the custom-scene factory 1000bdc0, UserAreaFindFiles::Find 4bb1b0, BuildGotoMenu 408db0). It is in Go To at once.
//   A name one of the game's own scenes has is refused: an Editor playscene cannot stand in for a program module.
// - remove, rename and replacing a stored playscene first ask whether it is in use; then the store, the folder, and the
//   registered Area with its saved Host rows go, as the Editor's File > Delete... does (native-editor-delete.js).
// In use, and so refused with its reason: the player is in the playscene or on the way to it (scene-current); it is
// the playscene open in the Editor while the player is in the Editor (scene-editing); toys are in it (scene-toys:
// sprites the Area hosts that Host::Save 4c18d0 would save, +366a). The toys of a room are kept under its name, so a
// rename or a removal would strand or destroy them; the player takes them out first.
// A playscene is one file (its pictures and sounds are embedded): entering it from Go To needs nothing else. The Editor
// is different: when it opens a playscene it looks for each picture under the file name the playscene recorded and
// for each sound in its own folder, as the original does, and a picture it does not find ends in a message the port
// cannot show at that point. So an added playscene also gives the Editor its files: an embedded picture recorded as
// C:\Uploads\<name> and an embedded sound <name> are put into C:\Uploads and Resource\Playscene Editor when no file
// of that name is there (a file that is there is never replaced), and kept by the uploads store like a file the
// player picked (browser-native-upload-storage.js). The menu icon is embedded as a small bitmap without its file
// header; it gets one. Pictures recorded under any other path (a playscene from the original game) are left alone.
// Renaming or deleting the playscene leaves these files: they are the player's uploads from then on.
// Every answer is a plain object, {ok:true,...} or {ok:false,code,detail}: it crosses to the page from a worker.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeEditorCustomScene} from './native-editor-custom-scene.js';
import {createNativeAreaDirectoryRefresh} from './native-area-directory-refresh.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {clearNativeEditorSavedHost,retireNativeEditorSavedArea} from './native-editor-delete.js';
import {readEditorPlayscene,editorPlaysceneFileName,EditorPlaysceneError} from './browser-playscene-file.js';
import {compileReframedPlaysceneToEnv,isReframedPlaysceneBytes} from './reframed-playscene-format.js';

// The game's side of a playscene by its name without the ending: whether it is in use, and its Area's registration.
export function createNativePlaysceneAreas(world){
 const nil=x=>x===null||x===0||x===undefined,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const text=(owner,p)=>{const b=nativeRuntimeMemoryFor(owner).bytes(p),n=b.indexOf(0);if(n<0)throw Error('Playscene files require a terminated name.');return String.fromCharCode(...b.subarray(0,n));};
 const custom=area=>!nil(area)&&isNativeEditorAreaTable(area.field0)&&area.fielddd4===22&&area!==world.global66a800;
 const find=base=>{const area=createNativeAreaLookup(world).find(world.global66a810,base);return custom(area)?area:null;};
 // null when nothing holds the playscene, otherwise why it cannot be changed. area: the Area to ask about when it
 // is not a custom one (Local Files' Go To check boxes ask this of the game's own rooms, native-content-switch.js).
 function use(base,area=find(base)){
  const manager=world.global66a810,editor=world.global66a800,current=manager.field4.fieldc,pending=manager.field14.fieldc;
  if(!nil(area)&&(area===current||area===pending||area===world.global66a820))return'scene-current';
  if(!nil(editor)&&(editor===current||editor===pending||editor===world.global66a820)){const name=nativeRuntimeMemoryFor(editor).readPointer(editor,0xdbc);if(!nil(name)&&text(editor,name).toLowerCase()===base.toLowerCase())return'scene-editing';}
  if(!nil(area)){const actors=manager.actors;for(let i=0;i<manager.actorCount;i++){const e=actors[i]?.execution;if(e&&e.field3b64===area&&(Number(e.flag366a)&255))return'scene-toys';}}
  return null;
 }
 // After a file joined the folder: the custom Area, unless the game has one of that name already.
 function register(base){
  if(!nil(createNativeAreaLookup(world).find(world.global66a810,base)))return false;
  const editor=world.global66a800;if(nil(editor)||!isNativeEditorAreaTable(editor.field0))throw Error('Playscene files require the Editor module.');
  createNativeEditorCustomScene(world).load(editor.field0.module,ansi(base));return true;
 }
 // After a file left the folder: its Area and the Host rows kept under its name.
 function retire(base){
  const area=find(base);if(nil(area))return false;
  clearNativeEditorSavedHost(world,text(area,area.field9));retireNativeEditorSavedArea(world,area,world.global66a810);return true;
 }
 // An Area of the game has this name: Go To would lead to it, whatever file the name came from.
 const taken=base=>!nil(createNativeAreaLookup(world).find(world.global66a810,base));
 // The custom scene list and the Go To menu, from the folder as it now is.
 function refresh(){createNativeAreaDirectoryRefresh(world).enumerate(world.global66a360);createNativeGotoMenu(world).build(world.global658868);}
 return{use,taken,register,retire,refresh};
}

export function mountedPlaysceneReferences(world,rooms){
 const areas=createNativePlaysceneAreas(world);
 return rooms.filter(room=>areas.use(room.label)).map(room=>room.path);
}
const UPLOADS='C:\\Uploads',EDITOR_SOUNDS='C:\\Petz\\Resource\\Playscene Editor';
// A packed DIB (header, colour table, pixels) as a BMP file.
function bitmapFile(dib){
 const d=new DataView(dib.buffer,dib.byteOffset,dib.byteLength),colours=d.getUint16(14,true)===8?d.getUint32(32,true)||256:0,out=new Uint8Array(14+dib.length),o=new DataView(out.buffer);
 out[0]=0x42;out[1]=0x4d;o.setUint32(2,out.length,true);o.setUint32(10,14+40+colours*4,true);out.set(dib,14);return out;
}
// The files the Editor will look for and does not have: [{path,bytes}] from a read playscene (its files list).
export function editorPlaysceneCompanions(bytes,scene,exists){
 const out=[],seen=new Set();
 // Pictures before the icon: an icon copied from the backdrop is recorded under the backdrop's file name.
 for(const file of [...scene.files].sort((a,b)=>(a.kind==='icon')-(b.kind==='icon'))){
  const part=bytes.subarray(file.start,file.start+file.length);let path;
  if(file.kind==='sound')path=EDITOR_SOUNDS+'\\'+file.name;
  else{const name=/^C:\\Uploads\\([^\\/:*?"<>|]{1,240})$/i.exec(file.name)?.[1];if(!name||name.trim()!==name||name.endsWith('.'))continue;path=UPLOADS+'\\'+name;} //one file name, never "." or ".."
  if(seen.has(path.toLowerCase())||exists(path))continue;
  seen.add(path.toLowerCase());out.push({path,bytes:file.kind==='icon'?bitmapFile(part):part.slice()});
 }
 return out;
}
// persistence: the game's playscene store owner (list, find, put, remove). run(work): runs async work at a moment the
// game is idle and holds the game while it runs, or answers null when the game cannot be held now. commit(): writes
// the game's options (the removed Host rows) to the browser. uploads: the uploads store's owner in this game (added),
// or null when a file put into the Editor's folders lasts for this game only. areas: the game's side, above.
export function createNativePlaysceneFiles({world,filesystem,persistence,run,commit=()=>{},uploads=null,now=Date.now,areas=createNativePlaysceneAreas(world)}){
 if(!persistence||typeof run!=='function'||typeof filesystem?.fileBytes!=='function')throw TypeError('Playscene files require the playscene store, the game filesystem and its idle boundary.');
 const refuse=(code,detail='')=>({ok:false,code,detail:String(detail).slice(0,120)}),base=name=>name.slice(0,-4);
 // A stored playscene's name as the game holds it (the file name of its path, in the game's character set).
 const room=head=>base(head.path.slice(head.path.lastIndexOf('\\')+1));
 function supply(bytes,scene){
  const seconds=Math.trunc(now()/1000)|0,stat={mtime:seconds,ctime:seconds};let count=0;
  for(const file of editorPlaysceneCompanions(bytes,scene,path=>filesystem.fileExists(path))){
   const folder=file.path.slice(0,file.path.lastIndexOf('\\'));if(!filesystem.directoryExists(folder)&&!filesystem.createDirectory(folder))continue;
   filesystem.mountFile({path:file.path,bytes:file.bytes,stat});uploads?.added(file.path,file.bytes,stat);count++;
  }
  return count;
 }
 const stored=error=>refuse(error?.name==='QuotaExceededError'?'browser-quota':'store',error?.message??'');
 const held=async work=>await run(work)??refuse('busy');
 // The name as a playscene file name, or the refusal.
 function named(name){try{return{file:editorPlaysceneFileName(name)};}catch(error){return{refusal:refuse('name',error instanceof EditorPlaysceneError&&error.detail==='length'?'playscene-length':'playscene')};}}
 async function read({name}={}){const head=persistence.find(name),bytes=head?(persistence.readRaw?.(name)??filesystem.fileBytes(head.path)):null;return bytes?{ok:true,name:head.name,bytes}:refuse('missing');}
 async function add({name,bytes,replace=false}={}){
  const {file,refusal}=named(name);if(refusal)return refusal;
  let scene,envBytes=bytes;
  try{
   if(isReframedPlaysceneBytes(bytes)){
    const compiled=compileReframedPlaysceneToEnv(bytes);
    scene=compiled.scene;
    envBytes=compiled.bytes;
   }else{
    scene=readEditorPlayscene(bytes);
   }
  }catch(error){return refuse('playscene-damaged',error instanceof EditorPlaysceneError?error.reason:'unreadable');}
  return held(async()=>{
   const path='C:\\Petz\\Resource\\Area\\'+file,old=persistence.find(file);
   if(filesystem.isReadOnlyPlayscenePath?.(path))return refuse('scene-original',file);
   if(old){if(!replace)return refuse('exists',old.name);const why=areas.use(room(old));if(why)return refuse(why,old.name);}
   else if(filesystem.fileExists(path)||areas.taken(base(file)))return refuse('scene-original',file);
   let head;try{head=await persistence.put(file,bytes,{replace:Boolean(old)});}catch(error){return stored(error);}
   if(old)areas.retire(room(old));
   const supplied=supply(envBytes,scene);
   areas.register(room(head));areas.refresh();if(old)commit();
   return{ok:true,name:head.name,id:head.id,replaced:Boolean(old),supplied};
  });
 }
 async function remove({name}={}){
  return held(async()=>{
   const old=persistence.find(name);if(!old)return refuse('missing');
   const why=areas.use(room(old));if(why)return refuse(why,old.name);
   try{await persistence.remove(old.name,{returnFile:false});}catch(error){return stored(error);}
   areas.retire(room(old));areas.refresh();commit();
   return{ok:true,name:old.name};
  });
 }
 // The source content check and destination creation share a durable transaction.
 async function rename({name,to}={}){
  const {file,refusal}=named(to);if(refusal)return refusal;
  return held(async()=>{
   const old=persistence.find(name);if(!old)return refuse('missing');
   if(file===old.name)return{ok:true,name:file};
   const path='C:\\Petz\\Resource\\Area\\'+file;
   if(filesystem.isReadOnlyPlayscenePath?.(path))return refuse('scene-original',file);
   const same=file.toLowerCase()===old.name.toLowerCase();
   if(!same&&persistence.find(file))return refuse('exists',file);
   if(!same&&(filesystem.fileExists(path)||areas.taken(base(file))))return refuse('scene-original',file);
   const why=areas.use(room(old));if(why)return refuse(why,old.name);
   let head;try{head=await persistence.rename(old.name,file);}catch(error){return stored(error);}
   areas.retire(room(old));areas.register(room(head));areas.refresh();commit();
   return{ok:true,name:head.name,id:head.id};
  });
 }
 return Object.freeze({read,add,remove,rename});
}
