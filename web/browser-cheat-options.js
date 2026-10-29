// A diagnostic failure can leave native automatic owners alive. Fail the
// Application before its exclusive boundary can restart the simulation.
export async function runBrowserCheatOperation(operation,{stackDiagnostics,onFailure}){
 try{return await operation();}
 catch(error){if(stackDiagnostics().frames)onFailure(error);throw error;}
}

// Explicit player actions run at the Application's existing exclusive boundary.
// Pet mutations remain in memory until the ordinary native save workflow runs.
export function createBrowserCheatOptions({runtimeSnapshot,isBusy=()=>false,allowed=()=>true,run,inventory,pets,commit=()=>{}}={}){
 for(const [name,value]of Object.entries({runtimeSnapshot,isBusy,allowed,run,commit}))if(typeof value!=='function')throw TypeError(`Cheat options requires ${name}.`);
 for(const [name,value]of Object.entries({inventory,pets}))if(typeof value?.snapshot!=='function'||typeof value?.apply!=='function')throw TypeError(`Cheat options requires ${name} controls.`);
 const inventoryActions=new Set(['unlock-toys','unlock-rooms']),petActions=new Set(['satisfy-needs','heal','set-age','finish-pregnancy']);let pending=false;
 function ready(){const s=runtimeSnapshot();return s?.state==='initialized'&&s.phase===2;}
 function current(message){
  const active=ready(),result={ready:active,...(!active?{reason:'Start the game before using cheats.'}:{}),inventory:active?inventory.snapshot():null,pets:active?pets.snapshot():[]};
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
  const {action}=request,isInventory=inventoryActions.has(action),isPet=petActions.has(action);
  if(!isInventory&&!isPet)throw TypeError('Unknown cheat action.');
  const keys=isInventory?['action']:action==='set-age'?['action','petId','value']:['action','petId'];
  if(Object.keys(request).some(key=>!keys.includes(key)))throw TypeError('Unsupported cheat argument.');
  if(isPet&&(typeof request.petId!=='string'||!request.petId))throw TypeError('Select a pet first.');
  if(action==='set-age'&&(!Number.isFinite(request.value)||!Number.isInteger(request.value)))throw TypeError('Enter a whole-number age / growth value.');
  // Copy before queuing so changes to the caller's form cannot retarget an action.
  return{...request};
 }
 return Object.freeze({
  snapshot:()=>perform(()=>current()),
  apply(request){const command=validate(request);return perform(async()=>{
   if(!ready())throw Error('Start the game before using cheats.');
   const message=await(inventoryActions.has(command.action)?inventory:pets).apply(command);
   if(inventoryActions.has(command.action))await commit();
   return current(typeof message==='string'?message:message?.message);
  });},
 });
}
