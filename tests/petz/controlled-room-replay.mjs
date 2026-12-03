// The original Case acquires each generated pet via its posted Pick A Pet
// command. Stop only the simulation timer while the native message is pending.
export function controlledRoomReplay(files, firstMeasured, workload='family') {
 const count=workload==='restored-yard-12'?12:workload==='restored-yard-8'?8:2;
 const yard=count>2,roomName=yard?'Back Yard':'Family Room';
 const pets=files.map((f,i)=>({name:f.name,stat:f.stat,id:i+1,writes:0,command:f.command,
  path:'C:\\Petz\\Adopted Petz\\'+f.name,bytes:Uint8Array.from(atob(f.encoded),c=>c.charCodeAt(0))}));
 if(pets.length!==count||pets.some(p=>!Number.isInteger(p.command)||p.command<3000||p.command>3999)||
    new Set(pets.map(p=>p.command)).size!==count)throw Error('Expected independently identified generated pets for '+workload);
 const at=pets.map((_,i)=>3+38*i);
 let effective=null;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const roomOf=area=>area?.field32a?text(area.field32a):null;
 let roster=null;
 function bindRoster(runtime,world){
  if(roster||!yard)return;
  roster=Array.from({length:world.global66aa04},(_,i)=>{
   const bytes=runtime.owners.heap.bytes(world.global66aa00,i*0x430,0x430);
   return{name:text(bytes.subarray(2,0x102)),command:new DataView(bytes.buffer,bytes.byteOffset).getUint16(0,true)};
  });
  if(roster.length!==count||new Set(roster.map(p=>p.command)).size!==count)throw Error('Unexpected initialized Case roster '+JSON.stringify(roster));
  for(const pet of pets){
   const matches=roster.filter(r=>r.name.toLowerCase()===pet.name.replace(/\.pet$/i,'').toLowerCase());
   if(matches.length!==1||matches[0].command<3000||matches[0].command>3999)throw Error('Missing unique Case command for '+pet.name+': '+JSON.stringify(roster));
   pet.command=matches[0].command;
  }
 }
 const admissions=[],store={loadFiles:async()=>pets,commit:async({name,bytes,stat,expectedId})=>{
  const pet=pets.find(f=>f.name===name);
  if(!pet||pet.id!==expectedId)throw Error('Unexpected pet save during controlled replay.');
  pet.bytes=bytes.slice();pet.stat=stat;pet.writes++;return pet;
 }};
 async function admit(runtime,world,pet,update,clock){
  bindRoster(runtime,world);
  const state=world.global66ab54.execution,slots=world.nativeCaseSlots,refs=[state.field3d98,state.field3da8];
  if(yard&&roomOf(world.global66a820)!=='Family Room')throw Error('Populated replay admission requires Family Room at '+update+'; observed '+roomOf(world.global66a820));
  if(yard&&slots?.max!==count)throw Error('Expected '+count+' native Case slots');
  if(yard){
   for(let k=0;k<count;k++){
    const existing=slots.target(state,k),s=existing?.execution;
    if(!s||(s.field3694&65535)!==pet.command)continue;
    const manager=runtime.owners.manager;
    if((s.field39a8&0x200)||s.field3b58?.fieldc!==world.global66a820||
       !manager.actors.slice(0,manager.actorCount).some(a=>a&&(a===existing||runtime.owners.heap.token(a)===runtime.owners.heap.token(existing))))
     throw Error('Case references an inactive or wrong-area '+pet.name+' before admission');
    admissions.push({update,tick:world.getShlGlobals().field368,virtual:clock(),command:pet.command,slot:k,alreadyOut:true});
    return;
   }
  }
  const slot=slots?slots.firstEmpty(state):refs.findIndex(ref=>ref.fieldc===null);
  if(slot<0)throw Error('No empty Case slot at update '+update);
  const tick=world.getShlGlobals().field368,virtual=clock();
  runtime.stop();
  state.field3dc0=slot;
  if(!runtime.owners.messages.hostServices.postMessageA(world.getShlGlobals().field540,273,pet.command,0))throw Error('Case command not posted.');
  const deadline=performance.now()+15000;
  const target=()=>slots?slots.target(state,slot):refs[slot].fieldc;
  while((target()?.execution.field3694&65535)!==pet.command){
   if(performance.now()>deadline)throw Error('Case did not accept generated pet '+JSON.stringify({name:pet.name,command:pet.command,update,slot,
    selected:state.field3dc0,room:roomOf(world.global66a820),active:roomOf(runtime.owners.manager.field4?.fieldc),
    pending:roomOf(runtime.owners.manager.field14?.fieldc),mode:world.getShlGlobals().field278,roster,
    slots:Array.from({length:count},(_,i)=>(slots?slots.target(state,i):refs[i].fieldc)?.execution.field3694??null),
    actors:runtime.owners.manager.actors.slice(0,runtime.owners.manager.actorCount).map(a=>a?.execution?.field3694&65535).filter(id=>id>=3000&&id<=3999),
    messages:runtime.snapshot?.().messages}));
   await new Promise(resolve=>setTimeout(resolve,5));
  }
  if(world.getShlGlobals().field368!==tick||clock()!==virtual)throw Error('Simulation advanced during Case admission.');
  admissions.push({update,tick,virtual,command:pet.command,slot});
  runtime.start();
 }
 return {store, admissions,get effective(){return effective;},boundary(runtime,world,update,clock){
  const index=at.indexOf(update);
  if(index>=0)return admit(runtime,world,pets[index],update,clock);
  const departing=yard&&update===3+38*count;
  if(departing||update>=firstMeasured){
   const manager=runtime.owners.manager,area=world.global66a820;
   const room=roomOf(area);
   const present=new Set();
   const slots=world.nativeCaseSlots,state=world.global66ab54.execution;
   for(const actor of manager.actors.slice(0,manager.actorCount)){
    const s=actor?.execution;
    const admission=s&&admissions.find(a=>a.command===(s.field3694&65535));
    if(!admission||(s.field39a8&0x200)||s.field3b58?.fieldc!==area)continue;
    if(yard){
     const target=slots.target(state,admission.slot);
     if(!target||(target!==actor&&runtime.owners.heap.token(target)!==runtime.owners.heap.token(actor)))continue;
    }
    present.add(admission.command);
   }
   const restored=Boolean(world.restoredRoomSet?.[room]);
   const requiredRoom=departing?'Family Room':roomName;
   if(room!==requiredRoom||present.size!==count||restored!==yard)throw Error('Expected '+count+' generated pets in '+requiredRoom+' at update '+update+'; observed '+JSON.stringify([...present])+' in '+room+', restored='+restored);
   effective={room,roomSet:restored?'restored':'classic',petCount:present.size};
  }
 }, async saved(){
  return Promise.all(pets.map(async pet=>({command:pet.command,stat:pet.stat,writes:pet.writes,
   sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pet.bytes)),b=>b.toString(16).padStart(2,'0')).join('')})));
 }};
}
