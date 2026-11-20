// Petz 5's COTTONWHITE carries a foreign colour table (217 of its 255 entries
// differ from the game palette) and pixel index 64 for its specks. The game
// never draws that raw index: 4376e0 (the texture bitmap decode, 4919a0 ->
// 4361b0 -> 4376e0) sends pixel 0, pixel 255 and any pixel whose table colour
// is not the game palette's through the palette lookup 66560c. So the specks are
// palette 11, a pale grey, as in Petz 4's own COTTONWHITE, not orange-brown 64.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNativeTextureCodec,createNativeBitmapPaletteTables} from '../../web/petz/native-texture-codec.js';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('the decode reads COTTONWHITE through its own colour table',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??join(root,'.venv','Scripts','python.exe');
 if(!existsSync(python)){context.skip('Python environment unavailable');return;}
 const result=spawnSync(python,['-c',`import base64; from server.petz.assets import PeFile; from pathlib import Path; p=PeFile(Path(r'${process.env.PETZ_GAME_DIR}')/'Resource/Petz 5 Rez.dll'); r=[r for r in p.resources if r.kind=='BMP' and r.name.upper()=='COTTONWHITE'][0]; print(base64.b64encode(p.data[r.offset:r.offset+r.size]).decode())`],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
 const file=Uint8Array.from(Buffer.from(result.stdout.trim(),'base64'));
 assert.equal(hash(file),'c5f4a7296e08fef1d8e7eaf76516e0e69b12146821bad15200713f61381188e6');
 const exe=readFileSync(join(process.env.PETZ_GAME_DIR,'Petz 5.exe')),palette=Uint8Array.from(exe.subarray(8233768+54,8233768+1078)),{lookup,colorMap}=createNativeBitmapPaletteTables(palette);
 const start=new DataView(file.buffer).getUint32(10,true),raw=new Set(file.subarray(start,start+1024));
 assert.deepEqual([...raw].sort((a,b)=>a-b),[0,64]);
 const state={},input={field18:file,field4:null,fieldc:0,field8:file.length},bitmap={field4:null,fieldc:2,field11c:{fieldc:null}};
 const world={getShlGlobals:()=>null,globalAlloc:(_f,n)=>new Uint8Array(n).fill(0xcc),globalLock:h=>h,globalUnlock(){},globalFree(){},allocateNativePetConstruction:n=>new Uint8Array(n).fill(0xee),freeNativePetConstruction(){},
  getNativeBitmapDibPalette:()=>palette,getNativeBitmapPaletteLookup:()=>lookup,getNativeBitmapColorMap:()=>colorMap,getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic(){}};
 createNativeTextureCodec(world).decode(bitmap,input,-1,1);
 const counts={};for(const value of bitmap.field11c.fieldc)counts[value]=(counts[value]??0)+1;
 assert.deepEqual(counts,{11:80,245:944});
 assert.deepEqual([...palette.subarray(11*4,11*4+3)].reverse(),[227,222,216]);
});
