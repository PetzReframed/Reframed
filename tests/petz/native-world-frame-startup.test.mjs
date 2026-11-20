import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {runNativeWorldFrameFixture} from './native-world-frame-fixture.js';

test('original pet advances fifty-five authoritative world ticks and publishes its native entrance through owned Canvas display',async context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 await runNativeWorldFrameFixture({context,runAlley,assert,
  loadPaletteInputs(){
   const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',"import ctypes,json;from server.petz.import_assets import load_project_assets;from server.petz.native_palette_resources import native_palette_sources;print(json.dumps({'packet':native_palette_sources(load_project_assets()),'colors':[ctypes.windll.user32.GetSysColor(i) for i in range(20)]}))"],{cwd:root,encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
  },
  createDisplayContext:publish=>({canvas:{width:640,height:480},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:publish}),
 });
});
