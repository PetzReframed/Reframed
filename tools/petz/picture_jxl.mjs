// JPEG XL pictures of the asset tree for tools/petz/assets/pictures.py, through the module and the vendored codec the
// game itself uses (web/shared/browser-picture-jxl.js, web/vendor/jxl_*): Python has no JPEG XL decoder.
//
//   node --expose-gc tools/petz/picture_jxl.mjs JOB.json
//
// JOB.json is {"tasks": [...]}; the answer, one JSON line on stdout, is {"results": [...]} in the same order, each
// {"ok": true, ...} or {"error": reason}. Paths are absolute. Every task runs with the asset tree's bounds (trusted).
//   {"op": "unpack", "jxl": FILE, "recipe": {...}, "out": FILE}
//       writes the bitmap the picture and its recipe rebuild (checked against the recipe's SHA-256) to out.
//   {"op": "pack", "bmp": FILE, "jxl": FILE, "encode": true|false}
//       answers the recipe that rebuilds bmp from the codestream in jxl, as the vendored decoder decodes it; with
//       encode the vendored encoder writes jxl first (without it another lossless encoder made it, cjxl). The pair is
//       unpacked again and compared with bmp before it is answered. A bitmap that does not pack answers its reason.
// Every pack or unpack runs on a fresh codec instance with its own WebAssembly memory (16 MiB at least, about 43 MiB
// after decoding a 1024 x 768 picture). An instance can be collected only after the event loop has run (its loader's
// promise still refers to it), so each task is followed by a turn of the loop and a collection (--expose-gc): tasks
// run in one synchronous pass kept every instance, 1.3 GB after 30 room pictures.
import {readFileSync,writeFileSync} from 'node:fs';
import {loadBrowserPictureJxl,browserPictureJxlLayout,browserPictureJxlPack,browserPictureJxlUnpack} from '../../web/shared/browser-picture-jxl.js';

const trusted=true,bytes=file=>new Uint8Array(readFileSync(file));
const same=(a,b)=>a.length===b.length&&Buffer.from(a.buffer,a.byteOffset,a.length).equals(Buffer.from(b.buffer,b.byteOffset,b.length));
function run(task){
 if(task.op==='unpack'){writeFileSync(task.out,browserPictureJxlUnpack({recipe:task.recipe,jxl:bytes(task.jxl)},{trusted}));return{ok:true};}
 if(task.op==='pack'){
  const bmp=bytes(task.bmp),packed=browserPictureJxlPack(bmp,task.encode?{trusted}:{trusted,jxl:bytes(task.jxl)});
  if(!packed){browserPictureJxlLayout(bmp,{trusted});throw Object.assign(Error('The picture does not pack.'),{reason:'pack'});}
  if(!same(browserPictureJxlUnpack(packed,{trusted}),bmp))throw Object.assign(Error('The picture does not come back.'),{reason:'checksum'});
  if(task.encode)writeFileSync(task.jxl,packed.jxl);
  return{ok:true,recipe:packed.recipe};
 }
 throw Error(`Unknown task: ${task.op}`);
}
const job=JSON.parse(readFileSync(process.argv[2],'utf8'));
await loadBrowserPictureJxl({encoder:job.tasks.some(task=>task.op==='pack'&&task.encode)});
const results=[];
for(const task of job.tasks){
 try{results.push(run(task));}catch(error){results.push({error:error.reason??String(error.message??error)});}
 await new Promise(resolve=>setImmediate(resolve));globalThis.gc?.();
}
process.stdout.write(JSON.stringify({results})+'\n');
