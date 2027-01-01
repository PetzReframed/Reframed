// Modern human- and machine-editable custom toy and clothing format (reframed-item-v1).
// Supports pure UTF-8 JSON (.toy.json, .clo.json) for LNZ/CLZ/identity/adjective/palette edits and
// flat bounded ZIP packages (.toy.zip, .clo.zip) with item.json + lnz/|clz/|bitmaps/|sprites/ files.
// Loads directly into the item runtime without PE32 parsing or x86 .text section hashing, and
// compiles back into verified Petz 5 and Petz 4 .toy / .clo PE32 DLLs via replaceModuleResourceTree.
import {isZipBytes,readReframedZip,writeReframedZip} from '../shared/reframed-package-zip.js';
import {localFileNameWith} from '../shared/browser-local-files-core.js';
import {paletteFileName} from '../shared/browser-palette-file.js';
import {replaceModuleResourceTree} from './breed-file.js';
import {customBreedSha256,encodeIdentityStringsBlock,identityStrings,readItemModule} from './custom-breed-file.js';
export {encodeIdentityStringsBlock} from './custom-breed-file.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from './native-item-code-evidence.js';
import {NATIVE_LEGACY_TOY_LOAD_INFO,legacyToyChildren,legacyToyChildSprites,validNativeItemId} from './native-legacy-toy-load-info.js';
import {isNativeResourceName,validateNativeResourceBitmap} from './native-resource-inspection.js';
import {scan,transparentIndex,validateToySprite} from './browser-item-sprites.js';
import {
 ItemFileError,
 checkedItemAdjectives,
 clothingBitmap,
 clothingPictures,
 itemNameWithId,
 prepareItemDefinition,
 stockItemById,
} from './browser-item-file.js';

export const REFRAMED_ITEM_FORMAT='reframed-item-v1';
export const REFRAMED_ITEM_MANIFEST='item.json';
export const REFRAMED_ITEM_LIMITS=Object.freeze({
 jsonBytes:4*1024*1024,
 zipBytes:16*1024*1024,
 zipEntries:128,
 resourceBytes:4*1024*1024,
});

const stock=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>!row.petz4);
const encoder=new TextEncoder();
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
const latin1Decoder=new TextDecoder('latin1');
const lower=v=>String(v).toLowerCase();
const same=(a,b)=>lower(a)===lower(b);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function check(ok,code,message){if(!ok)throw new ItemFileError(code,message);}

function asciiAt(bytes,at,text){
 if(bytes.length<at+text.length)return false;
 for(let i=0;i<text.length;i++)if(bytes[at+i]!==text.charCodeAt(i))return false;
 return true;
}

export function isReframedItemJsonBytes(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24||bytes.length>REFRAMED_ITEM_LIMITS.jsonBytes)return false;
 let at=bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?3:0;
 while(at<bytes.length&&(bytes[at]===0x20||bytes[at]===0x09||bytes[at]===0x0a||bytes[at]===0x0d))at++;
 if(bytes[at]!==0x7b)return false;
 const limit=Math.min(bytes.length,at+256)-REFRAMED_ITEM_FORMAT.length;
 for(let i=at;i<=limit;i++)if(bytes[i]===0x72&&asciiAt(bytes,i,REFRAMED_ITEM_FORMAT))return true;
 return false;
}

export function isReframedItemZipBytes(bytes){
 if(!isZipBytes(bytes)||bytes.length<30+REFRAMED_ITEM_MANIFEST.length||bytes.length>REFRAMED_ITEM_LIMITS.zipBytes)return false;
 const nameLen=bytes[26]|(bytes[27]<<8);
 return nameLen===REFRAMED_ITEM_MANIFEST.length&&asciiAt(bytes,30,REFRAMED_ITEM_MANIFEST);
}

export function isReframedItemBytes(bytes){
 return isReframedItemJsonBytes(bytes)||isReframedItemZipBytes(bytes);
}

function encodeLatin1(text){
 const out=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  check(code<=255,'appearance','Item definition text must use Latin-1 characters.');
  out[i]=code;
 }
 return out;
}

function decodeBase64(value){
 check(typeof value==='string'&&value.length>0&&value.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(value),'resource','Invalid base64 item resource.');
 const raw=atob(value),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}

function encodeBase64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function normalizeLanguage(value){
 if(value===undefined)return '1033';
 const n=typeof value==='string'&&/^\d{1,5}$/.test(value)?Number(value):value;
 check(Number.isInteger(n)&&n>=0&&n<=65535,'resource','Invalid item resource language.');
 return String(n);
}

function parseTextEntry(entry){
 if(typeof entry==='string')return {language:'1033',bytes:encodeLatin1(entry)};
 if(Array.isArray(entry)){
  check(entry.every(line=>typeof line==='string'),'appearance','Item definition lines must be strings.');
  return {language:'1033',bytes:encodeLatin1(entry.join('\r\n')+(entry.length?'\r\n':''))};
 }
 check(entry&&typeof entry==='object'&&!Array.isArray(entry),'appearance','Invalid item definition entry.');
 const language=normalizeLanguage(entry.language);
 if(Array.isArray(entry.lines)){
  check(entry.lines.every(line=>typeof line==='string'),'appearance','Item definition lines must be strings.');
  return {language,bytes:encodeLatin1(entry.lines.join('\r\n')+(entry.lines.length?'\r\n':''))};
 }
 check(typeof entry.text==='string','appearance','Item definition requires lines or text.');
 return {language,bytes:encodeLatin1(entry.text)};
}

function parseBinaryEntry(entry){
 if(typeof entry==='string')return {language:'1033',bytes:decodeBase64(entry)};
 check(entry&&typeof entry==='object'&&!Array.isArray(entry),'resource','Invalid binary item resource entry.');
 return {language:normalizeLanguage(entry.language),bytes:decodeBase64(entry.base64)};
}

function checkedPalettes(palettes){
 if(palettes===undefined||palettes===null)return undefined;
 check(typeof palettes==='object'&&!Array.isArray(palettes),'appearance','Invalid item palettes.');
 const out={};
 for(const key of Object.keys(palettes)){
  check(key==='ballz'||key==='addballz','appearance','Unknown item palette slot '+key+'.');
  const value=palettes[key];
  if(value===null||value==='')continue;
  if(key==='addballz'&&value===':same'){out.addballz=':same';continue;}
  try{out[key]=paletteFileName(String(value)+'.bmp');}
  catch{throw new ItemFileError('appearance','Invalid item palette name '+String(value)+'.');}
 }
 return Object.keys(out).length?out:undefined;
}

function stripModernItemExtension(filename){
 const leaf=String(filename??'').replace(/^.*[\\/]/,'');
 return leaf.replace(/\.(?:json|zip)$/i,'');
}

function readReframedItemPackage(bytes){
 if(isReframedItemJsonBytes(bytes)){
  let doc;
  try{doc=JSON.parse(utf8Decoder.decode(bytes));}
  catch{throw new ItemFileError('file','The Reframed item JSON file is malformed.');}
  check(doc&&typeof doc==='object'&&!Array.isArray(doc)&&doc.format===REFRAMED_ITEM_FORMAT,'file','Unsupported Reframed item format.');
  const rows=new Map();
  const addSection=(section,type,parser)=>{
   if(section===undefined)return;
   check(section&&typeof section==='object'&&!Array.isArray(section),'resource','Invalid '+type+' resource map.');
   for(const [rawName,entry] of Object.entries(section)){
    check(isNativeResourceName(rawName),'resource','Invalid item resource name '+rawName+'.');
    const key=type+':'+rawName.toUpperCase();
    check(!rows.has(key),'resource','Duplicate item resource '+key+'.');
    const parsed=parser(entry);
    check(parsed.bytes.length>0&&parsed.bytes.length<=REFRAMED_ITEM_LIMITS.resourceBytes,'resource','Invalid item resource size for '+key+'.');
    rows.set(key,{type,name:rawName,language:parsed.language,bytes:parsed.bytes});
   }
  };
  addSection(doc.lnz,'LNZ',parseTextEntry);
  addSection(doc.clz,'CLZ',parseTextEntry);
  addSection(doc.bitmaps,'BMP',parseBinaryEntry);
  addSection(doc.sprites,'SPR',parseBinaryEntry);
  return {doc,rows,zipped:false};
 }
 if(isReframedItemZipBytes(bytes)){
  let entries;
  try{
   entries=readReframedZip(bytes,{
    maxArchiveBytes:REFRAMED_ITEM_LIMITS.zipBytes,
    maxTotalBytes:REFRAMED_ITEM_LIMITS.zipBytes,
    maxEntryBytes:REFRAMED_ITEM_LIMITS.resourceBytes,
    maxEntries:REFRAMED_ITEM_LIMITS.zipEntries,
   });
  }catch(error){throw new ItemFileError('file','The Reframed item ZIP package is damaged: '+error.message);}
  const manifestBytes=entries.get(REFRAMED_ITEM_MANIFEST);
  check(manifestBytes,'file','Missing item.json in Reframed item package.');
  let doc;
  try{doc=JSON.parse(utf8Decoder.decode(manifestBytes));}
  catch{throw new ItemFileError('file','Malformed item.json in Reframed item package.');}
  check(doc&&typeof doc==='object'&&!Array.isArray(doc)&&doc.format===REFRAMED_ITEM_FORMAT,'file','Unsupported Reframed item format.');
  const languages=doc.languages&&typeof doc.languages==='object'&&!Array.isArray(doc.languages)?doc.languages:{};
  const rows=new Map();
  for(const [path,entryBytes] of entries){
   if(path===REFRAMED_ITEM_MANIFEST)continue;
   const match=/^(lnz|clz|bitmaps|sprites)\/([^/]+)\.(lnz|clz|bmp|spr)$/i.exec(path);
   check(match,'resource','Unexpected file in Reframed item package: '+path+'.');
   const folder=lower(match[1]),rawName=match[2],ext=lower(match[3]);
   const type=folder==='lnz'&&ext==='lnz'?'LNZ':folder==='clz'&&ext==='clz'?'CLZ':folder==='bitmaps'&&ext==='bmp'?'BMP':folder==='sprites'&&ext==='spr'?'SPR':null;
   check(type&&isNativeResourceName(rawName),'resource','Invalid item package entry '+path+'.');
   const key=type+':'+rawName.toUpperCase();
   check(!rows.has(key)&&entryBytes.length>0&&entryBytes.length<=REFRAMED_ITEM_LIMITS.resourceBytes,'resource','Invalid or duplicate item resource '+key+'.');
   rows.set(key,{type,name:rawName,language:normalizeLanguage(languages[key]),bytes:new Uint8Array(entryBytes)});
  }
  return {doc,rows,zipped:true};
 }
 throw new ItemFileError('file','Not a Reframed item file.');
}

export function inspectReframedItem(filename,bytes,stored=false){
 const {doc,rows,zipped}=readReframedItemPackage(bytes);
 const baseFilename=stripModernItemExtension(filename);
 const inferredExt=/\.(toy|clo)$/i.exec(baseFilename)?.[0].toLowerCase()??(doc.kind==='clothes'?'.clo':doc.kind==='toy'?'.toy':null);
 check(inferredExt==='.toy'||inferredExt==='.clo','file','Choose a .toy or .clo item.');
 const toy=inferredExt==='.toy',kind=toy?'toy':'clothes',directory=toy?'Toyz':'Clothes';
 check(doc.kind===undefined||doc.kind===kind,'file','The item kind does not match its filename extension.');
 check(typeof doc.template==='string'&&doc.template.length>0,'program','Supply an item template.');
 const normalizedTemplate=doc.template.includes('/')?doc.template:directory+'/'+doc.template+(doc.template.toLowerCase().endsWith(inferredExt)?'':inferredExt);
 const original=stock.find(row=>same(row.templateId,normalizedTemplate));
 check(original&&original.templateId.startsWith(directory+'/'),'program','This item does not use a supported game template.');
 const {templateId}=original;
 const stem=typeof doc.name==='string'?doc.name.trim():'';
 check(stem&&/^[\x20-\x7e]+$/.test(stem)&&!/[\\/]/.test(stem),'name','Invalid item name.');
 let name=stem+inferredExt,container=directory+'/'+name;
 try{localFileNameWith(name,inferredExt,{reserved:/^mod_/i});}
 catch{throw new ItemFileError('name','Choose a shorter, valid item name.');}
 const id=doc.id===undefined?original.id:doc.id;
 check(Number.isInteger(id)&&validNativeItemId(kind,id),'id','The item ID does not match its file type.');
 const flags=doc.flags===undefined?original.flags:doc.flags;
 check(Number.isInteger(flags),'identity','Invalid item flags.');
 const replaces=id===original.id;
 const child=toy&&legacyToyChildren.get(templateId);
 const sourceKey=typeof doc.sourceKey==='string'&&doc.sourceKey?doc.sourceKey:original.key??'';
 const childKey=typeof doc.childKey==='string'&&doc.childKey?doc.childKey:child??undefined;
 if(replaces){
  container=templateId;
  name=templateId.slice(directory.length+1);
 }else{
  check(!stockItemById(id)&&!NATIVE_LEGACY_TOY_LOAD_INFO.some(row=>row.records.some(item=>item.id===id)),'id','This ID belongs to another game item.');
  check((child||!original.variantIds?.length)&&(original.flags&2)&&(flags&2),'closet','Choose a supported item offered in the closet.');
  const taken=candidate=>stock.some(row=>same(row.templateId,directory+'/'+candidate))||
   NATIVE_LEGACY_TOY_LOAD_INFO.some(row=>same(row.container,directory+'/'+candidate));
  if(stored||taken(name)){
   const supplied=/\.(toy|clo)$/i.test(baseFilename)?baseFilename.slice(0,-4)+inferredExt:'';
   name=itemNameWithId(name,id);
   if(supplied&&(toy||supplied.length<=38)&&/^[\x20-\x7e]+$/.test(supplied)&&!/[\\/]/.test(supplied)&&!taken(supplied)){
    try{name=localFileNameWith(supplied,inferredExt,{reserved:/^mod_/i});}catch{}
   }
   container=directory+'/'+name;
  }
  check(!taken(name),'name','Choose a distinct item name.');
 }
 check(toy||name.length<=38,'name','Use at most 34 characters for the clothing name.');
 const adjectives=doc.adjectives!==undefined?checkedItemAdjectives(kind,doc.adjectives):undefined;
 const palettes=checkedPalettes(doc.palettes);
 const info={
  kind,
  folder:lower(directory),
  name,
  id:replaces?original.id:id,
  flags,
  container,
  path:'C:\\Petz\\Resource\\'+directory+'\\'+name,
  templateId,
  originalId:original.id,
  key:original.key,
  petz4:false,
  source:'Reframed',
  replaces:replaces?name:null,
  reframed:zipped?'zip':'json',
  ...(adjectives?{adjectives}:{}),
  ...(palettes?{palettes}:{}),
 };
 if(doc.sprayEffect!==undefined&&doc.sprayEffect!==null){
  check(toy&&!replaces&&templateId==='Toyz/Water Spray Bottle.toy'&&['sleep','playerCase','petCase'].includes(doc.sprayEffect),
   'identity','Invalid sprayEffect for this toy template.');
  info.sprayEffect=doc.sprayEffect;
 }
 if(doc.behavior!==undefined&&doc.behavior!==null){
  check(toy&&typeof doc.behavior==='string'&&doc.behavior.length<=64,'identity','Invalid legacy toy behavior.');
  info.behavior=doc.behavior;
 }
 return {info,doc,rows,sourceKey,childKey,original};
}

export function prepareReframedItemResources(filename,bytes,resolveTemplate,{stored=true}={}){
 const candidate=inspectReframedItem(filename,bytes,stored);
 const {info,rows,original:stockRow}=candidate;
 let originals=resolveTemplate(info.templateId);
 if(originals instanceof Uint8Array){
  const module=readItemModule(originals);
  originals=module.resources.map(r=>({type:r.type,name:r.name,language:r.language,bytes:originals.subarray(r.offset,r.offset+r.size)}));
 }
 check(Array.isArray(originals),'identity','Missing original item template resources.');
 const visuals=new Set(['LNZ','CLZ','BMP','SPR']);
 const stockLnzCount=originals.filter(r=>r.type==='LNZ').length;
 const result=[],pictures=new Map();
 if(info.kind==='clothes'||info.kind==='toy'&&stockLnzCount>0){
  const stockPictures=new Set(originals.filter(r=>r.type==='BMP').map(r=>r.name.toUpperCase()));
  for(const row of rows.values()){
   if(row.type==='BMP'&&!stockPictures.has(row.name.toUpperCase()))pictures.set(row.name.toUpperCase(),{uploaded:row});
  }
 }
 const childPairs=candidate.childKey?legacyToyChildSprites(info.templateId,candidate.childKey):null;
 const candidateLnzRows=stockLnzCount===1?[...rows.values()].filter(r=>r.type==='LNZ'):[];
 const resolve=(type,name)=>{
  if(childPairs){
   const upper=name.toUpperCase();
   for(const [stockChild,candidateChild] of childPairs){
    if(upper===stockChild){const found=rows.get(type+':'+candidateChild);if(found)return found;}
    if(upper===stockChild+'_AWAY'){const found=rows.get(type+':'+candidateChild+'_AWAY');if(found)return found;}
   }
  }
  const exact=rows.get(type+':'+name.toUpperCase());
  if(exact)return exact;
  if(stockRow.key&&candidate.sourceKey&&name.toUpperCase().startsWith(stockRow.key.toUpperCase())){
   return rows.get(type+':'+(candidate.sourceKey+name.slice(stockRow.key.length)).toUpperCase());
  }
  if(type==='LNZ'&&stockRow.key&&candidate.sourceKey){
   const stockPrefix=stockRow.key.split('_',1)[0].toUpperCase();
   if(stockPrefix.length>=3&&name.toUpperCase()===stockPrefix){
    const byPrefix=rows.get('LNZ:'+candidate.sourceKey.split('_',1)[0].toUpperCase());
    if(byPrefix)return byPrefix;
   }
  }
  if(type==='LNZ'&&candidateLnzRows.length===1)return candidateLnzRows[0];
 };
 for(const {type,name,language,bytes:originalBytes} of originals){
  if(!visuals.has(type)||type==='LNZ'&&info.kind!=='toy'||type==='CLZ'&&info.kind!=='clothes')continue;
  const replacement=resolve(type,name);
  if(!replacement)continue;
  let edited=replacement.bytes;
  if(equal(originalBytes,edited))continue;
  try{
   if(type==='SPR'){try{validateToySprite(originalBytes,edited);}catch{validateToySprite(originalBytes,edited,true);}}
   else if(type==='BMP')validateNativeResourceBitmap(edited);
   else edited=prepareItemDefinition(originalBytes,edited,type,!info.replaces)??edited;
  }catch(error){
   if(error instanceof ItemFileError)throw error;
   throw new ItemFileError('appearance','Invalid '+type+' resource '+name+'.');
  }
  if(type==='BMP'&&(info.kind==='clothes'||info.kind==='toy')){
   edited=clothingBitmap(edited);
   pictures.set(name.toUpperCase(),{bytes:edited});
  }
  result.push({type,name,language:String(language),bytes:new Uint8Array(edited)});
 }
 if(pictures.size){
  for(const entry of pictures.values()){
   if(!entry.bytes&&entry.uploaded){
    try{validateNativeResourceBitmap(entry.uploaded.bytes);}
    catch{throw new ItemFileError('appearance','Invalid embedded item bitmap '+entry.uploaded.name+'.');}
    entry.bytes=clothingBitmap(entry.uploaded.bytes);
    result.push({type:'BMP',name:entry.uploaded.name,language:entry.uploaded.language,bytes:entry.bytes});
   }
  }
  for(const {type,name,language,bytes:originalBytes} of originals){
   if(type!=='CLZ'&&type!=='LNZ')continue;
   const edit=result.find(r=>r.type===type&&r.name===name);
   const linked=clothingPictures(edit?.bytes??originalBytes,null,pictures,result,type);
   if(edit)edit.bytes=linked;
   else if(linked!==originalBytes)result.push({type,name,language:String(language),bytes:linked});
  }
 }
 return {info,resources:result,fallback:[]};
}

// Convert an 8-bit indexed SPR resource back into Petz 4 FLH 101 + bottom-up FLM bytes.
export function spriteToFilmstrip(sprBytes){
 const groups=scan(sprBytes,()=>true,true);
 let frameCount=0,maxWidth=1,maxHeight=1,flmBytes=0;
 for(const group of groups){
  check(group.indexed,'appearance','Petz 4 filmstrips require 8-bit indexed sprites.');
  check(group.sequence.length>=1&&group.sequence.length<=16,'appearance','Filmstrip sequence name exceeds 16 characters.');
  for(const frame of group.frames){
   frameCount++;
   const w=frame.width??0,h=frame.height??0;
   if(w>maxWidth)maxWidth=w;
   if(h>maxHeight)maxHeight=h;
   if(w>0&&h>0)flmBytes+=((w+3)&~3)*h;
  }
 }
 const flh=new Uint8Array(12+frameCount*40),flhView=new DataView(flh.buffer);
 const flm=new Uint8Array(flmBytes);
 flhView.setUint32(0,101,true);
 flhView.setUint16(4,frameCount,true);
 flhView.setUint16(6,maxWidth,true);
 flhView.setUint16(8,maxHeight,true);
 flhView.setUint16(10,0,true);
 let index=0,flmOffset=0;
 for(const group of groups){
  for(let i=0;i<group.frames.length;i++){
   const frame=group.frames[i],at=12+index*40;
   const recView=new DataView(frame.record.buffer,frame.record.byteOffset,24);
   const x=frame.x??recView.getInt16(0,true),y=frame.y??recView.getInt16(2,true);
   const w=frame.width??0,h=frame.height??0;
   flhView.setInt16(at,x,true);
   flhView.setInt16(at+2,y,true);
   flhView.setInt16(at+4,x+w,true);
   flhView.setInt16(at+6,y+h,true);
   if(i===0){
    for(let c=0;c<group.sequence.length;c++)flh[at+16+c]=group.sequence.charCodeAt(c);
   }
   flhView.setUint32(at+32,i===group.frames.length-1?4:0,true);
   if(w>0&&h>0){
    flhView.setUint32(at+36,flmOffset,true);
    const stride=(w+3)&~3,data=frame.data;
    for(let row=0;row<h;row++){
     const dst=flmOffset+(h-1-row)*stride;
     for(let col=0;col<w;col++){
      const p=(row*w+col)*2;
      flm[dst+col]=data[p+1]===0?transparentIndex:data[p];
     }
    }
    flmOffset+=stride*h;
   }
   index++;
  }
 }
 return {flh,flm};
}

function downgradePantsForPetz4(bytes){
 const text=latin1Decoder.decode(bytes);
 if(!/^[ \t]*Pant_Long(?=[ \t]*(?:;|\/\/|$))/m.test(text))return bytes;
 return encodeLatin1(text.replace(/^([ \t]*)Pant_Long(?=[ \t]*(?:;|\/\/|$))/gm,'$1Pant'));
}

function writeAsciiField(target,offset,size,value){
 target.fill(0,offset,offset+size);
 const count=Math.min(size-1,value.length);
 for(let i=0;i<count;i++)target[offset+i]=value.charCodeAt(i);
}

// Compile a reframed-item-v1 (.toy.json / .clo.json / .toy.zip / .clo.zip) back into a Petz 5 or Petz 4 PE32 DLL.
export function compileReframedItemToPe(reframedBytes,templatePeBytes,{target='petz5',filename=null}={}){
 check(target==='petz5'||target==='petz4','file','Target must be petz5 or petz4.');
 const parsed=inspectReframedItem(filename??'item',reframedBytes,false);
 const {info,rows}=parsed;
 const templateModule=readItemModule(templatePeBytes);
 const code=templateModule.sections.filter(s=>s.name==='.text');
 check(code.length===1,'program','Invalid item template PE module.');
 const codeSize=Math.min(code[0].virtualSize,code[0].rawSize);
 const codeSha=customBreedSha256(templatePeBytes.subarray(code[0].offset,code[0].offset+codeSize));
 const evidence=NATIVE_ITEM_CODE_EVIDENCE.find(row=>row.sha256===codeSha&&same(row.templateId,info.templateId));
 check(evidence,'program','Supplied PE template does not match '+info.templateId+'.');
 if(target==='petz4')check(Boolean(evidence.petz4||evidence.shared),'program','Supply a Petz 4 template module for Petz 4 export.');
 const templateUsesFlh=templateModule.resources.some(r=>r.type==='FLH')&&!templateModule.resources.some(r=>r.type==='SPR');
 const prepared=prepareReframedItemResources(info.name,reframedBytes,()=>templateModule.resources.map(r=>({
  type:r.type,name:r.name,language:r.language,bytes:templatePeBytes.subarray(r.offset,r.offset+r.size),
 })),{stored:false});
 const editsByKey=new Map();
 for(const edit of prepared.resources)editsByKey.set(edit.type+':'+edit.name.toUpperCase(),edit);
 for(const [key,row] of rows){
  if(!editsByKey.has(key)&&(row.type==='SPR'||row.type==='BMP'||row.type==='LNZ'||row.type==='CLZ')){
   editsByKey.set(key,row);
  }
 }
 const entries=[],handled=new Set();
 const stem=info.name.slice(0,-4);
 for(const res of templateModule.resources){
  const key=res.type+':'+res.name.toUpperCase();
  const kind=/^\d+$/.test(res.type)?Number(res.type):res.type;
  const name=/^\d+$/.test(res.name)?Number(res.name):res.name;
  const language=Number(res.language);
  const originalBytes=templatePeBytes.subarray(res.offset,res.offset+res.size);
  if(key==='6:63'){
   const strings=identityStrings(originalBytes);
   strings.set(1001,stem);
   if(parsed.sourceKey)strings.set(1002,parsed.sourceKey);
   entries.push({kind:6,name:63,language,bytes:encodeIdentityStringsBlock(strings)});
   handled.add(key);
   continue;
  }
  if(key==='10:1003'){
   const next=new Uint8Array(originalBytes),view=new DataView(next.buffer);
   const count=view.getInt32(0,true);
   if(parsed.sourceKey)writeAsciiField(next,4,32,'Sprite_'+parsed.sourceKey);
   view.setInt32(68,info.id,true);
   view.setInt32(72,info.flags,true);
   if(count>=2&&parsed.childKey)writeAsciiField(next,76,32,'Sprite_'+parsed.childKey);
   entries.push({kind:10,name:1003,language,bytes:next});
   handled.add(key);
   continue;
  }
  if(templateUsesFlh&&(res.type==='FLH'||res.type==='FLM')){
   const sprEdit=editsByKey.get('SPR:'+res.name.toUpperCase());
   if(sprEdit){
    const converted=spriteToFilmstrip(sprEdit.bytes);
    entries.push({kind:res.type,name,language,bytes:res.type==='FLH'?converted.flh:converted.flm});
    handled.add('SPR:'+res.name.toUpperCase());
    continue;
   }
  }
  const edit=editsByKey.get(key);
  if(edit){
   const payload=target==='petz4'&&res.type==='CLZ'?downgradePantsForPetz4(edit.bytes):edit.bytes;
   entries.push({kind,name,language,bytes:payload});
   handled.add(key);
  }else{
   entries.push({kind,name,language,bytes:originalBytes});
  }
 }
 for(const [key,edit] of editsByKey){
  if(handled.has(key))continue;
  if(edit.type==='BMP'&&(info.kind==='clothes'||info.kind==='toy')||edit.type==='LNZ'&&info.kind==='toy'){
   entries.push({
    kind:edit.type,
    name:/^\d+$/.test(edit.name)?Number(edit.name):edit.name,
    language:Number(edit.language??1033),
    bytes:edit.bytes,
   });
  }
 }
 return replaceModuleResourceTree(templatePeBytes,entries);
}

function linesFromTextBytes(bytes){
 const text=latin1Decoder.decode(bytes).replace(/\r\n/g,'\n').replace(/\r/g,'\n');
 const lines=text.endsWith('\n')?text.slice(0,-1).split('\n'):text.split('\n');
 return lines;
}

// Convert a verified PE32 .toy / .clo (or prepared item delta) into reframed-item-v1 JSON or flat ZIP bytes.
export function serializeReframedItem({
 info,
 resources=[],
 sourceKey,
 childKey,
 adjectives,
 palettes,
 zip=null,
}){
 const stem=info.name.slice(0,-4);
 const hasBinary=resources.some(r=>r.type==='BMP'||r.type==='SPR');
 const useZip=zip===null?hasBinary:Boolean(zip);
 const doc={
  format:REFRAMED_ITEM_FORMAT,
  kind:info.kind,
  template:info.templateId,
  name:stem,
  id:info.id,
  ...(info.flags!==undefined?{flags:info.flags}:{}),
  ...(sourceKey&&sourceKey!==info.key?{sourceKey}:{}),
  ...(childKey?{childKey}:{}),
  ...(info.sprayEffect?{sprayEffect:info.sprayEffect}:{}),
  ...(info.behavior?{behavior:info.behavior}:{}),
  ...(adjectives??info.adjectives?{adjectives:checkedItemAdjectives(info.kind,adjectives??info.adjectives)}:{}),
  ...(palettes??info.palettes?{palettes:checkedPalettes(palettes??info.palettes)}:{}),
 };
 if(useZip){
  const languages={};
  const zipEntries=[];
  for(const row of resources){
   const key=row.type+':'+row.name.toUpperCase();
   const lang=normalizeLanguage(row.language);
   if(lang!=='1033')languages[key]=Number(lang);
   const folder=row.type==='LNZ'?'lnz':row.type==='CLZ'?'clz':row.type==='BMP'?'bitmaps':'sprites';
   const ext=row.type==='LNZ'?'.lnz':row.type==='CLZ'?'.clz':row.type==='BMP'?'.bmp':'.spr';
   zipEntries.push({path:`${folder}/${row.name}${ext}`,bytes:row.bytes});
  }
  if(Object.keys(languages).length)doc.languages=languages;
  const manifestBytes=encoder.encode(JSON.stringify(doc,null,2)+'\n');
  return writeReframedZip([{path:REFRAMED_ITEM_MANIFEST,bytes:manifestBytes},...zipEntries]);
 }
 const lnz={},clz={},bitmaps={},sprites={};
 for(const row of resources){
  const lang=normalizeLanguage(row.language);
  if(row.type==='LNZ'||row.type==='CLZ'){
   const lines=linesFromTextBytes(row.bytes);
   (row.type==='LNZ'?lnz:clz)[row.name]=lang==='1033'?lines:{language:Number(lang),lines};
  }else if(row.type==='BMP'||row.type==='SPR'){
   const b64=encodeBase64(row.bytes);
   (row.type==='BMP'?bitmaps:sprites)[row.name]=lang==='1033'?b64:{language:Number(lang),base64:b64};
  }
 }
 if(Object.keys(lnz).length)doc.lnz=lnz;
 if(Object.keys(clz).length)doc.clz=clz;
 if(Object.keys(bitmaps).length)doc.bitmaps=bitmaps;
 if(Object.keys(sprites).length)doc.sprites=sprites;
 return encoder.encode(JSON.stringify(doc,null,2)+'\n');
}
