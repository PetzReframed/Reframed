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

// Optional local provenance check; no original CLZ or bitmap payloads are committed.
// PETZ_CLOTHING_PACK_DIR optionally selects a nested download; otherwise the
// game's Resource/Clothes when it holds all nine, else the game's files as the asset tree makes them
// (tools/petz/assets/source.py: its Resource/Clothes and Resource/Downloaded_Textures).
// PETZ_GAME_DIR points at an original/imported game root containing Resource.
import { spawnSync } from 'node:child_process';
test('nine reviewed garments decode with their actual materials for both species', {skip:!process.env.PETZ_GAME_DIR},()=>{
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
