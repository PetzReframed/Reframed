import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeClothingDefinition } from '../../web/petz/clothing-definition.js';
const bytes=s=>new TextEncoder().encode(s);
const source='[Add Clothing]\r\nHat2\r\n\\art\\textures\\missing.bmp 0\r\nend\r\n180 180 65\r\n#2.A\r\n-52 0 0 0 30 35 0 0 -1 24 -1\r\n#1\r\n-24 0 0 0 30 35 0 0 -1 24 -1\r\n##\r\nend\r\nend\r\n';
test('authored clothing: native parser retains missing unused material and selects both species',()=>{
 for(const species of ['cat','dog']){
  const original=bytes(source),before=original.slice();
  const result=decodeClothingDefinition({bytes:original,species,resolveTexture:()=>null});
  assert.equal(result.addedBalls[0].parent,species==='cat'?-24:-52);
  assert.equal(result.materials.length,1); assert.equal(result.materials[0].bitmap,null);
  assert.equal(result.materials[0].used,false); assert.equal(result.renderable,true);
  assert.equal(result.warnings.length,1); assert.deepEqual(original,before);
 }
});
test('authored clothing: missing used material remains unresolved rather than becoming replacement pixels',()=>{
 const result=decodeClothingDefinition({bytes:bytes(source.replaceAll('24 -1','24 0')),species:'cat',resolveTexture:()=>null});
 assert.equal(result.materials[0].used,true); assert.equal(result.renderable,false);
});
test('authored clothing: actual bitmap and texture index survive geometry decoding',()=>{
 const bitmap={width:1,height:1,pixels:Uint8Array.of(30),palette:['#000000']};
 const result=decodeClothingDefinition({bytes:bytes(source.replaceAll('24 -1','24 0')),species:'dog',resolveTexture:()=>bitmap});
 assert.equal(result.materials[0].bitmap,bitmap); assert.equal(result.renderable,true);
 assert.equal(result.addedBalls[0].texture,0);
});
test('authored clothing: unsupported variation directives fail explicitly',()=>{
 assert.throws(()=>decodeClothingDefinition({bytes:bytes(source.replace('#2.A','#2.B')),species:'cat',resolveTexture:()=>null}),/runtime variation/);
});

test('authored clothing: an undeclared material cannot reuse a declared texture',()=>{
 const bitmap={width:1,height:1,pixels:Uint8Array.of(30),palette:['#000000']};
 const garment=bytes(source.replaceAll('24 -1','24 1'));
 for(const species of ['dog','cat']){
  assert.throws(()=>decodeClothingDefinition({bytes:garment,species,resolveTexture:()=>bitmap}),
   /undeclared texture/);
 }
});

test('authored clothing: a flat garment keeps species geometry and paint-only texture dependencies',()=>{
 const bitmap={width:1,height:1,pixels:Uint8Array.of(35),palette:['#000000']};
 const garment=bytes([
  '[Flat Clothing]','Shirt',String.raw`\art\textures\stitch.bmp 0`,'end',
  '#2.A','18 35 -1 0 -1 1 0 -1','#1','24 35 -1 0 -1 1 0 -1','##',
  '50 35 -1 0 -1 1 0 -1','end','50 82 0,1,0 45 -1 4 -1 1 0 1','end',
  '#2.A','18 50 2 -1 35 35 100 90 1 0','#1','24 50 2 -1 35 35 100 90 1 0','##','end',
 ].join('\r\n')+'\r\n');
 for(const [species,firstBall] of [['dog',18],['cat',24]]){
  for(const texture of [bitmap,null]){
   const result=decodeClothingDefinition({bytes:garment,species,resolveTexture:()=>texture});
   assert.equal(result.kind,'flat');
   assert.deepEqual(result.parts.map(part=>[part.ball,part.texture]),[[firstBall,-1],[50,-1]]);
   assert.deepEqual(result.parts.map(part=>part.paints.map(paint=>paint.texture)),[[],[0]]);
   assert.deepEqual(result.lines,[[firstBall,50,2,100,90,-1,35,35,1,0]]);
   assert.equal(result.materials.length,1);
   assert.equal(result.materials[0].used,true);
   assert.equal(result.materials[0].bitmap,texture);
   assert.equal(result.renderable,texture!==null);
  }
 }
});

test('authored clothing: a linked accessory preserves species anchors, texture slots and per-ball remaps',()=>{
 const garment=bytes([
  '[Add Clothing]','Hat',String.raw`\art\textures\unused.bmp 0`,String.raw`\art\textures\felt.bmp 0`,'end',
  '112, 93, 47','#2.A','-52, 4, -8, 2, 33, 35, 0, 1, -1, 6, -1',
  '#1','-24, 1, -9, 3, 33, 35, 0, 1, -1, 6, -1','##',
  '0, 2, 5, -3, 39, 36, 1, 2, -1, 11, 1','end',
  '0, 1, 3, 26, 25, 24, 90, 70, 1','end','1, 7','end',
 ].join('\r\n')+'\r\n');
 const felt={width:1,height:1,pixels:Uint8Array.of(39),palette:['#222222']};
 for(const [species,parent,position] of [['cat',-24,[1,-9,3]],['dog',-52,[4,-8,2]]]){
  const result=decodeClothingDefinition({bytes:garment,species,resolveTexture:path=>path.endsWith('felt.bmp')?felt:null});
  assert.equal(result.kind,'added');
  assert.deepEqual(result.scale,{pet:112,ball:93,baseBallSize:47});
  assert.deepEqual(result.addedBalls.map(ball=>[ball.parent,ball.position,ball.texture]),[
   [parent,position,-1],[0,[2,5,-3],1],
  ]);
  assert.deepEqual(result.lines,[[0,1,3,90,70,26,25,24,1,0]]);
  assert.deepEqual(result.remaps,[-1,7]);
  assert.deepEqual(result.materials.map(material=>material.used),[false,true]);
  assert.equal(result.materials[1].bitmap,felt);
  assert.equal(result.warnings.length,1);
  assert.equal(result.renderable,true);
 }
});

// Optional local comparison with the nine downloaded garments.
// PETZ_CLOTHING_PACK_DIR optionally selects a nested download; otherwise the
// game's Resource/Clothes when it holds all nine, else the game's files as the asset tree makes them
// (tools/petz/assets/source.py: its Resource/Clothes and Resource/Downloaded_Textures).
// PETZ_GAME_DIR points at an original/imported game root containing Resource.
import { spawnSync } from 'node:child_process';
if(process.env.PETZ_VERIFY_RETAIL==='1')test('nine reviewed garments decode with their actual materials for both species',()=>{
 const script=String.raw`
import os,json
from pathlib import Path
from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
names={'Bunny Sweater.clo','Desert Camouflage Sweater.clo','Jungle Camouflage Sweater.clo','Elf Hat.clo','Elf Pants.clo','Elf Sweater.clo','Winter Earmuffs.clo','Winter Pants.clo','Winter Sweater.clo'}
from tools.petz.assets.source import game_file
game=Path(os.environ['PETZ_GAME_DIR']);clothes=game/'Resource'/'Clothes'
# The nine are downloads: an original install lacks them, the project's imported copy has them.
root=Path(os.environ['PETZ_CLOTHING_PACK_DIR']) if os.environ.get('PETZ_CLOTHING_PACK_DIR') else clothes if all((clothes/n).exists() for n in names) else game_file('Resource')
common=PeFile(game/'Resource'/'Petz 5 Rez.dll');result=[]
for p in root.rglob('*.clo'):
 if p.name not in names:continue
 pe=PeFile(p);materials={}
 for module in [common,pe]:
  for r in module.resources:
   if r.kind=='BMP':
    w,h,pix,pal=indexed_bitmap(module.data[r.offset:r.offset+r.size]);materials[r.name.lower()]={'width':w,'height':h,'pixels':list(pix),'palette':pal}
 for q in [*root.rglob('Downloaded_Textures/*.bmp'),*(game/'Resource'/'Downloaded_Textures').glob('*.bmp')]:
  w,h,pix,pal=indexed_bitmap(q.read_bytes());materials[q.stem.lower()]={'width':w,'height':h,'pixels':list(pix),'palette':pal}
 for r in pe.resources:
  if r.kind=='CLZ':result.append({'name':p.name,'bytes':list(pe.data[r.offset:r.offset+r.size]),'materials':materials})
print(json.dumps(result))
`;
 const run=spawnSync(process.env.PYTHON ?? 'python',['-c',script],{encoding:'utf8',maxBuffer:16*1024*1024});
 assert.equal(run.status,0,run.stderr);
 const sources=JSON.parse(run.stdout);assert.equal(sources.length,9);
 const counts={
  'Bunny Sweater.clo':[[17,0,0],[16,0,0]],'Desert Camouflage Sweater.clo':[[7,0,0],[8,0,0]],
  'Jungle Camouflage Sweater.clo':[[7,0,0],[8,0,0]],'Elf Hat.clo':[[0,12,18],[0,12,18]],
  'Elf Pants.clo':[[7,0,0],[7,0,0]],'Elf Sweater.clo':[[9,0,0],[9,0,0]],
  'Winter Earmuffs.clo':[[0,24,20],[0,24,20]],'Winter Pants.clo':[[9,0,1],[7,0,0]],'Winter Sweater.clo':[[9,0,0],[9,0,0]],
 };
 for(const source of sources)for(const [index,species] of ['cat','dog'].entries()){
  for(const bitmap of Object.values(source.materials))bitmap.pixels=Uint8Array.from(bitmap.pixels);
  const result=decodeClothingDefinition({bytes:Uint8Array.from(source.bytes),species,resolveTexture:path=>source.materials[path.split('\\').at(-1).replace(/\.bmp$/i,'').toLowerCase()]??null});
  assert.deepEqual([result.parts.length,result.addedBalls.length,result.lines.length],counts[source.name][index],`${source.name} ${species}`);
  assert.equal(result.renderable,true);
  assert.equal(result.warnings.length,source.name==='Winter Earmuffs.clo'?2:0);
  if(source.name==='Winter Earmuffs.clo')assert.ok(result.materials.every(m=>m.bitmap===null&&!m.used));
 }
});
