import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
test('mounted binary files own immutable contents and independent FILE positions',()=>{
 const bytes=Uint8Array.of(1,2,3,4,5),platform=createBrowserReadonlyFilePlatform({files:[{path:'C:\\Petz\\Skinz\\Default.bmp',bytes}]}),s=platform.hostServices;
 bytes.fill(9);const a=s.fopen('c:/petz/skinz/default.bmp','rb'),b=s.fopen('C:\\Petz\\Skinz\\DEFAULT.BMP','rb'),out=new Uint8Array(8).fill(0xa5);
 assert.equal(s.fread(out,2,3,a),2);assert.deepEqual([...out],[1,2,3,4,5,0xa5,0xa5,0xa5]);assert.equal(s.ftell(a),5);assert.equal(s.ftell(b),0);assert.equal(a.flagc,0x10);
 assert.equal(s.fseek(a,-2,2),0);assert.equal(a.flagc,0);assert.equal(s.fread(out,1,2,a),2);assert.deepEqual([...out.slice(0,2)],[4,5]);assert.equal(a.flagc,0);
 assert.equal(s.fread(out,1,1,a),0);assert.equal(a.flagc,0x10);
 assert.equal(s.fclose(a),0);assert.equal(s.fclose(a),-1);assert.equal(s.fclose(b),0);assert.equal(platform.diagnostics().openFiles,0);
});
test('actual seek beyond EOF and failed seeks preserve CRT position without creating missing files',()=>{
 const p=createBrowserReadonlyFilePlatform({files:[{path:'skin.bmp',bytes:Uint8Array.of(66,77)}]}),s=p.hostServices,f=s.fopen('skin.bmp','rb');
 assert.equal(s.fseek(f,10,0),0);assert.equal(s.ftell(f),10);assert.equal(s.fread(new Uint8Array(2),1,2,f),0);assert.equal(s.ftell(f),10);
 assert.equal(s.fseek(f,-1,0),-1);assert.equal(s.ftell(f),10);assert.equal(s.fseek(f,-10,1),0);assert.equal(f.flagc,0);
 assert.equal(s.fopen('missing.bmp','rb'),null);assert.throws(()=>s.fopen('skin.bmp','wb'),/rb\/rt read modes/);assert.throws(()=>s.ftell({}),/foreign/);
 s.fclose(f);
});
