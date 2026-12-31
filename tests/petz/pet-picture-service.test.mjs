import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,rmSync,existsSync,utimesSync,statSync,symlinkSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {PET_ID,FAILURES,rehomedPets,contractValid,createService,serviceOptions} from '../../tools/petz/pet_picture/service.mjs';
import {httpSource,bundleManifest,pruneCache,BUNDLE_FORMATS} from '../../tools/petz/pet_picture/bundle.mjs';
import {SET,setContract,writeSetFolder,animationFile} from '../../tools/petz/pet_picture/set.mjs';

// The renderer service of the rehoming bot's pet pictures (tools/petz/pet_picture/service.mjs) and the folder it hands
// the bot, with no game resource: a rehoming store's folders and a pictures folder made here, the child that draws a
// pet replaced by a script written here that answers as child.mjs answers, and a game server's bundle replaced by a
// manifest or a fetch made here. The store's files hold a few bytes: no test here reads a pet. What the bot checks of
// the folder (rehome_bot/drawn.py in the bot's repository) is checked here: set.json written last, the file names, each
// animation's clip, frames and duration, a heartbeat never two minutes old while the service runs, every entry
// readable by the bot's user, and a pet's pictures kept for a while after it left.

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const HASH='0'.repeat(32);
// A pet's ID as the store makes one: 24 lower-case hexadecimal digits.
const id=n=>n.toString(16).padStart(24,'0');
const temporary=t=>{const dir=mkdtempSync(join(tmpdir(),'petz-picture-service-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const until=async(check,ms=10000)=>{const end=Date.now()+ms;while(!check()){if(Date.now()>end)throw Error('The wait ran out.');await new Promise(done=>setTimeout(done,20));}};

// The child, answering as child.mjs does (one JSON line; exit 0, or 2 with a reason), as its mode says: draw (a still,
// one animation and report.json), fail:<reason>, exit:<code> without an answer, hang, own-set (writes set.json itself)
// or too-wide (answers a still wider than the job's maxSide). Each start is a line of runs.jsonl beside it.
const CHILD=`import {writeFileSync,appendFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const job=JSON.parse(process.argv[2]),mode=process.argv[3];
appendFileSync(join(dirname(fileURLToPath(import.meta.url)),'runs.jsonl'),JSON.stringify({pid:process.pid,job})+'\\n');
const say=(value,code)=>process.stdout.write(JSON.stringify(value)+'\\n',()=>process.exit(code));
if(mode==='hang')setInterval(()=>{},1000);
else if(mode.startsWith('fail:'))say({ok:false,reason:mode.slice(5)},2);
else if(mode.startsWith('exit:'))process.exit(Number(mode.slice(5)));
else{
 const still=Buffer.from('still picture'),animation=Buffer.from('animation');
 writeFileSync(join(job.out,'still.png'),still);
 writeFileSync(join(job.out,'anim-01.gif'),animation);
 writeFileSync(join(job.out,'report.json'),'{}\\n');
 const set={version:1,still:{file:'still.png',width:40,height:30,bytes:still.length},
  animations:[{file:'anim-01.gif',clip:91,frames:4,durationMs:200,width:40,height:30,bytes:animation.length}]};
 if(mode==='own-set')writeFileSync(join(job.out,'set.json'),JSON.stringify(set));
 say({ok:true,set:mode==='too-wide'?{...set,still:{...set.still,width:job.maxSide+1}}:set},0);
}
`;
const DRAWN={version:1,still:{file:'still.png',width:40,height:30,bytes:13},animations:[{file:'anim-01.gif',clip:91,frames:4,durationMs:200,width:40,height:30,bytes:9}]};

// A store with its two folders, a pictures folder (made by the service), a bundle folder holding a manifest of a
// format the tool reads, and the child.
function place(t){
 const root=temporary(t),at={root,rehoming:join(root,'rehoming'),pictures:join(root,'pictures'),bundle:join(root,'bundle'),child:join(root,'child.mjs')};
 for(const dir of [join(at.rehoming,'available'),join(at.rehoming,'claimed'),at.bundle])mkdirSync(dir,{recursive:true});
 writeFileSync(join(at.bundle,'manifest.json'),JSON.stringify({format:'petz-native-application-v2'}));
 writeFileSync(at.child,CHILD);
 return at;
}
const manifestId=at=>sha(readFileSync(join(at.bundle,'manifest.json')));
// A pet in the store, as rehoming.py names its file: available, or claimed with the claim's two times.
function store(at,n,{claimed=false}={}){
 const path=join(at.rehoming,claimed?'claimed':'available',claimed?`${id(n)}.${HASH}.${HASH}.100.200.pet`:`${id(n)}.${HASH}.${HASH}.pet`);
 writeFileSync(path,'a pet file');
 return path;
}
// The child's starts so far (a line still being written is not one yet).
const runs=at=>existsSync(join(at.root,'runs.jsonl'))?readFileSync(join(at.root,'runs.jsonl'),'utf8').split('\n').flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}}):[];
const failure=(at,n)=>JSON.parse(readFileSync(join(at.pictures,`${id(n)}.failed`),'utf8'));
// The service over a place, its child started with mode (a mode, or a function of the job), its log kept, its clock
// standing still.
function service(at,{mode='draw',...options}={}){
 const state={mode,logs:[]};
 return Object.assign(state,createService({rehomingDir:at.rehoming,picturesDir:at.pictures,bundle:{dir:at.bundle},timeout:20,
  args:job=>[at.child,JSON.stringify(job),typeof state.mode==='function'?state.mode(job):state.mode],log:line=>state.logs.push(line),clock:()=>1234,...options}));
}

test('a pass draws each waiting pet in a child of its own: its pictures and report.json in place, then set.json written last under its name, and the heartbeat',async t=>{
 const at=place(t),path=store(at,1);
 mkdirSync(join(at.pictures,`.staging-${id(9)}`),{recursive:true});writeFileSync(join(at.pictures,'.0123456789ab.tmp'),'');
 const worker=service(at);
 await worker.pass();
 const folder=join(at.pictures,id(1));
 assert.deepEqual(readdirSync(folder).sort(),['anim-01.gif','report.json','set.json','still.png'],'no temporary name left');
 assert.deepEqual(JSON.parse(readFileSync(join(folder,'set.json'),'utf8')),DRAWN);
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',id(1)],'no staging folder left, and what a stopped pass left is gone');
 assert.equal(readFileSync(join(at.pictures,'.heartbeat'),'utf8'),'1234\n');
 const [{job}]=runs(at);
 assert.deepEqual(job,{pet:path,filesDir:join(at.rehoming,'files',id(1)),out:join(at.pictures,`.staging-${id(1)}`),bundle:{dir:at.bundle},cacheDir:join(at.pictures,'.cache'),size:SET.size,
  bytes:SET.bytes,fileBytes:SET.fileBytes,maxSide:SET.maxSide},'the child draws into a staging folder that becomes the pet\'s');
 assert.deepEqual(worker.logs.map(line=>line.event),['pass','drawn']);
 await worker.pass();
 assert.equal(runs(at).length,1,'a pet with its set is not drawn again');
 rmSync(join(folder,'set.json'));
 await worker.pass();
 assert.equal(runs(at).length,2,'a folder without set.json is not a set');
});

test('a missing GIF is repaired and enabling animations upgrades a deliberately still-only set once',async t=>{
 const at=place(t);store(at,5);
 const worker=service(at),folder=join(at.pictures,id(5)),gif=join(folder,'anim-01.gif');
 await worker.pass();
 rmSync(gif);
 await worker.pass();
 assert.ok(existsSync(gif));
 rmSync(gif);
 writeFileSync(join(folder,'set.json'),JSON.stringify({...DRAWN,animations:[]}));
 const report=reason=>writeFileSync(join(folder,'report.json'),JSON.stringify({rejected:[{clip:91,reason}]}));
 report('coverage');
 await worker.pass();
 report('cap');
 await service(at,{size:0}).pass();
 assert.equal(runs(at).length,2,'keep a legitimate still and respect disabled animations');
 await worker.pass();
 await worker.pass();
 assert.equal(runs(at).length,3);
 assert.ok(existsSync(gif));
});

test('set.json comes from the service alone: a child that writes it, or answers a set beyond the limits, fails the pet with output-invalid',async t=>{
 const at=place(t);store(at,2);store(at,3);
 const worker=service(at,{mode:job=>job.pet.includes(id(2))?'own-set':'too-wide'});
 await worker.pass();
 assert.deepEqual([failure(at,2).reason,failure(at,3).reason],['output-invalid','output-invalid']);
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',`${id(2)}.failed`,`${id(3)}.failed`]);
});

test('a renderer fix retries old drawing failures once without retrying unrelated failures',async t=>{
 const at=place(t);
 mkdirSync(at.pictures);
 for(const n of [6,7,8]){
  const info=statSync(store(at,n));
  writeFileSync(join(at.pictures,`${id(n)}.failed`),JSON.stringify({version:1,reason:n===8?'limits':'draw-failed',drawVersion:2,
   source:{size:info.size,mtimeMs:Math.trunc(info.mtimeMs)},bundle:manifestId(at)}));
 }
 await service(at,{mode:job=>job.pet.includes(id(7))?'fail:draw-failed':'draw'}).pass();
 await service(at).pass();
 assert.equal(runs(at).length,2);
 assert.ok(existsSync(join(at.pictures,id(6),'anim-01.gif')));
 assert.equal(existsSync(join(at.pictures,`${id(6)}.failed`)),false);
 assert.equal(failure(at,7).reason,'draw-failed');
 assert.equal(failure(at,8).reason,'limits');
});

test('a pet the renderer gives up on gets <id>.failed with a reason code alone, and is drawn again only when its file changes',async t=>{
 const at=place(t),path=store(at,4),worker=service(at,{mode:'fail:draw-failed'});
 await worker.pass();
 const info=statSync(path);
 assert.deepEqual(failure(at,4),{version:1,reason:'draw-failed',drawVersion:3,source:{size:info.size,mtimeMs:Math.trunc(info.mtimeMs)},bundle:manifestId(at)});
 assert.equal(existsSync(join(at.pictures,id(4))),false,'no picture folder');
 await worker.pass();await worker.pass();
 assert.equal(runs(at).length,1,'not tried again while the file is the same');
 utimesSync(path,info.atime,new Date(info.mtimeMs+5000));
 worker.mode='draw';
 await worker.pass();
 assert.equal(runs(at).length,2,'tried again once the file changed');
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',id(4)],'the failure goes with the set');
});

test('a failure\'s reason is the child\'s code; an answer it does not know, a crash or a heap run out are the service\'s own',async t=>{
 const cases=[['fail:limits','limits'],['fail:breed-missing','breed-missing'],['fail:pet-unreadable','pet-unreadable'],['fail:a-reason','child-failed'],
  ['exit:1','child-failed'],['exit:134','memory']];
 const at=place(t),modes=new Map(cases.map(([mode],index)=>[store(at,10+index),mode]));
 await service(at,{mode:job=>modes.get(job.pet)}).pass();
 assert.deepEqual(cases.map((_,index)=>failure(at,10+index).reason),cases.map(([,reason])=>reason));
 assert.ok(cases.every(([,reason])=>FAILURES.includes(reason)));
});

test('a pet whose file went while it was drawn, or whose bundle the child could not fetch, waits without a failure',async t=>{
 const at=place(t),gone=store(at,20);store(at,21);
 const worker=service(at,{mode:job=>job.pet===gone?'fail:pet-gone':'fail:bundle-unavailable'});
 await worker.pass();
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat']);
 await worker.pass();
 assert.equal(runs(at).length,4,'both are tried again');
});

test('a full set that timed out or ran out of memory gets one smaller animation job even after restart',async t=>{
 const at=place(t);store(at,27);store(at,28);
 await service(at,{mode:job=>job.pet.includes(id(27))?'fail:timeout':'exit:134'}).pass();
 const worker=service(at,{mode:job=>job.pet.includes(id(27))?'draw':'exit:134'});
 await worker.pass();
 await service(at).pass();
 assert.deepEqual(runs(at).map(({job})=>job.size),[9,9,1,1]);
 assert.deepEqual(JSON.parse(readFileSync(join(at.pictures,id(27),'set.json'),'utf8')),DRAWN);
 assert.equal(existsSync(join(at.pictures,`${id(27)}.failed`)),false);
 assert.equal(failure(at,28).reason,'memory');
});

test('a pet waiting for a bundle file does not block newer pets at the queue limit',async t=>{
 const at=place(t),first=store(at,24);store(at,25);
 utimesSync(first,1,1);
 const worker=service(at,{queue:1,mode:job=>job.pet===first?'fail:bundle-unavailable':'draw'});
 await worker.pass();await worker.pass();
 assert.equal(existsSync(join(at.pictures,id(25),'set.json')),true);
 worker.mode='draw';
 await worker.pass();
 assert.equal(existsSync(join(at.pictures,id(24),'set.json')),true);
});

test('a child that runs past the time limit is killed, and its pet fails with timeout',async t=>{
 const at=place(t);store(at,30);
 const worker=service(at,{mode:'hang',timeout:3}),started=Date.now();
 await worker.pass();
 assert.ok(Date.now()-started<15000,'the pass does not wait for the child');
 assert.equal(failure(at,30).reason,'timeout');
 assert.throws(()=>process.kill(runs(at)[0].pid,0),error=>error.code==='ESRCH','the child is gone');
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',`${id(30)}.failed`]);
});

test('stopping ends the child in hand without a failure or a staging folder, and ends the loop',async t=>{
 const at=place(t);store(at,31);
 const worker=service(at,{mode:'hang',timeout:60,interval:3600}),running=worker.run();
 await until(()=>runs(at).length===1);
 worker.stop();
 await running;
 assert.throws(()=>process.kill(runs(at)[0].pid,0),error=>error.code==='ESRCH','the child is gone');
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat']);
});

test('a bundle of a format this tool does not read fails the waiting pets without a child and keeps the service running; a readable one draws them',async t=>{
 const at=place(t);store(at,40);
 writeFileSync(join(at.bundle,'manifest.json'),JSON.stringify({format:'petz-native-application-v99'}));
 const worker=service(at);
 await worker.pass();
 assert.deepEqual([failure(at,40).reason,failure(at,40).bundle,runs(at).length],['bundle-format',manifestId(at),0]);
 await worker.pass();
 assert.equal(worker.logs.filter(line=>line.event==='failed').length,1,'failed once for that bundle');
 writeFileSync(join(at.bundle,'manifest.json'),JSON.stringify({format:'petz-native-application-v1'}));
 await worker.pass();
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',id(40)]);
});

test('a bundle out of reach leaves every pet waiting: no child, no failure, the heartbeat still written',async t=>{
 const at=place(t);store(at,41);rmSync(join(at.bundle,'manifest.json'));
 const worker=service(at);
 await worker.pass();
 assert.deepEqual([readdirSync(at.pictures).sort(),runs(at).length],[['.heartbeat'],0]);
 assert.ok(worker.logs.some(line=>line.event==='bundle'&&line.state==='unavailable'));
});

test('the service reads a game server\'s bundle by its address and gives the child the address and the cache folder',async t=>{
 const at=place(t);store(at,42);
 const server=createServer((request,response)=>{
  if(request.url==='/api/native-application/manifest.json')response.end(readFileSync(join(at.bundle,'manifest.json')));
  else{response.statusCode=404;response.end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));t.after(()=>{server.closeAllConnections();server.close();});
 const url=`http://127.0.0.1:${server.address().port}/api/native-application/`,cache=join(at.root,'cache');
 await service(at,{bundle:{url},cacheDir:cache}).pass();
 assert.deepEqual(runs(at)[0].job.bundle,{url,cacheDir:cache});
 assert.deepEqual(readdirSync(at.pictures).sort(),['.heartbeat',id(42)]);
});

test('a pet that left the store keeps its folder and its failure for the keep time, so that the bot can show the still again, then loses them, a bounded number a pass',async t=>{
 const at=place(t),first=store(at,50),second=store(at,51),moved=store(at,52,{claimed:true}),clock={now:0};
 const worker=service(at,{keep:600,removals:1,clock:()=>clock.now,mode:job=>job.pet===second?'fail:limits':'draw'});
 await worker.pass();
 // Beside them, names the service does not write: two files and three folders.
 const files=['notes.txt',`${id(53)}.failed.txt`],folders=[`ABCDEF${'0'.repeat(18)}`,'0'.repeat(25),'.cache'],others=[...files,...folders];
 for(const name of files)writeFileSync(join(at.pictures,name),'');
 for(const name of folders)mkdirSync(join(at.pictures,name));
 const pictures=()=>readdirSync(at.pictures).filter(name=>!others.includes(name)).sort(),all=['.heartbeat',id(50),`${id(51)}.failed`,id(52)];
 assert.deepEqual(pictures(),all);
 // Two pets leave; a third is missing from one listing only, as when the store moves it between its folders.
 rmSync(first);rmSync(second);rmSync(moved);
 clock.now=1000;await worker.pass();
 writeFileSync(moved,'a pet file');
 clock.now=600999;await worker.pass();
 assert.deepEqual(pictures(),all,'kept until the keep time has run');
 clock.now=601000;await worker.pass();
 assert.equal(pictures().length,3,'then removed, one a pass');
 clock.now=601001;await worker.pass();
 assert.deepEqual(pictures(),['.heartbeat',id(52)],'the pet that was missing once keeps its pictures');
 assert.deepEqual(readdirSync(at.pictures).filter(name=>others.includes(name)).sort(),[...others].sort(),'nothing else is touched');
 assert.equal(runs(at).length,3,'no pet drawn again');
});

test('the service writes the heartbeat every HEARTBEAT_SECONDS from its own process, between passes and while a child draws',async t=>{
 const value=at=>Number(existsSync(join(at.pictures,'.heartbeat'))?readFileSync(join(at.pictures,'.heartbeat'),'utf8'):0);
 for(const mode of ['draw','hang']){
  const at=place(t);store(at,32);
  let tick=0,first=0;
  const worker=service(at,{mode,timeout:60,interval:3600,heartbeat:.1,clock:()=>++tick}),running=worker.run();
  await until(()=>mode==='draw'?existsSync(join(at.pictures,id(32),'set.json')):runs(at).length===1);
  await until(()=>(first=value(at))>0);
  await until(()=>value(at)>=first+3);
  if(mode==='hang')assert.equal(process.kill(runs(at)[0].pid,0),true,'the child is still drawing');
  worker.stop();
  await running;
 }
});

test('every folder and file the bot reads is readable by its user: folders 0755 and files 0644, whatever the umask',async t=>{
 const at=place(t);store(at,80);store(at,81);
 const posix=process.platform!=='win32',umask=posix?process.umask(0o077):null;
 t.after(()=>{if(posix)process.umask(umask);});
 await service(at,{mode:job=>job.pet.includes(id(81))?'fail:limits':'draw'}).pass();
 const folder=join(at.pictures,id(80)),mode=path=>statSync(path).mode&0o777;
 const files=[join(at.pictures,'.heartbeat'),join(at.pictures,`${id(81)}.failed`),...readdirSync(folder).map(name=>join(folder,name))];
 assert.equal(files.length,6,'the heartbeat, the failure, set.json, report.json and the two pictures');
 // Modes are a POSIX system's: Windows keeps none of these bits.
 if(posix){
  assert.deepEqual([at.pictures,folder].map(mode),[0o755,0o755],'the pictures folder the service made, and the pet\'s');
  assert.deepEqual(files.map(mode),files.map(()=>0o644));
 }
});

test('only the store\'s own file names are pets, by an ID of 24 lower-case hexadecimal digits; nothing else names a path',async t=>{
 const at=place(t),available=join(at.rehoming,'available'),claimed=join(at.rehoming,'claimed');
 store(at,60);store(at,61,{claimed:true});
 for(const name of [`ABCDEF${'0'.repeat(18)}.${HASH}.${HASH}.pet`,`${'0'.repeat(23)}.${HASH}.${HASH}.pet`,`${'0'.repeat(25)}.${HASH}.${HASH}.pet`,`${id(62)}.pet`,
  `${id(63)}.${HASH}.${HASH}.pet.tmp`,`.pending-${id(64)}`,`x${id(65)}.${HASH}.${HASH}.pet`,`..${id(66)}.${HASH}.${HASH}.pet`,`${id(67)}.${HASH}.${HASH}.PET`,
  `${id(68)}.${HASH}.${HASH}.1.2.pet`])writeFileSync(join(available,name),'a pet file');
 writeFileSync(join(claimed,`${id(69)}.${HASH}.${HASH}.pet`),'a pet file');
 writeFileSync(join(claimed,`${id(70)}.${HASH}.${HASH}.1234567890123.pet`),'a pet file');
 mkdirSync(join(available,`${id(71)}.${HASH}.${HASH}.pet`));
 // A link is not a pet file either (where this system lets a test make one).
 try{symlinkSync(join(available,`${id(60)}.${HASH}.${HASH}.pet`),join(available,`${id(72)}.${HASH}.${HASH}.pet`));}catch(error){if(!['EPERM','EACCES'].includes(error.code))throw error;}
 assert.deepEqual([...(await rehomedPets(at.rehoming)).keys()].sort(),[id(60),id(61)]);
 for(const name of [`../${id(1)}`,`${id(1)}/..`,`ABCDEF${'0'.repeat(18)}`,'0'.repeat(23),'0'.repeat(25),`${id(1)}\n`,'',`${id(1)}.failed`,`.staging-${id(1)}`]){
  assert.equal(PET_ID.test(name),false,JSON.stringify(name));
 }
 assert.equal(PET_ID.test(id(1)),true);
 assert.deepEqual(await rehomedPets(join(at.root,'none')),new Map(),'a store not made yet holds no pet');
});

test('set.json, what the bot reads, gives the still\'s file, size and bytes and each animation\'s in order; report.json keeps the rest',async t=>{
 const drawn={compatible:12,framing:{width:400,height:300,factor:2},bytes:8,still:{clip:0,frame:0,png:Uint8Array.of(1,2,3),bytes:3,coverage:.98},
  animations:[{clip:91,frames:44,durationMs:2200,gif:Uint8Array.of(4,5,6,7),bytes:4,coverage:.95,colours:40,motion:{tail:80,head:10,body:5,paws:1}},
   {clip:12,frames:20,durationMs:1000,gif:Uint8Array.of(8),bytes:1,coverage:.93,colours:35,motion:{tail:0,head:60,body:5,paws:1}}],
  rejected:[{clip:5,reason:'coverage',coverage:.8}],missingTextures:['GONE']};
 const contract={version:1,still:{file:'still.png',width:400,height:300,bytes:3},animations:[
  {file:'anim-01.gif',clip:91,frames:44,durationMs:2200,width:400,height:300,bytes:4},{file:'anim-02.gif',clip:12,frames:20,durationMs:1000,width:400,height:300,bytes:1}]};
 assert.deepEqual(setContract(drawn),contract);
 assert.ok(contractValid(contract,SET));
 // The files are still.png, then anim-01.gif to anim-09.gif in order, two digits, no gap.
 const nine=setContract({...drawn,animations:Array.from({length:9},()=>drawn.animations[1])});
 assert.deepEqual(nine.animations.map(item=>item.file),Array.from({length:9},(_,index)=>`anim-0${index+1}.gif`));
 assert.ok(contractValid(nine,SET));
 const dir=temporary(t);
 assert.deepEqual(await writeSetFolder(dir,drawn,{ms:5}),contract);
 assert.deepEqual(readdirSync(dir).sort(),['anim-01.gif','anim-02.gif','report.json','set.json','still.png'],'no temporary name left');
 assert.deepEqual(JSON.parse(readFileSync(join(dir,'set.json'),'utf8')),contract);
 assert.deepEqual([[...readFileSync(join(dir,'still.png'))],[...readFileSync(join(dir,'anim-02.gif'))]],[[1,2,3],[8]]);
 const report=JSON.parse(readFileSync(join(dir,'report.json'),'utf8'));
 assert.deepEqual([report.compatible,report.rejected,report.missingTextures,report.animations[1].motion,report.ms],[12,drawn.rejected,['GONE'],drawn.animations[1].motion,5]);
});

test('a set a child answers is installed only when it keeps to the contract and the limits',()=>{
 const limits={size:2,fileBytes:100,maxSide:50};
 const good={version:1,still:{file:'still.png',width:50,height:40,bytes:100},animations:[{file:'anim-01.gif',clip:91,frames:4,durationMs:200,width:50,height:40,bytes:100}]};
 assert.ok(contractValid(good,limits));
 assert.ok(contractValid({...good,animations:[]},limits),'a still alone');
 const still=changes=>({...good,still:{...good.still,...changes}}),animation=changes=>({...good,animations:[{...good.animations[0],...changes}]});
 const without=key=>{const {[key]:_,...rest}=good.animations[0];return {...good,animations:[rest]};};
 for(const key of ['file','clip','frames','durationMs','width','height','bytes'])assert.equal(contractValid(without(key),limits),false,`an animation without ${key}`);
 for(const file of ['anim-1.gif','anim-001.gif','ANIM-01.GIF','anim-01.png','anim-00.gif'])assert.equal(contractValid(animation({file}),limits),false,file);
 assert.equal(contractValid({...good,animations:[good.animations[0],{...good.animations[0],file:'anim-03.gif'}]},limits),false,'a gap');
 for(const [label,set] of Object.entries({'another version':{...good,version:2},'a key more':{...good,report:{}},'a key less':{version:1,still:good.still},
  'a still in capitals':still({file:'STILL.PNG'}),
  'a key more in the still':still({clip:0}),'another file for the still':still({file:'still.gif'}),'a still too wide':still({width:51}),'a still too large':still({bytes:101}),
  'an empty still':still({bytes:0}),'a size not whole':still({height:39.5}),'a key more in an animation':animation({coverage:1}),
  'an animation out of its place':animation({file:'anim-02.gif'}),'a path':animation({file:'../anim-01.gif'}),'another size':animation({width:49}),
  'a duration not of its frames':animation({durationMs:201}),'no frames':animation({frames:0}),'a clip below 0':animation({clip:-1}),
  'too many animations':{...good,animations:[0,1,2].map(index=>({...good.animations[0],file:animationFile(index)}))},'a list':[],'nothing':null})){
  assert.equal(contractValid(set,limits),false,label);
 }
});

test('the service\'s settings: options over environment variables with plain names; a missing or wrong one is a sentence that names it',()=>{
 const env={REHOMING_DIR:'store-folder',PICTURES_DIR:'picture-folder',BUNDLE_URL:'http://game.invalid:8081/api/native-application/'};
 const config=serviceOptions({},env);
 assert.deepEqual(config,{rehomingDir:'store-folder',picturesDir:'picture-folder',cacheDir:join('picture-folder','.cache'),bundle:{url:env.BUNDLE_URL},
  interval:30,timeout:60,heap:768,queue:20,removals:100,keep:600,heartbeat:10,size:9,bytes:8388608,fileBytes:4194304,maxSide:1024});
 assert.deepEqual(serviceOptions({interval:'5',heap:'512',keep:'120'},{...env,INTERVAL_SECONDS:'60',TIMEOUT_SECONDS:'90',QUEUE_SIZE:'3',REMOVALS_PER_PASS:'7',
  KEEP_SECONDS:'60',HEARTBEAT_SECONDS:'30',SET_SIZE:'0',SET_BYTES:'2048',FILE_BYTES:'1024',MAX_SIDE:'640',CACHE_DIR:'cache-folder'}),
 {...config,cacheDir:'cache-folder',interval:5,timeout:90,heap:512,queue:3,removals:7,keep:120,heartbeat:30,size:0,bytes:2048,fileBytes:1024,maxSide:640},
 'an option over its variable');
 assert.deepEqual(serviceOptions({bundle:'bundle-folder'},{REHOMING_DIR:'store-folder',PICTURES_DIR:'picture-folder'}).bundle,{dir:'bundle-folder'});
 assert.throws(()=>serviceOptions({},{...env,REHOMING_DIR:''}),/Set REHOMING_DIR \(--rehoming\)/);
 assert.throws(()=>serviceOptions({},{...env,PICTURES_DIR:undefined}),/Set PICTURES_DIR \(--pictures\)/);
 assert.throws(()=>serviceOptions({},{REHOMING_DIR:'store-folder',PICTURES_DIR:'picture-folder'}),/Set BUNDLE_URL \(--bundle-url\)/,'no default address');
 // A heartbeat at most 30 seconds apart (the bot waits two minutes), a pet's pictures kept a second at least, and no
 // file larger or wider than the bot takes.
 for(const [name,value] of [['INTERVAL_SECONDS','0'],['TIMEOUT_SECONDS','1'],['HEAP_MB','64'],['QUEUE_SIZE','1e3'],['SET_SIZE','10'],['MAX_SIDE','-5'],
  ['FILE_BYTES','4 MiB'],['HEARTBEAT_SECONDS','31'],['HEARTBEAT_SECONDS','0'],['KEEP_SECONDS','0'],['FILE_BYTES','4194305'],['MAX_SIDE','1025']]){
  assert.throws(()=>serviceOptions({},{...env,[name]:value}),new RegExp(`${name} \\(--[a-z-]+\\) takes a whole number`),`${name}=${value}`);
 }
});

// A game server's bundle as a fetch sees it: a manifest naming two content-addressed files, and a file whose bytes are
// not those of its name, each answered at its address under the bundle's, any other a 404; every request recorded.
const BASE='http://game.invalid:8081/api/native-application/';
const DATA=new TextEncoder().encode('{"breeds":[]}'),BYTES=Uint8Array.of(1,2,3,4);
const NAMES={data:`${sha(DATA)}.json`,bytes:`${sha(BYTES)}.bin`,wrong:`${'f'.repeat(64)}.bin`};
const MANIFEST=new TextEncoder().encode(JSON.stringify({format:'petz-native-application-v2',payload:NAMES.data,files:[{file:NAMES.bytes}]}));
function gameServer(){
 const files=new Map([['manifest.json',MANIFEST],[NAMES.data,DATA],[NAMES.bytes,BYTES],[NAMES.wrong,BYTES]]),asked=[];
 const fetchImpl=async(url,options)=>{
  asked.push(String(url));
  assert.ok(options.signal instanceof AbortSignal,'every request has a time limit');
  const name=String(url).slice(BASE.length);
  return String(url).startsWith(BASE)&&files.has(name)?new Response(files.get(name)):new Response(null,{status:404});
 };
 return {asked,fetchImpl};
}

test('a bundle from a game server: a content-addressed file checked against its name, kept in the cache and read from there again; the manifest asked every time',async t=>{
 const cache=temporary(t),{asked,fetchImpl}=gameServer(),source=httpSource({url:BASE.slice(0,-1),cacheDir:cache,fetchImpl});
 const bytes=async name=>[...new Uint8Array(await (await source(`/native-application/${name}`)).arrayBuffer())];
 assert.deepEqual([await bytes(NAMES.bytes),await bytes(NAMES.bytes)],[[1,2,3,4],[1,2,3,4]]);
 assert.deepEqual(asked,[BASE+NAMES.bytes],'fetched once, then read from the cache');
 assert.deepEqual([...readFileSync(join(cache,NAMES.bytes))],[1,2,3,4]);
 writeFileSync(join(cache,NAMES.bytes),'changed');
 assert.deepEqual(await bytes(NAMES.bytes),[1,2,3,4],'a cached file that no longer matches its name is fetched again');
 assert.deepEqual([...readFileSync(join(cache,NAMES.bytes))],[1,2,3,4]);
 assert.deepEqual(await (await source('/native-application/manifest.json')).json(),JSON.parse(new TextDecoder().decode(MANIFEST)));
 await source('/native-application/manifest.json');
 assert.deepEqual(asked.slice(2),[BASE+'manifest.json',BASE+'manifest.json']);
 assert.deepEqual(await source(`/native-application/${NAMES.wrong}`),{ok:false,status:502},'bytes that are not their name\'s');
 assert.deepEqual(await source(`/native-application/${'e'.repeat(64)}.json`),{ok:false,status:404});
 const count=asked.length;
 for(const name of ['../../etc/passwd','notes.txt','MANIFEST.JSON',`${'0'.repeat(63)}.bin`])assert.deepEqual(await source(`/native-application/${name}`),{ok:false,status:404},name);
 assert.equal(asked.length,count,'a name not of a bundle file is not asked for');
 assert.deepEqual(readdirSync(cache).sort(),[NAMES.bytes],'only checked files are kept, under their names');
 const away=httpSource({url:BASE,cacheDir:cache,fetchImpl:async()=>{throw TypeError('fetch failed');}});
 await assert.rejects(away('/native-application/manifest.json'),error=>error.code==='bundle-unavailable');
 for(const url of ['file:///bundle/','ftp://game.invalid/bundle/','http://user:secret@game.invalid/bundle/','http://game.invalid/bundle/?x=1','http://game.invalid/bundle/#x','game']){
  assert.throws(()=>httpSource({url,cacheDir:cache,fetchImpl}),error=>error.code==='bundle-url',url);
 }
 assert.throws(()=>httpSource({url:BASE,fetchImpl}),/cache folder/);
});

test('a bundle\'s manifest gives its identity and the files it names; a format this tool does not read is refused with that identity, a manifest out of reach as unavailable',async()=>{
 const answer=bytes=>async()=>new Response(bytes);
 assert.deepEqual(await bundleManifest(answer(MANIFEST)),{id:sha(MANIFEST),format:'petz-native-application-v2',names:new Set([NAMES.data,NAMES.bytes])});
 assert.deepEqual(BUNDLE_FORMATS,['petz-native-application-v1','petz-native-application-v2']);
 const unknown=new TextEncoder().encode(JSON.stringify({format:'petz-native-application-v3'}));
 await assert.rejects(bundleManifest(answer(unknown)),error=>error.code==='bundle-format'&&error.id===sha(unknown));
 await assert.rejects(bundleManifest(answer(new TextEncoder().encode('<html>'))),error=>error.code==='bundle-format');
 await assert.rejects(bundleManifest(async()=>new Response(null,{status:503})),error=>error.code==='bundle-unavailable');
 await assert.rejects(bundleManifest(async()=>{throw TypeError('fetch failed');}),error=>error.code==='bundle-unavailable');
});

test('the cache keeps the files the bundle names and its own rankings, and loses an earlier bundle\'s files and rankings and unfinished writes',async t=>{
 const cache=temporary(t),manifest={id:sha(MANIFEST),names:new Set([NAMES.data,NAMES.bytes])},mine=`rank-${manifest.id.slice(0,16)}-cat.json`;
 const kept=[NAMES.data,NAMES.bytes,mine,'notes.txt'];
 for(const name of [...kept,`${'a'.repeat(64)}.bin`,`rank-${'b'.repeat(16)}-dog.json`,`.${NAMES.bytes}.0123456789ab.tmp`,`${mine}.0123456789ab.tmp`]){
  writeFileSync(join(cache,name),'x');
 }
 assert.equal(await pruneCache(cache,manifest),4);
 assert.deepEqual(readdirSync(cache).sort(),[...kept].sort());
 assert.equal(await pruneCache(join(cache,'none'),manifest),0,'no cache yet');
});
