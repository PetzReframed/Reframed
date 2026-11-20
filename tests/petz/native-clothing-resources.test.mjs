import test from "node:test";
import assert from "node:assert/strict";
import {createHash, webcrypto} from "node:crypto";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {createNativeClothingResourcesFromPayload, loadNativeClothingResources} from "../../web/petz/native-clothing-resources.js";
import {createNativeTextureResourcesFromPayload, createNativeResourceModuleRegistry} from "../../web/petz/native-texture-resources.js";
import {createNativeModuleLoading} from "../../web/petz/native-module-loading.js";
import {createNativeLnzClothingResources} from "../../web/petz/native-lnz-clothing-resources.js";
import {createNativeModuleUnloading} from "../../web/petz/native-module-unloading.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const hash = value => createHash("sha256").update(value).digest("hex");
const clothingId = `clothing-${hash("test.clo").slice(0,16)}`;
const breedId = `cat-${hash("test.cat").slice(0,16)}`;
function fixture() {
  const bytes = new TextEncoder().encode("[Flat Clothing]\r\n[Texture List]\r\n");
  const exports = [{name:"GetDLLVersion",ordinal:1,rva:4096,offset:64}];
  const common = {container:"Petz 5 Rez.dll",size:4096,sha256:hash("common"),exports:[],exportsSha256:hash("[]"),resources:[]};
  const payload = {version:1,scope:"clothing-resources",clothingId,modules:[
    {container:"Clothes/Test.clo",size:4096,sha256:hash("clothing"),exports,exportsSha256:hash(JSON.stringify(exports)),resources:[
      {type:"CLZ",name:"HAT",language:"1033",offset:512,size:bytes.length,sha256:hash(bytes),encoded:Buffer.from(bytes).toString("base64")},
    ]},common,
  ]};
  const breed = {version:1,scope:"breed-texture-list",breedId,species:"cat",textures:[],modules:[
    {container:"Catz/Test.cat",size:4096,sha256:hash("breed"),resources:[]},
    {container:"Catz 5 Rez.dll",size:4096,sha256:hash("species"),resources:[]},common,
  ]};
  return {payload,breed,bytes};
}
const create = (payload, options = {}) => createNativeClothingResourcesFromPayload({payload,clothingId,
  moduleRegistry:createNativeResourceModuleRegistry(),resourceRoot:"C:\\Petz\\Resource",...options});

test("clothing module handles retain canonical CommonRez identity and shared cross-provider resource leases", async () => {
  const f=fixture(), moduleRegistry=createNativeResourceModuleRegistry();
  const breed=await createNativeTextureResourcesFromPayload({payload:f.breed,breedId,moduleRegistry});
  const provider=await create(f.payload,{moduleRegistry}), host=provider.hostServices;
  assert.equal(provider.modules[1],breed.modules[2]); assert.equal(provider.moduleRegistry,breed.moduleRegistry);
  const globals={field38:"C:\\Petz",field518:breed.modules[2]};
  const world={...breed.hostServices,...host,getShlGlobals:()=>globals,updateInitGasGuage(){}};
  const module=createNativeModuleLoading(world).load(null,"Resource\\Clothes\\Test.clo",0);
  assert.equal(module,provider.modules[0]); assert.equal(provider.diagnostics().outstandingModules,1);
  const token=host.getProcAddress(module,"GetDLLVersion"); assert.equal(typeof token,"object"); assert.ok(Object.isFrozen(token));
  assert.equal(host.getProcAddress(module,"getdllversion"),null);
  const resource=breed.hostServices.findResource(module,"hat","clz");
  const lease=host.loadResource(module,resource);
  assert.deepEqual(breed.hostServices.lockResource(lease),f.bytes);
  breed.hostServices.lockResource(lease)[0]=0;
  const other=host.loadResource(module,resource); assert.deepEqual(host.lockResource(other),f.bytes);
  breed.hostServices.freeResource(lease); host.freeResource(other);
  assert.equal(host.freeLibrary(module),true);
  assert.throws(()=>host.findResource(module,"HAT","CLZ"),/released module/);
  assert.equal(host.findResource(globals.field518,"MISSING","BMP"),null);
  assert.equal(provider.diagnostics().outstandingLoads,0); assert.equal(provider.diagnostics().outstandingModules,0);
  assert.equal(host.getRawMemoryLibrary,undefined); assert.equal(host.queueNativeResourceLibraryModule,undefined);
});

test("module loads count shared identity, enforce supported flags and deny foreign or unacquired release", async () => {
  const p=await create(fixture().payload), h=p.hostServices;
  const module=h.loadLibraryA("c:\\petz\\resource\\clothes\\test.clo");
  assert.equal(h.loadLibraryExA("C:\\Petz\\Resource\\Clothes\\Test.clo",null,2),module);
  assert.equal(p.diagnostics().outstandingModules,2);
  assert.equal(h.loadLibraryA("C:\\Other\\Clothes\\Test.clo"),null);
  assert.equal(h.loadLibraryA("C:\\Petz\\Resource\\Clothes\\Missing.clo"),null);
  assert.throws(()=>h.loadLibraryExA("C:\\Petz\\Resource\\Clothes\\Test.clo",{},2),/file handle/);
  assert.throws(()=>h.loadLibraryExA("C:\\Petz\\Resource\\Clothes\\Test.clo",null,0),/flags/);
  assert.throws(()=>h.freeLibrary({}),/foreign/);
  h.freeLibrary(module); assert.ok(h.getProcAddress(module,"GetDLLVersion"));
  h.freeLibrary(module); assert.throws(()=>h.freeLibrary(module),/unacquired/);
  assert.throws(()=>h.freeLibrary(p.modules[1]),/unacquired/);
});

test("packet verification rejects identity, export digest, resource bytes and duplicate identities before publishing modules", async () => {
  for (const mutate of [
    p=>{p.clothingId="clothing-0000000000000000";},
    p=>{p.modules[0].exports[0].offset=4096;},
    p=>{p.modules[0].exports[0].name="Changed";},
    p=>{p.modules[0].resources[0].encoded="A".repeat(p.modules[0].resources[0].encoded.length);},
    p=>{p.modules[0].resources.push({...p.modules[0].resources[0]});},
    p=>{p.modules[1].container="Foreign.dll";},
  ]) { const f=fixture(); mutate(f.payload); await assert.rejects(create(f.payload)); }
  await assert.rejects(createNativeClothingResourcesFromPayload({payload:fixture().payload,clothingId,resourceRoot:"C:\\Petz\\Resource"}),/module registry/);
});

test("absence of verified version export reaches actual loader cleanup and native error", async () => {
  const f=fixture(); f.payload.modules[0].exports=[]; f.payload.modules[0].exportsSha256=hash("[]");
  const p=await create(f.payload), state={code:0,parameter:""};
  const world={...p.hostServices,getShlGlobals:()=>({field38:"C:\\Petz"}),updateInitGasGuage(){},
    getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic(){}};
  assert.throws(()=>createNativeModuleLoading(world).load(null,"Resource\\Clothes\\Test.clo",0),error=>error.nativeCode===10);
  assert.equal(p.diagnostics().outstandingModules,0);
});

test("425a30 parses the module filename,479470 acquires it, and Small destruction queues its actual owner without immediate unload", async () => {
  const f=fixture(), provider=await create(f.payload), owned=new Set();
  const queue={field0:null,field4:0,field8:0,shutdownFlags:0}, exits=[];
  const shell={field38:"C:\\Petz\\Resource\\Clothes"};
  const world={...provider.hostServices,getShlGlobals:()=>shell,updateInitGasGuage:owner=>assert.equal(owner,shell),
    getNativeLnzParserLocale:()=>"C",
    allocateNativePetConstruction(size) {
      const value=size===28?{backing:new Uint8Array(size)}:Array.from({length:size/4},()=>({})); owned.add(value);return value;
    },
    freeNativePetConstruction(value) {assert.equal(owned.delete(value),true);},
    freeNativeResourceLibraryObject(value) {this.freeNativePetConstruction(value);},
    getNativeResourceLibraryModuleQueue:()=>queue,
    registerNativeExitHandler:callback=>exits.push(callback),
    reloadNativeClothingSections(_section,name,seed,library) {
      assert.equal(new TextDecoder().decode(name.subarray(0,name.indexOf(0))),"hat.clz"); assert.equal(seed,3);
      assert.equal(library.field10,provider.modules[0]);
      assert.ok(this.findResource(library.field10,"HAT","CLZ"));
      return 1; // Explicit failed-reload fixture isolates module acquisition.
    },
  };
  const unloading=createNativeModuleUnloading(world);unloading.initialize();
  const item={field0:0x5a89ac,field4:0,field8:new Uint8Array(64),field48:new Uint8Array(128)};
  const line=new TextEncoder().encode('Hat "Test.clo" "hat.clz"\0');
  assert.equal(createNativeLnzClothingResources(world).loadRow(item,line,0,{}),false);
  assert.equal(owned.size,1); assert.equal(queue.field4,1);
  assert.equal(provider.diagnostics().outstandingModules,1);
  unloading.flush(); assert.equal(provider.diagnostics().outstandingModules,0);
  exits[0](); assert.equal(owned.size,0);
});

test("fetch uses clothing identity route, snapshots before digest awaits and honors cancellation", async () => {
  const f=fixture(), moduleRegistry=createNativeResourceModuleRegistry();
  const pending=create(f.payload,{moduleRegistry});
  f.payload.modules[0].resources[0].name="MUTATED";
  const provider=await pending, module=provider.hostServices.loadLibraryA("C:\\Petz\\Resource\\Clothes\\Test.clo");
  assert.ok(provider.hostServices.findResource(module,"HAT","CLZ"));
  assert.equal(provider.hostServices.findResource(module,"MUTATED","CLZ"),null);
  const packet=fixture().payload;
  const loaded=await loadNativeClothingResources({clothingId,moduleRegistry:createNativeResourceModuleRegistry(),resourceRoot:"C:\\Petz\\Resource",
    fetchImpl:async(route)=>{assert.equal(route,`/api/native-clothing-resources/${clothingId}`);return {ok:true,json:async()=>packet};}});
  assert.equal(loaded.clothingId,clothingId);
  const controller=new AbortController(); controller.abort();
  await assert.rejects(create(packet,{signal:controller.signal}),/abort/i);
});

test("multiple preloaded clothing modules share one synchronous platform and export identity", async () => {
  const moduleRegistry=createNativeResourceModuleRegistry(), a=fixture(), b=fixture();
  b.payload.clothingId=`clothing-${hash("second.clo").slice(0,16)}`; b.payload.modules[0].container="Clothes/Second.clo";
  b.payload.modules[0].sha256=hash("second");
  const first=await create(a.payload,{moduleRegistry});
  const second=await create(b.payload,{moduleRegistry,clothingId:b.payload.clothingId});
  const module=second.hostServices.loadLibraryA("C:\\Petz\\Resource\\Clothes\\Test.clo");
  assert.equal(module,first.modules[0]);
  assert.equal(first.hostServices.getProcAddress(module,"GetDLLVersion"),second.hostServices.getProcAddress(module,"GetDLLVersion"));
  first.hostServices.freeLibrary(module); assert.equal(second.diagnostics().outstandingModules,0);
});

test("original imported clothing and breed packets share verified CommonRez and preserve every original CLZ/BMP byte", async context => {
  const root=fileURLToPath(new URL("../..",import.meta.url));
  const python=process.env.PETZ_TEST_PYTHON??path.join(root,".venv","Scripts","python.exe");
  if (!existsSync(path.join(root,"resources","petz","index.json")) || !existsSync(python)) {context.skip("Imported resources or Python unavailable");return;}
  const result=spawnSync(python,["-c","import json; from server.petz.import_assets import load_project_assets; from server.petz.native_clothing_resources import native_clothing_catalog,native_clothing_resource_packet; from server.petz.native_texture_resources import native_texture_resource_packet; s=load_project_assets(); c=native_clothing_catalog(s)['clothes'][0]; print(json.dumps({'clothing':native_clothing_resource_packet(s,c['id']),'breed':native_texture_resource_packet(s,next(iter(s.breeds)))}))"],
    {cwd:root,encoding:"utf8",maxBuffer:24*1024*1024});
  assert.equal(result.status,0,result.stderr);
  const packet=JSON.parse(result.stdout), moduleRegistry=createNativeResourceModuleRegistry();
  const breed=await createNativeTextureResourcesFromPayload({payload:packet.breed,breedId:packet.breed.breedId,moduleRegistry});
  const clothing=await create(packet.clothing,{clothingId:packet.clothing.clothingId,moduleRegistry});
  assert.equal(clothing.modules[1],breed.modules[2]);
  const module=clothing.hostServices.loadLibraryA(`C:\\Petz\\Resource\\${packet.clothing.modules[0].container.replaceAll("/","\\")}`);
  assert.equal(module,clothing.modules[0]); assert.ok(clothing.hostServices.getProcAddress(module,"GetDLLVersion"));
  for (let index=0;index<packet.clothing.modules.length;index++) for (const row of packet.clothing.modules[index].resources) {
    const owner=clothing.modules[index], resource=breed.hostServices.findResource(owner,row.name,row.type);
    const lease=clothing.hostServices.loadResource(owner,resource);
    assert.equal(hash(breed.hostServices.lockResource(lease)),row.sha256);
    assert.deepEqual(clothing.hostServices.lockResource(lease),Uint8Array.from(Buffer.from(row.encoded,"base64")));
    breed.hostServices.freeResource(lease);
  }
  clothing.hostServices.freeLibrary(module);
  assert.equal(clothing.diagnostics().outstandingModules,0); assert.equal(clothing.diagnostics().outstandingLoads,0);
});


function looseTextureFixture() {
  const bytes=new Uint8Array(1082), view=new DataView(bytes.buffer);
  bytes.set([66,77]); view.setUint32(2,bytes.length,true); view.setUint32(10,1078,true);
  view.setUint32(14,40,true); view.setInt32(18,1,true); view.setInt32(22,1,true);
  view.setUint16(26,1,true); view.setUint16(28,8,true); view.setUint32(34,4,true);
  return {bytes,row:{name:"CottonGreen.bmp",container:"Downloaded_Textures/CottonGreen.bmp",
    size:bytes.length,sha256:hash(bytes),encoded:Buffer.from(bytes).toString("base64")}};
}

test("loose textures retain filesystem identity and isolated bytes without PE resource registration", async()=>{
  const f=fixture(), loose=looseTextureFixture(); f.payload.looseTextures=[loose.row];
  const pending=create(f.payload);
  f.payload.looseTextures[0].name="changed.bmp";
  const provider=await pending;
  assert.equal(provider.modules.length,2);
  assert.equal(provider.looseTextures[0].name,"CottonGreen.bmp");
  assert.ok(Object.isFrozen(provider.looseTextures[0]));
  const path="\\resource\\Downloaded_Textures\\cottongreen.bmp";
  assert.deepEqual(provider.readLooseTexture(path),loose.bytes);
  assert.deepEqual(provider.readLooseTexture("C:/Petz/Resource/Downloaded_Textures/CottonGreen.bmp"),loose.bytes);
  provider.readLooseTexture(path)[0]=0;
  assert.deepEqual(provider.readLooseTexture(path),loose.bytes);
  for (const bad of ["CottonGreen.bmp","C:/Other/Downloaded_Textures/CottonGreen.bmp",
    "\\resource\\Downloaded_Textures\\..\\Downloaded_Textures\\CottonGreen.bmp",
    "\\resource\\Downloaded_Textures\\missing.bmp"]) assert.equal(provider.readLooseTexture(bad),null);
});

test("loose textures reject modified bytes, traversal, duplicate names and fabricated PE fields",async()=>{
  for(const mutate of [
    row=>{row.sha256="0".repeat(64);},row=>{row.container="../CottonGreen.bmp";},
    row=>{row.offset=0;},row=>{row.type="BMP";},row=>{row.name="../CottonGreen.bmp";},
    row=>{row.encoded="A".repeat(row.encoded.length);},
  ]) {const f=fixture(),loose=looseTextureFixture();mutate(loose.row);f.payload.looseTextures=[loose.row];await assert.rejects(create(f.payload));}
  const f=fixture(),loose=looseTextureFixture();f.payload.looseTextures=[loose.row,{...loose.row}];
  await assert.rejects(create(f.payload),/duplicate loose/);
});
