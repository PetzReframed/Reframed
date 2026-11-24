import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeLnzMate} from '../../web/petz/native-lnz-mate.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeLnzConstruction} from '../../web/petz/native-lnz-construction.js';
import {createNativeLnzDestruction} from '../../web/petz/native-lnz-destruction.js';
import {createNativeLnzCopy} from '../../web/petz/native-lnz-copy.js';
import {createNativePhenotypeConstruction} from '../../web/petz/native-phenotype-construction.js';
import {createNativePhenotypeAncestors} from '../../web/petz/native-phenotype-ancestors.js';
import {createNativeLnzAppearanceSelection} from '../../web/petz/native-lnz-appearance-selection.js';

// Selected single-original-ancestor appearance composition. This is not a
// pregnancy, crossbreed, or natural-birth acceptance test. Automatic-byte and
// shared-CRT reseeding/timer host services are supplied; every virtual is real.
test('original male cat single-ancestor DoLnzMate composes independent adult and kitten appearance',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor})=>{
 const providers=['LnzMate','LnzAppearanceSelection','LnzAppearanceRawLoad','PhenotypeBallAppearance','PhenotypeBaseOffset','PhenotypeClothingAdjustment','PhenotypeColorArea','PhenotypeCopyBall','PhenotypeFurMark','PhenotypeCopyLinez','PhenotypeExtraOffset','PhenotypeKitten','PhenotypeMixFur','PhenotypeMixGeometry','PhenotypeMixPaint','PhenotypeMixReset','PhenotypeMixSpot','PhenotypeMixTongue','PhenotypeMixTraits','PhenotypeMixWhiskers','PhenotypeTextureLookup'];
 for(const name of providers){const key=`getNative${name}StackBytes`;if(world[key]===undefined)world[key]=n=>new Uint8Array(n).fill(0xa5);}
 if(world.srand===undefined)world.srand=seed=>world.seedNativeLnzSectionRandom(seed);
 if(world.timeGetTime===undefined)world.timeGetTime=()=>Math.trunc(performance.now())>>>0;
 const before=heap.diagnostics(),stackBefore=heap.stackDiagnostics(),aggregate=actor.execution.field4b64.field1414,source=aggregate.field1e274,sourceBytes=heap.bytes(source,0,0x1e274).slice(),sourceLibrary=source.field8b8;
 const rows=createNativeLnzAppearanceSelection(world),ancestors=createNativePhenotypeAncestors(world),construction=createNativeLnzConstruction(world),destruction=createNativeLnzDestruction(world);
 const selectorRaw=world.allocateNativePetConstruction(120),selector=createNativePhenotypeConstruction(world).construct(selectorRaw),list=selector.field70;
 const old=list.field10;list.field18=1;list.field10=world.allocateNativePetConstruction(0x1e274);rows.constructRows(list.field10,0,1);list.field14=1;if(old!==null&&old!==0)world.freeNativePetConstruction(old);
 createNativeLnzCopy(world).copy(rows.lnz(list.field10,0),source,1);
 for(let index=1;index<=24;index++){const min={field0:0},max={field0:0},initial={field0:0};rows.getRange(selector,index,min,max,initial);selector[`field${(index*4).toString(16)}`]=initial.field0;}
 selector.field74=aggregate.field5a75c;
 const adultRaw=world.allocateNativePetConstruction(0x1e274),kittenRaw=world.allocateNativePetConstruction(0x1e274),adult=createNativeLnzStorage(heap,adultRaw),kitten=createNativeLnzStorage(heap,kittenRaw);
 construction.construct(adult,null);construction.construct(kitten,null);
 createNativeLnzMate(world).mix(adult,kitten,selector,actor.execution.field3080);
 for(const output of[adult,kitten]){
  const balls=output.field8+output.fieldc,textures=output.field8cc;
  assert.ok(output.field8>0);assert.ok(output.fieldc>=0);assert.ok(balls<=512);
  assert.ok(output.field8b8);assert.notEqual(output.field8b8,sourceLibrary);assert.notEqual(output.field8b8,rows.lnz(list.field10,0).field8b8);
  assert.ok(textures.field4>0);assert.ok(textures.field8>=textures.field4);
  assert.notEqual(heap.token(textures.field0),heap.token(source.field8cc.field0));
  for(let ball=0;ball<balls;ball++){const index=output.field8dc[ball].field0;assert.ok(index===-1||(index>=0&&index<textures.field4),`ball ${ball} texture ${index}/${textures.field4}`);}
 }
 assert.notEqual(adult.field8b8,kitten.field8b8);
 assert.notEqual(heap.token(adult.field8cc.field0),heap.token(kitten.field8cc.field0));
 context.diagnostic(`Single original ancestor: adult ${adult.field8}+${adult.fieldc} balls, kitten ${kitten.field8}+${kitten.fieldc}; real default appearance pipeline`);
 destruction.destroy(kitten);world.freeNativePetConstruction(kittenRaw);destruction.destroy(adult);world.freeNativePetConstruction(adultRaw);ancestors.destroyReference(selector.field64);world.freeNativePetConstruction(selectorRaw);
 assert.deepEqual(heap.bytes(source,0,0x1e274),sourceBytes);assert.equal(source.field8b8,sourceLibrary);assert.deepEqual(heap.diagnostics(),before);assert.deepEqual(heap.stackDiagnostics(),stackBefore);
}}));

