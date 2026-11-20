import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeGenomePhenotypes} from '../../web/petz/native-genome-phenotypes.js';
import {createNativeLnzAppearanceSelection} from '../../web/petz/native-lnz-appearance-selection.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLnzBallInfo} from '../../web/petz/native-lnz-ball-info.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),palette=new Uint8Array(1024);
 // Synthetic distinct palette: this test checks the mapping/inheritance path, not original RGB values.
 for(let i=0;i<256;i++)palette.set([i,i,i,0],i*4);
 const draws=[],world={...heap.hostServices,...nativePetSaveInputHostServices,global6413d8:-1,getNativeBitmapDibPalette:()=>palette,nextRandom:()=>{assert.ok(draws.length,'unexpected random draw');return draws.shift();}};
 const make=species=>{const raw=world.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(heap,raw);lnz.field18=species;lnz.field8=4;lnz.field8a0=0;lnz.field8a4=1;lnz.field8a8=2;lnz.field8ac=3;lnz.field3214=null;return lnz;};
 return {heap,world,draws,make};
}
for(const species of [1,2])test(`original single eye trait collapses asymmetric iris outlines (species ${species})`,()=>{
 const f=fixture(),mother=f.make(species),father=f.make(species),child=f.make(species),map=createNativeGenomePhenotypes(f.world),selection=createNativeLnzAppearanceSelection(f.world),mix=createNativePhenotypeMixHelpers(f.world);
 mother.fielde7d4[2]=20;mother.fielde7d4[3]=120;father.fielde7d4[2]=110;father.fielde7d4[3]=130;
 const maternal=map.map(12,mother),paternal=map.map(12,father);
 mother.fielde7d4[3]=60;assert.equal(map.map(12,mother),maternal,'right-eye edit never enters original eye-color gene');
 mother.fielde7d4[2]=21;assert.notEqual(map.map(12,mother),maternal);mother.fielde7d4[2]=20;
 for(const [choice,expected] of [[0,20],[99,110]]){
  // Existing combine call: choice and failed20% color mutation, no extra draw.
  f.draws.push(choice*4,99*4);const gene=selection.combineValue({},12,maternal,paternal);
  const value=mix.getInt({field30:gene},12);mix.invoke(child,{address:0x5aa99c},0x84,value);
  assert.deepEqual([child.fielde7d4[2],child.fielde7d4[3]],[expected,expected]);assert.equal(f.draws.length,0);
 }
});

test('ordinary saved LnZ retains separate per-eye fill and outline without a new gene or format',()=>{
 const f=fixture(),source=f.make(1),target=f.make(1),platform=createNativeLnzSaveStreamPlatform(f.world);
 Object.assign(f.world,platform.hostServices);
 for(const name of ['LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzClothingWriting','LnzFurWriting','PetSave'])f.world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 f.world.writeNativePetSaveStream=(out,b,n)=>out.push(b.slice(0,n));f.world.putNativePetSaveCharacter=(out,v)=>out.push(Uint8Array.of(v));
 source.flag4=1;source.field14=99;source.fieldd7d4[2]=source.fielddfd4[2]=24;source.fieldd7d4[3]=source.fielddfd4[3]=25;source.fielde7d4[2]=20;source.fielde7d4[3]=120;
 const writer=createNativeLnzSaveWriting(f.world),reader=createNativeLnzSaveReading(f.world),parts=[];writer.writeLnz(source,parts);
 const bytes=Uint8Array.from(parts.flatMap(p=>[...p])),input=createNativePetSaveInput(bytes);reader.read(target,input);
 assert.equal(input.failed,false);assert.equal(input.position,bytes.length);assert.deepEqual(bytes.subarray(-5),Uint8Array.of(0,0xaa,0xcc,0xbb,3));
 const text=new TextDecoder().decode(platform.text(target.field8b4)),lines=text.split('[Ballz Info]\n')[1].split('\n').filter(Boolean).slice(0,4);
 assert.equal(lines.length,4);let index=0;
 // Parser collaborators do not affect color values; exercise actual Ballz Info columns.
 f.world.getNativeLnzParserLocale=()=> 'C';
 createNativeLnzBallInfo(f.world,{nextLine:()=>index<lines.length?Uint8Array.from([...lines[index++]+'\0'].map(c=>c.charCodeAt(0))):null,availableGroups:()=>{},fixTextures:()=>{}}).loadBallInfo(target,{});
 assert.deepEqual([target.fieldd7d4[2],target.fieldd7d4[3],target.fielde7d4[2],target.fielde7d4[3]],[24,25,20,120]);
 reader.clear(source);reader.clear(target);assert.equal(f.heap.stackDiagnostics().frames,0);
});
