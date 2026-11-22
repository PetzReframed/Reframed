// Toy Options, dialog 606. 11a8:098a loads the signed profile words.
// 11b8:06b3 previews edits on the live owners and restores the opening
// values on Cancel. The preferences apply across eggs.
const rows = new Map([
 [100, {min:0, max:1, initial:0}],
 [101, {field:'ballJumpStrength', min:1, max:8, initial:4}],
 [102, {field:'magnetRange', min:100, max:500, initial:350}],
 [103, {field:'magnetIntensity', min:1, max:4, initial:2}],
 [104, {field:'magnetCriticalMass', min:1, max:13, initial:4}],
 [105, {field:'magnetOnlyWhenHeld', min:0, max:1, initial:0}],
 [106, {field:'atomicValence', min:1, max:7, initial:2}],
 [107, {field:'popBoxSongLength', min:0, max:3, initial:1}],
 [108, {field:'roboPogoFollow', min:0, max:2, initial:0}],
]);

export function bindOddballzToySettings(world){
 const profile = world.profileInts ??= new Map();
 function read(id){
  if(id===100)return profile.get(id)??0;
  return Number(world.shell[rows.get(id).field]);
 }
 function write(id,value){
  const row=rows.get(id);
  const bounded=Math.max(row.min,Math.min(row.max,value<<16>>16));
  if(id===100)profile.set(id,bounded);
  else world.shell[row.field]=id===105?Boolean(bounded):bounded;
 }
 for(const id of rows.keys()){
  const stored=world.scene.creatureProfiles?.toyOptions?.get(id);
  if(Number.isInteger(stored))write(id,stored);
 }
 // Edits preview immediately. Keep a failed OK eligible for the next OK,
 // even when that dialog reopened with the already-previewed values.
 const failed=new Set(),latest=new Map();
 async function save(changes){
  for(const id of changes.keys()){latest.set(id,changes);failed.delete(id);}
  let saved=false;
  try{
   const result=await world.scene.writeToyOptions?.(changes);
   saved=result!==false;
   return result;
  }finally{
   for(const [id,value] of changes){
    // IndexedDB orders these readwrite transactions on the same store.
    // An older commit still owns the durable value if the newer write fails.
    if(saved)world.scene.creatureProfiles?.toyOptions?.set(id,value);
    if(latest.get(id)!==changes)continue;
    latest.delete(id);
    if(!saved)failed.add(id);
   }
  }
 }
 let active=null,opening=null;
 // Port addition: one option written outside dialog 606. Song Length (107) left the dialog for the Pop Box's own
 // panel (pop-box-jukebox.js): the value is set and kept at once, under the same profile row as before. An open
 // dialog takes it as its opening value, so its Cancel does not put the old one back.
 world.writeToyOption=(id,value)=>{
  write(id,value);const kept=read(id);
  if(active)opening.set(id,kept);
  return save(new Map([[id,kept]]));
 };
 world.openToyOptions=()=>{
  if(active)return active;
  opening=new Map(Array.from(rows.keys(),id=>[id,read(id)]));
  const editor={
   read,
   preview(id,value){if(active===editor&&Number.isInteger(value))write(id,value);},
   // Defaults is the dialog's button: Song Length (107) is no longer one of its controls and keeps its value.
   defaults(){if(active===editor)for(const [id,row] of rows)if(id!==107)write(id,row.initial);},
   cancel(){
    if(active!==editor)return;
    for(const [id,value] of opening)write(id,value);
    active=null;
   },
   accept(){
    if(active!==editor)return;
    active=null;
    const changes=new Map();
    for(const [id,old] of opening){
     const value=read(id);
     if(value===old&&!failed.has(id))continue;
     changes.set(id,value);
    }
    if(changes.size)return save(changes);
   }
  };
  active=editor;
  return editor;
 };
 // The existing single-row editor shares the same modeless session.
 let previous,scale;
 world.openSeismoBallScale=()=>{
  const editor=world.openToyOptions();
  if(previous!==editor){
   previous=editor;
   scale={preview:value=>editor.preview(101,value),defaults:()=>editor.preview(101,4),
    cancel:editor.cancel,accept(value){if(value!==undefined)editor.preview(101,value);return editor.accept();}};
  }
  return scale;
 };
}
