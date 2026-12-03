// The original Case acquires each generated pet via its posted Pick A Pet
// command. Stop only the simulation timer while the native message is pending.
export function controlledRoomReplay(files, firstMeasured) {
 const pets=files.map((f,i)=>({name:f.name,stat:f.stat,id:i+1,writes:0,command:f.command,
  path:'C:\\Petz\\Adopted Petz\\'+f.name,bytes:Uint8Array.from(atob(f.encoded),c=>c.charCodeAt(0))}));
 if(pets.length!==2||pets[0].command===pets[1].command)throw Error('Expected two independently identified generated pets.');
 const admissions=[],store={loadFiles:async()=>pets,commit:async({name,bytes,stat,expectedId})=>{
  const pet=pets.find(f=>f.name===name);
  if(!pet||pet.id!==expectedId)throw Error('Unexpected pet save during controlled replay.');
  pet.bytes=bytes.slice();pet.stat=stat;pet.writes++;return pet;
 }};
 async function admit(runtime,world,pet,update,clock){
  const state=world.global66ab54.execution,refs=[state.field3d98,state.field3da8],slot=refs.findIndex(ref=>ref.fieldc===null);
  if(slot<0)throw Error('No empty Case slot at update '+update);
  const tick=world.getShlGlobals().field368,virtual=clock();
  runtime.stop();
  state.field3dc0=slot;
  if(!runtime.owners.messages.hostServices.postMessageA(world.getShlGlobals().field540,273,pet.command,0))throw Error('Case command not posted.');
  const deadline=performance.now()+15000;
  while((refs[slot].fieldc?.execution.field3694&65535)!==pet.command){
   if(performance.now()>deadline)throw Error('Case did not accept generated pet at update '+update);
   await new Promise(resolve=>setTimeout(resolve,5));
  }
  if(world.getShlGlobals().field368!==tick||clock()!==virtual)throw Error('Simulation advanced during Case admission.');
  admissions.push({update,tick,virtual,command:pet.command,slot});
  runtime.start();
 }
 return {store, admissions, boundary(runtime,world,update,clock){
  if(update===3||update===41)return admit(runtime,world,pets[update===3?0:1],update,clock);
  if(update>=firstMeasured){
   const manager=runtime.owners.manager,area=world.global66a820;
   const room=String.fromCharCode(...area.field32a.subarray(0,area.field32a.indexOf(0)));
   const present=new Set();
   for(const actor of manager.actors.slice(0,manager.actorCount)){
    const s=actor?.execution;
    if(s&&pets.some(p=>p.command===(s.field3694&65535))&&!(s.field39a8&0x200)&&s.field3b58?.fieldc===area)present.add(s.field3694&65535);
   }
   if(room!=='Family Room'||present.size!==2)throw Error('Both generated pets must be in Family Room at update '+update);
  }
 }, async saved(){
  return Promise.all(pets.map(async pet=>({command:pet.command,stat:pet.stat,writes:pet.writes,
   sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pet.bytes)),b=>b.toString(16).padStart(2,'0')).join('')})));
 }};
}
