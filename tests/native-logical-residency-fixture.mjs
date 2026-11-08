// Passive local profiling observer. No gameplay writes and no retroactive acceptance.
// AttachSprite 4b6ea3..4b6eb2 passes carrier+3430 as MoveToArea's target Host.
// SetPetIAmCarrying 4f5d20 maintains carrier+3ee8 / child+3ed8 and the holder.
export function classifyLogicalResidents({actors,area,expected,read}) {
 const nil=x=>x==null||x===0;
 const registered=new Set(actors),wanted=new Set(expected.map(e=>e.actor)),cache=new Map(),failures=[];
 const result={valid:false,members:[],mix:{direct:0,held:0},failures,unexpected:[]};
 const fail=(id,reason)=>failures.push({id,reason});
 if(!area){fail(null,'missing-area');return result;}
 if(registered.size!==actors.length){fail(null,'duplicate-registration');return result;}
 if(wanted.size!==expected.length||new Set(expected.map(e=>e.id)).size!==expected.length){fail(null,'duplicate-expected');return result;}
 function info(a){
  if(!registered.has(a))throw Error('unregistered-actor');
  if(!cache.has(a))cache.set(a,read(a));
  const s=cache.get(a);if(!s||!s.live)throw Error('retired-or-deleted-actor');
  return s;
 }
 function path(start){
  const seen=new Set(),chain=[];let actor=start;
  for(let depth=0;depth<=actors.length;depth++){
   if(seen.has(actor))throw Error('carrier-cycle');seen.add(actor);
   const s=info(actor);chain.push(actor);
   if([13,15,16].includes(s.state))throw Error('arrival-or-departure-state');
   if(s.host===area){
    if(!nil(s.carrier)||!nil(s.holder))throw Error('direct-host-with-held-reference');
    return chain;
   }
   const carrier=s.carrier;if(nil(carrier))throw Error('detached-or-foreign-host');
   const parent=info(carrier);
   if(s.host!==parent.ownHost)throw Error('carrier-host-mismatch');
   if(parent.carried!==actor)throw Error('nonreciprocal-carry-reference');
   if(s.holder!==carrier)throw Error('holder-mismatch');
   actor=carrier;
  }
  throw Error('carrier-depth-bound');
 }
 for(const e of expected){
  try{
   const s=info(e.actor);if(s.id!==e.id)throw Error('expected-identity-changed');
   const chain=path(e.actor);if(chain.some(a=>!wanted.has(a)))throw Error('carrier-outside-expected-family');
   if(!nil(s.carried)){
    const child=info(s.carried);
    if(!wanted.has(s.carried)||child.carrier!==e.actor||child.host!==s.ownHost||child.holder!==e.actor)throw Error('stale-carried-child-reference');
   }
   const mode=chain.length===1?'direct':'held';result.mix[mode]++;
   result.members.push({id:e.id,mode,carrierId:mode==='held'?info(s.carrier).id:null,depth:chain.length-1,state:s.state,ownUpdates:s.ownUpdates});
  }catch(error){fail(e.id,String(error?.message??error));}
 }
 // Extra workload is rejected even during arrival or with malformed carry refs.
 // Follow actual Host ownership independently of strict family-path validation.
 // Unrelated off-room actors remain allowed; every walk is registry-bounded.
 function rootedInArea(start){
  const seen=new Set();let actor=start;
  for(let depth=0;depth<=actors.length;depth++){
   if(seen.has(actor))return false;seen.add(actor);
   if(!cache.has(actor))cache.set(actor,read(actor));
   const s=cache.get(actor);if(!s)return false;
   if(s.host===area)return true;
   if(nil(s.host))return false;
   const parents=actors.filter(a=>{
    try{if(!cache.has(a))cache.set(a,read(a));return cache.get(a)?.ownHost===s.host;}catch{return false;}
   });
   if(parents.length!==1)return false;
   actor=parents[0];
  }
  return false;
 }
 for(const actor of actors)if(!wanted.has(actor)){
  try{if(rootedInArea(actor))result.unexpected.push(cache.get(actor).id);}catch(error){fail(null,'unreadable-extra-actor: '+String(error?.message??error));}
 }
 if(result.unexpected.length)fail(null,'unexpected-logical-residents');
 result.valid=failures.length===0;return result;
}

export function createLogicalResidentObserver(R,expectedIds,isPetTable){
 if(typeof isPetTable!=='function')throw Error('Canonical Pet table predicate required');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 function actors(){
  const count=manager.actorCount;
  if(!Number.isInteger(count)||count<0||count>manager.actors.length)throw Error('bounded-actor-registry');
  return manager.actors.slice(0,count).filter(a=>a&&isPetTable(a.execution.field0));
 }
 const initial=actors(),expected=expectedIds.map(id=>{
  const matches=initial.filter(a=>(a.execution.field3694&65535)===id);
  if(matches.length!==1)throw Error('Expected exact registered Pet ID '+id);
  return {id,actor:matches[0]};
 });
 if(new Set(expectedIds).size!==expectedIds.length||!expectedIds.length)throw Error('Unique nonempty expected Pet IDs required');
 function read(actor){
  heap.bytes(actor,0,1); // Enforce actual allocation liveness, not a retained JS shell.
  const s=actor.execution;
  return {id:s.field3694&65535,live:!s.flag1c8,host:s.field3b58.fieldc,ownHost:s.field3430,
   carrier:s.field3ed8.fieldc,carried:s.field3ee8.fieldc,holder:s.field3c2c.fieldc,state:s.field3d04,ownUpdates:s.field3e1c};
 }
 return Object.freeze({expected:expected.map(e=>({id:e.id})),snapshot(){
  if(world.global66a820!==area)return{valid:false,members:[],mix:{direct:0,held:0},failures:[{id:null,reason:'current-area-changed'}],unexpected:[]};
  try{return classifyLogicalResidents({actors:actors(),area,expected,read});}
  catch(error){return{valid:false,members:[],mix:{direct:0,held:0},failures:[{id:null,reason:String(error?.message??error)}],unexpected:[]};}
 }});
}
