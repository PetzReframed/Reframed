import {checkOddballzManifest} from './bundle.js';

const downloads=new Set(['GZ','NV','SM','DA','PF','JE']);
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&
 (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const own=(object,key)=>Object.hasOwn(object,key);
function requirePack(condition,message){
 if(!condition)throw Error('Invalid Oddballz egg pack: '+message);
}

// JSON object equality ignores member order. Array order is significant.
function equal(a,b){
 if(a===b)return true;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
 if(!record(a)||!record(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equal(a[k],b[k]));
}

function validateManifest(manifest){
 checkOddballzManifest(manifest);
 requirePack(record(manifest.files)&&Array.isArray(manifest.downloads)&&Array.isArray(manifest.hatchable),'missing inventory');
 const sizes=new Map();
 for(const row of Object.values(manifest.files)){
  requirePack(record(row)&&['file','size','sha256'].every(k=>own(row,k)),'missing file metadata');
  requirePack(!sizes.has(row.file)||sizes.get(row.file)===row.size,'conflicting byte sizes for '+row.file);
  sizes.set(row.file,row.size);
 }
 requirePack(sizes.size>0&&sizes.size<2048,'invalid file count');
}

function checkedSnapshot(manifest){
 // prepared_json_bytes uses indent=1, ensure_ascii and a final newline.
 // Sorting JSON object keys does not affect length. The producer's numeric
 // metadata consists of native integer IDs, sizes, frame counts and offsets.
 const json=JSON.stringify(manifest,null,1),limit=4*1024*1024;
 let bytes=json.length+1;
 requirePack(bytes<=limit,'merged manifest exceeds the size limit');
 for(let i=0;i<json.length;i++){
  // Python emits six ASCII characters for each non-ASCII UTF-16 code unit,
  // including both halves of astral characters, and for DEL.
  if(json.charCodeAt(i)>=0x7f)bytes+=5;
  if(bytes>limit)throw Error('Invalid Oddballz egg pack: merged manifest exceeds the size limit');
 }
 // A caller may still own and modify either input. Installations must
 // retain the descriptors and roster that were actually checked.
 return JSON.parse(json);
}

// The caller supplies parsed JSON, an installed manifest from the base or a
// preceding successful merge, and the digest of the original base JSON bytes.
export function applyOddballzEggPack(baseManifest,installedManifest,pack,baseSha256){
 validateManifest(baseManifest);
 if(installedManifest!==baseManifest)validateManifest(installedManifest);
 requirePack(record(pack)&&pack.format==='oddballz-egg-pack-v1'&&typeof baseSha256==='string'&&
  /^[a-f0-9]{64}$/.test(baseSha256)&&pack.baseManifestSha256===baseSha256,'incorrect base manifest fingerprint or format');
 const {egg,hatchable:body,files:changes,removedFiles:removed}=pack;
 requirePack(record(egg)&&record(body)&&record(changes)&&Array.isArray(removed)&&
  removed.every(name=>typeof name==='string')&&new Set(removed).size===removed.length,'invalid delta');
 const code=egg.code,matching=baseManifest.downloads.filter(row=>row.code===code);
 requirePack(baseManifest.stageContents===1&&downloads.has(code)&&matching.length===1&&equal(egg,matching[0])&&
  body.code===code&&body.name===egg.name&&Array.isArray(body.textures),'incorrect egg identity');
 requirePack(installedManifest.downloads.some(row=>equal(row,egg))&&
  !installedManifest.eggs.some(row=>row.code===code||(row.tray===egg.tray&&row.slot===egg.slot)),'already installed or occupied slot');

 const before=baseManifest.files,page='egg-info/entries/'+code+'/';
 for(const name of removed)requirePack(name.startsWith(page)&&own(before,name)&&own(installedManifest.files,name)&&
  !own(changes,name),'invalid removal '+name);
 const prefixes=[page,'creatures/'+code+'/','cat-waves/'+code+'/','brain/eggs/'+code+'/','transforms/'+code+'/',
  'transforms/textures/'+code+'/','transforms/base/','transforms/retail/','transforms/textures/base/','transforms/textures/retail/'];
 const shared=new Set(body.textures.map(stem=>'textures/'+stem+'.bmp'));
 const files={...installedManifest.files};
 for(const name of removed)delete files[name];
 for(const [name,row] of Object.entries(changes)){
  requirePack((!own(before,name)||name.startsWith(page))&&(prefixes.some(prefix=>name.startsWith(prefix))||shared.has(name)),
   'unrelated or protected file '+name);
  requirePack(own(before,name)||!own(files,name)||equal(row,files[name]),'conflicting descriptors for '+name);
  files[name]=row;
 }
 const required=['creatures/'+code+'/lnz','creatures/'+code+'/scripts','eggs/'+code+'.flh','eggs/'+code+'.flm',
  'cat-sounds/'+code,'egg-tips/'+code];
 if(body.littleOne)required.push(body.littleOne.file);
 for(const stem of body.textures)required.push(body.textureOverrides&&own(body.textureOverrides,stem)?
  body.textureOverrides[stem]:'textures/'+stem+'.bmp');
 if(body.brainTables!==undefined){
  requirePack(record(body.brainTables),'invalid brain tables');
  for(const [type,key] of Object.entries(body.brainTables)){
   requirePack(['RDB','SDB'].includes(type)&&key==='brain/eggs/'+code+'/'+type.toLowerCase(),'invalid brain table');
   required.push(key);
  }
 }
 if(body.animationOverrides)required.push(body.animationOverrides.header,...Object.values(body.animationOverrides.clips));
 for(const name of required)requirePack(typeof name==='string'&&!removed.includes(name)&&(own(before,name)||own(changes,name)),
  'missing independent resource '+name);
 const result={...installedManifest,eggs:[...installedManifest.eggs,egg],hatchable:[...installedManifest.hatchable,body],
  downloads:installedManifest.downloads.filter(row=>!equal(row,egg)),files};
 validateManifest(result);
 return checkedSnapshot(result);
}
