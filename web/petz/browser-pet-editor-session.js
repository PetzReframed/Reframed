// Tools > Editor (port addition): what the page does when the player opens a pet in the editor, and when the player
// goes back. The port's menus and windows never pause the game; the editor is the one exception, by design: it works
// on the pet's saved file, so the game is first paused and saved, and stays paused, in memory, until Back to the game.
// 1. Pause: the Debug pause (Options > Game Speed's Pause is the same). A game the player had already paused stays as
//    it is, and Back to the game leaves it paused: the editor resumes only a pause it made.
// 2. Save: File > Save Petz, with its messages (the page's savePets). A save that is refused, or that could not save
//    every pet, stops here.
// 3. The pet's bytes: a template pet the game makes (application.petEditor.template), or the saved file of one of the
//    player's pets (application.localFiles.pets('read'), the game's last save of the pet).
// 4. The editor window covers the whole browser window (editor/pet-editor.js); the page under it is inert.
// 5. Back to the game asks first when the copy has edits (they cannot be put back into the game yet), closes the
//    window, gives the page back and resumes a pause the editor made.
// A failure in 1-4 resumes a pause the editor made, and answers {refused: {code, args}} for the chooser window.
// application(): the running game's services; save(): the page's savePets; mount({name, bytes, onBack}): the window
// ({edited(), focus(), dispose()}); cover(on): the page under the window; confirm(text), notify(text), t.
export function createBrowserPetEditorSession({application,save,mount,cover,confirm,notify,t}={}){
 for(const [name,value]of Object.entries({application,save,mount,cover,confirm,notify,t}))if(typeof value!=='function')throw TypeError(`The Editor session requires ${name}.`);
 let editor=null,busy=false,pausedByEditor=false;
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
   return{name:answer.made.name+'.pet',bytes:answer.made.bytes};
  }
  const answer=await application().localFiles.pets('read',{file:request.file});
  if(answer?.ok!==true||!(answer.bytes instanceof Uint8Array))throw refusal('read');
  return{name:answer.name,bytes:answer.bytes};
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
   const file=await pet(request);
   try{editor=await mount({...file,onBack:back});}
   catch(cause){throw refusal('window',{message:String(cause?.message??cause)});}
   pausedByEditor=paused;paused=false;
   cover(true);editor.focus();
   return{opened:true};
  }catch(error){
   if(paused)await resume();
   if(error?.petEditorRefusal)return{refused:error.petEditorRefusal};
   throw error;
  }finally{busy=false;}
 }
 async function back(){
  if(!editor||busy)return false;
  if(editor.edited()&&!confirm(t('petEditor.backConfirm')))return false;
  busy=true;
  try{
   const shown=editor;editor=null;
   try{shown.dispose();}finally{cover(false);}
   if(pausedByEditor){pausedByEditor=false;await resume();}
   return true;
  }finally{busy=false;}
 }
 // editing: the window is open (the page keeps its own reminders and notices back meanwhile).
 return Object.freeze({open,back,get editing(){return editor!==null;}});
}
