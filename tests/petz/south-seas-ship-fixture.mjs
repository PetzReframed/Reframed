import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {NATIVE_SOUTH_SEAS_RESOURCE_INVENTORY} from '../../web/petz/native-south-seas-resource-inventory.js';
import {python} from './game-files.mjs';

const sprite=new URL('../../resources/petz/rooms/South Seas/sprites/PIRATESHIP.spr',import.meta.url);
export const shipSource={skip:!process.env.PETZ_GAME_DIR&&!existsSync(sprite)&&'Provide the tracked South Seas sprite or set PETZ_GAME_DIR.'};

// The tracked SPR retains the exact bytes of the installed room's resource.
function shipBytes(){
 if(!process.env.PETZ_GAME_DIR)return readFileSync(sprite);
 const result=spawnSync(python,['-c',`import os,sys
from pathlib import Path
from server.petz.assets import PeFile
room=Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'South Seas.env'
sys.stdout.buffer.write(PeFile(room).get('SPR','PIRATESHIP'))`],{cwd:new URL('../..',import.meta.url)});
 assert.equal(result.status,0,result.error?.message??result.stderr.toString());
 return result.stdout;
}

export function loadShip(){
 const bytes=shipBytes(),pin=NATIVE_SOUTH_SEAS_RESOURCE_INVENTORY[0].resources.find(row=>row.type==='SPR'&&row.name==='PIRATESHIP');
 assert.equal(bytes.length,pin.size);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={};
 const world={...heap.hostServices,
  getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),
  getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),
  findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  nextRandom:()=>assert.fail('the strip must not consume CRT draws')};
 initializeNativeFilmstripCache(world,heap);
 const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);
 assert.equal(films.load(film,'PirateShip.spr'),true);
 return {heap,world,film};
}
