import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fixture, font, registerFontContract} from './browser-font-contract.mjs';
const windows = process.platform === 'win32';
let measuredPacket;
function windowsPacket() {
  return measuredPacket ??= JSON.parse(execFileSync(process.env.PETZ_TEST_PYTHON || 'python',['-c','import json;from server.petz.native_font_resources import native_font_resource_packet;print(json.dumps(native_font_resource_packet((0,1),(1,))))'],{encoding:'utf8',maxBuffer:4*1024*1024}));
}
registerFontContract((name, run) => test('Windows font: ' + name, {skip: !windows}, () => run(windowsPacket())));
test('the packet is Windows-1252: accented letters measure as their own glyphs and only the soft hyphen is refused',{skip:!windows},()=>{const payload=windowsPacket();assert.equal(payload.codePage,1252);assert.deepEqual(payload.complexBytes,[173]);const f=fixture(payload);f.world.selectObject(f.dc,font(f));const glyphs=payload.fonts[1].glyphs,text=Uint8Array.of(0x5a,0x6f,0xe9,0xfc,0xf1,0xdf,0xc5),out={},rect={field0:0,field4:0,field8:0,fieldc:0};assert.equal(payload.fonts[1].selectedFace,'MS Sans Serif');assert.equal(f.world.getTextExtentPoint32A(f.dc,text,text.length,out),true);assert.equal(out.field0,[...text].reduce((n,c)=>n+glyphs[c].advance,0));for(const [accented,plain] of [[0xe9,0x65],[0xfc,0x75]]){assert.equal(glyphs[accented].advance,glyphs[plain].advance);assert.equal(glyphs[accented].height,glyphs[plain].height+3);}assert.equal(f.world.drawTextA(f.dc,text,text.length,rect,0x420),payload.fonts[1].height);assert.equal(rect.field8,out.field0);assert.throws(()=>f.world.drawTextA(f.dc,Uint8Array.of(0x61,0xad),2,rect,0x420),/bidi\/shaping/);});
