// Port addition (rehoming, browser-rehoming.js): the strict reader a pet from
// another player passes in this browser before the game sees it. It is the
// server's server/petz/pet_file.py reader, step for step: the whole file in the native
// StreamIn order (native-petz-info-reading.js and the readers it composes), the
// exact fixed counts the game's writer produces, bounded variable counts and
// strings, the section markers, both checksums, the picture marker, one 108x80
// 24-bit picture and nothing after it. The native loader trusts counts and
// lengths, so a file with valid checksums but a huge or negative count would
// make it allocate or loop without bound; such a file stops here.
import {inspectPetHeader} from './pet-save.js';
import {PETZ_SPECIES,PETZ_ENGINE_TYPES} from './species.js';
import {NATIVE_ADOPTED_PET_NAME_MAX} from './native-pet-save-path.js';
const HEADER=0x330,VERSION=0x0acb0003,MAX_LNZ=65536,MAX_TEXT=255,MAX_ROWS=4096,MAX_RECORDS=1024,MAX_ANCESTRY=1024,MAX_DEPTH=64,PICTURE=[40+108*3*80,65536];
// GetDlgItemTextA in Petz Profile reads up to 0x7fff bytes including the terminator.
export const LOCAL_PROFILE_COMMENT_MAX=0x7ffe;
const SHARED_COMMENT_MAX=4096;
const bytesOf=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=bytesOf('p.f.magicpetzIII\0'),FAMILY=bytesOf('PfMaGiCpEtZIII\0'),PICTURE_MARKER=bytesOf('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,0x03);
// A species' run-time folder (species.js): its breed files' ending and, for an engine's own species, the species
// number a pet of it has (the pig and the bunny are taken with either); and a saved breed path of any species.
const FOLDERS=Object.fromEntries(PETZ_SPECIES.map(s=>[s.folder.toLowerCase(),[s.extension.slice(1),s.breed?null:PETZ_ENGINE_TYPES[s.engine]]])),BREED_PATH=new RegExp('^\\\\Resource\\\\(?:'+PETZ_SPECIES.map(s=>s.folder+'\\\\[^\\\\/:*?"<>|]+\\'+s.extension).join('|')+')$','i'),FILE_NAME=new Set([...'\\/:*?"<>|'].map(c=>c.charCodeAt(0)));
const latin=bytes=>String.fromCharCode(...bytes);
export class RehomingPetFileError extends Error{}
const fail=message=>{throw new RehomingPetFileError(message);};
const sum16=bytes=>{let sum=0;for(const b of bytes)sum+=b;return sum&0xffff;};
const printable=(bytes,label,empty=false,multiline=false)=>{
 if(!bytes.length&&!empty)fail(`${label} is empty`);
 if(bytes.some(c=>(c<0x20||c===0x7f)&&!(multiline&&(c===9||c===10||c===13))))fail(`${label} has control characters`);
};
const cstring=(field,label)=>{const end=field.indexOf(0);if(end<=0)fail(`${label} is empty or not terminated`);return field.subarray(0,end);};
function reader(data,start){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);let position=start;
 const r={get position(){return position;},set position(v){position=v;},
  take(count,label){if(count<0||position+count>data.length)fail(`Truncated ${label} at byte ${position}`);const at=position;position+=count;return at;},
  int32(label){return view.getInt32(r.take(4,label),true);},
  byte(label,allowed){const v=data[r.take(1,label)];if(allowed&&!allowed.includes(v))fail(`Unexpected ${label} value ${v}`);return v;},
  count(label,high,{low=0,exact}={}){const v=r.int32(label+' count');if(exact!==undefined&&v!==exact)fail(`Unexpected ${label} count ${v}`);if(v<low||v>high)fail(`Invalid ${label} count ${v}`);return v;},
  marker(expected,label){const at=r.take(expected.length,label);if(expected.some((b,i)=>data[at+i]!==b))fail(`Missing ${label} marker at byte ${at}`);},
  text(label,high=MAX_TEXT,multiline=false){const length=r.count(label+' length',high),at=r.take(length,label);printable(data.subarray(at,at+length),label,true,multiline);return[at-4,length];}};
 return r;
}
function lnz(r,data,label,state){
 const start=r.position,end=data.subarray(start,start+MAX_LNZ+1).indexOf(0);if(end<0)fail(`${label} LnZ is unterminated or too long`);
 if(!state.ownPet)for(let i=start;i<start+end;i++){const c=data[i];if(!(c>=0x20&&c<0x7f||c===9||c===10||c===13))fail(`${label} LnZ has characters the game does not write`);}
 r.position=start+end+1;r.marker(LNZ_END,label+' LnZ end');
 return[start,end];
}
const BASE64_CHARS=new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=']);
function validBase64(text){
 if(!text.length||text.length%4!==0)return false;
 const pad=text.indexOf('=');
 if(pad>=0&&(pad<text.length-2||[...text.slice(pad)].some(c=>c!=='=')))return false;
 for(const c of text)if(!BASE64_CHARS.has(c))return false;
 return true;
}
function checkUnbornSireComment(bytes,state){
 const text=latin(bytes);
 if(!text.includes('reframed-sire'))return;
 const lines=text.split('\n');let inside=false,found=false,closed=false,chunks='';
 for(const rawLine of lines){
  const trimmed=(rawLine.endsWith('\r')?rawLine.slice(0,-1):rawLine).trim();
  if(!inside){
   if(trimmed==='; reframed-sire-begin'){if(found)fail('Duplicate unborn sire block');inside=true;found=true;continue;}
   if(trimmed.includes('reframed-sire'))fail('Malformed unborn sire block');
   continue;
  }
  if(trimmed==='; reframed-sire-end'){inside=false;closed=true;continue;}
  if(!trimmed.startsWith('; reframed-sire '))fail('Malformed unborn sire line');
  chunks+=trimmed.slice(16).trim();
 }
 if(!found||inside||!closed||!validBase64(chunks))fail('Malformed unborn sire encoding');
 let raw;try{raw=atob(chunks);}catch{fail('Malformed unborn sire encoding');}
 const sireData=Uint8Array.from(raw,c=>c.charCodeAt(0)),sr=reader(sireData,0);
 genome(sr);
 const sireBreed=ancestry(sr,{get nodes(){return state.nodes;},set nodes(v){state.nodes=v;},adopters:[]},0);
 if(sr.position!==sireData.length)fail('Unexpected unborn sire bytes');
 if(state.breedPaths)recordFamilyBreed(sireData,sireBreed,state);
}
function aggregate(r,data,state,unbornSlot=false){const [adultStart,adultLen]=lnz(r,data,'adult',state);if(unbornSlot)checkUnbornSireComment(data.subarray(adultStart,adultStart+adultLen),state);lnz(r,data,'juvenile',state);r.take(4+0xdc8,'appearance fields');for(let i=r.count('appearance record',MAX_RECORDS);i>0;i--){r.take(2,'appearance record id');r.text('appearance record',1024);}}
function genome(r){for(let half=0;half<2;half++)for(const n of [41,22,25]){r.count('chromosome',n,{exact:n});r.take(n*15,'alleles');}}
function ancestry(r,state,depth){
 if(depth>MAX_DEPTH)fail('Family tree is too deep');if(++state.nodes>MAX_ANCESTRY)fail('Family tree is too large');
 r.take(16,'ancestry GUID');r.text('ancestry name');const breed=r.text('ancestry breed');state.adopters.push(r.text('ancestry adopter'));r.take(12,'ancestry fields');r.byte('ancestry flags',[0,1,2,3]);
 for(let i=0;i<2;i++)if(r.byte('ancestry parent',[0,1]))ancestry(r,state,depth+1);
 return breed;
}
function petzInfo(r,data,state,depth=0){
 if(depth>MAX_DEPTH)fail('Saved litter is too deep');
 r.marker(STATE,'state');r.take(1+4*8+1+4*8+0x960,'saved state');
 for(let i=0;i<9;i++){const v=r.int32('brain value');if(!state.ownPet&&(v<0||v>100))fail(`Saved brain value ${i} is out of range`);}
 r.take(4,'post-brain field');r.take(6,'saved-color fields');
 for(const [n,stride] of [[512,1],[15,4],[512,4]]){r.count('saved-color',n,{exact:n});r.take(n*stride,'saved colors');}
 r.take(4,'post-color field');r.marker(STATE,'appearance');aggregate(r,data,state);r.marker(STATE,'post-appearance');
 r.byte('sex',state.ownPet?undefined:[0,1]);r.byte('spayed flag',state.ownPet?undefined:[0,1]);if(r.byte('dependent flag',[0,1])&&!state.breedPaths)fail('A dependent newborn is kept with its mother');
 const unborn=r.byte('pregnancy flag',[0,1]);
 for(let i=r.count('history',MAX_ROWS);i>0;i--){r.take(8,'history row');for(let k=0;k<2;k++)r.take(4*r.count('history value',MAX_ROWS),'history values');}
 r.take(40*r.count('history event',MAX_ROWS),'history events');genome(r);
 const litter=r.count('litter',4);if(unborn){genome(r);for(let i=0;i<litter;i++)aggregate(r,data,state,true);const sire=ancestry(r,state,0);if(state.breedPaths)recordFamilyBreed(data,sire,state);r.take(5,'pregnancy fields');}
 r.marker(STATE,'attitude');for(const n of [41,22]){r.count('attitude',n,{exact:n});r.take(n*23,'attitudes');}
 for(let i=r.count('sprite association',MAX_ROWS);i>0;i--){r.take(4*r.count('relationship index',MAX_ROWS),'relationship indexes');r.take(18,'sprite association');}
 for(let i=r.count('goal association',MAX_ROWS);i>0;i--){r.take(4*r.count('relationship index',MAX_ROWS),'relationship indexes');r.take(2,'goal association');}
 for(const label of ['association value','association time'])r.take(4*r.count(label,MAX_ROWS),label+'s');
 r.take(33*r.count('affinity',MAX_ROWS),'affinities');
 r.marker(FAMILY,'family');r.take(4,'family field');
 // Per-pet file settings use the header ID. Playback uses the family record.
 if(!depth&&state.requireIdentity&&data.subarray(0x320,0x330).some((b,i)=>data[r.position+i]!==b))fail('Pet identity mismatch');
 const ownBreed=ancestry(r,state,0);
 if(depth)recordFamilyBreed(data,ownBreed,state);
 state.owner=r.text('owner');state.comment=r.text('comment',state.localFile?LOCAL_PROFILE_COMMENT_MAX:SHARED_COMMENT_MAX,state.localFile);r.take(4,'comment field');
 for(let i=r.count('comment row',MAX_ROWS);i>0;i--){r.text('comment row',SHARED_COMMENT_MAX,state.localFile);r.take(4,'comment row field');}
 if(r.byte('offspring flag',[0,1])){
  if(!state.breedPaths)fail('A mother with dependent newborns cannot be rehomed');
  for(let i=0;i<litter;i++)petzInfo(r,data,state,depth+1);
 }
 r.take(40+24+13,'game results');for(let i=0;i<3;i++)r.take(24*r.count('timed record',MAX_ROWS),'timed records');
}
// A dependent's native LoadInfo rebuilds its resource path from its own family
// record and the parent's species (4d96ac). Retain the pregnancy's sire as
// well. Names elsewhere in the family tree are display history.
function recordFamilyBreed(data,[offset,length],state){
 const name=new TextDecoder('windows-1252').decode(data.subarray(offset+4,offset+4+length));
 if(!name||/[\\/:*?"<>|\x00-\x1f]/.test(name))fail('Invalid saved family breed');
 state.breedPaths.add(('C:\\Petz\\Resource\\'+(state.species==='dog'?'Dogz\\'+name+'.dog':'Catz\\'+name+'.cat')).toLowerCase());
}
export function readSavedPetBreedPaths(data){
 const header=inspectPetHeader(data),path=header.definitionPath;
 if(!BREED_PATH.test(path))fail('Unexpected saved breed path');
 const breedPaths=new Set([('C:\\Petz'+path).toLowerCase()]),r=reader(data,HEADER);
 petzInfo(r,data,{nodes:0,adopters:[],breedPaths,species:header.species,ownPet:true,localFile:true});
 if(sum16(data.subarray(HEADER,r.position))!==header.payloadChecksum)fail('Pet payload checksum mismatch');
 return breedPaths;
}
// Whole-file check. breeds, when given, is the set of breed names this game has installed.
// ownPet: the player's own file (a pet about to be offered, which the server repairs in the copy it
// stores: server/petz/pet_file.py sanitize) may hold what the game's loader reads without a check but its writer does
// not produce, and the file keeps it: any sex byte and any spayed byte (each a flag: female, spayed or neutered, when
// it is not 0), any 32-bit value in the nine saved traits (the game's setter keeps them in 0..100; its uses of a value
// from a file are in petz/original-game/README.md) and any byte but NUL in the two LnZ texts (the game's parser reads
// bytes). A pet from another player has 0 or 1 in both flags, traits in 0..100 and LnZ text of printable ASCII, tab,
// CR and LF, as the game writes them and the server stores them.
export function readRehomingPet(data,{breeds=null,ownPet=false,requireIdentity=false}={}){
 return readPet(data,{breeds,ownPet,requireIdentity,localFile:false});
}
// Local Files reads the native Profile's comments and Windows breed paths as saved.
export function readLocalSavedPet(data){
 return readPet(data,{breeds:null,ownPet:true,localFile:true});
}
function readPet(data,{breeds,ownPet,localFile,requireIdentity}){
 if(!(data instanceof Uint8Array))fail('Expected pet file bytes');
 if(data.length<HEADER)fail('Truncated pet header');
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
 if(view.getUint32(0x318,true)!==VERSION)fail('Not a Petz 5 pet file');
 if(((sum16(data.subarray(0,HEADER))-data[0x31c]-data[0x31d])&0xffff)!==view.getUint16(0x31c,true))fail('Pet header checksum mismatch');
 const name=cstring(data.subarray(2,0x102),'Pet name'),breed=cstring(data.subarray(0x102,0x202),'Breed name'),path=latin(cstring(data.subarray(0x202,0x306),'Breed path')),species=view.getInt32(0x310,true);
 if(species!==0&&species!==1)fail('Unsupported species');
 const maxName=localFile?NATIVE_ADOPTED_PET_NAME_MAX:64;
 printable(name,'Pet name');if(name.length>maxName||name.some(c=>FILE_NAME.has(c))||[32,46].includes(name[0])||[32,46].includes(name[name.length-1]))fail('The pet name cannot be a file name');
 printable(breed,'Breed name');
 // GetLoadInfo copies the discovered module path and compares its basename
 // with the breed resource name independently of letter case.
 const match=/^\\([^\\]+)\\([^\\]+)\\([^\\]+)\.([^.\\]+)$/.exec(path);
 if(!match)fail('Unexpected breed path');
 const [,resource,folder,stem,extension]=match;
 const pathPart=value=>value.toLowerCase(),folderKey=pathPart(folder);
 const kind=Object.hasOwn(FOLDERS,folderKey)?FOLDERS[folderKey]:null;
 if(!kind||pathPart(resource)!==pathPart('Resource')||kind[0]!==pathPart(extension)||pathPart(stem)!==pathPart(latin(breed))||(kind[1]!==null&&kind[1]!==species))fail('Unexpected breed path');
 if(breeds&&![...breeds].some(name=>pathPart(name)===pathPart(stem)))fail('Unknown breed');
 const r=reader(data,HEADER),state={nodes:0,adopters:[],ownPet,localFile,requireIdentity};petzInfo(r,data,state);
 const end=r.position;if(sum16(data.subarray(HEADER,end))!==view.getUint16(0x31e,true))fail('Pet payload checksum mismatch');
 r.marker(PICTURE_MARKER,'picture');const size=r.count('picture',PICTURE[1],{low:PICTURE[0]}),at=r.take(size,'picture');
 const dib=[0,4,8].map(o=>view.getInt32(at+o,true)).concat([12,14].map(o=>view.getUint16(at+o,true)),[16,20,32,36].map(o=>view.getUint32(at+o,true)));
 if(dib[0]!==40||dib[1]!==108||dib[2]!==80||dib[3]!==1||dib[4]!==24||dib[5]!==0||![0,108*3*80].includes(dib[6])||dib[7]||dib[8])fail('Unexpected pet picture format');
 if(r.position!==data.length)fail('Unexpected bytes after the pet picture');
 return Object.freeze({name:latin(name),breed:latin(breed),species:species?'dog':'cat'});
}

export function savedPetPortraitDib(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),prefix=PICTURE_MARKER.length+4;
 for(let at=bytes.length-prefix-PICTURE[0];at>=Math.max(0,bytes.length-prefix-PICTURE[1]);at--){
  if(bytes[at]!==PICTURE_MARKER[0]||!PICTURE_MARKER.every((b,i)=>bytes[at+i]===b))continue;
  const dib=at+prefix;
  if(view.getUint32(dib-4,true)===bytes.length-dib&&view.getUint32(dib,true)===40&&view.getInt32(dib+4,true)===108&&view.getInt32(dib+8,true)===80&&view.getUint16(dib+12,true)===1&&view.getUint16(dib+14,true)===24&&view.getUint32(dib+16,true)===0)return bytes.subarray(dib);
 }
 return null;
}
export function encodePetPortraitMask(mask){return btoa(String.fromCharCode(...mask));}
export function decodePetPortraitMask(text){
 if(typeof text!=='string'||text.length!==1440||!/^[A-Za-z0-9+/]+$/.test(text))throw Error('Invalid pet portrait coverage.');
 return Uint8Array.from(atob(text),c=>c.charCodeAt(0));
}
