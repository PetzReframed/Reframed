// Adoptable pigs and bunnies (port switch; web/native-pigs-bunnies.js). With the
// switch off every change point keeps the original path; with it on Pig.pig and
// Bunny.bunny are scanned as dog and cat breed files, Pick a Pet lists them and
// adoption leaves them able to breed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {constructNativeAdoptionSprite} from '../web/native-adoption-sprite-construction.js';
import {createNativeAdoptionPetMenu} from '../web/native-adoption-pet-menu.js';
import {createNativeRuntimeInitialization} from '../web/native-runtime-initialization.js';
import {createNativeBreedStartupValues} from '../web/native-breed-startup-values.js';
import {createNativeGenomeStartup,nativeGenomeValues} from '../web/native-genome-startup.js';
import {nativePigsBunniesFilePath,nativePigBunnyBreed,nativeSamePigBunnyBreed} from '../web/native-pigs-bunnies.js';
import {createBrowserPigsBunniesSetting,createBrowserGeneralOptionsExtension,BROWSER_PIGS_BUNNIES_KEY} from '../web/browser-general-options-extension.js';

const source=name=>readFileSync(new URL(`../web/${name}`,import.meta.url),'utf8');

test('the switch moves only Pig.dog and Bunny.cat, and only when on',()=>{
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Dogz/Pig.dog',true),'C:\\Petz\\Resource\\Pigz\\Pig.pig');
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Catz/Bunny.cat',true),'C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny');
 for(const path of ['C:/Petz/Resource/Dogz/Pig.dog','C:/Petz/Resource/Catz/Bunny.cat'])assert.equal(nativePigsBunniesFilePath(path,false),path);
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Dogz/Mutt.dog',true),'C:/Petz/Resource/Dogz/Mutt.dog');
 // Not a breed table, or the switch off: never a pig or bunny.
 assert.equal(nativePigBunnyBreed({nativePigsBunnies:true},{execution:{field0:{address:0x5b92d8}}}),null);
 assert.equal(nativePigBunnyBreed({},{execution:{field0:null}}),null);
 assert.equal(nativeSamePigBunnyBreed({nativePigsBunnies:true},{execution:{}},{execution:{}}),false);
});

function initialization(mode,on){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];let reads=0;
 const world={...heap.hostServices,nativePigsBunnies:on,getShlGlobals:()=>{reads++;return{field278:mode};},qsort:()=>{throw Error('empty catalogs must not sort');},enumerateNativeRuntimeAreas4784a0:()=>events.push('areas'),scanNativeRuntimeCatalog4bb5e0:(v,path,pattern,type)=>events.push([path,pattern,type])};
 for(const base of[0x66a348,0x66a598,0x66a578]){world[`global${base.toString(16)}`]=world.allocateNativePetConstruction(1);world[`global${(base+4).toString(16)}`]=9;world[`global${(base+8).toString(16)}`]=0;}
 world.global66a360=heap.registerStaticStorage(new Uint8Array(0x218));createNativeRuntimeInitialization(world).initialize();
 return{breeds:events.filter(e=>Array.isArray(e)&&e[2]!==2&&e[2]!==4),reads};
}
test('DownloadInfo::LoadAll scans Pigz as dogs after Dogz and Bunnyz as cats after Catz only with the switch on',()=>{
 const dogz=['\\Resource\\Dogz','*.dog',1],pigz=['\\Resource\\Pigz','*.pig',1],catz=['\\Resource\\Catz','*.cat',0],bunnyz=['\\Resource\\Bunnyz','*.bunny',0];
 assert.deepEqual(initialization(2,false),{breeds:[dogz,catz],reads:2});
 assert.deepEqual(initialization(2,true),{breeds:[dogz,pigz,catz,bunnyz],reads:4});
 assert.deepEqual(initialization(0,true).breeds,[catz,bunnyz]);
 assert.deepEqual(initialization(1,true).breeds,[dogz,pigz]);
});

function menu(mode,names,on){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nativePigsBunnies:on,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const actor=constructNativeAdoptionSprite(heap,world.allocateNativePetConstruction(0x3d2c),world),s=actor.execution,labels=[];
 const rows=world.allocateNativePetConstruction(names.length*0x430);names.forEach((n,i)=>{const b=heap.bytes(rows,i*0x430+0x330,n.length+1);for(let j=0;j<n.length;j++)b[j]=n.charCodeAt(j);b[n.length]=0;});
 const thumbs=world.allocateNativePetConstruction(names.length*4);names.forEach((_n,i)=>heap.writePointer(thumbs,i*4,{bitmap:i}));s.field3d18=thumbs;
 const v=createNativeHeapRecordViews(heap,actor);for(let i=0;i<4;i++)Object.assign(v.record(0x3c60+i*16,16),{field0:10,field4:20,field8:130,fieldc:50});
 const shell={field75c:null,field278:mode,field540:{hwnd:1},field504:0,field508:0,flag50c:0};
 Object.assign(world,{getShlGlobals:()=>shell,global66a598:rows,global66a59c:names.length,global66a968:{},global6587e0:{},global6597f0:null,global6597f4:null,getNativeAdoptionPetMenuStackBytes:n=>new Uint8Array(n),
  createPopupMenu:()=>({}),translateNativeAdoptionMenuLabel47b0a0:()=>{},selectNativeAdoptionMenuIcon4d70a0:()=>({}),clientToScreen:()=>1,queueNativeAreaNotice:()=>{},
  insertMenuItemA:(_m,index,byPosition,mii)=>{assert.equal(byPosition,1);labels.splice(index,0,String.fromCharCode(...(b=>b.subarray(0,b.indexOf(0)))(heap.readPointer(mii,36))));}});
 createNativeAdoptionPetMenu(world).request(actor,0);return labels;
}
test('Pick A Pet lists the trailing Pig and Bunny rows only with the switch on',()=>{
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Bunny','Pig'],false),['Random','Alley Cat','Tabby']);
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Bunny','Pig'],true),['Random','Alley Cat','Tabby','Bunny','Pig']);
 assert.deepEqual(menu(0,['Alley Cat','Bunny'],false),['Random','Alley Cat']);
 assert.deepEqual(menu(0,['Alley Cat','Bunny'],true),['Random','Alley Cat','Bunny']);
});

test('every gate keeps the original condition and adds only a switch-guarded pig/bunny path',()=>{
 // Adopt Now 4de7a0 neuters flag-0x8 breeds unless the switch is on.
 assert.match(source('native-adoption-adopt-now.js'),/if\(\(\(descriptor\.field314>>>3\)&1\)&&world\.nativePigsBunnies!==true\)info\(\)\.flag5bbb1=1;/);
 // GoalMate::Filter 543020, PlanMate 55f9f0 and PetSprite::Mate 57f1b0.
 assert.match(source('native-goal-candidate-filters.js'),/if\(!low\(v\(0x14\)\)&&!low\(v\(0x18\)\)&&nativePigBunnyBreed\(world,pet\)===null\)return finish\(0\);/);
 assert.match(source('native-plan-mate.js'),/\(!low\(v\(0x14\)\)&&!low\(v\(0x18\)\)&&!nativeSamePigBunnyBreed\(world,actor,peer\)\)/);
 assert.match(source('native-pet-mating.js'),/if\(!nativeSamePigBunnyBreed\(world,first,second\)\)\{if\(!low\(v\(first,0x18\)\)&&!low\(v\(first,0x14\)\)\)return raw\[59\];if\(!low\(v\(second,0x18\)\)&&!low\(v\(second,0x14\)\)\)return raw\[59\];\}/);
 // The species adjective (+18c(1)) comparison still runs first, so the gate stays same-species.
 const mate=source('native-pet-mating.js');assert.ok(mate.indexOf('if(species!==v(second,0x18c,1))return raw[59];')<mate.indexOf('nativeSamePigBunnyBreed(world,first,second)'));
 assert.match(source('native-genome-startup.js'),/if \(!body && nativePigBunnyBreed\(world, actor\) !== null\) body = true;/);
 assert.match(source('native-lnz-appearance-descriptor.js'),/\|\|Number\(nativePigBunnyBreed\(world,parent\)==='Pig\.dog'\)/);
 assert.match(source('native-pet-state-mate.js'),/special==='Pig\.dog'\?'piglet':special==='Bunny\.cat'\?'baby bunny':low\(species\)\?'puppy':'kitten'/);
 assert.match(source('native-adoption-pet-menu.js'),/const skip=world\.nativePigsBunnies===true\?0:\(shell\(\)\.field278===2\?1:0\)\+1;/);
 // Bunny breeding only: BN.lnz's commented-out [Num Ballz] 67 (switch on, no ball data).
 assert.match(source('native-lnz-loading.js'),/if \(world\?\.nativePigsBunnies === true && nil\(reference\) && signed\(lnz\.field8\) === -1 && signed\(lnz\.field18\) === 1\) lnz\.field8 = 67;/);
 // LnZ genes are repaired only for a pig or bunny pair whose gene 1 is unset.
 assert.match(source('native-genome-startup.js'),/if \(nativePigBunnyBreed\(world, actor\) === null\) return false;\s+if \(gene\(genome, 0, 2, 1\)\.field4 !== -1\) return false;/);
 assert.match(source('native-pet-mating.js'),/if\(nativeSamePigBunnyBreed\(world,first,second\)\)for\(const x of\[first,second\]\)createNativeGenomeStartup\(x,world\)\.ensureLnzGenes\(info\(x\)\.field5bb88\);/);
 // The behavior registry resolves a breed's scoped world only after the real world misses.
 assert.match(source('native-behavior-registry.js'),/const state = states\.get\(world\) \?\? states\.get\(world\?\.\[Symbol\.for\('petz\.native\.scopedWorldTarget'\)\]\);/);
 // A breed module's pet (Pig, Bunny, Sheepdog: moved reference head, own films) is deleted by its own slot 0.
 for(const name of['native-lnz-appearance-descriptor.js','native-pet-child-restoration.js','native-pet-lnz-libraries.js'])assert.match(source(name),/getNativeBreedVtableEvidence\(t\)\?createNativeBreedDeletion\(world\)\.invoke\((a|pet),t,0,/);
 // nativePigBunnyBreed answers null unless world.nativePigsBunnies is true.
 assert.match(source('native-pigs-bunnies.js'),/if \(world\?\.nativePigsBunnies !== true\) return null;/);
});

test('the General Options switch keeps a per-browser choice over the deployment default and applies on reload',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 assert.equal(createBrowserPigsBunniesSetting({storage,fallback:true}).enabled,true);
 assert.equal(createBrowserPigsBunniesSetting({storage,fallback:false}).enabled,false);
 const setting=createBrowserPigsBunniesSetting({storage,fallback:true});setting.set(false);assert.equal(values.get(BROWSER_PIGS_BUNNIES_KEY),'false');
 assert.equal(createBrowserPigsBunniesSetting({storage,fallback:true}).enabled,false);
 const throwing={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};assert.equal(createBrowserPigsBunniesSetting({storage:throwing,fallback:true}).enabled,true);
});

test('a pig or bunny genome without LnZ genes gets them before mating, once, and only with the switch on',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),bytes=name=>readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name));
 const bunny=(await createNativeBreedStartupValues({},bytes('Catz/Bunny.cat'),{})).vtable,tabby=(await createNativeBreedStartupValues({},bytes('Catz/Tabby.cat'),{})).vtable;
 function run(table,on){const calls=[],actor={execution:{field0:table,field3ac8:0,field4b64:{field5bc84:null}}},world={...heap.hostServices,nativePigsBunnies:on,nextRandom:()=>0,
  createPetStartupBodyGenesFromLnz:(_a,genome)=>{calls.push(genome);for(const half of[genome.field0,genome.fieldc])nativeGenomeValues(heap.pointerWords(half)[2].field4)[1].field4=1021;}};
  const api=createNativeGenomeStartup(actor,world),genome=api.construct(world.allocateNativePetConstruction(24));return[api.ensureLnzGenes(genome),api.ensureLnzGenes(genome),calls.length];}
 assert.deepEqual(run(bunny,true),[true,false,1]);
 assert.deepEqual(run(bunny,false),[false,false,0]);
 assert.deepEqual(run(tabby,true),[false,false,0]);
});
