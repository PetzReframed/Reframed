import {createNativeFrameUpdate} from '../../web/petz/native-frame-update.js';
import {createNativeFramePointVirtuals} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativeFrameUpdateVirtuals} from '../../web/petz/native-frame-update-virtuals.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {resolveNativeStack,nativeStackWords} from '../../web/petz/native-stack-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {runNativeStartupFixture} from './native-startup-fixture.js';
import {createNativeMouseResourcesFromPayload} from '../../web/petz/native-mouse-resources.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeMouseSpriteInitialization} from '../../web/petz/native-mouse-sprite-initialization.js';
const r=spawnSync(process.env.PETZ_TEST_PYTHON??(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python'),['-c',`import json
from dataclasses import asdict
from server.petz.scp import ScriptLibrary
from server.petz.import_assets import load_project_assets
from server.petz.native_texture_resources import native_startup_resource_packet
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_mouse_resources import native_mouse_resource_packet
s=load_project_assets()
print(json.dumps(dict(startup=native_startup_resource_packet(s,'cat-767cdc04a0d124a6'),names=native_state_name_sources(s),commands=[asdict(v) for v in ScriptLibrary(s).specs()],adoption=native_adoption_resource_packet(s),mouse=native_mouse_resource_packet(s))))`],{encoding:'utf8',maxBuffer:48*1024*1024});assert.equal(r.status,0,r.stderr);const source=JSON.parse(r.stdout);
test('all five original Mouse/Cockroach initializers load real resources and publish registered scene owners',async()=>{
await runNativeStartupFixture({source,assert,digest:v=>createHash('sha256').update(v).digest('hex')},true,true,async({world,heap,provider,actor:pet,names})=>{
const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);routing.registerExistingActor(pet);routing.registerResourceProvider(names);routing.install();
const resources=await createNativeMouseResourcesFromPayload({payload:source.mouse,moduleRegistry:provider.moduleRegistry});
world.getNativeMouseInitializationStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);

const refs=heap.registerStaticStorage(new Uint8Array(80));world.global66a7c0=refs;
const ids=new Set();
for(let i=0;i<5;i++){
const actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4));heap.writePointer(refs,12+i*16,actor);
createNativeMouseSpriteInitialization(world).initialize(actor,1000+i*10);
const s=actor.execution;assert.equal(s.field3692,300);assert.ok(s.field3694>=1000+i*10);assert.ok(!ids.has(s.field3694));ids.add(s.field3694);
assert.equal(s.flag3d5c,i>=2?1:0);assert.equal(s.field3d44.field8,16);assert.ok(s.field339c>0);assert.ok(actor.stateMachine.field38);assert.ok(s.field3d48.field38);
const active=resolveNativeStack(actor.stackReset,actor.stackReset.activeStack);const before=active.field90;
const result=world.virtualPushStoredAction(actor,28,-1,0);assert.ok(Number.isInteger(result));assert.ok(active.field90>before);
assert.ok(nativeStackWords(active.words??active.field8).includes(0x40000002));
createNativeFrameUpdateVirtuals(world).updateFrame(actor);
assert.ok(Number.isInteger(createNativeFrameUpdate(actor,world).popScript()));
const point=createNativeFramePointVirtuals(world).invoke(actor,s.field0,0x34);assert.deepEqual(point,{x:Math.trunc(((s.field140+s.field148)|0)/2),y:Math.trunc(((s.field144+s.field14c)|0)/2)});
assert.ok(s.field3db4);assert.ok(s.field3dc4);assert.notEqual(s.field3db4,s.field3dc4);assert.ok(s.field20.field18);assert.equal(s.field20.fieldc,0);assert.ok(s.field3b64);
}
assert.equal(resources.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
});
});
