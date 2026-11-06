// A pig litter (port switch; pigs cannot breed in the original). DoLnzMate
// 489f40 rebuilds an offspring from [Fur Color Areas] and [Fur Markings], which
// PG.lnz does not have: a piglet came out as a white puppy, without Paint Ballz
// (nostrils, mouth, spots), hooves or the pig's colours. A pig pair's aggregate
// is loaded from Pig's own LnZ instead, with the seed 4c7a30 drew for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeLnzObjectConstruction} from '../web/native-lnz-object-construction.js';
import {createNativeLnzOffspringAppearance} from '../web/native-lnz-offspring-appearance.js';
import {createNativeBreedStartupValues} from '../web/native-breed-startup-values.js';

const modules=async()=>{const bytes=name=>readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name));return{pig:(await createNativeBreedStartupValues({},bytes('Dogz/Pig.dog'),{})).vtable,bunny:(await createNativeBreedStartupValues({},bytes('Catz/Bunny.cat'),{})).vtable,mutt:(await createNativeBreedStartupValues({},bytes('Dogz/Mutt.dog'),{})).vtable};};
function litter(motherTable,fatherTable,on){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices},a=w.allocateNativePetConstruction,aggregate=createNativeLnzObjectConstruction(w).view(a(0x5a764)),genome={field0:a(12),fieldc:a(12)},events=[];
 h.writePointer(genome.field0,8,{name:'first'});h.writePointer(genome.fieldc,8,{name:'second'});aggregate.field5a760={body:1};
 const mother={execution:{field0:motherTable,field3692:42,field3080:{trait:1},field4b64:{field5bb90:genome,field5bbb4:{flag30:1}}}},father={execution:{field0:fatherTable,field3692:42,field4b64:{field5bbb4:{flag30:1}}}};
 Object.assign(w,{nativePigsBunnies:on,getNativeLnzOffspringAppearanceStackBytes:n=>new Uint8Array(n),nextRandom:()=>40,buildNativeLnzAppearanceDescriptor:()=>events.push('descriptor'),doNativeLnzMate:()=>events.push('mix'),
  loadNativePigOffspringLnz:(pet,target,path,seed)=>events.push(['pig',pet===mother,target===aggregate,path,seed]),prepareNativeOffspringLnzLibraries:()=>events.push('prepare')});
 createNativeLnzOffspringAppearance(w).generate(aggregate,mother,father,new Uint8Array([9]),{});
 return events;
}
test('a pig pair with the switch on loads Pig\'s own LnZ with the drawn seed in place of DoLnzMate',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig}=await modules();
 assert.deepEqual(litter(pig,pig,true),['descriptor',['pig',true,true,'\\PtzFiles\\dog\\pg\\pg.lnz',11],'prepare']);
});
test('every other pair keeps the original DoLnzMate',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {pig,bunny,mutt}=await modules(),original=['descriptor','mix','prepare'];
 assert.deepEqual(litter(pig,pig,false),original);
 assert.deepEqual(litter(mutt,mutt,true),original);
 assert.deepEqual(litter(bunny,bunny,true),original);
 assert.deepEqual(litter(pig,mutt,true),original);
});
