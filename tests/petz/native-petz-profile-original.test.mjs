import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS,buildNativePet,nativeBuiltPetAvailable,BUILT_PET_REQUIRED} from './native-built-pet-fixture.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativeShellLabelLifetime} from '../../web/petz/native-shell-label-lifetime.js';
import {createNativeShellStartupMedia} from '../../web/petz/native-shell-startup-media.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeFamilyTree} from '../../web/petz/native-petz-family-tree.js';
import {createNativePetzProfile,initializeNativePetzProfileGlobals,NATIVE_PETZ_PROFILE_DIALOG,NATIVE_RETURN_PET_DIALOG,NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS,initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {createNativePetStartupWorldReferences} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// Petz Profile 4140d0 over the five test pets (built through the port's adoption) read through the native
// PetzInfo reader: every Petz Info value, the "%s the %s" title, the comment
// box, OK/Cancel and the PetzInfo +5bbbc comment through a native save frame.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
// String 0x1bdd as stored in the original string table.
const FORMAT='  Owner:\t\t%s\r\n  Breed:\t\t%s\r\n  Gender:\t\t%s\r\n  %s\t%s\r\n  Age:\t\t%s\r\n  %s:    \t%s\r\n  MatchStatus:\t%s\r\n  %s\t%s\r\n  Happy Pet Certificate Earned: %s\r\n\r\nMini Games Results:\r\nObstacle Course:\t\t%d / %d\r\nMr Bonez:\t\t%d / %d\r\nMr Knight:\t\t%d / %d\r\nPrairie Dogs:\t\t%d / %d\r\nScarab Crunch:\t\t%d / %d\r\n\r\n';
const fill=(format,args)=>{let i=0;return format.replace(/%[sd]/g,()=>String(args[i++]));};
// The five test pets by role, and their roster facts (name, species, sex, breed) from tests/petz/test-pets.js, not
// read from the files.
const ROLES=['maleCat','femaleCat','secondFemaleCat','maleDog','femaleDog'];
const [CAT,FEMALE_CAT,SECOND_CAT,DOG,FEMALE_DOG]=ROLES.map(role=>BUILT_PETS[role].name);
const PETS=ROLES.map(role=>{const p=BUILT_PETS[role];return [p.name,p.species==='dog'?'Dogz':'Catz',p.sex==='male'?'Male':'Female',p.breed];});
function host(world,heap){
 const texts=new Map(),events=[],dialog={dialog:'petz-profile'},item=id=>({id});
 Object.assign(world,{
  getNativeRuntimeMemory:()=>heap,getDlgItem:(_h,id)=>item(id),setWindowLongA:(c,index,value)=>{events.push(['setWindowLong',c.id,index,value]);return index===-4?(value?.address===0x4131a0?{button:'default'}:null):0;},
  setDlgItemTextA:(_h,id,value)=>{texts.set(id,text(nativeRuntimeMemoryFor(value)?.bytes(value)??value));return 1;},getDlgItemTextA:(_h,id,out,max)=>{const s=(texts.get(id)??'').slice(0,max-1);out.set(ansi(s));return s.length;},
  setFocus:c=>{events.push(['focus',c.id]);return null;},beginPaint:(_h,ps)=>{heap.writePointer(ps,0,{dc:true});return {dc:true};},endPaint:()=>1,destroyWindow:()=>1,
  closeNativeIntroDialog401ef0:(_h,result)=>{events.push(['end',result]);return 1;},getNativePetzProfileDialogStackBytes:n=>(events.frame=new Uint8Array(n).fill(0xa5)),
  nativeAdoptionDialogGdi:{drawBitmap:(bitmap,_h,_dc,id,fill,mode)=>{events.push(['bitmap',bitmap,id,fill,mode]);return 1;}},
  sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,global66a9a8:heap.registerStaticStorage(new Uint8Array(50)),getNativeShellStartupMediaStackBytes:n=>new Uint8Array(n),registerNativeExitHandler:()=>{},getNativeErrorMessageStackBytes:n=>new Uint8Array(n)});if(world.global6444a8===undefined)initializeNativeErrorMessageGlobals(world,heap);
 const labels=heap.registerStaticStorage(new Uint8Array(16));createNativeShellLabelLifetime(world).construct(labels);createNativeShellStartupMedia(world).initializeLabels(labels);world.global66a948=labels;
 return {texts,events,dialog};
}
function expected(info,header,heap,status){
 const h=heap.bytes(header),d=new DataView(h.buffer,h.byteOffset,0x430),female=info.flag5bbb0!==0,anc=info.field5bbb4,when=new Date((anc.field14||anc.field18)*1000);
 const words=(d.getInt32(0x310,true)===0?'Newborn Infant Kitten Adult':'Newborn Infant Puppy Adult').split(' ');
 const ageBytes=heap.bytes(heap.readPointer(info,0x9b0),0x164,4),age=new DataView(ageBytes.buffer,ageBytes.byteOffset,4).getInt32(0,true); //trait 8 (+160) value
 const category=age<0?2:age<=5?0:age<=11?1:age<=29?2:3,g=new DataView(info.field5bc44.buffer,info.field5bc44.byteOffset,40);
 const pregnant=female&&!(d.getUint32(0x314,true)&8);
 return fill(FORMAT,[(p=>p===null||p===0||p?.address!==undefined?'':text(heap.bytes(p)))(info.field5bbb8.field4),text(h.subarray(0x330)),female?'Female':'Male',nilAncestor(anc)?'Adopted:':'Born:\t',`${MONTHS[when.getMonth()]} ${when.getDate()}, ${when.getFullYear()}`,words[category],female?'Spayed':'Neutered',info.flag5bbb1?'Yes':'No',status,pregnant?'Pregnant:':' ',pregnant?(info.field5bb90?'Yes':'No'):' ',info.flag5bc80?'Yes':'No',...Array.from({length:10},(_,i)=>g.getInt32(i*4,true))]);
}
const nilAncestor=a=>a.field0===null||a.field0===0;
// The owner text above: Adopt Now gave each built pet the name its naming dialog offers in a new home (Shell +240,
// string 0x1c02); a pet without one holds the game's static empty text rather than a heap allocation.
test('Petz Profile shows every Petz Info value of the test pets and keeps OK comments in PetzInfo +5bbbc',async context=>{
 if(!nativeBuiltPetAvailable()){context.skip(BUILT_PET_REQUIRED);return;}
 const built=[];for(const role of ROLES)built.push(await buildNativePet(BUILT_PETS[role])); //each adopted alone, before the live world
 return runSavedPetWorldOriginal(false,context,{afterLiveTicks:async({world:live,heap,actor:livePet})=>{
 const world=Object.create(live),{texts,events,dialog}=host(world,heap),count=PETS.length,rows=world.allocateNativePetConstruction(count*0x430),refs=world.allocateNativePetConstruction(count*16),infos=[],headers=[];
 for(const [i,[name]] of PETS.entries()){
  const saved=built[i].bytes.slice(),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved);
  assert.equal(createNativePetSaveDeserialization(Object.assign(Object.create(world),nativePetSaveInputHostServices)).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)),true);
  // Each pet was adopted alone with ID 3000; the roster gives each its own (3000 + its index), as the loader (4d93d0)
  // re-IDs a pet whose ID is taken. The live world's cat is the first, 3000.
  heap.bytes(header,0,2).set([(3000+i)&255,(3000+i)>>8]);
  heap.bytes(rows,i*0x430,0x430).set(heap.bytes(header,0,0x430));infos.push(info);headers.push(header);
 }
 const registry=world.getNativePetRegistry();registry.initializeInfoRows(refs,count);infos.forEach((info,i)=>registry.assignInfo(registry.referenceRows(refs)[i],info)); //real 16-byte PetzInfo reference rows
 for(const [key,value] of Object.entries({global66aa00:rows,global66aa10:refs,global66aa04:count,global66aa14:count,global66aa18:count}))Object.defineProperty(world,key,{value,writable:true}); //own values: the live world's adopted vectors stay untouched
 initializeNativePetzProfileGlobals(world);
 // The four rand() draws of each MatchStatus code.
 let draws=[];world.nextRandom=()=>{const v=draws.shift();assert.ok(Number.isInteger(v),'scripted rand');return v;};
 const profile=createNativePetzProfile(world);
 for(const [i,[name,,sex,breed]] of PETS.entries()){
  draws=[400,800,1200,1600];texts.clear();events.length=0;
  assert.equal(profile.procedure(dialog,0x110,0,i),0);assert.equal(draws.length,0);
  const status=texts.get(0x4a1).match(/MatchStatus:\t(\S+)/)[1];assert.match(status,/^[1-9A-HJ-NP-Z]{4}-[1-9A-HJ-NP-Z]{4}-[1-9A-HJ-NP-Z]{4}$/);
  assert.equal(texts.get(0x49f),`${name} the ${breed}`);
  assert.equal(texts.get(0x4a1),expected(infos[i],headers[i],heap,status));
  assert.match(texts.get(0x4a1),new RegExp(`Breed:\\t\\t${breed.replace('+','\\+')}\\r\\n  Gender:\\t\\t${sex}\\r\\n  Adopted:\\t`));
  assert.equal(texts.get(0x4a0),'');assert.deepEqual(events.at(-1),['focus',1]);assert.equal(world.global658a94,i);
  assert.deepEqual(events.slice(0,2),[['setWindowLong',0x4a2,-4,{address:0x4131a0}],['setWindowLong',0x4a2,-4,{button:'default'}]]);
  assert.equal(profile.procedure(dialog,0xf,0,0),1);assert.equal(events.at(-1)[2],0x49e);
  assert.equal(profile.procedure(dialog,0x111,2,0),1);assert.deepEqual(events.at(-1),['end',0]);
 }
 // The code of a known match ID, 1010100908, in the male cat's PetzInfo +5bc00 (an adopted pet's own is a random
 // number), with rand 400/800/1200/1600: digits 1,0,8,5,1,0,4,9,6,8 after mixing with 1,2,3,4, starting at digit 6.
 infos[0].field5bc00=1010100908;draws=[400,800,1200,1600];profile.procedure(dialog,0x110,0,0);assert.match(texts.get(0x4a1),/MatchStatus:\t52A7-3994-6251\r\n/);
 // The second female cat's mini-game results (wins / played), written into PetzInfo +5bc44 as Cheat Options' Set
 // results writes them (a new pet has played none).
 {const g=new DataView(infos[2].field5bc44.buffer,infos[2].field5bc44.byteOffset,40);[[0,3],[9,12],[19,35],[0,4],[21,21]].forEach(([wins,played],game)=>{g.setInt32(game*8,wins,true);g.setInt32(game*8+4,played,true);});}
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,2);assert.match(texts.get(0x4a1),/Obstacle Course:\t\t0 \/ 3\r\nMr Bonez:\t\t9 \/ 12\r\nMr Knight:\t\t19 \/ 35\r\nPrairie Dogs:\t\t0 \/ 4\r\nScarab Crunch:\t\t21 \/ 21\r\n/);
 profile.procedure(dialog,0x111,2,0);
 // Typing without EN_CHANGE keeps nothing; EN_CHANGE then OK adopts the text into +5bbbc.
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);texts.set(0x4a0,'Ignored');assert.equal(infos[1].field5bbbc.field4,null);assert.equal(profile.procedure(dialog,0x111,1,0),1);assert.equal(infos[1].field5bbbc.field4,null);
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);texts.set(0x4a0,'Likes yarn\r\nand naps');assert.equal(profile.procedure(dialog,0x111,(0x300<<16)|0x4a0,{id:0x4a0}),1);assert.equal(world.global65954c,1);
 // Cancel discards; OK keeps it.
 assert.equal(profile.procedure(dialog,0x111,2,0),1);assert.equal(world.global65954c,0);assert.equal(world.global6590e8.length,0);assert.equal(infos[1].field5bbbc.field4,null);
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);texts.set(0x4a0,'Likes yarn\r\nand naps');profile.procedure(dialog,0x111,(0x300<<16)|0x4a0,0);
 assert.equal(profile.procedure(dialog,0x111,1,0),1);assert.deepEqual(events.at(-1),['end',1]);assert.equal(text(heap.bytes(infos[1].field5bbbc.field4)),'Likes yarn\r\nand naps');assert.equal(world.global6590e8.length,0);
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);assert.equal(texts.get(0x4a0),'Likes yarn\r\nand naps');profile.procedure(dialog,0x111,2,0);
 // The comment survives a native save frame and a fresh PetzInfo read.
 const framed=createNativePetSaveFraming(world).frame(headers[1],infos[1]);assert.equal(framed.success,true);
 const fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes);
 assert.equal(createNativePetSaveDeserialization(Object.assign(Object.create(world),nativePetSaveInputHostServices)).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(text(heap.bytes(fresh.field5bbbc.field4)),'Likes yarn\r\nand naps');
 // Spay/Neuter 40dbf0: dialog 184 and confirmation 185 for the female cat (index 1), with the
 // original templates' texts; No (2) on either leaves +5bbb1, Yes then Spay sets it.
 const templates={0x4a6:'If you %s %s, %s will no longer be able to breed.',0x4a7:'Are you sure you want to %s %s?',0x4a8:'Are you ABSOLUTELY SURE you want to %s %s?',1:'Neuter',2:"Don't Neuter"};
 const spayTexts=new Map();Object.assign(world,{getNativeSpayDialogStackBytes:n=>new Uint8Array(n),getNativeSpayConfirmDialogStackBytes:n=>new Uint8Array(n),getDlgItemTextA:(h,id,out,max)=>{const s=(h===dialog?texts.get(id):templates[id])??'';out.set(ansi(s.slice(0,max-1)));return s.length;},
  setDlgItemTextA:(h,id,value)=>{(h===dialog?texts:spayTexts).set(id,text(nativeRuntimeMemoryFor(value)?.bytes(value)??value));return 1;}});
 const spay=(answers)=>{draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);const task=profile.procedureTask(dialog,0x111,0x525,0),seen=[];let step=task.next();
  while(!step.done){seen.push(step.value);assert.equal(step.value.kind,'dialog');assert.equal(step.value.param,1);assert.equal(world.getShlGlobals().field550,1+0);step=task.next(answers.shift());}
  assert.equal(step.value,1);profile.procedure(dialog,0x111,2,0);return seen.map(i=>[i.id,i.procedure.address]);};
 const shell=world.getShlGlobals(),modal=shell.field550;shell.field550=0;
 assert.deepEqual(spay([2]),[[0xb8,0x40d7d0]]);assert.equal(infos[1].flag5bbb1,0);
 assert.deepEqual(spay([1,2]),[[0xb8,0x40d7d0],[0xb9,0x40da10]]);assert.equal(infos[1].flag5bbb1,0);
 const box={box:184},confirm={box:185};
 assert.equal(profile.spayProcedure(box,0x110,0,1),1);assert.equal(world.global658be8,1);
 assert.deepEqual([...spayTexts],[[0x4a6,'If you spay '+FEMALE_CAT+', she will no longer be able to breed.'],[0x4a7,'Are you sure you want to spay '+FEMALE_CAT+'?']]);spayTexts.clear();
 assert.equal(profile.confirmProcedure(confirm,0x110,0,1),1);assert.equal(world.global658878,1);
 assert.deepEqual([...spayTexts],[[0x4a8,'Are you ABSOLUTELY SURE you want to spay '+FEMALE_CAT+'?'],[1,'Spay'],[2,"Don't Spay"]]);spayTexts.clear();
 assert.equal(profile.confirmProcedure(confirm,0x110,0,0),1);assert.deepEqual([...spayTexts],[[0x4a8,'Are you ABSOLUTELY SURE you want to neuter '+CAT+'?']]);spayTexts.clear();
 assert.equal(profile.spayProcedure(box,0x110,0,3),1);assert.equal(spayTexts.get(0x4a6),'If you neuter '+DOG+', he will no longer be able to breed.');
 events.length=0;assert.equal(profile.spayProcedure(box,0x111,(1<<16)|1,0),0);assert.deepEqual(events.at(-1),['end',(1<<16)|1]);assert.equal(profile.confirmProcedure(confirm,0x10,0,0),0);assert.deepEqual(events.at(-1),['end',2]);
 assert.equal(profile.spayProcedure(box,0x111,3,0),0);assert.equal(events.length,2);
 assert.deepEqual(spay([1,1]),[[0xb8,0x40d7d0],[0xb9,0x40da10]]);assert.equal(infos[1].flag5bbb1,1);
 // An already spayed pet gets error 0x3c with "spay" in both texts (401430); no dialog opens.
 const quiet=shell.flag2b;shell.flag2b=0;Object.defineProperty(world,'getNativeShellGlobalStorage',{value:()=>({global668a84:null}),configurable:true}); //ErrorMessage runs unless the Shell or screen saver suppresses it
 world.global6587d0=0;let message=null;{draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);const task=profile.procedureTask(dialog,0x111,0x525,0),step=task.next();message=step.value;assert.equal(message.kind,'message-box');assert.equal(text(world.global6444a8),'spay');assert.equal(text(world.global6448a8),'spay');assert.equal(world.global6696c0,0x3c);assert.equal(task.next(1).value,1);profile.procedure(dialog,0x111,2,0);}
 shell.flag2b=quiet;delete world.getNativeShellGlobalStorage;shell.field550=modal;infos[1].flag5bbb1=0;
 // Rename 0x523 (40fc30) on the female dog (index 4): dialog 160 (40ea70, param 2) seeded with her name,
 // breed and owner; Cancel (0) changes nothing; OK deletes the old Adopted Petz file and saves her new name.
 if(world.global658e10===undefined)initializeNativeAdoptionDialogGlobals(world,heap);
 const sceneIds=Array.from({length:world.global66a860},(_,i)=>heap.readPointer(world.global66a85c,i*4).execution.field3694&65535),idOf=i=>new DataView(rows.buffer,rows.byteOffset+i*0x430,2).getUint16(0,true);
 assert.ok(![0,1,2,3,4].some(i=>sceneIds.includes(idOf(i))),'no roster pet is out in the Family Room');
 const shellBytes=(o,n)=>nativeRuntimeMemoryFor(shell)?.bytes(shell,o,n)??shell[`field${o.toString(16)}`],root=text(shellBytes(0x38,260)),ownerBefore=shellBytes(0x240,0x100).slice(),files=[],base=shell.field550;
 const monitor={field0:{event:'pet folder'},flag14:0,flag15:0};world.global6597e4=monitor;world.getNativePetSaveCoordinatorStackBytes??=n=>new Uint8Array(n);
 Object.assign(world,{resetEvent:e=>{files.push(['reset',e===monitor.field0,monitor.flag14]);return 1;},setEvent:e=>{files.push(['set',e===monitor.field0,monitor.flag15]);return 1;},deleteFileA:path=>{files.push(['delete',text(path)]);return 1;}});
 const run=(id,answers)=>{const task=profile.procedureTask(dialog,0x111,id,0),seen=[];let step=task.next();while(!step.done){seen.push(step.value);step=task.next(answers.shift()(step.value));}assert.equal(answers.length,0,'every scripted answer used');return {result:step.value,seen};};
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,4);
 // 40fc30 offers her own owner text in the owner box: the one Adopt Now gave the built pet.
 const ownerText=infos[4].field5bbb8.field4;assert.ok(ownerText!==null&&ownerText!==0,'a built pet has an owner text');const owner=text(heap.bytes(ownerText));
 let renamed=run(0x523,[intent=>{assert.deepEqual([intent.kind,intent.id,intent.procedure,intent.param],['dialog',0xa0,NATIVE_ADOPTION_DIALOGS.name,2]);
  assert.deepEqual([text(world.global658e10),text(world.global659104),text(world.global659424)],[FEMALE_DOG,'Scottie',owner]);assert.equal(world.global658f24,4);assert.equal(shell.field550,base+1);return 0;}]);
 assert.equal(renamed.result,1);assert.equal(text(heap.bytes(rows,4*0x430+2,256)),FEMALE_DOG);assert.deepEqual(files,[]);assert.equal(shell.field550,base);
 renamed=run(0x523,[()=>{world.global658e10.set(ansi(FEMALE_DOG+'ie'));world.global659424.set(ansi('Owner Two'));return 1;},
  intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,'\\Adopted Petz\\'+FEMALE_DOG+'ie.pet');
   assert.deepEqual(files,[['reset',true,1],['delete',`${root}\\Adopted Petz\\${FEMALE_DOG}.pet`]]);
   const fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430);
   assert.equal(createNativePetSaveDeserialization(Object.assign(Object.create(world),nativePetSaveInputHostServices)).read(createNativePetSaveInput(intent.bytes),header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);
   assert.deepEqual([text(heap.bytes(header,2,256)),text(heap.bytes(fresh.field5bbb8.field4)),text(heap.bytes(fresh.field5bbb4.field8)),text(heap.bytes(fresh.field5bbb4.field10))],[FEMALE_DOG+'ie','Owner Two',FEMALE_DOG+'ie','Owner Two']);
   const comment=i=>i.field5bbbc.field4?text(heap.bytes(i.field5bbbc.field4)):null;assert.equal(comment(fresh),comment(infos[4]));
   createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);return true;}]);
 assert.equal(renamed.result,1);assert.deepEqual(files.at(-1),['set',true,1]);assert.deepEqual([monitor.flag14,monitor.flag15],[0,1]);assert.equal(shell.field550,base);
 assert.equal(text(heap.bytes(rows,4*0x430+2,256)),FEMALE_DOG+'ie');assert.equal(text(shellBytes(0x240,0x100)),'Owner Two');shellBytes(0x240,0x100).set(ownerBefore);
 profile.procedure(dialog,0x111,2,0);
 // Restore Original Colors 0x526 (40ce00) runs 40ce00 over the pet's index; a pet not in the room leaves the scene untouched.
 let restores=0;world.getNativePetColorRestoreStackBytes=n=>{restores++;assert.equal(n,0x34);return new Uint8Array(n);};
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,2);assert.equal(profile.procedure(dialog,0x111,0x526,0),1);assert.equal(restores,1);profile.procedure(dialog,0x111,2,0);
 // Return 0x4f4 (40def0): No on 161 or 162 keeps the pet; a pet out in the room (in the scene sprite vector 66a85c) gets error 0x49.
 world.global6587d0=0;const quiet2=shell.flag2b;shell.flag2b=0;Object.defineProperty(world,'getNativeShellGlobalStorage',{value:()=>({global668a84:{saver:true}}),configurable:true});
 const returnDialog=(answer,expectId)=>intent=>{assert.deepEqual([intent.kind,intent.id,intent.procedure,intent.param],['dialog',expectId,NATIVE_RETURN_PET_DIALOG,world.global658a94]);return answer;};
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,3);events.length=0;
 for(const answers of [[returnDialog(2,0xa1)],[returnDialog(1,0xa1),returnDialog(2,0xa2)]]){const n=answers.length,r=run(0x4f4,answers);assert.equal(r.result,1);assert.equal(r.seen.length,n);}assert.equal(world.global66aa04,5);assert.equal(events.some(e=>e[0]==='end'),false);
 profile.procedure(dialog,0x111,2,0);draws=[0,0,0,0];profile.procedure(dialog,0x110,0,0);
 // The live male cat is out in the Family Room under the fixture's world id; the roster row takes that id for this check.
 const savedId=idOf(0),liveId=livePet.execution.field3694&65535;assert.ok(sceneIds.includes(liveId));new DataView(rows.buffer,rows.byteOffset,2).setUint16(0,liveId,true);
 const outInRoom=run(0x4f4,[returnDialog(1,0xa1),returnDialog(1,0xa2),intent=>{assert.equal(intent.kind,'message-box');assert.equal(world.global6696c0,0x49);assert.equal(text(world.global6444a8),CAT);return 1;}]);
 assert.equal(outInRoom.result,1);assert.equal(world.global66aa04,5);profile.procedure(dialog,0x111,2,0);new DataView(rows.buffer,rows.byteOffset,2).setUint16(0,savedId,true);
 // Return of the male dog (index 3): Returned Petz is created, "<male dog>.pet" and "<male dog>2.pet" are taken (0xb7 then fopen "rb"),
 // the file moves to <male dog>3.pet, his rows are erased, the Case slots are re-indexed (4e4ff0) and the profile closes with 0.
 const moves=[],taken=new Set([`${root}\\Returned Petz\\${DOG}2.pet`]);let lastError=0;
 Object.assign(world,{createDirectoryA:path=>{moves.push(['mkdir',text(path)]);return 1;},getLastError:()=>lastError,
  moveFileA:(from,to)=>{moves.push(['move',text(from),text(to)]);if(text(to).endsWith('\\'+DOG+'.pet')){lastError=0xb7;return 0;}lastError=0;return 1;},
  fopen:(path,mode)=>{assert.equal(text(mode),'rb');moves.push(['fopen',text(path)]);return taken.has(text(path))?{file:text(path)}:null;},fclose:()=>0,countNativeAdoptedPets47a460:receiver=>{moves.push(['count',receiver.saver]);return 0;}});
 const caseActor=createNativePetStartupWorldReferences(world).caseReference(),slots=caseActor.fieldc.execution,saved=[slots.field3db8,slots.field3dbc];createNativeReferenceLink(world).destroy(caseActor,0);
 const before=infos.slice();draws=[0,0,0,0];profile.procedure(dialog,0x110,0,3);events.length=0;files.length=0;
 const returned=run(0x4f4,[returnDialog(1,0xa1),returnDialog(1,0xa2)]);
 assert.equal(returned.result,1);assert.deepEqual(events.at(-1),['end',0]);
 assert.deepEqual(moves,[['mkdir',`${root}\\Returned Petz\\`],['move',`${root}\\Adopted Petz\\${DOG}.pet`,`${root}\\Returned Petz\\${DOG}.pet`],['fopen',`${root}\\Returned Petz\\${DOG}2.pet`],['fopen',`${root}\\Returned Petz\\${DOG}3.pet`],['move',`${root}\\Adopted Petz\\${DOG}.pet`,`${root}\\Returned Petz\\${DOG}3.pet`],['count',true]]);
 assert.deepEqual(files,[['reset',true,1],['set',true,1]]);
 assert.equal(world.global66aa04,4);assert.equal(world.global66aa14,4);assert.deepEqual(Array.from({length:4},(_,i)=>text(heap.bytes(world.global66aa00,i*0x430+2,256))),[CAT,FEMALE_CAT,SECOND_CAT,FEMALE_DOG+'ie']);
 assert.deepEqual(Array.from({length:4},(_,i)=>heap.readPointer(world.global66aa10,i*16+12)),[before[0],before[1],before[2],before[4]]);
 const ids=Array.from({length:4},(_,i)=>new DataView(heap.bytes(world.global66aa00).buffer,heap.bytes(world.global66aa00).byteOffset+i*0x430,2).getInt16(0,true));
 const expectIndex=pet=>pet?((i=>i<0?4:i)(ids.indexOf(pet.execution.field3694<<16>>16))):-1;
 assert.deepEqual([slots.field3db8,slots.field3dbc],[expectIndex(slots.field3da4),expectIndex(slots.field3db4)]);[slots.field3db8,slots.field3dbc]=saved;
 shell.flag2b=quiet2;delete world.getNativeShellGlobalStorage;
 // Pick A Pet 0x4a2: BM_GETSTATE 0 does nothing; otherwise popup 412e50 lists every adopted pet ("%s the %s",
 // LoadInfo id, picture, species icon, item data 4 +2 for a female) and opens through PFTrackPopupMenu 407cc0
 // at the button's right/top plus Shell +2bc/+2c0. A row (3000..3999) re-initializes the dialog for its pet.
 const menus=new Map(),shown=[],sent=[];let buttonState=8,nextMenu=1;const button={button:0x4a2};
 Object.assign(world,{createPopupMenu:()=>{const m={menu:nextMenu++};menus.set(m,[]);return m;},destroyMenu:m=>{menus.delete(m);return 1;},
  insertMenuItemA:(m,at,byPosition,raw)=>{assert.equal(byPosition,1);const b=nativeRuntimeMemoryFor(raw).bytes(raw,0,0x2c),d=new DataView(b.buffer,b.byteOffset,0x2c),h=nativeRuntimeMemoryFor(raw);
   menus.get(m).splice(at,0,{size:d.getUint32(0,true),mask:d.getUint32(4,true),state:d.getUint32(12,true),id:d.getInt32(16,true),picture:h.readPointer(raw,0x18),icon:h.readPointer(raw,0x1c),data:d.getUint32(0x20,true),text:text(h.bytes(h.readPointer(raw,0x24))),cch:d.getUint32(0x28,true)});return 1;},
  removeMenu:(m,at,flags)=>{assert.equal(flags,0x400);menus.get(m).splice(at,1);return 1;},
  getWindowRect:(c,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);[100,200,180,220].forEach((v,i)=>d.setInt32(i*4,v,true));return 1;},
  sendMessageA:(h,m,wp,lp)=>{if(m===0xf2)return buttonState;sent.push([h,m,wp,lp]);return m===0x110?profile.procedure(h,m,wp,lp):0;},invalidateRect:(h,r,erase)=>{sent.push(['invalidate',h,r,erase]);return 1;},
  showNativeBrowserPopup407cc0:(...args)=>{shown.push(['pf',...args]);return 1;},trackPopupMenu:(...args)=>{shown.push(['track',...args]);return 1;},getNativeCasePetThreshold4db3b0:()=>0});
 const pf=shell.field2bc,pt=shell.field2c0;if(world.global66a968===undefined){world.global66a968=heap.registerStaticStorage(new Uint8Array(8));heap.writePointer(world.global66a968,0,{icon:'Catz'});heap.writePointer(world.global66a968,4,{icon:'Dogz'});} //PetzIcons::s_Self species icons
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,0);buttonState=0;assert.equal(profile.procedure(dialog,0x111,0x4a2,button),1);assert.equal(shown.length,0);buttonState=8;
 assert.equal(profile.procedure(dialog,0x111,0x4a2,button),1);
 const pickRows=menus.get(shell.field75c);assert.deepEqual(shown.at(-1),['pf',world.global658868,shell.field75c,0,180+pf,200+pt,0,dialog,0]);assert.deepEqual([shell.field504,shell.field508],[180,200]);
 assert.deepEqual(pickRows.map(r=>[r.size,r.mask,r.state,r.id,r.text,r.cch,r.data]),[[CAT,'B+W Shorthair',0],[FEMALE_CAT,'Siamese',2],[SECOND_CAT,'Calico',2],[FEMALE_DOG+'ie','Scottie',2]].map(([n,b,f],i)=>[0x2c,0x3b,0,idOf(i),`${n} the ${b}`,`${n} the ${b}`.length,4+f]));
 assert.ok(pickRows.every(r=>r.icon!==null&&r.icon!==0));
 // The female cat's row: the dialog takes her index through a fresh WM_INITDIALOG and repaints.
 sent.length=0;draws=[0,0,0,0];assert.equal(profile.procedure(dialog,0x111,idOf(1),0),1);assert.deepEqual(sent.map(s=>s.slice(0,4)),[[dialog,0x110,0,1],['invalidate',dialog,null,0]]);assert.equal(world.global658a94,1);assert.equal(texts.get(0x49f),FEMALE_CAT+' the Siamese');
 // Petz II import confirmation (dialog 167, 4c5980) for a pet still marked 0xc00: from a Pick A Pet row it is owned by
 // the profile; Female (7) sets PetzInfo +5bbb0 and AncestryInfo +31 and clears the marks; then WM_INITDIALOG.
 const flags=new DataView(heap.bytes(world.global66aa00).buffer,heap.bytes(world.global66aa00).byteOffset+2*0x430+0x314,4),oldFlags=flags.getUint32(0,true),oldSex=infos[2].flag5bbb0;
 flags.setUint32(0,oldFlags|0x400,true);infos[2].flag5bbb0=0;sent.length=0;draws=[0,0,0,0];
 const picked=run(idOf(2),[intent=>{assert.deepEqual([intent.kind,intent.id,intent.parent,intent.procedure],['dialog',0xa7,dialog,NATIVE_IMPORT_CONFIRM_DIALOG]);
  assert.equal(text(heap.bytes(heap.readPointer(intent.param,0))),SECOND_CAT);assert.equal(heap.bytes(intent.param,4,1)[0],0);
  // 4c5980 itself, with the template texts of dialog 167.
  const tpl={0x46b:'Petz 5 has imported a %s named "%s" from Petz II because you copied it into your Adopted Petz folder. Please select the gender of %s, your new %s and click the OK button.',0x46c:'Please be aware that %s may look slightly different in the new world of Petz 5.',0x46d:'Also make sure that you take proper care of %s because if abused or neglected, %s will run away.'};
  const got=new Map(),checked=new Set(),ends=[],box={box:167},keep={get:world.getDlgItemTextA,set:world.setDlgItemTextA,end:world.closeNativeIntroDialog401ef0},boxes=[];
  Object.assign(world,{getDlgItemTextA:(h,id,out,max)=>{out.set(ansi(tpl[id].slice(0,max-1)));return tpl[id].length;},setDlgItemTextA:(h,id,v)=>{got.set(id,text(nativeRuntimeMemoryFor(v)?.bytes(v)??v));return 1;},isDlgButtonChecked:(h,id)=>checked.has(id)?1:0,closeNativeIntroDialog401ef0:(h,r)=>{ends.push(r);return 1;}});
  assert.equal(profile.importProcedure(box,0x110,0,intent.param),1);
  assert.deepEqual([...got],[[0x46b,'Petz 5 has imported a Catz named "'+SECOND_CAT+'" from Petz II because you copied it into your Adopted Petz folder. Please select the gender of '+SECOND_CAT+', your new Catz and click the OK button.'],[0x46c,'Please be aware that '+SECOND_CAT+' may look slightly different in the new world of Petz 5.'],[0x46d,'Also make sure that you take proper care of '+SECOND_CAT+' because if abused or neglected, '+SECOND_CAT+' will run away.']]);
  const ok=()=>{const task=profile.importTask(box,0x111,1,0);let step=task.next();while(!step.done){boxes.push([step.value.kind,world.global6696c0]);step=task.next(1);}return step.value;};
  {const q=shell.flag2b;shell.flag2b=0;Object.defineProperty(world,'getNativeShellGlobalStorage',{value:()=>({global668a84:null}),configurable:true});world.global6587d0=0;assert.equal(ok(),0);shell.flag2b=q;delete world.getNativeShellGlobalStorage;}assert.deepEqual(boxes,[['message-box',0x3d]]);assert.deepEqual(ends,[]);
  checked.add(0x4b6);assert.equal(ok(),0);checked.clear();checked.add(0x4b7);ok();checked.clear();checked.add(0x4b8);
  draws=[199];ok();draws=[200];ok();draws=[400];ok();assert.equal(profile.importProcedure(box,0x111,2,0),0);
  assert.deepEqual(ends,[6,7,6,7,6,2]); //rand 199, 200, 400: (r>>2)%100 = 49, 50, 0
  Object.assign(world,{getDlgItemTextA:keep.get,setDlgItemTextA:keep.set,closeNativeIntroDialog401ef0:keep.end});delete world.isDlgButtonChecked;
  draws=[0,0,0,0];return 7;}]);
 assert.equal(picked.result,1);assert.equal(infos[2].flag5bbb0,1);assert.equal(infos[2].field5bbb4.flag31,1);assert.equal(flags.getUint32(0,true),oldFlags&0xfffff3ff);assert.deepEqual(sent.map(s=>s.slice(0,4)),[[dialog,0x110,0,2],['invalidate',dialog,null,0]]);
 flags.setUint32(0,oldFlags,true);infos[2].flag5bbb0=oldSex;infos[2].field5bbb4.flag31=oldSex;
 // 415650 shows the same confirmation before the profile, owned by the main window.
 flags.setUint32(0,oldFlags|0x800,true);shell.field550=0;
 {const task=profile.runTask(2);let step=task.next();assert.deepEqual([step.value.id,step.value.parent,step.value.procedure],[0xa7,shell.field540,NATIVE_IMPORT_CONFIRM_DIALOG]);assert.equal(shell.field550,1);
  step=task.next(2);assert.equal(infos[2].flag5bbb0,0);assert.equal(flags.getUint32(0,true),oldFlags&0xfffff3ff);assert.deepEqual([step.value.id,step.value.procedure],[0xb7,NATIVE_PETZ_PROFILE_DIALOG]);assert.equal(task.next(1).done,true);assert.equal(shell.field550,0);}
 flags.setUint32(0,oldFlags,true);infos[2].flag5bbb0=oldSex;infos[2].field5bbb4.flag31=oldSex;shell.field550=modal;
 // Family Tree 0x4a3: popup 413000 through TrackPopupMenu; "No Family History" (grayed, 28000) alone for an adopted
 // pet (AncestryInfo +2c = 1); with more generations that row is removed and "%d Generations" rows start at 2.
 profile.procedure(dialog,0x111,2,0);draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);
 assert.equal(profile.procedure(dialog,0x111,0x4a3,{button:0x4a3}),1);assert.deepEqual(shown.at(-1),['track',shell.field75c,0,180+pf,200+pt,0,dialog,0]);
 assert.equal(infos[1].field5bbb4.field2c,1);assert.deepEqual(menus.get(shell.field75c).map(r=>[r.id,r.state,r.text]),[[28000,3,'No Family History']]);
 // A Profile button is in desktop coordinates, so a widened room's 171-pixel origin
 // is irrelevant. Scaling the dialog around its center moves the popup with it.
 const getRect=world.getWindowRect,oldOrigin=shell.field2bc;
 try{
  shell.field2bc=171;world.wideRoomActive=()=>true;
  world.getWindowRect=(c,out)=>{if(c!==dialog)return getRect(c,out);const d=new DataView(out.buffer,out.byteOffset,16);[40,100,360,380].forEach((n,i)=>d.setInt32(i*4,n,true));return 1;};
  for(const [scale,x,y] of [[1,180,200],[0.5,190,220]]){
   world.wideRoomForegroundScale=()=>scale;
   profile.procedure(dialog,0x111,0x4a2,button);assert.deepEqual(shown.at(-1),['pf',world.global658868,shell.field75c,0,x,y,0,dialog,0]);
   profile.procedure(dialog,0x111,0x4a3,{button:0x4a3});assert.deepEqual(shown.at(-1),['track',shell.field75c,0,x,y,0,dialog,0]);
  }
 }finally{shell.field2bc=oldOrigin;delete world.wideRoomActive;delete world.wideRoomForegroundScale;world.getWindowRect=getRect;}
 const generations=infos[1].field5bbb4.field2c;for(const [n,rows] of [[3,[[28001,0,'2 Generations'],[28002,0,'3 Generations']]],[12,Array.from({length:7},(_,k)=>[28001+k,0,`${k+2} Generations`])]]){
  infos[1].field5bbb4.field2c=n;profile.procedure(dialog,0x111,0x4a3,{button:0x4a3});assert.deepEqual(menus.get(shell.field75c).map(r=>[r.id,r.state,r.text]),rows);}
 infos[1].field5bbb4.field2c=generations;profile.procedure(dialog,0x111,2,0);
 // Copy 0x524 (40d370) for the female cat (index 1): GetSaveFileNameA ("Select Petz Destination", "<female cat>.pet" in the
 // game folder, Flags 0x80e); Cancel (null) does nothing; a destination outside Adopted Petz is copied (CopyFileA,
 // the folder scan held) and message 0x37 names "Catz 5"; the same file is error 0xd; a destination inside Adopted Petz
 // asks warning 0x34 first and its No (7) stops before copying.
 const copies=[];Object.assign(world,{copyFileA:(from,to,failIfExists)=>{copies.push([text(from),text(to),failIfExists]);return 1;}});monitor.flag15=0;files.length=0;
 const quiet3=shell.flag2b;shell.flag2b=0;Object.defineProperty(world,'getNativeShellGlobalStorage',{value:()=>({global668a84:null}),configurable:true});world.global6587d0=0;
 const saveFile=chosen=>intent=>{assert.deepEqual({...intent},{kind:'save-file',title:'Select Petz Destination',initialDirectory:root,initialFile:FEMALE_CAT+'.pet',defaultExtension:'pet',flags:0x80e,maxFile:0x200});assert.equal(shell.field550,base+1);return chosen;};
 const notice=(code,first)=>intent=>{assert.equal(intent.kind,'message-box');assert.equal(world.global6696c0,code);assert.equal(text(world.global6444a8),first);return 1;};
 draws=[0,0,0,0];profile.procedure(dialog,0x110,0,1);
 assert.equal(run(0x524,[saveFile(null)]).result,1);assert.deepEqual(copies,[]);assert.equal(shell.field550,base);
 assert.equal(run(0x524,[saveFile('C:\\Downloads\\'+FEMALE_CAT+' copy.pet'),notice(0x37,'Catz 5')]).result,1);
 assert.deepEqual(copies,[[`${root}\\Adopted Petz\\${FEMALE_CAT}.pet`,'C:\\Downloads\\'+FEMALE_CAT+' copy.pet',0]]);assert.deepEqual(files,[['reset',true,1],['set',true,0]]);assert.equal(monitor.flag14,0);
 assert.equal(run(0x524,[saveFile(`${root.toUpperCase()}\\ADOPTED PETZ\\${FEMALE_CAT.toUpperCase()}.PET`),notice(0xd,FEMALE_CAT)]).result,1);assert.equal(copies.length,1);
 assert.equal(run(0x524,[saveFile(`${root}\\Adopted Petz\\${FEMALE_CAT} Two.pet`),intent=>{assert.equal(intent.kind,'dialog');assert.equal(world.global6696c0,0x34);assert.deepEqual([text(world.global6444a8),text(world.global6448a8)],[' You are about to create a new Petz named '+FEMALE_CAT+' Two by copying your Petz named '+FEMALE_CAT+' into the Adopted Petz folder. Is this what you want to do?','Petz 5 Warning']);return 7;}]).result,1);
 assert.equal(copies.length,1);assert.equal(shell.field550,base);
 shell.flag2b=quiet3;delete world.getNativeShellGlobalStorage;profile.procedure(dialog,0x111,2,0);
 // A generations row opens the Family Tree window 413dc0 for the shown pet with the row minus 27999 generations and
 // returns 0 (native-petz-family-tree.test.mjs covers the window); WM_DESTROY then ends its loop.
 const opened=[],warnings=[],warn=console.warn;console.warn=m=>warnings.push(m);
 Object.assign(world,{getStockObject:()=>({brush:'white'}),loadCursorA:()=>({cursor:'arrow'}),registerClassA:()=>1,createWindowExA:(...a)=>{opened.push(a);return {window:'tree'};},showWindow:()=>0,updateWindow:()=>1,defWindowProcA:()=>0,unregisterClassA:()=>0,writeNativeShellOption477ab0:(...a)=>{opened.push(a);return 1;}});
 try{draws=[0,0,0,0];profile.procedure(dialog,0x110,0,0);assert.equal(profile.procedure(dialog,0x111,28002,0),0);}finally{console.warn=warn;}
 assert.deepEqual(warnings,[]);assert.equal(opened[0][3],0xff0000);assert.equal(new DataView(opened[0][11].buffer,opened[0][11].byteOffset,4).getInt32(0,true),(3<<16)|0);assert.deepEqual(world.global659544,{window:'tree'});
 createNativeFamilyTree(world).procedure(world.global659544,2,0,0);await Promise.resolve();assert.equal(world.global659544,null);assert.equal(opened[1][1],'Family Tree Position');
 assert.equal(NATIVE_PETZ_PROFILE_DIALOG.address,0x4140d0);
 for(const r of registry.referenceRows(world.global66aa10).slice(0,world.global66aa14))createNativeReferenceLink(world).destroy(r,0);
 for(const info of [fresh,...infos])createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);for(const p of [header,...headers,rows,world.global66aa10])world.freeNativePetConstruction(p);
}});});
