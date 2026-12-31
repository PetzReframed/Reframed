// File > Local Files' Petz folder (port addition, browser-local-files-panel.js): which game a pet file comes from,
// told by its bytes alone. Each file is read whole by a strict reader before any of it reaches the game, which imports
// it with the import of that game (File > Import From's own code, with the file already chosen). A reader takes
// fixed fields within the file's own length and bounds every count and string; it never trusts a stated size.
// - Petz 5: a saved pet (LoadInfo version 0xacb0003 at +318), read by the rehoming reader (browser-rehoming-pet-file.js)
//   as the player's own file (its ownPet option: any sex and spayed byte, any saved trait value, any LnZ text bytes).
// - Petz 3 or Petz 4: version 0xacb0002. Both games write this one format (native-import-any-petz.js), so no byte says
//   which; the Petz 3 importer takes either. The reader below is the rehoming reader's walk with the three differences
//   the game's own reader makes for this version (native-lnz-aggregate-reading.js, native-petz-info-reading.js,
//   native-petz-info-tail-reading.js): 0xd04 appearance bytes, no litter count (one unborn when the pregnancy flag is
//   set) and no game results; a mother's dependent newborns follow her (as many as that litter count), each with its
//   own picture after hers. The payload checksum is the game's to judge (its importer says when it differs).
// - Petz II: version 0x4d3, CheckForValidV2Pet's fixed 800-byte header and 0x81c4-byte body (4da2e0), both checksums.
// - Catz 1.0: an adopted cat is a small INI file ([Catz] with petName), the .cat Import From > Catz 1.0... takes; its
//   colours are in it (the breed's own LnZ the importer compares them with is the game's, not the cat's).
// - Dogz 1.0: a dog is its folder's dogz.ini ([Dogz] with Pet Name) and saved.lnz (its colours, recognised here as
//   part 'colours'). The importer reads both by those names from one folder; the window takes them only together.
// identifyLocalPetFile answers null for a file that is not a pet of these games, and refuses a file that claims to be
// one but fails its reader (LocalFileError 'pet-damaged', the reader's reason as detail, the game as error.version)
// and a file named like a pet that none of them wrote ('pet-unknown').
import {LOCAL_PROFILE_COMMENT_MAX,readLocalSavedPet,RehomingPetFileError} from './browser-rehoming-pet-file.js';
import {LocalFileError} from './browser-local-files-types.js';
import {nativeAnsiDisplay,nativeAnsiText} from './native-ansi-text.js';
import {PETZ_SPECIES,PETZ_HOSTED_SPECIES} from './species.js';
import {compileReframedPetToBinary,isReframedPetSaveBytes} from './reframed-pet-save.js';
// The games a pet can come from, newest first (File > Import From's rows, browser-application-menu-platform.js).
export const LOCAL_PET_VERSIONS=Object.freeze(['petz5','petz4','petz3','petz2','catz1','dogz1']);
// The animal a pet is, from its breed file's path (LoadInfo +202): the folder, or the pig and the bunny the game keeps
// as a dog and a cat breed while they are not adoptable (native-pigs-bunnies.js).
const KINDS=Object.fromEntries(PETZ_SPECIES.map(s=>[s.folder.toLowerCase(),s.animal])),SPECIAL=Object.fromEntries(PETZ_HOSTED_SPECIES.map(s=>[s.original.toLowerCase(),s.animal]));
export function localPetKind(path,species){const parts=String(path).toLowerCase().split('\\'),file=parts.at(-1)??'';return SPECIAL[file]??KINDS[parts.at(-2)]??(species===1?'dog':'cat');}
const HEADER=0x330,MAX_TEXT_FILE=65536,MAX_LNZ=65536,MAX_TEXT=255,MAX_ROWS=4096,MAX_RECORDS=1024,MAX_ANCESTRY=1024,MAX_DEPTH=64,PICTURE=[40,0x100000];
const bytesOf=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=bytesOf('p.f.magicpetzIII\0'),FAMILY=bytesOf('PfMaGiCpEtZIII\0'),PICTURE_MARKER=bytesOf('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,0x03);
const latin=bytes=>{let s='';for(let i=0;i<bytes.length;i+=0x2000)s+=String.fromCharCode(...bytes.subarray(i,i+0x2000));return s;};
const damaged=reason=>{throw new LocalFileError('pet-damaged',reason);};
const sum16=bytes=>{let sum=0;for(const b of bytes)sum+=b;return sum&0xffff;};
// The Windows ANSI table maps every printable header byte to its display
// character and leaves the five unassigned high bytes as C1 controls.
function field(data,start,end,label){
 const part=data.subarray(start,end),cut=part.indexOf(0);
 if(cut<=0)damaged(label+' is empty or not terminated');
 const text=nativeAnsiText(part.subarray(0,cut));
 if(/[\x00-\x1f\x7f-\x9f]/.test(text))damaged(label+' has control characters');
 return text;
}
const path=data=>{const part=data.subarray(0x202,0x306),cut=part.indexOf(0);return latin(cut<0?new Uint8Array():part.subarray(0,cut));};
function header(data,label){const view=new DataView(data.buffer,data.byteOffset,data.byteLength),species=view.getInt32(0x310,true);if(species!==0&&species!==1)damaged('unsupported species');return{name:field(data,2,0x102,label+' name'),breed:field(data,0x102,0x202,label+' breed'),kind:localPetKind(path(data),species)};}
function reader(data,start){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);let position=start;
 const r={get position(){return position;},set position(v){position=v;},
  take(count,label){if(count<0||position+count>data.length)damaged(`truncated ${label} at byte ${position}`);const at=position;position+=count;return at;},
  int32(label){return view.getInt32(r.take(4,label),true);},
  byte(label,allowed){const v=data[r.take(1,label)];if(allowed&&!allowed.includes(v))damaged(`unexpected ${label} value ${v}`);return v;},
  count(label,high,{low=0,exact}={}){const v=r.int32(label+' count');if(exact!==undefined&&v!==exact)damaged(`unexpected ${label} count ${v}`);if(v<low||v>high)damaged(`invalid ${label} count ${v}`);return v;},
  marker(expected,label){const at=r.take(expected.length,label);if(expected.some((b,i)=>data[at+i]!==b))damaged(`missing ${label} marker at byte ${at}`);},
  text(label,high=MAX_TEXT){const length=r.count(label+' length',high);r.take(length,label);}};
 return r;
}
// The PetzInfo stream of a Petz 3 or Petz 4 pet (the game's reader of version 0xacb0002), and its pictures. Like the
// Petz 5 reader for the player's own file, it takes the nine saved trait values and the LnZ text bytes as they are.
function lnz(r,data,label){
 const start=r.position,end=data.subarray(start,start+MAX_LNZ+1).indexOf(0);if(end<0)damaged(`${label} LnZ is unterminated or too long`);
 r.position=start+end+1;r.marker(LNZ_END,label+' LnZ end');
}
function aggregate(r,data){lnz(r,data,'adult');lnz(r,data,'juvenile');r.take(4+0xd04,'appearance fields');for(let i=r.count('appearance record',MAX_RECORDS);i>0;i--){r.take(2,'appearance record id');r.text('appearance record',1024);}}
function genome(r){for(let half=0;half<2;half++)for(const n of [41,22,25]){r.count('chromosome',n,{exact:n});r.take(n*15,'alleles');}}
function ancestry(r,state,depth){
 if(depth>MAX_DEPTH)damaged('family tree is too deep');if(++state.nodes>MAX_ANCESTRY)damaged('family tree is too large');
 r.take(16,'ancestry GUID');r.text('ancestry name');r.text('ancestry breed');r.text('ancestry adopter');r.take(12,'ancestry fields');r.byte('ancestry flags',[0,1,2,3]);
 for(let i=0;i<2;i++)if(r.byte('ancestry parent',[0,1]))ancestry(r,state,depth+1);
}
function petzInfo(r,data,state,depth){
 if(depth>1)damaged('a newborn has newborns');
 r.marker(STATE,'state');r.take(1+4*8+1+4*8+0x960,'saved state');r.take(9*4,'brain values');
 r.take(4,'post-brain field');r.take(6,'saved-color fields');
 for(const [n,stride] of [[512,1],[15,4],[512,4]]){r.count('saved-color',n,{exact:n});r.take(n*stride,'saved colors');}
 r.take(4,'post-color field');r.marker(STATE,'appearance');aggregate(r,data);r.marker(STATE,'post-appearance');
 r.byte('sex');r.byte('spayed flag'); /*any values: the game reads each byte as a flag, female and spayed or neutered when it is not 0 (the file keeps its values)*/r.byte('dependent flag',[0,1]);const unborn=r.byte('pregnancy flag',[0,1]);
 for(let i=r.count('history',MAX_ROWS);i>0;i--){r.take(8,'history row');for(let k=0;k<2;k++)r.take(4*r.count('history value',MAX_ROWS),'history values');}
 r.take(40*r.count('history event',MAX_ROWS),'history events');genome(r);
 const litter=unborn?1:0;if(unborn){genome(r);aggregate(r,data);ancestry(r,state,0);r.take(5,'pregnancy fields');}
 r.marker(STATE,'attitude');for(const n of [41,22]){r.count('attitude',n,{exact:n});r.take(n*23,'attitudes');}
 for(let i=r.count('sprite association',MAX_ROWS);i>0;i--){r.take(4*r.count('relationship index',MAX_ROWS),'relationship indexes');r.take(18,'sprite association');}
 for(let i=r.count('goal association',MAX_ROWS);i>0;i--){r.take(4*r.count('relationship index',MAX_ROWS),'relationship indexes');r.take(2,'goal association');}
 for(const label of ['association value','association time'])r.take(4*r.count(label,MAX_ROWS),label+'s');
 r.take(33*r.count('affinity',MAX_ROWS),'affinities');
 r.marker(FAMILY,'family');r.take(4,'family field');ancestry(r,state,0);
 r.text('owner');r.text('comment',LOCAL_PROFILE_COMMENT_MAX);r.take(4,'comment field');
 for(let i=r.count('comment row',MAX_ROWS);i>0;i--){r.text('comment row',4096);r.take(4,'comment row field');}
 const children=r.byte('offspring flag',[0,1])?litter:0;for(let i=0;i<children;i++)petzInfo(r,data,state,depth+1);
 r.take(13,'care fields');for(let i=0;i<3;i++)r.take(24*r.count('timed record',MAX_ROWS),'timed records');
 return children;
}
function picture(r,label){const size=r.count(label,PICTURE[1],{low:PICTURE[0]});r.take(size,label);}
function readPetz3(data){
 if(data.length<HEADER)damaged('truncated pet header');const pet=header(data,'Pet');
 if((sum16(data.subarray(0,HEADER))-data[0x31c]-data[0x31d]&0xffff)!==new DataView(data.buffer,data.byteOffset,data.byteLength).getUint16(0x31c,true))damaged('pet header checksum mismatch');
 const r=reader(data,HEADER),children=petzInfo(r,data,{nodes:0},0);
 r.marker(PICTURE_MARKER,'picture');picture(r,'picture');for(let i=0;i<children;i++)picture(r,'newborn picture');
 if(r.position!==data.length)damaged('unexpected bytes after the pet pictures');
 return pet;
}
// CheckForValidV2Pet 4da2e0: the 800-byte header (its checksum over those bytes with the checksum zeroed) and the
// exact body after it (its own checksum at +31e). Import From > Petz II... copies at most 65,000 bytes of the file.
const V2_HEADER=0x320,V2_BODY=0x81c4,V2_MAX=65000;
function readPetzII(data){
 if(data.length<V2_HEADER+V2_BODY||data.length>V2_MAX)damaged('not the size of a Petz II pet');const view=new DataView(data.buffer,data.byteOffset,data.byteLength),pet=header(data,'Pet');
 if((sum16(data.subarray(0,V2_HEADER))-data[0x31c]-data[0x31d]&0xffff)!==view.getUint16(0x31c,true))damaged('pet header checksum mismatch');
 if(sum16(data.subarray(V2_HEADER,V2_HEADER+V2_BODY))!==view.getUint16(0x31e,true))damaged('pet body checksum mismatch');
 return pet;
}
// GetPrivateProfileString as the importers read the INI (native-import-legacy-petz.js nativePrivateProfile): the
// value of key in [section], both without regard to case, quotes taken off; null when it is not there.
function iniValue(lines,section,key){
 let inside=false;
 for(const raw of lines){const line=raw.trim();if(!line||line[0]===';')continue;
  if(line[0]==='['){const end=line.indexOf(']');inside=end>0&&line.slice(1,end).trim().toLowerCase()===section.toLowerCase();continue;}
  if(!inside)continue;const eq=line.indexOf('=');if(eq<0||line.slice(0,eq).trim().toLowerCase()!==key.toLowerCase())continue;
  let value=line.slice(eq+1).trim();if(value.length>=2&&(value[0]==='"'||value[0]==="'")&&value.at(-1)===value[0])value=value.slice(1,-1);return value;}
 return null;
}
// A small text file of Latin-1 characters and line ends (an INI or an LnZ), as lines; null for anything else.
function textLines(data){if(data.length>MAX_TEXT_FILE||data.some(c=>c<0x20&&c!==9&&c!==10&&c!==13||c===0x7f))return null;return latin(data).split(/\r?\n/);}
// A file that claims a game but fails its reader names that game (error.version) beside the reader's reason.
const as=(version,read)=>{try{return read();}catch(error){if(error instanceof LocalFileError&&error.code==='pet-damaged')error.version=version;throw error;}};
const section=(lines,name)=>lines.some(raw=>{const line=raw.trim(),end=line.indexOf(']');return line[0]==='['&&end>0&&line.slice(1,end).trim().toLowerCase()===name.toLowerCase();});
// What the bytes are: {version, name, pet} for a pet (version petz5, petz3 (Petz 3 or Petz 4), petz2, catz1, dogz1),
// {version:'dogz1', part:'colours'} for a Dogz 1.0 saved.lnz, or null for a file that is no pet. An INI with a [Catz]
// or [Dogz] section is that game's pet and must name it. A file named like a pet (.pet) that none of these games wrote
// is refused (pet-unknown, its version mark as detail): its game is never guessed.
export function identifyLocalPetFile(name,data){
 if(!(data instanceof Uint8Array)||!data.length)return null;
 if(isReframedPetSaveBytes(data)){
  let compiled;
  try{compiled=compileReframedPetToBinary(data);}catch(error){damaged(String(error?.message??error));}
  const petName=/\.pet\.json$/i.test(String(name))?String(name).slice(0,-5):/\.json$/i.test(String(name))?String(name).slice(0,-5)+'.pet':String(name);
  const identified=identifyLocalPetFile(petName,compiled);
  return identified?{...identified,compiledBytes:compiled}:null;
 }
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),version=data.length>=0x31c?view.getUint32(0x318,true):null;
 if(version===0x0acb0003)return as('petz5',()=>{
  let pet;
  try{pet=readLocalSavedPet(data);}catch(error){if(error instanceof RehomingPetFileError)damaged(error.message);throw error;}
  return{version:'petz5',name,pet:{name:nativeAnsiDisplay(pet.name),breed:nativeAnsiDisplay(pet.breed),kind:localPetKind(path(data),pet.species==='dog'?1:0)}};
 });
 if(version===0x0acb0002)return as('petz3',()=>({version:'petz3',name,pet:readPetz3(data)}));
 if(version===0x4d3)return as('petz2',()=>({version:'petz2',name,pet:readPetzII(data)}));
 const program=data[0]===0x4d&&data[1]===0x5a,lines=program?null:textLines(data);
 if(lines){
  if(section(lines,'Catz'))return as('catz1',()=>{const cat=iniValue(lines,'Catz','petName');if(!cat)damaged('it names no pet (petName)');return{version:'catz1',name,pet:{name:nativeAnsiDisplay(cat.slice(0,255)),breed:'',kind:'cat'}};});
  if(section(lines,'Dogz'))return as('dogz1',()=>{const dog=iniValue(lines,'Dogz','Pet Name');if(!dog)damaged('it names no pet (Pet Name)');return{version:'dogz1',name,pet:{name:nativeAnsiDisplay(dog.slice(0,255)),breed:'',kind:'dog'}};});
  if(lines.some(line=>line.startsWith('[256 Ball Color]')||line.startsWith('[256 Eyelid Color]')))return{version:'dogz1',name,part:'colours'};
 }
 if(!program&&/\.pet$/i.test(String(name)))throw new LocalFileError('pet-unknown',version===null?'':'0x'+version.toString(16));
 return null;
}
