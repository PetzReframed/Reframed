import {BROWSER_BREED_LIMITS} from './browser-breed-options.js';
import {PET_INSPECTION_MAX_BYTES} from './pet-save.js';
// Tools > Editor (port addition): the game's side of the chooser window (browser-pet-editor-panel.js), as Tools >
// Breed's service is (browser-breed-options.js): each call runs at the Application's exclusive boundary, and what the
// window must say in the player's language travels as data ({busy}, {refused: {code, args}}), because a game running
// in a worker keeps only an error's message.
// - snapshot(): {ready, breeds: [{index, name, kind}], pets: [{file, name, breed, kind, place}]}. The pets are those of
//   File > Local Files' Petz folder that the roster holds (browser-local-files-pets.js), read with their file names.
// - template({breed, sex, age}): {ready, made: {name, bytes}} with the pet the game makes (browser-pet-editor-tool.js).
// - preview(): {ready, breeds: [{id, name, species, container}]}, the breeds whose resources the editor's preview can
//   read; preview({breed, module, resources}): {ready, breed, module, resources} (browser-pet-editor-tool.js
//   createBrowserPetEditorPreview), or {ready, refused: {code: 'breed'}} for a breed the game does not hold. A read
//   copies bytes and runs no game code, so it does not wait for the exclusive boundary.
// - Put back into the game: adopt({name, bytes}): {ready, adopted: {name}}, an edited template adopted under that name;
//   replace({bytes}): {ready, replaced: {bytes}}, the bytes the page writes over one of the player's pet files after
//   the game's own save and close (browser-pet-editor-tool.js adopt, replace). A copy the game cannot load, a name it
//   refuses and the like arrive as {ready, refused: {code, args}}.
// An existing pet's bytes are read by the page after its save, through Local Files' read of the same folder.
// The age of a template is Tools > Breed's: from the Juvenile age Adopt Now gives up to 100. The window (page) and
// the game share these; this module loads no game code.
export const BROWSER_PET_EDITOR_AGES=BROWSER_BREED_LIMITS.age;
export const BROWSER_PET_EDITOR_SEXES=Object.freeze(['male','female']);
const PREVIEW_TYPES=Object.freeze(['BHD','BDT','LNZ','BMP']);
export function createBrowserPetEditorOptions({runtimeSnapshot,isBusy=()=>false,allowed=()=>true,run,tool,pets,preview,makeDraft}={}){
 for(const [name,value]of Object.entries({runtimeSnapshot,isBusy,allowed,run,pets}))if(typeof value!=='function')throw TypeError(`The Editor tool requires ${name}.`);
 if(['breeds','make','adopt','replace'].some(name=>typeof tool?.[name]!=='function'))throw TypeError('The Editor tool requires its template maker and its write-back.');
 if(typeof preview?.breeds!=='function'||typeof preview?.read!=='function')throw TypeError('The Editor tool requires its preview resources.');
 let pending=false;
 const ready=()=>{const s=runtimeSnapshot();return s?.state==='initialized'&&s.phase===2;};
 async function perform(operation){
  if(!allowed())throw Error('The Editor tool is disabled for this game.');
  if(pending||isBusy())return{ready:false,busy:true};
  pending=true;
  try{return await run(()=>{if(!allowed())throw Error('The Editor tool is disabled for this game.');return operation();});}
  finally{pending=false;}
 }
 function validate(request){
  if(!request||typeof request!=='object'||Array.isArray(request))throw TypeError('Choose a breed, a sex and an age.');
  const {breed,sex,age}=request,[low,high]=BROWSER_PET_EDITOR_AGES;
  const draft=typeof makeDraft==='function'&&Object.hasOwn(request,'draftFiles');
  if(Object.keys(request).some(key=>![draft?'draftFiles':'breed','sex','age'].includes(key)))throw TypeError('Unsupported Editor argument.');
  if(!draft&&(!Number.isInteger(breed)||breed<0))throw TypeError('Choose a breed.');
  if(!BROWSER_PET_EDITOR_SEXES.includes(sex))throw TypeError('Choose male or female.');
  if(!Number.isInteger(age)||age<low||age>high)throw TypeError(`Choose an age from ${low} to ${high}.`);
  // Copied before queuing, so a change of the caller's form cannot change a waiting request.
  return draft?{draftFiles:request.draftFiles,age,sex}:{breed,sex,age};
 }
 const listed=rows=>(rows??[]).filter(row=>row.id!==null).map(({file,name,breed,kind,place})=>({file,name,breed,kind,place}));
 // Checked and copied as the template request is: a resource is a type the preview reads and a bare resource name.
 function previewRequest(request){
  if(!request||typeof request!=='object'||Array.isArray(request))throw TypeError('Choose a breed to preview.');
  if(Object.keys(request).some(key=>!['breed','module','resources'].includes(key)))throw TypeError('Unsupported Editor preview argument.');
  const {breed,module=false,resources=[]}=request;
  if(typeof breed!=='string'||!breed||typeof module!=='boolean'||!Array.isArray(resources)||resources.length>300)throw TypeError('Choose a breed and the resources to preview.');
  return{breed,module,resources:resources.map(row=>{
   if(!PREVIEW_TYPES.includes(row?.type)||typeof row.name!=='string'||!/^[\x20-\x7e]{1,123}$/.test(row.name)||/[\\/]/.test(row.name))throw TypeError('Unsupported Editor preview resource.');
   return{type:row.type,name:row.name};
  })};
 }
 // A write-back request: the copy's bytes (a pet file of at most 16 MiB) and, for a template, the name it is given.
 // Checked and copied before it queues; the game checks the bytes and the name itself.
 function putBackRequest(request,named){
  const keys=named?['name','bytes']:['bytes'];
  if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(key=>!keys.includes(key)))throw TypeError('Unsupported Editor put-back argument.');
  const {name,bytes}=request;
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>PET_INSPECTION_MAX_BYTES)throw TypeError('Put back requires the pet file\'s bytes.');
  if(named&&(typeof name!=='string'||name.length>1024))throw TypeError('Put back requires a name.');
  return named?{name,bytes:bytes.slice()}:{bytes:bytes.slice()};
 }
 // The tool's refusal travels as data under the request's own key; any other error is thrown.
 async function refusable(key,work){
  if(!ready())return{ready:false,refused:{code:'start',args:{}}};
  try{return{ready:true,[key]:await work()};}
  catch(error){if(typeof error?.petEditorCode!=='string')throw error;return{ready:true,refused:{code:error.petEditorCode,args:error.petEditorArgs}};}
 }
 return Object.freeze({
  preview(request){
   if(!allowed())throw Error('The Editor tool is disabled for this game.');
   if(request===undefined)return{ready:true,breeds:preview.breeds()};
   const command=previewRequest(request),answer=preview.read(command.breed,command);
   return answer?{ready:true,...answer}:{ready:true,refused:{code:'breed',args:{}}};
  },
  async snapshot(){
   const state=await perform(()=>({ready:ready(),breeds:ready()?tool.breeds():[]}));
   if(state.busy||!state.ready)return{...state,breeds:[],pets:[]};
   return{...state,pets:listed(await pets())};
  },
  template(request){
   const command=validate(request),run=operation=>perform(()=>refusable('made',operation));
   if(Object.hasOwn(command,'draftFiles'))return makeDraft(command,run,options=>tool.make(options));
   return run(()=>tool.make(command));
  },
  adopt(request){const command=putBackRequest(request,true);return perform(()=>refusable('adopted',()=>tool.adopt(command)));},
  replace(request){const command=putBackRequest(request,false);return perform(()=>refusable('replaced',()=>tool.replace(command)));},
 });
}
