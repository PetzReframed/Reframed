import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import { adoptionVariants, withAdoptionVariant } from '../../web/petz/native-adoption-variants.js';
import { createNativeBreedGenome } from '../../web/petz/native-breed-genome.js';
function fixture(name, chances=[], samples=[]) {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
  const breed={evidence:{name},vtable:{module:{},rva:123}},actor={execution:{field0:breed.vtable,field4b64:{field5bc84:null}}};
  let tail=false,draws=0;const calls=[];
  const world={...heap.hostServices,getPetStartupSpecies:()=>0,
    nextRandom:()=>tail?(draws++,samples.shift()??0):0,
    percentChance(_actor,p){if(!tail)return true;calls.push(['chance',p]);return chances.shift()??false;},
    isPetStartupGenomeDog:()=>false,isPetStartupGenomeCat:()=>{tail=true;return false;}};
  const api=createNativeGenomeStartup(actor,world);
  world.setPetStartupSpriteGene=(_a,g,i,k)=>{if(tail)calls.push(['sprite',i,k]);api.setSpriteGene(g,i,k);};
  world.setPetStartupBehaviorGene=(_a,g,i,k)=>{if(tail)calls.push(['behavior',i,k]);api.setBehaviorGene(g,i,k);};
  const genome=api.construct(world.allocateNativePetConstruction(24));
  const gene=(half,index)=>nativeGenomeValues(heap.pointerWords(genome[half?'fieldc':'field0'])[0].field4)[index];
  const run=()=>createNativeBreedGenome(breed,world).create(actor,genome);
  return {heap,world,actor,genome,gene,run,calls,draws:()=>draws};
}
test('Alley override replaces both masks and consumes its inclusive8..24 draw after explicit trait overrides',()=>{
  const f=fixture('Alley Cat.cat');f.run();
  for(const half of [0,1]) {
    assert.equal(f.gene(half,7).field4,4);assert.equal(f.gene(half,37).field4,256);
    assert.equal(f.gene(half,7).flag12,1);assert.equal(f.gene(half,7).field8,0);
  }
  assert.deepEqual(f.calls.slice(-3),[['sprite',28,0],['sprite',32,3],['sprite',33,1]]);
});
test('copied masks preserve source bits and variation instead of replacing the allele',()=>{
  const f=fixture('B+W Shorthair.cat');
  const cat=f.world.isPetStartupGenomeCat;f.world.isPetStartupGenomeCat=()=>{
    const result=cat();for(const half of [0,1]){f.gene(half,7).field4=2;f.gene(half,7).field8=91+half;}return result;};
  f.run();for(const half of [0,1]){assert.equal(f.gene(half,7).field4,2|(1<<14)|(1<<10));assert.equal(f.gene(half,7).field8,91+half);}
});
test('Calico chance-selected level precedes optional scalar and bitset color tails',()=>{
  const f=fixture('Calico.cat',[true,true,true,true]);f.run();
  assert.deepEqual(f.calls.filter(x=>x[0]==='chance'),[['chance',25],['chance',10],['chance',50],['chance',90]]);
  assert.ok(f.calls.some(x=>x[0]==='behavior'&&x[1]===16&&x[2]===5));
  for(const half of [0,1]){assert.equal(f.gene(half,40).field4,5);assert.equal(f.gene(half,40).field8,0);assert.equal(f.gene(half,39).field4,2);}
  const skipped=fixture('Calico.cat',[false,false]);skipped.run();assert.deepEqual(skipped.calls.filter(x=>x[0]==='chance'),[['chance',25],['chance',10]]);assert.equal(skipped.gene(0,40).field4,100);
});
test('Poodle preserves four distinct color-selection paths and subsequent forced masks',()=>{
  for(const [chances,value,state] of [[[true,true],5,1],[[true,false],10,1],[[false,true],5,3],[[false,false],15,2]]) {
    const f=fixture('Poodle.dog',chances);f.run();
    for(const half of [0,1]){assert.equal(f.gene(half,40).field4,value);assert.equal(f.gene(half,39).field4,1<<state);assert.equal(f.gene(half,6).field4,128);assert.equal(f.gene(half,7).field4,1);}
    assert.deepEqual(f.calls.filter(x=>x[0]==='chance'),[['chance',70],['chance',50]]);
    assert.equal(f.calls.findIndex(x=>x[0]==='sprite'),12); //10behavior calls,2chance calls
  }
});
test('Tabby retains the gene virtual across its chance callback',()=>{
  const f=fixture('Tabby.cat'),prior=f.world.percentChance;
  f.world.percentChance=(actor,p)=>{const result=prior(actor,p);if(p===50&&f.calls.some(x=>x[0]==='behavior'))f.world.setPetStartupBehaviorGene=()=>{throw Error('replacement');};return result;};
  f.run();assert.deepEqual(f.calls.at(-1),['behavior',16,0]);
});


test('Persian and Siamese preserve their distinct20/90 percent color gates',()=>{
  for(const [name,gate] of [['Persian.cat',20],['Siamese.cat',90]]) {
    const f=fixture(name,[false]);f.run();assert.deepEqual(f.calls.filter(x=>x[0]==='chance'),[['chance',gate]]);
    assert.equal(f.gene(0,40).field4,100);
  }
});

test('Mostly Flealess rolls both Messiness alleles at High and leaves the original and other genes alone',()=>{
 const variant=adoptionVariants.find(v=>v.command===0xef02);
 for(const expected of [80,89,100]){
  const f=fixture('Alley Cat.cat'),original=fixture('Alley Cat.cat');
  f.world.nextRandom=()=>4*(expected-80);
  withAdoptionVariant(f.actor,variant,f.run);original.run();
  assert.deepEqual(f.calls,original.calls.map(([kind,i,k])=>[kind,i,kind==='behavior'&&i===11?3:k]));
  const messiness=(g,h)=>nativeGenomeValues(g.heap.pointerWords(g.genome[h?'fieldc':'field0'])[1].field4)[11].field4;
  for(const h of [0,1]){assert.equal(messiness(f,h),expected);assert.equal(messiness(original,h),100);}
 }
});
