// Offline brotli (quality 11) representations for tools/shared/prepare_http_compression.py; never changes the raw tree.
//
//   node tools/shared/http_brotli.mjs --root RAW_DIR --out OUT_DIR [--list FILE.json] [--cache DIR]
//   node tools/shared/http_brotli.mjs --root RAW_DIR --out OUT_DIR --verify
//
// Python has no brotli in its standard library, so the Node toolchain that builds the web release makes these.
// Each listed file (a JSON array of paths relative to RAW_DIR; without --list, the engine files: .js, .css, .wasm
// and .html except browser-i18n.js) is compressed, decompressed again and compared with the raw bytes by SHA-256
// before OUT_DIR/<sha256 of the compressed bytes>.br is written. OUT_DIR/brotli.json, written last, lists
// {path, rawSize, rawSha256, br, brSize, brSha256} for every file. A file whose raw SHA-256 OUT_DIR/brotli.json (or
// the brotli.json of --cache DIR) already lists, with its .br file intact, is not compressed again.
// --verify compresses nothing: it decodes every brotli representation that OUT_DIR/http-compression.json (the
// manifest the server reads) lists and compares it with its raw file, which the Python server cannot do itself.
import {createHash,randomBytes} from 'node:crypto';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import zlib from 'node:zlib';

const FORMAT='petz-http-brotli-v1',MANIFEST='brotli.json';
const compress=promisify(zlib.brotliCompress),decompress=promisify(zlib.brotliDecompress);
const sha256=data=>createHash('sha256').update(data).digest('hex');
function options(argv){
 const result={verify:false};
 for(let i=0;i<argv.length;i++){
  const name=argv[i];
  if(name==='--verify')result.verify=true;
  else if(['--root','--out','--list','--cache'].includes(name)&&i+1<argv.length)result[name.slice(2)]=argv[++i];
  else throw Error(`Unknown or incomplete argument: ${name}`);
 }
 if(!result.root||!result.out)throw Error('Usage: node tools/shared/http_brotli.mjs --root RAW_DIR --out OUT_DIR [--list FILE.json] [--cache DIR] | --verify');
 return result;
}
async function engineFiles(root,directory=''){
 const found=[];
 for(const entry of await fs.readdir(path.join(root,directory),{withFileTypes:true})){
  const relative=directory?directory+'/'+entry.name:entry.name;
  if(entry.isDirectory())found.push(...await engineFiles(root,relative));
  else if(entry.isFile()&&['.js','.css','.wasm','.html'].includes(path.extname(entry.name))&&entry.name!=='browser-i18n.js')found.push(relative);
 }
 return found.sort();
}
function checkedPath(root,relative){
 if(typeof relative!=='string'||!relative||relative.includes('\\')||path.posix.isAbsolute(relative)||relative.split('/').some(part=>part===''||part==='.'||part==='..'))throw Error(`Invalid path: ${relative}`);
 return path.join(root,relative);
}
async function previous(directory){
 // Representations made before, by raw SHA-256; a damaged or foreign file is ignored.
 const known=new Map();
 try{
  const value=JSON.parse(await fs.readFile(path.join(directory,MANIFEST),'utf8'));
  if(value?.format===FORMAT&&Array.isArray(value.entries))for(const entry of value.entries)if(/^[a-f0-9]{64}$/.test(entry?.rawSha256)&&entry.br===entry.brSha256+'.br'&&/^[a-f0-9]{64}$/.test(entry.brSha256))known.set(entry.rawSha256,{directory,...entry});
 }catch{}
 return known;
}
async function atomicWrite(target,data){
 const temporary=path.join(path.dirname(target),'.brotli-'+randomBytes(8).toString('hex'));
 try{await fs.writeFile(temporary,data,{mode:0o644});await fs.chmod(temporary,0o644);await fs.rename(temporary,target);}
 finally{await fs.rm(temporary,{force:true});}
}
async function verify(root,out){
 const served=JSON.parse(await fs.readFile(path.join(out,'http-compression.json'),'utf8')),rows=served.entries.filter(entry=>entry.br!==undefined);
 const verified=new Map();
 for(const entry of rows){
  if(!/^[a-f0-9]{64}\.br$/.test(entry.br)||entry.br!==entry.brSha256+'.br')throw Error(`Invalid brotli representation name: ${entry.path}`);
  const raw=await fs.readFile(checkedPath(root,entry.path));
  if(raw.length!==entry.rawSize||sha256(raw)!==entry.rawSha256)throw Error(`Brotli representation or raw file is not the recorded one: ${entry.path}`);
  const prior=verified.get(entry.br);
  if(prior){
   if(prior.rawSha256!==entry.rawSha256||prior.rawSize!==entry.rawSize||prior.brSize!==entry.brSize)throw Error(`Conflicting brotli representation: ${entry.path}`);
   continue;
  }
  const body=await fs.readFile(path.join(out,entry.br));
  if(body.length!==entry.brSize||sha256(body)!==entry.brSha256)throw Error(`Brotli representation or raw file is not the recorded one: ${entry.path}`);
  const decoded=await decompress(body,{maxOutputLength:raw.length+1});
  if(!decoded.equals(raw))throw Error(`Brotli representation does not decode to its raw file: ${entry.path}`);
  verified.set(entry.br,entry);
 }
 console.log(`Verified ${rows.length} brotli representations in ${out} (${verified.size} distinct streams decoded)`);
}
async function main(){
 const args=options(process.argv.slice(2)),root=path.resolve(args.root),out=path.resolve(args.out);
 if(root===out||root.startsWith(out+path.sep)||out.startsWith(root+path.sep))throw Error('Raw input and brotli output must be separate directory trees');
 if(args.verify){await verify(root,out);return;}
 const names=args.list?JSON.parse(await fs.readFile(args.list,'utf8')):await engineFiles(root);
 if(!Array.isArray(names)||new Set(names).size!==names.length)throw Error('Invalid file list');
 await fs.mkdir(out,{recursive:true});
 const known=new Map([...(args.cache?await previous(path.resolve(args.cache)):[]),...await previous(out)]);
 const entries=new Array(names.length),representations=new Map();let next=0,made=0,reused=0;
 async function prepareBody(relative,raw,rawSha256){
  const cached=known.get(rawSha256);
  let body=null;
  if(cached&&cached.rawSize===raw.length){
   try{const stored=await fs.readFile(path.join(cached.directory,cached.br));if(stored.length===cached.brSize&&sha256(stored)===cached.brSha256)body=stored;}catch{}
  }
  if(body)reused++;
  else{
   body=await compress(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:raw.length}});made++;
  }
  // Exact round trip: what a browser decodes is the raw file, byte for byte.
  const decoded=await decompress(body,{maxOutputLength:raw.length+1});
  if(!decoded.equals(raw))throw Error(`Brotli representation does not decode to its raw file: ${relative}`);
  const brSha256=sha256(body),name=brSha256+'.br';
  await atomicWrite(path.join(out,name),body);
  return {rawSize:raw.length,rawSha256,br:name,brSize:body.length,brSha256};
 }
 async function one(index){
  const relative=names[index],raw=await fs.readFile(checkedPath(root,relative)),rawSha256=sha256(raw);
  // Register the promise before yielding so concurrent aliases share one compression and write.
  let representation=representations.get(rawSha256);
  if(representation)reused++;
  else{
   representation=prepareBody(relative,raw,rawSha256);
   representations.set(rawSha256,representation);
  }
  entries[index]={path:relative,...await representation};
 }
 // Schedule larger files first so multi-megabyte packets do not straggle on one thread at the tail.
 const sizes=await Promise.all(names.map(async name=>(await fs.stat(checkedPath(root,name))).size));
 const order=names.map((_,index)=>index).sort((a,b)=>sizes[b]-sizes[a]||a-b);
 // zlib runs on the libuv pool (four threads unless UV_THREADPOOL_SIZE says otherwise); more jobs only queue.
 const jobs=Math.max(1,Math.min(os.availableParallelism?.()??4,Number(process.env.UV_THREADPOOL_SIZE)||4));
 await Promise.all(Array.from({length:jobs},async()=>{while(next<order.length)await one(order[next++]);}));
 // Every raw file must still be what was compressed before the list is published.
 for(const entry of entries){const raw=await fs.readFile(checkedPath(root,entry.path));if(raw.length!==entry.rawSize||sha256(raw)!==entry.rawSha256)throw Error(`Input changed during compression: ${entry.path}`);}
 await atomicWrite(path.join(out,MANIFEST),JSON.stringify({format:FORMAT,entries})+'\n');
 console.log(`Prepared ${entries.length} brotli representations in ${out} (${made} compressed, ${reused} reused)`);
}
main().catch(error=>{console.error(`Cannot prepare brotli representations: ${error.message}`);process.exit(1);});
