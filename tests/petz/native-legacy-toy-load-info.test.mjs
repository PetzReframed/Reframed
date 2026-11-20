import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeResourceLibrary,createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_LEGACY_TOY_LOAD_INFO,nativeLegacyToyLoadInfoRecord,nativeLegacyToyLoadInfoId,createNativeLegacyToyLoadInfo} from '../../web/petz/native-legacy-toy-load-info.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLoadInfoReading} from '../../web/petz/native-load-info-reading.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions} from '../../web/petz/native-case-options.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';

const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// The legacy downloads are the tree's tracked record of them (tests/petz/legacy_downloads.py: resources/petz/index.json); their files are read from the built asset directory.
const skip=existsSync('resources/petz/index.json')?false:'the built asset directory (python -m tools.petz.assets build) is missing';
const original=skip?[]:JSON.parse(execFileSync('.venv/Scripts/python.exe',['-c',`
from pathlib import Path
import json,base64,hashlib
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.additional_assets import load_identity
from tests.petz.legacy_downloads import legacy_downloads
names=[Path(r['destination']).name for r in legacy_downloads() if r['destination'].endswith('.toy')]
names += ['Scarecrow Ragdoll.toy','Nest Bed.toy','Surprise.toy','Unicorn.toy','Bug Barn.toy']
if game_file('Resource/Toyz/Roach Motel.toy').exists(): names.append('Roach Motel.toy')
out=[]
for name in dict.fromkeys(names):
 p=game_file('Resource/Toyz')/name;pe=PeFile(p)
 out.append(dict(container='Toyz/'+name,sha256=hashlib.sha256(pe.data).hexdigest(),records=load_identity(p)['records'],strings=base64.b64encode(pe.get('6','63')).decode(),data=base64.b64encode(pe.get('10','1003')).decode()))
print(json.dumps(out))
`],{encoding:'utf8'}));
const sources=original.map(row=>({...row,strings:new Uint8Array(Buffer.from(row.strings,'base64')),data:new Uint8Array(Buffer.from(row.data,'base64'))}));
const legacy=module=>NATIVE_LEGACY_TOY_LOAD_INFO.some(row=>row.container===module.container&&row.sha256===module.sha256);
const path=module=>'\\Resource\\'+module.container.replaceAll('/','\\');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),vector={field0:null,field4:0,field8:0};let leases=0;
 const world={...heap.hostServices,...nativePetSaveOutputHostServices,...nativePetSaveInputHostServices,
  getNativeLoadInfoStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>null,updateInitGasGuage(){},
  mapNativeLoadInfoId(){throw Error('Descriptor adaptation must not use actor ID allocation');},
  findResource:(module,id,type)=>type===6&&id===63?module.strings:type===10&&id===1003?module.data:null,
  sizeofResource:(_module,row)=>row.length,loadResource(_module,row){leases++;return row;},lockResource:row=>row,freeResource(){leases--;}};
 const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=l=>libraries.clone(l);world.getRawMemoryLibraryHandles=l=>libraries.handles(l);
 const native=createNativeBreedLoadInfo(world,heap),adapted=createNativeLegacyToyLoadInfo(world,heap);
 function parse(module,useLegacy=legacy(module)){return(useLegacy?adapted:native).parse(vector,2,path(module),createBorrowedNativeResourceLibrary([module]));}
 function registry(){world.global66a348=vector.field0;world.global66a34c=vector.field4;world.global66a350=vector.field8;return createNativeDownloadRegistry(world,heap);}
 return{heap,world,vector,native,parse,registry,rows:()=>nativeLoadInfoRows(vector.field0).slice(0,vector.field4),dispose(){if(vector.field0)world.freeNativePetConstruction(vector.field0);assert.equal(leases,0);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().allocatedBytes,0);}};
}

test('versioned IDs adapt only five exact source records, never arbitrary modules/selectors/names',{skip},()=>{
 assert.equal(NATIVE_LEGACY_TOY_LOAD_INFO.length,12);
 const moved=NATIVE_LEGACY_TOY_LOAD_INFO.flatMap(module=>module.records.filter(r=>r.id!==r.originalId).map(r=>[module.container,r.selector,r.originalId,r.id]));
 assert.deepEqual(moved,[['Toyz/Dogbed.toy',0,10183,14000],['Toyz/Exotic Seeds I.toy',0,10185,14001],['Toyz/Skateboard.toy',0,10178,14002],['Toyz/Snow Globe.toy',0,10177,14003],['Toyz/Vacuum.toy',0,10184,14004]]);
 for(const module of NATIVE_LEGACY_TOY_LOAD_INFO)for(const r of module.records){
  assert.equal(nativeLegacyToyLoadInfoId(module,r.selector,r.internalName,r.originalId),r.id);
  assert.throws(()=>nativeLegacyToyLoadInfoId({...module,sha256:'0'.repeat(64)},r.selector,r.internalName,r.originalId),/reviewed module/);
  assert.throws(()=>nativeLegacyToyLoadInfoId(module,r.selector,r.internalName+'x',r.originalId),/source record/);
  assert.throws(()=>nativeLegacyToyLoadInfoId(module,r.selector,r.internalName,r.originalId+1),/source record/);
  assert.throws(()=>nativeLegacyToyLoadInfoRecord(module,99),/selector/);
  assert.ok(Object.isFrozen(r));
 }
 const roach=NATIVE_LEGACY_TOY_LOAD_INFO.find(r=>r.container==='Toyz/Roach Motel.toy');assert.equal(roach.records[0].id,11000);
});

test('real original resources coexist in either catalog order with stable IDs, original categories and unchanged bytes',{skip},()=>{
 const preserved=sources.map(s=>s.data.slice()),snapshots=[];
 for(const order of [sources,[...sources].reverse()]){
  const f=fixture();for(const source of order)assert.equal(f.parse(source),true,source.container);
  const registry=f.registry(),snapshot=[];
  for(const source of sources)for(const [selector,r]of source.records.entries()){
   const row=registry.findPath(2,path(source),selector),id=legacy(source)?nativeLegacyToyLoadInfoRecord(source,selector).id:r.numericId;
   assert.ok(row);assert.equal(row.field0,id);assert.equal(row.field308,selector);assert.equal(row.field314,r.category);assert.equal(text(row.field202),path(source));
   snapshot.push([source.container,selector,row.field0]);
  }
  assert.equal(new Set(f.rows().map(r=>r.field0)).size,f.vector.field4);
  snapshots.push(snapshot);f.dispose();
 }
 assert.deepEqual(snapshots[0],snapshots[1]);sources.forEach((s,i)=>assert.deepEqual(s.data,preserved[i]));
});

test('default native duplicate behavior remains unchanged; adapted duplicate is also rejected',{skip},()=>{
 const f=fixture(),stock=sources.find(r=>r.container.endsWith('Scarecrow Ragdoll.toy')),dog=sources.find(r=>r.container==='Toyz/Dogbed.toy');
 assert.equal(f.parse(stock),true);assert.equal(f.parse(dog,false),false);assert.equal(f.vector.field4,1);
 assert.equal(f.parse(dog),true);assert.equal(f.parse(dog),false);assert.deepEqual(f.rows().map(r=>r.field0),[10183,14000]);f.dispose();
});

test('legacy flags2 retain the original shell eligibility gate independently of species mode',{skip},()=>{
 const source=sources.find(row=>row.container==='Toyz/Menorah.toy');
 for(const species of[0,1,2])for(const state of[0,1]){
  const f=fixture();f.world.getShlGlobals=()=>({field30:state,field278:species});
  assert.equal(f.parse(source),state!==0);if(state)assert.equal(f.rows()[0].field314,2);f.dispose();
 }
});

test('native LoadInfo writer and fresh reader retain adapted ID, path and secondary selector',{skip},()=>{
 const f=fixture();for(const source of sources)assert.equal(f.parse(source),true);f.registry();
 const writer=createNativePetSaveWriting(f.world),reader=createNativeLoadInfoReading(f.world);
 for(const row of f.rows()){
  const output=createNativePetSaveOutput();writer.writeLoadInfo(row,output);const bytes=output.copyBytes();assert.equal(bytes.length,0x330);
  const raw=f.world.allocateNativePetConstruction(0x430),stream=createNativePetSaveInput(bytes);reader.read(raw,stream);const restored=nativeLoadInfoStorage(raw);
  assert.equal(stream.position,bytes.length);assert.deepEqual(raw.subarray(0,0x330),row.backing.subarray(0,0x330));
  const found=f.registry().findPath(2,restored.field202,restored.field308);assert.equal(found.field0,restored.field0);
  f.world.freeNativePetConstruction(raw);
 }f.dispose();
});

test('real Case option restore keeps colliding stock and adapted legacy rows by persisted filename',{skip},()=>{
 const f=fixture();for(const source of sources)assert.equal(f.parse(source),true);f.registry();
 const selected=f.rows().filter(r=>r.field314&2),names=[...new Set(selected.map(r=>text(r.field202)))],nameBytes=new Uint8Array(names.length*260);
 names.forEach((name,i)=>nameBytes.set(new TextEncoder().encode(name+'\0'),i*260));
 const world=f.world,loads=[],writes=[],shell={field278:9,flag2c4:0};let storedNames=nameBytes.slice();Object.assign(world,{nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getShlGlobals:()=>shell,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n),
  regOpenKeyExA:(a,b,c,d,h)=>{h.field0='options';return 0;},regCloseKey:()=>0,
  regQueryValueExA:(h,name,z,t,out)=>{if(name==='Case ListSize'){new DataView(out.buffer,out.byteOffset).setInt32(0,names.length,true);return 0;}if(name==='Case NameInfo'){out.set(nameBytes.length>2048?new TextEncoder().encode('C:\\fixture\\Case.lkv\0'):storedNames);return 0;}return 2;},
  fopen:(name,mode)=>{assert.equal(name,'C:\\fixture\\Case.lkv');return{mode};},fread:(out,size,count,file)=>{assert.equal(file.mode,'rb');out.set(storedNames);return count;},fgetc:()=>-1,fclose:()=>0,
  fwrite:(bytes,size,count,file)=>{assert.equal(file.mode,'wb');storedNames=bytes.slice(0,size*count);return count;},
  regCreateKeyExA:(a,b,c,d,e,g,k,h)=>{h.field0='options';return 0;},regSetValueExA:(h,name,z,type,bytes,size)=>{writes.push([name,bytes.slice(0,size)]);return 0;},
  loadNativeCaseFilmstripDownload:(type,name,selector)=>{assert.equal(type,3);const row=f.registry().findPath(2,name,selector);assert.ok(row);loads.push([text(name),selector,row.field0]);return{row};},castNativeCaseFilmstripDownload:value=>value});
 const constructionOwners=new Set(),free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{constructionOwners.delete(f.heap.owner(p));free(p);};
 const constructorWorld=Object.create(world);constructorWorld.allocateNativePetConstruction=n=>{const p=world.allocateNativePetConstruction(n);constructionOwners.add(f.heap.owner(p));return p;};
 const raw=world.allocateNativePetConstruction(0x43bc),actor=createNativeCaseConstruction(constructorWorld).construct(raw);world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);
 const frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);
 actor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:frame}]}};
 createNativeCaseOptions(world).load(actor);const s=actor.execution;
 assert.equal(s.field3dcc,selected.length);assert.deepEqual(nativeLoadInfoRows(s.field3dc8).slice(0,s.field3dcc).map(r=>[text(r.field202),r.field308,r.field0]),selected.map(r=>[text(r.field202),r.field308,r.field0]));
 assert.deepEqual(loads,selected.map(r=>[text(r.field202),r.field308,r.field0]));assert.deepEqual(nameBytes.length>2048?storedNames:writes.find(([n])=>n==='Case NameInfo')[1],nameBytes);assert.equal(f.heap.stackDiagnostics().frames,0);
 // The test isolates downloaded Case artwork, not descriptor storage or option logic.
 // Fixture cleanup releases constructor allocations; it is not a Case destructor test.
 for(const owner of[s.field3dc8,s.field3dd4,world.global6658d0,raw])if(owner)world.freeNativePetConstruction(owner);
 for(const owner of [...constructionOwners].reverse())world.freeNativePetConstruction(owner);
 f.dispose();
});
