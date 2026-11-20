import test from 'node:test';
import assert from 'node:assert/strict';
import {expectedBunnyPalette,assertBunnyPalette} from './native-pig-bunny-appearance-fixture.mjs';
import {createNativeBitmapPaletteTables} from '../../web/petz/native-texture-codec.js';
function fixture(){
 const authored=new Uint8Array(1020),palette=new Uint8Array(1024);
 authored.set([136,138,210,0],221*4);authored.set([239,239,239,0],65*4);
 palette.set([144,147,213,0],181*4);palette.set([240,240,240,0],231*4);
 const {lookup}=createNativeBitmapPaletteTables(palette);
 const profile='[Ballz Info]\r\n; original comma-separated fields\r\n'+Array.from({length:67},(_,i)=>`221, 65, 0, 0, 2, 0, -1, 3 ; ball ${i}`).join('\r\n')+'\r\n\r\n';
 return {group:'pink',profile,authored,palette,lookup};
}
test('comma-separated original rows map all67 colors using the active system-adjusted palette',()=>{
 const x=fixture(),e=expectedBunnyPalette(x);
 assert.deepEqual(e.primary,Array(67).fill(181));assert.deepEqual(e.outline,Array(67).fill(231));
 assert.equal(e.authoredHead,221);
 const raw=x.palette.slice();raw.fill(0,231*4,231*4+4);raw.set([240,240,240,0],10*4);
 assert.deepEqual(expectedBunnyPalette({...x,palette:raw,lookup:createNativeBitmapPaletteTables(raw).lookup}).outline,Array(67).fill(10),'uninitialized/executable palette is not the live system-adjusted oracle');
});
test('outline is field e7d4 (signature index1), not copied body color dfd4 (index0)',()=>{
 const e=expectedBunnyPalette(fixture()),primary={adult:e.primary.slice(),young:e.primary.slice()},signature=Object.fromEntries(['adult','young'].map(age=>[age,{balls:Array.from({length:67},()=>[181,231,0,0,0,0,-1])}]));
 assert.doesNotThrow(()=>assertBunnyPalette(e,primary,signature));
 signature.adult.balls[24][1]=181;assert.throws(()=>assertBunnyPalette(e,primary,signature),/adult outline24/);
 signature.adult.balls[24][1]=231;primary.young[24]=221;assert.throws(()=>assertBunnyPalette(e,primary,signature),/young.*primary/);
});

test('textured ear primary colors remain controls while flat primaries and outlines remain palette colors',()=>{
 const x=fixture();x.lookup.fill(185);for(const n of[10,33,149,150])x.authored.set([93,106,162,0],n*4);
 const cases=[[33,1,33],[33,-1,185],[10,0,10],[149,3,149],[150,3,185]];
 for(const [i,[color,texture]]of cases.entries())x.profile=x.profile.replace(`221, 65, 0, 0, 2, 0, -1, 3 ; ball ${i+8}`,`${color}, 65, 0, 0, 2, 0, -1, ${texture} ; ear`);
 const e=expectedBunnyPalette(x);assert.deepEqual(e.primary.slice(8,13),cases.map(c=>c[2]));assert.deepEqual(e.outline,Array(67).fill(185));
 const signature=Object.fromEntries(['adult','young'].map(age=>[age,{balls:e.primary.map(color=>[color,185])}]));
 assert.doesNotThrow(()=>assertBunnyPalette(e,{adult:e.primary,young:e.primary},signature));
 assert.throws(()=>assertBunnyPalette(e,{adult:e.primary.map((color,i)=>i===8?185:color),young:e.primary},signature),/adult.*primary/);
});
test('white original indices and native definition tokens remain distinct from foreign palette conversion',()=>{
 const x=fixture();x.group='white';x.profile=x.profile.replaceAll('221, 65,','9, 8,');const e=expectedBunnyPalette(x);assert.deepEqual(e.primary,Array(67).fill(7));assert.deepEqual(e.outline,Array(67).fill(248));
 assert.throws(()=>expectedBunnyPalette({...x,profile:'[Ballz Info]\nwrong row\n\n'}),/Invalid original/);
 assert.throws(()=>expectedBunnyPalette({...x,profile:'[Ballz Info]\n9,8\n\n'}),/67/);
});
