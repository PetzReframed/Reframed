import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
const root=fileURLToPath(new URL('../../',import.meta.url));
const decoded=spawnSync(join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),['-c',`
from pathlib import Path
import base64, hashlib
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file

path=game_file('Resource/Toyz/Red Toy Car.toy')
assert hashlib.sha256(path.read_bytes()).hexdigest()=='cdaca94d8bccde4f2055711ab482f49fef064986ba6498aec8a0c60fa7f5da5e'
pe=PeFile(path)
print(base64.b64encode(pe.get('SPR','AUTO_R1')).decode())
`],{cwd:root,encoding:'utf8',timeout:30000,windowsHide:true});
assert.equal(decoded.status,0,decoded.stderr||String(decoded.error));
const originalSprite=new Uint8Array(Buffer.from(decoded.stdout.trim(),'base64'));

function fixture(heading,override=false){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},cursor={},calls=[];
 const shell={flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>1,getNativeNullSprite:()=>null,global66a810:{field4c:null,field50:0},global66a338:cursor,getNativeRedToyCarStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),findResource:()=>({bytes:originalSprite}),sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},notifyNativeSceneMembership:(_h,slot)=>calls.push(slot),invokeNativeToyAlpoRemoved:()=>calls.push('baseRemoved'),invokeNativeToySceneVirtual:(_a,_t,slot)=>{if(slot===0x21c)return cursor;assert.equal(slot,0x1a0);calls.push(slot);}};
 initializeNativeFilmstripCache(world,heap);const loading=createNativeFilmstripLoading(world),film=loading.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(loading.load(film,'AUTO_R1.spr'),true);
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field0=10112;const actor=createNativeFamilyRoomToyFactory(world,heap).getSprite(inventory.find(r=>r.container==='Toyz/Red Toy Car.toy'),info,null),s=actor.execution;
 world.resolveReferenceLinkHead=(a,offset)=>a.execution['field'+offset.toString(16)];
 Object.assign(s,{field3c24:film,flag3666:1,field3ad4:-1,field3ad8:-1,field3c68:heading});s.field3c2c.fieldc=cursor;
 const scene={field0:{},field110:[actor],field114:1};
 if(override)world.notifyNativeActorSceneMembership=(a,slot,h)=>{assert.equal(a,actor);assert.equal(h,scene);assert.equal(slot,0x200);calls.push('override');};
 return{heap,world,actor,s,film,scene,calls};
}
for(const [heading,direction] of ['SE','SW','NW','NE'].entries())test(`real scene removal retains nonempty original Grabbed${direction} frame`,()=>{
 const f=fixture(heading),frames=createNativeFilmstripFrames(f.world),play=createNativeFilmstripPlayback(f.world);
 assert.equal(frames.find(f.film,'GrabbedA'),-1);assert.equal(frames.find(f.film,'RestingA'),-1);
 createNativeSceneMembership(f.world).remove(f.scene,f.actor);
 const q=f.film.field114;assert.ok(q.field90>q.field98,'directional Grabbed sequence must survive actual membership notification');
 assert.equal(q.words[q.field98],frames.find(f.film,'Grabbed'+direction));
 const bounds={field0:0,field4:0,field8:100,fieldc:100};assert.equal(play.step(f.film,bounds),true);
 assert.ok(bounds.field8>bounds.field0&&bounds.fieldc>bounds.field4,'decoded frame geometry is nonempty');assert.equal(f.scene.field110[0],0);assert.equal(f.s.field3c38,f.world.global66a338);assert.deepEqual(f.calls,[0x2c,'baseRemoved',0x1a0]);
});
test('custom scene actor notification retains dispatch ownership',()=>{const f=fixture(1,true);createNativeSceneMembership(f.world).remove(f.scene,f.actor);assert.deepEqual(f.calls,[0x2c,'override']);assert.equal(f.film.field114.field90,0);});
