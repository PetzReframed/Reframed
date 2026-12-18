import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameFile,gameFilesAvailable} from './game-files.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createBrowserRuntimeFilesystem,shareNativeEnvironmentResourceSnapshots,shareNativePublishedResourceSnapshots} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule,nativeResourceModuleReferences} from '../../web/petz/native-texture-resources.js';
import {NATIVE_CASE_TOY_RESOURCE_INVENTORY as caseToys} from '../../web/petz/native-case-toy-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as familyToys} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_TOY_RESOURCE_INVENTORY as starterToys} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxToys} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY as garments} from '../../web/petz/native-garment-resource-inventory.js';
const hash=b=>createHash('sha256').update(b).digest('hex'),root='C:/Petz/Resource';
const catalog=new Map();
for(const m of [...caseToys,...familyToys,...starterToys,...boxToys,...garments])if(/\.(toy|clo)$/i.test(m.container)){
 const old=catalog.get(m.container.toLowerCase());if(old)assert.deepEqual([old.size,old.sha256],[m.size,m.sha256]);catalog.set(m.container.toLowerCase(),m);
}
const eligible=r=>!r.port&&!r.conversion&&!r.restored&&Number.isSafeInteger(r.offset);
const fixtureRows=module=>module.resources.filter(eligible).sort((a,b)=>Number(['LNZ','CLZ'].includes(b.type))-Number(['LNZ','CLZ'].includes(a.type))).slice(0,4);
test('fixed published catalogs cover the independent original TOY/CLO census',()=>{
 for(const [ext,expected]of [['toy',[169,1976,61029655]],['clo',[196,1628,7343266]]]){
  const modules=[...catalog.values()].filter(m=>m.container.toLowerCase().endsWith('.'+ext)),rows=modules.flatMap(m=>m.resources.filter(eligible));
  assert.deepEqual([modules.length,rows.length,rows.reduce((n,r)=>n+r.size,0)],expected);
 }
});
function setup(module,bytes,{pinned=true,marks=[]}={}){
 const registry=createNativeResourceModuleRegistry(),sources=fixtureRows(module).map(r=>bytes.slice(r.offset,r.offset+r.size));
 const resources=fixtureRows(module).map((r,i)=>({metadata:Object.freeze({...r,container:module.container,...(marks[i]?{[marks[i]]:marks[i]==='port'?true:'test-original-source-provenance'}:{})}),bytes:sources[i]}));
 const canonical=Object.freeze({container:module.container,size:module.size,sha256:module.sha256});
 registerNativeResourceModules(registry,[{module:canonical,resources}],{pinned});
 const file=root+'/'+module.container,fs=createBrowserRuntimeFilesystem({files:[{path:file,bytes}],currentDirectory:'C:/Petz'}),h=registry.hostServices;
 const lease=i=>h.loadResource(canonical,resources[i].metadata),read=i=>{const l=lease(i),b=h.lockResource(l).slice();h.freeResource(l);return b;};
 return{registry,sources,resources,module:canonical,fs,file,h,lease,read};
}
test('internally valid custom TOY/CLO and other extensions are not fixed published files',async()=>{
 for(const ext of ['toy','clo','dll','bmp']){
  const bytes=Uint8Array.of(1,2,3,4),module={container:'Toyz/Custom.'+ext,size:4,sha256:hash(bytes),resources:[{type:'TXT',name:'R',language:'1033',offset:0,size:4,sha256:hash(bytes)}]},a=setup(module,bytes);
  assert.equal((await shareNativePublishedResourceSnapshots(a.fs,a.registry,root)).resources,0);
  a.sources[0][0]=9;assert.equal(a.read(0)[0],9);
 }
});
for(const ext of ['toy','clo'])test(`original fixed ${ext}: independent leases, immutable replacement, exclusions and pinning`,async t=>{
 if(!process.env.PETZ_GAME_DIR&&!gameFilesAvailable){t.skip('Provide the converted assets or set PETZ_GAME_DIR.');return;}
 const module=catalog.get((ext==='toy'?'Toyz/Tennis Ball.toy':'Clothes/Argyle Sweater.clo').toLowerCase());
 assert.ok(module);if(ext==='clo')assert.equal(fixtureRows(module)[0].type,'CLZ');
 const bytes=process.env.PETZ_GAME_DIR?new Uint8Array(readFileSync(path.join(process.env.PETZ_GAME_DIR,'Resource',module.container))):gameFile('Resource/'+module.container);
 assert.equal(bytes.length,module.size);assert.equal(hash(bytes),module.sha256);
 const a=setup(module,bytes),before=a.sources.map(b=>b.slice());
 retainNativeResourceModule(a.registry,a.module);const oldLease=a.lease(0);a.h.lockResource(oldLease)[0]^=255;
 assert.equal((await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root)).resources,0);
 assert.deepEqual(await shareNativePublishedResourceSnapshots(a.fs,a.registry,root),{modules:1,resources:4,bytes:before.reduce((n,b)=>n+b.length,0)});
 assert.equal(nativeResourceModuleReferences(a.registry,a.module),1);
 a.sources[0].fill(0);assert.deepEqual(a.read(0),before[0]);
 const fresh=a.lease(0);a.h.lockResource(fresh).fill(0);assert.deepEqual(a.read(0),before[0]);a.h.freeResource(fresh);a.h.freeResource(oldLease);
 a.fs.mountFile({path:a.file,bytes:new Uint8Array(bytes.length)});assert.deepEqual(a.read(0),before[0]);assert.equal(a.fs.fileBytes(a.file)[0],0);
 const excluded=setup(module,bytes,{marks:[null,'conversion','restored','port']});
 assert.equal((await shareNativePublishedResourceSnapshots(excluded.fs,excluded.registry,root)).resources,1);
 for(let i=1;i<4;i++){excluded.sources[i][0]^=255;assert.deepEqual(excluded.read(i),excluded.sources[i]);}
 const unpinned=setup(module,bytes,{pinned:false});assert.equal((await shareNativePublishedResourceSnapshots(unpinned.fs,unpinned.registry,root)).resources,0);
 const corrupt=setup(module,bytes);corrupt.sources[3][0]^=255;assert.equal((await shareNativePublishedResourceSnapshots(corrupt.fs,corrupt.registry,root)).resources,0);corrupt.sources[0][0]^=255;assert.deepEqual(corrupt.read(0),corrupt.sources[0]);
});
