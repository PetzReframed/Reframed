// A pig litter (port switch; pigs cannot breed in the original). DoLnzMate
// 489f40 rebuilds an offspring from [Fur Color Areas] and [Fur Markings], which
// PG.lnz does not have: by itself it makes a piglet a white puppy, without Paint
// Ballz (nostrils, mouth, spots), hooves or the pig's colours. A pig pair's
// DoLnzMate is therefore given a finish, the pig's coat pass (pigCoat in
// native-lnz-offspring-appearance.js), which takes those parts from the same
// ancestors; tests/petz/native-pig-litter-original.test.mjs runs it on real pigs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzOffspringAppearance} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';

const modules=async()=>{const bytes=name=>readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name));return{pig:(await createNativeBreedStartupValues({},bytes('Dogz/Pig.dog'),{})).vtable,bunny:(await createNativeBreedStartupValues({},bytes('Catz/Bunny.cat'),{})).vtable,mutt:(await createNativeBreedStartupValues({},bytes('Dogz/Mutt.dog'),{})).vtable};};
function litter(motherTable,fatherTable,on,rules=null){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices},a=w.allocateNativePetConstruction,aggregate=createNativeLnzObjectConstruction(w).view(a(0x5a764)),genome={field0:a(12),fieldc:a(12)},events=[];
 h.writePointer(genome.field0,8,{name:'first'});h.writePointer(genome.fieldc,8,{name:'second'});aggregate.field5a760={body:1};
 const mother={execution:{field0:motherTable,field3692:42,field3080:{trait:1},field4b64:{field5bb90:genome,field5bbb4:{flag30:1}}}},father={execution:{field0:fatherTable,field3692:42,field4b64:{field5bbb4:{flag30:1}}}};
 Object.assign(w,{nativePigsBunnies:on,nativeAffinityRules:rules,getNativeLnzOffspringAppearanceStackBytes:n=>new Uint8Array(n),nextRandom:()=>40,buildNativeLnzAppearanceDescriptor:(...args)=>events.push(args[5]?['descriptor',args[5]]:'descriptor'),doNativeLnzMate:(adult,young,selector,trait,finish)=>events.push([adult===aggregate.field1e274,young===aggregate.field3c4e8,trait===mother.execution.field3080,finish===null?'mix':typeof finish==='function'?'mix, '+finish.name:finish]),prepareNativeOffspringLnzLibraries:()=>events.push('prepare')});
 createNativeLnzOffspringAppearance(w).generate(aggregate,mother,father,new Uint8Array([9]),{});
 return events;
}
test('a pig pair with the switch on has its DoLnzMate finished by the pig\'s coat pass',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig}=await modules();
 assert.deepEqual(litter(pig,pig,true),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare']);
 assert.deepEqual(litter(pig,pig,{pig:true,bunny:false}),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare']);
});
// A bunny litter (port switch): a bunny pair's DoLnzMate is finished by the bunny's coat
// pass (bunnyCoat in native-lnz-offspring-appearance.js, native-bunny-coats.js);
// tests/petz/native-bunny-litter-original.test.mjs runs it on real bunnies.
test('a bunny pair with the switch on has its DoLnzMate finished by the bunny\'s coat pass',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {bunny}=await modules();
 assert.deepEqual(litter(bunny,bunny,true),['descriptor',[true,true,true,'mix, bunnyCoatFinish'],'prepare']);
 assert.deepEqual(litter(bunny,bunny,{pig:false,bunny:true}),['descriptor',[true,true,true,'mix, bunnyCoatFinish'],'prepare']);
});
test('every other pair of one kind keeps the original DoLnzMate',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig,bunny,mutt}=await modules(),original=['descriptor',[true,true,true,'mix'],'prepare'];
 assert.deepEqual(litter(pig,pig,false),original);
 assert.deepEqual(litter(bunny,bunny,false),original);
 assert.deepEqual(litter(pig,pig,{pig:false,bunny:true}),original);
 assert.deepEqual(litter(bunny,bunny,{pig:true,bunny:false}),original);
 assert.deepEqual(litter(mutt,mutt,true),original);
});
// Behavior Options > Affinity Goals (port addition): a litter of two kinds (each pair's litter rule) takes its
// carrier's kind, so the coat pass follows the carrier, the mother here: a pig's, a bunny's, or none for a dog or a
// cat. With the carrier's animal switched off it has none.
test('a litter of two kinds has its carrier\'s coat pass, or none for a dog or a cat carrier',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig,bunny,mutt}=await modules(),cat={address:0x5b88c0},original=['descriptor',[true,true,true,'mix'],'prepare'];
 assert.deepEqual(litter(pig,mutt,true),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare'],'a pig carrying a dog\'s litter');
 assert.deepEqual(litter(mutt,pig,true),original,'a dog carrying a pig\'s litter');
 assert.deepEqual(litter(bunny,cat,true),['descriptor',[true,true,true,'mix, bunnyCoatFinish'],'prepare'],'a bunny carrying a cat\'s litter');
 assert.deepEqual(litter(cat,bunny,true),original,'a cat carrying a bunny\'s litter');
 assert.deepEqual(litter(pig,bunny,true),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare'],'a pig carrying a bunny\'s litter');
 assert.deepEqual(litter(bunny,pig,true),['descriptor',[true,true,true,'mix, bunnyCoatFinish'],'prepare'],'a bunny carrying a pig\'s litter');
 assert.deepEqual(litter(pig,cat,true),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare'],'a pig carrying a cat\'s litter');
 assert.deepEqual(litter(bunny,mutt,true),['descriptor',[true,true,true,'mix, bunnyCoatFinish'],'prepare'],'a bunny carrying a dog\'s litter');
 assert.deepEqual(litter(mutt,cat,true),original,'a dog carrying a cat\'s litter');assert.deepEqual(litter(cat,mutt,true),original,'a cat carrying a dog\'s litter');
 assert.deepEqual(litter(pig,mutt,{pig:false,bunny:true}),original,'the Pig switched off');assert.deepEqual(litter(bunny,pig,{pig:true,bunny:false}),original,'the Bunny switched off');
});
// With Mixed looks and the litter rule of a dog and a pig (part mixing, native-affinity-rules.js), the descriptor is
// asked for a young of the carrier's kind and the finish follows the parts that are the Pig's, whichever carries;
// every other pair keeps its finish.
test('part mixing: a dog\'s or a pig\'s litter has the per-part pig finish and a descriptor of the carrier\'s kind',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig,mutt}=await modules(),cat={address:0x5b88c0},rules=nativeAffinityRules({pairs:['dogzPigzMateScene','dogzPigzLitter','dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter','mixedLooks']});
 assert.deepEqual(litter(mutt,pig,true,rules),[['descriptor',{pig:false}],[true,true,true,'mix, pigPartsFinish'],'prepare'],'a dog carrying a pig\'s litter');
 assert.deepEqual(litter(pig,mutt,true,rules),[['descriptor',{pig:true}],[true,true,true,'mix, pigPartsFinish'],'prepare'],'a pig carrying a dog\'s litter');
 assert.deepEqual(litter(mutt,cat,true,rules),['descriptor',[true,true,true,'mix'],'prepare'],'a dog carrying a cat\'s litter');
 assert.deepEqual(litter(pig,pig,true,rules),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare'],'two pigs');
 const unticked=nativeAffinityRules({pairs:['dogzPigzMateScene','dogzPigzLitter']});
 assert.deepEqual(litter(pig,mutt,true,unticked),['descriptor',[true,true,true,'mix, pigCoatFinish'],'prepare'],'without Mixed looks');
});
