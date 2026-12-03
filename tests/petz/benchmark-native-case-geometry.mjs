// node tests/petz/benchmark-native-case-geometry.mjs [baseline-revision]
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setupCaseGeometry} from './native-case-geometry-fixture.mjs';
import {createNativeCaseGeometry as working} from '../../web/petz/native-case-geometry.js';

const revision=process.argv[2]??'924f74db',root=new URL('../../',import.meta.url),path='web/petz/native-case-geometry.js';
const original=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'});
const source=original.replace(/from (['"])(\.[^'"]+)\1/g,(_,q,relative)=>'from '+q+new URL(relative,new URL(path,root)).href+q);
const {createNativeCaseGeometry:baseline}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const median=values=>[...values].sort((a,b)=>a-b)[values.length>>1];
for(const force of [0,1]){
 const pair=[baseline,working].map(make=>setupCaseGeometry(make)),times=[[],[]],updates=48;
 for(const f of pair)f.s.flag3bcc=0;
 for(let round=-3;round<9;round++){
  for(const i of (round%2?[1,0]:[0,1])){
   const f=pair[i],start=performance.now();
   for(let j=0;j<updates;j++)f.api.update(f.actor,force);
   const ms=performance.now()-start;
   if(round>=0)times[i].push(ms);
  }
  const [a,b]=pair;
  for(const [start,end] of [[0x3bb0,0x3bc0],[0x3c74,0x3d14],[0x3de8,0x3df8]])
   assert.deepEqual(a.raw.subarray(start,end),b.raw.subarray(start,end));
  assert.deepEqual(a.heap.bytes(a.s.field3e0c),b.heap.bytes(b.s.field3e0c));
  assert.deepEqual(a.heap.diagnostics(),b.heap.diagnostics());
  assert.deepEqual(a.heap.stackDiagnostics(),{frames:0,bytes:0});
  assert.deepEqual(b.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 console.log(JSON.stringify({revision,mode:force?'dirty':'clean',updatesPerBatch:updates,measuredPairs:9,
  baselineMedianMs:median(times[0]),workingMedianMs:median(times[1]),pairedMedianDeltaMs:median(times[1].map((v,i)=>v-times[0][i]))}));
}
