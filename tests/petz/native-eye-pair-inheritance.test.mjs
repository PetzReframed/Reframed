import test from 'node:test';
import assert from 'node:assert/strict';
import {recordNativeEyeColorParent} from '../../web/petz/native-eye-pair-inheritance.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeLnzAppearanceInheritance} from '../../web/petz/native-lnz-appearance-inheritance.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzOffspringAppearance} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeLnzAppearanceSelection} from '../../web/petz/native-lnz-appearance-selection.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLnzLoading} from '../../web/petz/native-lnz-loading.js';
import {createNativeLnzBallInfo} from '../../web/petz/native-lnz-ball-info.js';

// Real outer offspring coordinator, real trait12 selector, real output setter.
// Breed resource descriptor/geometry mixing are isolated collaborators, not a browser breeding claim.
function fixture(species=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveInputHostServices,global6413d8:-1},alloc=world.allocateNativePetConstruction;
 const object=()=>createNativeLnzObjectConstruction(world).view(alloc(0x5a764));
 const colors=(lnz,pair)=>{lnz.field8=8;lnz.field18=species;lnz.field8a0=0;lnz.field8a4=1;lnz.field8a8=2;lnz.field8ac=3;lnz.fielde7d4[2]=pair[0];lnz.fielde7d4[3]=pair[1];lnz.flag4=1;};
 const appearance=(adult,juvenile)=>{const out=object();colors(out.field1e274,adult);colors(out.field3c4e8,juvenile);return out;};
 const genome={field0:alloc(12),fieldc:alloc(12)};heap.writePointer(genome.field0,8,{});heap.writePointer(genome.fieldc,8,{});
 const parent=a=>({execution:{field0:{address:species===1?0x5b92d8:0x5b88c0},field3692:42,field3080:{},field4b64:{field1414:a,field5bb90:genome,field5bbb4:{flag30:1}}}});
 const mother=parent(appearance([20,120],[21,121])),father=parent(appearance([110,130],[111,131]));
 const platform=createNativeLnzSaveStreamPlatform(world);Object.assign(world,platform.hostServices);
 for(const name of ['LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzClothingWriting','LnzFurWriting','PetSave'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 world.writeNativePetSaveStream=(out,b,n)=>out.push(b.slice(0,n));world.putNativePetSaveCharacter=(out,v)=>out.push(Uint8Array.of(v));
 const reader=createNativeLnzSaveReading(world),writer=createNativeLnzSaveWriting(world),selection=createNativeLnzAppearanceSelection(world),helpers=createNativePhenotypeMixHelpers(world),events=[];
 let draws=[],chosen=0,genes=[1,21],stale=false,lastSelector,outputIndices=null;
 Object.assign(world,{getNativeLnzOffspringAppearanceStackBytes:n=>new Uint8Array(n),nextRandom:()=>{assert.ok(draws.length,'additional RNG draw');const r=draws.shift();events.push(['random',r]);return r;},
  buildNativeLnzAppearanceDescriptor:(_b,s)=>{lastSelector=s;s.field30=selection.combineValue(s,12,...genes);},
  doNativeLnzMate:(adult,juvenile,s)=>{for(const lnz of[adult,juvenile]){colors(lnz,[1,2]);if(outputIndices)[lnz.field8a8,lnz.field8ac]=outputIndices;helpers.invoke(lnz,{address:0x5aa99c},0x84,helpers.getInt(s,12));if(stale){reader.construct(lnz);world.writeNativeLnzOutputStream(lnz.field8b4,Uint8Array.of(88,0),2);}}},
  prepareNativeOffspringLnzLibraries:()=>events.push(['prepare'])});
 function generate(m=mother,f=father,choice=chosen,mutate=99,extra=[]){draws=[40,choice*4,mutate*4];if(mutate<20)draws.push(10*4);draws.push(...extra);const out=object();out.field5a760={};createNativeLnzOffspringAppearance(world).generate(out,m,f,new Uint8Array(1),{});assert.equal(draws.length,0);assert.equal(heap.stackDiagnostics().frames,0);return out;}
 function roundtrip(lnz){const parts=[];writer.writeLnz(lnz,parts);const bytes=Uint8Array.from(parts.flatMap(p=>[...p])),target=object().field1e274,input=createNativePetSaveInput(bytes);reader.read(target,input);assert.equal(input.failed,false);assert.equal(input.position,bytes.length);const text=new TextDecoder().decode(platform.text(target.field8b4)),lines=text.split('[Ballz Info]\n')[1].split('\n').filter(Boolean).slice(0,lnz.field8);let i=0;colors(target,[0,0]);world.getNativeLnzParserLocale=()=> 'C';const eyes=text.split('[Eyes]\n')[1].split('\n').slice(0,2).map(line=>Uint8Array.from([...line+'\0'].map(c=>c.charCodeAt(0)))),section={field17c:{field10:{field4:eyes,field8:2},field14:0}},loading=createNativeLnzLoading(world),cell=key=>({set value(v){target[key]=v;}});loading.readPair(section,cell('field8a0'),cell('field8a4'));loading.readPair(section,cell('field8a8'),cell('field8ac'));createNativeLnzBallInfo(world,{nextLine:()=>i<lines.length?Uint8Array.from([...lines[i++]+'\0'].map(c=>c.charCodeAt(0))):null,availableGroups:()=>{},fixTextures:()=>{}}).loadBallInfo(target,{});return target;}
 return{heap,world,mother,father,parent,appearance,generate,roundtrip,reader,events,selector:()=>lastSelector,outputIndices:p=>outputIndices=p,setGenes:a=>genes=a,stale:()=>stale=true};
}
const pair=lnz=>[lnz.fielde7d4[lnz.field8a8],lnz.fielde7d4[lnz.field8ac]];
for(const species of[1,2])for(const [choice,adult,juvenile]of[[0,[20,120],[21,121]],[99,[110,130],[111,131]]])test(`chosen visible eye pair stays together for adult/juvenile species${species} roll${choice}`,()=>{
 const f=fixture(species);f.stale();const out=f.generate(undefined,undefined,choice);
 assert.deepEqual(pair(out.field1e274),adult);assert.deepEqual(pair(out.field3c4e8),juvenile);
 assert.ok(!out.field1e274.field8b4&&!out.field3c4e8.field8b4,'stale saved text must be retired');
 assert.deepEqual(f.events,[['random',40],['random',choice*4],['random',396],['prepare']]);
 const savedAdult=f.roundtrip(out.field1e274),savedJuvenile=f.roundtrip(out.field3c4e8);assert.deepEqual(pair(savedAdult),adult);assert.deepEqual(pair(savedJuvenile),juvenile);
 // A descendant uses the saved parent's visible colors, not an invented right-eye gene.
 const nextParent=f.parent({field1e274:savedAdult,field3c4e8:savedJuvenile});
 const child=f.generate(nextParent,f.father,0);assert.deepEqual(pair(child.field1e274),adult);assert.deepEqual(pair(child.field3c4e8),juvenile);
});
test('symmetric parents retain original mutation and streams unchanged',()=>{
 const f=fixture();f.mother.execution.field4b64.field1414=f.appearance([20,20],[21,21]);f.father.execution.field4b64.field1414=f.appearance([110,110],[111,111]);f.stale();
 const out=f.generate(undefined,undefined,0,0,[4]);assert.deepEqual(pair(out.field1e274),[25,25]);assert.ok(out.field1e274.field8b4);assert.deepEqual(f.events.slice(0,4),[['random',40],['random',0],['random',0],['random',40]]);
});
for(const species of[1,2])for(const side of[0,1])test(`matching-eyed species${species} can mutate eye${side}, save it and pass it to a descendant`,()=>{
 const f=fixture(species);
 f.mother.execution.field4b64.field1414=f.appearance([20,20],[21,21]);
 f.father.execution.field4b64.field1414=f.appearance([110,110],[111,111]);
 const beforeMother=f.heap.bytes(f.mother.execution.field4b64.field1414).slice(),beforeFather=f.heap.bytes(f.father.execution.field4b64.field1414).slice();
 f.stale();f.outputIndices([4,7]);
 const child=f.generate(undefined,undefined,0,0,[0,side*4,0]),expected=side===0?[75,25]:[25,75];
 for(const field of['field1e274','field3c4e8']){assert.deepEqual(pair(child[field]),expected);assert.ok(!child[field].field8b4);assert.ok(child[field].fieldd7d4.every(v=>v===0));assert.ok(child[field].fielddfd4.every(v=>v===0));}
 assert.deepEqual(f.heap.bytes(f.mother.execution.field4b64.field1414),beforeMother);assert.deepEqual(f.heap.bytes(f.father.execution.field4b64.field1414),beforeFather);
 const saved={field1e274:f.roundtrip(child.field1e274),field3c4e8:f.roundtrip(child.field3c4e8)};
 for(const phase of Object.values(saved))assert.deepEqual(pair(phase),expected);
 f.outputIndices([1,6]);const descendant=f.generate(f.parent(saved),f.father,0);
 assert.deepEqual(pair(descendant.field1e274),expected);assert.deepEqual(pair(descendant.field3c4e8),expected);
});
test('heterochromia chooses a different palette color even when the inherited color is the first candidate',()=>{
 const f=fixture();f.setGenes([0,0]);f.mother.execution.field4b64.field1414=f.appearance([75,75],[75,75]);
 const out=f.generate(undefined,undefined,0,99,[0,0,0]);assert.deepEqual(pair(out.field1e274),[20,75]);assert.deepEqual(pair(out.field3c4e8),[20,75]);
});
test('existing blue/nonblue dominance chooses the corresponding complete parent pair',()=>{
 const f=fixture();f.setGenes([1,83]);const out=f.generate(undefined,undefined,0);assert.deepEqual(pair(out.field1e274),[110,130]);assert.deepEqual(pair(out.field3c4e8),[111,131]);
});

test('different parental iris indices map to offspring eyes without changing parents or other channels',()=>{
 const f=fixture(),source=f.mother.execution.field4b64.field1414;
 source.field1e274.field8a8=0;source.field1e274.field8ac=3;source.field1e274.fielde7d4[0]=23;
 source.field3c4e8.field8a8=1;source.field3c4e8.field8ac=2;source.field3c4e8.fielde7d4[1]=130;
 const before=f.heap.bytes(source).slice(),out=f.generate();assert.deepEqual(pair(out.field1e274),[23,120]);assert.deepEqual(pair(out.field3c4e8),[130,21]);assert.deepEqual(f.heap.bytes(source),before);
 assert.deepEqual([...out.field1e274.fielde7d4.subarray(0,2)],[0,0]);assert.ok(out.field1e274.fieldd7d4.every(v=>v===0));assert.ok(out.field1e274.fielddfd4.every(v=>v===0));
});
test('a selected symmetric phase keeps its native mutation even when the other parent is asymmetric',()=>{
 const f=fixture();f.mother.execution.field4b64.field1414=f.appearance([20,20],[21,121]);f.stale();const out=f.generate(undefined,undefined,0,0);
 assert.deepEqual(pair(out.field1e274),[25,25]);assert.ok(out.field1e274.field8b4);assert.deepEqual(pair(out.field3c4e8),[21,121]);assert.ok(!out.field3c4e8.field8b4);
});
test('custom breed appearance overrides are respected and ephemeral selection is cleared',()=>{
 const f=fixture();f.world.invokeNativeOffspringAppearanceVirtual=(_a,_t,slot)=>slot===0x498?1:slot===0x188?42:undefined;f.world.doNativeLnzMate=()=>assert.fail('breed override must skip normal mixing');
 const out=f.generate();assert.equal(out.field1e274.field8,0);assert.ok(out.field1e274.fielde7d4.every(v=>v===0));assert.equal(recordNativeEyeColorParent(f.selector(),0),false);
});
test('descriptor and mixing throws always release ephemeral selection without new random calls',()=>{
 for(const native of[false,true])for(const stage of['descriptor','mix']){
  const f=fixture(),error=Object.assign(new Error('fixture failure'),native?{nativeCode:7}:{}),build=f.world.buildNativeLnzAppearanceDescriptor;
  if(stage==='descriptor')f.world.buildNativeLnzAppearanceDescriptor=(...a)=>{build(...a);throw error;};else f.world.doNativeLnzMate=()=>{throw error;};
  assert.throws(()=>f.generate(),e=>e===error);assert.equal(recordNativeEyeColorParent(f.selector(),1),false);assert.equal(f.events.filter(e=>e[0]==='random').length,3);
 }
});
test('real inheritance mutate reaches registered selector through native pointer views',()=>{
 const f=fixture(),build=f.world.buildNativeLnzAppearanceDescriptor;
 f.world.getNativeLnzAppearanceInheritanceStackBytes=n=>new Uint8Array(n);
 f.world.buildNativeLnzAppearanceDescriptor=(body,selector)=>{
  // Use the actual recombination child without its optional world override.
  // Its10% mutation draw is disabled; final choice/dominance/mutation remain real.
  const heap=f.heap,alloc=f.world.allocateNativePetConstruction,ctxRaw=alloc(248),views=createNativeHeapRecordViews(heap,ctxRaw);
  for(const o of[0xec,0xf0,0xf4])views.pointers.add(o);
  const ctx=views.record(0,248);ctx.fieldec=selector;
  for(const [field,value]of[['fieldf0',1],['fieldf4',21]]){const raw=alloc(16),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(4);const c=v.record(0,16);c.field4=alloc(500);const row=createNativeHeapRecordViews(heap,c.field4).record(240,20);Object.assign(row,{field0:0x5b6888,field4:value,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0});ctx[field]=c;}
  const out=createNativeHeapRecordViews(heap,alloc(20)).record(0,20),next=f.world.nextRandom;let first=true;
  f.world.nextRandom=()=>{if(first){first=false;return 99*4;}return next();};
  try{createNativeLnzAppearanceInheritance(f.world).mutate(body,out,ctx,12);selector.field30=out.field4;}finally{f.world.nextRandom=next;}
 };
 const out=f.generate();assert.deepEqual(pair(out.field1e274),[20,120]);
});

test('grandchildren inherit a saved parent pair across different original-format iris indices',()=>{
 const f=fixture(2);f.outputIndices([4,7]);const child=f.generate(),adult=f.roundtrip(child.field1e274),juvenile=f.roundtrip(child.field3c4e8);
 assert.deepEqual([adult.field8a8,adult.field8ac],[4,7]);assert.deepEqual([juvenile.field8a8,juvenile.field8ac],[4,7]);
 const savedParent=f.parent({field1e274:adult,field3c4e8:juvenile}),beforeAdult=f.heap.bytes(adult).slice(),beforeJuvenile=f.heap.bytes(juvenile).slice();
 f.outputIndices([1,6]);const grandchild=f.generate(savedParent,f.father,0);
 assert.deepEqual([grandchild.field1e274.field8a8,grandchild.field1e274.field8ac],[1,6]);assert.deepEqual(pair(grandchild.field1e274),[20,120]);assert.deepEqual(pair(grandchild.field3c4e8),[21,121]);
 assert.deepEqual(f.heap.bytes(adult),beforeAdult);assert.deepEqual(f.heap.bytes(juvenile),beforeJuvenile);
});

test('configured heterochromia chance can suppress a zero roll or accept the highest roll',()=>{
 const f=fixture();f.mother.execution.field4b64.field1414=f.appearance([20,20],[21,21]);
 f.world.nativeMutationRates={heterochromia:0};
 const regular=pair(f.generate(undefined,undefined,0,99,[0]).field1e274);
 assert.equal(regular[0],regular[1]);
 f.world.nativeMutationRates.heterochromia=100;
 const changed=pair(f.generate(undefined,undefined,0,99,[396,0,0]).field1e274);
 assert.notEqual(changed[0],changed[1]);
});
test('eye shade has an independent adjustable chance',()=>{
 for(const [chance,draws,expected] of [[0,[0,0],10],[100,[0,396,40],15]]){
  const world={nativeMutationRates:{eyeShade:chance},global6413d8:-1,nextRandom:()=>draws.shift()};
  assert.equal(createNativeLnzAppearanceSelection(world).combineValue({},12,10,10),expected);
  assert.equal(draws.length,0);
 }
});
