// The requested scene takes precedence while the first frame of a room is being built.
export function sceneName(scene){
 const value=scene?.field32a;
 if(typeof value==='string')return value.split('\0',1)[0];
 if(!(value instanceof Uint8Array))return null;
 const end=value.indexOf(0);
 return String.fromCharCode(...value.subarray(0,end<0?value.length:end));
}

export function createApplicationSnapshots(context){
 const {world,manager,app,caseNullWatch,mixerGlobals,audio,watchPlatform,windows,surface,
  messages,clientInput,heap,introDialogs}=context;
 // The touch arrow keys follow the car even while it is in the player's hand.
 function redToyCarOut(){
  const area=world.global66a820;
  if(!area)return false;
  const count=manager.actorCount;
  if(!count)return false;
  const actors=manager.actors;
  for(let i=0;i<count;i++){
   const s=actors[i]?.execution;
   if(s?.field0?.module?.container==='Toyz/Red Toy Car.toy'&&s.field3b64===area)return true;
  }
  return false;
 }
 function collect(reportOnly){
  const {state,loop}=context;
  if(['closed','closing','failed'].includes(state))return {
   state,...(state==='failed'?{loop:loop?.diagnostics()??null}:{}),
   stack:heap.stackDiagnostics(),heap:heap.diagnostics(),audio:audio.diagnostics(),
   mixers:mixerGlobals.field662060,watchers:watchPlatform.diagnostics(),windows:windows.diagnostics(),
   display:surface.displayDiagnostics(),graphics:surface.diagnostics(),messages:messages.diagnostics(),
   input:clientInput.diagnostics()
  };
  return {
   state,assetTrial:context.assetTrial?.ready===true,
   autosave:reportOnly?undefined:context.petAutosaveController?.snapshot()??null,
   phase:app.fieldc,tick:world.getShlGlobals()?.field368??null,scenes:manager.field38,
   scene:sceneName(manager.field14?.fieldc)??sceneName(manager.field4?.fieldc),
   actors:manager.actorCount,redToyCar:reportOnly?undefined:redToyCarOut(),caseNull:caseNullWatch.last,
   mixers:mixerGlobals.field662060,audio:audio.diagnostics(),watchers:watchPlatform.diagnostics(),
   intro:reportOnly?undefined:introDialogs.diagnostics(),stack:heap.stackDiagnostics(),
   display:surface.displayDiagnostics(),messages:messages.diagnostics(),
   input:clientInput.diagnostics(),loop:loop?.diagnostics()??null
  };
 }
 return {snapshot:()=>collect(false),reportSnapshot:()=>collect(true),redToyCarOut};
}
