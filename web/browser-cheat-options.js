// A diagnostic failure can leave native automatic owners alive. Fail the
// Application before its exclusive boundary can restart the simulation.
export async function runBrowserCheatOperation(operation,{stackDiagnostics,onFailure}){
 try{return await operation();}
 catch(error){if(stackDiagnostics().frames)onFailure(error);throw error;}
}

// Each action's control key (PETZ_UI_HIDDEN / PETZ_UI_DISABLED), below
// menu.options.cheat_options, and the request arguments it takes.
export const BROWSER_CHEAT_CONTROLS=Object.freeze({
 'unlock-toys':'unlock_toys','unlock-rooms':'unlock_rooms','satisfy-needs':'satisfy_needs','heal':'heal_pet','set-age':'set_age','grow-up':'grow_up',
 'set-need':'set_need','set-trait':'set_personality','spay':'spay','unspay':'reverse_spay','award-certificate':'award_certificate',
 'revoke-certificate':'revoke_certificate','set-mini-game':'set_mini_game','finish-pregnancy':'finish_pregnancy',
 'speed-up-pregnancy':'speed_up_pregnancy','love':'love','make-pregnant':'make_pregnant',
 'stop-pregnancy':'stop_pregnancy','swap-sex':'swap_sex',
 'retake-picture':'retake_picture','retake-pictures':'retake_pictures',
 'set-room-weather':'room_weather','set-room-time':'room_time','call-host':'host_call','send-host':'host_send','bring-room-item':'room_item',
 'neglect-pet':'neglect_pet','reset-neglect':'reset_neglect','restore-pet':'restore_pet',
});
export const browserCheatControlKey=action=>'menu.options.cheat_options.'+BROWSER_CHEAT_CONTROLS[action];
const ARGUMENTS={'set-age':['value'],'grow-up':['value'],'set-need':['need','value'],'set-trait':['trait','value'],'set-mini-game':['game','wins','played'],'speed-up-pregnancy':['seconds'],'love':['partnerId'],'make-pregnant':['partnerId','litterSize']};
// Explicit player actions run at the Application's existing exclusive boundary.
// Pet mutations remain in memory until the ordinary native save workflow runs.
export function createBrowserCheatOptions({runtimeSnapshot,isBusy=()=>false,allowed=()=>true,actionAllowed=()=>true,run,inventory,pets,rooms=null,commit=()=>{}}={}){
 for(const [name,value]of Object.entries({runtimeSnapshot,isBusy,allowed,actionAllowed,run,commit}))if(typeof value!=='function')throw TypeError(`Cheat options requires ${name}.`);
 for(const [name,value]of Object.entries({inventory,pets}))if(typeof value?.snapshot!=='function'||typeof value?.apply!=='function')throw TypeError(`Cheat options requires ${name} controls.`);
 const inventoryActions=new Set(['unlock-toys','unlock-rooms']),roomActions=new Set(['set-room-weather','set-room-time','call-host','send-host','bring-room-item']),allPets=new Set(['retake-pictures']),petActions=new Set(Object.keys(BROWSER_CHEAT_CONTROLS).filter(action=>!inventoryActions.has(action)&&!roomActions.has(action)));let pending=false;
 function ready(){const s=runtimeSnapshot();return s?.state==='initialized'&&s.phase===2;}
 function current(message){
  const active=ready(),result={ready:active,...(!active?{reason:'Start the game before using cheats.'}:{}),inventory:active?inventory.snapshot():null,pets:active?pets.snapshot():[],room:active?rooms?.snapshot()??null:null,...(active&&pets.stored?pets.stored():{})};
  if(message)result.message=message;
  return JSON.parse(JSON.stringify(result));
 }
 async function perform(operation){
  if(!allowed())throw Error('Cheat Options is disabled for this game.');
  if(pending||isBusy())throw Error('The game is busy. Try again when the current operation finishes.');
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
  const keys=isInventory||allPets.has(action)?['action']:['action','petId',...(ARGUMENTS[action]??[])];
  if(Object.keys(request).some(key=>!keys.includes(key)))throw TypeError('Unsupported cheat argument.');
  if(isPet&&!allPets.has(action)&&(typeof request.petId!=='string'||!request.petId))throw TypeError('Select a pet first.');
  if((action==='set-age'||action==='grow-up')&&(!Number.isFinite(request.value)||!Number.isInteger(request.value)))throw TypeError('Enter a whole-number age / growth value.');
  if(action==='make-pregnant'&&request.litterSize!=null&&(!Number.isInteger(request.litterSize)||request.litterSize<1||request.litterSize>4))throw TypeError('Choose a litter size from 1 to 4, or natural.');
  for(const key of keys.slice(2))if(key!=='litterSize'&&(key==='partnerId'?typeof request.partnerId!=='string'||!request.partnerId:!Number.isInteger(request[key])))throw TypeError(key==='partnerId'?'Select the other pet first.':'Enter whole numbers.');
  // Copy before queuing so changes to the caller's form cannot retarget an action.
  return{...request};
 }
 return Object.freeze({
  snapshot:()=>perform(()=>current()),
  apply(request){const command=validate(request);return perform(async()=>{
   if(!actionAllowed(command.action))throw Error('This cheat is disabled for this game.');
   if(!ready())throw Error('Start the game before using cheats.');
   const target=roomActions.has(command.action)?rooms:inventoryActions.has(command.action)?inventory:pets;
   if(!target)throw Error('Room controls are unavailable.');
   const message=await target.apply(command);
   if(inventoryActions.has(command.action))await commit();
   return current(typeof message==='string'?message:message?.message);
  });},
  // The Hosts section's live line: read only, outside the exclusive boundary (which stops the game loop), so the
  // panel can ask it twice a second; null while an operation runs or the game is not running.
  hostStatus(){if(!allowed()||pending||isBusy()||!ready()||typeof rooms?.hostStatus!=='function')return null;return JSON.parse(JSON.stringify(rooms.hostStatus()));},
 });
}
