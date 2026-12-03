// node tests/oddballz/compare-authored-updates.mjs <baseline revision> [--moving] [counts, default 10 20 50]
// ODDBALLZ_BASELINE_REPO selects the checkout providing the baseline Git objects.
// --pens holds all runtime code at the working version except the baseline's ball and body-frame drawing functions.
// --controllers isolates ScriptSprite controller construction and measures its retained heap in separate processes.
// Both revisions run the same authored driver in fresh serial Node processes, in ABBA order.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,cpSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

if(process.argv[2]==='--controller-sample'){
 const count=Number(process.argv[4]);assert.ok(Number.isInteger(count)&&count>0&&count<=100);
 const {createOddballzScriptFudgers}=await import(pathToFileURL(join(process.argv[3],'web','oddballz','fudger.js')).href);
 global.gc();
 const before=process.memoryUsage().heapUsed,start=process.hrtime.bigint();
 const banks=Array.from({length:count},()=>createOddballzScriptFudgers());
 const createMs=Number(process.hrtime.bigint()-start)/1e6;
 global.gc();
 const retainedBytes=process.memoryUsage().heapUsed-before,methods=new Set(),hash=createHash('sha256');
 for(const bank of banks)for(const f of bank){
  const fields=[];
  for(const [key,value] of Object.entries(f)){
   if(typeof value==='function')methods.add(value);
   fields.push([key,typeof value,typeof value==='function'?'':Object.is(value,-0)?'-0':String(value)]);
  }
  hash.update(JSON.stringify(fields));
 }
 console.log(JSON.stringify({createMs,retainedBytes,uniqueMethods:methods.size,records:banks.reduce((sum,b)=>sum+b.length,0),hash:hash.digest('hex')}));
 process.exit(0);
}

const root=fileURLToPath(new URL('../../',import.meta.url)),ref=process.argv[2];
assert.ok(ref,'pass the pre-change Git revision');
const args=process.argv.slice(3),moving=args.includes('--moving'),controllers=args.includes('--controllers');
const isolated={
 '--controllers':{label:'script controller construction',functions:[['fudger.js','createOddballzScriptFudgers']]},
 '--pens':{label:'ball and body-frame drawing',functions:[['raster.js','drawOddballzBall'],['draw.js','drawOddballzBallzFrame']]},
 '--events':{label:'Brain event queue snapshots',functions:[['cat-events.js','selectOddballzCatEvent']]},
};
const selections=args.filter(arg=>Object.hasOwn(isolated,arg));
assert.ok(selections.length<=1,'choose one isolated comparison');
const selected=isolated[selections[0]];
const counts=args.filter(arg=>arg!=='--moving'&&!Object.hasOwn(isolated,arg)).map(Number);
if(!counts.length)counts.push(10,20,50);
assert.ok(counts.every(n=>Number.isInteger(n)&&n>=1&&n<=100),'the authored workload accepts 1 through 100 creatures');
const baselineRepo=process.env.ODDBALLZ_BASELINE_REPO||root;
const git=(...args)=>execFileSync('git',args,{cwd:baselineRepo,encoding:'utf8'}).trimEnd();
const revision=git('rev-parse','--verify','--end-of-options',ref+'^{commit}');
const scratch=mkdtempSync(join(tmpdir(),'oddballz-authored-')),folder='tests/oddballz',driver='benchmark-authored-updates.mjs';
try{
 const runtime=['web/oddballz','web/shared','web/content','web/vendor','web/package.json'];
 if(selected){
  for(const path of runtime)cpSync(join(root,path),join(scratch,path),{recursive:true});
  for(const [file,name] of selected.functions){
   const path='web/oddballz/'+file,copy=join(scratch,path);
   const old=execFileSync('git',['show',revision+':'+path],{cwd:baselineRepo}).toString('latin1');
   const source=readFileSync(copy,'latin1'),pattern=new RegExp('^export function '+name+'\\([^\\n]*\\)\\{[\\s\\S]*?^\\}','gm');
   const previous=[...old.matchAll(pattern)],current=[...source.matchAll(pattern)];
   assert.equal(previous.length,1,name);assert.equal(current.length,1,name);
   assert.notEqual(previous[0][0].replaceAll('\r',''),current[0][0].replaceAll('\r',''),'the revision already uses the same '+name);
   writeFileSync(copy,source.replace(pattern,()=>previous[0][0]),'latin1');
  }
 }else{
  const archive=join(scratch,'base.tar');
  git('archive','--format=tar','-o',archive,revision,...runtime);
  execFileSync('tar',['-xf',archive,'-C',scratch]);
 }
 mkdirSync(join(scratch,folder),{recursive:true});
 for(const file of [driver,'oddballz-authored-playpen-bundle.mjs','oddballz-authored-creature-resources.mjs','oddballz-local-files-fixture.mjs']){
  const current=join(root,folder,file),copy=join(scratch,folder,file);
  copyFileSync(current,copy);
  assert.ok(readFileSync(current).equals(readFileSync(copy)),'baseline must run the current authored fixture: '+file);
 }
 for(const count of counts){
  const times={baseline:[],candidate:[]},draws={baseline:[],candidate:[]},banks={baseline:[],candidate:[]},runtimeCapacity={};let reference,bankHash;
  for(const lane of ['baseline','candidate','candidate','baseline']){
   const cwd=lane==='baseline'?scratch:root;
   if(controllers){
    const measured=JSON.parse(execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'--controller-sample',cwd,String(count)],{encoding:'utf8'}));
    assert.equal(measured.records,76*count);
    bankHash??=measured.hash;assert.equal(measured.hash,bankHash,'initial controller records differ');
    banks[lane].push(measured);
   }
   const output=execFileSync(process.execPath,[join(cwd,folder,driver),'--sample',...(moving?['--moving']:[]),String(count)],{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']});
   const run=JSON.parse(output);
   assert.equal(realpathSync(run.gameFile),realpathSync(join(cwd,'web','oddballz','playpen.js')),'wrong runtime root');
   runtimeCapacity[lane]=run.runtimeCapacity;
   reference??=run;
   assert.equal(run.fixtureHash,reference.fixtureHash,'the authored bundle changed between revisions');
   assert.deepEqual(run.operations,reference.operations);
   for(let tick=0;tick<reference.operations.updates;tick++){
    assert.equal(run.ticks[tick],reference.ticks[tick],`${count} creatures, tick ${tick+1}, ${lane}`);
    assert.equal(run.pictures[tick],reference.pictures[tick],`${count} creatures, visible frame ${tick+1}, ${lane}`);
   }
   times[lane].push(run.timingMs);draws[lane].push(run.drawMs);
  }
  const ratios=times.candidate.map((t,i)=>t.median/times.baseline[i].median);
  const drawRatios=draws.candidate.map((t,i)=>t.median/draws.baseline[i].median);
  const perCreatureMs=times.candidate.reduce((sum,t)=>sum+t.median,0)/(count*times.candidate.length);
  console.log(JSON.stringify({revision,comparison:selected?.label??'whole runtime',...(controllers?{banks}:{}),count,runtimeCapacity,scenario:moving?'moving':'stationary',fixtureHash:reference.fixtureHash,trajectory:reference.trajectory,
   operations:reference.operations,times,pairedMedianRatios:ratios,candidateMsPerCreature:perCreatureMs,
   draws,pairedDrawMedianRatios:drawRatios,distinctVisibleFrames:new Set(reference.pictures).size}));
 }
}finally{rmSync(scratch,{recursive:true,force:true});}
