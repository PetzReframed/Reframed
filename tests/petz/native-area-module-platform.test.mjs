import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaModulePlatform} from '../../web/petz/native-area-module-platform.js';
import {createNativeResourceModuleRegistry,nativeResourceModuleReferences} from '../../web/petz/native-texture-resources.js';
import {createNativeFamilyRoomResourcesFromPayload} from '../../web/petz/native-family-room-resources.js';
import {createNativeAdoptionResourcesFromPayload} from '../../web/petz/native-adoption-resources.js';
import {createNativeCircusResourcesFromPayload} from '../../web/petz/native-circus-resources.js';
import {createNativeNurseryResourcesFromPayload} from '../../web/petz/native-nursery-resources.js';
import {createNativeEditorResourcesFromPayload} from '../../web/petz/native-editor-resources.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_editor_resources import native_editor_resource_packet
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_circus_resources import native_circus_resource_packet
s=load_project_assets()
print(json.dumps([f(s) for f in [native_family_room_resource_packet,native_adoption_resource_packet,native_editor_resource_packet,native_nursery_resource_packet,native_circus_resource_packet]]))`],{encoding:'utf8',maxBuffer:128*1024*1024});assert.equal(r.status,0,r.stderr);const packets=JSON.parse(r.stdout);
for(const [index,create]of [createNativeFamilyRoomResourcesFromPayload,createNativeAdoptionResourcesFromPayload,createNativeEditorResourcesFromPayload,createNativeNurseryResourcesFromPayload,createNativeCircusResourcesFromPayload].entries())test(`original Area${index} captured exports retain owned module and construct actual auxiliary receiver`,async()=>{const registry=createNativeResourceModuleRegistry(),provider=await create({payload:packets[index],moduleRegistry:registry}),module=provider.modules[0],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},platform=createNativeAreaModulePlatform({provider,world,resourceRoot:'C:\\Petz\\Resource'}),h=platform.hostServices,before=nativeResourceModuleReferences(registry,module);assert.equal(h.loadLibraryA('C:\\Petz\\Resource\\'+module.container.replaceAll('/','\\')),module);const entry=h.getProcAddress(module,'GetSprite'),library=world.allocateNativePetConstruction(12);assert.equal(h.invokeNativeDownloadExport(module,h.getProcAddress(module,'GetDLLVersion')),0x44000004);assert.equal(h.invokeNativeDownloadExport(module,entry,{field308:5},library),null);const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=1;const receiver=h.invokeNativeDownloadExport(module,entry,info,library);assert.equal(receiver.field4,library);assert.equal(heap.bytes(receiver).length,8);assert.throws(()=>h.invokeNativeDownloadExport(module,{...entry},{field308:1},library),/canonical/);h.freeLibrary(module);assert.equal(nativeResourceModuleReferences(registry,module),before);assert.throws(()=>h.getProcAddress(module,'GetSprite'),/acquired/);});
