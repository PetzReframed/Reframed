import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const {sprintf,sscanf}=createNativeApplicationSplashCrt().hostServices;

test('production CRT formats runaway paths, collision suffix and four-string dialog without interpreting pet text',()=>{
 for(const[format,args,expected]of[
  ['%s\\RunAway Petz\\',[ansi('C:\\Petz')],'C:\\Petz\\RunAway Petz\\'],
  ['%s\\Adopted Petz\\%s.pet',[ansi('C:\\Petz'),ansi('Pet%s')],'C:\\Petz\\Adopted Petz\\Pet%s.pet'],
  ['%s\\RunAway Petz\\%s%d.pet',[ansi('C:\\Petz'),ansi('Pet%d'),2],'C:\\Petz\\RunAway Petz\\Pet%d2.pet'],
  ['%s / %s / %s / %s',[ansi('Pet%s'),ansi('Calico'),ansi('Pet%s'),ansi('Pet%s')],'Pet%s / Calico / Pet%s / Pet%s'],
  ['%d = ',[183],'183 = '],['%% %s %%',[ansi('%d')],'% %d %'],
  ['%s%s',[ansi('C:\\Petz'),ansi('\\Resource\\Catz 5 Rez.dll')],'C:\\Petz\\Resource\\Catz 5 Rez.dll'],
 ]){const out=new Uint8Array(512).fill(0xa5);assert.equal(sprintf(out,ansi(format),...args),expected.length);assert.equal(text(out),expected);assert.equal(out[expected.length+1],0xa5);}
});

test('decimal formatting interprets native DWORD bits as signed32 and accepts the exact terminator capacity',()=>{
 for(const[value,expected]of[[0,'0'],[-1,'-1'],[0x7fffffff,'2147483647'],[0x80000000,'-2147483648'],[0xffffffff,'-1'],[-0x80000000,'-2147483648']]){const out=new Uint8Array(expected.length+1);assert.equal(sprintf(out,ansi('%d'),value),expected.length);assert.equal(text(out),expected);}
 const out=new Uint8Array(4);assert.equal(sprintf(out,ansi('%s'),ansi('\x80\xffx'),123),3);assert.deepEqual(out,Uint8Array.of(128,255,120,0));
});

test('unsupported formats and insufficient output fail without silently truncating ANSI output',()=>{
 for(const[format,args,size]of[['%f',[1],32],['%02d',[2],32],['%n',[new Uint8Array(4)],32],['%',[],32],['%s',[],32],['%s',[Uint8Array.of(65)],32],['%d',[1.2],32],['%d',[0x100000000],32],['%s',['\u20ac'],32],['%s',['four'],4]]){const out=new Uint8Array(size).fill(0xa5);assert.throws(()=>sprintf(out,ansi(format),...args),/Native splash CRT/);assert.ok(out.every(x=>x===0xa5));}
});

test('existing decimal scanning retains native partial assignment and low32 arithmetic',()=>{
 const cells=Array.from({length:10},()=>new Uint8Array(4).fill(0xa5));assert.equal(sscanf(ansi('4294967295 -2147483648 stop'),ansi('%d %d %d %d %d %d %d %d %d %d'),...cells),2);assert.equal(new DataView(cells[0].buffer).getInt32(0,true),-1);assert.equal(new DataView(cells[1].buffer).getInt32(0,true),-2147483648);assert.ok(cells[2].every(x=>x===0xa5));
});
