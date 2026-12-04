import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {closeSync,existsSync,openSync,readFileSync,readSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CUSTOM_BREED_LIMITS,CustomBreedError,customBreedSha256,readBreedModule,matchBreedParent,matchBreedProgram,inspectCustomBreedFile,customBreedClash,buildBreedStartupPacket} from '../../web/petz/custom-breed-file.js';
import {NATIVE_BREED_CODE_EVIDENCE,NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';
import {createNativeStartupResourcesFromPayload} from '../../web/petz/native-texture-resources.js';
import {makeHexedBreed,recolourBallz,breedResource,breedLnzText} from './custom-breed-fixture.mjs';
import {prepareNativeCustomBreeds} from '../../web/petz/native-custom-breeds.js';
import {prepareCustomBreedFile} from '../../web/petz/custom-breed-file.js';
import {createNativeBreedStartupDispatch} from '../../web/petz/native-breed-dispatch.js';
import {createNativeBreedModulePlatform} from '../../web/petz/native-breed-module-platform.js';
import {getNativeBreedVtableEvidence,isNativeBreedChildDigest,nativeBreedEvidenceForDigest,admitNativeBreedChild} from '../../web/petz/native-breed-startup-values.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {gameFiles} from './game-files.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url)),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const available=existsSync(`${root}/.venv/Scripts/python.exe`)&&existsSync(`${root}/resources/petz/index.json`);
// Every stock breed in one request (one Python process, the pictures decoded together), the first time one is needed.
const stocks=new Map(),stock=name=>{if(!stocks.size){const names=JSON.parse(readFileSync(`${root}/resources/petz/index.json`,'utf8')).modules.map(r=>r.install).filter(n=>/^Resource\/(Catz|Dogz)\//.test(n));gameFiles(...names).forEach((bytes,i)=>stocks.set(names[i].split('/').pop(),bytes));}return stocks.get(name).slice();};
const refusal=(run,code)=>assert.throws(run,error=>error instanceof CustomBreedError&&error.code===code,code);
const python=(script,maxBuffer)=>{const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',script],{cwd:root,encoding:'utf8',maxBuffer});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);};
const HEAD='import json\nfrom server.petz.import_assets import load_project_assets\nfrom server.petz.native_texture_resources import native_startup_resource_packet\ns=load_project_assets()\n';
// The server's packets for every shipped breed, each row without its bytes except the shared definitions the builder reads.
let reference=null;
const serverPackets=()=>reference??=python(HEAD+"out=[]\nfor i in s.breeds:\n p=native_startup_resource_packet(s,i)\n p['breedModule']={}\n for k,m in enumerate(p['modules']):\n  for r in m['resources']:\n   if not (k and r['type']=='LNZ'): del r['encoded']\n for key in ('restored','port'):\n  for r in p.get(key,[]): del r['encoded']\n out.append(p)\nprint(json.dumps(out))",256*1024*1024);
const bare=packet=>({...packet,breedModule:{},modules:packet.modules.map((module,index)=>({...module,resources:module.resources.map(row=>{const {encoded,...rest}=row;return index&&row.type==='LNZ'?{...rest,encoded:typeof encoded==='string'?encoded:Buffer.from(encoded).toString('base64')}:rest;})}))});
const hexcat=(options={})=>makeHexedBreed(stock('Calico.cat'),{parentName:'Calico',name:'Hexcat',id:21001,...options});

test('the synchronous SHA-256 equals the platform digest at every padding boundary',()=>{
 for(const size of [0,1,55,56,57,63,64,65,119,120,121,1000,65537]){const bytes=Uint8Array.from({length:size},(_,i)=>i*31+size&255);assert.equal(customBreedSha256(bytes),hash(bytes),String(size));}
});

test('the reader refuses truncated, foreign and out-of-bounds modules without reading outside the file',context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const calico=stock('Calico.cat');
 refusal(()=>readBreedModule(new Uint8Array(100)),'size');
 refusal(()=>readBreedModule(new Uint8Array(CUSTOM_BREED_LIMITS.fileBytes+1)),'size');
 refusal(()=>readBreedModule(new Uint8Array(4096)),'module');
 refusal(()=>readBreedModule('MZ'),'file');
 const view=bytes=>new DataView(bytes.buffer),pe=view(calico).getUint32(60,true),optional=pe+24,table=optional+view(calico).getUint16(pe+20,true);
 // Every prefix of the file fails with a CustomBreedError, never another exception.
 for(const length of [512,pe+8,table,table+40,0x1000,0x7000,0x7010,0x7100,calico.length-0x1ba31-0x2000-1])assert.throws(()=>inspectCustomBreedFile('Calico.cat',calico.slice(0,length)),CustomBreedError,String(length));
 const edit=(offset,value,code)=>{const copy=calico.slice();view(copy).setUint32(offset,value,true);refusal(()=>readBreedModule(copy),code);};
 edit(60,0xfffffff0,'module');edit(pe,0x4551,'module');edit(optional+92,2,'module');edit(optional+112,0x70000000,'module');
 edit(table+3*40+16,0x7fffffff,'module');           //.rsrc stored size past the end of the file
 edit(table+3*40+12,0x3000,'module');               //.rsrc over .rdata
 edit(0x7000+12,0xffffffff,'resources');             //entry counts
 edit(0x7000+16+4,0x80000000,'resources');           //the first type's directory is the root again: too deep
 edit(0x7000+16+4,0x8fffffff,'resources');           //a directory outside the resource section
 const module=readBreedModule(calico);
 assert.deepEqual(module.sections.map(s=>s.name),['.text','.rdata','.data','.rsrc','.reloc']);
 assert.equal(module.resources.length,65);
 for(const r of module.resources)assert.ok(r.offset>=0x7000&&r.offset+r.size<=0x7000+0x75000);
});

test('each shipped module is its own parent, and a changed program byte has none',context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 for(const row of NATIVE_BREED_CODE_EVIDENCE){const bytes=stock(row.name);assert.equal(hash(bytes),row.sha256);assert.equal(matchBreedParent(readBreedModule(bytes),bytes),row);}
 const calico=stock('Calico.cat'),row=NATIVE_BREED_CODE_EVIDENCE.find(r=>r.name==='Calico.cat'),starts=[0x1000,0x3000,0x6000];
 const patched=(offset,value)=>{const copy=calico.slice();copy[offset]=value;return copy;},parent=bytes=>matchBreedParent(readBreedModule(bytes),bytes);
 const masked=offset=>row.masks.some(([section,at,length])=>offset>=starts[section]+at&&offset<starts[section]+at+length);
 for(const offset of [0x1000,0x1440,0x1000+row.sections[0][2]-1,0x3000,0x3000+row.sections[1][2]-1,0x6000,0x6638,0x6000+row.sections[2][2]-1]){assert.ok(!masked(offset));refusal(()=>parent(patched(offset,calico[offset]^1)),'code');}
 // Allowed: the name strings (printable), the debug directory, section padding, headers, resources, relocations, trailing bytes.
 for(const [section,offset,length,kind]of row.masks){
  const at=starts[section]+offset,copy=patched(at,kind?0xff:0x58);copy[at+length-1]=kind?0:0x58;assert.equal(parent(copy),row);
  if(!kind)for(const bad of [0,0x1f,0x7f,0xe9])refusal(()=>parent(patched(at,bad)),'code');
 }
 for(const offset of [0x1000+row.sections[0][2],0x58,0x8000,0x7c010,calico.length-1])assert.equal(parent(patched(offset,calico[offset]^0x55)),row);
});

test('the browser-built packet of every shipped breed equals the server packet',context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const packets=serverPackets();assert.equal(packets.length,32);let most=0;
 for(const expected of packets){
  const name=expected.modules[0].container.split('/')[1],bytes=stock(name),built=buildBreedStartupPacket({fileName:name,bytes,stockPackets:packets});
  for(const row of built.modules[0].resources){assert.equal(hash(row.encoded),row.sha256);assert.deepEqual(row.encoded,bytes.slice(row.offset,row.offset+row.size));}
  assert.deepEqual(built.breedModule.encoded,bytes);
  const {restored,port,...rest}=expected; //port extras the server adds beside the unchanged Pig and Bunny modules
  assert.deepEqual(bare(built),rest,name);
  most=Math.max(most,built.modules.reduce((n,m)=>n+m.resources.length,0));
 }
 context.diagnostic(`largest shipped packet: ${most} of ${CUSTOM_BREED_LIMITS.resources} rows`);
});

test('a hexed breed is accepted with its own identity and resources, edited in place and rebuilt',context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const packets=serverPackets(),original=packets.find(p=>p.modules[0].container==='Catz/Calico.cat'),keys=module=>module.resources.map(r=>r.type+':'+r.name);
 for(const resize of [false,true]){
  const hexed=hexcat({resize,lnz:{CA:text=>recolourBallz(text,85,!resize)+(resize?'\r\n;a longer definition\r\n':'')}}),info=inspectCustomBreedFile('Hexcat.cat',hexed);
  assert.deepEqual({...info,resources:null,sha256:null,size:null},{fileName:'Hexcat.cat',species:'cat',folder:'Catz',path:'C:\\Petz\\Resource\\Catz\\Hexcat.cat',container:'Catz/Hexcat.cat',size:null,sha256:null,parent:'Calico.cat',
   parentSha256:NATIVE_BREED_CODE_EVIDENCE.find(r=>r.name==='Calico.cat').sha256,petz4:false,breedName:'Hexcat',petName:'Jester',listedName:'Hexcat',id:21001,replaces:null,palette:null,resources:null});
  assert.equal(info.sha256,hash(hexed));assert.equal(info.size,hexed.length);assert.equal(info.resources.LNZ,2);assert.equal(info.resources.WAV,56);
  assert.equal(readBreedModule(hexed).sections.length,resize?6:5);
  const packet=buildBreedStartupPacket({fileName:'Hexcat.cat',bytes:hexed,stockPackets:packets});
  assert.equal(packet.modules[0].container,'Catz/Hexcat.cat');assert.equal(packet.breedId,`cat-${hash('hexcat.cat').slice(0,16)}`);
  assert.deepEqual(packet.lnz,{entry:'CA.lnz',entries:['CA.lnz']});
  assert.match(String.fromCharCode(...packet.modules[0].resources.find(r=>r.type==='LNZ'&&r.name==='CA').encoded),/\[Ballz Info\]\r\n85,/);
  assert.deepEqual(packet.modules.map(keys),original.modules.map(keys));
 }
});

function lightCalico(context,withFactoryRows=false){
 const prepared=`${root}/build/resources/petz/native-application`,resource=`${process.env.PETZ_GAME_DIR??root+'/build/resources/petz/source'}/Resource`;
 if(!existsSync(`${prepared}/manifest.json`)||!existsSync(`${resource}/Catz/Calico.cat`)){context.skip('Prepared application and original Calico required');return;}
 const manifest=JSON.parse(readFileSync(`${prepared}/manifest.json`,'utf8'));
 const metadata=manifest.entries.find(row=>row.key==='breeds');
 const parentPacket=JSON.parse(readFileSync(`${prepared}/${metadata.file}`,'utf8')).find(row=>row.modules[0].container==='Catz/Calico.cat');
 // Packet construction reads only shared LNZ contents. All other shared rows are carried as metadata.
 for(const module of parentPacket.modules.slice(1)){
  if(withFactoryRows)module.resources=module.resources.filter(row=>row.type==='LNZ'||row.name==='CAT'&&['BHD','SCP'].includes(row.type));
  for(const row of module.resources.filter(row=>withFactoryRows||row.type==='LNZ')){
  const fd=openSync(`${resource}/${module.container}`,'r');
  try{
   row.encoded=new Uint8Array(row.size);
   assert.equal(readSync(fd,row.encoded,0,row.size,row.offset),row.size);
   assert.equal(hash(row.encoded),row.sha256);
  }finally{closeSync(fd);}
  }
 }
 const calico=new Uint8Array(readFileSync(`${resource}/Catz/Calico.cat`));
 assert.equal(hash(calico),parentPacket.modules[0].sha256);
 return {calico,parentPacket};
}
test('private adoption fixture retains the stock Poodle program and adds the original-format Dexdog identity',context=>{
 const source=`${process.env.PETZ_GAME_DIR??root+'/build/resources/petz/source'}/Resource/Dogz/Poodle.dog`;
 if(!existsSync(source)){context.skip('Original Poodle.dog required');return;}
 const parent=new Uint8Array(readFileSync(source));
 const original=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.name==='Poodle.dog');
 assert.equal(hash(parent),original.sha256);assert.equal(original.id,1016);
 const bytes=makeHexedBreed(parent,{parentName:'Poodle',name:'Dexdog',id:21002});
 const info=inspectCustomBreedFile('Dexdog.dog',bytes);
 assert.deepEqual([info.parent,info.species,info.listedName,info.id,info.container,info.replaces],
  ['Poodle.dog','dog','Dexdog',21002,'Dogz/Dexdog.dog',null]);
});

test('checked breed preparation preserves the original packet and rechecks changed bytes and identity clashes',context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {calico,parentPacket}=fixture;
 const renamed=name=>makeHexedBreed(calico,{parentName:'Calico',name,id:21001});
 const bytes=renamed('Hexcat'),fileName='Hexcat.cat',options={fileName,bytes,stockPackets:[parentPacket]};
 const {description,packet}=prepareCustomBreedFile(options);
 assert.deepEqual(description,inspectCustomBreedFile(fileName,bytes));
 assert.deepEqual(packet,buildBreedStartupPacket(options));
 assert.equal(description.sha256,hash(bytes));assert.equal(description.id,21001);
 assert.deepEqual(packet.breedModule.encoded,bytes);
 const other=inspectCustomBreedFile('Hexdog.cat',renamed('Hexdog'));
 refusal(()=>prepareCustomBreedFile({...options,stockPackets:null},[other]),'id-clash');
 const code=readBreedModule(bytes).sections.find(s=>s.name==='.text');
 bytes[code.offset]^=1;
 refusal(()=>prepareCustomBreedFile(options),'code');
 assert.equal(hash(packet.breedModule.encoded),description.sha256);
});

test('independent breed packs mount original names immutably and retain local and peer identities',async context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {calico,parentPacket}=fixture;
 const breed=(name,id)=>({fileName:name+'.cat',bytes:makeHexedBreed(calico,{parentName:'Calico',name,id})});
 const local=breed('Hexcat',21001),peer=breed('Hexdog',21002);
 const owner=await prepareNativeCustomBreeds({payload:{breeds:[parentPacket]},files:[local]});
 const {mountModPacks}=await import('../../web/petz/browser-mod-runtime.js');
 const {createBrowserRuntimeFilesystem}=await import('../../web/petz/browser-runtime-filesystem.js');
 const folder='C:\\Petz\\Resource\\Catz',fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',folder],currentDirectory:'C:\\Petz'});
 const pack=(key,files)=>({key:key+'@1.0.0',manifest:{name:{en:key},dependencies:[]},
  content:files.map(({fileName})=>({type:'breeds',path:'assets/breeds/'+fileName,target:key+':'+fileName.split('.')[0].toLowerCase()})),
  files:files.map(({fileName,bytes})=>['assets/breeds/'+fileName,bytes])});
 const replacement={fileName:'Calico.cat',bytes:makeHexedBreed(calico,{parentName:'Calico',lnz:{CA:text=>recolourBallz(text,85)}})};
 const bound=[];
 const packs=[pack('local.clash',[local]),pack('stock.clash',[replacement]),pack('first.pack',[peer]),
  pack('duplicate.pack',[peer]),pack('id.clash',[breed('Newcat',21003),breed('Kitten',21002)])];
 const result=await mountModPacks(packs,fs,{bindBreeds:async(key,files)=>{
  await owner.addPack(key,files,entry=>{bound.push([entry.pack,entry.description.id]);return entry;});
 }});
 assert.deepEqual(result.mounted.map(row=>row.key),['first.pack@1.0.0']);
 assert.deepEqual(result.failed.map(row=>row.key),['local.clash@1.0.0','stock.clash@1.0.0','duplicate.pack@1.0.0','id.clash@1.0.0']);
 assert.deepEqual(bound,[['first.pack@1.0.0',21002]]);
 assert.deepEqual(owner.added().map(entry=>entry.description.fileName),['Hexcat.cat','Hexdog.cat']);
 owner.mounted(owner.added()[0]);
 assert.deepEqual(owner.snapshot().mounted.map(row=>row.fileName),['Hexcat.cat']);
 assert.deepEqual(result.breeds,[{pack:'first.pack@1.0.0',label:'hexdog',path:folder+'\\Hexdog.cat'}]);
 assert.equal(hash(fs.fileBytes(result.breeds[0].path)),hash(peer.bytes));
 assert.equal(fs.hostServices.fopen(result.breeds[0].path,'wb'),null);
 for(const filename of ['Calico.cat','Hexcat.cat','Newcat.cat','Kitten.cat'])assert.equal(fs.fileExists(folder+'\\'+filename),false);
});

test('damaged local breed inventory signals pack startup while retaining readable local files',async()=>{
 const {loadBrowserLocalBreedFiles}=await import('../../web/petz/browser-local-files-store.js');
 const bytes=new Uint8Array([1]),files=[{folder:'catz',name:'Hexcat.cat',bytes}];
 for(const [folder,expected] of [['palettes',false],['dogz',true],['catz',true]]){
  let damaged=false,closed=false;
  const open=async()=>({loadFiles:async()=>({files,damaged:[{folder,name:'damaged'}]}),close(){closed=true;}});
  const rows=await loadBrowserLocalBreedFiles({open,onDamagedBreeds:()=>{damaged=true;}});
  assert.deepEqual(rows,[{fileName:'Hexcat.cat',bytes}]);assert.equal(damaged,expected);assert.equal(closed,true);
 }
});

test('additive breed selection sees verified local identities and retail adoption names before mounting',async context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {memoryIndexedDB}=await import('./local-files-idb-model.mjs');
 const {openBrowserLocalFilesStore,readBrowserLocalBreedInventory}=await import('../../web/petz/browser-local-files-store.js');
 const {additiveBreedClash}=await import('../../web/petz/custom-breed-file.js');
 const model=memoryIndexedDB(),options={indexedDB:model.indexedDB};
 assert.deepEqual(await readBrowserLocalBreedInventory(options),[]);
 const bytes=makeHexedBreed(fixture.calico,{parentName:'Calico',name:'Hexcat',id:21001});
 const local=await openBrowserLocalFilesStore(options);
 try{await local.put({folder:'catz',name:'Hexcat.cat',bytes,stat:{ctime:1,mtime:1}});}finally{local.close();}
 const occupied=await readBrowserLocalBreedInventory(options);
 assert.deepEqual(occupied,[{fileName:'Hexcat.cat',id:21001,listedName:'Hexcat',petz4:false}]);
 const peer=inspectCustomBreedFile('Hexdog.cat',makeHexedBreed(fixture.calico,{parentName:'Calico',name:'Hexdog',id:21002}));
 assert.equal(additiveBreedClash(peer,occupied),null);
 for(const [overlap,code,detail]of [[{fileName:'HEXCAT.CAT'},'name-clash','Hexcat.cat'],[{id:21001},'id-clash','Hexcat.cat'],
  [{listedName:'heXCat'},'name-clash','Hexcat.cat'],[{listedName:'cAliCo'},'name-clash','Calico.cat']]){
  assert.deepEqual(additiveBreedClash({...peer,...overlap},occupied),{code,detail});
 }
 const stored=model.data.bytes;
 stored.set('catz\\hexcat.cat',new Blob([new Uint8Array([0])]));
 await assert.rejects(readBrowserLocalBreedInventory(options),error=>error.code==='stored');
});

test('a failed Local Files migration keeps the original breed database for a retry',async context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {memoryIndexedDB}=await import('./local-files-idb-model.mjs');
 const {openBrowserCustomBreedStore}=await import('../../web/petz/browser-custom-breed-store.js');
 const {migrateBrowserCustomBreedFiles,openBrowserLocalFilesStore}=await import('../../web/petz/browser-local-files-store.js');
 const old=memoryIndexedDB(),local=memoryIndexedDB(),indexedDB=old.indexedDB,deleted=[];
 indexedDB.deleteDatabase=name=>{deleted.push(name);const request={};queueMicrotask(()=>request.onsuccess());return request;};
 const original=await openBrowserCustomBreedStore({indexedDB});
 const bytes=makeHexedBreed(fixture.calico,{parentName:'Calico',name:'Hexcat',id:21004});
 try{await original.put({fileName:'Hexcat.cat',bytes});}finally{original.close();}
 let blocked=true;
 async function open(){
  const store=await openBrowserLocalFilesStore({indexedDB:local.indexedDB});
  if(!blocked)return store;
  return {...store,async put(){throw Object.assign(Error('Selected pack owns Hexcat'),{code:'breed:id-clash'});}};
 }
 const first=await migrateBrowserCustomBreedFiles({indexedDB,open});
 assert.deepEqual(first,{moved:0,left:[{name:'Hexcat.cat',code:'breed:id-clash'}]});
 assert.deepEqual(deleted,[]);
 blocked=false;
 const existing=await open(),other=makeHexedBreed(fixture.calico,{parentName:'Calico',name:'Hexcat',id:21005});
 try{
  await existing.put({folder:'catz',name:'Hexcat.cat',bytes:other,stat:{mtime:1,ctime:1}});
  assert.deepEqual(await migrateBrowserCustomBreedFiles({indexedDB,open}),{moved:0,left:[{name:'Hexcat.cat',code:'exists'}]});
  assert.deepEqual(deleted,[]);
  assert.deepEqual((await existing.read('catz\\hexcat.cat')).bytes,other);
  await existing.put({folder:'catz',name:'Hexcat.cat',bytes,replace:true,stat:{mtime:1,ctime:1}});
 }finally{existing.close();}
 assert.deepEqual(await migrateBrowserCustomBreedFiles({indexedDB,open}),{moved:0,left:[]});
 assert.deepEqual(deleted,['petz-custom-breeds.v1']);
 const destination=await open();
 try{assert.deepEqual((await destination.read('catz\\hexcat.cat')).bytes,bytes);}finally{destination.close();}
});

test('an opted-in local breed archive reopens at its native path after the installer closes and intake is disabled',async context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {idbModel}=await import('../shared/mod-music-idb-model.mjs');
 const {createBrowserModService}=await import('../../web/petz/browser-mod-service.js');
 const {startBrowserModRuntime}=await import('../../web/petz/browser-mod-runtime.js');
 const {createBrowserRuntimeFilesystem}=await import('../../web/petz/browser-runtime-filesystem.js');
 const {buildPack,buildArchive,png,tone,ENGINE}=await import('./mod-pack-fixture.mjs');
 const {lockManager}=await import('./mod-service-fixture.mjs');
 const indexedDB=idbModel().indexedDB,locks=lockManager();
 const id='demo.hexcat',path='assets/breeds/Hexcat.cat',target=id+':adopt';
 const bytes=makeHexedBreed(fixture.calico,{parentName:'Calico',name:'Hexcat',id:21004});
 const picture=png();
 const pack=await buildPack({id,files:{[path]:bytes,'preview.png':picture,'notices/LICENSE.txt':new TextEncoder().encode('Fixture data.')},rows:{[path]:{type:'breeds',target}},edit:m=>{m.preview='preview.png';}});
 const file=(await buildArchive(pack)).file();
 const config={enabled:true,localImport:true,engineVersion:ENGINE};
 const saved=new Set(),installer=allowBreedPacks=>createBrowserModService({config:{...config,allowBreedPacks},indexedDB,locks,breedInventory:async()=>[],withPetBreedPaths:action=>action(saved)});
 const disabled=await installer(false);
 try{await assert.rejects(disabled.importLocal(file),error=>error.code==='unsupported-type');}finally{disabled.close();}
 const enabled=await installer(true);
 try{assert.equal((await enabled.importLocal(file)).enabled,true);}finally{enabled.close();}
 const folder='C:\\Petz\\Resource\\Catz',fs=createBrowserRuntimeFilesystem({files:[],directories:[folder],currentDirectory:'C:\\Petz'});
 let port;
 class Channel{constructor(){port=this;}postMessage(){}close(){}}
 const start=allowBreedPacks=>startBrowserModRuntime({filesystem:fs,configuration:{mods:{...config,allowBreedPacks},modsSession:'boot'},indexedDB,locks,Channel,bindBreeds:async(key,files)=>{
  assert.equal(key,pack.key);assert.deepEqual(files.map(f=>f.fileName),['Hexcat.cat']);assert.deepEqual(files[0].bytes,bytes);
 }});
 try{
  const report=await start(false);assert.deepEqual(report.failed,[]);assert.equal(report.breeds[0].path,folder+'\\Hexcat.cat');
  assert.deepEqual(fs.fileBytes(report.breeds[0].path),bytes);
 }finally{port?.onmessage({data:{session:'boot',type:'release'}});}
 const reopened=await installer(false);
 try{
  const selected=await reopened.backupSelection();
  const plan=await reopened.planBackupSelection(selected);
  assert.equal(plan.ready,true);assert.equal(plan.changed,false);
  assert.equal((await reopened.applyBackupSelection(selected,{expectedRevision:plan.revision})).changed,false);
  saved.add('c:\\petz\\resource\\catz\\hexcat.cat');
  // Restore the earlier selection after enabling an unrelated song. The
  // original breed stays selected throughout; no intake permission is needed.
  const song=await buildPack({id:'demo.melody',files:{'assets/music/melody.wav':tone(.02),'notices/LICENSE.txt':new TextEncoder().encode('Fixture.')}});
  assert.equal((await reopened.importLocal((await buildArchive(song)).file())).enabled,true);
  const both=await reopened.backupSelection();
  const previous=await reopened.planBackupSelection(selected);
  assert.deepEqual(previous.removed,[song.key]);assert.equal(previous.ready,true);
  assert.deepEqual((await reopened.applyBackupSelection(selected,{expectedRevision:previous.revision})).keys,[pack.key]);
  const addSong=await reopened.planBackupSelection(both);
  assert.equal(addSong.ready,true);assert.deepEqual(addSong.removed,[]);
  assert.deepEqual((await reopened.applyBackupSelection(both,{expectedRevision:addSong.revision})).keys,both.order);
  await reopened.disable(song.key);
  await assert.rejects(reopened.disable(pack.key),error=>error.code==='saved-breed-in-use');
  await assert.rejects(reopened.importLocal(file),error=>error.code==='unsupported-type');
  const {memoryIndexedDB}=await import('./local-files-idb-model.mjs');
  const {openBrowserLocalFilesStore}=await import('../../web/petz/browser-local-files-store.js');
  const {readSelectedModBreedInventory}=await import('../../web/petz/browser-mod-store.js');
  const local=await openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB,
   configuration:{mods:{...config,allowBreedPacks:false}},locks,selectedBreedInventory:()=>readSelectedModBreedInventory(indexedDB)});
  try{await assert.rejects(local.put({folder:'catz',name:'Hexcat.cat',bytes,stat:{mtime:1,ctime:1}}),error=>error.code==='breed:name-clash');}
  finally{local.close();}
  saved.clear();await reopened.disable(pack.key);assert.deepEqual((await reopened.state()).active,[]);
  assert.deepEqual(await reopened.preview(pack.key),picture);
  const refused=await reopened.planBackupSelection(both);
  assert.equal(refused.ready,false);assert.deepEqual(refused.issues,[{key:pack.key,code:'unsupported-type'}]);
  await assert.rejects(reopened.applyBackupSelection(both,{expectedRevision:refused.revision}),error=>error.code==='unsupported-type');
  assert.deepEqual((await reopened.state()).active,[]);
  await assert.rejects(reopened.enable(pack.key),error=>error.code==='unsupported-type');
 }finally{reopened.close();}
});

test('breed pack store rechecks late Local Files ownership, selected peers and the publishing revision',async context=>{
 const fixture=lightCalico(context);if(!fixture)return;
 const {idbModel}=await import('../shared/mod-music-idb-model.mjs');
 const {memoryIndexedDB}=await import('./local-files-idb-model.mjs');
 const {openBrowserLocalFilesStore,readBrowserLocalBreedInventory}=await import('../../web/petz/browser-local-files-store.js');
 const {createModPackStore,openModPackBackend,readSelectedModBreedInventory}=await import('../../web/petz/browser-mod-store.js');
 const {buildPack,buildArchive,ENGINE}=await import('./mod-pack-fixture.mjs');
 const {lockManager}=await import('./mod-service-fixture.mjs');
 const localOptions={indexedDB:memoryIndexedDB().indexedDB},modIDB=idbModel().indexedDB;
 const backend=await openModPackBackend({indexedDB:modIDB}),locks=lockManager();
 const local=await openBrowserLocalFilesStore({...localOptions,allowBreedPacks:true,locks,selectedBreedInventory:()=>{
  assert.equal(locks.held.get('petz-mods.breed-owners.v1')?.mode,'exclusive');
  return readSelectedModBreedInventory(modIDB);
 }});
 const store=createModPackStore(backend,{allowBreedPacks:true,locks,breedInventory:()=>readBrowserLocalBreedInventory(localOptions)});
 const bytes=name=>makeHexedBreed(fixture.calico,{parentName:'Calico',name,id:21001});
 async function stage(id,name,expectedRevision){
  const path='assets/breeds/'+name.toLowerCase()+'.cat';
  const pack=await buildPack({id,files:{[path]:bytes(name),'notices/LICENSE.txt':new TextEncoder().encode('Fixture data.')},
   rows:{[path]:{type:'breeds',target:id+':offer'}}});
  const archive=await buildArchive(pack);
  await store.stage(pack.input(),{expectedRevision,origin:{source:'local',packageBytes:archive.bytes.length,packageSha256:archive.sha256}});
  return pack.key;
 }
 const reason=code=>error=>error.code===code;
 try{
  const first=await stage('demo.one','Hexcat',0),second=await stage('demo.two','Hexdog',1);
  const options={currentEngineVersion:ENGINE,expectedRevision:2};
  await assert.rejects(createModPackStore(backend,{allowBreedPacks:true}).inspectSelection([first],options),reason('breed-inventory'));
  await assert.rejects(store.inspectSelection([first,second],options),reason('path-collision'));
  const lock=await store.inspectSelection([first],options);assert.deepEqual(lock.order,[first]);
  await local.put({folder:'catz',name:'Hexdog.cat',bytes:bytes('Hexdog'),stat:{ctime:1,mtime:1}});
  await assert.rejects(store.select([first],options),reason('path-collision'));
  assert.deepEqual((await store.overview()).entries,[]);
  await local.remove('catz\\hexdog.cat');
  await store.select([second],options);
  await assert.rejects(store.select([first],options),reason('revision-conflict'));
  assert.deepEqual((await store.overview()).entries.map(row=>row.key),[second]);
  const blocked={folder:'catz',name:'Hexcat.cat',bytes:bytes('Hexcat'),stat:{ctime:2,mtime:2}};
  await assert.rejects(local.put(blocked),reason('breed:id-clash'));
  const restored={...blocked,key:'catz\\hexcat.cat',size:blocked.bytes.length,id:hash(blocked.bytes)};
  await assert.rejects(local.restoreFiles([restored]),reason('breed:id-clash'));
  assert.deepEqual(await local.list(),[]);
  const {restoreBrowserPlayerBackup,exportBrowserPlayerBackup}=await import('../../web/petz/browser-player-backup.js');
  const source=await openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB});
  const writes=[];
  const empty={loadFiles:async()=>[],restoreFiles:async entries=>{writes.push(entries);return{imported:entries.length};}};
  const player={pets:empty,photos:empty,playscenes:empty};
  let legacy,locked;
  try{
   await source.put(blocked);
   legacy=(await exportBrowserPlayerBackup({...player,localFiles:source})).file;
   locked=(await exportBrowserPlayerBackup({...player,localFiles:source,loadModLock:()=>lock})).file;
  }finally{source.close();}
  const noClose=()=>assert.fail('a known owner collision must be reported before native Close');
  await assert.rejects(restoreBrowserPlayerBackup({...player,file:legacy,localFiles:local,beforeRestore:noClose}),reason('breed:id-clash'));
  await assert.rejects(restoreBrowserPlayerBackup({...player,file:locked,localFiles:local,beforeRestore:noClose,
   prepareMods:async(_lock,_savedPets,incomingLocalBreeds)=>{
    const opts={...options,expectedRevision:3,incomingLocalBreeds};
    // Candidate one has the same physical filename. The current selection two
    // has a different filename with the same embedded native ID.
    for(const key of [first,second])await assert.rejects(store.inspectSelection([key],opts),reason('path-collision'));
    await assert.rejects(store.select([first],opts),reason('path-collision'));
    return{filesOnly:true};
   }}),reason('breed:id-clash'));
  assert.deepEqual(writes,[]);
  assert.deepEqual((await store.overview()).entries.map(row=>row.key),[second]);
  await store.select([],{...options,expectedRevision:3});
  // A different tab can change selection during native Close. Recheck before
  // restoring pets/photos even when the archive carries no Mods section.
  await assert.rejects(restoreBrowserPlayerBackup({...player,file:legacy,localFiles:local,beforeRestore:async()=>{
   await store.select([second],{...options,expectedRevision:4});return true;
  }}),reason('breed:id-clash'));
  assert.deepEqual(writes,[]);assert.deepEqual(await local.list(),[]);
  await store.select([],{...options,expectedRevision:5});
  assert.equal((await local.restoreFiles([restored])).imported,1);
  assert.deepEqual(await local.incomingBreedInventory([restored]),[]);
 }finally{local.close();backend.close();}
});

test('failed second native breed binding releases both identities for a same-name pack with different bytes',async context=>{
 const fixture=lightCalico(context,true);if(!fixture)return;
 const {calico,parentPacket}=fixture;
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
 const {createNativeSharedWorldRouting}=await import('../../web/petz/native-shared-world-routing.js');
 const registry=createNativeResourceModuleRegistry(),memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const routing=createNativeSharedWorldRouting({...memory.hostServices},memory,{moduleRegistry:registry});
 const owner=await prepareNativeCustomBreeds({payload:{breeds:[parentPacket]}});
 const breed=(name,id)=>({fileName:name+'.cat',bytes:makeHexedBreed(calico,{parentName:'Calico',name,id})});
 const registered=[];
 async function bind(entry,onRollback){
  const provider=await createNativeStartupResourcesFromPayload({payload:entry.packet,breedId:entry.packet.breedId,moduleRegistry:registry,onRollback});
  if(entry.pack==='bad'&&registered.length===1){
   // The provider is already interned here. Exercise the original factory's own digest check.
   return routing.registerStartupProvider({...provider,breedModuleBytes:new Uint8Array(1)},onRollback);
  }
  const bound=await routing.registerStartupProvider(provider,onRollback);
  registered.push(bound);
  return bound;
 }
 await assert.rejects(owner.addPack('bad',[breed('Hexcat',21001),breed('Hexdog',21002)],bind),/verified shipped breed module/);
 assert.equal(registered.length,1);
 const stale=registered[0].provider.modules[0];
 assert.throws(()=>registry.hostServices.findResource(stale,'CA','LNZ'),/foreign module/);
 assert.deepEqual(owner.added(),[]);
 const good=await owner.addPack('good',[breed('Hexcat',21003),breed('Hexdog',21004)],bind);
 assert.deepEqual(owner.added().map(entry=>entry.description.id),[21003,21004]);
 for(const {provider,factory} of good){
  assert.equal(factory.tables.root.module,provider.modules[0]);
  assert.ok(registry.hostServices.findResource(provider.modules[0],'CA','LNZ'));
 }
});

test('identity rules: names, IDs, species, replacement and the files the port keeps for itself',context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const calico=stock('Calico.cat');
 refusal(()=>inspectCustomBreedFile('Calico.cat',calico),'unchanged');
 refusal(()=>inspectCustomBreedFile('Other.cat',hexcat()),'name-mismatch');
 refusal(()=>inspectCustomBreedFile('Hexcat.dog',hexcat()),'species');
 for(const name of ['Hexcat','Hexcat.toy','..\\Hexcat.cat','He:cat.cat','Hexc\u00e9t.cat',' Hexcat.cat','x'.repeat(97)+'.cat',null])refusal(()=>inspectCustomBreedFile(name,hexcat()),'file-name');
 for(const id of [0,-1,32768,70000])refusal(()=>inspectCustomBreedFile('Hexcat.cat',hexcat({id})),'id-range');
 refusal(()=>inspectCustomBreedFile('Hexcat.cat',hexcat({id:1006})),'id-taken');
 refusal(()=>inspectCustomBreedFile('Calico.cat',makeHexedBreed(calico,{parentName:'Calico',id:5000})),'replace-id');
 assert.equal(inspectCustomBreedFile('calico.CAT',makeHexedBreed(calico,{parentName:'Calico',lnz:{CA:text=>recolourBallz(text,85)}})).replaces,'Calico.cat');
 refusal(()=>inspectCustomBreedFile('Hares.cat',makeHexedBreed(stock('Bunny.cat'),{parentName:'Bunny',name:'Hares',id:21002,rename:false})),'parent-special');
 refusal(()=>inspectCustomBreedFile('Hog.dog',makeHexedBreed(stock('Pig.dog'),{parentName:'Pig',name:'Hog',id:21003,rename:false})),'parent-special');
 // Text and pictures must be what the loader accepts; the breed record must be the one the catalog reads.
 {const copy=hexcat(),r=breedResource(copy,'LNZ','CA');copy[r.offset+10]=0xe9;refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'lnz');}
 {const copy=hexcat(),r=breedResource(copy,'BMP','JESTER');copy[r.offset+14]=41;refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'picture');}
 {const copy=hexcat(),r=breedResource(copy,'10','1003');new DataView(copy.buffer).setInt32(r.offset,2,true);refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'identity');}
 {const copy=hexcat(),r=breedResource(copy,'10','1003');new DataView(copy.buffer).setInt32(r.offset+72,9,true);refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'identity');}
 {const copy=hexcat(),r=breedResource(copy,'LNZ','CA'),at=breedLnzText(copy,'CA').indexOf('[Ballz Info]');copy.set(Uint8Array.from('[Ballz Xnfo]',c=>c.charCodeAt(0)),r.offset+at);refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'lnz');}
 // A resource the program names by a fixed path, renamed in the resource directory.
 {const copy=hexcat(),wide=Uint8Array.from([...'CAKIT'].flatMap(c=>[c.charCodeAt(0),0]));let count=0;
  for(let at=0x7000;at<0xa000;at++){let same=true;for(let i=0;i<wide.length&&same;i++)same=copy[at+i]===wide[i];if(same){copy[at+8]=0x58;count++;}}
  assert.equal(count,1);refusal(()=>inspectCustomBreedFile('Hexcat.cat',copy),'resource-missing');}
 const a=inspectCustomBreedFile('Hexcat.cat',hexcat()),b=inspectCustomBreedFile('Hexdog.cat',hexcat({name:'Hexdog'})),c=inspectCustomBreedFile('Hexdog.cat',hexcat({name:'Hexdog',id:21005}));
 assert.deepEqual(customBreedClash(b,[a]),{code:'id-clash',detail:'Hexcat.cat'});assert.equal(customBreedClash(c,[a]),null);assert.equal(customBreedClash(a,[a,c]),null);
});

test('the loader takes the built packet of a hexed breed beside the shipped ones',async context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const packets=python(HEAD+"print(json.dumps([native_startup_resource_packet(s,i) for i,(k,p) in s.breeds.items() if p.name in ('Calico.cat','Tabby.cat')]))",128*1024*1024);
 const hexed=hexcat({resize:true,lnz:{CA:text=>recolourBallz(text,85)}}),packet=buildBreedStartupPacket({fileName:'Hexcat.cat',bytes:hexed,stockPackets:packets});
 const first=await createNativeStartupResourcesFromPayload({payload:packets[0],breedId:packets[0].breedId});
 const provider=await createNativeStartupResourcesFromPayload({payload:packet,breedId:packet.breedId,moduleRegistry:first.moduleRegistry});
 assert.equal(provider.modules[1],first.modules[1]);assert.equal(provider.modules[2],first.modules[2]);assert.notEqual(provider.modules[0],first.modules[0]);
 assert.equal(hash(provider.breedModuleBytes),hash(hexed));
 const host=provider.hostServices,handle=host.findResource(provider.modules[0],'CA','LNZ'),lease=host.loadResource(provider.modules[0],handle);
 assert.match(String.fromCharCode(...host.lockResource(lease).subarray(0,20000)),/\[Ballz Info\]\r\n85,/);host.freeResource(lease);
});

test('a starting game prepares stored breed files, admits each as the child of its parent and leaves a bad one out',async context=>{
 if(!available){context.skip('Imported resources unavailable');return;}
 const breeds=python(HEAD+"print(json.dumps([native_startup_resource_packet(s,i) for i,(k,p) in s.breeds.items() if p.name in ('Calico.cat','Tabby.cat')]))",128*1024*1024),payload={breeds};
 const calico=stock('Calico.cat'),added=hexcat({resize:true,lnz:{CA:text=>recolourBallz(text,145)}}),replacing=makeHexedBreed(calico,{parentName:'Calico',lnz:{CA:text=>recolourBallz(text,85,true)}});
 const changed=added.slice();changed[0x1440]^=1;
 // A module that was not admitted has no evidence: the reconstructed dispatcher refuses it.
 const registry=createNativeResourceModuleRegistry(),first=await createNativeStartupResourcesFromPayload({payload:breeds[0],breedId:breeds[0].breedId,moduleRegistry:registry});
 const loose=buildBreedStartupPacket({fileName:'Hexcat.cat',bytes:hexcat({id:21009}),stockPackets:breeds}),stranger=await createNativeStartupResourcesFromPayload({payload:loose,breedId:loose.breedId});
 assert.equal(nativeBreedEvidenceForDigest(stranger.modules[0].sha256),null);
 await assert.rejects(createNativeBreedStartupDispatch(stranger.modules[0],stranger.breedModuleBytes,{}),/verified shipped breed module/);
 assert.throws(()=>admitNativeBreedChild(first.modules[0].sha256,first.modules[0].sha256),/unchanging child parentage/);
 assert.throws(()=>admitNativeBreedChild(stranger.modules[0].sha256,'0'.repeat(64)),/child and shipped parent digests/);
 const owner=await prepareNativeCustomBreeds({payload,files:[{fileName:'Hexcat.cat',bytes:added},{fileName:'Calico.cat',bytes:replacing},{fileName:'Hexdog.cat',bytes:hexcat({name:'Hexdog'})},{fileName:'Broken.cat',bytes:changed},{fileName:'Short.cat',bytes:new Uint8Array(10)}]});
 assert.deepEqual(owner.snapshot(),{mounted:[],failed:[{fileName:'Hexdog.cat',code:'id-clash',detail:'Hexcat.cat'},{fileName:'Broken.cat',code:'code',detail:''},{fileName:'Short.cat',code:'size',detail:'10'}],palettes:[]});
 assert.deepEqual(owner.added().map(entry=>entry.description.fileName),['Hexcat.cat']);
 assert.equal(owner.replacement(breeds.find(p=>p.modules[0].container==='Catz/Tabby.cat')),null);
 const own=owner.replacement(breeds.find(p=>p.modules[0].container==='Catz/Calico.cat'));assert.equal(own.description.replaces,'Calico.cat');assert.equal(own.packet.modules[0].container,'Catz/Calico.cat');
 // The child resolves to its parent's evidence through every reconstructed table, under its own module identity.
 const entry=owner.added()[0];assert.ok(isNativeBreedChildDigest(entry.description.sha256));
 const provider=await createNativeStartupResourcesFromPayload({payload:entry.packet,breedId:entry.packet.breedId,moduleRegistry:registry});
 const dispatch=await createNativeBreedStartupDispatch(provider.modules[0],provider.breedModuleBytes,{}),parent=await createNativeBreedStartupDispatch(first.modules[0],first.breedModuleBytes,{});
 assert.equal(dispatch.evidence,parent.evidence);assert.equal(dispatch.evidence.name,'Calico.cat');
 assert.equal(dispatch.vtable.module,provider.modules[0]);assert.notEqual(dispatch.vtable,parent.vtable);assert.equal(dispatch.vtable.rva,parent.vtable.rva);
 assert.equal(getNativeBreedVtableEvidence(dispatch.vtable).name,'Calico.cat');
 // The module platform answers LoadLibraryA for the child's own path only.
 const factory=module=>({tables:{root:module===provider.modules[0]?dispatch.vtable:parent.vtable},getSprite(){}});
 const platform=createNativeBreedModulePlatform({moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource',breeds:[{provider:first,factory:factory(first.modules[0])},{provider,factory:factory(provider.modules[0])}],world:{}});
 assert.ok(platform.handlesPath('c:\\petz\\resource\\catz\\hexcat.cat'));assert.ok(platform.handlesPath('C:\\Petz\\Resource\\Catz\\Calico.cat'));assert.ok(!platform.handlesPath('C:\\Petz\\Resource\\Catz\\Hexdog.cat'));
 const module=platform.hostServices.loadLibraryA('C:\\Petz\\Resource\\Catz\\Hexcat.cat');assert.equal(module,provider.modules[0]);
 assert.equal(platform.hostServices.getProcAddress(module,'GetSprite').rva,parent.evidence.getSpriteRva);platform.hostServices.freeLibrary(module);
 owner.mounted(entry);owner.fail(own,Error('later'));
 assert.deepEqual(owner.snapshot().mounted.map(d=>d.fileName),['Hexcat.cat']);assert.deepEqual(owner.snapshot().failed.at(-1),{fileName:'Calico.cat',code:'load',detail:'later'});
});

test('a file that carries a Petz 4 breed program is the child of the Petz 5 breed of its name',async context=>{
 const petz4=process.env.PETZ4_GAME_DIR;
 if(!available||!petz4||!existsSync(`${petz4}/Resource/Catz/Persian.cat`)){context.skip('Set PETZ4_GAME_DIR to a Petz 4 installation');return;}
 const old=name=>new Uint8Array(readFileSync(`${petz4}/Resource/${name.endsWith('.cat')?'Catz':'Dogz'}/${name}`));
 assert.equal(NATIVE_PETZ4_BREED_CODE_EVIDENCE.length,22);
 for(const row of NATIVE_PETZ4_BREED_CODE_EVIDENCE){
  const bytes=old(row.name),found=matchBreedProgram(readBreedModule(bytes),bytes);
  assert.equal(hash(bytes),row.sha256,row.name);assert.equal(found.petz4,true);assert.equal(found.parent,NATIVE_BREED_CODE_EVIDENCE.find(r=>r.name===row.name));
  // No Petz 5 file is taken for a Petz 4 one.
  assert.equal(matchBreedProgram(readBreedModule(stock(row.name)),stock(row.name)).petz4,false);
 }
 // A hexed Petz 4 Persian under its shipped name and ID takes the Petz 5 Persian's place, with its own LNZ and palette name.
 const persian=old('Persian.cat'),hexed=makeHexedBreed(persian,{parentName:'Persian',lnz:{PR:text=>'[Palette]\r\nFestive\r\n\r\n'+recolourBallz(text,145)}}),info=inspectCustomBreedFile('Persian.cat',hexed);
 assert.deepEqual([info.parent,info.petz4,info.replaces,info.id,info.palette,info.breedName],['Persian.cat',true,'Persian.cat',1003,'Festive','Persian']);
 const renamed=inspectCustomBreedFile('Pershex.cat',makeHexedBreed(persian,{parentName:'Persian',name:'Pershex',id:21010}));
 assert.deepEqual([renamed.parent,renamed.petz4,renamed.replaces,renamed.id],['Persian.cat',true,null,21010]);
 for(const name of ['Bunny.cat','Pig.dog'])refusal(()=>inspectCustomBreedFile(name,old(name)),'parent-special');
 const broken=hexed.slice();broken[0x1400]^=1;refusal(()=>inspectCustomBreedFile('Persian.cat',broken),'code');
 const packets=serverPackets(),packet=buildBreedStartupPacket({fileName:'Persian.cat',bytes:hexed,stockPackets:packets}),shipped=packets.find(p=>p.modules[0].container==='Catz/Persian.cat');
 assert.equal(packet.modules[0].container,'Catz/Persian.cat');assert.notEqual(packet.modules[0].sha256,shipped.modules[0].sha256);
 assert.deepEqual(packet.modules.slice(1).map(m=>m.resources.map(r=>r.type+':'+r.name)),shipped.modules.slice(1).map(m=>m.resources.map(r=>r.type+':'+r.name)));
 // What the Petz 5 Persian's program names is all in the Petz 4 file; only the Petz 5 file's second picture is not.
 const keys=m=>new Set(m.resources.map(r=>r.type+':'+r.name));
 assert.deepEqual([...keys(shipped.modules[0])].filter(k=>!keys(packet.modules[0]).has(k)),['BMP:PERSA']);
});
