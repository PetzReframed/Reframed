import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {loadNativeStateNameResources} from '../../web/petz/native-state-name-resources.js';
import {createNativeApplicationSplashResources,NATIVE_APPLICATION_SPLASH_INVENTORY} from '../../web/petz/native-application-splash-resources.js';
import {createNativeApplicationResourcePlatform} from '../../web/petz/native-application-resource-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';
import {createNativeShellMediaResources} from '../../web/petz/native-shell-media-resources.js';
import {loadNativePaletteResources} from '../../web/petz/native-palette-resources.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_state_name_resources import native_state_name_sources;from server.petz.native_application_splash_resources import native_application_splash_sources;a=load_project_assets();print(json.dumps(dict(names=native_state_name_sources(a),splash=native_application_splash_sources(a))))'],{encoding:'utf8',maxBuffer:4*1024*1024});assert.equal(r.status,0,r.stderr);const payload=JSON.parse(r.stdout);
test('one original EXE module owns state names and splash resources without substituted handles or leases',async()=>{const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),names=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>payload.names})}),module=names.module,splash=await createNativeApplicationSplashResources({payload:payload.splash,module,memory}),platform=createNativeApplicationResourcePlatform({module,sources:[names,{resources:NATIVE_APPLICATION_SPLASH_INVENTORY.filter(r=>r.kind!=='file'),hostServices:splash.hostServices}],fallback:{findResource:()=>null}}),api=platform.hostServices;
 assert.equal(api.findResource(module,'TRANSLATIONKIT','TXT'),null);
 for(const [provider,id,kind]of[[names,2000,'STBL'],[splash,501,2]]){const h=api.findResource(module,id,kind);assert.equal(h,provider.hostServices.findResource(module,id,kind));const lease=api.loadResource(module,h);assert.deepEqual(api.lockResource(lease),provider.hostServices.lockResource(lease));assert.equal(api.sizeofResource(module,h),api.lockResource(lease).length);assert.throws(()=>api.sizeofResource({},h),/ownership/);api.freeResource(lease);assert.throws(()=>api.lockResource(lease),/ownership/);}
 assert.equal(platform.diagnostics().leases,0);assert.equal(splash.diagnostics().leases,0);assert.equal(names.diagnostics().outstandingLoads,0);
});
// The bundle sends these packets' rows as bytes (server/petz/native_application_bundle.py BYTE_KEYS: a byte file, which a JPEG XL form
// carries when it holds pictures): each reader takes a Uint8Array as it takes the base64 text, checked and copied.
test('the ui, splash, shell media and palette readers take the rows as bytes, as the bundle sends them, or as base64 text',async()=>{
 const s=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_application_ui_resources import native_application_ui_sources;from server.petz.native_shell_media_resources import native_shell_media_sources;from server.petz.native_palette_resources import native_palette_sources;a=load_project_assets();print(json.dumps(dict(ui=native_application_ui_sources(a),media=native_shell_media_sources(a),palette=native_palette_sources(a))))'],{encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(s.status,0,s.stderr);
 const text={...JSON.parse(s.stdout),splash:payload.splash},memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),long=row=>typeof row.encoded==='string'&&row.encoded.length>=256;
 // As the bundle writes them: canonical base64 of 256 characters or more becomes bytes; damage changes one byte of the first.
 const sent=(value,damage=false)=>({...value,resources:value.resources.map((row,i)=>{if(!long(row))return row;const bytes=new Uint8Array(Buffer.from(row.encoded,'base64'));if(damage&&i===value.resources.findIndex(long))bytes[bytes.length>>1]^=1;return{...row,encoded:bytes};})});
 let rows=0;
 for(const [key,make] of[['ui',(value,module)=>createNativeApplicationUiResources({module,payload:value})],['splash',(value,module)=>createNativeApplicationSplashResources({module,payload:value,memory})]]){
  const ma={},mb={},a=await make(text[key],ma),b=await make(sent(text[key]),mb);
  for(const row of text[key].resources){assert.deepEqual(b.resourceBytes(mb,row.kind,row.name),a.resourceBytes(ma,row.kind,row.name),key+' '+row.kind+'/'+row.name);if(long(row))rows++;}
  await assert.rejects(make(sent(text[key],true),{}),/digest/,key);
 }
 const ma={},mb={},a=await createNativeShellMediaResources({payload:text.media,module:ma}),b=await createNativeShellMediaResources({payload:sent(text.media),module:mb});
 for(const row of text.media.resources){const bytes=(api,module)=>{const h=api.hostServices,lease=h.loadResource(module,h.findResource(module,Number(row.name),2)),out=h.lockResource(lease).slice();h.freeResource(lease);return out;};assert.deepEqual(bytes(b,mb),bytes(a,ma),'media '+row.name);rows++;}
 await assert.rejects(createNativeShellMediaResources({payload:sent(text.media,true),module:{}}));
 const json=value=>async()=>({ok:true,json:async()=>value}),p1=await loadNativePaletteResources({fetchImpl:json(text.palette)}),p2=await loadNativePaletteResources({fetchImpl:json(sent(text.palette))});
 for(const [path,mode] of[['\\Art\\palette.bmp','rb'],['\\Art\\pal.out','rt']]){assert.deepEqual(p2.hostServices.getNativeApplicationPaletteSource(path,mode),p1.hostServices.getNativeApplicationPaletteSource(path,mode));rows++;}
 await assert.rejects(loadNativePaletteResources({fetchImpl:json(sent(text.palette,true))}),/mismatch/);
 assert.ok(rows>=20,String(rows));
});
