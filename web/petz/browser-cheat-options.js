import {createBrowserI18n} from '../shared/browser-i18n.js';
// A diagnostic failure can leave native automatic owners alive. Fail the
// Application before its exclusive boundary can restart the simulation.
export async function runBrowserCheatOperation(operation,{stackDiagnostics,onFailure}){
 try{return await operation();}
 catch(error){if(stackDiagnostics().frames)onFailure(error);throw error;}
}

// What a cheat says (port addition) is a sentence of the catalog (web/content/ui-en.json): cheats.result.* for what it
// did, cheats.refusal.* for why it did not. A sentence is a record {key, values}. The values fill its placeholders: a
// pet's name and other text of the game as given, a list of names (joined as list.separator joins them), or another
// record (a count, a result followed by the Save Petz sentence). The game may run in a worker, where an error keeps
// only its message, so each sentence also stays English for a log: what says one holds the English sentence (message,
// reason) and, under said, the record of each (said.message, said.reason). A refusal is thrown as a
// BrowserCheatRefusal; the worker's error report keeps its record (browser-native-application-worker.js). The window
// says a record in the page's words and a sentence without one as it is (browserCheatWords).
const english=createBrowserI18n();
// t: the lookup of a catalog (browser-i18n.js).
export function browserCheatText({key,values={}},{t}){
 const filled={};
 for(const [name,value]of Object.entries(values))filled[name]=Array.isArray(value)?value.join(t('list.separator')):value!==null&&typeof value==='object'?browserCheatText(value,{t}):value;
 return t(key,filled);
}
// {[field]: the English sentence, said: {[field]: its record}}, to spread into a result or a snapshot.
export const browserCheatSaid=(field,key,values={})=>({[field]:browserCheatText({key,values},english),said:{[field]:{key,values}}});
export class BrowserCheatRefusal extends Error{
 constructor(key,values={}){super(browserCheatText({key,values},english));this.name='BrowserCheatRefusal';this.said={message:{key,values}};}
}
// The text of an object's field (a result's message, a snapshot's reason, an error's message) in the words of i18n,
// the window's catalog; the field as it is when it has no record.
export const browserCheatWords=(object,field,i18n)=>object?.said?.[field]?browserCheatText(object.said[field],i18n):object?.[field];

// Each action's control key (PETZ_UI_HIDDEN / PETZ_UI_DISABLED), below
// menu.options.cheat_options, and the request arguments it takes.
export const BROWSER_CHEAT_CONTROLS=Object.freeze({
 'unlock-toys':'unlock_toys','lock-toys':'unlock_toys.lock_all','set-default-toys':'unlock_toys.defaults','set-unlock-all':'unlock_toys.all','set-toy-lock':'unlock_toys.single','satisfy-needs':'satisfy_needs','heal':'heal_pet','set-age':'set_age','grow-up':'grow_up',
 'set-affinity':'set_affinity','set-relationship':'set_relationship',
 'set-need':'set_need','set-trait':'set_personality','spay':'spay','unspay':'reverse_spay','award-certificate':'award_certificate',
 'revoke-certificate':'revoke_certificate','set-mini-game':'set_mini_game','finish-pregnancy':'finish_pregnancy',
 'speed-up-pregnancy':'speed_up_pregnancy','love':'love','make-pregnant':'make_pregnant',
 'stop-pregnancy':'stop_pregnancy','swap-sex':'swap_sex',
 'retake-picture':'retake_picture','retake-pictures':'retake_pictures',
 'set-room-weather':'room_weather','set-room-time':'room_time','call-host':'host_call','send-host':'host_send','bring-room-item':'room_item',
 'neglect-pet':'neglect_pet','reset-neglect':'reset_neglect','restore-pet':'restore_pet',
});
export const browserCheatControlKey=action=>'menu.options.cheat_options.'+BROWSER_CHEAT_CONTROLS[action];
const inventoryActions=new Set(['unlock-toys','lock-toys','set-toy-lock','set-default-toys','set-unlock-all']);
export const isBrowserToyCaseAction=action=>inventoryActions.has(action);
const ARGUMENTS={'set-affinity':['partnerId','value','mutual'],'set-relationship':['partnerId','value','mutual'],'set-age':['value'],'grow-up':['value'],'set-need':['need','value'],'set-trait':['trait','value'],'set-mini-game':['game','wins','played'],'speed-up-pregnancy':['seconds'],'love':['partnerId'],'make-pregnant':['partnerId','litterSize']};
// Breed and File Manager share the pet service but have their own menu permissions.
const otherPetActions=new Set(['love','make-pregnant','finish-pregnancy','speed-up-pregnancy','stop-pregnancy','neglect-pet','restore-pet']);
// Explicit player actions run at the Application's existing exclusive boundary.
// Pet mutations remain in memory until the ordinary native save workflow runs.
export function createBrowserCheatOptions({runtimeSnapshot,isBusy=()=>false,allowed=()=>true,petManagerAllowed=()=>true,actionAllowed=()=>true,run,inventory,pets,rooms=null,commit=()=>{}}={}){
 for(const [name,value]of Object.entries({runtimeSnapshot,isBusy,allowed,petManagerAllowed,actionAllowed,run,commit}))if(typeof value!=='function')throw TypeError(`Cheat options requires ${name}.`);
 for(const [name,value]of Object.entries({inventory,pets}))if(typeof value?.snapshot!=='function'||typeof value?.apply!=='function')throw TypeError(`Cheat options requires ${name} controls.`);
 const roomActions=new Set(['set-room-weather','set-room-time','call-host','send-host','bring-room-item']),allPets=new Set(['retake-pictures']),petActions=new Set(Object.keys(BROWSER_CHEAT_CONTROLS).filter(action=>!inventoryActions.has(action)&&!roomActions.has(action)));let pending=false;
 function ready(){const s=runtimeSnapshot();return s?.state==='initialized'&&s.phase===2;}
 // message: what a cheat said, an English sentence or one with its record (browserCheatSaid).
 function current(message){
  const active=ready(),result={ready:active,...(!active?browserCheatSaid('reason','cheats.refusal.start'):{}),inventory:active?inventory.snapshot():null,pets:active?pets.snapshot():[],room:active?rooms?.snapshot()??null:null,...(active&&pets.stored?pets.stored():{})};
  const text=typeof message==='string'?message:message?.message;
  if(text){result.message=text;if(message.said?.message)result.said={...result.said,message:message.said.message};}
  return JSON.parse(JSON.stringify(result));
 }
 async function perform(operation){
  if(!allowed())throw Error('Cheat Options is disabled for this game.');
  if(pending||isBusy())throw new BrowserCheatRefusal('cheats.refusal.busy');
  pending=true;
  try{return await run(()=>{if(!allowed())throw Error('Cheat Options is disabled for this game.');return operation();});}
  finally{pending=false;}
 }
 function validate(request){
  if(!request||typeof request!=='object'||Array.isArray(request))throw TypeError('Choose a cheat action.');
  const {action}=request,isInventory=inventoryActions.has(action),isPet=petActions.has(action),isRoom=roomActions.has(action);
  if(!isInventory&&!isPet&&!isRoom)throw TypeError('Unknown cheat action.');
  // Call takes the room and a host of it (hostId), Send back the room and optionally which host, Bring the room and an
  // item of it (itemId), the others a room and mode.
  if(isRoom){if(action==='send-host'&&request.hostId!==undefined&&(typeof request.hostId!=='string'||!request.hostId))throw TypeError('Choose a host of the current room.');const keys=action==='call-host'?['action','roomId','hostId']:action==='bring-room-item'?['action','roomId','itemId']:action==='send-host'?['action','roomId',...(request.hostId!==undefined?['hostId']:[])]:['action','roomId','mode'];if(Object.keys(request).some(key=>!keys.includes(key))||keys.slice(1).some(key=>typeof request[key]!=='string'||!request[key]))throw TypeError(action==='call-host'?'Choose a host of the current room.':action==='bring-room-item'?'Choose an item of the current room.':action==='send-host'?'Choose the current room.':'Choose a room and supported mode.');return{...request};}
  const singleToy=action==='set-toy-lock',toggle=action==='set-default-toys'||action==='set-unlock-all';
  const keys=singleToy?['action','toyId','locked']:toggle?['action','enabled']:isInventory||allPets.has(action)?['action']:['action','petId',...(ARGUMENTS[action]??[])];
  if(Object.keys(request).some(key=>!keys.includes(key))||toggle&&typeof request.enabled!=='boolean'||singleToy&&(typeof request.toyId!=='string'||!request.toyId||typeof request.locked!=='boolean'))throw TypeError('Unsupported cheat argument.');
  if(toggle)return{action,enabled:request.enabled};
  if(singleToy)return{action,toyId:request.toyId,locked:request.locked};
  if(isPet&&!allPets.has(action)&&(typeof request.petId!=='string'||!request.petId))throw TypeError('Select a pet first.');
  if((action==='set-age'||action==='grow-up')&&(!Number.isFinite(request.value)||!Number.isInteger(request.value)))throw TypeError('Enter a whole-number age / growth value.');
  if(action==='make-pregnant'&&request.litterSize!=null&&(!Number.isInteger(request.litterSize)||request.litterSize<1||request.litterSize>4))throw TypeError('Choose a litter size from 1 to 4, or natural.');
  for(const key of keys.slice(2))if(key!=='litterSize'&&(key==='mutual'?typeof request.mutual!=='boolean':key==='partnerId'?typeof request.partnerId!=='string'||!request.partnerId:!Number.isInteger(request[key])))throw TypeError(key==='partnerId'?'Select the other pet first.':'Enter whole numbers.');
  // Copy before queuing so changes to the caller's form cannot retarget an action.
  return{...request};
 }
 return Object.freeze({
  snapshot:()=>perform(()=>current()),
  apply(request){const command=validate(request);return perform(async()=>{
   const manager=petActions.has(command.action)&&!otherPetActions.has(command.action);
   if(!actionAllowed(command.action)||(manager&&!petManagerAllowed()))throw Error('This cheat is disabled for this game.');
   if(!ready())throw new BrowserCheatRefusal('cheats.refusal.start');
   const target=roomActions.has(command.action)?rooms:inventoryActions.has(command.action)?inventory:pets;
   if(!target)throw Error('Room controls are unavailable.');
   const message=await target.apply(command);
   if(inventoryActions.has(command.action))await commit();
   return current(message);
  });},
  // The Hosts section's live line: read only, outside the exclusive boundary (which stops the game loop), so the
  // panel can ask it twice a second; null while an operation runs or the game is not running.
  hostStatus(){if(!allowed()||pending||isBusy()||!ready()||typeof rooms?.hostStatus!=='function')return null;return JSON.parse(JSON.stringify(rooms.hostStatus()));},
 });
}
