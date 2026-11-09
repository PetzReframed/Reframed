import test from 'node:test';import assert from 'node:assert/strict';
import {createMusicPackStore,validateMusicPack,sha256} from '../web/browser-mod-music-storage.js';
import {pcm} from './mod-music-pcm-fixture.mjs';
function backend(){let meta={revision:0,bytes:0,count:0},rows=new Map(),closed=false;return{fail:false,metadata:async()=>structuredClone(meta),read:async key=>structuredClone(rows.get(key)),close(){closed=true;},async change(key,revision,mutate){if(closed)throw Error('closed');if(revision!==meta.revision)throw Error('revision conflict');const next=mutate(structuredClone(meta),structuredClone(rows.get(key)));if(this.fail)throw Object.assign(Error('simulated durable quota abort'),{name:'QuotaExceededError'});if(next.record===null)rows.delete(key);else rows.set(key,structuredClone(next.record));meta=structuredClone(next.meta);return structuredClone(meta);},corrupt(key){rows.get(key).files[0][1][44]^=1;}};}
async function pack(id='author.music',audio=pcm()){
 const notice=new TextEncoder().encode('Authored synthetic test samples; MIT.');const files=new Map([['assets/music/test.wav',audio],['notices/LICENSE.txt',notice]]);
 const m={manifestVersion:1,id,version:'1.0.0',name:{en:'Synthetic music'},description:{en:'Storage-only test'},authors:[{name:'Test author'}],license:'MIT',notices:['notices/LICENSE.txt'],compatibility:{engine:'*',assetApi:1,capabilities:[]},categories:['music'],dependencies:[],conflicts:[],overrides:[],files:[]};
 for(const[path,bytes]of files)m.files.push({path,bytes:bytes.length,sha256:await sha256(bytes),type:path.endsWith('.wav')?'music':'notice',...(path.endsWith('.wav')?{target:id+':track/test'}:{})});
 const manifestBytes=new TextEncoder().encode(JSON.stringify(m));return{manifestBytes,files,expectedManifestSha256:await sha256(manifestBytes),engineVersion:'git-'+'a'.repeat(40)};
}
async function edit(p,fn){const m=JSON.parse(new TextDecoder().decode(p.manifestBytes));fn(m);p.manifestBytes=new TextEncoder().encode(JSON.stringify(m));p.expectedManifestSha256=await sha256(p.manifestBytes);return p;}

export {backend,pack,edit};
