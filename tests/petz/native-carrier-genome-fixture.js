import assert from 'node:assert/strict';
import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import {NATIVE_AFFINITY_CARRIER_GENES,NATIVE_AFFINITY_MIXED_LOOKS_GENES} from '../../web/petz/native-affinity-rules.js';
import {nativeAffinityLooksColours} from '../../web/petz/native-affinity-looks.js';

// A litter of two kinds (Behavior Options > Affinity Goals, native-pet-mating.js carrierLine) against its parents, for
// the mating tests and Tools > Breed's alike.

// A genome's alleles (PetzInfo +5bb88, or a pregnant pet's litter at +5bb90): [side: the mother's gamete, the
// father's][chromosome][gene] as {value, variation, bits}, the allele's value (+4), its variation (+8) and whether it is
// a set of bits (+12). The genome record holds each side's chromosome vector at +0 and +c; a chromosome its alleles, 20
// bytes each, at +4 and their count at +8.
export function nativeGenomeAlleles(heap,genome){
 const at=(p,o)=>heap.readPointer(p,o),count=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 return [0,12].map(side=>[0,1,2].map(k=>{const chromosome=at(at(genome,side),k*4),values=nativeGenomeValues(at(chromosome,4));return Array.from({length:count(chromosome,8)},(_,i)=>({value:values[i].field4,variation:values[i].field8,bits:values[i].flag12!==0}));}));
}
// The look an allele keeps (native-affinity-looks.js), or null.
export const nativeAlleleLook=({value,variation,bits})=>nativeAffinityLooksColours({field4:value,field8:variation,flag12:bits?1:0});
const MIXED_BREED_GENES=NATIVE_AFFINITY_MIXED_LOOKS_GENES.find(([kind])=>kind===2)[1];
// The LnZ genes the look of each child may change in the litter's genome, on the mother's side only: the offspring
// look 4c7a30 recombines chromosome 2 for every child, and its mutation (native-lnz-appearance-inheritance.js mutate),
// 10 in 100 for each of these genes, writes a value of the gene's range (native-lnz-appearance-selection.js fixedRange)
// into the maternal chromosome 2 the litter keeps, so the children born of it have it. 12 is the eye colour, 13 the
// eyelid colour (a palette choice of 0 to 17); the original does the same for every litter, of one kind or two.
export const NATIVE_LITTER_MUTATED_GENES=Object.freeze(new Map([[12,[0,92]],[13,[0,17]],[14,[0,9]],[15,[0,9]],[16,[0,9]],[17,[0,9]],[19,[0,100]],[20,[0,100]]]));
const carried=(k,i,mixed,parts)=>k===2&&!parts&&(!mixed||MIXED_BREED_GENES.includes(i))||NATIVE_AFFINITY_CARRIER_GENES.some(([kind,genes])=>kind===k&&genes.includes(i));
// kid: a child's or a litter's alleles; mother, the parent who carried it; father, the other. Its mother's side is hers,
// but for the genes the look may mutate, which are within their range. On its father's side chromosomes 0 and 1 are
// his but for the genes she gives (NATIVE_AFFINITY_CARRIER_GENES), and chromosome 2 (the LnZ genes) is hers; with
// mixed looks (mixed) only its genes that choose a breed are hers, the values his, and its gene 0 his or the look of
// him the litter keeps; with part mixing too (parts: a dog and a pig) the whole chromosome 2 is his, breeds, values and
// gene 0. A gamete takes each gene from one of its parent's two sides, so each value is one of that
// parent's two at that gene. No value is invalid for the kid's kind: in chromosomes 0 and 1 a value that is no set of
// bits is -1 (none) or 0 to 100, and a kid of the dog kind (dog: a dog or a pig, species value 1) never has bit 6 of
// sprite gene 38, which only the cat kind's start gives. Returns how many genes tell the parents apart (their two
// values share none), by kind of gene; some of chromosome 2 must (their breeds differ) and some of chromosomes 0 and 1
// the father gives.
export function assertCarrierLitterGenome(kid,mother,father,{dog,mixed=false,parts=false}){
 const from=(parent,k,i)=>new Set([parent[0][k][i].value,parent[1][k][i].value]),told={lnz:0,carrier:0,father:0};
 for(let k=0;k<3;k++)for(let i=0;i<kid[0][k].length;i++){
  const own=kid[0][k][i].value,range=k===2?NATIVE_LITTER_MUTATED_GENES.get(i):undefined,hers=carried(k,i,mixed,parts);
  assert.ok(from(mother,k,i).has(own)||range!==undefined&&own>=range[0]&&own<=range[1],`the mother's side, chromosome ${k}, gene ${i}: ${own}`);
  assert.ok(from(hers?mother:father,k,i).has(kid[1][k][i].value)||mixed&&!parts&&k===2&&i===0&&nativeAlleleLook(kid[1][k][i])!==null,`the father's side, chromosome ${k}, gene ${i}, from ${hers?'the mother':'the father'}`);
  if(k<2)for(const side of [0,1]){const {value,bits}=kid[side][k][i];if(!bits)assert.ok(value===-1||value>=0&&value<=100,`side ${side}, chromosome ${k}, gene ${i}: ${value}`);}
  if([...from(mother,k,i)].every(value=>!from(father,k,i).has(value)))told[k===2?'lnz':hers?'carrier':'father']++;
 }
 if(dog)for(const side of [0,1]){const {value}=kid[side][0][38];assert.ok(value===-1||(value&(1<<6))===0,'a kid of the dog kind has no bit 6 of sprite gene 38: '+value);}
 assert.ok(told.lnz>0&&told.father>0,'genes that tell the parents apart: '+JSON.stringify(told));return told;
}
