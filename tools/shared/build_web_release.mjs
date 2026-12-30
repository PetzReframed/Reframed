// Compile the complete browser module graph. Original game assets are not inputs.
// This build currently freezes ui-en.json; editable Help/Intro/configuration stay external.
import * as esbuild from 'esbuild';
import * as acorn from 'acorn';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const ENTRIES={app:'app.js',worker:'browser-native-application-worker.js',voiceWorker:'browser-voice-recognizer-worker.js',voiceWorklet:'browser-voice-capture-worklet.js',style:'style.css'};
const COPIES=['native-wasm-kernels.wasm','native-wasm-kernels-scalar.wasm','style.css'];
// Workers a module starts by URL (new URL('./name.js',import.meta.url)): built as entries of their own, not manifest entries.
const WORKERS=['browser-file-archive-worker.js','browser-rehome-network-worker.js','browser-picture-keep-worker.js','browser-ballz-pose-worker.js','browser-ballz-draw-worker.js','browser-mod-archive-worker.js'];
// The source is web/petz (Petz 5's own modules) and web/shared (those Oddballz uses too); a release is one flat folder of
// their names. SHARED names the entries that live in web/shared.
// A web root without those folders (a test's small one) holds every file at its top.
const SHARED=new Set(['browser-file-archive-worker.js','browser-picture-keep-worker.js','browser-native-photo-storage.js','browser-rehome-network-worker.js','browser-voice-recognizer-worker.js','browser-voice-capture-worklet.js']);
// Oddballz, the second game (web/oddballz, when the web root has it): compiled by a build of its own into the same
// release, so Petz 5's files are the bytes they are without it. Each of its files is named oddballz-… (the server
// leaves those out with the game chooser off); its page is written beside index.html as oddballz.html.
const ODDBALLZ={oddballzApp:'oddballz-app.js',oddballzStyle:'oddballz-style.css'};
const ODDBALLZ_SOURCES=['app.js','background-ticker-worker.js'];
const BABYZ_RABBIT={babyzRabbit:'babyz-rabbit-engine.js'};
const BABYZ_RABBIT_WORKERS=['babyz-rabbit-worker.js'];
async function folders(webRoot){let split=true;try{await fs.access(path.join(webRoot,'petz'));}catch{split=false;}return Object.assign(name=>split?(SHARED.has(name)?'shared/':'petz/')+name:name,{fromPetz:name=>split&&SHARED.has(name)?['..','shared',name].join('/'):'./'+name});}
// The JPEG XL codec (browser-picture-jxl.js looks for it in vendor/ beside itself): a release is one flat folder, so the
// two WebAssembly files and the notices are copied beside the chunks and the module's paths are rewritten to match.
const JXL=['jxl_dec.wasm','jxl_enc.wasm','jxl.LICENSE','jxl-third-party.LICENSE'];
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const posix=value=>value.replaceAll('\\','/');
const json=value=>JSON.stringify(value)+'\n';
const mime=name=>({'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.map':'application/json','.LICENSE':'text/plain; charset=utf-8'})[path.extname(name)];
async function walkFiles(dir){const rows=[];for(const entry of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isSymbolicLink())throw Error('Build input symlink: '+file);if(entry.isDirectory())rows.push(...await walkFiles(file));else if(entry.isFile())rows.push(file);else throw Error('Unsupported build input: '+file);}return rows.sort();}
function walk(node,visit){if(!node||typeof node!=='object')return;if(typeof node.type==='string')visit(node);for(const value of Object.values(node))Array.isArray(value)?value.forEach(child=>walk(child,visit)):typeof value==='object'&&walk(value,visit);}
function parse(source){return acorn.parse(source,{ecmaVersion:'latest',sourceType:'module'});}
function once(source,old,replacement,file){if(source.split(old).length!==2)throw Error('Build transform drift: '+file);return source.replace(old,replacement);}
function voiceDynamic(expression){return /^ENGINE\s*\+\s*['"](?:transcriber|enums)\.js['"]$/.test(expression);}

export function auditOutput(outputs){
 const names=new Set(outputs.keys());
 for(const [name,bytes]of outputs){
  if(!name.endsWith('.js'))continue;
  const source=bytes.toString('utf8');
  walk(parse(source),node=>{
   if(node.type==='CallExpression'&&node.callee.type==='MemberExpression'&&node.callee.property.name==='addModule'){
    const first=node.arguments[0];
    if(first?.type==='Literal')throw Error('Unversioned worklet URL: '+name);
   }
   if(node.type==='NewExpression'){
    const isURL=node.callee.type==='Identifier'&&node.callee.name==='URL';
    const isWorker=node.callee.type==='Identifier'&&node.callee.name==='Worker'||node.callee.type==='MemberExpression'&&node.callee.property.name==='Worker';
    const first=node.arguments[0];
    if((isURL||isWorker)&&first?.type==='Literal'&&typeof first.value==='string'&&first.value.endsWith('.js')){
     if(!first.value.startsWith('./')||!names.has(first.value.slice(2)))throw Error('Worker/module URL escapes release: '+name+' -> '+first.value);
    }
   }
   const item=node.type==='ImportExpression'?node.source:['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)?node.source:null;
   if(!item)return;
   if(item.type!=='Literal'){
    if(name==='browser-voice-recognizer-worker.js'&&voiceDynamic(source.slice(item.start,item.end)))return;
    throw Error('Unresolved output dynamic import: '+name);
   }
   const spec=item.value;
   if(typeof spec!=='string')throw Error('Invalid import specifier: '+name);
   if(spec.startsWith('./')&&names.has(spec.slice(2)))return;
   if(spec==='node:fs/promises')return;
   throw Error('Output import escapes release: '+name+' -> '+spec);
  });
 }
}

export async function buildWebRelease({webRoot=path.join(ROOT,'web'),outRoot=path.join(ROOT,'build','web-production'),engineCommit=''}={}){
 if(typeof engineCommit!=='string'||(engineCommit!==''&&!/^[0-9a-f]{40}$/.test(engineCommit)))throw Error('Invalid engine commit: expected a full Git SHA');
 webRoot=path.resolve(webRoot);outRoot=path.resolve(outRoot);
 if(outRoot===webRoot||outRoot.startsWith(webRoot+path.sep))throw Error('Output must be outside canonical web source');
 const sourceOf=await folders(webRoot),sourceFiles=await walkFiles(webRoot),pins={};
 for(const file of sourceFiles)pins[posix(path.relative(webRoot,file))]=sha(await fs.readFile(file));
 const source={sha256:sha(json(pins)),builder:sha(await fs.readFile(fileURLToPath(import.meta.url))),esbuild:esbuild.version,acorn:acorn.version};
 const transformed=[],dynamicImports=[];
 const plugin={name:'audited-game-runtime',setup(build){
  // fflate derives worker source from function.toString(); keep its lexical scope intact.
  build.onResolve({filter:/vendor\/fflate\.js$/},()=>({path:'./fflate.js',external:true}));
  build.onLoad({filter:/\.js$/},async args=>{
   let contents=await fs.readFile(args.path,'utf8');const name=posix(path.relative(webRoot,args.path)).replace(/^(?:petz|shared)\//,'');
   if(name==='browser-mod-engine.js'&&engineCommit){
    contents=once(contents,'MOD_ENGINE_VERSION = MOD_ENGINE_UNKNOWN','MOD_ENGINE_VERSION = '+JSON.stringify('git-'+engineCommit),name);
    transformed.push(name);
   }
   if(name==='browser-crash-attachments.js'){
    const modules=['browser-native-pet-storage.js','browser-native-playscene-storage.js','browser-native-photo-storage.js','browser-native-upload-storage.js'].map(sourceOf.fromPetz); //as the source names them
    contents='const releaseStorageImports={'+modules.map(m=>JSON.stringify(m)+':()=>import('+JSON.stringify(m)+')').join(',')+'};\n'+once(contents,'import(module)','releaseStorageImports[module]()',name);transformed.push(name);
   }
   if(name==='browser-voice-capture.js'){
    contents=once(contents,"new view.Worker('/shared/browser-voice-recognizer-worker.js'","new view.Worker(new URL('./browser-voice-recognizer-worker.js',import.meta.url)",name);transformed.push(name);
    contents=once(contents,"context.audioWorklet.addModule('/shared/browser-voice-capture-worklet.js')","context.audioWorklet.addModule(new URL('./browser-voice-capture-worklet.js',import.meta.url))",name);
   }
   if(name==='oddballz/app.js'){contents=once(contents,"'./background-ticker-worker.js'","'./oddballz-background-ticker-worker.js'",name);transformed.push(name);}
   if(name==='browser-file-archive-worker.js'){
    contents=once(contents,"'../vendor/libarchive.wasm'","'./libarchive.wasm'",name);transformed.push(name);
   }
   if(name==='browser-picture-jxl.js'){for(const file of JXL.filter(f=>f.endsWith('.wasm')))contents=once(contents,"'../vendor/"+file+"'","'./"+file+"'",name);transformed.push(name);}
   walk(parse(contents),node=>{
    if(node.type!=='ImportExpression'||node.source.type==='Literal')return;
    const expression=contents.slice(node.source.start,node.source.end);dynamicImports.push({file:name,expression});
    if(name!=='browser-voice-recognizer-worker.js'||!voiceDynamic(expression))throw Error('Unresolved source dynamic import: '+name+': '+expression);
   });
   return{contents,loader:'js'};
  });
 }};
 const virtualOut=path.join(webRoot,'__release_output__');
 // Preserving inferred function names injects property writes into per-tick factories.
 const compile=(entryPoints,prefix)=>esbuild.build({absWorkingDir:webRoot,entryPoints,outdir:virtualOut,write:false,bundle:true,splitting:true,format:'esm',platform:'browser',target:'es2022',entryNames:prefix+'[name]',chunkNames:prefix+'chunk-[hash]',metafile:true,sourcemap:'linked',sourcesContent:true,minifySyntax:true,minifyWhitespace:false,minifyIdentifiers:false,treeShaking:true,keepNames:false,external:['node:fs/promises'],plugins:[plugin],logLevel:'silent'});
 const hasBabyzRabbit=posix(sourceOf(BABYZ_RABBIT.babyzRabbit)) in pins;
 const petzEntries=[...Object.values(ENTRIES).filter(n=>n.endsWith('.js')),...WORKERS,...(hasBabyzRabbit?[BABYZ_RABBIT.babyzRabbit,...BABYZ_RABBIT_WORKERS]:[])];
 const result=await compile(petzEntries.map(name=>'./'+sourceOf(name)),'');
 const oddballz='oddballz/app.js' in pins?await compile(ODDBALLZ_SOURCES.map(name=>'./oddballz/'+name),'oddballz-'):null;
 const outputs=new Map();
 for(const output of [...result.outputFiles,...(oddballz?.outputFiles??[])]){
  const name=path.basename(output.path);let bytes=Buffer.from(output.contents);
  if(name.endsWith('.map')){
   const map=JSON.parse(bytes.toString('utf8'));
   map.sources=map.sources.map(s=>'web/'+posix(path.relative(webRoot,path.resolve(path.dirname(output.path),s))));map.sourceRoot='petz-source:///';bytes=Buffer.from(json(map));
  }
  outputs.set(name,bytes);
 }
 for(const name of COPIES)outputs.set(name,await fs.readFile(path.join(webRoot,sourceOf(name))));
 outputs.set('fflate.js',await fs.readFile(path.join(webRoot,'vendor/fflate.js')));
 outputs.set('fflate.LICENSE',await fs.readFile(path.join(webRoot,'vendor/fflate.LICENSE')));
 for(const name of [...JXL,'libarchive.wasm','libarchive.LICENSE'])outputs.set(name,await fs.readFile(path.join(webRoot,'vendor',name)));
 if(oddballz)outputs.set(ODDBALLZ.oddballzStyle,await fs.readFile(path.join(webRoot,'oddballz','style.css')));
 auditOutput(outputs);
 // Reject changed inputs instead of publishing a graph assembled across edits.
 const after=await walkFiles(webRoot);
 if(after.length!==sourceFiles.length||after.some((f,i)=>f!==sourceFiles[i]))throw Error('Source file inventory changed during build');
 for(const file of sourceFiles)if(sha(await fs.readFile(file))!==pins[posix(path.relative(webRoot,file))])throw Error('Source changed during build: '+file);
 const files=[...outputs].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,bytes])=>{
  const contentType=mime(name);if(!contentType||!/^[A-Za-z0-9_.-]+$/.test(name))throw Error('Invalid emitted asset: '+name);
  return{path:name,size:bytes.length,sha256:sha(bytes),contentType};
 });
 const manifestEntries={...ENTRIES,...(hasBabyzRabbit?BABYZ_RABBIT:{}),...(oddballz?ODDBALLZ:{})};
 const manifest={format:'petz-web-release-v1',entries:manifestEntries,files,source},manifestBytes=Buffer.from(json(manifest)),release=sha(manifestBytes);
 const destination=path.join(outRoot,'releases',release);await fs.mkdir(path.dirname(destination),{recursive:true});
 let existing=false;try{await fs.access(destination);existing=true;}catch(error){if(error.code!=='ENOENT')throw error;}
 if(existing){
  if((await fs.lstat(destination)).isSymbolicLink())throw Error('Existing release is a symlink');
  if(!(await fs.readFile(path.join(destination,'manifest.json'))).equals(manifestBytes))throw Error('Existing release manifest differs');
  for(const [name,bytes]of outputs){if((await fs.lstat(path.join(destination,name))).isSymbolicLink())throw Error('Existing release asset is a symlink');if(!(await fs.readFile(path.join(destination,name))).equals(bytes))throw Error('Existing immutable asset differs: '+name);}
  await fs.chmod(destination,0o755);
 }else{
  const staging=await fs.mkdtemp(path.join(outRoot,'releases','.staging-'));
  try{for(const [name,bytes]of outputs)await fs.writeFile(path.join(staging,name),bytes);await fs.writeFile(path.join(staging,'manifest.json'),manifestBytes);await fs.chmod(staging,0o755);await fs.rename(staging,destination);}
  catch(error){if(!path.resolve(staging).startsWith(path.resolve(outRoot,'releases')+path.sep))throw Error('Invalid staging cleanup path');await fs.rm(staging,{recursive:true,force:true});throw error;}
 }
 let html=await fs.readFile(path.join(webRoot,sourceOf('index.html')),'utf8');
 html=once(html,'href="/petz/style.css"',`href="/releases/${release}/style.css"`,'index.html stylesheet');
 html=once(html,'src="/petz/app.js"',`src="/releases/${release}/app.js"`,'index.html script');
 await fs.writeFile(path.join(outRoot,'index.html'),html);
 if(oddballz){
  let page=await fs.readFile(path.join(webRoot,'oddballz','index.html'),'utf8');
  page=once(page,'href="/oddballz/style.css"',`href="/releases/${release}/${ODDBALLZ.oddballzStyle}"`,'oddballz/index.html stylesheet');
  page=once(page,'src="/oddballz/app.js"',`src="/releases/${release}/${ODDBALLZ.oddballzApp}"`,'oddballz/index.html script');
  await fs.writeFile(path.join(outRoot,'oddballz.html'),page);
 }
 await fs.writeFile(path.join(outRoot,'current.json'),json({format:'petz-web-current-v1',release}));
 const report={release,source,inputs:Object.keys(result.metafile.inputs).length,...(oddballz?{oddballzInputs:Object.keys(oddballz.metafile.inputs).length}:{}),javascript:files.filter(f=>f.path.endsWith('.js')).length,files:files.length,bytes:files.reduce((sum,f)=>sum+f.size,0),transformed:[...new Set(transformed)].sort(),dynamicImports:dynamicImports.sort((a,b)=>a.file.localeCompare(b.file)||a.expression.localeCompare(b.expression)),warnings:[...result.warnings,...(oddballz?.warnings??[])].map(w=>({text:w.text,location:w.location})),limitations:['English catalog is compiled; live editing integration remains separate','Optional /voice engine assets remain installation-managed']};
 await fs.writeFile(path.join(outRoot,'build-report.json'),json(report));return report;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const options={engineCommit:process.env.PETZ_BUILD_COMMIT??''};
 for(let i=2;i<process.argv.length;i++){const flag=process.argv[i];if(!['--out','--web-root'].includes(flag)||!process.argv[i+1])throw Error('Usage: node tools/shared/build_web_release.mjs [--out DIRECTORY] [--web-root DIRECTORY]');options[flag==='--out'?'outRoot':'webRoot']=process.argv[++i];}
 console.log(JSON.stringify(await buildWebRelease(options)));
}
