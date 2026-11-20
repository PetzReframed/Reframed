// JPEG XL forms of the bundle's byte files for tools/petz/bundle_jxl.py: each form is rebuilt into its byte file through
// the browser's own code (web/petz/native-application-jxl.js, with the picture keeper of web/shared/browser-picture-keep.js, which
// without a worker unpacks on this thread between two turns of the event loop).
//
//   node --expose-gc tools/petz/bundle_jxl.mjs JOB.json
//   node tools/petz/bundle_jxl.mjs --rebuild FORM SIZE
//
// JOB.json is {"tasks": [{"form": FILE, "size": bytes of the byte file, "sha256": its SHA-256}, ...]}; the answer, one
// JSON line on stdout, is {"results": [...]} in the same order, each {"ok": true} or {"error": reason}. A codec
// instance is collected only after the event loop has turned, so each form is followed by a turn and a collection.
// --rebuild writes the byte file FORM rebuilds (SIZE bytes) to stdout, for a reader on this machine; nothing is stored.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {rebuildNativeApplicationJxl} from '../../web/petz/native-application-jxl.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';

const keeper=createBrowserPictureKeeper({Worker:null});
if(process.argv[2]==='--rebuild'){
 const made=await rebuildNativeApplicationJxl(new Uint8Array(readFileSync(process.argv[3])),Number(process.argv[4]),keeper);
 await new Promise((resolve,reject)=>process.stdout.write(made,error=>error?reject(error):resolve()));
}else{
 const job=JSON.parse(readFileSync(process.argv[2],'utf8')),results=[];
 for(const task of job.tasks){
  try{
   const made=await rebuildNativeApplicationJxl(new Uint8Array(readFileSync(task.form)),task.size,keeper);
   results.push(createHash('sha256').update(made).digest('hex')===task.sha256?{ok:true}:{error:'checksum'});
  }catch(error){results.push({error:error.reason??String(error.message??error)});}
  await new Promise(resolve=>setImmediate(resolve));globalThis.gc?.();
 }
 process.stdout.write(JSON.stringify({results})+'\n');
}
