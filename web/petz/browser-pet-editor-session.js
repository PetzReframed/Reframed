import {nativeUnixTime} from '../shared/browser-system-time.js';
import {portablePetHex} from './browser-hex-options.js';
import {readPetHexFile,writePetHexFile} from './pet-hex-file.js';
import {compileReframedPetToBinary,decompilePetSaveToReframedBytes,isReframedPetSaveBytes} from './reframed-pet-save.js';
// Tools > Editor (port addition): what the page does when the player opens a pet in the editor, when the player puts
// the edited copy back into the game, and when the player goes back. The port's menus and windows never pause the game;
// the editor is the one exception, by design: it works on the pet's saved file, so the game is first paused and saved,
// and stays paused, in memory, until Back to the game.
// 1. Pause: the Debug pause (General Options > Game Speed's Pause is the same). A game the player had already paused stays as
//    it is, and Back to the game leaves it paused: the editor resumes only a pause it made.
// 2. Save: File > Save Petz, with its messages (the page's savePets). A save that is refused, or that could not save
//    every pet, stops here.
// 3. The pet's bytes: a template pet the game makes (application.petEditor.template), or the saved file of one of the
//    player's pets (application.localFiles.pets('read'), the game's last save of the pet).
// 4. The editor window covers the whole browser window (editor/pet-editor.js); the page under it is inert.
// 5. Back to the game asks first when the copy has edits, closes the window, gives the page back and resumes a pause
//    the editor made.
// 6. Put back into the game (putBack, from the window's Put back panel; docs petz/interface/pet-editor.md):
//    - a template: the game adopts the copy under the name the player gives (application.petEditor.adopt: it loads the
//      copy once, writes it into Adopted Petz and runs its own folder import). The window steps aside meanwhile, so
//      that a message of the game can be answered in the game area under it; adopted, the window closes as Back to the
//      game does and the status line names the pet; refused, the window comes back and says why.
//    - one of the player's pets: the game loads the copy once and answers the bytes to write, with the new picture
//      (application.petEditor.replace). The pet's previous file (the file the window opened) is downloaded first when
//      the player keeps it. The window steps aside for the game's own save and close (close); a close the player
//      declines brings it back. Then the pet's file in the pet storage, the Adopted Petz file with the copy's pet ID,
//      name and saved GUID, is replaced, and the page starts again with a notice (reload). A replacement that fails
//      downloads the edited copy and says why; the pet keeps its previous file.
// A failure in 1-4 resumes a pause the editor made, and answers {refused: {code, args}} for the chooser window.
// application(): the running game's services; save(): the page's savePets; mount({name, bytes, source, download, onBack,
// onPutBack}): the window ({root, edited(), focus(), dispose()}); cover(on): the page under the window; confirm(text),
// notify(text), t; close(): the game's own save and close (true when it closed); storage(): the pet storage, opened;
// download({name, bytes}); reload(notice): the page starts again and shows the notice.
export function createBrowserPetEditorSession({application,save,mount,cover,confirm,notify,t,close,storage,download,reload}={}){
 for(const [name,value]of Object.entries({application,save,mount,cover,confirm,notify,t,close,storage,download,reload}))if(typeof value!=='function')throw TypeError(`The Editor session requires ${name}.`);
 let editor=null,opened=null,busy=false,pausedByEditor=false;
 const refusal=(code,args={})=>Object.assign(Error('Editor: '+code),{petEditorRefusal:{code,args}});
 async function resume(){
  try{await application().debugOptions.resume();}
  catch(error){notify(t('petEditor.session.resumeFailed',{message:String(error?.message??error)}));}
 }
 async function pet(request){
  if(request.source==='template'){
   const answer=await application().petEditor.template({breed:request.breed,sex:request.sex,age:request.age});
   if(answer?.busy)throw refusal('busy');
   if(answer?.refused)throw refusal('template.'+answer.refused.code,answer.refused.args);
   if(!(answer?.made?.bytes instanceof Uint8Array))throw refusal('template.save');
   const hex=portablePetHex(await application().hexOptions?.snapshot(),answer.made.bytes);
   return{name:answer.made.name+'.pet',bytes:answer.made.bytes,hex};
  }
  const answer=await application().localFiles.pets('read',{file:request.file,hex:true});
  if(answer?.ok!==true||!(answer.bytes instanceof Uint8Array))throw refusal('read');
  return{name:answer.name,bytes:answer.bytes,hex:answer.hex};
 }
 // request: {source: 'template', breed, sex, age} or {source: 'pet', file}. {opened: true} or {refused: {code, args}}.
 async function open(request){
  if(editor||busy)return{refused:{code:'busy',args:{}}};
  if(!request||!['template','pet'].includes(request.source))throw TypeError('Choose a template or one of your petz.');
  busy=true;let paused=false;
  try{
   const debug=application().debugOptions;let state=await debug.status();
   if(!state.ready)throw refusal('start');
   if(state.running){if(!state.canPause)throw refusal('busy');state=await debug.pause();paused=true;}
   if(!state.paused)throw refusal('busy');
   const saved=await save();
   if(!saved)throw refusal('save');
   if(saved.cancelled)throw refusal('saveCancelled');
   // Keep the same appearance for every download, including recovery after the game closes.
   const {hex,...file}=await pet(request);
   const forDownload=bytes=>hex===undefined?bytes:isReframedPetSaveBytes(bytes)
    ?decompilePetSaveToReframedBytes(writePetHexFile(compileReframedPetToBinary(bytes),hex))
    :writePetHexFile(bytes,hex);
   const downloadCopy=({name,bytes})=>download({name,bytes:forDownload(bytes)});
   try{editor=await mount({...file,source:request.source,download:downloadCopy,onBack:back,onPutBack:putBack});}
   catch(cause){throw refusal('window',{message:String(cause?.message??cause)});}
   opened={...file,source:request.source,forDownload};pausedByEditor=paused;paused=false;
   cover(true);editor.focus();
   return{opened:true};
  }catch(error){
   if(paused)await resume();
   if(error?.petEditorRefusal)return{refused:error.petEditorRefusal};
   throw error;
  }finally{busy=false;}
 }
 // The window closed: the page given back, and a pause the editor made resumed.
 async function leave(){
  const shown=editor;editor=null;opened=null;
  try{shown.dispose();}finally{cover(false);}
  if(pausedByEditor){pausedByEditor=false;await resume();}
 }
 async function back(){
  if(!editor||busy)return false;
  if(editor.edited()&&!confirm(t('petEditor.backConfirm')))return false;
  busy=true;
  try{await leave();return true;}
  finally{busy=false;}
 }
 // The window out of the way while the game asks or works in the game area, and back.
 function aside(on){editor.root.hidden=on;cover(!on);if(!on)editor.focus();}
 const refused=answer=>({refused:answer?.busy?{code:'busy',args:{}}:answer?.refused??{code:'load',args:{}}});
 // The pet's file in the pet storage: the Adopted Petz file with the copy's pet ID, name and saved GUID (LoadInfo +0,
 // +2, +320), replaced on the storage's check that it is still the file read here.
 const samePet=(a,b)=>{
  for(let i=0;i<2;i++)if(a[i]!==b[i])return false;
  for(let i=2;i<0x102;i++){if(a[i]!==b[i])return false;if(a[i]===0)break;}
  for(let i=0x320;i<0x330;i++)if(a[i]!==b[i])return false;
  return true;
 };
 async function replaceFile(bytes){
  const pets=await storage();
  try{
   const found=(await pets.loadFiles()).filter(file=>file.directory==='Adopted Petz'&&samePet(file.bytes,bytes));
   if(found.length!==1)throw Error(t('petEditor.putBack.missing'));
   const [file]=found;
   await pets.commit({name:file.name,bytes,stat:{ctime:file.stat.ctime,mtime:nativeUnixTime(Date.now())},expectedId:file.id});
  }finally{pets.close();}
 }
 // request: {name, bytes, keep}: the template's name, the copy's bytes, whether the pet's previous file is kept.
 // {done: true}, {done: false} (the game closed but the file could not be replaced) or {refused: {code, args}}.
 async function putBack({name=null,bytes,keep=false}={}){
  if(!editor||busy)return{refused:{code:'busy',args:{}}};
  if(!(bytes instanceof Uint8Array))throw TypeError('Put back requires the copy\'s bytes.');
  busy=true;
  try{
   const file=opened,pet=file.name.replace(/\.pet$/i,'');
   // Open a saved copy can supply a portable file. Only native bytes go back into the game.
   bytes=readPetHexFile(bytes).bytes;
   if(file.source==='template'){
    aside(true);let answer=null;
    try{answer=await application().petEditor.adopt({name:String(name??''),bytes});}
    finally{if(!answer?.adopted)aside(false);}
    if(!answer?.adopted)return refused(answer);
    await leave();
    notify(t('petEditor.putBack.adopted',{name:answer.adopted.name}));
    return{done:true};
   }
   const answer=await application().petEditor.replace({bytes});
   if(!(answer?.replaced?.bytes instanceof Uint8Array))return refused(answer);
   const written=answer.replaced.bytes;
   if(keep)download({name:file.name,bytes:file.forDownload(file.bytes)});
   aside(true);let closed=false;
   try{closed=await close()===true;}
   finally{if(!closed)aside(false);}
   if(!closed)return{refused:{code:'closed',args:{}}};
   // The game has closed: the window goes, and nothing is left to resume.
   const shown=editor;editor=null;opened=null;pausedByEditor=false;shown.dispose();
   try{await replaceFile(written);}
   catch(error){
    // Even a portrait with no room for Hex settings must yield a recoverable copy.
    let recovery=written,message=String(error?.message??error);
    try{recovery=file.forDownload(written);}catch(reason){message+=' '+String(reason?.message??reason);}
    download({name:pet+'.edited.pet',bytes:recovery});
    notify(t('petEditor.putBack.failed',{name:pet,message}));
    return{done:false};
   }
   reload(t('petEditor.putBack.replaced',{name:pet}));
   return{done:true};
  }finally{busy=false;}
 }
 // editing: the window is open (the page keeps its own reminders and notices back meanwhile).
 return Object.freeze({open,back,putBack,get editing(){return editor!==null;}});
}
