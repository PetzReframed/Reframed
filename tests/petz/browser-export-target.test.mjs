// The "Reframed" / "Petz 5" / "Petz 4" export choice (web/petz/browser-export-target.js): the kept choice and its
// drop-down, a saved pet written as Petz 4 writes it, the files for Petz 4 with what is left out, and the lines the
// window lists. The files for the original Petz 5 are tests/petz/browser-files-for-petz5.test.mjs.
// Every pet file is built here in the game's layout (none is a player's); the pet files and the clothes modules of a
// Petz 4 installation can also be checked with PETZ_VERIFY_RETAIL=1 and PETZ4_GAME_DIR.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {BROWSER_EXPORT_TARGETS,BROWSER_EXPORT_TARGET_KEY,readBrowserExportTarget,writeBrowserExportTarget,createBrowserExportTargetSelect,createBrowserExportForceCheck,ExportTargetError,PETZ4_GARMENTS,readSavedPetSections,savedPetForPetz4,exportTargetFile,exportBrowserFilesForPetz4,exportBrowserFilesForPetz5,exportTargetLines} from '../../web/petz/browser-export-target.js';
import {createBrowserHexSettings,portablePetHex} from '../../web/petz/browser-hex-options.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {readPetHexFile,writePetHexFile} from '../../web/petz/pet-hex-file.js';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {identifyLocalPetFile} from '../../web/petz/browser-local-pet-files.js';
import {readRehomingPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {inspectPetAppearance,PET_STATE_BYTES,replacePetLnz,sealPetCopy} from '../../web/petz/pet-save.js';
import {playerAppearance} from '../../web/petz/player/render.js';
import {TEST_PETS,ADOPTION_NAMES} from './test-pets.js';
// The player's cat is named by the role adopted and the dog by the male dog's role (tests/petz/test-pets.js); the other
// pets of the backup tests carry the word of their case (Newer, Dressed, Mother, Nurse, Torn, Gone, Dandy).
const FIRST=ADOPTION_NAMES.adopted,DOG=TEST_PETS.maleDog.name;
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
const enc=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=enc('p.f.magicpetzIII\0'),FAMILY=enc('PfMaGiCpEtZIII\0'),PICTURE=enc('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,3);
const i32=v=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,v,true);return b;};
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const zeros=n=>new Uint8Array(n),fill=(n,v)=>new Uint8Array(n).fill(v),text=v=>cat(i32(v.length),enc(v)),sum=b=>{let s=0;for(const v of b)s+=v;return s&0xffff;};
const ancestry=(name,breed)=>cat(fill(16,7),text(name),text(breed),text('Owner Alpha'),fill(12,3),zeros(1),Uint8Array.of(0,0));
const genome=()=>{const half=cat(...[41,22,25].map(n=>cat(i32(n),fill(15*n,5))));return cat(half,half);};
const picture=()=>{const d=new Uint8Array(40+25920+5024),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,108,true);v.setInt32(8,80,true);v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,25920,true);d.fill(0x44,40,40+25920);return d;};
// A saved pet in the game's layout, every part that both versions have filled with bytes that are not zero. version
// 0xacb0003 (Petz 5) or 0xacb0002 (Petz 4: 17 clothing slots, no litter count, no scores). unborn: the litter carried
// (Petz 4: one); child: a dependent newborn kept in her file; worn: a byte in a clothing slot; wear: garments as the
// game records them, [slot, clothes file, the name of its clothing text]; scores: the 64 bytes.
const garment=(slot,file,name)=>{const s=zeros(196);new DataView(s.buffer).setInt32(0,slot,true);s.set(enc(`\\Resource\\Clothes\\${file}.clo`),4);s.set(enc(`\\Art\\Sprites\\Toyz\\${name}\\${name}.clz`),0x44);return s;};
function buildPet({version=0x0acb0003,name=FIRST,breed='Calico',folder='Catz',ending='cat',species=0,unborn=0,sire='Tabby',child=false,worn=null,wear=[],scores=0,fatness=50,metabolism=50}={}){
 const old=version===0x0acb0002,header=new Uint8Array(0x330),view=new DataView(header.buffer);view.setInt16(0,3000,true);header.set(enc(name),2);header.set(enc(breed),0x102);header.set(enc(`\\Resource\\${folder}\\${breed}.${ending}`),0x202);
 view.setInt32(0x310,species,true);view.setUint32(0x314,1,true);view.setUint32(0x318,version,true);header.fill(9,0x320,0x330);
 const slots=()=>{const s=zeros(old?0xd04:0xdc8);for(const [slot,...names] of wear)s.set(garment(slot,...names),slot*196);if(worn!==null)s[worn]=1;return s;};
 const aggregate=()=>cat(enc('[Species]\n1\n'),zeros(1),LNZ_END,enc('[Species]\n2\n'),zeros(1),LNZ_END,fill(4,6),slots(),i32(1),Uint8Array.of(4,0),text('record'));
 // Trait 15 is Metabolism. Its saved base and modifier set the neutral range for the Fatness need.
 const traits=fill(22*23,3);
 traits.set(cat(i32(metabolism),zeros(15),i32(60)),15*23);
 const info=({dependent=0,carried=0,kids=[]})=>cat(STATE,fill(1+32+1+32+0x960,1),...Array.from({length:9},(_,i)=>i32(i===2?fatness:50)),fill(10,2),i32(512),fill(512,3),i32(15),fill(60,4),i32(512),fill(2048,5),fill(4,6),STATE,aggregate(),STATE,Uint8Array.of(1,0,dependent,carried?1:0),
  i32(1),fill(8,7),i32(1),i32(11),i32(0),i32(1),fill(40,8),genome(),...(old?[]:[i32(carried)]),...(carried?[genome(),...Array.from({length:carried},aggregate),ancestry(TEST_PETS.maleCat.name,sire),fill(5,1)]:[]),
  STATE,i32(41),fill(41*23,2),i32(22),traits,i32(1),i32(1),i32(9),fill(18,4),i32(0),i32(1),i32(12),i32(0),i32(1),fill(33,5),FAMILY,fill(4,6),ancestry(name,breed),text('Owner Alpha'),text('Likes yarn'),fill(4,7),i32(1),text('a row'),fill(4,8),
  Uint8Array.of(kids.length?1:0),...kids,...(old?[]:[fill(64,scores)]),fill(13,9),i32(1),fill(24,1),i32(0),i32(0));
 const payload=info({carried:child?1:unborn,kids:child?[info({dependent:1})]:[]});
 view.setUint16(0x31e,sum(payload),true);view.setUint16(0x31c,sum(header),true);
 return cat(header,payload,PICTURE,...Array.from({length:child?2:1},()=>cat(i32(picture().length),picture())));
}
const refused=(work,code,detail)=>assert.throws(work,error=>error instanceof ExportTargetError&&error.code===code&&(detail===undefined||error.detail===detail));
const storage=()=>{const kept=new Map();return{kept,getItem:key=>kept.get(key)??null,setItem:(key,value)=>{kept.set(key,String(value));},removeItem:key=>{kept.delete(key);}};};
const authored = (name, run) => test(`authored Petz 4 export: ${name}`, run);

test('Petz Player reads either clothing slot layout without relaxing the regular save reader',()=>{
 for(const made of [{},{name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1}]){
  const pet=buildPet(made),old=savedPetForPetz4(pet).bytes;
  assert.throws(()=>inspectPetAppearance(old));
  const appearance=playerAppearance(pet);
  assert.deepEqual(playerAppearance(old),appearance);
  assert.equal(appearance.species,made.species?'dog':'cat');
  assert.equal(appearance.age,50);
  assert.equal(appearance.fatness,50);
  assert.equal(appearance.adult,'[Species]\n1\n');
  assert.equal(appearance.juvenile,'[Species]\n2\n');
  assert.ok(!('name' in appearance));
  for(const bytes of [old,pet]){
   for(const at of [5,0x400]){
    const damaged=bytes.slice();
    damaged[at]^=1;
    assert.throws(()=>playerAppearance(damaged));
   }
  }
 }
});

test('Petz Player adjusts the same saved Fatness need for Metabolism in both formats',()=>{
 for(const [fatness,metabolism,expected] of [[10,0,50],[10,50,25],[90,50,80],[90,100,75]]){
  const pet=buildPet({fatness,metabolism});
  for(const bytes of [pet,savedPetForPetz4(pet).bytes])assert.equal(playerAppearance(bytes).fatness,expected);
 }
});

test('Petz Player keeps the saved lid and only masked base and added ball fills in both formats',()=>{
 const definition=(base,added,lid)=>`[Ballz Info]\n${base}, 25, 1, 1, 1, 0, 0, -1\n35, 15, 1, 1, 1, 0, 0, -1\n[Add Ball]\n1, 0, 0, -5, ${added}, 25, 0, 0, 0, 0, 10, 0, 0\n[256 Eyelid Color]\n${lid}, 3\n`;
 const adult=definition(55,65,75),juvenile=definition(45,55,65);
 const original=replacePetLnz(buildPet(),[
  {stage:'adult',before:enc('[Species]\n1\n'),after:enc(adult)},
  {stage:'juvenile',before:enc('[Species]\n2\n'),after:enc(juvenile)},
 ]);
 const {payloadOffset,payloadBytes}=inspectPetAppearance(original);
 function paint(enabled,suppressed,lid,balls){
  const pet=original.slice(),view=new DataView(pet.buffer);
  const start=PET_STATE_BYTES+4,mask=start+6+4,colors=mask+512+4+15*4+4;
  pet.set([enabled,suppressed],start);
  view.setInt32(start+2,lid,true);
  pet.fill(0,mask,mask+512);
  for(const [ball,color] of balls){
   pet[mask+ball]=2;
   view.setInt32(colors+ball*4,color,true);
  }
  return sealPetCopy(pet,payloadOffset+payloadBytes);
 }
 const both=(pet,expectedAdult,expectedJuvenile)=>{
  const plain=inspectPetAppearance(pet).appearance;
  assert.ok(!('ballColors' in plain));
  assert.equal(plain.adult.text,adult);
  assert.equal(plain.juvenile.text,juvenile);
  for(const bytes of [pet,savedPetForPetz4(pet).bytes]){
   const copy=bytes.slice(),result=playerAppearance(bytes);
   assert.equal(result.adult,expectedAdult);
   assert.equal(result.juvenile,expectedJuvenile);
   assert.deepEqual(bytes,copy);
  }
 };
 const painted=[[0,95],[2,105]];
 both(paint(1,0,125,painted),definition(95,105,125),definition(95,105,125));
 both(paint(1,0,-1,painted),definition(95,105,75),definition(95,105,65));
 both(paint(1,0,224,[]),definition(55,65,224),definition(45,55,224));
 both(paint(1,0,0,[[0,255],[2,9]]),definition(244,248,245),definition(244,248,245));
 both(paint(0,0,125,painted),adult,juvenile);
 both(paint(1,1,125,painted),adult,juvenile);
});

authored('the choice is Reframed unless another game was chosen, is kept as a port preference, and both windows show the one drop-down',()=>{
 const s=storage();assert.deepEqual(BROWSER_EXPORT_TARGETS,['reframed','petz5','petz4']);assert.equal(BROWSER_EXPORT_TARGET_KEY,'petz-port.export-target');
 // A browser with nothing stored, as every browser was while its default (the same backup) kept no key, has Reframed.
 assert.equal(readBrowserExportTarget(s),'reframed');assert.equal(readBrowserExportTarget(null),'reframed');assert.equal(readBrowserExportTarget({getItem(){throw Error('blocked');}}),'reframed');
 // A stored Petz 4 stays Petz 4.
 s.kept.set(BROWSER_EXPORT_TARGET_KEY,'petz4');assert.equal(readBrowserExportTarget(s),'petz4');s.kept.clear();
 writeBrowserExportTarget(s,'petz4');assert.deepEqual([...s.kept],[['petz-port.export-target','petz4']]);assert.equal(readBrowserExportTarget(s),'petz4');
 writeBrowserExportTarget(s,'petz5');assert.deepEqual([...s.kept],[['petz-port.export-target','petz5']]);assert.equal(readBrowserExportTarget(s),'petz5');
 writeBrowserExportTarget(s,'petz3');assert.equal(readBrowserExportTarget(s),'petz5','an unknown game changes nothing');
 s.kept.set(BROWSER_EXPORT_TARGET_KEY,'petz9');assert.equal(readBrowserExportTarget(s),'reframed');
 writeBrowserExportTarget(s,'petz4');writeBrowserExportTarget(s,'reframed');assert.equal(s.kept.size,0,'the default keeps no key');
 const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],listeners:{},textContent:'',value:'',append(...c){this.children.push(...c);},addEventListener(type,fn){this.listeners[type]=fn;}})},seen=[];
 writeBrowserExportTarget(s,'petz4');
 const {element,select}=createBrowserExportTargetSelect(doc,{t:key=>key,storage:s,onChange:value=>seen.push(value)});
 assert.deepEqual([element.tag,element.dataset.exportTarget,element.textContent,element.children[0]===select],['label','true','exportTarget.label ',true]);
 assert.deepEqual(select.children.map(o=>[o.tag,o.value,o.textContent]),[['option','reframed','exportTarget.reframed'],['option','petz5','exportTarget.petz5'],['option','petz4','exportTarget.petz4']]);assert.equal(select.value,'petz4');
 select.value='reframed';select.listeners.change();assert.deepEqual(seen,['reframed']);assert.equal(readBrowserExportTarget(s),'reframed');assert.equal(s.kept.size,0);
 // The words: exactly the three names.
 const {t}=createBrowserI18n();assert.deepEqual(BROWSER_EXPORT_TARGETS.map(target=>t('exportTarget.'+target)),['Reframed','Petz 5','Petz 4']);
});

authored('a pet written for Petz 4 is the same pet in Petz 4\'s layout: three spans gone, version and checksums set, every other byte kept',()=>{
 for(const made of [{},{name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1},{unborn:1},{scores:6}]){
  const pet=buildPet(made),before=pet.slice(),{bytes,lost}=savedPetForPetz4(pet);
  assert.deepEqual(pet,before,'the stored file is not changed');
  assert.deepEqual(Buffer.from(bytes),Buffer.from(buildPet({...made,version:0x0acb0002})),'byte for byte the file built in Petz 4\'s layout');
  assert.deepEqual(lost,made.scores?['scores']:[]);
  // The port's own reader of Petz 3 and Petz 4 pets takes it, and names the same pet as Petz 5's reader named.
  const read=readRehomingPet(pet),again=identifyLocalPetFile('given.pet',bytes);
  assert.deepEqual([again.version,again.pet.name,again.pet.breed,again.pet.kind],['petz3',read.name,read.breed,read.species]);
  const found=readSavedPetSections(bytes),from=readSavedPetSections(pet);
  assert.equal(found.version,0x0acb0002);assert.equal(pet.length-bytes.length,from.slots.length*196+4+64);assert.equal(found.end,from.end-(pet.length-bytes.length));
  // What follows the payload, the picture, is the same bytes.
  assert.deepEqual(Buffer.from(bytes.subarray(found.end)),Buffer.from(pet.subarray(from.end)));
  // A file already in Petz 4's form is checked and answered as it is.
  assert.equal(savedPetForPetz4(bytes).bytes,bytes);
 }
});

authored('File Manager puts the current shared and personal Hex appearance only in the Reframed download',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container),saved=storage(),downloads=[];
 const name=FIRST+'.pet',bytes=buildPet(),before=bytes.slice();
 const key=browserHexPetKey(bytes.subarray(0x320,0x330)),pets=[{file:name,name:FIRST,kind:'cat',size:bytes.length,hexPetKey:key}];
 const hex=createBrowserHexSettings({storage:saved,palettes:()=>[]});
 hex.service.apply({...hex.options,reframed:{eyePairs:4,heads:2}});
 const personal={reframed:{tails:4,addBallOpacity:30,opacity:{0:0}}};
 hex.petApply(pets,name,personal,key);
 const owner={snapshot:async()=>({pets,failed:[],folders:[],mounted:[],hex:hex.petSnapshot(pets)}),
  pets:async action=>{assert.equal(action,'read');return {ok:true,name,bytes};}};
 const panel=createBrowserLocalFilesPanel({container,storage:saved,game:()=>owner,download:file=>downloads.push(file),
  openStore:async()=>({list:async()=>[],close(){}})});
 await panel.open();view.row(name).click();
 for(const target of ['reframed','petz5','petz4']){
  writeBrowserExportTarget(saved,target);
  view.button('Download').click();await localFilesIdle(view);
 }
 panel.close();
 assert.equal(downloads.length,3);
 const packed=readPetHexFile(downloads[0].bytes);
 assert.equal(packed.appearance.reframed.eyePairs,4);
 assert.equal(packed.appearance.reframed.heads,2);
 assert.equal(packed.appearance.reframed.tails,4);
 assert.equal(packed.appearance.reframed.addBallOpacity,30);
 assert.equal(packed.appearance.reframed.opacity[0],0);
 assert.deepEqual(packed.bytes,before);
 assert.deepEqual(downloads[1].bytes,before);
 assert.deepEqual(downloads[2].bytes,buildPet({version:0x0acb0002}));
 assert.deepEqual(bytes,before);
 assert.deepEqual(hex.petSnapshot(pets).pets[0].options,personal);
});

test('the single downloaded pet restores its appearance on a fresh startup and after a live duplicate import',async()=>{
 const bytes=buildPet(),guid=bytes.subarray(0x320,0x330),key=browserHexPetKey(guid);
 const name=FIRST+'.pet',rows=[{file:name,hexPetKey:key}],path='C:\\Petz\\Adopted Petz\\'+name;
 const actor=id=>({execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:id}}}});
 const settings=store=>createBrowserHexSettings({storage:store,palettes:()=>[]});
 const source=settings(storage());
 const download=hex=>writePetHexFile(bytes,portablePetHex(hex.petSnapshot(rows),bytes));
 assert.equal(download(source),bytes);
 assert.equal(writePetHexFile(bytes,source.forFile(bytes)),bytes);
 source.service.apply({...source.options,reframed:{heads:3,eyePairs:4,opacity:{1:0,511:45}}});
 assert.deepEqual(readPetHexFile(download(source)).appearance,{reframed:source.options.reframed});
 source.petApply(rows,name,{texturedIrises:true,reframed:{heads:1,tails:2,tailX:40,ballOpacity:30,opacity:{1:90}}},key);
 const portable=download(source),file={name,path,bytes:portable,stat:{ctime:1,mtime:1},id:createHash('sha256').update(portable).digest('hex'),ordinal:1};
 assert.deepEqual(writePetHexFile(bytes,source.forFile(bytes)),portable);
 assert.equal(identifyLocalPetFile(name,portable).version,'petz5');
 assert.deepEqual(readRehomingPet(portable,{ownPet:true}),readRehomingPet(bytes,{ownPet:true}));
 const expected=source.forPet(actor(guid)),saved=storage();
 async function mount(hex,live=false,admission=file){
  const mounted=[];
  const persistence=await createBrowserNativePetPersistence({
   store:{loadFiles:async()=>live?[]:[admission],commit:async()=>admission},
   filesystem:{mountFile:f=>mounted.push(f)},migrateAppearance:hex.migrateAppearance,importAppearance:hex.importAppearance,
  });
  if(live)await persistence.importPet(name,portable);
  assert.deepEqual(mounted[0].bytes,bytes);
  return (...pets)=>persistence.applyAppearances({descriptors:{field4:pets.length},
   descriptorRows:()=>pets.map(([pet,id])=>({field2:enc(pet+'\0'),field320:id})),
   infoRows:()=>pets.map(([,id,dependent])=>({fieldc:{flag5bbb2:dependent}}))});
 }
 const fresh=settings(saved),apply=await mount(fresh);
 apply([FIRST,guid,true]);
 assert.equal(fresh.forPet(actor(guid)).reframed,undefined);
 apply([FIRST,guid]);
 assert.deepEqual(fresh.forPet(actor(guid)),expected);
 assert.equal(fresh.options.reframed,undefined);
 assert.deepEqual(download(settings(saved)),portable);
 fresh.petApply(rows,name,{},key);
 const reset=settings(saved);
 (await mount(reset))([FIRST,guid]);
 assert.equal(download(reset),bytes);
 (await mount(reset,false,{...file,ordinal:2}))([FIRST,guid]);
 assert.deepEqual(reset.forPet(actor(guid)),expected);

 const duplicate=new Uint8Array(16).fill(6),recipient=settings(storage());
 recipient.petApply(rows,name,{reframed:{heads:2}},key);
 const accept=await mount(recipient,true);
 accept([DOG,guid],[FIRST,duplicate]);
 assert.equal(recipient.forPet(actor(guid)).reframed.heads,2);
 assert.deepEqual(recipient.forPet(actor(duplicate)),expected);
});

authored('classic downloads and ZIPs remove portable Hex while preserving the original picture bytes',async()=>{
 const clean=buildPet({unborn:1}),bytes=writePetHexFile(clean,{reframed:{eyePairs:2}}),before=bytes.slice();
 const file={directory:'Adopted Petz',name:FIRST+'.pet',bytes};
 const old=buildPet({unborn:1,version:0x0acb0002}),path=file.directory+'/'+file.name;
 assert.notDeepEqual(bytes,clean);
 assert.equal(exportTargetFile('reframed','petz',file),file);
 assert.deepEqual(exportTargetFile('petz4','petz',file).bytes,old);
 assert.deepEqual(exportTargetFile('petz5','petz',file).bytes,clean);
 const four=await exportBrowserFilesForPetz4(stores({pets:[file]}));
 const five=await exportBrowserFilesForPetz5({pets:{loadFiles:async()=>[file]},playscenes:{loadFiles:async()=>[]},photos:{catalog:async()=>[]},keeper:{}});
 assert.deepEqual((await members(four.file)).get(path),old);
 assert.deepEqual((await members(five.file)).get(path),clean);
 const mother=writePetHexFile(buildPet({child:true}),{reframed:{tails:2}});
 assert.deepEqual(savedPetForPetz4(mother,{force:true}).bytes,old);
 assert.deepEqual(file.bytes,before);
});

authored('Petz 4 downloads and backups use the stock dog and cat breeds for pigs and bunnies',async()=>{
 const cases=[
  [TEST_PETS.boar,'Pigz','pig',1,'Dogz','dog'],
  [TEST_PETS.doe,'Bunnyz','bunny',0,'Catz','cat'],
 ];
 for(const [pet,folder,ending,species,original,extension] of cases){
  const setup={name:pet.name,breed:pet.breed,folder,ending,species};
  const file={directory:'Adopted Petz',name:pet.name+'.pet',bytes:buildPet(setup)},before=file.bytes.slice();
  const version=0x0acb0002,expected=buildPet({...setup,version,folder:original,ending:extension});
  const made=exportTargetFile('petz4','petz',file);
  assert.equal(made.name,file.name);
  assert.deepEqual(made.bytes,expected);
  assert.equal(identifyLocalPetFile(made.name,made.bytes).pet.kind,ending);
  assert.equal(readSavedPetSections(made.bytes).version,version);
  assert.deepEqual(savedPetForPetz4(buildPet({...setup,version})).bytes,expected);
  assert.deepEqual(savedPetForPetz4(file.bytes,{force:true}).ignored,[]);
  const zip=await exportBrowserFilesForPetz4(stores({pets:[file]}));
  assert.deepEqual(zip.leftOut,[]);
  assert.deepEqual((await members(zip.file)).get(file.directory+'/'+file.name),expected);
  assert.deepEqual(file.bytes,before);
 }
});

authored('a pet Petz 4 could not hold as it is is refused with its reason, and a damaged file is not written',()=>{
 refused(()=>savedPetForPetz4(buildPet({breed:'Pug',folder:'Dogz',ending:'dog',species:1})),'breed','Pug');
 refused(()=>savedPetForPetz4(buildPet({breed:'Egyptian Mau'})),'breed','Egyptian Mau');
 for(const version of [0x0acb0002,0x0acb0003])refused(()=>savedPetForPetz4(buildPet({version,breed:'Other',folder:'Pigz',ending:'pig',species:1})),'breed','Other');
 refused(()=>savedPetForPetz4(buildPet({breed:'Calico',folder:'Dogz',ending:'dog',species:1})),'breed','Calico');
 refused(()=>savedPetForPetz4(buildPet({unborn:1,sire:'Honey Bear'})),'breed','Honey Bear');
 // A filled clothing slot that is not the record the game writes: the file is not rewritten.
 for(const worn of [0,195,196*16+5,196*17,0xdc8-1])refused(()=>savedPetForPetz4(buildPet({worn})),'unreadable','clothing slot');
 for(const unborn of [2,4])refused(()=>savedPetForPetz4(buildPet({unborn})),'litter');
 refused(()=>savedPetForPetz4(buildPet({child:true})),'newborn');
 const pet=buildPet();
 refused(()=>savedPetForPetz4(pet.subarray(0,0x300)),'unreadable');refused(()=>savedPetForPetz4(pet.subarray(0,pet.length-1)),'unreadable');refused(()=>savedPetForPetz4(cat(pet,zeros(1))),'unreadable');
 for(const at of [5,0x318,0x400,0x330+3]){const bad=pet.slice();bad[at]^=0x40;refused(()=>savedPetForPetz4(bad),'unreadable');}
 refused(()=>savedPetForPetz4('pet'),'unreadable');
});

// The clothes of these tests, as the two games have them (petz/interface/file-storage.md, "Files for Petz 4").
const SOCKS=[3,4,5,6].map(slot=>[slot,'Cotton Socks','Clot_SoxCotton']),HAT=[8,'Top Hat','Clot_HatTopHat'],SHIRT=[1,'Red Sweater','Clot_SweaterRed'],GLASSES=[12,'Sunglasses','Clot_GlassesSun'];
authored('a dressed pet is written for Petz 4 with its clothes when Petz 4 has everything it wears, and is left out, the garments named, when it does not',()=>{
 for(const made of [{wear:[HAT]},{wear:[SHIRT,[2,'Denim Pants','Clot_PantsDenim'],...SOCKS,HAT,[10,'Clown Nose','Clot_NoseClown'],GLASSES,[14,'Sphinx Beard ArabHost','Clot_BeardSxArabHost']]},{wear:SOCKS,unborn:1,scores:2},
  {name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1,wear:[[9,'Lion Mane','Clot_ManeLion'],[3,'Red Mittens','Clot_MittensRed'],[4,'Red Mittens','Clot_MittensRed']]}]){
  const pet=buildPet(made),{bytes}=savedPetForPetz4(pet);
  assert.deepEqual(Buffer.from(bytes),Buffer.from(buildPet({...made,version:0x0acb0002})),'byte for byte the dressed pet built in Petz 4\'s layout');
  // Read back in Petz 4's layout: every appearance has its 17 slots, each the same bytes as the Petz 5 file's slot.
  const found=readSavedPetSections(bytes),from=readSavedPetSections(pet);assert.equal(found.version,0x0acb0002);assert.equal(found.slots.length,from.slots.length);assert.equal(identifyLocalPetFile('given.pet',bytes).version,'petz3');
  found.slots.forEach((at,i)=>{assert.deepEqual(Buffer.from(bytes.subarray(at,at+0xd04)),Buffer.from(pet.subarray(from.slots[i],from.slots[i]+0xd04)));
   for(const [slot,...names] of made.wear)assert.deepEqual(Buffer.from(bytes.subarray(at+slot*196,at+(slot+1)*196)),Buffer.from(garment(slot,...names)));
   assert.equal(Array.from({length:17},(_,slot)=>bytes.subarray(at+slot*196,at+(slot+1)*196).some(b=>b!==0)).filter(Boolean).length,made.wear.length);});
 }
 // Letter case does not tell two files or two resources apart in either game.
 assert.equal(savedPetForPetz4(buildPet({wear:[[8,'TOP HAT','clot_hattophat']]})).bytes.length,buildPet({version:0x0acb0002}).length);
 // A garment only Petz 5 has; one of an added clothes file; several, each named once, with garments Petz 4 has.
 refused(()=>savedPetForPetz4(buildPet({wear:[[1,'Ski Sweater','Clot_SweaterSki']]})),'dressed','Ski Sweater');
 refused(()=>savedPetForPetz4(buildPet({wear:[[8,'My Own Hat','Clot_HatMine']]})),'dressed','My Own Hat');
 refused(()=>savedPetForPetz4(buildPet({wear:[HAT,SHIRT,...[3,4,5,6].map(slot=>[slot,'Chainmail Sock','Clot_SoxChain']),[2,'Witch Pants','Clot_PantsWitch']]})),'dressed','Witch Pants, Chainmail Sock');
 // The slot Petz 4 lacks (17, Pant_Long): the long pants of Petz 5, and anything else put there.
 refused(()=>savedPetForPetz4(buildPet({wear:[[17,'Zebra Pants','Clot_PantsZebra']]})),'dressed','Zebra Pants');
 refused(()=>savedPetForPetz4(buildPet({wear:[HAT,[17,'Top Hat','Clot_HatTopHat']]})),'dressed','Top Hat');
 // A file Petz 4 has whose clothing text has another name there, and a garment in a slot its text has no row for.
 refused(()=>savedPetForPetz4(buildPet({wear:[[2,'Clown Pants','Clot_PantsPolka']]})),'dressed','Clown Pants');
 assert.equal(savedPetForPetz4(buildPet({wear:[[2,'Clown Pants','Clot_PantsClown']]})).lost.length,0);
 refused(()=>savedPetForPetz4(buildPet({wear:[[9,'Top Hat','Clot_HatTopHat']]})),'dressed','Top Hat');
 refused(()=>savedPetForPetz4(buildPet({wear:[[5,'Red Mittens','Clot_MittensRed']]})),'dressed','Red Mittens');
 // The unborn's appearance is held to the same rule.
 refused(()=>savedPetForPetz4(buildPet({unborn:1,wear:[[8,'Sombrero','Clot_HatSombrero']]})),'dressed','Sombrero');
 // A slot that is not the game's record: its number is not the slot's, bytes after a name, a path elsewhere, one name alone.
 const odd=change=>{const pet=buildPet({wear:[HAT]}),found=readSavedPetSections(pet),view=new DataView(pet.buffer);change(pet,found.slots[0]+8*196);
  view.setUint16(0x31e,sum(pet.subarray(0x330,found.end)),true);view.setUint16(0x31c,0,true);view.setUint16(0x31c,sum(pet.subarray(0,0x330)),true);assert.equal(readSavedPetSections(pet).end,found.end);return pet;};
 for(const change of [(pet,at)=>{pet[at]=9;},(pet,at)=>{pet[at+4+60]=1;},(pet,at)=>{pet[at+0x44+120]=1;},(pet,at)=>{pet[at+5]=0x58;},(pet,at)=>{pet.fill(0,at+0x44,at+196);},(pet,at)=>{pet.fill(0,at+4,at+0x44);}])
  refused(()=>savedPetForPetz4(odd(change)),'unreadable','clothing slot');
});

authored('the garments of Petz 4 are the pinned table',()=>{
 assert.equal(PETZ4_GARMENTS.length,168);
 assert.equal(createHash('sha256').update(JSON.stringify(PETZ4_GARMENTS)).digest('hex'),'66f9c5c636e3113477ecd689e2dc739c4f9132ff13792029ef88f10e743bb53c','the table was edited: make it again from a Petz 4 installation');
 assert.equal(new Set(PETZ4_GARMENTS.map(row=>row[0].toLowerCase())).size,168);
 for(const [file,name,slots] of PETZ4_GARMENTS){assert.ok(`\\Resource\\Clothes\\${file}.clo`.length<64&&`\\Art\\Sprites\\Toyz\\${name}\\${name}.clz`.length<128,file);assert.ok(slots.length>0&&slots.every(slot=>slot>=1&&slot<=16),file);}
});
// The same table made again from a Petz 4 installation's clothes modules, read as data: each module's string 1002 and
// the slot names that start the clothing rows of its CLZ resource of that name.
test('each Petz 4 garment survives export in every supported slot',()=>{
 for(const [file,name,slots] of PETZ4_GARMENTS){
  const wear=slots.map(slot=>[slot,file,name]);
  const exported=savedPetForPetz4(buildPet({wear}));
  assert.deepEqual(exported.bytes,buildPet({version:0x0acb0002,wear}),file);
  assert.deepEqual(exported.lost,[],file);
 }
 if(process.env.PETZ_VERIFY_RETAIL!=='1')return;
 const installation=process.env.PETZ4_GAME_DIR;
 assert.ok(installation,'Set PETZ4_GAME_DIR to compare the garment inventory.');
 const folder=path.join(installation,'Resource','Clothes');
 // A module's resources, [type, name, bytes], from its PE resource directory.
 const resources=data=>{
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength),pe=v.getUint32(0x3c,true),sections=pe+24+v.getUint16(pe+20,true),out=[];
  const offset=rva=>{for(let s=sections,i=v.getUint16(pe+6,true);i>0;i--,s+=40){const from=v.getUint32(s+12,true);if(rva>=from&&rva<from+Math.max(v.getUint32(s+8,true),v.getUint32(s+16,true)))return rva-from+v.getUint32(s+20,true);}throw Error('no section holds '+rva);};
  const wide=(at,n)=>{let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(v.getUint16(at+i*2,true));return s;};
  const root=offset(v.getUint32(pe+24+96+16,true)),id=n=>n<0x80000000?n:wide(root+(n&0x7fffffff)+2,v.getUint16(root+(n&0x7fffffff),true));
  const entries=at=>Array.from({length:v.getUint16(at+12,true)+v.getUint16(at+14,true)},(_,i)=>[id(v.getUint32(at+16+i*8,true)),root+(v.getUint32(at+20+i*8,true)&0x7fffffff)]);
  for(const [type,names] of entries(root))for(const [name,languages] of entries(names))for(const [,leaf] of entries(languages)){const from=offset(v.getUint32(leaf,true));out.push([type,name,data.subarray(from,from+v.getUint32(leaf+4,true))]);}
  return out;
 };
 const TYPES=['','Shirt','Pant','Sock_FrontL','Sock_FrontR','Sock_BackL','Sock_BackR','Tail','Hat','Hat2','NoseThing','NoseThing2','Glasses','EarringL','EarringR','EarringL2','EarringR2'];
 const read=file=>{
  const data=new Uint8Array(fs.readFileSync(path.join(folder,file))),found=resources(data),table=found.find(([type,name])=>type===6&&name===(1002>>4)+1)[2],v=new DataView(table.buffer,table.byteOffset,table.byteLength);
  let at=0;for(let i=1002&15;i>0;i--)at+=2+2*v.getUint16(at,true);
  let name='';for(let i=0,n=v.getUint16(at,true);i<n;i++)name+=String.fromCharCode(v.getUint16(at+2+i*2,true));
  const text=found.find(([type,id])=>type==='CLZ'&&id===name.toUpperCase())[2],slots=new Set(Buffer.from(text).toString('latin1').split('\n').map(line=>TYPES.indexOf(line.split(';')[0].trim())).filter(slot=>slot>0));
  return[file.replace(/\.clo$/i,''),name,[...slots].sort((a,b)=>a-b)];
 };
 const order=rows=>[...rows].sort((a,b)=>a[0]<b[0]?-1:1);
 assert.deepEqual(order(fs.readdirSync(folder).filter(file=>/\.clo$/i.test(file)).map(read)),order(PETZ4_GARMENTS));
});

authored('File Manager exports hosted breeds under the original engine extension for Petz 5',()=>{
 for(const [folder,name,original] of [['pigz','Hog.pig','Hog.dog'],['bunnyz','Snow.Hare.BUNNY','Snow.Hare.cat']]){
  const file={name,bytes:enc('MZ')};
  assert.equal(exportTargetFile('reframed',folder,file),file);
  const made=exportTargetFile('petz5',folder,file);
  assert.equal(made.name,original);
  assert.equal(made.bytes,file.bytes);
  assert.equal(file.name,name);
  refused(()=>exportTargetFile('petz4',folder,null),'kind',folder);
  refused(()=>exportTargetFile('petz4',folder,file),'kind',folder);
  assert.deepEqual(exportTargetFile('petz4',folder,file,{force:true}),{...file,ignored:[{code:'kind',detail:folder}]});
 }
});

authored('File Manager downloads follow the target format for ordinary pets and songs',()=>{
 const pet=buildPet(),file={name:FIRST+'.pet',bytes:pet},song={name:'tune.wav',bytes:enc('RIFF')};
 for(const target of ['reframed','petz5'])for(const folder of ['petz','songz','skinz','catz','palettes','area'])assert.equal(exportTargetFile(target,folder,file),file);
 const made=exportTargetFile('petz4','petz',file);assert.equal(made.name,FIRST+'.pet');assert.deepEqual(Buffer.from(made.bytes),Buffer.from(buildPet({version:0x0acb0002})));
 assert.equal(exportTargetFile('petz4','songz',song),song);
 for(const folder of ['skinz','catz','dogz','palettes','area'])refused(()=>exportTargetFile('petz4',folder,file),'kind',folder);
 refused(()=>exportTargetFile('petz4','petz',{name:'Pug.pet',bytes:buildPet({breed:'Pug',folder:'Dogz',ending:'dog',species:1})}),'breed','Pug');
 assert.deepEqual(Buffer.from(exportTargetFile('petz4','petz',{name:'Hat.pet',bytes:buildPet({wear:[HAT]})}).bytes),Buffer.from(buildPet({version:0x0acb0002,wear:[HAT]})));
 refused(()=>exportTargetFile('petz4','petz',{name:'Ski.pet',bytes:buildPet({wear:[HAT,[1,'Ski Sweater','Clot_SweaterSki']]})}),'dressed','Ski Sweater');
});

// "Ignore errors" (force): a pet Petz 4 could not hold as it is is written in Petz 4's layout all the same. Each
// result is compared with the same pet built in Petz 4's layout, and what was passed over is listed.
authored('with errors ignored a pet Petz 4 could not hold is still written in its layout, and what was passed over is listed',()=>{
 const old=0x0acb0002,pug={breed:'Pug',folder:'Dogz',ending:'dog',species:1},SKI=[1,'Ski Sweater','Clot_SweaterSki'];
 for(const [made,ignored,same] of [
  [{},[],{}],
  [pug,[{code:'breed',detail:'Pug'}],pug], //the file names its breed as it did
  [{unborn:1,sire:'Honey Bear'},[{code:'breed',detail:'Honey Bear'}],{unborn:1,sire:'Honey Bear'}],
  [{wear:[HAT,SKI]},[{code:'dressed',detail:'Ski Sweater'}],{wear:[HAT]}], //the garment Petz 4 lacks is left off, the other stays
  [{wear:[[17,'Zebra Pants','Clot_PantsZebra']]},[{code:'dressed',detail:'Zebra Pants'}],{}], //the slot Petz 4 lacks
  [{unborn:3},[{code:'litter',detail:''}],{unborn:1}], //the first unborn is kept
  [{child:true},[{code:'newborn',detail:''}],{unborn:1}], //the newborn and its picture are not in the file
  [{...pug,unborn:2,wear:[SKI],scores:3},[{code:'breed',detail:'Pug'},{code:'litter',detail:''},{code:'dressed',detail:'Ski Sweater'}],{...pug,unborn:1}],
 ]){
  const pet=buildPet(made),before=pet.slice(),result=savedPetForPetz4(pet,{force:true}),label=JSON.stringify(made);
  assert.deepEqual(result.ignored,ignored,label);assert.deepEqual(Buffer.from(result.bytes),Buffer.from(buildPet({...same,version:old})),label);
  assert.deepEqual(Buffer.from(pet),Buffer.from(before),'the pet given is not changed: '+label);
  assert.equal(readSavedPetSections(result.bytes).version,old,label);assert.equal(identifyLocalPetFile('given.pet',result.bytes).version,'petz3',label);
  assert.deepEqual(result.lost,made.scores?['scores']:[],label);
  if(ignored.length)assert.throws(()=>savedPetForPetz4(pet),ExportTargetError,'refused without it: '+label);
 }
 // An unborn's garments are judged with the first unborn only: the others are not in the file.
 assert.deepEqual(savedPetForPetz4(buildPet({unborn:2,wear:[SKI]}),{force:true}).ignored.map(row=>row.code),['litter','dressed']);
 // A file that does not read as a pet is refused even so.
 const pet=buildPet();refused(()=>savedPetForPetz4(pet.subarray(0,pet.length-1),{force:true}),'unreadable');refused(()=>savedPetForPetz4('pet',{force:true}),'unreadable');
 for(const worn of [0,195])refused(()=>savedPetForPetz4(buildPet({worn}),{force:true}),'unreadable','clothing slot');
});

authored('Local Files\' Download with errors ignored gives a pet in Petz 4\'s layout and any other file as it is, each with what was passed over',()=>{
 const file={name:'Pug.pet',bytes:buildPet({breed:'Pug',folder:'Dogz',ending:'dog',species:1})},skin={name:'skin.bmp',bytes:enc('BM')},force={force:true};
 const made=exportTargetFile('petz4','petz',file,force);assert.deepEqual([made.name,made.ignored],['Pug.pet',[{code:'breed',detail:'Pug'}]]);
 assert.deepEqual(Buffer.from(made.bytes),Buffer.from(buildPet({version:0x0acb0002,breed:'Pug',folder:'Dogz',ending:'dog',species:1})));
 assert.equal('ignored' in exportTargetFile('petz4','petz',{name:FIRST+'.pet',bytes:buildPet()},force),false,'a pet Petz 4 can hold has nothing passed over');
 for(const folder of ['skinz','catz','dogz','palettes','area']){
  assert.deepEqual(exportTargetFile('petz4',folder,skin,force),{...skin,ignored:[{code:'kind',detail:folder}]});
  assert.equal(exportTargetFile('petz4',folder,null,force),null,'asked before the file is read');
 }
 assert.equal(exportTargetFile('petz4','songz',skin,force),skin);for(const target of ['reframed','petz5'])assert.equal(exportTargetFile(target,'skinz',skin,force),skin);
 // The check box: a label with its box and text, clear when made.
 const doc={createElement:tag=>({tag,style:{},dataset:{},children:[],textContent:'',append(...c){this.children.push(...c);}})};
 const made2=createBrowserExportForceCheck(doc,{t:key=>key}),[box,text]=made2.element.children;
 assert.deepEqual([made2.element.tag,made2.element.dataset.exportForce,made2.element.title,box===made2.box,box.type,Boolean(box.checked),text.textContent],['label','true','exportTarget.force.title',true,'checkbox',false,'exportTarget.force']);
});

// The members of a ZIP of stored files, by its local headers.
async function members(file){
 const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer),out=new Map();let at=0;
 while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),name=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),from=at+30+name+extra;assert.equal(view.getUint16(at+8,true),0,'stored');out.set(new TextDecoder().decode(data.subarray(at+30,at+30+name)),data.slice(from,from+size));at=from+size;}
 return out;
}
function stores({pets=[],photos=[],local=[],scenes=[],uploads=[],framed=[],settings=[]}={}){
 const blob=bytes=>new Blob([bytes]);
 return{pets:{loadFiles:async()=>pets},photos:{loadFiles:async()=>photos},playscenes:{listNames:async()=>scenes},uploads:{loadFiles:async()=>uploads},framePictures:{list:async()=>framed},settings:{loadEntries:()=>settings},
  localFiles:{list:async()=>local.map(f=>({key:f.folder+'/'+f.name,folder:f.folder,name:f.name})),backupEntry:async key=>{const f=local.find(f=>f.folder+'/'+f.name===key);return{folder:f.folder,name:f.name,blob:blob(f.bytes),size:f.bytes.length,crc:0,stat:{}};}}};
}

authored('files for Petz 4: pets in Petz 4\'s form, BMP photos and songs in the folders of a Petz 4 installation, no backup.json, and everything else listed as left out',async()=>{
 const cat5=buildPet({scores:3}),dog5=buildPet({name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1}),wave=enc('RIFF....WAVE'),bmp=enc('BM......');
 const result=await exportBrowserFilesForPetz4({...stores({
  pets:[{directory:'Adopted Petz',name:FIRST+'.pet',bytes:cat5},{directory:'Adopted Petz',name:DOG+'.pet',bytes:dog5},{directory:'Adopted Petz',name:'Newer.pet',bytes:buildPet({name:'Newer',breed:'Pug',folder:'Dogz',ending:'dog',species:1})},
   {directory:'Adopted Petz',name:'Dressed.pet',bytes:buildPet({name:'Dressed',wear:[HAT,[1,'Ski Sweater','Clot_SweaterSki'],[17,'Lion Pants','Clot_PantsLion']]})},{directory:'Adopted Petz',name:'Mother.pet',bytes:buildPet({name:'Mother',unborn:3})},{directory:'Adopted Petz',name:'Nurse.pet',bytes:buildPet({name:'Nurse',child:true})},
   {directory:'Adopted Petz',name:'Torn.pet',bytes:cat5.subarray(0,900)},{directory:'RunAway Petz',name:'Gone.pet',bytes:cat5}],
  photos:[{name:'petz0.bmp',bytes:bmp},{name:'petz1.png',bytes:enc('png')},{name:'petz2.jxl',bytes:enc('jxl')}],
  local:[{folder:'songz',name:'tune.wav',bytes:wave},{folder:'skinz',name:'case.bmp',bytes:bmp},{folder:'catz',name:'Mine.cat',bytes:bmp},{folder:'dogz',name:'Mine.dog',bytes:bmp},{folder:'palettes',name:'p.bmp',bytes:bmp}],
  scenes:['a.env','b.env'],uploads:[{},{},{}],framed:['x'],settings:[['k','v']]}),loadModLock:async()=>({})});
 assert.match(result.file.name,/^petz-4-files-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(result.file.type,'application/zip');
 const found=await members(result.file);
 assert.deepEqual([...found.keys()],[`Adopted Petz/${FIRST}.pet`,`Adopted Petz/${DOG}.pet`,'PetzPix/petz0.bmp','Resource/Songz/tune.wav']);
 assert.deepEqual(Buffer.from(found.get(`Adopted Petz/${FIRST}.pet`)),Buffer.from(buildPet({version:0x0acb0002})));
 assert.deepEqual(Buffer.from(found.get(`Adopted Petz/${DOG}.pet`)),Buffer.from(buildPet({version:0x0acb0002,name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1})));
 assert.deepEqual(Buffer.from(found.get('PetzPix/petz0.bmp')),Buffer.from(bmp));assert.deepEqual(Buffer.from(found.get('Resource/Songz/tune.wav')),Buffer.from(wave));
 for(const pet of [`Adopted Petz/${FIRST}.pet`,`Adopted Petz/${DOG}.pet`])assert.equal(new DataView(found.get(pet).buffer).getUint32(0x318,true),0x0acb0002,'no Petz 5 pet file is in it');
 assert.deepEqual([result.target,result.pets,result.photos,result.songs],['petz4',2,1,1]);
 assert.deepEqual(result.lost,[{code:'scores',name:FIRST}]);
 assert.deepEqual(result.leftOut,[{code:'breed',name:'Newer',detail:'Pug'},{code:'dressed',name:'Dressed',detail:'Ski Sweater, Lion Pants'},{code:'litter',name:'Mother',detail:''},{code:'newborn',name:'Nurse',detail:''},{code:'unreadable',name:'Torn',detail:'truncated'},{code:'folder',name:'Gone',detail:'RunAway Petz'},
  {code:'photos',count:2},{code:'skins',count:1},{code:'breeds',count:2},{code:'palettes',count:1},{code:'playscenes',count:2},{code:'uploads',count:3},{code:'framePictures',count:1},{code:'settings',count:1},{code:'mods',count:1}]);
 // The window's lines, in the game's words: every line is a whole sentence of the texts, none a bare key.
 const {t}=createBrowserI18n(),lines=exportTargetLines(result,t);
 assert.equal(lines.length,result.leftOut.length+result.lost.length);
 for(const line of lines)assert.doesNotMatch(line,/exportTarget\.|\{|undefined/,line);
 assert.equal(lines[0],'Newer: its breed (Pug) is not in Petz 4.');assert.equal(lines[1],'Dressed: it is wearing clothes that Petz 4 does not have or wears differently (Ski Sweater, Lion Pants). Take them off, save, and try again.');assert.match(lines[5],/^Gone: /);assert.ok(lines[6].startsWith(FIRST+': '),lines[6]);assert.match(lines.at(-1),/mod/i);
 // Nothing Petz 4 can hold: no file, and the list still says why.
 const none=await exportBrowserFilesForPetz4(stores({pets:[{directory:'Adopted Petz',name:'Dressed.pet',bytes:buildPet({name:'Dressed',wear:[[8,'Pith Hat','Clot_HatPith']]})}],scenes:['a.env']}));
 assert.equal(none.file,null);assert.deepEqual(none.leftOut,[{code:'dressed',name:'Dressed',detail:'Pith Hat'},{code:'playscenes',count:1}]);
 // A dressed pet whose clothes Petz 4 has is in the files, clothes and all.
 const dressed=await exportBrowserFilesForPetz4(stores({pets:[{directory:'Adopted Petz',name:'Dandy.pet',bytes:buildPet({name:'Dandy',wear:[HAT,...SOCKS]})}]}));
 assert.deepEqual(Buffer.from((await members(dressed.file)).get('Adopted Petz/Dandy.pet')),Buffer.from(buildPet({version:0x0acb0002,name:'Dandy',wear:[HAT,...SOCKS]})));assert.deepEqual([dressed.pets,dressed.leftOut,dressed.lost],[1,[],[]]);
 // Two pets cannot take one name in the folder.
 await assert.rejects(exportBrowserFilesForPetz4(stores({pets:[{directory:'Adopted Petz',name:FIRST+'.pet',bytes:cat5},{directory:'Adopted Petz',name:FIRST.toUpperCase()+'.pet',bytes:cat5}]})),/Two files/);
});

// A song that cannot be read stops the files for Petz 4, said in the page's words (i18n), else in the English
// catalog's; the song's name stays as it is, braces too.
test('files for Petz 4 stop at a song that cannot be read, in the catalog\'s words',async()=>{
 const source=stores({local:[{folder:'songz',name:'Tune {name}.wav',bytes:enc('RIFF....WAVE')}]});
 source.localFiles.backupEntry=async()=>{throw Error('IndexedDB closed');};
 const refusal=async options=>{try{await exportBrowserFilesForPetz4({...source,...options});}catch(error){return error.message;}assert.fail('the files were made');};
 assert.equal(await refusal({}),'A local file could not be read: Tune {name}.wav. Nothing was changed.');
 assert.equal(await refusal({}),createBrowserI18n().t('exportTarget.localFileUnreadable',{name:'Tune {name}.wav'}));
 assert.equal(await refusal({i18n:createBrowserI18n({messages:{'exportTarget.localFileUnreadable':'Unread: {name}'}})}),'Unread: Tune {name}.wav');
 assert.equal(await refusal({i18n:createBrowserI18n({messages:{'exportTarget.none':'Nothing.'}})}),'A local file could not be read: Tune {name}.wav. Nothing was changed.');
});

// Petz 4's own pet files, read as data: each walks in Petz 4's layout to its last byte with its checksums, the port's
// reader of Petz 3 and Petz 4 pets takes it, and the writer gives it back byte for byte, both as it is and from the
// same pet laid out as Petz 5 lays it (the three spans put in with zeros, which is what Petz 5's reader makes of one).
function checkOlderSave(name,data,retail=false){
  const found=readSavedPetSections(data);
  assert.equal(found.version,0x0acb0002,name);assert.equal(identifyLocalPetFile(name,data).version,'petz3',name);
  assert.equal(savedPetForPetz4(data).bytes,data,name);
  const inserts=[...found.slots.map(at=>[at+0xd04,zeros(196)]),...found.litters.map(([at,,unborn])=>[at,i32(unborn)]),...found.results.map(at=>[at,zeros(64)])].sort((a,b)=>a[0]-b[0]),parts=[];let from=0;
  for(const [at,bytes] of inserts){parts.push(data.subarray(from,at),bytes);from=at;}
  const newer=cat(...parts,data.subarray(from)),view=new DataView(newer.buffer),end=found.end+inserts.reduce((n,[,bytes])=>n+bytes.length,0);
  view.setUint32(0x318,0x0acb0003,true);view.setUint16(0x31e,sum(newer.subarray(0x330,end)),true);view.setUint16(0x31c,0,true);view.setUint16(0x31c,sum(newer.subarray(0,0x330)),true);
  assert.equal(readSavedPetSections(newer).version,0x0acb0003,name);
  let written;try{written=savedPetForPetz4(newer);}catch(error){if(!retail||!(error instanceof ExportTargetError)||error.code==='unreadable')throw error;return;}
  assert.deepEqual(Buffer.from(written.bytes),Buffer.from(data),name);assert.deepEqual(written.lost,[],name);
}

test('Petz 4 saves with clothing and unborn data round-trip through the newer layout byte for byte',()=>{
 for(const options of [{name:FIRST,unborn:1,wear:SOCKS},{name:DOG,breed:'Scottie',folder:'Dogz',ending:'dog',species:1,wear:[HAT]}]){
  checkOlderSave(options.name+'.pet',buildPet({...options,version:0x0acb0002}));
 }
 if(process.env.PETZ_VERIFY_RETAIL==='1'){
  assert.ok(process.env.PETZ4_GAME_DIR,'Set PETZ4_GAME_DIR to compare original saves.');
  const folder=path.join(process.env.PETZ4_GAME_DIR,'Adopted Petz');
  const files=fs.readdirSync(folder).filter(name=>/\.pet$/i.test(name));
  assert.ok(files.length,'The retail comparison requires a Petz 4 adopted save.');
  for(const name of files)checkOlderSave(name,new Uint8Array(fs.readFileSync(path.join(folder,name))),true);
 }
});
