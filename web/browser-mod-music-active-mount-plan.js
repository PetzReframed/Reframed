import {prepareMusicMountPlan} from './browser-mod-music-mount-plan.js';
import {MUSIC_PACK_LIMITS} from './browser-mod-music-storage.js';
import {validateModMusicPcm16} from './browser-mod-music-profile.js';
const fail=m=>{throw Error('Active music mount plan: '+m);};
// Pure plan for one exclusively owned, not-yet-published runtime filesystem.
// Does not mount files, resolve current selection again, or establish save references.
export async function prepareActiveMusicMountPlan(snapshot,{filesystem,currentEngineVersion}={}){
 const engine=currentEngineVersion;
 if(typeof engine!=='string'||!/^git-[a-f0-9]{40}$/.test(engine))fail('trusted current engine');
 if(!snapshot||snapshot.validatedEngineVersion!==engine||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0||!Number.isSafeInteger(snapshot.generation)||snapshot.generation<0||!Array.isArray(snapshot.entries)||!Array.isArray(snapshot.packs)||snapshot.packs.length>8||snapshot.entries.length!==snapshot.packs.length)fail('snapshot identity');
 if(!filesystem||!['normalizePath','fileExists','directoryExists'].every(k=>typeof filesystem[k]==='function'))fail('filesystem read contract');
 const revision=snapshot.revision,generation=snapshot.generation,entries=snapshot.entries.map(e=>({...e})),keys=new Set(),ids=new Set();
 let total=0,decoded=0,tracks=0;const staged=[];
 // Bound the whole set before any bulk copies. PCM header-only preflight is bounded;
 // each owned pack is subsequently rehashed/validated by the existing planner.
 for(let i=0;i<snapshot.packs.length;i++){
  const p=snapshot.packs[i],e=entries[i];
  if(!p||!e||p.key!==e.key||p.manifestSha256!==e.manifestSha256||typeof e.key!=='string'||!/^[a-f0-9]{64}$/.test(e.manifestSha256??'')||!/^git-[a-f0-9]{40}$/.test(e.engineVersion??'')||keys.has(e.key))fail('entry binding');keys.add(e.key);
  const id=e.key.split('@')[0];if(ids.has(id))fail('duplicate selected project');ids.add(id);
  if(!(p.manifestBytes instanceof Uint8Array)||!(p.manifestBytes.buffer instanceof ArrayBuffer)||p.manifestBytes.buffer.resizable||p.manifestBytes.length>MUSIC_PACK_LIMITS.manifestBytes||!Array.isArray(p.files)||p.files.length>MUSIC_PACK_LIMITS.files)fail('pack shape');
  total+=p.manifestBytes.length;const members=[];
  for(const pair of p.files){if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!(pair[1] instanceof Uint8Array)||!(pair[1].buffer instanceof ArrayBuffer)||pair[1].buffer.resizable||pair[1].length>64*1024*1024)fail('member shape');total+=pair[1].length;if(total>MUSIC_PACK_LIMITS.packBytes)fail('aggregate stored before copy');if(/\.wav$/i.test(pair[0])){tracks++;decoded+=validateModMusicPcm16(pair[1]).decodedBytes;if(tracks>MUSIC_PACK_LIMITS.tracks||decoded>MUSIC_PACK_LIMITS.decodedBytes)fail('aggregate audio before copy');}members.push(pair);}
  if(total>MUSIC_PACK_LIMITS.packBytes)fail('aggregate stored before copy');staged.push({key:e.key,manifestSha256:e.manifestSha256,manifestBytes:p.manifestBytes,files:members});
 }
 // Own ALL pack bytes before the first asynchronous hash, including later packs.
 const owned=staged.map(p=>({...p,manifestBytes:p.manifestBytes.slice(),files:p.files.map(([name,b])=>[name,b.slice()]),engineVersion:engine}));
 const plans=[];for(const p of owned){const plan=await prepareMusicMountPlan(p,{filesystem});if(plan.key!==p.key||plan.manifestSha256!==p.manifestSha256)fail('validated entry binding');plans.push(plan);}
 const files=plans.flatMap(p=>p.files).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0),names=new Set(),targets=new Set();
 // Recheck the complete set after every await. No write is performed by this API.
 for(const file of files){const name=filesystem.normalizePath(file.path).toLowerCase();if(names.has(name)||targets.has(file.target)||filesystem.fileExists(file.path)||filesystem.directoryExists(file.path))fail('whole-set collision');names.add(name);targets.add(file.target);}
 return Object.freeze({revision,generation,validatedEngineVersion:engine,entries:Object.freeze(entries.map(Object.freeze)),musicBytes:files.reduce((n,f)=>n+f.bytes.length,0),files:Object.freeze(files),planningOnly:true});
}
