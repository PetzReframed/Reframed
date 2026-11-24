import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {editParentEyePairs,savedTextPair} from './native-browser-eye-pair-fixture.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeGenomeStartup} from '../../web/petz/native-genome-startup.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {TEST_PETS} from './test-pets.js';
const ansi=s=>Uint8Array.from([...s+'\0'].map(c=>c.charCodeAt(0)));
// The parents carry the names of the test cat pair, as the check's imported pets do.
const NAMES={male:TEST_PETS.maleCat.name,female:TEST_PETS.femaleCat.name};
test('saved eye observer reads actual indices and outline column, rejecting ambiguous text',()=>{
 const text='[Num Ballz]\n4\n[Eyes]\n0 1\n3 2\n[Ballz Info]\n24 25 0\n26 27 0\n28 120 0\n29 20 0\n';
 assert.deepEqual(savedTextPair(ansi(text)),{indices:[3,2],colors:[20,120]});
 for(const bad of[text+'[Outline Color Override]\n3 99\n',text.replace('3 2','3 9'),text+'[Eyes]\n0 1\n3 2\n'])assert.throws(()=>savedTextPair(ansi(bad)));
});
test('manual edit requires one explicit paused setup',()=>{
 assert.throws(()=>editParentEyePairs({debugOptions:{status:()=>({paused:false})}},{}),/Debug pause/);
 assert.throws(()=>editParentEyePairs({}, {__eyePairEdit:{}}),/only once/);
});
test('manual setup edits only intended parent bytes, retires text and preserves actual serialized genomes',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n)},alloc=world.allocateNativePetConstruction;
 Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);for(const n of['LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzClothingWriting','LnzFurWriting'])world['getNative'+n+'StackBytes']=n=>new Uint8Array(n);world.writeNativePetSaveStream=(out,b,n)=>out.push(b.slice(0,n));world.putNativePetSaveCharacter=(out,v)=>out.push(Uint8Array.of(v));
 const breed=await createNativeBreedStartupValues({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource/Catz/Calico.cat')),world),parents=[];
 for(const [i,name]of[NAMES.male,NAMES.female].entries()){
  const raw=alloc(0x5bc88),views=createNativeHeapRecordViews(heap,raw);for(const o of[0x5bb88,0x5bb90,0x5bbb4])views.pointers.add(o);
  const info=views.record(0,0x5bc88),appearance=createNativeLnzStorage(heap,raw,0x1414,0x5a764,views);for(const offset of[0x1e274,0x3c4e8])views.embed(appearance,'field'+offset.toString(16),createNativeLnzStorage(heap,raw,0x1414+offset,0x1e274,views));views.embed(info,'field1414',appearance);
  const nameBytes=ansi(name),nameRaw=alloc(nameBytes.length);nameRaw.set(nameBytes);info.field5bbb4={field8:nameRaw};info.field5bb88=createNativeGenomeStartup(null,world).construct(alloc(24));info.field5bb90=null;
  for(const [j,part]of[appearance.field1e274,appearance.field3c4e8].entries()){part.flag4=1;part.field8=8;part.field8a8=j?1:3;part.field8ac=j?6:7;part.fielde7d4[part.field8a8]=50;part.fielde7d4[part.field8ac]=60;createNativeLnzSaveReading(world).construct(part);world.writeNativeLnzOutputStream(part.field8b4,ansi('stale'),6);}
  parents.push({execution:{field0:breed.vtable,field39a8:0,field3694:3000+i,field4b64:info}});
 }
 const R={debugOptions:{status:()=>({paused:true})},owners:{world,heap,manager:{actors:parents,actorCount:2}}},G={},result=editParentEyePairs(R,G,NAMES);
 assert.equal(result.done,true);assert.equal(result.parents.length,2);
 for(const p of result.parents){assert.equal(p.genomeUnchanged,true);assert.ok(p.checkedGenomeBytes>2000);assert.deepEqual(p.after.adult.indices,[3,7]);assert.deepEqual(p.after.juvenile.indices,[1,6]);}
 assert.deepEqual(result.parents[0].after.adult.colors,[20,120]);assert.deepEqual(result.parents[1].after.juvenile.colors,[111,131]);
 for(const a of parents)for(const l of[a.execution.field4b64.field1414.field1e274,a.execution.field4b64.field1414.field3c4e8])assert.ok(!l.field8b4);
 assert.throws(()=>editParentEyePairs(R,G),/only once/);
 for(let i=0;i<parents.length;i++)for(const [field,phase]of[['field1e274','adult'],['field3c4e8','juvenile']]){const part=parents[i].execution.field4b64.field1414[field],chunks=[];createNativeLnzSaveWriting(world).writeLnz(part,chunks);const saved=Uint8Array.from(chunks.flatMap(b=>[...b]));assert.deepEqual(savedTextPair(saved),result.parents[i].after[phase]);}
 assert.equal(heap.stackDiagnostics().frames,0);
});
