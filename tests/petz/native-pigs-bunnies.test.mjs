// Adoptable pigs and bunnies (port switches, one per animal; web/petz/native-pigs-bunnies.js).
// With an animal off every change point keeps the original path for it; with it on
// Pig.pig is scanned as a dog breed file (Bunny.bunny as a cat one), Pick a Pet lists
// it and adoption leaves it able to breed. Both off, pig only, bunny only, both on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeAdoptionSprite} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionPetMenu} from '../../web/petz/native-adoption-pet-menu.js';
import {createNativeRuntimeInitialization} from '../../web/petz/native-runtime-initialization.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativeGenomeStartup,nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import {nativePigsBunniesFilePath,nativePigBunnyBreed,nativeSamePigBunnyBreed,nativePigsBunniesValue,nativePigsBunniesSkip,nativePigsBunniesRoster} from '../../web/petz/native-pigs-bunnies.js';
import {createBrowserPigsBunniesSetting,createBrowserGeneralOptionsExtension,BROWSER_PIGS_BUNNIES_KEY,BROWSER_PIGS_BUNNIES_KEYS} from '../../web/petz/browser-general-options-extension.js';
const PIG={pig:true,bunny:false},BUNNY={pig:false,bunny:true};

const source=name=>readFileSync(new URL(`../../web/petz/${name}`,import.meta.url),'utf8');

test('the switch moves only Pig.dog and Bunny.cat, and only when on',()=>{
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Dogz/Pig.dog',true),'C:\\Petz\\Resource\\Pigz\\Pig.pig');
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Catz/Bunny.cat',true),'C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny');
 for(const path of ['C:/Petz/Resource/Dogz/Pig.dog','C:/Petz/Resource/Catz/Bunny.cat'])assert.equal(nativePigsBunniesFilePath(path,false),path);
 assert.equal(nativePigsBunniesFilePath('C:/Petz/Resource/Dogz/Mutt.dog',true),'C:/Petz/Resource/Dogz/Mutt.dog');
 // Each animal on its own: only its file moves.
 assert.deepEqual([PIG,BUNNY].map(on=>['C:/Petz/Resource/Dogz/Pig.dog','C:/Petz/Resource/Catz/Bunny.cat'].map(path=>nativePigsBunniesFilePath(path,on))),[['C:\\Petz\\Resource\\Pigz\\Pig.pig','C:/Petz/Resource/Catz/Bunny.cat'],['C:/Petz/Resource/Dogz/Pig.dog','C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny']]);
 assert.deepEqual([true,false,undefined,{},PIG,BUNNY,{pig:true,bunny:true}].map(v=>nativePigsBunniesValue(v)),[{pig:true,bunny:true},{pig:false,bunny:false},{pig:false,bunny:false},{pig:false,bunny:false},PIG,BUNNY,{pig:true,bunny:true}]);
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
 // Each animal on its own.
 assert.deepEqual(initialization(2,PIG),{breeds:[dogz,pigz,catz],reads:3});
 assert.deepEqual(initialization(2,BUNNY),{breeds:[dogz,catz,bunnyz],reads:3});
 assert.deepEqual(initialization(0,PIG).breeds,[catz]);
 assert.deepEqual(initialization(1,BUNNY).breeds,[dogz]);
});

test('of the two special breeds the one that is on sorts first, so the rows left out stay the last; with both alike the original order',()=>{
 const pig={field314:25,field310:1,field330:'Pig'},bunny={field314:25,field310:0,field330:'Bunny'},tabby={field314:1,field310:0,field330:'Tabby'};
 const order=on=>[pig,tabby,bunny].sort(createNativeRuntimeInitialization({nativePigsBunnies:on,stricmp:(a,b)=>a<b?-1:a>b?1:0}).compareBreed).map(r=>r.field330);
 assert.deepEqual([false,true,PIG,BUNNY].map(order),[['Tabby','Bunny','Pig'],['Tabby','Bunny','Pig'],['Tabby','Pig','Bunny'],['Tabby','Bunny','Pig']]);
 // How many rows at the end Pick A Pet leaves out, for each mode (0 cats, 1 dogs, 2 both): the original's (mode===2?1:0)+1 with both off.
 assert.deepEqual([false,true,PIG,BUNNY].map(on=>[0,1,2].map(mode=>nativePigsBunniesSkip({nativePigsBunnies:on},mode))),[[1,1,2],[0,0,0],[1,0,1],[0,1,1]]);
});

function menu(mode,names,on,species=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nativePigsBunnies:on,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const actor=constructNativeAdoptionSprite(heap,world.allocateNativePetConstruction(0x3d2c),world),s=actor.execution,labels=[];
 const rows=world.allocateNativePetConstruction(names.length*0x430);names.forEach((n,i)=>{const b=heap.bytes(rows,i*0x430+0x330,n.length+1);for(let j=0;j<n.length;j++)b[j]=n.charCodeAt(j);b[n.length]=0;});
 species.forEach((engine,i)=>{
  const b=heap.bytes(rows,(names.length-species.length+i)*0x430,0x430),view=new DataView(b.buffer,b.byteOffset,b.length);
  view.setInt32(0x310,engine,true);view.setUint32(0x314,25,true);
 });
 const thumbs=world.allocateNativePetConstruction(names.length*4);names.forEach((_n,i)=>heap.writePointer(thumbs,i*4,{bitmap:i}));s.field3d18=thumbs;
 const v=createNativeHeapRecordViews(heap,actor);for(let i=0;i<4;i++)Object.assign(v.record(0x3c60+i*16,16),{field0:10,field4:20,field8:130,fieldc:50});
 const shell={field75c:null,field278:mode,field540:{hwnd:1},field504:0,field508:0,flag50c:0};
 Object.assign(world,{getShlGlobals:()=>shell,global66a598:rows,global66a59c:names.length,global66a968:{},global6587e0:{},global6597f0:null,global6597f4:null,getNativeAdoptionPetMenuStackBytes:n=>new Uint8Array(n),
  createPopupMenu:()=>({}),translateNativeAdoptionMenuLabel47b0a0:()=>{},selectNativeAdoptionMenuIcon4d70a0:()=>({}),clientToScreen:()=>1,queueNativeAreaNotice:()=>{},
  insertMenuItemA:(_m,index,byPosition,mii)=>{assert.equal(byPosition,1);labels.splice(index,0,String.fromCharCode(...(b=>b.subarray(0,b.indexOf(0)))(heap.readPointer(mii,36))));}});
 createNativeAdoptionPetMenu(world).request(actor,0);return labels;
}
test('Pick A Pet leaves out all custom breeds of each disabled animal',()=>{
 assert.deepEqual(menu(2,['Tabby','Bunny','Hares','Hog','Pig'],false,[0,0,1,1]),['Random','Tabby']);
 assert.deepEqual(menu(2,['Tabby','Hog','Pig','Bunny','Hares'],PIG,[1,1,0,0]),['Random','Tabby','Hog','Pig']);
 assert.deepEqual(menu(2,['Tabby','Bunny','Hares','Hog','Pig'],BUNNY,[0,0,1,1]),['Random','Tabby','Bunny','Hares']);
});
test('Pick A Pet lists the trailing Pig and Bunny rows only with the switch on',()=>{
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Bunny','Pig'],false),['Random','Alley Cat','Tabby']);
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Bunny','Pig'],true),['Random','Alley Cat','Tabby','Bunny','Pig']);
 assert.deepEqual(menu(0,['Alley Cat','Bunny'],false),['Random','Alley Cat']);
 assert.deepEqual(menu(0,['Alley Cat','Bunny'],true),['Random','Alley Cat','Bunny']);
 // Each animal on its own (the one that is on sorts before the other).
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Pig','Bunny'],PIG),['Random','Alley Cat','Tabby','Pig']);
 assert.deepEqual(menu(2,['Alley Cat','Tabby','Bunny','Pig'],BUNNY),['Random','Alley Cat','Tabby','Bunny']);
 assert.deepEqual(menu(0,['Alley Cat','Bunny'],PIG),['Random','Alley Cat']);
 assert.deepEqual(menu(1,['Mutt','Pig'],PIG),['Random','Mutt','Pig']);
});

test('every gate keeps the original condition and adds only a switch-guarded pig/bunny path',()=>{
 // Adopt Now 4de7a0 neuters flag-0x8 breeds unless the switch is on.
 assert.match(source('native-adoption-adopt-now.js'),/if\(\(\(descriptor\.field314>>>3\)&1\)&&!nativeSpecialBreedOn\(world,descriptor\.field310\)\)info\(\)\.flag5bbb1=1;/);
 // GoalMate::Filter 543020, PlanMate 55f9f0 and PetSprite::Mate 57f1b0.
 assert.match(source('native-goal-candidate-filters.js'),/if\(!low\(v\(0x14\)\)&&!low\(v\(0x18\)\)&&nativePigBunnyBreed\(world,pet\)===null&&!\(world\.nativeHorses!==false&&isNativeHorseBreedTable\(pet\.execution\.field0\)\)\)return finish\(0\);/);
 assert.match(source('native-plan-mate.js'),/\(!low\(v\(0x14\)\)&&!low\(v\(0x18\)\)&&!nativeSamePigBunnyBreed\(world,actor,peer\)\)/);
 // Mate's gate also gives way to Behavior Options > Affinity Goals' litter of two kinds (crossLitter: its pair's litter
 // rule and the pig's or the bunny's switch, native-affinity-mate.test.mjs).
 assert.match(source('native-pet-mating.js'),/if\(!nativeSamePigBunnyBreed\(world,first,second\)&&!crossLitter\)\{if\(!low\(v\(first,0x18\)\)&&!low\(v\(first,0x14\)\)\)return raw\[59\];if\(!low\(v\(second,0x18\)\)&&!low\(v\(second,0x14\)\)\)return raw\[59\];\}/);
 // The species adjective (+18c(1)) comparison still runs first, so the gate stays same-species but for a pair of two
 // kinds under its litter rule (Behavior Options > Affinity Goals, native-affinity-mate.test.mjs).
 const mate=source('native-pet-mating.js'),speciesTest='if(species!==v(second,0x18c,1)&&!crossLitter)return raw[59];';assert.ok(mate.includes(speciesTest));assert.ok(mate.indexOf(speciesTest)<mate.indexOf('nativeSamePigBunnyBreed(world,first,second)'));
 assert.match(source('native-genome-startup.js'),/if \(!body && nativePigBunnyBreed\(world, actor\) !== null\) body = true;/);
 assert.match(source('native-lnz-appearance-descriptor.js'),/\|\|Number\(nativePigBunnyBreed\(world,parent\)==='Pig\.dog'\)/);
 assert.match(source('native-pet-state-mate.js'),/special==='Pig\.dog'\?'piglet':special==='Bunny\.cat'\?'baby bunny':low\(species\)\?'puppy':'kitten'/);
 assert.match(source('native-adoption-pet-menu.js'),/const skip=nativePigsBunniesSkip\(world,shell\(\)\.field278\);/);
 // Bunny breeding only: BN.lnz's commented-out [Num Ballz] 67 (switch on, no ball data).
 assert.match(source('native-lnz-loading.js'),/if \(nativePigsBunniesOn\(world\)\.bunny && nil\(reference\) && signed\(lnz\.field8\) === -1 && signed\(lnz\.field18\) === 1\) lnz\.field8 = 67;/);
 // LnZ genes are repaired only for a pig or bunny pair whose gene 1 is unset.
 assert.match(source('native-genome-startup.js'),/if \(nativePigBunnyBreed\(world, actor\) === null\) return false;\s+if \(gene\(genome, 0, 2, 1\)\.field4 !== -1\) return false;/);
 assert.match(source('native-pet-mating.js'),/if\(nativeSamePigBunnyBreed\(world,first,second\)\)for\(const x of\[first,second\]\)createNativeGenomeStartup\(x,world\)\.ensureLnzGenes\(info\(x\)\.field5bb88\);/);
 // The behavior registry resolves a breed's scoped world only after the real world misses.
 assert.match(source('native-behavior-registry.js'),/const state = states\.get\(world\) \?\? states\.get\(world\?\.\[Symbol\.for\('petz\.native\.scopedWorldTarget'\)\]\);/);
 // A breed module's pet (Pig, Bunny, Sheepdog: moved reference head, own films) is deleted by its own slot 0.
 for(const name of['native-lnz-appearance-descriptor.js','native-pet-child-restoration.js','native-pet-lnz-libraries.js'])assert.match(source(name),/getNativeBreedVtableEvidence\(t\)\?createNativeBreedDeletion\(world\)\.invoke\((a|pet),t,0,/);
 // nativePigBunnyBreed answers a pig or a bunny only while its own animal is on.
 // The breed's file name is the species table's (species.js: Pig.dog, Bunny.cat) and the answer needs that animal's switch.
 assert.match(source('native-pigs-bunnies.js'),/return PETZ_HOSTED_SPECIES\.some\(s => s\.original === name && on\[s\.animal\]\) \? name : null;/);
 // The worker runtime: a change made in the worker reaches the page (code, not a comment), which keeps each animal's own box.
 assert.match(source('browser-native-application-worker.js'),/^ const pigsBunnies=createBrowserPigsBunniesSetting\(\{initial:pigs\}\);pigsBunnies\.subscribe\(value=>post\(\{k:'pigsBunnies',v:value\}\)\);/m);
 assert.match(source('browser-native-application-host.js'),/case 'pigsBunnies':for\(const which of \['pig','bunny'\]\)pigsBunnies\?\.set\(which,data\.v\?\.\[which\]===true\);break;/);
 // The Back Yard's castle host (the 0x3fc/0x3fd pair): the original pair condition, or the picked animal's own switch.
 assert.match(source('native-host-character.js'),/if\(\(\(\(dogId<<16\)>>16\)!==0x3fc&&\(\(catId<<16\)>>16\)!==0x3fd\)\|\|\(\(\(id<<16\)>>16\)===0x3fc\?nativePigsBunniesOn\(world\)\.pig:\(\(id<<16\)>>16\)===0x3fd&&nativePigsBunniesOn\(world\)\.bunny\)\|\|allowed===true\)createNativeSceneMembership/);
});

test('each animal keeps its own per-browser choice over the deployment default; the former single choice sets both, once',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 assert.deepEqual(createBrowserPigsBunniesSetting({storage,fallback:true}).enabled,{pig:true,bunny:true});
 assert.deepEqual(createBrowserPigsBunniesSetting({storage,fallback:false}).enabled,{pig:false,bunny:false});
 const setting=createBrowserPigsBunniesSetting({storage,fallback:true}),seen=[];setting.subscribe(v=>seen.push(v));setting.set('bunny',false);
 assert.deepEqual([values.get(BROWSER_PIGS_BUNNIES_KEYS.pig),values.get(BROWSER_PIGS_BUNNIES_KEYS.bunny),seen],[undefined,'false',[{pig:true,bunny:false}]]);
 assert.deepEqual(createBrowserPigsBunniesSetting({storage,fallback:true}).enabled,{pig:true,bunny:false});
 // The former single switch's stored choice: both boxes take it once, and the old key is gone.
 const old=new Map([[BROWSER_PIGS_BUNNIES_KEY,'false']]),moved={getItem:k=>old.get(k)??null,setItem:(k,v)=>old.set(k,v),removeItem:k=>old.delete(k)};
 assert.deepEqual(createBrowserPigsBunniesSetting({storage:moved,fallback:true}).enabled,{pig:false,bunny:false});
 assert.deepEqual([...old].sort(),[[BROWSER_PIGS_BUNNIES_KEYS.bunny,'false'],[BROWSER_PIGS_BUNNIES_KEYS.pig,'false']]);
 createBrowserPigsBunniesSetting({storage:moved,fallback:true}).set('pig',true);assert.deepEqual(createBrowserPigsBunniesSetting({storage:moved,fallback:false}).enabled,PIG);
 // The worker is given the page's value; a boolean is both.
 assert.deepEqual([PIG,true,false].map(initial=>createBrowserPigsBunniesSetting({initial}).enabled),[PIG,{pig:true,bunny:true},{pig:false,bunny:false}]);
 const throwing={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};assert.deepEqual(createBrowserPigsBunniesSetting({storage:throwing,fallback:true}).enabled,{pig:true,bunny:true});
});

test('the roster says whether the player keeps a pig and whether a bunny (their boxes stay ticked)',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const roster=rows=>{const raw=world.allocateNativePetConstruction(Math.max(1,rows.length)*0x430);rows.forEach(([flags,species],i)=>{const b=heap.bytes(raw,i*0x430,0x430),d=new DataView(b.buffer,b.byteOffset,0x430);d.setUint32(0x314,flags,true);d.setInt32(0x310,species,true);});return nativePigsBunniesRoster({...world,global66aa00:raw,global66aa04:rows.length});};
 assert.deepEqual([roster([]),roster([[1,0],[1,1]]),roster([[25,1]]),roster([[25,0],[1,1]]),roster([[25,1],[25,0]])],[{pig:false,bunny:false},{pig:false,bunny:false},PIG,BUNNY,{pig:true,bunny:true}]);
 assert.deepEqual(nativePigsBunniesRoster({}),{pig:false,bunny:false});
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
 // Each animal's genes follow its own switch.
 const pig=(await createNativeBreedStartupValues({},bytes('Dogz/Pig.dog'),{})).vtable;
 assert.deepEqual([run(bunny,BUNNY),run(bunny,PIG),run(pig,PIG),run(pig,BUNNY)],[[true,false,1],[false,false,0],[true,false,1],[false,false,0]]);
 assert.deepEqual([nativePigBunnyBreed({nativePigsBunnies:PIG},{execution:{field0:pig}}),nativePigBunnyBreed({nativePigsBunnies:PIG},{execution:{field0:bunny}}),nativePigBunnyBreed({nativePigsBunnies:BUNNY},{execution:{field0:bunny}})],['Pig.dog',null,'Bunny.cat']);
});
