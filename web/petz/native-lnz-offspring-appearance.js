import {beginNativeEyePairSelection,endNativeEyePairSelection,applyNativeEyePairInheritance} from './native-eye-pair-inheritance.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativeLnzMate} from './native-lnz-mate.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePhenotypeAncestors,NATIVE_PHENOTYPE_REFERENCE_TABLE} from './native-phenotype-ancestors.js';
import {createNativeLnzAppearanceDescriptor} from './native-lnz-appearance-descriptor.js';
import {createNativePetLnzLibraries} from './native-pet-lnz-libraries.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeLnzAppearanceSelection} from './native-lnz-appearance-selection.js';
import {createNativePhenotypeMixHelpers} from './native-phenotype-mix-helpers.js';
import {createNativePhenotypeSpotOperations} from './native-phenotype-spot-operations.js';
import {createNativeLnzFurLifecycle} from './native-lnz-fur-lifecycle.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
import {randomSample} from './goal-selection.js';
import {nativePigBunnyBreed,nativeSamePigBunnyBreed} from './native-pigs-bunnies.js';
import {nativeBehaviorSpecies} from './native-behavior-options.js';
import {NATIVE_BUNNY_COAT_AREAS,nativeBunnyKitWhole} from './native-bunny-coats.js';
import {nativeAffinityMixedLooksOn,nativeAffinityPartMixing} from './native-affinity-rules.js';
import {createNativeAffinityLooks,nativeAffinityLooksPart} from './native-affinity-looks.js';
// A piglet's coat and spots (port switch, native-pigs-bunnies.js; pigs cannot breed in the original).
// MixTraits 4899c0 builds a piglet from its ancestors' PG.lnz rows like any puppy, but a coat reaches the offspring
// only through [Fur Color Areas] and [Fur Markings], which PG.lnz does not have: MixFurColors 488a60 recolours every
// grouped ball by coat colour gene 14 (white for a pig: its pink, 70..79, is none of the ten hues a gene holds),
// CopyBall 486dd0 and SetBallTextureAndColor 488470 replace a ball's colour group by a fur area and an added ball's
// colour and texture by its parent ball's, MixFur 488670 turns line edge colours into 244, eyelid gene 13 holds
// only its eighteen listed colours, and paint balls arrive only through marking groups and DoMixSpot 488f50, which
// both need the fur record. Those parts are taken here from the same ancestors the routine drew:
// - colour, colour group and added-ball texture of every grouped ball, line edge colours and the eyelid colour from
//   the Coat ancestor (trait 10), whose textures and base ball colours the routine already takes;
// - the paint balls without a colour group (nostrils, mouth) from the Coat ancestor;
// - the paint balls with one (the spots) from the Marking ancestors (traits 21 and 22, once each as MixSpot 488d70
//   does), shuffled under the litter seed and kept by the spot factor (trait 20) as DoMixSpot keeps unmarked paint.
// The piglet keeps no fur record, as no pig has one.
// receiver: the XSex LnZ MixTraits has just finished (selector copy +1ebfc, added-ball sources +1ec74, line sources +1ec80).
function pigCoat(world,receiver){
 const rows=createNativeLnzAppearanceSelection(world),helpers=createNativePhenotypeMixHelpers(world),op=createNativePhenotypeSpotOperations(world);
 const h=nativeRuntimeMemoryFor(receiver),selector=receiver.field1ebfc,list=selector.field70.field10,coat=rows.lnz(list,selector.field28),base=receiver.field8,added=receiver.fieldc,word=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 // Receiver added ball j is source added ball from(j) (CopyBall); the first ten are InitFromBase's utility balls.
 const triples=receiver.field1ec74.field0,from=j=>j<10?j:word(triples,j*12+4);
 function target(source,ball){const first=source.field8;if(ball<first)return ball;for(let j=0;j<added;j++)if(from(j)===ball-first)return base+j;return-1;}
 for(let i=0;i<base;i++){const group=coat.fieldf7d4[i];if(group>=0){receiver.fieldd7d4[i]=coat.fielddfd4[i];receiver.fieldf7d4[i]=group;}}
 for(let j=10;j<added;j++){const k=from(j),own=receiver.field15110,theirs=coat.field15110;if(k>=coat.fieldc||theirs[k*14+7]<0)continue;const out=receiver.field8dc[base+j];helpers.invoke(receiver,receiver.field0,0x4c,out,coat.field8+k,coat);own[j*14+4]=theirs[k*14+4];own[j*14+7]=theirs[k*14+7];own[j*14+12]=out.field0;}
 const lines=receiver.field1ec80.field0;for(let i=0;i<receiver.field37cc;i++){const k=word(lines,i*8+4);if(k<coat.field37cc){receiver.field37d4[i*10+6]=coat.field37d4[k*10+6];receiver.field37d4[i*10+7]=coat.field37d4[k*10+7];}}
 receiver.field35c0=coat.field35c0;receiver.field35c4=coat.field35c4;receiver.field35c8=coat.field35c8;
 // 144-byte paint rows of a source, [ball, row]: +48 is the row's colour group.
 function paints(source,grouped){const out=[],count=source.field8+source.fieldc;for(let ball=0;ball<count;ball++){const v=source.field8dc[ball].field8;for(let i=0;i<v.field4;i++){const p=h.bytes(v.field0,i*144,144);if((word(p,0x48)>=0)===grouped)out.push([ball,p]);}}return out;}
 // AddPaintBall 488e30 keeps the row's own group and colour; a spot both Marking ancestors carry is added once.
 function add(source,[ball,paint]){const index=target(source,ball);if(index<0)return;const v=receiver.field8dc[index].field8;for(let i=0;i<v.field4;i++)if(h.bytes(v.field0,i*144,0x34).every((b,n)=>b===paint[n]))return;helpers.invoke(receiver,receiver.field0,0x60,index,paint,word(paint,0x48),source,0,-1);}
 for(const paint of paints(coat,false))add(coat,paint);
 for(const index of selector.field58===selector.field54?[selector.field54]:[selector.field54,selector.field58]){
  const source=rows.lnz(list,index),spots=paints(source,true),count=spots.length;op.call('srand',selector.field74>>>0);
  for(let i=0;i<count;i++){const other=(randomSample(()=>op.call('nextRandom'))>>2)%count;if(i!==other)[spots[i],spots[other]]=[spots[other],spots[i]];}
  for(let at=Math.trunc(count*selector.field50/100)-1;at>=0;at--)add(source,spots[at]);op.reseed();
 }
 const fur=receiver.field3214;if(fur!==null&&fur!==0){createNativeLnzFurLifecycle(world).destroy(nativeLnzFurAllocationView(fur,'fur'));op.call('freeNativePetConstruction',nativeLnzFurAllocationOwner(fur));receiver.field3214=null;}
 helpers.setValid(receiver);
}
// Behavior Options > Affinity Goals' part mixing of a dog and a pig (port addition, native-affinity-rules.js): the
// rows MixTraits 4899c0 took for a young's parts are a dog's or the Pig's, and pigCoat's parts follow the parts that are
// the Pig's. pig(trait): whether the row of that trait (3 ears, 4 head, 6 feet, 7 legs, 8 tail, 9 body, 10 the coat, 21
// and 22 the markings) is the Pig's. For each part (ears, head, feet, legs, tail, body), the trait whose row gives its
// grouped balls their colour, colour group and texture, or null for what MixTraits gave them. With the Pig's coat,
// which MixFur 488670 cannot give (as for a piglet), a pig part takes the coat's and any other part its own row's; with
// a dog's coat a pig part takes its own row's (its hooves, its pink). Also the head's trait when the head is the Pig's,
// whose nostrils and mouth come with it, and the marking traits whose spots are the Pig's.
export const NATIVE_PIG_PART_TRAITS=Object.freeze([3,4,6,7,8,9]);
export function nativePigPartSources(pig){
 const coat=pig(10);
 return{coat,parts:NATIVE_PIG_PART_TRAITS.map(trait=>pig(trait)?(coat?10:trait):coat?trait:null),nostrils:pig(4)?4:null,spots:[21,22].filter(trait=>pig(trait))};
}
// A row of a descriptor's selector is the Pig's when it was read from the Pig's folder (\PtzFiles\Dog\Pg\, its adult
// Pg.lnz and young pgbaby.lnz; native-lnz-appearance-descriptor.js, native-phenotype-kitten.js).
function pigRow(h,lnz){const b=h.bytes(lnz.field8b0),end=b.indexOf(0);return/\\pg\\[^\\]+$/i.test(String.fromCharCode(...b.subarray(0,end<0?b.length:end)));}
// The finish of a young of such a litter (receiver: as pigCoat's). A selection all of the Pig's rows is a piglet's
// (pigCoat), and one without any keeps what MixTraits made. Otherwise, part by part as nativePigPartSources says:
// - each grouped base ball of a part (by the original's body categories, the eye balls +8a8 and +8ac aside) takes the
//   colour, colour group and texture of the same ball of its source row, and an added ball on it its colour and
//   texture, as CopyBall 486dd0 gives an added ball its parent's;
// - with the Pig's coat, the line edge colours from the coat as pigCoat takes them; with the Pig's head, the eyelid
//   colour from the head's source and the paint balls without a colour group (nostrils, mouth) on the head's base balls
//   from the head's row;
// - the spots of each marking row of the Pig's, as pigCoat adds them;
// - a piglet with the Pig's coat keeps no fur record, as no pig has one.
function pigParts(world,receiver,piglet){
 const rows=createNativeLnzAppearanceSelection(world),helpers=createNativePhenotypeMixHelpers(world),op=createNativePhenotypeSpotOperations(world);
 const h=nativeRuntimeMemoryFor(receiver),selector=receiver.field1ebfc,list=selector.field70.field10,base=receiver.field8,added=receiver.fieldc,word=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const index=trait=>selector['field'+(trait*4).toString(16)],row=trait=>rows.lnz(list,index(trait)),pig=trait=>pigRow(h,row(trait)),every=[3,4,5,6,7,8,9,10,11,21,22];
 if(every.every(pig)){pigCoat(world,receiver);return;}
 if(!every.some(pig))return;
 const plan=nativePigPartSources(pig),eyes=[receiver.field8a8,receiver.field8ac],set=new Set();
 plan.parts.forEach((trait,part)=>{if(trait===null)return;const source=row(trait);for(let i=0;i<base;i++){if(nativeAffinityLooksPart('dog',i)!==part||eyes.includes(i))continue;const group=source.fieldf7d4[i];if(group<0)continue;receiver.fieldd7d4[i]=source.fielddfd4[i];receiver.fieldf7d4[i]=group;helpers.invoke(receiver,receiver.field0,0x4c,receiver.field8dc[i],i,source);set.add(i);}});
 // An added ball's base ball (+15110 rows of 14 DWORDs, the parent at 0), or -1.
 const attached=j=>{let ball=receiver.field15110[j*14];for(let n=0;ball>=base&&n<added;n++)ball=receiver.field15110[(ball-base)*14];return ball>=0&&ball<base?ball:-1;};
 for(let j=10;j<added;j++){const own=receiver.field15110,parent=attached(j);if(own[j*14+7]<0||!set.has(parent))continue;own[j*14+4]=receiver.fieldd7d4[parent];receiver.field8dc[base+j].field0=receiver.field8dc[parent].field0;own[j*14+12]=receiver.field8dc[parent].field0;}
 if(plan.coat){const coat=row(10),lines=receiver.field1ec80.field0;for(let i=0;i<receiver.field37cc;i++){const k=word(lines,i*8+4);if(k<coat.field37cc){receiver.field37d4[i*10+6]=coat.field37d4[k*10+6];receiver.field37d4[i*10+7]=coat.field37d4[k*10+7];}}}
 // 144-byte paint rows of a source, [ball, row]: +48 is the row's colour group. AddPaintBall 488e30 keeps the row's own
 // group and colour; a row the ball already has is not added again.
 function paints(source,grouped){const out=[],count=source.field8+source.fieldc;for(let ball=0;ball<count;ball++){const v=source.field8dc[ball].field8;for(let i=0;i<v.field4;i++){const p=h.bytes(v.field0,i*144,144);if((word(p,0x48)>=0)===grouped)out.push([ball,p]);}}return out;}
 function add(ball,paint,source){const v=receiver.field8dc[ball].field8;for(let i=0;i<v.field4;i++)if(h.bytes(v.field0,i*144,0x34).every((b,n)=>b===paint[n]))return;helpers.invoke(receiver,receiver.field0,0x60,ball,paint,word(paint,0x48),source,0,-1);}
 if(plan.nostrils!==null){const head=row(plan.parts[1]),own=row(plan.nostrils);receiver.field35c0=head.field35c0;receiver.field35c4=head.field35c4;receiver.field35c8=head.field35c8;for(const [ball,paint] of paints(own,false))if(ball<base&&nativeAffinityLooksPart('dog',ball)===1)add(ball,paint,own);}
 // Each Pig's marking row once (as MixSpot 488d70 does), its spots shuffled under the litter seed and kept by the spot
 // factor (trait 20), on the base balls they are on, as pigCoat adds a piglet's.
 for(const at of [...new Set(plan.spots.map(index))]){
  const source=rows.lnz(list,at),spots=paints(source,true).filter(([ball])=>ball<base),count=spots.length;op.call('srand',selector.field74>>>0);
  for(let i=0;i<count;i++){const other=(randomSample(()=>op.call('nextRandom'))>>2)%count;if(i!==other)[spots[i],spots[other]]=[spots[other],spots[i]];}
  for(let n=Math.trunc(count*selector.field50/100)-1;n>=0;n--)add(spots[n][0],spots[n][1],source);op.reseed();
 }
 const fur=receiver.field3214;if(piglet&&plan.coat&&fur!==null&&fur!==0){createNativeLnzFurLifecycle(world).destroy(nativeLnzFurAllocationView(fur,'fur'));op.call('freeNativePetConstruction',nativeLnzFurAllocationOwner(fur));receiver.field3214=null;}
 helpers.setValid(receiver);
}
// A baby bunny's coat (port switch, native-pigs-bunnies.js; bunnies cannot breed in the original;
// native-bunny-coats.js). MixTraits 4899c0 takes every ball's texture and colour from the one Coat ancestor
// (trait 10) and, in MixFur 488670, gives each grouped ball the colour of its fur area's base ball: BN.lnz has one
// area, so a kit comes out as one ancestor's body colour all over and a pattern is lost. Here the coat is laid on
// again, area by area (NATIVE_BUNNY_COAT_AREAS: ears, head with the eyes, feet, legs, tail, body), from ancestors
// the routine itself drew:
// - half the kits (nativeBunnyKitWhole of the kit's own seed, selector +74): every area from the Coat ancestor, so
//   the kit has that ancestor's whole coat, pattern included;
// - the other half: each area from the ancestor of that part of the body (traits 3, 4, 6, 7, 8, 9), which
//   recombine 4c7f30 took from the mother's or the father's line, each on its own.
// An area's coat is its balls' colour, outline colour, colour group and texture, the same of its added balls, the
// paint balls on them (in place of what MixTraits left there) and, with the head, the eyelid colour. An ancestor
// is the breed file read with a gene's seed: a coat code's coat, or an old seed's white, albino, brown or pink look.
// No value is taken from the game's random stream. receiver: as pigCoat's.
function bunnyCoat(world,receiver){
 const rows=createNativeLnzAppearanceSelection(world),helpers=createNativePhenotypeMixHelpers(world);
 const h=nativeRuntimeMemoryFor(receiver),selector=receiver.field1ebfc,list=selector.field70.field10,base=receiver.field8,added=receiver.fieldc,word=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 // The bunny's own 67 balls and 27 added balls (BN.lnz), as the areas' ball numbers mean them.
 if(base!==67||added!==27)return;
 const coat=rows.lnz(list,selector.field28),whole=nativeBunnyKitWhole(selector.field74);
 // Receiver added ball j is source added ball from(j) (CopyBall 486dd0); the first ten are InitFromBase's utility balls.
 const triples=receiver.field1ec74.field0,from=j=>j<10?j:word(triples,j*12+4);
 // The source's paint balls of one ball in place of the receiver's (144-byte rows; AddPaintBall 488e30 keeps a row's own colour and group).
 function paint(target,source,ball){const own=receiver.field8dc[target].field8,theirs=source.field8dc[ball].field8;own.field4=0;for(let i=0;i<theirs.field4;i++){const row=h.bytes(theirs.field0,i*144,144);helpers.invoke(receiver,receiver.field0,0x60,target,row,word(row,0x48),source,0,-1);}}
 for(const area of NATIVE_BUNNY_COAT_AREAS){
  const source=whole?coat:rows.lnz(list,selector['field'+(area.trait*4).toString(16)]);
  if(source.field8!==67||source.fieldc!==27)continue;
  for(const i of area.balls){receiver.fieldd7d4[i]=source.fielddfd4[i];receiver.fielde7d4[i]=source.fielde7d4[i];receiver.fieldf7d4[i]=source.fieldf7d4[i];helpers.invoke(receiver,receiver.field0,0x4c,receiver.field8dc[i],i,source);paint(i,source,i);}
  for(let j=10;j<added;j++){const k=from(j);if(!area.added.includes(k))continue;const own=receiver.field15110,theirs=source.field15110,out=receiver.field8dc[base+j];helpers.invoke(receiver,receiver.field0,0x4c,out,67+k,source);own[j*14+4]=theirs[k*14+4];own[j*14+7]=theirs[k*14+7];own[j*14+12]=out.field0;paint(base+j,source,67+k);}
  if(area.eyelid){receiver.field35c0=source.field35c0;receiver.field35c4=source.field35c4;receiver.field35c8=source.field35c8;}
 }
 // The line edge colours as authored (MixFur 488670 recomputes them from ball colours), from the Coat ancestor: every bunny LnZ has the same lines.
 const lines=receiver.field1ec80.field0;for(let i=0;i<receiver.field37cc;i++){const k=word(lines,i*8+4);if(k<coat.field37cc){receiver.field37d4[i*10+6]=coat.field37d4[k*10+6];receiver.field37d4[i*10+7]=coat.field37d4[k*10+7];}}
 helpers.setValid(receiver);
}
// A foal's coat finish (port addition, Horsez/.horse): preserves authored base/added-ball colors, textures,
// line edge colors, eyelids, and paint markings (blaze, star, socks) from the drawn Coat ancestor without
// letting cat MixFur overwrite them. Consumes zero shared game RNG.
function horseCoat(world,receiver){
 const rows=createNativeLnzAppearanceSelection(world),helpers=createNativePhenotypeMixHelpers(world),op=createNativePhenotypeSpotOperations(world);
 const h=nativeRuntimeMemoryFor(receiver),selector=receiver.field1ebfc,list=selector.field70.field10,coat=rows.lnz(list,selector.field28),base=receiver.field8,added=receiver.fieldc,word=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const triples=receiver.field1ec74.field0,from=j=>j<10?j:word(triples,j*12+4);
 function target(source,ball){const first=source.field8;if(ball<first)return ball;for(let j=0;j<added;j++)if(from(j)===ball-first)return base+j;return -1;}
 for(let i=0;i<base;i++){const group=coat.fieldf7d4[i];if(group>=0){receiver.fieldd7d4[i]=coat.fielddfd4[i];receiver.fielde7d4[i]=coat.fielde7d4[i];receiver.fieldf7d4[i]=group;helpers.invoke(receiver,receiver.field0,0x4c,receiver.field8dc[i],i,coat);}}
 for(let j=10;j<added;j++){const k=from(j),own=receiver.field15110,theirs=coat.field15110;if(k>=coat.fieldc)continue;const out=receiver.field8dc[base+j];helpers.invoke(receiver,receiver.field0,0x4c,out,coat.field8+k,coat);own[j*14+4]=theirs[k*14+4];own[j*14+7]=theirs[k*14+7];own[j*14+12]=out.field0;}
 const lines=receiver.field1ec80.field0;for(let i=0;i<receiver.field37cc;i++){const k=word(lines,i*8+4);if(k<coat.field37cc){receiver.field37d4[i*10+6]=coat.field37d4[k*10+6];receiver.field37d4[i*10+7]=coat.field37d4[k*10+7];}}
 receiver.field35c0=coat.field35c0;receiver.field35c4=coat.field35c4;receiver.field35c8=coat.field35c8;
 for(let ball=0;ball<coat.field8+coat.fieldc;ball++){const v=coat.field8dc[ball].field8;for(let i=0;i<v.field4;i++){const paint=h.bytes(v.field0,i*144,144),index=target(coat,ball);if(index<0)continue;const dest=receiver.field8dc[index].field8;let dup=false;for(let q=0;q<dest.field4;q++)if(h.bytes(dest.field0,q*144,0x34).every((b,n)=>b===paint[n])){dup=true;break;}if(!dup)helpers.invoke(receiver,receiver.field0,0x60,index,paint,word(paint,0x48),coat,0,-1);}}
 const fur=receiver.field3214;if(fur!==null&&fur!==0){createNativeLnzFurLifecycle(world).destroy(nativeLnzFurAllocationView(fur,'fur'));op.call('freeNativePetConstruction',nativeLnzFurAllocationOwner(fur));receiver.field3214=null;}
 helpers.setValid(receiver);
}
// Complete4c7a30..4c7c9a with the recovered DoLnzMate coordinator.
// The default XSexMixTraits coordinator and its recovered children are composed here.
export function createNativeLnzOffspringAppearance(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native offspring appearance requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native offspring appearance requires synchronous ${n}.`);return r;},nil=p=>p===null||p===0,native=e=>Number.isInteger(e?.nativeCode),ancestors=createNativePhenotypeAncestors(world),links=createNativeReferenceLink(world),known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function owner(a,t,s,...args){if(world.invokeNativeOffspringAppearanceVirtual!==undefined)return call('invokeNativeOffspringAppearanceVirtual',a,t,s,...args);if(known(t)){if(s===0x494)return;if(s===0x498)return 0;if(s===0x188)return a.execution.field3692&65535;}return call('invokeUnknownNativeOffspringAppearanceVirtual',a,t,s,...args);}
 function generate(aggregate,mother,father,outPure,outName){if(aggregate instanceof Uint8Array)aggregate=createNativeLnzObjectConstruction(world).view(aggregate);const h=nativeRuntimeMemoryFor(aggregate);if(!h)throw Error('Native offspring appearance requires shared aggregate.');const bytes=call('getNativeLnzOffspringAppearanceStackBytes',140);if(!(bytes instanceof Uint8Array)||bytes.length!==140)throw Error('Native offspring appearance requires exact automatic/argument bytes.');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw);for(const o of[0,108,112,116,124,128,132,136])v.pointers.add(o);const slot=v.record(0,4),selector=v.record(4,120),ref=v.record(104,16);h.writePointer(raw,124,mother);h.writePointer(raw,128,father);h.writePointer(raw,132,outPure);h.writePointer(raw,136,outName);let stage=-1,eyeSelection=null;
  try{ancestors.constructWeakReference(ref);ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;stage=0;selector.field74=1;const allocated=call('allocateNativePetConstruction',28),prepared=nil(allocated)?null:ancestors.prepareList(allocated);slot.field0=prepared;stage=1;const list=nil(prepared)?null:ancestors.constructList(prepared);stage=0;ancestors.assign(ref,list);stage=2;
   const random=call('nextRandom')|0,m=h.readPointer(raw,124),seed=((random>>2)+1)|0;aggregate.field5a75c=seed;selector.field74=seed;const info=m.execution.field4b64,firstGenome=info.field5bb90,secondGenome=info.field5bb90,first=h.readPointer(firstGenome.field0,8),second=h.readPointer(secondGenome.fieldc,8),name=h.readPointer(raw,136),body=aggregate.field5a760;
   eyeSelection=beginNativeEyePairSelection(selector);
   const other=h.readPointer(raw,128),parts=nativeBehaviorSpecies(m)!==nativeBehaviorSpecies(other)&&nativeAffinityPartMixing(world.nativeAffinityRules??null,m,other),kid=parts?{pig:nativeBehaviorSpecies(m)==='pigz'}:null; /*Affinity Goals' part mixing of a dog and a pig (native-affinity-rules.js): the young's own breed of its carrier's kind*/
   if(world.buildNativeLnzAppearanceDescriptor===undefined)createNativeLnzAppearanceDescriptor(world).build(body,selector,first,second,name,kid);else call('buildNativeLnzAppearanceDescriptor',body,selector,first,second,name,kid);
   const f=h.readPointer(raw,128);owner(m,m.execution.field0,0x494,aggregate,selector,f);owner(f,f.execution.field0,0x494,aggregate,selector,m);
   if(!(Number(owner(m,m.execution.field0,0x498,aggregate,selector,f))&255)&&!(Number(owner(f,f.execution.field0,0x498,aggregate,selector,m))&255)){const trait=m.execution.field3080,cross=nativeBehaviorSpecies(m)!==nativeBehaviorSpecies(f),pair=nativeSamePigBunnyBreed(world,m,f)||cross?nativePigBunnyBreed(world,m):null,horsePair=nativeBehaviorSpecies(m)==='horsez'&&!cross,coat=parts?function pigPartsFinish(receiver){pigParts(world,receiver,kid.pig);}:horsePair?function horseCoatFinish(receiver){horseCoat(world,receiver);}:pair==='Pig.dog'?function pigCoatFinish(receiver){pigCoat(world,receiver);}:pair==='Bunny.cat'?function bunnyCoatFinish(receiver){bunnyCoat(world,receiver);}:null; /*port switches (native-pigs-bunnies.js): a pig, bunny or horse litter; Affinity Goals' litter of two kinds (native-affinity-rules.js) follows its carrier, m, and with part mixing the parts that are the Pig's*/
    const mixed=nativeAffinityMixedLooksOn(world.nativeAffinityRules??null),looks=mixed?createNativeAffinityLooks(world).finish({seed,mother:m,father:f,fresh:cross&&!parts,maternal:first,paternal:second}):null,finish=looks===null?coat:coat===null?looks:function coatAndMixedLooksFinish(receiver){coat(receiver);looks(receiver);}; /*Affinity Goals' mixed looks (native-affinity-looks.js), after the coat pass: the other parent's for a litter of two kinds, and a look kept in the litter's genome*/
    if(world.doNativeLnzMate===undefined)createNativeLnzMate(world).mix(aggregate.field1e274,aggregate.field3c4e8,selector,trait,finish);else call('doNativeLnzMate',aggregate.field1e274,aggregate.field3c4e8,selector,trait,finish);applyNativeEyePairInheritance(world,eyeSelection,aggregate,m,cross&&!mixed?m:f);} /*a litter of two kinds: both eye genes are the carrier's, so its eyes come from the carrier; with mixed looks the father's side has his own eye gene, so his eyes come with it*/
   let pure=0;if(m.execution.field4b64.field5bbb4.flag30!==0&&f.execution.field4b64.field5bbb4.flag30!==0){const first=owner(m,m.execution.field0,0x188)&65535;pure=Number(first===(owner(f,f.execution.field0,0x188)&65535));}const output=h.readPointer(raw,132);if(output instanceof Uint8Array)output[0]=pure;else output.flag0=pure;const descriptors=aggregate.field5a760;if(world.prepareNativeOffspringLnzLibraries===undefined)createNativePetLnzLibraries(m,world).prepare(descriptors,0);else call('prepareNativeOffspringLnzLibraries',descriptors,0);
   ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;slot.field0=ref;const previous=ref.fieldc;stage=3;let next;
   if(!nil(previous)){next=ref.field4;if(next!==ref){previous.fieldc=(previous.fieldc-1)|0;next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;next=ref;}}ref.fieldc=null;if(previous.fieldc<=0){const table=previous.field0;if((table?.address??table)===0x5aaa58)ancestors.deleteList(previous,1);else call('invokeNativePhenotypeAncestorVirtual',previous,table,8,1);next=ref.field4;}}else next=ref.field4;
   if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}h.releaseStackStorage(raw);
  }catch(error){if(native(error)){if(stage===1)call('freeNativePetConstruction',slot.field0);if(stage===0||stage===1||stage===2)ancestors.destroyReference(ref);else if(stage===3)links.destroy(slot.field0,0);h.releaseStackStorage(raw);}throw error;}finally{endNativeEyePairSelection(eyeSelection);}
 }
 return{generate,owner};
}

