// Tools > Editor's Put back into the game in a saved-pet world (browser-pet-editor-tool.js adopt, replace). A template
// pet, edited, is adopted under the name the player gives: the trial load, the file in Adopted Petz, the game's folder
// import and Adopt Now's records; put back a second time it becomes a pet of its own GUID. The home's own pet, edited, is
// tried and answered with the bytes the page writes, its new picture after the copy's own bytes. Refused: names the
// naming dialog refuses, a copy the game cannot load, a copy of a pet the roster does not hold. Needs the imported
// originals and the project Python, as every saved-pet world does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {ADOPTION_NAMES} from './test-pets.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeDirectoryWatcherGlobals} from '../../web/petz/native-directory-watchers.js';
import {createNativeModuleLoading} from '../../web/petz/native-module-loading.js';
import {createBrowserPetEditorTool} from '../../web/petz/browser-pet-editor-tool.js';
import {inspectPetAppearance,inspectPetHeader,replacePetLnz} from '../../web/petz/pet-save.js';

const resident={...BUILT_PETS.maleCat,pigsBunnies:true};
// The day after the built pets' adoption (native-built-pet-fixture.js); the clock stands still.
const NOW=Date.UTC(2026,10,2)/1000;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
// The copy the editor would hand over: the file with a comment line added to its adult definition, which the game's
// LnZ loading reads and passes over.
function edited(bytes){
 const {appearance:{adult}}=inspectPetAppearance(bytes),before=bytes.subarray(adult.offset,adult.offset+adult.byteLength);
 const after=new Uint8Array(before.length+11);after.set(before);after.set(Uint8Array.from('\r\n;edited\r\n',c=>c.charCodeAt(0)),before.length);
 return replacePetLnz(bytes,[{stage:'adult',before,after}]);
}
const prefix=bytes=>bytes.subarray(0,inspectPetAppearance(bytes).pictureOffset);
// The world as the template check prepares it (browser-pet-editor-template-original.test.mjs), with what the folder
// import uses (native-adopted-pets-directory-update-original.test.mjs), and a drive that keeps every write: the game's
// saves into the pet storage and the file Put back places in Adopted Petz.
function prepare(context,owners){
 const {world,heap,shell,filesystem}=owners,home=text(shell.field38),writes=[],placed=[],notices=[],peeked=[];
 installNativeReproductionFixturePlatform(context,owners);
 for(const name of [...productionStackNames,'PetUpdate','PetPicture','SurfaceDibExport','PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','PetSaveCoordinator','WorldAdmission','PetRegistryRefresh','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])
  world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.getNativeBallzBitmapStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 Object.assign(world,createBrowserSystemTime({now:()=>NOW*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>NOW*1000}).hostServices);
 let timer=0;world.timeGetTime=()=>(timer+=7919)>>>0;
 if(!Object.getOwnPropertyDescriptor(world,'global6587fc'))Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});
 // The pet fixtures leave plain null placeholders for some watcher globals (native-built-pet-fixture.js,
 // native-pet-conception-fixture.js); the folder import needs the static storage the game has, so they make way for it.
 for(const name of ['global6597e0','global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'])
  if(Object.getOwnPropertyDescriptor(world,name)?.value===null)delete world[name];
 initializeNativeDirectoryWatcherGlobals(world,heap);
 const ready=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));
 for(let step=ready.next();!step.done;step=ready.next(true)){assert.equal(step.value.kind,'write');filesystem.mountFile({path:home+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:NOW,ctime:NOW}});}
 for(const key of['createDirectoryA','fopen','fclose','statNativeFileMode','deleteFileA','moveFileA'])world[key]=filesystem.hostServices[key];
 world.resolveNativeShellPath479330=(path,out)=>createNativeModuleLoading(world).resolve(path,out);
 world.getForegroundWindow=()=>shell.field540;world.postMessageA=(...a)=>{notices.push(a);return 1;};world.peekMessageA=(...a)=>{peeked.push(a.slice(1));return 1;};
 world.resetEvent??=()=>1;world.setEvent??=()=>1;
 world.getNativeRuntimeMemory??=()=>heap; //as production gives it: the Petz Profile's erase of a roster row reads it
 world.queryPerformanceCounter??=out=>{new DataView(out.buffer,out.byteOffset,8).setInt32(0,0x1234567,true);return 1;};
 world.writeNativePetFileTask=function*(path,bytes){return yield{kind:'file-write',path:String(path),bytes:bytes.slice()};};
 const drive=async task=>{let step=task.next();while(!step.done){const intent=step.value;
  if(intent.kind==='dialog'){step=task.next(world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param));continue;}
  if(intent.kind==='file-write'){placed.push(intent);filesystem.mountFile({path:intent.path,bytes:intent.bytes,stat:{mtime:NOW,ctime:NOW}});step=task.next(1);continue;}
  assert.equal(intent.kind,'write');writes.push({name:intent.name,bytes:intent.bytes.slice()});filesystem.mountFile({path:home+intent.relativePath,bytes:intent.bytes,stat:{mtime:NOW,ctime:NOW}});step=task.next(true);}return step.value;};
 const scene=()=>Array.from({length:world.global66a860},(_,i)=>heap.readPointer(world.global66a85c,i*4)).filter(Boolean).map(pet=>pet.execution.field3694&65535).sort((a,b)=>a-b);
 const rows=()=>Array.from({length:world.global66aa04},(_,i)=>({index:i,row:owners.petRegistry.descriptorRows()[i],info:owners.petRegistry.infoRows()[i].fieldc}));
 return{world,heap,home,filesystem,writes,placed,notices,peeked,scene,rows,tool:createBrowserPetEditorTool(world,{drive})};
}
const refusal=code=>error=>error?.petEditorCode===code;

test('Put back into the game: an edited template is adopted under its name, and the home\'s edited pet is answered with its bytes',async context=>{
 let checked=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,primaryPet:resident,afterLiveTicks:async owners=>{
  const {world,heap,home,writes,placed,peeked,scene,rows,tool}=prepare(context,owners);
  // The world's own frames while this callback runs; every put-back, refused or not, leaves the stack as it found it.
  const frames=heap.stackDiagnostics().frames;
  const breeds=tool.breeds(),breed=breeds.find(row=>row.name===resident.breed)??breeds.find(row=>row.kind===resident.species);
  const made=await tool.make({breed:breed.index,sex:'female',age:30}),copy=edited(made.bytes),before=scene(),count=world.global66aa04;

  // Names the naming dialog refuses, before anything is tried or written.
  for(const [name,code]of [['   ','nameEmpty'],[ADOPTION_NAMES.adopted+'/','nameCharacters'],[ADOPTION_NAMES.adopted+'&','nameCharacters'],[ADOPTION_NAMES.adopted+'一','nameCharacters'],
   ['x'.repeat(237),'nameLong'],['CON','nameReserved'],[resident.name,'nameTaken'],[resident.name.toUpperCase(),'nameTaken']])
   await assert.rejects(tool.adopt({name,bytes:copy}),refusal(code),name);
  // A copy the game cannot load: its payload checksum no longer matches.
  const broken=copy.slice();broken[inspectPetAppearance(copy).appearance.adult.offset]^=1;
  await assert.rejects(tool.adopt({name:ADOPTION_NAMES.adopted,bytes:broken}),refusal('load'));
  assert.deepEqual(placed,[]);assert.deepEqual(writes,[]);assert.deepEqual(scene(),before);assert.equal(world.global66aa04,count);

  // The template joins under the name given, with trailing spaces trimmed as 40e940 trims them.
  assert.deepEqual(await tool.adopt({name:ADOPTION_NAMES.adopted+'  ',bytes:copy}),{name:ADOPTION_NAMES.adopted});
  assert.equal(world.global66aa04,count+1,'one roster row');assert.deepEqual(scene(),before,'the trial pet left the scene');
  assert.equal(placed.length,1);assert.equal(placed[0].path,home+'\\Adopted Petz\\'+ADOPTION_NAMES.adopted+'.pet');
  assert.deepEqual(prefix(placed[0].bytes),prefix(copy),'the file placed is the copy up to its picture marker');
  assert.ok(inspectPetAppearance(placed[0].bytes).pictureBytes>0,'with the picture the trial took');
  assert.deepEqual(peeked,[[owners.shell.field540,0x862,0x862,1]],'the folder import\'s notice is removed');
  const joined=rows().find(x=>text(x.row.field2)===ADOPTION_NAMES.adopted);assert.ok(joined);
  const header=inspectPetHeader(made.bytes);
  assert.equal(joined.row.field0&65535,header.characterId&65535,'a first adoption keeps the template\'s own ID');
  assert.deepEqual(Array.from(joined.row.field320.slice(0,16)),Array.from(made.bytes.subarray(0x320,0x330)),'and its GUID');
  assert.equal(joined.info.field5bbb4.field18,NOW,'the adoption time Adopt Now writes');
  assert.ok(writes.some(x=>x.name===ADOPTION_NAMES.adopted),'saved into the pet storage');
  const saved=writes.filter(x=>x.name===ADOPTION_NAMES.adopted).at(-1).bytes;
  assert.equal(inspectPetHeader(saved).name,ADOPTION_NAMES.adopted);
  assert.equal(inspectPetAppearance(saved).appearance.adult.text,inspectPetAppearance(copy).appearance.adult.text,'the edited definitions');

  // The same template put back again is a pet of its own: the folder import gives it a fresh GUID and ID. The roster's
  // rows move when a trial adds and erases its own, so the first pet's GUID and ID are read before.
  const firstGuid=Array.from(joined.row.field320.slice(0,16)),firstId=joined.row.field0&65535;
  await assert.rejects(tool.adopt({name:ADOPTION_NAMES.adopted.toLowerCase(),bytes:copy}),refusal('nameTaken'));
  assert.deepEqual(await tool.adopt({name:ADOPTION_NAMES.secondAdopted,bytes:copy}),{name:ADOPTION_NAMES.secondAdopted});
  const second=rows().find(x=>text(x.row.field2)===ADOPTION_NAMES.secondAdopted);assert.ok(second);
  assert.notDeepEqual(Array.from(second.row.field320.slice(0,16)),firstGuid);assert.notEqual(second.row.field0&65535,firstId);

  // The home's own pet: tried, answered with the bytes to write, nothing written.
  const file=owners.filesystem.fileBytes(home+'\\Adopted Petz\\'+resident.name+'.pet');assert.ok(file);
  const pet=edited(file),written=writes.length,inScene=scene(),roster=world.global66aa04,own=()=>rows().find(x=>text(x.row.field2)===resident.name).info,record=own();
  const answer=await tool.replace({bytes:pet});
  assert.deepEqual(prefix(answer.bytes),prefix(pet),'the copy\'s own bytes up to its picture');
  assert.equal(inspectPetAppearance(answer.bytes).payloadChecksumVerified,true);
  assert.equal(writes.length,written,'the game writes nothing: the page does');assert.deepEqual(scene(),inScene,'the trial pet never stays');
  assert.equal(world.global66aa04,roster,'the trial\'s own roster row is erased');assert.equal(own(),record,'the pet keeps its own record');

  // The Test Pen keeps a copy out alongside the resident until it closes.
  const ids=()=>rows().map(entry=>entry.row.field0&65535),originalIds=ids(),files=placed.length;
  await assert.rejects(tool.openTrial(broken),refusal('load'));
  const {actor,close}=await tool.openTrial(pet);
  try{
   const id=actor.execution.field3694&65535;
   assert.ok(actor.execution.field39a8&0x200,'the copy cannot be saved');
   assert.ok(!originalIds.includes(id)&&!inScene.includes(id),'a free ID');
   assert.deepEqual(ids(),[...originalIds,id]);
   assert.ok(scene().includes(id)&&actor.execution.field3b64===world.global66a810.field4.fieldc,'the actor is in the current room');
   assert.ok(actor.execution.field4b64!==record&&actor.execution.field4b64===rows().at(-1).info,'the copy uses its own record');
   assert.equal(heap.stackDiagnostics().frames,frames,'the pen holds no native stack frames');
  }finally{await close();}
  await close();
  assert.deepEqual(ids(),originalIds);assert.equal(world.global66aa14,roster);assert.equal(own(),record);
  assert.deepEqual(scene(),inScene);assert.equal(writes.length,written);assert.equal(placed.length,files);

  // A copy of a pet the roster does not hold under that name, ID and GUID (the template keeps its breed's name).
  await assert.rejects(tool.replace({bytes:copy}),refusal('gone'));
  await assert.rejects(tool.replace({bytes:broken}),refusal('load'));
  assert.equal(heap.stackDiagnostics().frames,frames,'no native stack frame is left open');
  checked=true;
  return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');}};
 }});
 assert.ok(checked);
});
