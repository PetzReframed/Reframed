// The browser's name check of shared pets (web/petz/browser-rehoming-name-filter.js): its verdicts on the shared sample
// names, and its agreement with the server's check (server/petz/name_filter.py) on those names, on thousands of disguised
// and random names made here, and with a deployment's own word files. The page-side loader is tested with a fake fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRehomingNameFilter,createBrowserRehomingNameCheck} from '../../web/petz/browser-rehoming-name-filter.js';

const root=fileURLToPath(new URL('../..',import.meta.url));
const samples=JSON.parse(readFileSync(join(root,'tests/petz/fixtures/rehoming-name-samples.json'),'utf8'));
const venv=join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),python=process.env.PETZ_PYTHON??(existsSync(venv)?venv:'python');
// The server's rules and verdicts for the same names: one Python run, names in and answers out as UTF-8 JSON.
function server(names,files={}){
 const script="import json,sys\nfrom server.petz.name_filter import load_name_filter\nq=json.loads(sys.stdin.buffer.read().decode('utf-8'))\nf=load_name_filter(q.get('blocked'),q.get('allowed'))\nprint(json.dumps({'rules':f.rules(),'verdicts':[f.blocked(n) for n in q['names']]}))";
 const run=spawnSync(python,['-c',script],{cwd:root,input:Buffer.from(JSON.stringify({names,...files}),'utf8'),encoding:'utf8',maxBuffer:64*1024*1024,env:{...process.env,PYTHONPATH:root}});
 assert.equal(run.status,0,run.stderr);return JSON.parse(run.stdout);
}
// The built-in rules (server/petz/name_filter_words.py), as the server gives them to the page.
const rules=server([]).rules;
// Deterministic pseudo-random numbers (a linear congruential generator), so every run makes the same names.
function random(seed){let state=seed>>>0;const next=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0);return{below:n=>Math.floor(next()/0x100000000*n),pick:rows=>rows[Math.floor(next()/0x100000000*rows.length)]};}
const LOOK={a:['4','@','\xe0','\xc4','\xaa'],b:['8'],c:['\xe7','\xa2'],e:['3','\xe9','\xcb','\x80'],g:['9','6'],i:['1','!','\xef','\xa1'],l:['1','!','\xa3'],o:['0','\xf6','\xd8'],s:['5','$','\x8a','\x9a','\xa7','\xdf'],t:['7','+'],u:['\xfc','\xb5'],y:['\xff','\x9f','\xa5'],z:['2','\x8e']};
const SEPARATORS=[' ','.','-','_','  ',' - ','\'','~',','];
// One name in disguise: case, look-alike characters, repeats, separators inside it, other words around it.
function disguise(word,r){
 let out='';
 for(const letter of word){
  const low=letter.toLowerCase();let c=letter;
  if(r.below(4)===0&&LOOK[low])c=r.pick(LOOK[low]);else if(r.below(3)===0)c=r.below(2)?letter.toUpperCase():low;
  out+=c.repeat(r.below(6)===0?1+r.below(4):1);if(r.below(7)===0)out+=r.pick(SEPARATORS);
 }
 const other=()=>r.pick(samples.clean);
 switch(r.below(8)){case 0:return other()+out;case 1:return out+other();case 2:return other()+' '+out;case 3:return out+r.pick(SEPARATORS)+other();case 4:return out+String(r.below(100));case 5:return String(r.below(10))+out;default:return out;}
}
function generated(){
 const r=random(20261112),names=[],bases=[...rules.anywhere,...rules.word,...rules.allowed,...samples.clean,...samples.blocked];
 for(let i=0;i<6000;i++)names.push(disguise(r.pick(bases),r).slice(0,70));
 // Spelled out one letter at a time, and in two pieces.
 for(const word of [...rules.anywhere,...rules.word,...rules.allowed]){names.push([...word].join(r.pick(SEPARATORS)));const cut=1+r.below(word.length-1);names.push(word.slice(0,cut)+' '+word.slice(cut));names.push(word+'s',word+'es','x'+word,word+'x',word+word,word.toUpperCase());}
 // Random strings over the characters that matter: a few letters, every symbol, separators, accented letters, Windows-1252 bytes.
 const alphabet=[...'shitfuckaeo',...'shitfuckaeo',...Object.keys(rules.symbols),...SEPARATORS,'\xe9','\xfc','\xdf','\x8a','\x9c','\xe6','\x81','\x7f','š','€','中','😀','Z','Q'];
 for(let i=0;i<4000;i++){let name='';for(let n=1+r.below(i%40===0?70:14);n>0;n--)name+=r.pick(alphabet);names.push(name);}
 return names;
}

test('browser name check: the sample names',()=>{
 const names=createRehomingNameFilter(rules);
 assert.ok(samples.clean.length>=800&&samples.blocked.length>=200);
 assert.deepEqual(samples.clean.filter(name=>names.blocked(name)),[],'no innocent name is blocked');
 assert.deepEqual(samples.blocked.filter(name=>!names.blocked(name)),[],'every disguised blocked word is seen');
 assert.equal(names.blocked(''),false);assert.equal(names.blocked('a'.repeat(64)),false);assert.equal(names.blocked('a'.repeat(65)),true);
 assert.throws(()=>names.blocked(null),TypeError);
 assert.ok(Object.isFrozen(names));
});

test('browser name check agrees with the server on every name',()=>{
 const names=[...samples.clean,...samples.blocked,...generated()],answer=server(names),browser=createRehomingNameFilter(answer.rules);
 assert.deepEqual(Object.keys(answer.rules),['maxLength','cp1252','letters','symbols','anywhere','word','allowed']);
 const differ=names.filter((name,i)=>browser.blocked(name)!==answer.verdicts[i]);
 assert.deepEqual(differ.slice(0,10).map(name=>JSON.stringify(name)),[],`${differ.length} of ${names.length} names differ`);
 // The made names exercise both answers.
 const blocked=answer.verdicts.filter(Boolean).length;assert.ok(names.length>10000&&blocked>2000&&names.length-blocked>2000,`${blocked} of ${names.length} blocked`);
});

test('browser name check agrees with the server under a deployment\'s own words',()=>{
 const folder=mkdtempSync(join(tmpdir(),'petz-name-filter-'));
 try{
  const blocked=join(folder,'blocked.txt'),allowed=join(folder,'allowed.txt');
  writeFileSync(blocked,'# extra\nzorp\n*blarg*\nflürb # folded\n','utf8');writeFileSync(allowed,'dick\nsexy\n','utf8');
  const names=['Zorp','z0rp','Z O R P','Zorpy','megablargx','Flurb','Dick','Dickhead','Sexy Dick','Sexy','Sex','Biscuit','Shit',...generated().slice(0,1500)];
  const answer=server(names,{blocked,allowed}),browser=createRehomingNameFilter(answer.rules);
  assert.deepEqual(answer.verdicts.slice(0,13),[true,true,true,false,true,true,false,true,false,false,true,false,true]);
  assert.deepEqual(names.filter((name,i)=>browser.blocked(name)!==answer.verdicts[i]),[]);
  assert.ok(answer.rules.word.includes('zorp')&&answer.rules.anywhere.includes('blarg')&&answer.rules.word.includes('flurb')&&answer.rules.allowed.includes('sexy'));
 }finally{rmSync(folder,{recursive:true,force:true});}
});

test('browser name check: cost stays bounded for crafted names',()=>{
 const names=createRehomingNameFilter(rules);
 for(const name of ['1'.repeat(64),'@$'.repeat(32),'a '.repeat(32),'s h i t '.repeat(8),'5h1t'.repeat(16),'\xdf'.repeat(64),'ab'.repeat(32),'a55'.repeat(21),'t1'.repeat(32),'!'.repeat(64)]){
  const started=performance.now();names.blocked(name);assert.ok(performance.now()-started<250,JSON.stringify(name));
 }
});

test('browser name check refuses rules that are not rules',()=>{
 for(const bad of [null,{},[],{...rules,word:'ass'},{...rules,word:[1]},{...rules,anywhere:['A']},{...rules,allowed:['two words']},{...rules,letters:[]},{...rules,letters:{ab:'a'}},{...rules,symbols:{'1':'I'}},{...rules,symbols:{}},{...rules,cp1252:'abc'},{...rules,maxLength:0},{...rules,maxLength:'64'}])
  assert.throws(()=>createRehomingNameFilter(bad),/Invalid name rules/);
});

test('page name check loads the rules once, is lenient without them and tries again after a failure',async()=>{
 const calls=[];let answer=()=>({ok:true,json:async()=>rules});
 const fetch=async(path,options)=>{calls.push([path,options]);return answer();};
 const off=createBrowserRehomingNameCheck({enabled:false,fetch});await off.load();
 assert.equal(off.blocked('Shit'),false);assert.equal(calls.length,0,'the check is off: nothing is asked');
 const check=createBrowserRehomingNameCheck({enabled:true,fetch});
 assert.equal(check.blocked('Shit'),false,'no rules yet: the server decides');
 answer=()=>{throw Error('offline');};await check.load();assert.equal(check.blocked('Shit'),false);
 answer=()=>({ok:false,status:404,json:async()=>({error:'The name check is off'})});await check.load();assert.equal(check.blocked('Shit'),false);
 answer=()=>({ok:true,json:async()=>({word:['x']})});await check.load();assert.equal(check.blocked('Shit'),false,'an answer that is not rules is not used');
 assert.equal(calls.length,3,'each failure is tried again at the next load');
 answer=()=>({ok:true,json:async()=>rules});await Promise.all([check.load(),check.load()]);
 assert.equal(calls.length,4,'two loads at once ask once');assert.deepEqual(calls[3],['/api/rehoming/name-rules',{cache:'no-store'}]);
 assert.equal(check.blocked('Shit'),true);assert.equal(check.blocked('Sh1t'),true);assert.equal(check.blocked('Shitake'),false);assert.equal(check.blocked('Biscuit'),false);
 assert.equal(check.blocked(undefined),false);
 await check.load();assert.equal(calls.length,4,'loaded rules are kept');
});
