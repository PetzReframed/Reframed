// Pack content named by effective native options, including room checkpoints.
import {createBrowserOptionCheckpoint} from './browser-option-checkpoint.js';
import {editorPlaysceneFileName,EditorPlaysceneError} from './browser-playscene-file.js';

const RETAIL_KEY=':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00';
function parse(raw){try{return JSON.parse(raw);}catch{return null;}}
function optionString(bytes,limit){
 if(!Array.isArray(bytes)||bytes.length>limit||bytes.some(b=>!Number.isInteger(b)||b<0||b>255))return null;
 return String.fromCharCode(...bytes).split('\0',1)[0];
}
function packSkin(record){
 const row=record?.version===1&&Array.isArray(record.values)?record.values.find(v=>v?.name==='CASE SKINNAME'):null;
 const path=optionString(row?.bytes,260);
 const match=path&&/^(?:c:\\petz)?\\skinz\\(mod_[0-9a-f]{64}\.bmp)$/i.exec(path);
 return match?'C:\\Petz\\Skinz\\'+match[1].toLowerCase():null;
}
export function selectedSavedModSkin(effective,namespace){
 return packSkin(parse(effective.getItem(namespace+RETAIL_KEY)));
}
function savedRoomReferences(record,found){
 if(record?.version!==1||!Array.isArray(record.values))return;
 for(const row of record.values){
  if(typeof row?.name!=='string'||!Array.isArray(row.bytes))continue;
  let room;
  if(row.name==="OBERON'S AREA"&&row.type===1)room=optionString(row.bytes,256);
  else{
   const host=/^HOST (.+)'S (LISTSIZE|ALPOINFO|REFRAMED TREE STATE V1(?: SIZE)?)$/.exec(row.name);
   if(!host)continue;
   const size=host[2]==='LISTSIZE'||host[2]==='REFRAMED TREE STATE V1 SIZE';
   // Positive sizes protect saved toys even when their data is in a separate .lkv.
   // Preserve a surviving payload as well if the companion size row is missing.
   if(size){
    if(row.type!==3||row.bytes.length!==4||!row.bytes.some(Boolean))continue;
   }else if(![1,3].includes(row.type)||!row.bytes.length)continue;
   room=host[1];
  }
  if(!room)continue;
  try{
   const name=editorPlaysceneFileName(room+'.env');
   found.add(('C:\\Petz\\Resource\\Area\\'+name).toLowerCase());
  }catch(error){if(!(error instanceof EditorPlaysceneError))throw error;}
 }
}
export function savedModReferences(storage,namespace){
 const found=new Set();
 if(!storage)return found;
 const checkpoint=createBrowserOptionCheckpoint({storage,namespace});
 const mounted=/[a-z]:\\[\x20-\x7e]*?\\mod_[0-9a-f]{64}\.(?:bmp|wav)/gi;
 function scan(bytes){
  if(!Array.isArray(bytes)||bytes.length>4096||bytes.some(b=>!Number.isInteger(b)||b<0||b>255))return;
  for(const m of String.fromCharCode(...bytes).matchAll(mounted))found.add(m[0].toLowerCase());
 }
 for(const [key,raw] of checkpoint.entries()){
  // A long file cannot contain one of the bounded option values scanned here.
  if(key.startsWith(namespace+'-files:')&&raw.length>4*4096+1)continue;
  const record=parse(raw);
  if(key===namespace+RETAIL_KEY){
   savedRoomReferences(record,found);
   const skin=packSkin(record);
   if(skin)found.add(skin.toLowerCase());
  }
  if(Array.isArray(record))scan(record);
  else if(Array.isArray(record?.values))for(const row of record.values)scan(row?.bytes);
 }
 return found;
}
