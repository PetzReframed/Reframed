import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import {createBrowserFontPlatform,installBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
const windows = process.platform === 'win32';
let measuredPacket;
function windowsPacket() {
  return measuredPacket ??= JSON.parse(execFileSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.native_font_resources import native_font_resource_packet;print(json.dumps(native_font_resource_packet((0,1),(1,))))'],{encoding:'utf8',maxBuffer:4*1024*1024}));
}
function authoredPacket() {
  const glyph = { advance: 3, x: 0, y: 0, width: 0, height: 0, mask: '' };
  const makeFont = style => ({
    size: 1, requestedFace: 'MS Sans Serif', style, height: 10, overhang: 0,
    glyphs: Array.from({ length: 256 }, () => ({ ...glyph })),
  });
  return {
    format: 'petz-gdi-font-v1', coverageLevels: [0], complexBytes: [173],
    channelTransfer: Buffer.alloc(65536).toString('base64'), fonts: [makeFont(0), makeFont(1)],
  };
}
function fixture(payload){const surface=createBrowserSurfacePlatform(createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)})),platform=createBrowserFontPlatform({surface,payload}),world={...surface.hostServices};installBrowserFontPlatform(world,platform);const dc=surface.createMemoryContext();return {surface,platform,world,dc};}
const font=f=>f.world.createFontA(10,0,0,0,700,0,0,0,0,0,0,0,0,'MS Sans Serif');
for (const [source, getPacket] of [['authored', authoredPacket], ['Windows', windowsPacket]]) {
  const check = (name, run) => test(source + ' font: ' + name, { skip: source === 'Windows' && !windows }, () => run(getPacket()));
  check('converted font metrics retain exact requested face and glyph data after source packet mutation',payload=>{const f=fixture(payload),h=font(f),old=f.world.selectObject(f.dc,h),out={},saved=payload.fonts[1].glyphs[49].advance;payload.fonts[1].glyphs[49].advance=999;try{f.world.getTextExtentPoint32A(f.dc,Uint8Array.of(49),1,out);assert.equal(out.field0,saved);assert.equal(out.field4,payload.fonts[1].height);}finally{payload.fonts[1].glyphs[49].advance=saved;}assert.equal(f.world.selectObject(f.dc,old),h);assert.equal(f.world.deleteObject(h),true);assert.equal(f.world.selectObject(f.dc,h),null);assert.equal(f.world.deleteObject(h),false);assert.equal(f.world.deleteDC(f.dc),true);assert.throws(()=>f.world.getBkMode(f.dc),/owned context/);});
  check('selected font deletion is deferred, native text state returns prior values and unsupported sizes do not fabricate fonts',payload=>{const f=fixture(payload),h=font(f),old=f.world.selectObject(f.dc,h);assert.equal(f.world.deleteObject(h),true);const out={};assert.equal(f.world.getTextExtentPoint32A(f.dc,Uint8Array.of(49),1,out),true);f.world.selectObject(f.dc,old);assert.equal(f.world.selectObject(f.dc,h),null);assert.equal(f.world.setBkMode(f.dc,1),2);assert.equal(f.world.setBkColor(f.dc,0x123456),0xffffff);assert.equal(f.world.setTextColor(f.dc,0xffffff),0);assert.throws(()=>f.world.createFontA(177,0,0,0,700,0,0,0,0,0,0,0,0,'Times New Roman'),/converted font/);});
  check('complex ANSI shaping and mnemonic formatting fail before drawing instead of rearranging names',payload=>{const f=fixture(payload);f.world.selectObject(f.dc,font(f));const rect={field0:0,field4:0,field8:80,fieldc:20};if(payload.complexBytes.length)assert.throws(()=>f.world.drawTextA(f.dc,Uint8Array.of(payload.complexBytes[0]),1,rect,0),/bidi\/shaping/);assert.throws(()=>f.world.drawTextA(f.dc,Uint8Array.of(38,65),2,rect,0),/mnemonic/);});

  check('deleting a DC removes its selected font membership and final display lease resets font state',payload=>{const f=fixture(payload),h=font(f);f.world.selectObject(f.dc,h);assert.equal(f.world.deleteDC(f.dc),true);assert.equal(f.world.deleteObject(h),true);const window={};f.surface.bindWindow(window,{canvas:{width:8,height:8},createImageData(){},putImageData(){}});const dc=f.world.getDC(window);f.world.getDC(window);const next=font(f);f.world.selectObject(dc,next);assert.equal(f.world.releaseDC(window,dc),1);assert.equal(f.world.getTextExtentPoint32A(dc,Uint8Array.of(49),1,{}),true);assert.equal(f.world.releaseDC(window,dc),1);assert.equal(f.world.deleteObject(next),true);const reused=f.world.getDC(window);assert.throws(()=>f.world.getTextExtentPoint32A(reused,Uint8Array.of(49),1,{}),/selected converted font/);f.world.releaseDC(window,reused);f.surface.unbindWindow(window);});
}
test('the packet is Windows-1252: accented letters measure as their own glyphs and only the soft hyphen is refused',{skip:!windows},()=>{const payload=windowsPacket();assert.equal(payload.codePage,1252);assert.deepEqual(payload.complexBytes,[173]);const f=fixture(payload);f.world.selectObject(f.dc,font(f));const glyphs=payload.fonts[1].glyphs,text=Uint8Array.of(0x5a,0x6f,0xe9,0xfc,0xf1,0xdf,0xc5),out={},rect={field0:0,field4:0,field8:0,fieldc:0};assert.equal(payload.fonts[1].selectedFace,'MS Sans Serif');assert.equal(f.world.getTextExtentPoint32A(f.dc,text,text.length,out),true);assert.equal(out.field0,[...text].reduce((n,c)=>n+glyphs[c].advance,0));for(const [accented,plain] of [[0xe9,0x65],[0xfc,0x75]]){assert.equal(glyphs[accented].advance,glyphs[plain].advance);assert.equal(glyphs[accented].height,glyphs[plain].height+3);}assert.equal(f.world.drawTextA(f.dc,text,text.length,rect,0x420),payload.fonts[1].height);assert.equal(rect.field8,out.field0);assert.throws(()=>f.world.drawTextA(f.dc,Uint8Array.of(0x61,0xad),2,rect,0x420),/bidi\/shaping/);});
