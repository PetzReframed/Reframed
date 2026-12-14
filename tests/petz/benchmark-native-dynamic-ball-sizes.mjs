import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeCartesianPoseState} from '../../web/petz/native-cartesian-pose-cache.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeDynamicBallSizes} from '../../web/petz/native-dynamic-ball-sizes.js';

// node tests/petz/benchmark-native-dynamic-ball-sizes.mjs <baseline-commit>
const revision=process.argv[2];
if(!revision||revision.startsWith('-'))throw Error('Supply the baseline Git revision.');
const root=new URL('../../',import.meta.url),path='web/petz/native-dynamic-ball-sizes.js';
const source=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'});
const original=source.replace(/(\bfrom\s*['"])(\.[^'"]+)(['"])/g,
  (_,start,relative,end)=>start+new URL(relative,new URL(path,root)).href+end);
const baseline=(await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'))).createNativeDynamicBallSizes;
const memory=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
const node=prepareNativeBallzStorage(memory,memory.hostServices.allocateNativePetConstruction(0xb220));
const actor={},world={getRawFrameNode:()=>node};
const stages={before:baseline(actor,world),after:createNativeDynamicBallSizes(actor,world)};
const base=67,state=createNativeCartesianPoseState(new Uint32Array(77)),rawFrame={sizeChangeCount:0};
state.field3c=256;
node.field150=base;
for(const added of [25,96]){
  const model=createNativeLnzStorage(memory,memory.hostServices.allocateNativePetConstruction(0x1e274));
  const definitions=model.field15110;
  model.field8a0=-1;model.field8a4=-1;model.field15108=1;node.field184=model;
  node.field10c0=added;
  for(let i=0;i<added;i++){
    definitions[i*14+13]=i%4===0?Math.max(0,base+i-1):-1;
    node.field188[base+i]=2+i%5;
  }
  const radii=new Int16Array(base+added);
  function measure(name,iterations){
    radii.fill(9);
    const start=performance.now();
    for(let i=0;i<iterations;i++)stages[name].apply(0,state,rawFrame,radii,state.words);
    return {ms:performance.now()-start,radii:radii.slice()};
  }
  assert.deepEqual(measure('before',250).radii,measure('after',250).radii);
  const iterations=1500,rounds=[];
  for(let i=0;i<6;i++){
    const results={};
    for(const name of i%2?['after','before']:['before','after'])results[name]=measure(name,iterations);
    assert.deepEqual(results.before.radii,results.after.radii);
    rounds.push({before:results.before.ms,after:results.after.ms});
  }
  console.log(JSON.stringify({base,added,iterations,units:'ms per round',rounds}));
}
