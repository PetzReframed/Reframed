import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json,ctypes
from petz.import_assets import load_project_assets
from petz.native_family_room_resources import native_family_room_resource_packet
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from petz.native_case_resources import native_case_resource_packet
from petz.native_case_toy_resources import native_case_toy_resource_packet
from petz.native_palette_resources import native_palette_sources
from petz.native_font_transport import load_native_font_packet
from pathlib import Path
from dataclasses import asdict
from petz.scp import ScriptLibrary
from petz.native_texture_resources import native_startup_resource_packet
from petz.native_state_name_resources import native_state_name_sources
from petz.native_adoption_resources import native_adoption_resource_packet
a=load_project_assets();print(json.dumps(dict(fonts=load_native_font_packet(Path("assets/native-fonts.json")),startup=native_startup_resource_packet(a,'cat-767cdc04a0d124a6'),names=native_state_name_sources(a),commands=[asdict(v) for v in ScriptLibrary(a).specs()],adoption=native_adoption_resource_packet(a),family=native_family_room_resource_packet(a),toys=native_family_room_toy_resource_packet(a),case=native_case_resource_packet(a),caseToys=native_case_toy_resource_packet(a),palette=native_palette_sources(a),colors=[ctypes.windll.user32.GetSysColor(i) for i in range(20)],metrics={i:ctypes.windll.user32.GetSystemMetrics(i) for i in range(100)})))`],{encoding:'utf8',maxBuffer:96*1024*1024});assert.equal(result.status,0,result.error?.message??result.stderr);const packet=JSON.parse(result.stdout);

import {createNativeCaseDrawing} from '../web/native-case-drawing.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
test('original populated Family Room Case draws skin, labels, catalog thumbnails and Door into owned pixels',()=>runNativeFamilyRoomFixture({source:packet,inputs:packet,assert,digest:value=>createHash('sha256').update(value).digest('hex'),mode:0,afterEnter:({world,heap})=>{
 const actor=world.global66ab54,s=actor.execution,renderer=world.global668e30;
 if(renderer.field8===null||renderer.field8===0)createNativeWorldRendererSurfaces(world).initialize(renderer,1,0);
 const destination=renderer.field8,bytes=heap.bytes(destination.field94),before=bytes.slice(),framesBefore=heap.stackDiagnostics().frames,allocations=heap.diagnostics().heapAllocations;
 const bounds={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c},clip={field0:0,field4:0,field8:destination.field14,fieldc:destination.field18};
 assert.ok(s.field3c24.field110>0);assert.ok(s.field3dcc>0);assert.equal(s.field3c60,1);assert.ok(s.field3e10>0);assert.ok(bounds.field8>bounds.field0&&bounds.fieldc>bounds.field4);
 const labels=[],drawText=world.drawTextA;world.drawTextA=(dc,text,count,rect,flags)=>{labels.push(Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1'));return drawText(dc,text,count,rect,flags);};
 try{createNativeCaseDrawing(world).invoke(actor,s.field0,0x74,clip,bounds,destination,0);}finally{world.drawTextA=drawText;}
 assert.ok(labels.includes('Pick A Pet'));assert.ok(labels.includes('Go To')); 
 let changed=0;for(let i=0;i<bytes.length;i++)if(bytes[i]!==before[i])changed++;
 assert.ok(changed>100,'original Case pixels must reach destination');assert.equal(heap.stackDiagnostics().frames,framesBefore);assert.equal(heap.diagnostics().heapAllocations,allocations);
} }));
