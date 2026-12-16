import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import {buildWebRelease,auditOutput} from '../../tools/shared/build_web_release.mjs';

const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'petz-web-build-'));
 t.after(async()=>{assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep));await fs.rm(root,{recursive:true,force:true});});
 const web=path.join(root,'web');await fs.mkdir(path.join(web,'vendor'),{recursive:true});
 const files={'app.js':"import {value} from './shared.js'; export {value}; export const later=()=>import('./lazy.js');",'shared.js':'export const value=42;', 'lazy.js':'export const lazy=7;', 'browser-native-application-worker.js':"import {value} from './shared.js'; globalThis.workerValue=value;", 'browser-voice-recognizer-worker.js':'globalThis.voiceReady=true;', 'style.css':'body{color:black}', 'index.html':'<link rel="stylesheet" href="/petz/style.css"><script id="game-entry" type="module" src="/petz/app.js"></script>', 'vendor/fflate.js':'export const untouched=()=>42;', 'vendor/fflate.LICENSE':'fixture licence', 'native-wasm-kernels.wasm':'wasm fixture', 'native-wasm-kernels-scalar.wasm':'scalar fixture', 'browser-picture-keep-worker.js':"import {value} from './shared.js'; globalThis.pictureWorker=value;", 'browser-ballz-pose-worker.js':"import {value} from './shared.js'; globalThis.poseWorker=value;", 'vendor/jxl_dec.wasm':'decoder fixture', 'vendor/jxl_enc.wasm':'encoder fixture', 'vendor/jxl.LICENSE':'codec licence', 'vendor/jxl-third-party.LICENSE':'codec notices'};
 files['browser-file-archive-worker.js']="export const decoder=new URL('../vendor/libarchive.wasm',import.meta.url);";
 files['vendor/libarchive.wasm']='archive fixture';files['vendor/libarchive.LICENSE']='archive licence';
 files['browser-ballz-draw-worker.js']="import {value} from './shared.js';globalThis.drawWorker=value;";
 files['browser-mod-archive-worker.js']="import {value} from './shared.js';globalThis.fixtureModWorker=value;";
 files['browser-rehome-network-worker.js']="import {value} from './shared.js';globalThis.fixtureRehomeWorker=value;";
 files['browser-voice-capture-worklet.js']="registerProcessor('fixture',class {});";
 for(const [name,body]of Object.entries(files))await fs.writeFile(path.join(web,name),body);
 return{root,web};
}

test('complete versioned graph is deterministic across output directories and binds exact emitted bytes',async t=>{
 const {root,web}=await fixture(t),a=path.join(root,'a'),b=path.join(root,'deeper','b');
 const first=await buildWebRelease({webRoot:web,outRoot:a}),second=await buildWebRelease({webRoot:web,outRoot:b});
 assert.equal(first.release,second.release);assert.equal(first.inputs,12);
 const directory=path.join(a,'releases',first.release),bytes=await fs.readFile(path.join(directory,'manifest.json'));
 assert.equal(hash(bytes),first.release);
 const manifest=JSON.parse(bytes);assert.equal(manifest.entries.worker,'browser-native-application-worker.js');
 assert.ok(manifest.files.some(file=>file.path==='browser-rehome-network-worker.js'));
 assert.ok(manifest.files.some(file=>file.path==='browser-ballz-draw-worker.js'));
 assert.match(await fs.readFile(path.join(directory,'browser-file-archive-worker.js'),'utf8'),/\.\/libarchive\.wasm/);
 for(const name of ['libarchive.wasm','libarchive.LICENSE'])assert.ok(manifest.files.some(file=>file.path===name));
 assert.deepEqual(await fs.readFile(path.join(directory,'fflate.js')),await fs.readFile(path.join(web,'vendor','fflate.js')));
 for(const file of manifest.files){const data=await fs.readFile(path.join(directory,file.path));assert.equal(data.length,file.size);assert.equal(hash(data),file.sha256);assert.deepEqual(data,await fs.readFile(path.join(b,'releases',second.release,file.path)));}
 assert.match(await fs.readFile(path.join(a,'index.html'),'utf8'),new RegExp('<script id="game-entry" type="module" src="/releases/'+first.release+'/app.js"'));
 const maps=manifest.files.filter(f=>f.path.endsWith('.map'));assert.ok(maps.length);
 for(const file of maps){const map=JSON.parse(await fs.readFile(path.join(directory,file.path)));assert.equal(map.sourceRoot,'petz-source:///');assert.ok(map.sources.every(s=>s.startsWith('web/')&&!s.includes('..')));}
 assert.equal((await buildWebRelease({webRoot:web,outRoot:a})).release,first.release);
 await fs.writeFile(path.join(web,'shared.js'),'export const value=43;');
 const changed=await buildWebRelease({webRoot:web,outRoot:a});assert.notEqual(changed.release,first.release);
 assert.equal(await fs.readFile(path.join(directory,'manifest.json'),'utf8'),bytes.toString());
});

test('a web root with Oddballz compiles it into the same release under its own names and leaves every Petz 5 file as it was',async t=>{
 const {root,web}=await fixture(t),alone=path.join(root,'alone'),both=path.join(root,'both');
 const first=await buildWebRelease({webRoot:web,outRoot:alone}),before=JSON.parse(await fs.readFile(path.join(alone,'releases',first.release,'manifest.json')));
 assert.equal(before.entries.oddballzApp,undefined);await assert.rejects(fs.access(path.join(alone,'oddballz.html')));
 await fs.mkdir(path.join(web,'oddballz'));
 const game={'app.js':"import {value} from '../shared.js';export const made=()=>new Worker(new URL('./background-ticker-worker.js',import.meta.url));export const later=()=>import('./later.js');export {value};",
  'later.js':'export const late=9;','background-ticker-worker.js':'self.onmessage=()=>self.postMessage(0);','style.css':'canvas{display:block}',
  'index.html':'<link rel="stylesheet" href="/oddballz/style.css"><script type="module" src="/oddballz/app.js"></script>'};
 for(const [name,body]of Object.entries(game))await fs.writeFile(path.join(web,'oddballz',name),body);
 const second=await buildWebRelease({webRoot:web,outRoot:both}),directory=path.join(both,'releases',second.release);
 const manifest=JSON.parse(await fs.readFile(path.join(directory,'manifest.json')));
 assert.notEqual(second.release,first.release);assert.equal(second.inputs,first.inputs);assert.equal(second.oddballzInputs,4);assert.deepEqual(second.transformed,['browser-file-archive-worker.js','oddballz/app.js']);
 assert.deepEqual(manifest.entries,{...before.entries,oddballzApp:'oddballz-app.js',oddballzStyle:'oddballz-style.css'});
 const rows=new Map(manifest.files.map(file=>[file.path,file]));
 for(const file of before.files)assert.deepEqual(rows.get(file.path),file,file.path);
 const added=manifest.files.map(file=>file.path).filter(name=>!before.files.some(file=>file.path===name));
 assert.ok(added.every(name=>name.startsWith('oddballz-')),added.join());
 for(const name of ['oddballz-app.js','oddballz-app.js.map','oddballz-background-ticker-worker.js','oddballz-style.css'])assert.ok(added.includes(name),name);
 assert.ok(added.some(name=>/^oddballz-(?!app\.|background-).+\.js$/.test(name)),added.join()); //the lazily imported module's own file
 assert.deepEqual(await fs.readFile(path.join(directory,'oddballz-style.css')),await fs.readFile(path.join(web,'oddballz','style.css')));
 // The ticker is a classic worker: its compiled file has no module syntax.
 assert.doesNotMatch(await fs.readFile(path.join(directory,'oddballz-background-ticker-worker.js'),'utf8'),/^\s*(?:import|export)\b/m);
 const app=await fs.readFile(path.join(directory,'oddballz-app.js'),'utf8');assert.match(app,/new URL\("\.\/oddballz-background-ticker-worker\.js", import\.meta\.url\)/);
 const entry=await import(pathToFileURL(path.join(directory,'oddballz-app.js')).href);assert.equal(entry.value,42);assert.equal((await entry.later()).late,9);
 assert.equal(await fs.readFile(path.join(both,'oddballz.html'),'utf8'),`<link rel="stylesheet" href="/releases/${second.release}/oddballz-style.css"><script type="module" src="/releases/${second.release}/oddballz-app.js"></script>`);
 assert.match(await fs.readFile(path.join(both,'index.html'),'utf8'),new RegExp('src="/releases/'+second.release+'/app.js"'));
 assert.match(await fs.readFile(path.join(web,'oddballz','app.js'),'utf8'),/'\.\/background-ticker-worker\.js'/);
});

test('an immutable release keeps the mod engine commit it was built with across deployments',async t=>{
 const {root,web}=await fixture(t),outRoot=path.join(root,'out');
 // Both entry points use the same immutable module, as the installer and runtime do.
 await fs.copyFile(new URL('../../web/petz/browser-mod-engine.js',import.meta.url),path.join(web,'browser-mod-engine.js'));
 await fs.copyFile(new URL('../../web/petz/browser-mod-archive-client.js',import.meta.url),path.join(web,'browser-mod-archive-client.js'));
 await fs.writeFile(path.join(web,'shared.js'),"export {MOD_ENGINE_VERSION as value} from './browser-mod-engine.js';");
 // The production lazy client constructs its own module-relative URL. A tiny decoder
 // identifies the build that supplied it, on both the worker and page paths.
 await fs.writeFile(path.join(web,'lazy.js'),"export {createModArchiveReader} from './browser-mod-archive-client.js';");
 await fs.writeFile(path.join(web,'browser-mod-content-types.js'),'export class ModPackError extends Error {}');
 await fs.writeFile(path.join(web,'browser-mod-pack.js'),"import {value} from './shared.js'; export const readModPackageFile=async()=>value;");
 await fs.writeFile(path.join(web,'browser-mod-archive-worker.js'),"export {readModPackageFile} from './browser-mod-pack.js';");
 const firstCommit='a'.repeat(40),secondCommit='b'.repeat(40);
 const local=await buildWebRelease({webRoot:web,outRoot});
 const localEntry=pathToFileURL(path.join(outRoot,'releases',local.release,'app.js')).href;
 assert.equal((await import(localEntry)).value,'git-'+'0'.repeat(40));
 const first=await buildWebRelease({webRoot:web,outRoot,engineCommit:firstCommit});
 const second=await buildWebRelease({webRoot:web,outRoot,engineCommit:secondCommit});
 assert.notEqual(first.release,second.release);
 for(const [built,commit] of [[first,firstCommit],[second,secondCommit]]){
  const directory=path.join(outRoot,'releases',built.release);
  const entry=name=>pathToFileURL(path.join(directory,name)).href;
  const app=await import(entry('app.js'));
  assert.equal(app.value,'git-'+commit);
  const {createModArchiveReader}=await app.later();
  let requested,workerType;
  class ModuleWorker{
   constructor(url,options){requested=url.href;workerType=options.type;}
   postMessage({file,options}){
    import(requested).then(worker=>worker.readModPackageFile(file,options)).then(
     result=>this.onmessage({data:{result}}),()=>this.onerror());
   }
   terminate(){}
  }
  const worker=createModArchiveReader(ModuleWorker),fallback=createModArchiveReader(null);
  try{
   assert.equal(await worker.read(null,{}),'git-'+commit);
   assert.equal(requested,entry('browser-mod-archive-worker.js'));
   assert.equal(workerType,'module');
   assert.equal(await fallback.read(null,{}),'git-'+commit);
  }finally{worker.close();fallback.close();}
  try{await import(entry('browser-native-application-worker.js'));assert.equal(globalThis.workerValue,'git-'+commit);}
  finally{delete globalThis.workerValue;}
 }
 await assert.rejects(buildWebRelease({webRoot:web,outRoot,engineCommit:'short'}),/engine commit/i);
 assert.equal(JSON.parse(await fs.readFile(path.join(outRoot,'current.json'))).release,second.release);
});

test('nested update factories retain behavior without added function-name property writes',async t=>{
 const {root,web}=await fixture(t);
 const source=`
 function createWorldUpdate(state){
  const read=()=>state.tick;
  function* updateTask(){state.tick=read()+1;yield state.tick;}
  return {update:()=>Array.from(updateTask())[0]};
 }
 export function run(ticks){
  const state={tick:0},scratch=new DataView(new ArrayBuffer(32));let sum=0;
  for(let tick=0;tick<ticks;tick++){
   const view=(at,names)=>{const result={};names.forEach((name,i)=>Object.defineProperty(result,name,{
    enumerable:true,get:()=>scratch.getInt32(at+i*4,true),set:value=>scratch.setInt32(at+i*4,value,true)
   }));return result;};
   const origin=view(0,['x','y']),cursor=view(8,['x','y']),rect=view(16,['left','top','right','bottom']);
   origin.x=createWorldUpdate(state).update();cursor.y=origin.x*2;rect.right=cursor.y+3;
   sum+=rect.right;
  }
  return {tick:state.tick,sum,bytes:Array.from(new Uint8Array(scratch.buffer))};
 }`;
 await fs.writeFile(path.join(web,'app.js'),source);
 const outRoot=path.join(root,'out'),result=await buildWebRelease({webRoot:web,outRoot});
 const directory=path.join(outRoot,'releases',result.release);
 const compiled=await fs.readFile(path.join(directory,'app.js'),'utf8');
 assert.doesNotMatch(compiled,/\b__name\b|\b__defProp\b/);
 const original=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const bundled=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
 const observe=run=>{
  const defineProperty=Object.defineProperty;let writes=0,nameWrites=0;
  Object.defineProperty=(target,key,descriptor)=>{writes++;if(typeof target==='function'&&key==='name')nameWrites++;return defineProperty(target,key,descriptor);};
  try{return {value:run(30),writes,nameWrites};}finally{Object.defineProperty=defineProperty;}
 };
 const expected=observe(original.run),actual=observe(bundled.run);
 assert.equal(expected.value.tick,30);assert.equal(expected.value.sum,1020);
 assert.equal(expected.writes,240);assert.equal(expected.nameWrites,0);
 assert.deepEqual(actual,expected);
 const map=JSON.parse(await fs.readFile(path.join(directory,'app.js.map')));
 assert.ok(map.sourcesContent.includes(source));assert.equal(map.sourceRoot,'petz-source:///');
});

test('the File Manager worker loads the decoder from the same release',async t=>{
 const {root,web}=await fixture(t);
 for(const file of ['browser-file-archive-worker.js','browser-file-import.js','vendor/libarchive.js','vendor/libarchive.wasm']){
  const source=file.startsWith('vendor/')?file:'shared/'+file;
  const url=new URL('../../web/'+source,import.meta.url);
  // The miniature release fixture keeps shared modules at the web root.
  if(file==='browser-file-archive-worker.js'){
   const worker=await fs.readFile(url,'utf8');
   await fs.writeFile(path.join(web,file),worker.replace('../vendor/libarchive.js','./vendor/libarchive.js'));
  }else await fs.copyFile(url,path.join(web,file));
 }
 const outRoot=path.join(root,'archive');
 const {release}=await buildWebRelease({webRoot:web,outRoot});
 const text=await fs.readFile(path.join(outRoot,'releases',release,'browser-file-archive-worker.js'),'utf8');
 assert.ok(text.includes('./libarchive.wasm'));
 assert.ok(!text.includes('../vendor/libarchive.wasm'));
});

test('unknown dynamic module imports fail before publication',async t=>{
 const {root,web}=await fixture(t);await fs.writeFile(path.join(web,'app.js'),"export const load=name=>import(name);");
 await assert.rejects(buildWebRelease({webRoot:web,outRoot:path.join(root,'out')}),/Unresolved source dynamic import/);
 await assert.rejects(fs.access(path.join(root,'out','current.json')));
});

test('output graph audit rejects raw source and traversal imports',()=>{
 for(const specifier of ['./missing.js','/petz/app.js','../other.js'])assert.throws(()=>auditOutput(new Map([['app.js',Buffer.from(`import '${specifier}';`)]])),/escapes release/);
 assert.throws(()=>auditOutput(new Map([['app.js',Buffer.from('import(window.module);')]])),/dynamic import/);
 assert.throws(()=>auditOutput(new Map([['app.js',Buffer.from("new Worker('/unversioned-worker.js');")]])),/URL escapes release/);
 assert.throws(()=>auditOutput(new Map([['app.js',Buffer.from("new URL('./missing-worker.js',import.meta.url);")]])),/URL escapes release/);
 assert.throws(()=>auditOutput(new Map([['app.js',Buffer.from("context.audioWorklet.addModule('/raw-worklet.js');")]])),/Unversioned worklet/);
});

test('build-only transforms resolve crash-store imports and version the optional voice worker',async t=>{
 const {root,web}=await fixture(t);
 await fs.writeFile(path.join(web,'app.js'),"export {open} from './browser-crash-attachments.js';export {start} from './browser-voice-capture.js';");
 await fs.writeFile(path.join(web,'browser-crash-attachments.js'),"export async function open(module){return import(module);}");
 const names=['pet','playscene','photo','upload'];
 for(const name of names)await fs.writeFile(path.join(web,'browser-native-'+name+'-storage.js'),'export const storage=true;');
 await fs.writeFile(path.join(web,'browser-voice-capture.js'),"export function start(view,context){context.audioWorklet.addModule('/shared/browser-voice-capture-worklet.js');return new view.Worker('/shared/browser-voice-recognizer-worker.js',{type:'module'});}");
 const result=await buildWebRelease({webRoot:web,outRoot:path.join(root,'out')});
 assert.deepEqual(result.transformed,['browser-crash-attachments.js','browser-file-archive-worker.js','browser-voice-capture.js']);
 assert.match(await fs.readFile(path.join(web,'browser-crash-attachments.js'),'utf8'),/import\(module\)/);
 const app=await fs.readFile(path.join(root,'out','releases',result.release,'app.js'),'utf8');assert.match(app,/new URL\("\.\/browser-voice-recognizer-worker\.js", import\.meta\.url\)/);
 assert.match(app,/addModule\(new URL\("\.\/browser-voice-capture-worklet\.js", import\.meta\.url\)\)/);
});

test('corrupt existing immutable output cannot be silently overwritten',async t=>{
 const {root,web}=await fixture(t),outRoot=path.join(root,'out'),first=await buildWebRelease({webRoot:web,outRoot});
 await fs.writeFile(path.join(outRoot,'releases',first.release,'app.js'),'corrupted');
 await assert.rejects(buildWebRelease({webRoot:web,outRoot}),/Existing immutable asset differs/);
});

test('output inside canonical source is rejected',async t=>{
 const {web}=await fixture(t);await assert.rejects(buildWebRelease({webRoot:web,outRoot:path.join(web,'generated')}),/outside canonical/);
});

// POSIX mkdtemp permissions survive Docker COPY across build/runtime users.
test('published releases are traversable by the non-owner runtime, including reused output',{skip:process.platform==='win32'},async t=>{
 const {root,web}=await fixture(t),outRoot=path.join(root,'out');
 const first=await buildWebRelease({webRoot:web,outRoot});
 const directory=path.join(outRoot,'releases',first.release);
 assert.equal((await fs.stat(directory)).mode&0o777,0o755);
 await fs.chmod(directory,0o700);
 const second=await buildWebRelease({webRoot:web,outRoot});
 assert.equal(second.release,first.release);
 assert.equal((await fs.stat(directory)).mode&0o777,0o755);
});
