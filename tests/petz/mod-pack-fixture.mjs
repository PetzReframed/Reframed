// Synthetic Mods fixtures (Node): authored bytes only, no game assets. A Case skin, PCM16 music, a PNG preview,
// packs, .petzmod archives as the catalog tooling builds them (STORE, fixed times, canonical manifest), and a
// static catalog tree (index, project records, packages).
import {deflateSync,crc32} from 'node:zlib';
import {File} from 'node:buffer';
import {zipSync} from '../../web/vendor/fflate.js';
import {sha256} from '../../web/petz/browser-mod-music-storage.js';
import {pcm} from './mod-music-pcm-fixture.mjs';
globalThis.File??=File;
export const ENGINE='git-'+'0'.repeat(40);
const enc=new TextEncoder();
export const canonical=value=>enc.encode(JSON.stringify(sort(value))+'\n');
function sort(value){return Array.isArray(value)?value.map(sort):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sort(value[k])])):value;}
// 800 by 600, 24-bit, bottom-up: a flat colour with a diagonal band, so two skins differ visibly.
export function skinBmp([r,g,b]=[64,128,192]){
 const bytes=new Uint8Array(54+800*600*3),d=new DataView(bytes.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,bytes.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,800,true);d.setInt32(22,600,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,800*600*3,true);
 for(let y=0;y<600;y++)for(let x=0;x<800;x++){const at=54+(y*800+x)*3,band=((x+y)>>4)&1;bytes[at]=band?b:255-b;bytes[at+1]=band?g:255-g;bytes[at+2]=band?r:255-r;}
 return bytes;
}
// A second of a rising tone, mono 22050 Hz PCM16.
export function tone(seconds=1,hz=440){const rate=22050,values=Array.from({length:Math.round(rate*seconds)},(_,i)=>Math.round(12000*Math.sin(2*Math.PI*hz*i/rate)));return pcm({rate,values});}
export function png(width=16,height=16,[r,g,b]=[200,80,40]){
 const chunk=(type,data)=>{const out=new Uint8Array(12+data.length),d=new DataView(out.buffer);d.setUint32(0,data.length);out.set(enc.encode(type),4);out.set(data,8);d.setUint32(8+data.length,crc32(out.subarray(4,8+data.length)));return out;};
 const head=new Uint8Array(13),h=new DataView(head.buffer);h.setUint32(0,width);h.setUint32(4,height);head[8]=8;head[9]=2;
 const raw=new Uint8Array(height*(1+width*3));for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=y*(1+width*3)+1+x*3;raw[at]=r;raw[at+1]=g;raw[at+2]=b;}
 const parts=[Uint8Array.of(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a),chunk('IHDR',head),chunk('IDAT',new Uint8Array(deflateSync(raw))),chunk('IEND',new Uint8Array(0))],out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;
}
const TYPE_OF=path=>path.endsWith('.env')?'playscenes':path.endsWith('.wav')?'music':path.endsWith('.bmp')?'skins':path.endsWith('.png')?'preview':'notice';
// files: {path: bytes}. Types and targets follow the endings unless rows gives them. edit(manifest) runs last.
export async function buildPack({id='author.pack',version='1.0.0',name='Synthetic pack',description='Authored synthetic test pack.',files=null,dependencies=[],conflicts=[],engine='*',categories=null,rows={},edit=null,engineVersion=ENGINE}={}){
 const members=new Map(Object.entries(files??{'assets/skins/blue.bmp':skinBmp(),'notices/LICENSE.txt':enc.encode('Authored synthetic test data; MIT.')}));
 const manifest={manifestVersion:1,id,version,name:{en:name},description:{en:description},authors:[{name:'Test author'}],license:'MIT',notices:[...members.keys()].filter(p=>(rows[p]?.type??TYPE_OF(p))==='notice'),compatibility:{engine,assetApi:1,capabilities:[]},categories:[],dependencies,conflicts,overrides:[],files:[]};
 for(const [path,bytes]of members){const type=rows[path]?.type??TYPE_OF(path),content=type!=='preview'&&type!=='notice';manifest.files.push({path,bytes:bytes.length,sha256:await sha256(bytes),type,...(content?{target:rows[path]?.target??id+':'+path.slice(path.lastIndexOf('/')+1).replace(/\.[^.]+$/,'')}:{})});if(type==='preview')manifest.preview=path;}
 manifest.categories=categories??[...new Set(manifest.files.map(r=>r.type).filter(t=>t!=='preview'&&t!=='notice'))].sort();
 if(edit)edit(manifest,members);
 const manifestBytes=canonical(manifest),manifestSha256=await sha256(manifestBytes);
 return{key:id+'@'+version,id,version,manifest,manifestBytes,manifestSha256,files:members,input:()=>({manifestBytes:manifestBytes.slice(),files:new Map([...members].map(([p,b])=>[p,b.slice()])),expectedManifestSha256:manifestSha256,engineVersion})};
}
export async function buildArchive(pack,{extra={},level=0}={}){
 const bytes=zipSync({'manifest.json':pack.manifestBytes,...Object.fromEntries(pack.files),...extra},{level,mtime:new Date(1980,0,1)}),digest=await sha256(bytes);
 return{bytes,sha256:digest,file:(name=pack.id+'-'+pack.version+'.petzmod')=>new File([bytes],name)};
}
// The release row of a project record: the catalog tooling's fields, plus what the installer needs before a
// download (dependencies, conflicts, compatibility, the asset types contained) and the installable state.
export async function releaseRow(pack,archive,{installable=true,yanked=false,edit=null}={}){
 const row={id:pack.id,version:pack.version,package:'packages/'+archive.sha256+'.petzmod',sha256:archive.sha256,bytes:archive.bytes.length,expandedBytes:pack.manifestBytes.length+[...pack.files.values()].reduce((n,b)=>n+b.length,0),manifestSha256:pack.manifestSha256,sourceCommit:'c'.repeat(40),
  installable,validation:installable?'engine-adapters':'structure-only',...(installable?{}:{unsupportedReason:'No runtime asset adapters are released.'}),dependencies:pack.manifest.dependencies,conflicts:pack.manifest.conflicts,compatibility:pack.manifest.compatibility,types:pack.manifest.categories,yanked};
 if(edit)edit(row);return row;
}
// packs: [{pack, archive?, release options}]. Returns Map of path (below the catalog directory) to bytes.
export async function buildCatalog(list,{supportedAssetTypes=['music','skins']}={}){
 const out=new Map(),projects=new Map();
 for(const item of list){
  const pack=item.pack,archive=item.archive??await buildArchive(pack),row=await releaseRow(pack,archive,item);out.set(row.package,archive.bytes);
  if(!projects.has(pack.id))projects.set(pack.id,{project:{id:pack.id,name:pack.manifest.name,description:pack.manifest.description,authors:pack.manifest.authors,categories:pack.manifest.categories,license:pack.manifest.license},releases:[]});
  projects.get(pack.id).releases.push(row);
 }
 const index={catalogVersion:1,supportedAssetTypes,projects:[...projects.values()].map(p=>({id:p.project.id,name:p.project.name,categories:p.project.categories,record:'projects/'+p.project.id+'.json'}))};
 for(const record of projects.values())out.set('projects/'+record.project.id+'.json',canonical(record));
 out.set('index.json',canonical(index));return out;
}
