import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CUSTOM_BREED_LIMITS,CustomBreedError,customBreedSha256,readBreedModule,matchBreedParent,matchBreedProgram,inspectCustomBreedFile,customBreedClash,buildBreedStartupPacket} from '../web/custom-breed-file.js';
import {NATIVE_BREED_CODE_EVIDENCE,NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../web/native-breed-code-evidence.js';
import {createNativeStartupResourcesFromPayload} from '../web/native-texture-resources.js';
import {makeHexedBreed,recolourBallz,breedResource,breedLnzText} from './custom-breed-fixture.mjs';
import {prepareNativeCustomBreeds} from '../web/native-custom-breeds.js';
import {createNativeBreedStartupDispatch} from '../web/native-breed-dispatch.js';
import {createNativeBreedModulePlatform} from '../web/native-breed-module-platform.js';
import {getNativeBreedVtableEvidence,isNativeBreedChildDigest,nativeBreedEvidenceForDigest,admitNativeBreedChild} from '../web/native-breed-startup-values.js';
import {createNativeResourceModuleRegistry} from '../web/native-texture-resources.js';
import {gameFiles} from './game-files.mjs';

const root=fileURLToPath(new URL('..',import.meta.url)),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const available=existsSync(`${root}/.venv/Scripts/python.exe`)&&existsSync(`${root}/assets/index.json`);
// Every stock breed in one request (one Python process, the pictures decoded together), the first time one is needed.
const stocks=new Map(),stock=name=>{if(!stocks.size){const names=JSON.parse(readFileSync(`${root}/assets/index.json`,'utf8')).modules.map(r=>r.install).filter(n=>/^Resource\/(Catz|Dogz)\//.test(n));gameFiles(...names).forEach((bytes,i)=>stocks.set(names[i].split('/').pop(),bytes));}return stocks.get(name).slice();};
const refusal=(run,code)=>assert.throws(run,error=>error instanceof CustomBreedError&&error.code===code,code);
const python=(script,maxBuffer)=>{const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',script],{cwd:root,encoding:'utf8',maxBuffer});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);};
const HEAD='import json\nfrom petz.import_assets import load_project_assets\nfrom petz.native_texture_resources import native_startup_resource_packet\ns=load_project_assets()\n';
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
