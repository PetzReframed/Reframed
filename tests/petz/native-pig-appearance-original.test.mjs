// Native seeded parser coverage supplements real adoption browser samples.
// It proves authored options are reachable, not every Cartesian combination.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createNativeLnzParser} from '../../web/petz/native-lnz-parser.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
const decode=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const normalize=s=>s.trim().replace(/[,\s]+/g,' ');
function parse(source,seed){
 const rng=new NativeRandom(seed+1),section={field104:seed,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}};
 for(let i=25;i>=0;i--)section.field108[i]=rng.next()>>2;
 const world={getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom:s=>rng.reseed(s),nextNativeLnzSectionRandom:()=>rng.next(),allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){throw Error('Unexpected original LnZ warning');}};
 createNativeLnzParser(world).parse(section,Uint8Array.from(source+'\0',c=>c.charCodeAt(0)));
 return Object.fromEntries(section.field17c.field0.slice(0,section.field17c.field4).map(row=>[decode(row.field0),row.field4.slice(0,row.field8).map(x=>normalize(decode(x))).filter(Boolean)]));
}
test('256 native Pig seeds reach all authored palettes, both tails and each independent spot on/off',context=>{
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported original resources and project Python required');return;}
 const result=spawnSync(python,['-c',"import json;from server.petz.import_assets import load_project_assets;s=load_project_assets();p=s.pe(s.resource_root/'Dogz/Pig.dog');r=next(r for r in p.resources if r.kind=='LNZ' and r.name.upper()=='PG');print(json.dumps(p.data[r.offset:r.offset+r.size].decode('latin1')))"] ,{cwd:root,encoding:'utf8',maxBuffer:1<<22});
 assert.equal(result.status,0,result.stderr);const source=JSON.parse(result.stdout).replaceAll('\r','').replaceAll('\0','');
 const paint=source.split('[Paint Ballz]')[1].split('\n[')[0].replace(/;[^\n]*/g,''),blocks=[...paint.matchAll(/#3([\s\S]*?)##/g)].map(m=>m[1].split(/#(?:2|1)/).map(branch=>branch.trim()?normalize(branch):''));
 assert.equal(blocks.length,54,'original independent spot blocks');
 const spotRows=blocks.flat().filter(Boolean);assert.equal(new Set(spotRows).size,57,'three blocks offer two different spots');
 const outcomes=blocks.map(()=>new Set());
 const hits=new Map(spotRows.map(row=>[row,0])),groups=new Set(),tails=new Set(),patterns=new Set();
 for(let seed=1;seed<=256;seed++){
  const rows=parse(source,seed),scales=rows['[Default Scales]'].map(x=>Number(x.split(' ')[0]));
  const eyelid=Number(rows['[256 Eyelid Color]'][0].split(' ')[0]);groups.add(`${scales.join('/')}:${eyelid}`);
  const paints=new Set(rows['[Paint Ballz]']);for(const row of spotRows)if(paints.has(row))hits.set(row,hits.get(row)+1);
  blocks.forEach((rows,i)=>outcomes[i].add(rows.filter(row=>row&&paints.has(row)).join('|')));
  patterns.add(spotRows.map(row=>Number(paints.has(row))).join(''));
  tails.add(rows['[Move]'].some(row=>row.startsWith('57 ')));
 }
 assert.deepEqual([...groups].sort(),['140/140:19','170/170:79','190/190:79']);assert.deepEqual([...tails].sort(),[false,true]);
 for(const [row,count]of hits)assert.ok(count>0&&count<256,`spot reachable both on/off: ${row}`);
 blocks.forEach((rows,i)=>assert.deepEqual([...outcomes[i]].sort(),[...new Set(rows)].sort(),`block ${i} authored choices`));
 assert.ok(patterns.size>200,'independent spot patterns remain varied');
 context.diagnostic(`256 seeds: ${groups.size} correlated palettes, ${tails.size} tails, all54spots on/off, ${patterns.size} distinct patterns`);
});
