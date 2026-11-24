import {createBrowserUuidPlatform}from'../../web/petz/browser-uuid-platform.js';
import {fixturePetPath} from './native-fixture-pets.js';
import {createNativeApplicationInitialization}from'../../web/petz/native-application-initialization.js';
import {readFileSync}from'node:fs';import {createHash}from'node:crypto';import {inspectPetState}from'../../../Petz5OnlineEditor/web/pet-save.js';
import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,rm}from'node:fs/promises';import path from'node:path';import {tmpdir}from'node:os';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {inspectLnzFields} from '../../../Petz5OnlineEditor/web/lnz-fields.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';

export async function verifyNativeOriginalConception(context,{world,heap,actor,companionActor},{onSavedPregnancy=null,savedPets=false}={}){

 // With the pinned pair (savedPets) the files themselves are checked. Pin 2026-11-01 (was 44782e…/27 and a08e9b…/39):
 // the original's new-day launch aged both by 6 before re-saving. A built pair has the same ages (BUILT_PETS).
 if(savedPets)for(const [name,age,digest] of [['Pouncer',33,'edd360b3f9dd7ce9c7ccc792a6e64906998c45bb5e188766b21cbc5ce45f7c65'],['Jeep',45,'20e9c72bafde6af5f3cfd25d379b573a5a3485098a571d4f7734e1af0eccef97']]){const bytes=new Uint8Array(readFileSync(fixturePetPath(name)));assert.equal(createHash('sha256').update(bytes).digest('hex'),digest);const parsed=inspectPetState(bytes);assert.equal(parsed.name,name);assert.equal(parsed.biorhythms[8].value,age);}
 const mother=companionActor,mi=mother.execution.field4b64,fi=actor.execution.field4b64;assert.deepEqual([fi.flag5bbb0,mi.flag5bbb0],[0,1]);assert.deepEqual([nativePetzInfoTraits(fi.field9b0.field0)[8].field4,nativePetzInfoTraits(mi.field9b0.field0)[8].field4],[39,51]);
 context.diagnostic('Actual restored male39 / female51 after native next-day normalization.');
 installNativeReproductionFixturePlatform(context,{world,heap});
 // The parents' own names (ancestry +8), which are their files': the built pair or, with savedPets, the pinned one.
 const ownName=info=>{const text=info.field5bbb4.field8 instanceof Uint8Array?info.field5bbb4.field8:heap.bytes(info.field5bbb4.field8);return String.fromCharCode(...text.subarray(0,text.indexOf(0)));};
 const motherFile=ownName(mi)+'.pet',parentPaths=[fi,mi].map(info=>'\\Adopted Petz\\'+ownName(info)+'.pet');
 const baseline=heap.stackDiagnostics(),operation=createNativePetMating(world).mate(actor,mother),first=operation.next();assert.equal(first.done,false);assert.equal(first.value.kind,'write');assert.equal(first.value.relativePath,'\\Adopted Petz\\'+motherFile);
 const root=await mkdtemp(path.join(tmpdir(),'petz-original-conception-'));try{
  await mkdir(path.join(root,'Adopted Petz'));const destination=path.join(root,'Adopted Petz',motherFile);await writeFile(destination,first.value.bytes,{flag:'wx'});const saved=new Uint8Array(await readFile(destination));assert.deepEqual(saved,first.value.bytes);assert.deepEqual(operation.next(true),{done:true,value:1});assert.deepEqual(heap.stackDiagnostics(),baseline);
  const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(copy.field5bb8c,mi.field5bb8c);assert.ok(copy.field5bb8c>=1&&copy.field5bb8c<=4);assert.notEqual(copy.field5bb90,mi.field5bb90);const appearances=[];for(let i=0;i<copy.field5bb8c;i++){
   const key='field'+(0x5bba0+i*4).toString(16),loaded=copy[key],generated=mi[key];assert.notEqual(loaded,generated);
   for(const [kind,offset]of [['adult',0x1e274],['kitten',0x3c4e8]]){
    const bytes=heap.bytes(generated,offset,0x1e274),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),word=o=>view.getInt32(o,true),stream=heap.readPointer(loaded,offset+0x8b4),buffer=world.getNativeLnzLoadingText(stream),nul=buffer.indexOf(0);assert.ok(nul>0);const text=buffer.subarray(0,nul),fields=inspectLnzFields(text),base=word(8),added=word(12);assert.equal(fields.token('num ballz',0,0).value,base);assert.equal(fields.sections.get('ballz info').length,base);assert.equal(fields.sections.get('add ball')?.length??0,added);assert.equal(fields.balls.length,base+added);assert.ok(fields.sections.has('eyes'));assert.ok(fields.sections.has('omissions'));
    for(let ball=0;ball<base;ball++)for(const[field,address]of [['color',0xdfd4],['outline',0xe7d4],['size',0x1d270]])assert.equal(fields.ballToken(ball,field).value,word(address+ball*4));
    for(let ball=0;ball<base;ball++)assert.equal(fields.ballToken(ball,'texture').value,word(0x8dc+ball*20));
    for(let ball=0;ball<added;ball++)for(const[field,column]of [['color',4],['outline',5],['size',9],['texture',12]])assert.equal(fields.ballToken(base+ball,field).value,word(0x15110+ball*56+column*4));
    const slots=heap.readPointer(generated,offset+0x8cc),paths=[];for(let n=0;n<word(0x8d8);n++){const texture=heap.readPointer(slots,n*4);if(texture!==null&&texture!==0){const pathBytes=heap.bytes(texture,0x18,260),end=pathBytes.indexOf(0);assert.ok(end>=0);paths.push(String.fromCharCode(...pathBytes.subarray(0,end)));}}const rows=fields.sections.get('texture list')??[];assert.equal(rows.length,paths.length);for(let n=0;n<rows.length;n++)assert.ok(rows[n].text.startsWith(paths[n]+' '));
    appearances.push({child:i,kind,base,added,textures:paths.length,textBytes:nul});
   }
  }
  createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);context.diagnostic(JSON.stringify({offspringCount:mi.field5bb8c,savedBytes:saved.length,appearances,scope:'selected actual Mate; no natural pairing or birth claim'}));
  if(onSavedPregnancy)await onSavedPregnancy({bytes:saved.slice(),offspringCount:mi.field5bb8c,conceptionTime:mi.field5bb98});
 }finally{assert.equal(path.dirname(root),path.resolve(tmpdir()));await rm(root,{recursive:true,force:true});}
 return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok(parentPaths.includes(intent.relativePath),intent.relativePath);const directory=await mkdtemp(path.join(tmpdir(),'petz-conception-retirement-'));try{const file=path.join(directory,path.win32.basename(intent.relativePath));await writeFile(file,intent.bytes,{flag:'wx'});assert.deepEqual(new Uint8Array(await readFile(file)),intent.bytes);}finally{assert.equal(path.dirname(directory),path.resolve(tmpdir()));await rm(directory,{recursive:true,force:true});}}};}

export function installNativeReproductionFixturePlatform(context,{world,heap}){
 const providers=['PetPicture','SurfaceDibExport','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting','GenomeGamete','LnzOffspringAppearance','LnzAppearanceDescriptor','LnzAppearanceInheritance','LnzMate','LnzAppearanceSelection','LnzAppearanceRawLoad','PhenotypeBallAppearance','PhenotypeBaseOffset','PhenotypeClothingAdjustment','PhenotypeColorArea','PhenotypeCopyBall','PhenotypeFurMark','PhenotypeCopyLinez','PhenotypeExtraOffset','PhenotypeKitten','PhenotypeMixFur','PhenotypeMixGeometry','PhenotypeMixPaint','PhenotypeMixReset','PhenotypeMixSpot','PhenotypeMixTongue','PhenotypeMixTraits','PhenotypeMixWhiskers','PhenotypeTextureLookup','PetSaveCoordinator'];
 for(const name of providers)if(world[`getNative${name}StackBytes`]===undefined)world[`getNative${name}StackBytes`]=n=>new Uint8Array(n).fill(0xa5);
 world.getNativeBallzBitmapStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativePetMatingStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);if(world.srand===undefined)world.srand=seed=>world.seedNativeLnzSectionRandom(seed);if(world.timeGetTime===undefined)world.timeGetTime=()=>world.nextMilliseconds()>>>0;context.diagnostic('Platform monotonic time uses existing fixture clock: '+world.timeGetTime()+'ms; shared native RNG is neither replaced nor preselected.');
 if(world.stricmp===undefined)world.stricmp=(a,b)=>{const str=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0)));const x=str(a).toLowerCase(),y=str(b).toLowerCase();return x<y?-1:x>y?1:0;};
 if(world.global6413d8===undefined)world.global6413d8=-1; // original static initializer, same application composition
 Object.assign(world,createBrowserUuidPlatform().hostServices);if(world.global6656b0===undefined)world.global6656b0=heap.registerStaticStorage(new Uint8Array(16));
 if(world.global6587fc===undefined)world.global6587fc=null; // original static hidden-window handle
 if(world.global6597e4===undefined)world.global6597e4=null; // original static registry-progress owner
 world.getNativePetRegistryRefreshStackBytes=n=>new Uint8Array(n).fill(0xa5);
 assert.equal(createNativeApplicationInitialization(world).finishReadiness(world.global6587c0,world.showWindow.bind(world)),true);assert.equal(world.getShlGlobals().flag2c,1);
}
