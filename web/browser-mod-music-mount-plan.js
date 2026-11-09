import {validateMusicPack,sha256,MUSIC_PACK_LIMITS} from './browser-mod-music-storage.js';
const ROOT='C:\\Petz\\Resource\\Songz';
const fail=message=>{throw Error('Music mount plan: '+message);};
// Pure startup plan only. No mounting, activation, store writes or lifecycle lease.
export async function prepareMusicMountPlan(snapshot,{filesystem,maxMusicBytes=MUSIC_PACK_LIMITS.packBytes}={}){
 if(!Number.isSafeInteger(maxMusicBytes)||maxMusicBytes<1||maxMusicBytes>MUSIC_PACK_LIMITS.packBytes)fail('aggregate limit');
 if(!filesystem||!['normalizePath','fileExists','directoryExists'].every(k=>typeof filesystem[k]==='function'))fail('filesystem read contract');
 if(!snapshot||!Array.isArray(snapshot.files)||snapshot.files.length>MUSIC_PACK_LIMITS.files)fail('snapshot files');
 const files=new Map();let preliminaryBytes=0,preliminaryMusicBytes=0;
 for(const entry of snapshot.files){if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string'||files.has(entry[0])||!(entry[1] instanceof Uint8Array))fail('snapshot member');files.set(entry[0],entry[1]);preliminaryBytes+=entry[1].byteLength;if(preliminaryBytes>MUSIC_PACK_LIMITS.packBytes)fail('snapshot aggregate');if(/\.wav$/i.test(entry[0]))preliminaryMusicBytes+=entry[1].byteLength;if(preliminaryMusicBytes>maxMusicBytes)fail('music aggregate');}
 // Existing validator snapshots all caller bytes before its first async hash.
 const pack=await validateMusicPack({manifestBytes:snapshot.manifestBytes,files,expectedManifestSha256:snapshot.manifestSha256,engineVersion:snapshot.engineVersion});
 const tracks=[...pack.tracks].sort((a,b)=>a.target<b.target?-1:a.target>b.target?1:0),owned=new Map(pack.files);
 const musicBytes=tracks.reduce((n,t)=>n+owned.get(t.path).length,0);if(musicBytes>maxMusicBytes)fail('music aggregate');
 const root=filesystem.normalizePath(ROOT);if(!filesystem.directoryExists(root))fail('Songz directory missing');
 const planned=[];
 for(const track of tracks){const digest=await sha256(new TextEncoder().encode(JSON.stringify([pack.key,track.target,track.sha256]))),path=filesystem.normalizePath(root+'\\mod_'+digest+'.wav');if(path.length>=256||!/^[\x20-\x7e]+$/.test(path))fail('native ANSI path');planned.push(Object.freeze({path,target:track.target,sha256:track.sha256,bytes:owned.get(track.path)}));}
 // Check the entire plan together after asynchronous work. Existing mountFile replaces
 // case aliases: no caller may apply this plan to a concurrently changing filesystem.
 const names=new Set();for(const file of planned){const key=filesystem.normalizePath(file.path).toLowerCase();if(names.has(key)||filesystem.fileExists(file.path)||filesystem.directoryExists(file.path))fail('path collision');names.add(key);}
 return Object.freeze({key:pack.key,manifestSha256:pack.manifestSha256,engineVersion:pack.engineVersion,musicBytes,files:Object.freeze(planned),planningOnly:true});
}
