import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeAreaCaseMovement} from '../../web/petz/native-area-case-movement.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runNativeStartupFixture} from './native-startup-fixture.js';import {createHash} from 'node:crypto';
import {installOriginalCaseCatalog} from './native-case-catalog-fixture.js';
import {createNativeCaseResourcesFromPayload} from '../../web/petz/native-case-resources.js';
import {createNativeCaseStartup} from '../../web/petz/native-case-startup.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
const result=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_case_resources import native_case_resource_packet;from server.petz.native_palette_resources import native_palette_sources;from server.petz.native_case_toy_resources import native_case_toy_resource_packet;from dataclasses import asdict;from server.petz.scp import ScriptLibrary;from server.petz.native_texture_resources import native_startup_resource_packet;from server.petz.native_state_name_resources import native_state_name_sources;from server.petz.native_adoption_resources import native_adoption_resource_packet;a=load_project_assets();print(json.dumps(dict(case=native_case_resource_packet(a),palette=native_palette_sources(a),toys=native_case_toy_resource_packet(a),startup=native_startup_resource_packet(a,"cat-767cdc04a0d124a6"),names=native_state_name_sources(a),commands=[asdict(v) for v in ScriptLibrary(a).specs()],adoption=native_adoption_resource_packet(a))))'],{encoding:'utf8',maxBuffer:48*1024*1024});assert.equal(result.status,0,result.stderr);const packets=JSON.parse(result.stdout);
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
test('original Case startup loads real skin, Door and all cat/dog/combined default toy Filmstrips with owned modules',async context=>{
 await runNativeStartupFixture({source:packets,assert,digest:value=>createHash('sha256').update(value).digest('hex')},true,true,async input=>{
  const{world,heap,provider,shell}=input,resources=await createNativeCaseResourcesFromPayload({payload:packets.case,moduleRegistry:provider.moduleRegistry}),files=createBrowserReadonlyFilePlatform({files:[{path:text(shell.field38)+'\\Skinz\\Default.bmp',bytes:resources.getFileBytes('Skinz/Default.bmp')}]});Object.assign(world,files.hostServices);
  world.getNativeBitmapDibPalette=()=>Buffer.from(packets.palette.resources.find(x=>x.kind==='BMP').encoded,'base64').subarray(54,1078);
  for(const name of ['AreaCaseRecenter','AreaCaseDoor','CaseStartup','CaseInitialization','CaseSkinLoading','CaseSkinFrame','CaseGeometry','CaseOptions','DownloadFilmstrip'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
  const exits=[];world.registerNativeExitHandler=f=>{exits.push(f);return 0;};const v=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(12)));v.pointers.add(0);const queue=v.record(0,12);queue.shutdownFlags=0;world.getNativeResourceLibraryModuleQueue=()=>queue;const unloading=createNativeModuleUnloading(world);unloading.initialize();
  const catalog=await installOriginalCaseCatalog(input,packets.toys);assert.equal(world.global66a34c,12);world.global6658d0=heap.registerStaticStorage(new Uint8Array(0x3000));createNativeOptionStorage(world).initialize(world.global6658d0);
  for(const mode of [0,1,2]){
   const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,value)=>values.set(k,value)},options=createBrowserOptionPlatform({namespace:'case-original-'+mode,storage}),optionFiles=createBrowserOptionFilePlatform({storage,namespace:'case-files-'+mode,keysDirectory:text(shell.field38)+'\\Resource\\Keys',fallback:files.hostServices});Object.assign(world,options.hostServices,optionFiles.hostServices);const modulePathBuffer=heap.registerStaticStorage(new Uint8Array(260));world.getNativeModulePathBuffer=()=>modulePathBuffer;shell.field278=mode;
   const automatic=[],before=heap.stackDiagnostics().frames;world.getNativeDoorInitializationScratch=(_actor,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));automatic.push(raw);return raw;};
   const startup=createNativeCaseStartup(world,heap.registerStaticStorage(new Uint8Array(16)));startup.initialize();const actor=startup.start(),s=actor.execution,expected=NATIVE_CASE_DEFAULT_TOYS[mode];
   assert.equal(world.global66ab54,actor);assert.equal(s.field3dcc,expected.length);assert.equal(s.field3dd8,expected.length);assert.equal(s.field3c24.field14c,47);
   // Port toolbar: the 108 px block is centred on the real Door, in the same place in both sizes.
   {const geometry=createNativeCaseGeometry(world),frames=createNativeFilmstripFrames(world),door=s.field3dc4.execution,v=createNativeHeapRecordViews(heap,actor),strip=s.field3c24,keep=[s.field3c60,strip.field112];
    for(const size of[0,1]){s.field3c60=size;strip.field112=frames.find(strip,size?'SizeBA':'SizeAA');geometry.update(actor,1);const left=v.record(0x3ca4,16).field0,right=v.record(0x3cc4,16).field8;assert.equal(right-left,108);assert.equal(door.field148-door.field140,84);assert.equal(door.field140-s.field140,21);assert.equal(left+right,door.field140+door.field148,'block centre is the Door centre in size '+size);}
    s.field3c60=keep[0];strip.field112=keep[1];geometry.update(actor,1);}
   const center=[Math.trunc(((s.field140+s.field148)|0)/2),Math.trunc(((s.field144+s.field14c)|0)/2)];createNativeAreaCaseMovement(world).recenter(actor);assert.equal(s.flag43a8,1);assert.deepEqual([Math.trunc(((s.field140+s.field148)|0)/2),Math.trunc(((s.field144+s.field14c)|0)/2)],center);const rows=nativeLoadInfoRows(s.field3dc8);assert.deepEqual(Array.from({length:s.field3dcc},(_,i)=>text(rows[i].field202)).sort(),[...expected].sort());
   for(let i=0;i<s.field3dd8;i++){const strip=heap.readPointer(s.field3dd4,i*4);assert.ok(strip);assert.equal(strip.field4,null);assert.equal(strip.field110,1);assert.ok(strip.field148.field88>0);}
   const retiredStrips=Array.from({length:s.field3dd8},(_,i)=>heap.readPointer(s.field3dd4,i*4)),retiredSprites=retiredStrips.flatMap(strip=>strip.field148.field0===1?Array.from(strip.field148.field84).slice(0,strip.field148.field88):[]),retiredStacks=retiredStrips.map(strip=>strip.field114);
   world.getNativeCaseHistoryStackBytes=n=>new Uint8Array(n).fill(0xa5);let historyCalls=0;world.runNativeCaseBaseHistory=()=>{historyCalls++;};
   createNativeCasePhases(world).history(actor);delete world.runNativeCaseBaseHistory;
   assert.equal(historyCalls,1);assert.equal(s.flag3de0,0);assert.equal(s.field3dcc,expected.length);assert.equal(s.field3dd8,expected.length);
   for(const old of [...retiredStrips,...retiredSprites,...retiredStacks])if(old!==null)assert.throws(()=>heap.bytes(old),`retired ${retiredStrips.includes(old)?"strip":retiredStacks.includes(old)?"stack":"sprite"} mode ${mode}`);
   assert.equal(s.field3dc4.execution.field3b64,s.field3430);assert.equal(heap.readPointer(s.field3430.field110,s.field3e00*4),s.field3dc4);assert.ok(values.size>0);const savedCount=new Uint8Array(4);assert.equal(createNativeOptionStorage(world).read(world.global6658d0,'Case ListSize',savedCount,4,4,false),true);assert.equal(new DataView(savedCount.buffer).getInt32(0,true),expected.length);const savedNames=new Uint8Array(expected.length*260);assert.equal(createNativeOptionStorage(world).read(world.global6658d0,'Case NameInfo',savedNames,savedNames.length,3,false),true);assert.deepEqual(Array.from({length:expected.length},(_,i)=>text(savedNames.subarray(i*260,(i+1)*260))),[...expected]);
   unloading.flush();assert.equal(catalog.platform.diagnostics().outstandingModules,0);assert.equal(catalog.toys.diagnostics().outstandingLoads,0);assert.equal(files.diagnostics().openFiles,0);assert.equal(optionFiles.diagnostics().openFiles,0);
   for(const raw of automatic.reverse())heap.releaseStackStorage(raw);assert.equal(heap.stackDiagnostics().frames,before);
  }
  assert.equal(catalog.platform.diagnostics().loads,42);assert.equal(catalog.platform.diagnostics().releases,42);for(const exit of exits.reverse())exit();assert.equal(heap.stackDiagnostics().frames,0);
 });
});
