// The editor chooses resource offsets from the installed templates or verified
// original files. Only recognized appearance resources are editable.
import {identityStrings,inspectCustomBreedFile,matchBreedProgram,readBreedModule,readItemModule} from '../../web/petz/custom-breed-file.js';
import {inspectBreedLayoutForModule,replaceBreedLnz,replaceModuleLabels,replaceModuleResourceTree} from '../../web/petz/breed-file.js';
import {breedAppearanceSchema,checkBreedAppearance,editBreedAppearance,inspectBreedAppearance} from './editor-breed-appearance.js';
import {linkedTextures} from './editor-pet-appearance.js';
import {canonicalizeLegacyStrip,editFilmstrip,editLegacyFilmstrips,filmstripTools,inspectFilmstrip,renderFilmstrip,replayFilmstrips,remapFilmstrips} from './editor-filmstrip.js';
import {importLegacyTemplate,legacyOriginal,legacyTemplates,legacyTemplateEdit,standaloneLegacyItem,verifyLegacyTemplate} from './editor-legacy.js';
import {editToySprite,inspectToySprite,validateToySprite} from './editor-sprites.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {nativeDefinitionColor} from '../../web/petz/color-state.js';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {checkLocalFile,localFileName,LOCAL_FILE_KINDS} from '../../web/petz/browser-local-files-types.js';
import {paletteFileName,readPaletteFile} from '../../web/shared/browser-palette-file.js';
import {browserPngToRgba} from '../../web/shared/browser-picture-png.js';
import {replaceBreedPicture,rgb,makePalette,inspectPalette,makeTexture,inspectTexture,textureData,bitmapDetails,extractBitmap,replayBitmap,replaceBitmap} from './editor-bitmaps.js';
import {checkedItemAdjectives,inspectItemFile} from '../../web/petz/browser-item-file.js';
import {NATIVE_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';
import {NATIVE_LEGACY_TOY_LOAD_INFO,legacyToyChildren,validNativeItemId} from '../../web/petz/native-legacy-toy-load-info.js';
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';

const breedKinds=['cat','dog','pig','bunny'];
const spriteKinds=['toy','clothes'];
const modules=[...breedKinds,...spriteKinds];
const kinds=[...modules,'palette','texture'];
const extOf=kind=>LOCAL_FILE_KINDS[kind]?.extension??'.'+kind;
const stemOf=name=>name.slice(0,name.lastIndexOf('.'));
const stockItems=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>!row.petz4);
const stockItemIds=new Set([
 ...stockItems.flatMap(row=>[row.id,...(row.variantIds??[])]),
 ...NATIVE_LEGACY_TOY_LOAD_INFO.flatMap(row=>row.records.flatMap(record=>[record.id,record.originalId]))
]);
const stockItemContainers=new Set([
 ...stockItems.map(row=>row.templateId.toLowerCase()),
 ...NATIVE_LEGACY_TOY_LOAD_INFO.map(row=>row.container.toLowerCase())
]);
const stockBreedIds=new Set(NATIVE_BREED_CODE_EVIDENCE.map(row=>row.id));
const stockBreedStems=new Set([
 ...NATIVE_BREED_CODE_EVIDENCE.map(row=>row.name.slice(0,-4).toLowerCase()),
 ...PETZ_HOSTED_SPECIES.map(row=>row.breed.toLowerCase())
]);
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const slice=(bytes,row)=>bytes.subarray(row.offset,row.offset+row.size);
function requireValue(ok,message){if(!ok)throw Error(message);}
function integer(value,min,max){
 requireValue(Number.isInteger(value)&&value>=min&&value<=max,'Expected an integer from '+min+' to '+max+'.');
 return value;
}
const fileName=(stem,kind)=>{
 requireValue(typeof stem==='string'&&/^[a-z0-9][a-z0-9 _-]{0,62}$/i.test(stem)&&stem.trim()===stem,'Use a short file stem without a path or extension.');
 const result=localFileName(stem+extOf(kind),kind);
 if(kind==='clothes')requireValue(result.length<=38,'Use at most 34 characters for the clothing name.');
 return result;
};

export function standaloneItemTemplate(kind,id,petz4=false){
 if(!spriteKinds.includes(kind))return true;
 if(petz4)return standaloneLegacyItem(kind,id);
 const row=stockItems.find(item=>item.templateId===id);
 if(!row)return true;
 return Boolean((row.flags&2)&&(kind==='toy'&&legacyToyChildren.has(id)||!row.variantIds?.length));
}

function randomUnusedId(min,max,taken){
 const span=max-min+1,buf=new Uint32Array(1);
 for(let attempt=0;attempt<256;attempt++){
  crypto.getRandomValues(buf);
  const id=min+(buf[0]%span);
  if(!taken(id))return id;
 }
 for(let id=min;id<=max;id++)if(!taken(id))return id;
 throw Error('No unused ID is available.');
}

function autoName(kind,baseStem,taken){
 const limit=kind==='clothes'?34:63;
 const cleanBase=baseStem.replace(/[^a-z0-9 _-]+/gi,' ').replace(/\s+/g,' ').trim()||'Item';
 for(let n=1;n<1000;n++){
  const suffix=n===1?' Custom':' Custom '+n;
  const stem=(cleanBase.slice(0,limit-suffix.length).trimEnd()||'Item')+suffix;
  const candidate=fileName(stem,kind);
  if(!taken(candidate))return candidate;
 }
 throw Error('Could not choose an unused name. Supply a distinct name.');
}

// Only appearance fields are writable. Ball references, scripts, sounds,
// and variation control flow stay fixed. Only staged texture names can be linked.
const columns={
 'texture list':{mode:1},
 'ballz info':{color:0,outline:1,size:5,texture:7},
 'add ball':{x:1,y:2,z:3,color:4,outline:5,size:10,texture:13},
 'paint ballz':{color:5,outline:6,texture:10},
 'color info override':{color:1},
 'linez':{color:3,leftColor:4,rightColor:5},
 'move':{x:1,y:2,z:3},
 'default scales':{scale:0},
 '256 eyelid color':{color:0},
 'flat clothing':{color:1,outline:2,size:5,texture:7},
 'add clothing':{x:1,y:2,z:3,color:4,outline:5,size:9,texture:10},
};
// LNZ and CLZ readers translate four reserved color codes at load time.
// Expose palette indices while keeping the original spelling of untouched rows.
const isColor=field=>field==='outline'||field.toLowerCase().endsWith('color');
function definition(bytes,type){
 const text=decodeLnzText(bytes),sections=new Map();
 // A breed uses one texture vector. CLZ starts a new vector with
 // each clothing category. Never assign indices across conditional lists.
 let section='',part=0,group=type==='LNZ'?{count:0}:null;
 for(const line of text.matchAll(/[^\r\n]+/g)){
  const content=line[0].split(/;|\/\//,1)[0],trimmed=content.trim();
  if(!trimmed)continue;
  const heading=/^\[([^\]]+)\]/.exec(trimmed);
  if(heading){
   section=heading[1].trim().toLowerCase();part=0;
   if(type==='CLZ')group=null;
   else if(section==='texture list'&&group.count)group.conditional=true;
   continue;
  }
  if(!Object.hasOwn(columns,section))continue;
  if(group&&(section==='texture list'||type==='CLZ'&&!part)){
   if(trimmed[0]==='#')group.conditional=true;
   const row=/^\s*(?:[^\s]*[\\/])?([a-z0-9_-]+\.bmp)([ \t]+)([-+]?\d+)(?=\s|$)/i.exec(content);
   if(row){
    const start=line.index+row[0].length-row[1].length-row[2].length-row[3].length;
    const token={start,length:line.index+row[0].length-start,value:Number(row[3]),file:row[1],index:group.count++};
    if(!sections.has('texture list'))sections.set('texture list',[]);
    sections.get('texture list').push({mode:token});
    continue;
   }
   if(!/^end$/i.test(trimmed))group.conditional=true;
  }
  if(trimmed[0]==='#'||section==='texture list')continue;
  let table=section;
  if(type==='CLZ'){
   if(/^end$/i.test(trimmed)){part++;continue;}
   if(/^[a-z]/i.test(trimmed)){part=0;group={count:0};continue;}
   // Flat clothing stores paint and then lines after the parts. Added
   // clothing skips paint and ends with ball remaps, never palette entries.
   if(section==='flat clothing'&&part===2)table='paint ballz';
   else if(section==='flat clothing'&&part===3||section==='add clothing'&&part===2)table='linez';
   else if(part!==1)continue;
  }
  const prefix=content.match(/^[\t ,\d.+-]+/)?.[0]??'';
  const tokens=[...prefix.matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)];
  if(!tokens.length||type==='CLZ'&&tokens.length<8)continue;
  if(!sections.has(table))sections.set(table,[]);
  const fields={};
  for(const [field,index] of Object.entries(columns[table])){
   const token=tokens[index];
   if(!token||!Number.isInteger(Number(token[0])))continue;
   const raw=Number(token[0]),color=isColor(field);
   fields[field]={value:color?nativeDefinitionColor(raw):raw,color,start:line.index+token.index,length:token[0].length};
   if(field==='texture')fields[field].group=group;
  }
  sections.get(table).push(fields);
 }
 for(const entries of sections.values())for(const fields of entries){
  const group=fields.texture?.group;
  if(!group?.count||group.conditional)delete fields.texture;
 }
 return {text,sections};
}
function editDefinition(source,resource,colors,changes,fixed,bindings=[]){
 const {text,sections}=definition(source,resource.type),edits=new Map(),links=new Map();
 for(const rows of sections.values())for(const fields of rows)for(const token of Object.values(fields)){
  if(token.color&&colors.has(token.value))edits.set(token,colors.get(token.value));
 }
 for(const {section,row,field,value} of changes){
  const token=sections.get(section)?.[integer(row,0,4095)]?.[field];
  requireValue(token&&Object.hasOwn(token,'start'),'Unknown editable field. Use inspect_asset to list rows.');
  const limits=field==='texture'?[-1,Math.min(255,token.group.count-1)]:field==='scale'?[30,200]:field==='size'?(section.startsWith('add ')?[1,200]:[-40,100]):
   ['x','y','z'].includes(field)?[-250,250]:[0,255];
  edits.set(token,integer(value,...limits));
 }
 for(const {row,file,mode} of bindings){
  const token=sections.get('texture list')?.[integer(row,0,4095)]?.mode;
  requireValue(token&&!edits.has(token)&&!links.has(token),'Choose each texture list row once.');
  requireValue(typeof file==='string'&&/^[a-z0-9_-]{1,96}\.bmp$/i.test(file),'Use a simple BMP filename without spaces.');
  links.set(token,file);
  edits.set(token,integer(mode,0,149));
 }
 const chunks=[];let at=0;
 for(const [token,value] of [...edits].sort(([a],[b])=>a.start-b.start)){
  const file=links.get(token)??token.file;
  if(value===token.value&&file===token.file)continue;
  if(file)requireValue(value===0||value===1||value>=10&&value<150,'Texture modes are 0, 1 or 10 to 149.');
  requireValue(!token.color||nativeDefinitionColor(value)===value,'This palette index is reserved in definition colors.');
  const next=file?file+' '+String(value).padStart(token.length-file.length-1,' '):String(value).padStart(token.length,' ');
  if(file&&fixed)requireValue(next.length<=token.length,'Use a shorter texture filename or mode for this template slot.');
  let start=token.start;
  if(fixed&&next.length>token.length){
   start-=next.length-token.length;
   requireValue(start>at&&/^[ \t]+$/.test(text.slice(start,token.start))&&/[\s,]/.test(text[start-1]),'This number is too wide for the template row.');
  }
  chunks.push(text.slice(at,start),next);at=token.start+token.length;
 }
 if(!chunks.length)return null;
 chunks.push(text.slice(at));
 return encodeLnzText(chunks.join(''));
}

// A native SPR has one run stream per frame. Change literal palette indices
// only, leaving the animation, transparent runs and collision bounds intact.
function sprite(bytes,{colors,copyFrom,frame,original,trueColor=false}={}){
 const d=view(bytes),word=offset=>d.getUint32(offset,true);
 const count=integer(word(0),1,256),base=4+count*4;
 let preview=null,pixels=0,frames=0;
 const used=new Set(),changed=new Set();
 for(let i=0;i<count;i++){
  const at=base+word(4+4*i),limit=i+1===count?bytes.length:base+word(8+4*i);
  const header=at+1+(bytes[at]?bytes[at]+1:0);
  requireValue(limit<=bytes.length&&header+8<=limit,'Invalid sprite directory.');
  if(trueColor&&word(header)===32){
   const total=integer(word(header+4),1,1024);
   if(frame>=frames&&frame<frames+total){
    const sequence=String.fromCharCode(...bytes.subarray(at+1,header-1));
    preview=inspectToySprite(bytes,{sequence,frame:frame-frames},null,true);
   }
   frames+=total;
   continue;
  }
  if(word(header)!==8)continue;
  const total=integer(word(header+4),1,1024),records=header+8,payload=records+total*24+4;
  requireValue(payload+word(payload-4)===limit,'Invalid sprite sequence size.');
  let next=payload;
  for(let j=0;j<total;j++){
   const record=records+j*24,width=d.getUint16(record+10,true),height=d.getUint16(record+8,true);
   const encoding=word(record+20);
   if(encoding===5&&!width&&!height)continue;
   if(encoding!==1)break;
   const start=payload+word(record+12),end=start+word(start);
   pixels+=width*height;
   requireValue(start===next&&end<=limit&&width&&height&&width<=1024&&height<=1024&&pixels<=8*1024*1024,'Invalid sprite frame.');
   const indices=frame===frames?new Int16Array(width*height).fill(-1):null;
   let written=0,visible=false;
   for(let pos=start+4;pos<end;){
    const command=bytes[pos++],run=command&127||128;
    requireValue(written+run<=width*height&&written%width+run<=width,'Invalid sprite run.');
    if(!(command&128)){
     requireValue(pos+run<=end,'Invalid sprite pixels.');
     visible=true;
     for(let n=0;n<run;n++,pos++){
      const color=bytes[pos];used.add(color);
      if(colors?.has(color))bytes[pos]=colors.get(color);
      if(copyFrom)bytes[pos]=copyFrom[pos];
      if(original&&original[pos]!==color)changed.add(color);
      if(indices)indices[written+n]=bytes[pos];
     }
    }
    written+=run;
   }
   requireValue(written===width*height,'Incomplete sprite frame.');
   if(visible){
    if(indices)preview={width,height,indices};
    frames++;
   }
   next=end;
  }
 }
 return {preview,frames,colors:[...used],changed};
}

function moduleRows({bytes,kind,petz4=false,previewOnly=false}){
 const module=spriteKinds.includes(kind)?readItemModule(bytes):readBreedModule(bytes);
 if(['cat','dog','pig','bunny'].includes(kind)){
  const {parent,petz4:legacy}=matchBreedProgram(module,bytes);
  requireValue(legacy===petz4,'Choose a breed module from the selected game.');
  requireValue(kind==='bunny'?parent.name==='Bunny.cat':kind==='pig'?parent.name==='Pig.dog':
   !(parent.flags&8)&&parent.name.toLowerCase().endsWith('.'+kind),'Wrong breed template.');
 }
 const rows=module.resources.filter(row=>['LNZ','CLZ','SPR','BMP'].includes(row.type)||row.type==='6'&&row.name==='63'||row.type==='10'&&row.name==='1003');
 let total=0;
 for(const row of rows){
  total+=row.size;
  requireValue(total<=bytes.length&&module.sections.some(section=>!(section.flags&0x20000000)&&(!petz4||previewOnly||section.name==='.rsrc')&&
   section.offset<=row.offset&&row.offset+row.size<=section.offset+section.rawSize),'Invalid resource range.');
 }
 return rows;
}

function breedResource(bytes,rows,type,key){
 const row=rows.find(r=>r.type===type&&r.name===key);
 requireValue(row,'Missing breed identity.');
 return slice(bytes,row);
}

// The Adoption Center finds the picture by the default pet name (1000).
// The filename follows 1001 even when a separate label (1004) is present.
function breedStrings(bytes,rows){
 return identityStrings(breedResource(bytes,rows,'6','63'));
}
function breedPortrait(rows,strings){
 return bitmapResource(rows,strings.get(1000).toUpperCase());
}
function breedDetails(bytes,rows){
 const strings=breedStrings(bytes,rows),breedName=strings.get(1001);
 const breedId=view(breedResource(bytes,rows,'10','1003')).getInt32(68,true);
 const row=breedPortrait(rows,strings),resource=row.name;
 const {width,height}=bitmapDetails(slice(bytes,row));
 return {breedName,breedId,breedDisplayName:strings.get(1004)??breedName,breedPicture:{resource,width,height}};
}

function newBreed(bytes,rows,name,id,label){
 const block=breedResource(bytes,rows,'6','63'),record=breedResource(bytes,rows,'10','1003'),strings=view(block);
 const replacement=new Uint8Array(block.length+(name.length+label.length)*2),d=view(replacement);
 let from=0,to=0;
 for(let i=0;i<16;i++){
  const length=strings.getUint16(from,true),end=from+2+length*2;
  const value=i===9?name:i===12&&(length||label!==name)?label:undefined;
  requireValue(end<=block.length,'Invalid breed label block.');
  if(value!==undefined){
   d.setUint16(to,value.length,true);to+=2;
   for(const c of value){d.setUint16(to,c.charCodeAt(0),true);to+=2;}
  }else{replacement.set(block.subarray(from,end),to);to+=end-from;}
  from=end;
 }
 requireValue(record.length===76,'Missing breed ID.');
 view(record).setInt32(68,integer(id,1,32767),true);
 if(to>block.length)return replacement.slice(0,to);
 block.set(replacement.subarray(0,block.length));
}

function bitmapResource(rows,name){
 const found=rows.filter(row=>row.type==='BMP'&&row.name===name);
 requireValue(found.length===1,'Choose a unique bitmap resource.');
 return found[0];
}

function itemIdentityRows(rows){
 const block=rows.find(r=>r.type==='6'&&r.name==='63');
 const record=rows.find(r=>r.type==='10'&&r.name==='1003');
 return block&&record?{block,record}:null;
}
export function itemDetails(bytes,rows){
 const pair=itemIdentityRows(rows??moduleRows({kind:'toy',bytes}));
 if(!pair||pair.record.size<76)return null;
 let strings;
 try{strings=identityStrings(slice(bytes,pair.block));}catch{return null;}
 const itemName=strings.get(1001);
 const itemId=view(slice(bytes,pair.record)).getInt32(68,true);
 return itemName?{itemName,itemId}:null;
}
function buildItemLabels(bytes,rows,stem,resourceKey){
 const row=rows.find(r=>r.type==='6'&&r.name==='63');
 requireValue(row,'Missing item label block.');
 const block=slice(bytes,row),strings=view(block);
 const replacement=new Uint8Array(block.length+(stem.length*3+(resourceKey?.length??0))*2),d=view(replacement);
 let from=0,to=0;
 for(let i=0;i<16;i++){
  const length=strings.getUint16(from,true),end=from+2+length*2;
  requireValue(end<=block.length,'Invalid item label block.');
  const value=i===8||i===9||i===12&&length?stem:i===10&&resourceKey!==undefined?resourceKey:undefined;
  if(value!==undefined){
   d.setUint16(to,value.length,true);to+=2;
   for(const c of value){d.setUint16(to,c.charCodeAt(0),true);to+=2;}
  }else{replacement.set(block.subarray(from,end),to);to+=end-from;}
  from=end;
 }
 return {block,bytes:replacement.slice(0,to)};
}
function legacyItemKey(kind,stem,id){
 const clean=stem.replace(/[^A-Za-z0-9]+/g,'')||(kind==='clothes'?'Item':'Toy');
 return (kind==='clothes'?'Clot_'+clean.slice(0,13):clean.slice(0,18))+'_'+id;
}
function buildLegacyItemRecord(origRecordBytes,newKey,id){
 requireValue(origRecordBytes.length>=76&&(origRecordBytes.length-4)%72===0,'Missing item ID.');
 const record=new Uint8Array(origRecordBytes),d=view(record);
 const spriteName='Sprite_'+newKey;
 requireValue(spriteName.length<=31,'Item sprite key is too long.');
 record.fill(0,4,36);
 for(let i=0;i<spriteName.length;i++)record[4+i]=spriteName.charCodeAt(i);
 d.setInt32(68,id,true);
 d.setInt32(72,d.getInt32(72,true)|2,true);
 return record;
}
function applyItemIdentity(clean,rows,stem,id){
 const {block,bytes:labels}=buildItemLabels(clean,rows,stem);
 const out=labels.length>block.length?replaceModuleLabels(clean,labels):clean;
 if(labels.length<=block.length){
  block.fill(0);
  block.set(labels);
 }
 const recordRow=rows.find(r=>r.type==='10'&&r.name==='1003');
 requireValue(recordRow&&recordRow.size>=76,'Missing item ID.');
 view(slice(out,recordRow)).setInt32(68,id,true);
 return out;
}
function resolveItemIdentity(context,kind,original,input,{itemName,itemId}={}){
 const origRows=moduleRows(original),origInfo=itemDetails(original.bytes,origRows);
 requireValue(origInfo,'Missing item identity.');
 const curInfo=input===original?origInfo:itemDetails(input.bytes,moduleRows(input));
 const directory=kind==='toy'?'toyz/':'clothes/';
 const isStockName=candidate=>{
  const lower=candidate.toLowerCase();
  return lower===original.name.toLowerCase()||lower===(origInfo.itemName+extOf(kind)).toLowerCase()||
   stockItemContainers.has(directory+lower);
 };
 const isStockId=candidate=>candidate===origInfo.itemId||stockItemIds.has(candidate);
 const used=context.usedIdentities?.(kind,input===original?undefined:input.assetId)??{names:new Set(),ids:new Set()};
 let name;
 if(itemName!==undefined){
  name=fileName(itemName,kind);
  requireValue(!isStockName(name),'Choose a new itemName that does not match a built-in game item.');
 }else if(input!==original&&curInfo&&!isStockName(input.name)){
  name=input.name;
 }else{
  name=autoName(kind,stemOf(original.name),candidate=>isStockName(candidate)||used.names.has(candidate.toLowerCase()));
 }
 let id;
 if(itemId!==undefined){
  requireValue(validNativeItemId(kind,itemId),kind==='toy'
   ?'Choose an itemId from 1 to 14999 or 32768 to 65534.'
   :'Choose an itemId from 15000 to 32767.');
  requireValue(!isStockId(itemId),'Choose an unused itemId that does not belong to a built-in game item.');
  id=itemId;
 }else if(input!==original&&curInfo&&validNativeItemId(kind,curInfo.itemId)&&!isStockId(curInfo.itemId)){
  id=curInfo.itemId;
 }else{
  const [min,max]=kind==='toy'?[2000,9999]:[17000,32767];
  id=randomUnusedId(min,max,candidate=>isStockId(candidate)||used.ids.has(candidate));
 }
 return {name,stem:stemOf(name),id};
}
function rebuildItem(original,input,editedBytes,args,context){
 const {kind}=original;
 requireValue(standaloneItemTemplate(kind,original.templateId),'This template cannot be made into a separate item. Choose one from list_asset_templates.');
 const {name,stem,id}=resolveItemIdentity(context,kind,original,input,args);
 const origRows=moduleRows(original);
 const clean=applyItemIdentity(new Uint8Array(original.bytes),origRows,stem,id);
 const editedResources=readItemModule(editedBytes).resources;
 for(const row of readItemModule(original.bytes).resources){
  if(!['SPR','BMP','LNZ','CLZ','FLM'].includes(row.type))continue;
  const current=editedResources.find(item=>item.type===row.type&&item.name===row.name&&item.language===row.language);
  requireValue(current&&current.size===row.size,'Missing item resource '+row.name+'.');
  clean.set(slice(editedBytes,current),row.offset);
 }
 return {name,bytes:clean};
}
function rebuildLegacyItem(original,input,{stripsMap,editedBytes},args,context){
 const {kind}=original;
 requireValue(standaloneItemTemplate(kind,original.templateId,true),'This template cannot be made into a separate item. Choose one from list_asset_templates.');
 const {name,stem,id}=resolveItemIdentity(context,kind,original,input,args);
 const newKey=legacyItemKey(kind,stem,id),newKeyUpper=newKey.toUpperCase();
 const origRows=moduleRows(original),origPair=itemIdentityRows(origRows);
 requireValue(origPair,'Missing item identity.');
 const origKey=identityStrings(slice(original.bytes,origPair.block)).get(1002);
 requireValue(origKey,'Missing item sprite key.');
 const origKeyUpper=origKey.toUpperCase();
 const inputPair=itemIdentityRows(moduleRows(input));
 const curKeyUpper=(inputPair&&identityStrings(slice(input.bytes,inputPair.block)).get(1002)||origKey).toUpperCase();
 const sourceBytes=editedBytes??input.bytes;
 const candResources=readItemModule(sourceBytes).resources;
 const findCandidate=(type,origUpper,langStr)=>{
  const names=[origUpper];
  if((type==='FLH'||type==='FLM'||type==='CLZ')&&origUpper===origKeyUpper)names.unshift(curKeyUpper);
  else if((type==='FLH'||type==='FLM')&&origUpper===origKeyUpper+'_AWAY')names.unshift(curKeyUpper+'_AWAY');
  for(const targetName of names){
   const found=candResources.find(r=>r.type===type&&r.name.toUpperCase()===targetName&&r.language===langStr);
   if(found)return found;
  }
  return null;
 };
 const origLayout=inspectBreedLayoutForModule(original.bytes).inspection.resources;
 const canonicalStrips=new Map();
 function resolveStrip(origUpper,lang){
  const key=origUpper+':'+lang;
  if(canonicalStrips.has(key))return canonicalStrips.get(key);
  if(stripsMap){
   const edited=stripsMap.get(origUpper);
   requireValue(edited,'Missing Petz 4 filmstrip '+origUpper+'.');
   canonicalStrips.set(key,edited);
   return edited;
  }
  const origFlhRow=origLayout.find(r=>r.kind==='FLH'&&typeof r.name==='string'&&r.name.toUpperCase()===origUpper&&r.language===lang);
  const origFlmRow=origLayout.find(r=>r.kind==='FLM'&&typeof r.name==='string'&&r.name.toUpperCase()===origUpper&&r.language===lang);
  const candFlhRow=findCandidate('FLH',origUpper,String(lang));
  const candFlmRow=findCandidate('FLM',origUpper,String(lang));
  requireValue(origFlhRow&&origFlmRow&&candFlhRow&&candFlmRow,'Missing Petz 4 filmstrip '+origUpper+'.');
  const pair=canonicalizeLegacyStrip(
   original.bytes.subarray(origFlhRow.offset,origFlhRow.offset+origFlhRow.byteLength),
   original.bytes.subarray(origFlmRow.offset,origFlmRow.offset+origFlmRow.byteLength),
   slice(sourceBytes,candFlhRow),slice(sourceBytes,candFlmRow)
  );
  canonicalStrips.set(key,pair);
  return pair;
 }
 const entries=[];
 for(const res of origLayout){
  const origSlice=original.bytes.subarray(res.offset,res.offset+res.byteLength),langStr=String(res.language);
  if(res.kind===6&&res.name===63){
   entries.push({kind:6,name:63,language:res.language,codePage:res.codePage,bytes:buildItemLabels(original.bytes,origRows,stem,newKey).bytes});
   continue;
  }
  if(res.kind===10&&res.name===1003){
   entries.push({kind:10,name:1003,language:res.language,codePage:res.codePage,bytes:buildLegacyItemRecord(origSlice,newKey,id)});
   continue;
  }
  if((res.kind==='FLH'||res.kind==='FLM')&&typeof res.name==='string'){
   const upper=res.name.toUpperCase();
   const outName=upper===origKeyUpper?newKeyUpper:upper===origKeyUpper+'_AWAY'?newKeyUpper+'_AWAY':res.name;
   const pair=resolveStrip(upper,res.language);
   entries.push({kind:res.kind,name:outName,language:res.language,codePage:res.codePage,bytes:res.kind==='FLH'?pair.flh:pair.flm});
   continue;
  }
  if(res.kind==='BMP'&&typeof res.name==='string'){
   const candRow=findCandidate('BMP',res.name.toUpperCase(),langStr);
   requireValue(candRow,'Missing bitmap resource '+res.name+'.');
   const candBytes=slice(sourceBytes,candRow);
   if(!equal(origSlice,candBytes)){
    const copy=new Uint8Array(origSlice);
    replayBitmap(copy,candBytes);
    requireValue(equal(copy,candBytes),'Only supported bitmap pixels can change.');
   }
   entries.push({kind:'BMP',name:res.name,language:res.language,codePage:res.codePage,bytes:candBytes});
   continue;
  }
  if((res.kind==='CLZ'||res.kind==='LNZ')&&typeof res.name==='string'){
   const upper=res.name.toUpperCase(),expected=kind==='clothes'?'CLZ':'LNZ';
   const outName=res.kind==='CLZ'&&upper===origKeyUpper?newKeyUpper:res.name;
   const candRow=findCandidate(res.kind,upper,langStr);
   requireValue(candRow,'Missing definition resource '+res.name+'.');
   const candBytes=slice(sourceBytes,candRow);
   if(!equal(origSlice,candBytes)){
    requireValue(res.kind===expected&&candBytes.length===origSlice.length,'Keep the original Petz 4 definition layout.');
    const copy=new Uint8Array(origSlice),after=definition(candBytes,res.kind),changes=[];
    for(const [section,rows] of definition(copy,res.kind).sections){
     rows.forEach((fields,index)=>{
      for(const [field,token] of Object.entries(fields)){
       const next=after.sections.get(section)?.[index]?.[field];
       requireValue(!token.file||token.file===next?.file,'Keep the Petz 4 texture paths unchanged.');
       if(next?.value!==token.value)changes.push({section,row:index,field,value:next?.value});
      }
     });
    }
    const edited=editDefinition(copy,{type:res.kind},new Map(),changes,true,[]);
    if(edited)copy.set(edited);
    requireValue(equal(copy,candBytes),'Only supported appearance fields can change.');
   }
   entries.push({kind:res.kind,name:outName,language:res.language,codePage:res.codePage,bytes:candBytes});
   continue;
  }
  if(res.kind==='TXT'&&typeof res.name==='string'){
   entries.push({kind:'TXT',name:res.name,language:res.language,codePage:res.codePage,bytes:origSlice});
   const upper=res.name.toUpperCase();
   if(upper==='BEVENT_'+origKeyUpper&&newKeyUpper!==origKeyUpper)
    entries.push({kind:'TXT',name:'BEVENT_'+newKeyUpper,language:res.language,codePage:res.codePage,bytes:origSlice});
   if(upper==='SOUNDS_'+origKeyUpper&&newKeyUpper!==origKeyUpper)
    entries.push({kind:'TXT',name:'SOUNDS_'+newKeyUpper,language:res.language,codePage:res.codePage,bytes:origSlice});
   continue;
  }
  entries.push({kind:res.kind,name:res.name,language:res.language,codePage:res.codePage,bytes:origSlice});
 }
 const rebuiltBytes=replaceModuleResourceTree(original.bytes,entries);
 checkNewItemIdentity({kind,name,bytes:rebuiltBytes},original.bytes);
 const checked=inspectItemFile(name,rebuiltBytes,true);
 requireValue(checked.petz4&&checked.replaces===null&&checked.templateId===original.templateId,'Invalid standalone Petz 4 item.');
 return {name,bytes:rebuiltBytes};
}
export function verifyStandaloneLegacyItem(asset,originalBytes){
 const source=importLegacyTemplate(originalBytes,true);
 const info=checkNewItemIdentity(asset,originalBytes);
 const rebuilt=rebuildLegacyItem(source,asset,{editedBytes:asset.bytes},{itemName:info.itemName,itemId:info.itemId},{});
 requireValue(rebuilt.name===asset.name&&equal(rebuilt.bytes,asset.bytes),'The original Petz 4 template and all other resources must be intact.');
}
export function checkNewItemIdentity(asset,templateBytes){
 const {kind,name,bytes}=asset;
 requireValue(spriteKinds.includes(kind),'Choose a toy or clothing item.');
 const origInfo=itemDetails(templateBytes,moduleRows({kind,bytes:templateBytes}));
 const curInfo=itemDetails(bytes,moduleRows({kind,bytes}));
 requireValue(origInfo&&curInfo,'Missing item identity.');
 const directory=kind==='toy'?'toyz/':'clothes/';
 const lower=name.toLowerCase();
 requireValue(fileName(curInfo.itemName,kind)===name,'Item filename must match its internal name.');
 requireValue(lower!==(origInfo.itemName+extOf(kind)).toLowerCase()&&!stockItemContainers.has(directory+lower),
  'Built-in items cannot be replaced. Edit the draft with a new itemName and itemId.');
 requireValue(validNativeItemId(kind,curInfo.itemId)&&curInfo.itemId!==origInfo.itemId&&!stockItemIds.has(curInfo.itemId),
  'Built-in item IDs cannot be reused. Edit the draft with an unused itemId.');
 return curInfo;
}
export function ensureNewItemDraft(context,input,original,args={}){
 if(input.petz4){
  const baseBytes=legacyOriginal(input)??input.bytes;
  const base=importLegacyTemplate(baseBytes,true);
  requireValue(standaloneItemTemplate(input.kind,base.templateId,true),'This template cannot be made into a separate item. Choose one from list_asset_templates.');
  if(!equal(baseBytes,input.bytes))verifyStandaloneLegacyItem(input,baseBytes);
  const rebuilt=rebuildLegacyItem(base,input,{editedBytes:input.bytes},args,context);
  return legacyTemplateEdit(input,{...input,...rebuilt},verifyStandaloneLegacyItem);
 }
 requireValue(standaloneItemTemplate(input.kind,original.templateId),'This template cannot be made into a separate item. Choose one from list_asset_templates.');
 if(input!==original)changedResources(input,original.bytes);
 const {name,bytes}=rebuildItem(original,input,input.bytes,args,context);
 const result={...input,name,bytes,templateId:original.templateId};
 changedResources(result,original.bytes);
 return result;
}
function resolveBreedIdentity(context,kind,original,input,{breedName,breedId,breedDisplayName}={}){
 const origRows=moduleRows(original),origStrings=breedStrings(original.bytes,origRows);
 const origStem=origStrings.get(1001),origId=view(breedResource(original.bytes,origRows,'10','1003')).getInt32(68,true);
 const curRows=input===original?origRows:moduleRows(input);
 const curStrings=breedStrings(input.bytes,curRows);
 const curStem=curStrings.get(1001),curLabel=curStrings.get(1004)??curStem;
 const curId=view(breedResource(input.bytes,curRows,'10','1003')).getInt32(68,true);
 const isStockName=candidate=>{
  const stem=stemOf(candidate).toLowerCase();
  return candidate.toLowerCase()===original.name.toLowerCase()||stem===origStem.toLowerCase()||stockBreedStems.has(stem);
 };
 const isStockId=candidate=>candidate===origId||stockBreedIds.has(candidate);
 const used=context.usedIdentities?.(kind,input===original?undefined:input.assetId)??{names:new Set(),ids:new Set()};
 let name;
 if(breedName!==undefined){
  name=fileName(breedName,kind);
  requireValue(!isStockName(name),'Choose a new breedName that does not match a built-in game breed.');
 }else if(input!==original&&!isStockName(input.name)){
  name=input.name;
 }else{
  name=autoName(kind,stemOf(original.name),candidate=>isStockName(candidate)||used.names.has(candidate.toLowerCase()));
 }
 let id;
 if(breedId!==undefined){
  id=integer(breedId,1,32767);
  requireValue(!isStockId(id),'Choose an unused breedId that does not belong to a built-in game breed.');
 }else if(input!==original&&!isStockId(curId)){
  id=curId;
 }else{
  id=randomUnusedId(2000,32767,candidate=>isStockId(candidate)||used.ids.has(candidate));
 }
 const stem=stemOf(name);
 const label=breedDisplayName===undefined?(name===input.name&&!isStockName(input.name)?curLabel:stem):breedDisplayName;
 requireValue(!stockBreedStems.has(label.toLowerCase()),'Choose a new breedDisplayName that does not match a built-in game breed.');
 return {name,stem,id,label};
}

// Every edit starts with the installed program. Fold all current LNZ sizes
// into a single section so repeated additions cannot exhaust section slots.
function rebuildBreed(original,name,id,label,bytes,rows,pending=new Map()){
 requireValue(typeof label==='string'&&/^[\x20-\x7e]{1,63}$/.test(label)&&label.trim()===label,
  'Use a breed display name of 1 to 63 printable ASCII characters without leading or trailing spaces.');
 const clean=new Uint8Array(original.bytes),base=moduleRows(original),replacements=[];
 const stem=stemOf(name);
 const labels=name!==original.name||label!==stem?newBreed(clean,base,stem,id,label):undefined;
 for(const row of base){
  if(row.type!=='LNZ'&&row.type!=='BMP')continue;
  const current=rows.find(item=>item.type===row.type&&item.name.toUpperCase()===row.name.toUpperCase()&&item.language===row.language);
  requireValue(current,'Missing breed resource '+row.name+'.');
  const before=slice(clean,row),after=pending.get(current)??slice(bytes,current);
  if(equal(before,after))continue;
  if(row.type==='BMP'){
   requireValue(before.length===after.length,'Keep the original bitmap size.');
   replayBitmap(before,after);
  }else if(before.length===after.length)before.set(after);
  else replacements.push({name:row.name,language:Number(row.language),before,after});
 }
 return replacements.length||labels?replaceBreedLnz(clean,replacements,labels):clean;
}

function sameIdentityStrings(a,b){
 const left=identityStrings(a),right=identityStrings(b);
 for(let id=992;id<1008;id++){
  const lv=left.get(id)??'',rv=right.get(id)??'';
  if(id===1004){
   if((lv||left.get(1001)||'')!==(rv||right.get(1001)||''))return false;
  }else if(lv!==rv)return false;
 }
 return true;
}

function sameCompiledBreed(originalBytes,rebuilt,candidate){
 const left=readBreedModule(rebuilt).resources,right=readBreedModule(candidate).resources;
 if(left.length!==right.length)return false;
 const key=row=>row.type+'\0'+row.name.toUpperCase()+'\0'+row.language;
 const leftMap=new Map(left.map(row=>[key(row),row]));
 const rightMap=new Map(right.map(row=>[key(row),row]));
 const layout=inspectBreedLayoutForModule(originalBytes).inspection.resources;
 if(leftMap.size!==left.length||rightMap.size!==right.length||layout.length!==left.length)return false;
 const entries=[];
 for(const orig of layout){
  const k=String(orig.kind)+'\0'+String(orig.name).toUpperCase()+'\0'+String(orig.language);
  const lrow=leftMap.get(k),rrow=rightMap.get(k);
  if(!lrow||!rrow)return false;
  const lb=slice(rebuilt,lrow),rb=slice(candidate,rrow);
  if(lrow.type==='6'&&lrow.name==='63'){
   if(!sameIdentityStrings(lb,rb))return false;
  }else if(!equal(lb,rb))return false;
  entries.push({kind:orig.kind,name:orig.name,language:orig.language,codePage:orig.codePage,bytes:rb});
 }
 return equal(replaceModuleResourceTree(originalBytes,entries),candidate);
}

export async function reopenBreed(context,name,bytes){
 const info=inspectCustomBreedFile(name,bytes),kind=info.animal;
 const hosted=PETZ_HOSTED_SPECIES.find(row=>row.original===info.parent);
 const parentName=hosted?hosted.breed+hosted.extension:info.parent;
 requireValue(!info.petz4&&(info.parent===name||parentName===info.fileName||fileName(info.breedName,kind)===info.fileName),'Choose a Petz 5 or Reframed breed.');
 const parent=(await context.templates(kind)).find(item=>item.name===parentName);
 requireValue(parent,'The original breed template is unavailable.');
 const original={kind,name:parent.name,bytes:await context.template(kind,parent.id)};
 const rebuilt=rebuildBreed(original,info.fileName,info.id,info.listedName,bytes,moduleRows({kind,bytes}));
 requireValue(equal(rebuilt,bytes)||sameCompiledBreed(original.bytes,rebuilt,bytes),'Only supported breed definitions, bitmap pixels and breed identity can differ from the original.');
 return {kind,name:info.fileName,templateId:parent.id,bytes:rebuilt};
}

const textureKey=name=>name.slice(0,-4).toUpperCase();
async function setBreedPicture(context,bytes,rows,picture,seen){
 requireValue(picture&&typeof picture==='object'&&Object.keys(picture).every(k=>['textureId','uploadId','petAssetId','stage'].includes(k)),
  'Choose a breed picture source.');
 const {textureId,uploadId,petAssetId,stage}=picture;
 const sources=[textureId,uploadId,petAssetId].filter(id=>id!==undefined);
 requireValue(sources.length===1&&typeof sources[0]==='string'&&sources[0].length,'Choose exactly one textureId, uploadId or petAssetId.');
 requireValue(stage===undefined||petAssetId&&['adult','juvenile'].includes(stage),'Choose adult or juvenile with a petAssetId.');
 const row=breedPortrait(rows,breedStrings(bytes,rows));
 requireValue(!seen.has(row),'Supply the breed picture only once.');
 const destination=slice(bytes,row);
 if(textureId!==undefined){
  const texture=await context.get(textureId);
  requireValue(texture?.kind==='texture','Choose a staged texture.');
  replaceBitmap(destination,texture,true);
 }else if(uploadId!==undefined)replaceBreedPicture(destination,browserPngToRgba(context.upload(uploadId),256));
 else{
  const pet=await context.get(petAssetId,'pet');
  requireValue(pet?.kind==='pet','Choose a staged pet.');
  const palette=pet.paletteDraft?await context.get(pet.paletteDraft,'palette'):null;
  const {width,height}=bitmapDetails(destination);
  const {rgba}=await context.renderPet(pet,{width,height,stage,eyeClosure:0,palette});
  replaceBreedPicture(destination,{width,height,rgba});
 }
}

async function editModule(context,template,{colors=[],changes=[],bitmaps=[],textures=[],breedName,breedId,breedDisplayName,breedPicture,appearance,itemName,itemId},original){
 requireValue(Array.isArray(colors)&&colors.length<=256&&Array.isArray(changes)&&changes.length<=512,'Too many changes.');
 const map=new Map();
 for(const {from,to} of colors){
  requireValue(!map.has(from),'Only one replacement per color.');
  map.set(integer(from,0,255),integer(to,0,255));
 }
 const {kind,petz4}=template,breed=!petz4&&breedKinds.includes(kind),item=!petz4&&spriteKinds.includes(kind),legacyItem=Boolean(petz4)&&spriteKinds.includes(kind);
 if(item||legacyItem)requireValue(standaloneItemTemplate(kind,original.templateId,legacyItem),'This template cannot be made into a separate item. Choose one from list_asset_templates.');
 if(breedName!==undefined||breedId!==undefined||breedDisplayName!==undefined){
  requireValue(breed,'Breed identity fields require a Petz 5 or Reframed breed template.');
 }
 if(itemName!==undefined||itemId!==undefined){
  requireValue(item||legacyItem,'Item identity fields require a toy or clothing template.');
 }
 let {name}=template,bytes=new Uint8Array(template.bytes);
 const rows=moduleRows({kind,bytes,petz4});
 requireValue(Array.isArray(bitmaps)&&bitmaps.length<=32,'Supply up to 32 embedded bitmaps.');
 const seen=new Set();
 for(const {resource,textureId,matchColors} of bitmaps){
  const row=bitmapResource(rows,resource);
  requireValue(!seen.has(row),'Supply each embedded bitmap once.');
  seen.add(row);
  const draft=await context.get(textureId);
  requireValue(draft?.kind==='texture','Choose a staged texture.');
  replaceBitmap(slice(bytes,row),draft,matchColors);
 }
 if(breedPicture!==undefined){
  requireValue(!spriteKinds.includes(kind),'Choose a breed for the Adoption Center picture.');
  await setBreedPicture(context,bytes,rows,breedPicture,seen);
 }
 const definitions=rows.filter(row=>row.type===(kind==='clothes'?'CLZ':'LNZ'));
 requireValue(Array.isArray(textures)&&textures.length<=256,'Supply up to 256 texture links.');
 for(const change of [...changes,...textures])requireValue(definitions.some(row=>row.name===change.resource),'Unknown definition resource.');
 const bindings=[],linked=new Map(),textureDrafts={};
 function link(key,textureId){
  requireValue(!rows.some(r=>r.type==='BMP'&&r.name.toUpperCase()===key),'This bitmap is embedded. Replace its pixels or use a new filename.');
  requireValue(!linked.has(key)||linked.get(key)===textureId,'Use distinct filenames for different linked textures.');
  linked.set(key,textureId);
 }
 let additions=[];
 if(appearance!==undefined){
  requireValue(breed,'Structural appearance edits require a Petz 5 or Reframed breed template.');
  checkBreedAppearance(appearance);
  requireValue(definitions.filter(row=>row.name===appearance.resource).length===1,'Choose one breed appearance resource.');
  additions=await linkedTextures(appearance,id=>context.get(id));
  for(const {base,assetId} of additions)link(base,assetId);
 }
 for(const {resource,row,textureId,mode=0} of textures){
  const draft=await context.get(textureId);
  requireValue(draft?.kind==='texture','Choose a staged texture.');
  link(textureKey(draft.name),textureId);
  bindings.push({resource,row,file:draft.name,mode});
 }
 const replacements=new Map();
 for(const row of definitions){
  const source=slice(bytes,row);
  const applies=change=>change.resource===row.name;
  const slots=bindings.filter(applies);
  if(template.textureDrafts&&linked.size){
   // One filename resolves to one BMP throughout the module, even across clothing groups.
   for(const [index,{mode}] of (definition(source,row.type).sections.get('texture list')??[]).entries()){
    const key=textureKey(mode.file),old=template.textureDrafts[key];
    if(old&&linked.has(key)&&old!==linked.get(key))
     requireValue(slots.some(slot=>slot.row===index),'Relink every slot sharing '+mode.file+' or choose a different texture filename.');
   }
  }
  let edited=editDefinition(source,row,map,changes.filter(applies),!breed,slots);
  if(appearance&&applies(appearance))edited=editBreedAppearance(edited??source,appearance,additions);
  if(linked.size||template.textureDrafts){
   for(const {mode} of definition(edited??source,row.type).sections.get('texture list')??[]){
    const key=textureKey(mode.file),id=linked.get(key)??template.textureDrafts?.[key];
    if(id===undefined)continue;
    const draft=await context.get(id);
    requireValue(draft?.kind==='texture'&&textureKey(draft.name)===key,'Relink the missing texture '+mode.file+'.');
    requireValue(mode.value!==1||draft.transparentIndex!==253,'Transparent textures require mode 0 or 10 to 149.');
    textureDrafts[key]=id;
   }
  }
  if(!edited)continue;
  if(edited.length===source.length)source.set(edited);
  else replacements.set(row,edited);
 }
 if(map.size&&(kind==='toy'||kind==='clothes')){
  for(const row of rows)if(row.type==='SPR')sprite(slice(bytes,row),{colors:map});
  remapFilmstrips({kind,petz4,bytes},map);
 }
 const relinked=Object.entries(textureDrafts).some(([key,id])=>template.textureDrafts?.[key]!==id);
 const artworkChanged=relinked||replacements.size>0||bytes.length!==template.bytes.length||bytes.some((value,index)=>template.bytes[index]!==value);
 if(breed){
  const identityRequested=breedName!==undefined||breedId!==undefined||breedDisplayName!==undefined;
  const identity=resolveBreedIdentity(context,kind,original,template,{breedName,breedId,breedDisplayName});
  name=identity.name;
  bytes=rebuildBreed(original,name,identity.id,identity.label,bytes,rows,replacements);
  const changed=bytes.length!==template.bytes.length||bytes.some((value,index)=>template.bytes[index]!==value);
  requireValue(artworkChanged||identityRequested&&changed,'No editable value changed. Inspect the template for colors and fields.');
  const checked=inspectCustomBreedFile(name,bytes);
  requireValue(checked.replaces===null,'Choose a new breed name and unused breed ID.');
 }else if(item){
  const identityRequested=itemName!==undefined||itemId!==undefined;
  const rebuilt=rebuildItem(original,template,bytes,{itemName,itemId},context);
  name=rebuilt.name;
  bytes=rebuilt.bytes;
  const changed=bytes.length!==template.bytes.length||bytes.some((value,index)=>template.bytes[index]!==value);
  requireValue(artworkChanged||identityRequested&&changed,'No editable value changed. Inspect the template for colors and fields.');
 }else if(legacyItem){
  const identityRequested=itemName!==undefined||itemId!==undefined;
  const rebuilt=rebuildLegacyItem(original,template,{editedBytes:bytes},{itemName,itemId},context);
  name=rebuilt.name;
  bytes=rebuilt.bytes;
  const changed=bytes.length!==template.bytes.length||bytes.some((value,index)=>template.bytes[index]!==value);
  requireValue(artworkChanged||identityRequested&&changed,'No editable value changed. Inspect the template for colors and fields.');
 }else{
  requireValue(artworkChanged,'No editable value changed. Inspect the template for colors and fields.');
 }
 return {kind,name,bytes,...(template.adjectives?{adjectives:template.adjectives}:{}),...(Object.keys(textureDrafts).length?{textureDrafts}:{})};
}

export function inspectAsset(asset,{resource,section:requested,start=0}={}){
 const {kind,name,bytes}=asset;
 requireValue(kinds.includes(kind),'Unknown asset kind.');
 const summary={kind,name,size:bytes.length,installation:asset.petz4?'Petz 4 export only':'File Manager'};
 if(kind==='texture')return {...summary,...checkLocalFile('textures',name,bytes).info,
  ...(asset.transparentIndex===253?{transparentIndex:253}:{})};
 if(kind==='palette'){
  paletteFileName(name);readPaletteFile(bytes);
  return {...summary,colors:256};
 }
 const definitions=[],sprites=[],bitmaps=[];
 const resources=moduleRows(asset);
 if(!spriteKinds.includes(kind))Object.assign(summary,breedDetails(bytes,resources));
 else{
  const details=itemDetails(bytes,resources);
  if(details)Object.assign(summary,details);
 }
 if(spriteKinds.includes(kind)&&readItemModule(bytes).resources.some(row=>row.type==='FLH'))
  summary.filmstrips=inspectFilmstrip(asset,{}).resources;
 if(!asset.petz4&&breedKinds.includes(kind))summary.appearances=[];
 if(resource!==undefined||requested!==undefined){
  requireValue(typeof resource==='string'&&Object.hasOwn(columns,requested),'Supply both a definition resource and section.');
  const item=resources.find(row=>row.name===resource&&(row.type==='LNZ'||row.type==='CLZ'));
  const rows=item&&definition(slice(bytes,item),item.type).sections.get(requested);
  requireValue(rows,'Unknown definition or section.');
  integer(start,0,rows.length-1);
  return {...summary,resource,section:requested,total:rows.length,rows:rows.slice(start,start+64).map((fields,index)=>({
   row:start+index,...Object.fromEntries(Object.entries(fields).map(([key,token])=>[key,token.value])),
   ...(fields.mode?{file:fields.mode.file,index:fields.mode.index,textureId:asset.textureDrafts?.[textureKey(fields.mode.file)]}:{})
  }))};
 }
 for(const row of resources){
  if(row.type==='LNZ'||row.type==='CLZ'){
   const {text,sections}=definition(slice(bytes,row),row.type);
   if(summary.appearances&&row.type==='LNZ'){
    const appearance=inspectBreedAppearance(text,row.name);
    if(appearance)summary.appearances.push(appearance);
   }
   for(const [section,entries] of sections){
    const colors=new Set();
    for(const fields of entries)if(fields.color)colors.add(fields.color.value);
    definitions.push({resource:row.name,section,rows:entries.length,fields:Object.keys(entries[0]),colors:[...colors]});
   }
  }
  if(row.type==='BMP'){
   let details;
   try{details=bitmapDetails(slice(bytes,row));}
   catch{details={editable:false};}
   bitmaps.push({resource:row.name,...details});
  }
  if(row.type==='SPR'){
   const {frames,colors}=sprite(slice(bytes,row),{trueColor:spriteKinds.includes(kind)});
   if(frames)sprites.push({resource:row.name,frames,colors});
  }
 }
 return {...summary,definitions,sprites,bitmaps};
}

const equal=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
// Use only the installed resource directory. Validate repacked toy frames
// and compare the entire file, including the program and other resources.
export function changedResources(asset,templateBytes){
 requireValue(!asset.petz4&&['pig','bunny','toy','clothes'].includes(asset.kind),'Choose an installed appearance template.');
 return replayResources(asset,templateBytes);
}
// Reopen an editor-exported item or a PE compiled from reframed-item-v1
// (which rebuilds .rsrc via replaceModuleResourceTree), returning canonical
// template-derived bytes after verifying every resource and header byte.
export function reopenItem(asset,templateBytes){
 const {kind,name,templateId,bytes,adjectives}=asset;
 const base={kind,name,templateId,bytes,...(adjectives?{adjectives}:{})};
 try{
  changedResources(base,templateBytes);
  return base;
 }catch(originalError){
  let origRows,origLayout,candLayout,candId;
  try{
   origRows=moduleRows({kind,bytes:templateBytes});
   origLayout=inspectBreedLayoutForModule(templateBytes).inspection.resources;
   candLayout=inspectBreedLayoutForModule(bytes).inspection.resources;
   candId=itemIdentityRows(moduleRows({kind,bytes}));
  }catch{throw originalError;}
  if(candLayout.length!==origLayout.length)throw originalError;
  const key=row=>String(row.kind)+'\0'+String(row.name).toUpperCase()+'\0'+String(row.language);
  const candMap=new Map(candLayout.map(row=>[key(row),row]));
  const origId=itemIdentityRows(origRows);
  if(candMap.size!==candLayout.length||!origId||!candId)throw originalError;
  const origStrings=identityStrings(slice(templateBytes,origId.block));
  const candStrings=identityStrings(slice(bytes,candId.block));
  const stem=candStrings.get(1001);
  const id=view(slice(bytes,candId.record)).getInt32(68,true);
  const origItemId=view(slice(templateBytes,origId.record)).getInt32(68,true);
  let clean=new Uint8Array(templateBytes);
  const identityChanged=stem!==origStrings.get(1001)||id!==origItemId||
   candStrings.get(1000)!==origStrings.get(1000)||candStrings.get(1004)!==origStrings.get(1004);
  if(identityChanged){
   requireValue(typeof stem==='string'&&validNativeItemId(kind,id),'Invalid custom item identity.');
   if(name)requireValue(fileName(stem,kind)===name,'Custom item filename must match string 1001.');
   clean=applyItemIdentity(clean,origRows,stem,id);
  }
  const cleanRows=identityChanged?moduleRows({kind,bytes:clean}):origRows;
  const cleanMap=new Map(cleanRows.map(row=>[row.type+'\0'+row.name.toUpperCase()+'\0'+row.language,row]));
  const entries=[];
  for(const orig of origLayout){
   const k=key(orig),crow=candMap.get(k);
   if(!crow||(crow.codePage!==orig.codePage&&crow.codePage!==0))throw originalError;
   const origSlice=templateBytes.subarray(orig.offset,orig.offset+orig.byteLength);
   const candSlice=bytes.subarray(crow.offset,crow.offset+crow.byteLength);
   if(orig.kind===6&&orig.name===63){
    for(let sid=992;sid<1008;sid++){
     const cv=candStrings.get(sid)??'',ov=origStrings.get(sid)??'';
     if(sid===1001){if(cv!==stem)throw originalError;}
     else if(sid===1000||sid===1004){if(cv!==ov&&cv!==stem)throw originalError;}
     else if(cv!==ov)throw originalError;
    }
   }else if(orig.kind===10&&orig.name===1003){
    const cleanRec=slice(clean,cleanMap.get(k));
    if(!equal(cleanRec,candSlice))throw originalError;
   }else if(['SPR','BMP','LNZ','CLZ','FLM'].includes(String(orig.kind))){
    const cleanRow=cleanMap.get(k);
    if(!cleanRow||cleanRow.size!==candSlice.length)throw originalError;
    slice(clean,cleanRow).set(candSlice);
   }else if(!equal(origSlice,candSlice))throw originalError;
   entries.push({kind:orig.kind,name:orig.name,language:orig.language,codePage:crow.codePage,bytes:candSlice});
  }
  if(!equal(replaceModuleResourceTree(templateBytes,entries),bytes))throw originalError;
  const normalized={kind,name,templateId,bytes:clean,...(adjectives?{adjectives}:{})};
  changedResources(normalized,templateBytes);
  return normalized;
 }
}
// Edited Petz 4 drafts keep their retail input. Rebuild trust from its whole
// file hash, then replay filmstrip pixels separately from other appearance edits.
export function reopenLegacyAsset({kind,name,bytes,legacyOriginal:original}){
 const item=spriteKinds.includes(kind);
 const source=importLegacyTemplate(original??bytes,item);
 if(!original||equal(source.bytes,bytes))return source;
 if(item){
  const details=itemDetails(bytes,moduleRows({kind,bytes,petz4:true}));
  requireValue(details,'Missing Petz 4 item identity.');
  const resolvedName=name??fileName(details.itemName,kind);
  return legacyTemplateEdit(source,{kind,name:resolvedName,bytes,petz4:true},verifyStandaloneLegacyItem);
 }
 return legacyTemplateEdit(source,{...source,bytes},(next,base)=>{
  requireValue(bytes.length===base.length,'Keep the original Petz 4 module size.');
  if(!equal(base,bytes))replayResources(next,base);
 });
}

function replayResources(asset,templateBytes){
 const {kind,bytes,petz4}=asset;
 let clean=new Uint8Array(templateBytes);
 const baseRows=moduleRows({kind,bytes:templateBytes,petz4});
 let identityChanged=false;
 if(!petz4&&spriteKinds.includes(kind)){
  const baseId=itemIdentityRows(baseRows);
  const candRows=moduleRows({kind,bytes,petz4});
  const candId=itemIdentityRows(candRows);
  if(baseId&&candId){
   const baseStrings=identityStrings(slice(templateBytes,baseId.block));
   const candStrings=identityStrings(slice(bytes,candId.block));
   const stem=candStrings.get(1001);
   const id=view(slice(bytes,candId.record)).getInt32(68,true);
   const origId=view(slice(templateBytes,baseId.record)).getInt32(68,true);
   if(stem!==baseStrings.get(1001)||id!==origId||candStrings.get(1000)!==baseStrings.get(1000)||candStrings.get(1004)!==baseStrings.get(1004)){
    requireValue(typeof stem==='string'&&validNativeItemId(kind,id),'Invalid custom item identity.');
    if(asset.name)requireValue(fileName(stem,kind)===asset.name,'Custom item filename must match string 1001.');
    clean=applyItemIdentity(clean,baseRows,stem,id);
    identityChanged=true;
   }
  }
 }
 requireValue(clean.length===bytes.length,'This template requires fixed-size resources.');
 const result=[];
 const cleanRows=identityChanged?moduleRows({kind,bytes:clean,petz4}):baseRows;
 if(!petz4&&spriteKinds.includes(kind))result.push(...replayFilmstrips(asset,clean));
 for(const row of cleanRows){
  if(row.type==='6'&&row.name==='63'||row.type==='10'&&row.name==='1003')continue;
  const dest=slice(clean,row),candidate=slice(bytes,row),{type,name,language}=row;
  if(equal(dest,candidate))continue;
  if(petz4)requireValue(type==='BMP'||type==='LNZ'||type==='CLZ','Only Petz 4 appearance data can change.');
  if(type==='SPR'){
   sprite(dest,{copyFrom:candidate});
   if(spriteKinds.includes(kind)&&!equal(dest,candidate)){
    validateToySprite(slice(templateBytes,row),candidate);
    dest.set(candidate);
   }
  }
  else if(type==='BMP')replayBitmap(dest,candidate);
  else if(type===(kind==='clothes'?'CLZ':'LNZ')){
   const after=definition(candidate,type),changes=[],bindings=[];
   for(const [section,entries] of definition(dest,type).sections){
    entries.forEach((fields,index)=>{
     for(const [field,token] of Object.entries(fields)){
      const next=after.sections.get(section)?.[index]?.[field],value=next?.value;
      if(token.file&&token.file!==next?.file){
       requireValue(!petz4,'Keep the Petz 4 texture paths unchanged.');
       bindings.push({row:index,file:next?.file,mode:value});
      }
      else if(value!==token.value)changes.push({section,row:index,field,value});
     }
    });
   }
   const edited=editDefinition(dest,row,new Map(),changes,true,bindings);
   if(edited)dest.set(edited);
  }
  requireValue(equal(dest,candidate),'Only supported appearance fields, bitmap and sprite pixels can change.');
  result.push({type,name,language,bytes:dest.slice()});
 }
 if(!petz4&&asset.adjectives!==undefined)result.push({type:'ADJ',values:checkedItemAdjectives(kind,asset.adjectives)});
 requireValue((result.length||identityChanged)&&equal(clean,bytes),'The original template and all other resources must be intact.');
 return result;
}

function renderIndexed({width,height,indices,colors},palette,transparentIndex){
 const rgba=new Uint8ClampedArray(width*height*4);
 const table=colors?.map(rgb);
 if(!table)requireValue(palette?.length===1024,'This preview needs the game palette.');
 for(let i=0;i<indices.length;i++){
  const index=indices[i];
  if(index<0||index===transparentIndex)continue;
  if(table)rgba.set(table[index],4*i);
  else{rgba[4*i]=palette[4*index+2];rgba[4*i+1]=palette[4*index+1];rgba[4*i+2]=palette[4*index];}
  rgba[4*i+3]=255;
 }
 return {width,height,rgba};
}

// The portrait stays faithful to the file even when the wearable or breed
// colors live only in a definition. Show those colors separately in the pen.
function appearanceColors(bytes,type,original,record){
 const before=original&&definition(original,type).sections;
 for(const [section,entries] of definition(bytes,type).sections){
  const prior=before?.get(section);
  entries.forEach((fields,index)=>{
   for(const [field,{value,color}] of Object.entries(fields)){
    if(color&&value>=0&&value<=255)record(value,!!prior&&prior[index]?.[field]?.value!==value);
   }
  });
 }
}
function toyResource(rows,resource){
 const matches=rows.filter(row=>row.type==='SPR'&&row.name===resource);
 requireValue(matches.length===1,'Choose a unique sprite resource.');
 return matches[0];
}
export function renderAsset(asset,{palette,frame=0,templateBytes,resource,sequence}={}){
 const {bytes,kind}=asset;
 const itemResources=spriteKinds.includes(kind)?readItemModule(bytes).resources:null;
 if(itemResources&&sequence===undefined&&itemResources.some(row=>row.type==='FLH')&&itemResources.some(row=>row.type==='FLM'))
  return renderFilmstrip(asset,{resource,frame},palette);
 if(resource!==undefined||sequence!==undefined){
  requireValue(!asset.petz4&&spriteKinds.includes(kind)&&resource&&sequence,'Choose a toy or clothes resource and sequence.');
  return inspectToySprite(slice(bytes,toyResource(moduleRows(asset),resource)),{resource,sequence,frame},palette,true);
 }
 const bitmap=image=>{
  integer(frame,0,0);
  return {...image,frame,frames:1,source:'bitmap',swatches:[]};
 };
 if(kind==='palette')return bitmap(renderIndexed({width:16,height:16,indices:Uint8Array.from({length:256},(_,i)=>i)},readPaletteFile(bytes)));
 if(kind==='texture'){
  const image=textureData(asset);
  if(image.rgba)return bitmap(image);
  if(palette)delete image.colors;
  return bitmap(renderIndexed(image,palette,asset.transparentIndex));
 }
 const rows=moduleRows(asset),originals=templateBytes?moduleRows({kind,bytes:templateBytes}):[];
 const colors=new Map(),record=(index,changed)=>colors.set(index,changed||colors.get(index)||false);
 let preview,frames=0;
 // Count visible frames across sequences and resources. Decode pixels only
 // for the requested frame, even for a module with hundreds of poses.
 for(const row of rows){
  if(!['SPR','LNZ','CLZ'].includes(row.type))continue;
  const prior=originals.find(r=>r.type===row.type&&r.name===row.name&&r.language===row.language);
  const original=prior&&slice(templateBytes,prior);
  if(row.type==='SPR'){
   const part=sprite(slice(bytes,row),{frame:frame-frames,original,trueColor:spriteKinds.includes(kind)});
   frames+=part.frames;
   if(part.preview)preview=part.preview;
   for(const index of part.colors)record(index,part.changed.has(index));
  }else if(palette)appearanceColors(slice(bytes,row),row.type,original,record);
 }
 frames=frames||1;
 integer(frame,0,frames-1);
 const swatches=[];
 for(const [index,changed] of colors){
  requireValue(palette?.length===1024,'This preview needs the game palette.');
  const color='#'+[2,1,0].map(channel=>palette[4*index+channel].toString(16).padStart(2,'0')).join('');
  swatches.push({index,color,changed});
 }
 swatches.sort((a,b)=>Number(b.changed)-Number(a.changed));
 const details={frame,frames,swatches};
 if(preview)return {...(preview.rgba?preview:renderIndexed(preview,palette)),...details,source:'sprite'};
 const breed=!spriteKinds.includes(kind);
 if(breed){
  const portrait=breedPortrait(rows,breedStrings(bytes,rows));
  if(portrait)return {...renderIndexed(indexedBitmap(slice(bytes,portrait)),null,253),...details,source:'portrait'};
 }else{
  for(const row of rows)if(row.type==='BMP'){
   try{return {...renderIndexed(indexedBitmap(slice(bytes,row))),...details,source:'portrait'};}
   catch{}
  }
 }
 requireValue(swatches.length,'This template has no indexed preview.');
 const indices=swatches.map(s=>s.index),width=Math.ceil(Math.sqrt(indices.length));
 const image=renderIndexed({width,height:Math.ceil(indices.length/width),indices},palette);
 return {...image,...details,source:'swatches'};
}

const string={type:'string',minLength:1,maxLength:128};
const kindSchema={type:'string',enum:modules};
const colorSchema={type:'string',pattern:'^#[0-9a-fA-F]{6}$'};
const indexSchema={type:'integer',minimum:0,maximum:255};
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const selector={kind:kindSchema,templateId:string,assetId:string};
const toySelector={kind:{type:'string',enum:spriteKinds,default:'toy'},templateId:string,assetId:string};
const frameIndex={type:'integer',minimum:0,maximum:1023};
const coordinate={type:'integer',minimum:-1024,maximum:1024};
const dimension={type:'integer',minimum:1,maximum:256};
const spriteDimension={type:'integer',minimum:1,maximum:512};
const toyFrame=object({resource:string,sequence:string,frame:frameIndex,x:coordinate,y:coordinate,
 width:spriteDimension,height:spriteDimension,pixels:{type:'string',minLength:4,maxLength:900000}});
const fullTable={type:'array',minItems:256,maxItems:256,items:colorSchema};
const symbol={type:'string',pattern:'^[ -~]$'};
const workFilePath={type:'string',minLength:1,maxLength:240,description:'Relative file path inside the MCP work folder.'};
const pixels={
 uploadId:string,workFile:workFilePath,alphaThreshold:{type:'integer',minimum:1,maximum:255},
 colors:{type:'object',maxProperties:95,propertyNames:symbol,additionalProperties:{anyOf:[colorSchema,indexSchema,{const:'transparent'}]}},
 transparent:symbol,rows:{type:'array',minItems:1,maxItems:256,items:{type:'string',minLength:1,maxLength:256}},
 width:dimension,height:dimension,format:{type:'string',enum:['indices','indexAlpha','rgba']},
 pixels:{type:'string',minLength:4,maxLength:349528},paletteId:string
};
const pixelHelp='Use a PNG uploadId from upload_chunk up to 256 by 256, equal-width rows and colors mapping symbols to #RRGGBB, game indices or "transparent", or width, height, format and top-down base64 pixels (indices, indexAlpha pairs or RGBA). Alpha must be 0 or 255 unless you set alphaThreshold (1–255). Pixels below it become transparent. A paletteId matches RGB to staged palette indices. Use texture mode 0 and Enable Transparency for key 253. Original games require a compatible patch for transparency.';
export const assetEditorTools=[
 ...filmstripTools,
 {name:'import_item_template',description:'Stage an original Petz 4 toy or garment using a completed upload or workFile from the MCP work folder. Use inspect_asset for definitions or inspect_filmstrip for animation frames. Try supported toys with pen_run. To try an existing custom toy use import_asset with kind toy.',inputSchema:object({uploadId:string,workFile:workFilePath},[])},
 {name:'import_breed_template',description:'Stage an unmodified Petz 4 breed from upload_chunk or workFile in the MCP work folder. The exact file identifies its name and kind. Use the returned assetId for inspect_asset, edit_asset and extract_bitmap. These drafts export for Petz 4 only.',inputSchema:object({uploadId:string,workFile:workFilePath},[])},
 {name:'inspect_toy_sprites',description:'Choose templateId or assetId and kind toy (default) or clothes. List sprite resources, then pass resource to see named sequences and frame bounds. Add sequence and zero-based frame for top-down base64 pixels. indexAlpha uses pairs of palette index and alpha (0 or 255), with a base64 BGRA palette. rgba uses RGBA bytes. Encoding 2 takes alpha 0 or 255. Encoding 3 also takes 85 and 170.',inputSchema:object({...toySelector,resource:string,sequence:string,frame:frameIndex},[])},
 {name:'edit_toy_sprites',description:'Stage a new toy or garment sprite copy from templateId or assetId for kind toy (default) or clothes. Always creates a new standalone item rather than replacing an existing game item. Optionally set itemName (file stem) and an unused itemId. Replace named frames including their transparent outline. Editing an _AWAY image leaves the worn clothing definition unchanged. Supply x,y (top left), width,height and top-down base64 pixels in the format returned by inspect_toy_sprites. Use frames up to 512 by 512 with at most 900000 base64 characters per call. Keep each resource within its original compressed capacity. Behavior and animation names stay unchanged.',inputSchema:object({...toySelector,itemName:string,itemId:{type:'integer',minimum:1,maximum:65534},frames:{type:'array',minItems:1,maxItems:512,items:toyFrame}},['frames'])},
 {name:'list_asset_templates',description:'List built-in Petz templates of one kind that can be used to create new standalone items or breeds. Clothing uses .clo. Only toys marked liveTrial can be used with pen_run. An edit always creates a new copy from a template or its staged draft.',inputSchema:object({kind:kindSchema})},
 {name:'extract_bitmap',description:'Stage an embedded indexed bitmap as a texture. Use an editable resource from inspect_asset.bitmaps. Name the new file without an extension. Edit the copy with edit_texture and replace the original pixels with edit_asset.bitmaps.',inputSchema:object({...selector,resource:string,name:string},['kind','resource','name'])},
 {name:'inspect_asset',description:'List embedded bitmaps, editable sections and palette indices for a templateId or assetId. For toys and clothes check itemName and itemId. For breeds check breedName, breedId, breedDisplayName and breedPicture for the Adoption Center. For breeds, appearances lists resources that accept new rows. Supply resource, section and optional zero-based start for up to 64 rows, including variation branches. The texture list section shows BMP names, local indices and remap modes.',inputSchema:object({...selector,kind:{type:'string',enum:kinds},resource:string,section:{type:'string',enum:Object.keys(columns)},start:{type:'integer',minimum:0,maximum:4095}},['kind'])},
 {name:'edit_asset',description:'Always creates a new standalone toy, garment or breed from a built-in template or a previous edit without replacing existing game assets. Map palette indices in definitions and indexed item sprites, or change individual numeric fields. Replace embedded bitmaps with same-size indexed texture drafts. The original palette is preserved. Set matchColors to approximate unavailable colors. Link a staged BMP with textures by texture list row and unique short filename without spaces. Use mode 0 (default), 1 (opaque only) or 10 to 149. Assign its local index to field texture, or -1 to detach. For toys and clothes, optionally set a new non-stock itemName (file stem, up to 34 chars for clothes) and an unused itemId; otherwise a distinct name and unused ID are assigned automatically. For breeds, appearance appends new attachments, moves, projections, surface markings and textures to one resource after the other edits. Optionally set a new non-stock breedName (file stem) and an unused breedId; otherwise a distinct name and unused ID are assigned automatically. Set breedDisplayName to change the in-game label independently. Use breedPicture for the Adoption Center preview.',inputSchema:object({
  ...selector,colors:{type:'array',maxItems:256,items:object({from:indexSchema,to:indexSchema})},
  changes:{type:'array',maxItems:512,items:object({resource:string,section:{type:'string',enum:Object.keys(columns)},row:{type:'integer',minimum:0,maximum:4095},field:{type:'string',enum:[...new Set(Object.values(columns).flatMap(Object.keys))]},value:{type:'integer',minimum:-250,maximum:255}})},
  textures:{type:'array',maxItems:256,items:object({resource:string,row:{type:'integer',minimum:0,maximum:4095},textureId:string,mode:{type:'integer',minimum:0,maximum:149}},['resource','row','textureId'])},
  bitmaps:{type:'array',maxItems:32,items:object({resource:string,textureId:string,matchColors:{type:'boolean'}},['resource','textureId'])},
  itemName:string,itemId:{type:'integer',minimum:1,maximum:65534},
  breedName:string,breedId:{type:'integer',minimum:1,maximum:32767},appearance:breedAppearanceSchema,
  breedDisplayName:{type:'string',minLength:1,maxLength:63,description:'Printable ASCII label for Pick a Pet and Petz Profile. Omit to keep the label or use the new breedName.'},
  breedPicture:{...object({textureId:string,uploadId:string,petAssetId:string,stage:{type:'string',enum:['adult','juvenile']}},[]),
   description:'Choose one source. Use a petAssetId to render a staged pet at its saved age or optional stage, uploadId for a PNG up to 256 by 256, or textureId for an indexed texture of the exact picture size. Colors use the breed picture palette.'},
 },['kind'])},
 {name:'inspect_palette',description:'Read all 256 #RRGGBB entries of a staged palette or the built-in palette when paletteId is omitted.',inputSchema:object({paletteId:string},[])},
 {name:'create_palette',description:'Stage a 256-color BMP, or pass replaceAssetId to replace an existing staged palette in place while keeping pet links intact. Name it without an extension. Start with colors in index order, an existing paletteId, or the game palette. Edit entries and/or fill inclusive linear RGB ramps. Use each index once. Pass the result as paletteId to create_texture for RGB matching or pet_set_traits to link it to the pet.',inputSchema:object({
  name:string,colors:fullTable,paletteId:string,
  replaceAssetId:{type:'string',pattern:'^draft-[0-9]+$',description:'Replace this existing staged palette in place, keeping its assetId and any pet links.'},
  changes:{type:'array',minItems:1,maxItems:256,items:object({index:indexSchema,color:colorSchema})},
  ramps:{type:'array',minItems:1,maxItems:128,items:object({start:indexSchema,end:indexSchema,from:colorSchema,to:colorSchema})}
 },['name'])},
 {name:'inspect_texture',description:'Read a texture draft as top-down base64 indices with colorTable or RGBA bytes. The transparentIndex appears for keyed designs.',inputSchema:object({assetId:string})},
 {name:'create_texture',description:'Stage an indexed BMP up to 256 by 256, or pass replaceAssetId to replace an existing staged texture in place while keeping pet and breed links intact. Name it without an extension. A separate transparent symbol can mark holes. Link the resulting assetId in pet_edit.appearance.textures. Supply colorTable only to copy raw indices. '+pixelHelp,inputSchema:object({name:string,replaceAssetId:{type:'string',pattern:'^draft-[0-9]+$',description:'Replace this existing staged texture in place, keeping its assetId and any linked pets or breeds.'},...pixels,colorTable:fullTable},['name'])},
 {name:'edit_texture',description:'Stage a copy of an indexed texture with a patch at x,y from the top left (default 0,0), or pass replace: true to update this texture draft in place. Choose a new name without extension to save it separately. '+pixelHelp,inputSchema:object({assetId:string,name:string,replace:{type:'boolean',description:'Update this texture draft in place instead of staging a new copy.'},x:indexSchema,y:indexSchema,...pixels},['assetId'])},
];

function editToy(input,frames){
 requireValue(Array.isArray(frames)&&frames.length&&frames.length<=512,'Supply 1 to 512 frames.');
 const rows=moduleRows(input).filter(row=>row.type==='SPR'),groups=new Map();
 let length=0;
 for(const frame of frames){
  requireValue(frame&&Object.keys(frame).every(key=>Object.hasOwn(toyFrame.properties,key))&&
   typeof frame.pixels==='string','Invalid sprite frame.');
  length+=frame.pixels.length;
  requireValue(length<=900000,'Supply at most 900000 base64 characters per edit.');
  const row=toyResource(rows,frame.resource);
  if(!groups.has(row))groups.set(row,[]);
  groups.get(row).push(frame);
 }
 const bytes=new Uint8Array(input.bytes);
 for(const [row,edits] of groups)editToySprite(slice(bytes,row),edits);
 return {kind:input.kind,name:input.name,bytes,...(input.adjectives?{adjectives:input.adjectives}:{}),...(input.textureDrafts?{textureDrafts:input.textureDrafts}:{})};
}

export function createAssetTools(context){
 const tools=assetEditorTools;
 async function stage(asset,replaceId){
  const result={kind:asset.kind,name:asset.name,size:asset.bytes.length};
  if(modules.includes(asset.kind)){
   const rows=moduleRows(asset);
   if(!spriteKinds.includes(asset.kind))Object.assign(result,breedDetails(asset.bytes,rows));
   else{
    const details=itemDetails(asset.bytes,rows);
    if(details)Object.assign(result,details);
   }
  }
  let staged;
  if(replaceId!==undefined){
   requireValue(typeof context.replace==='function','In-place draft replacement is unavailable.');
   staged=await context.replace(replaceId,asset);
  }else staged=await context.stage(asset);
  const {id,assetId,liveTrial,replaced}=staged;
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  if(typeof asset.templateId==='string')result.templateId=asset.templateId;
  if(asset.petz4)result.petz4=true;
  if(liveTrial!==undefined)result.liveTrial=liveTrial;
  if(replaced)result.replaced=true;
  if(asset.transparentIndex===253){
   result.transparentIndex=253;
   result.transparency='Use mode 0 or 10–149. Check editor_target.hexOptions for target support and test with pen_run.hexOptions.enableTransparency.';
  }
  return result;
 }
 async function builtIn(kind,id){
  const template=(await context.templates(kind)).find(row=>row.id===id);
  requireValue(template,'Unknown template for this kind.');
  return {kind,name:template.name,templateId:id,bytes:await context.template(kind,id)};
 }
 async function call(name,args){
  const tool=tools.find(item=>item.name===name);
  requireValue(tool&&args&&typeof args==='object'&&Object.keys(args).every(key=>Object.hasOwn(tool.inputSchema.properties,key)),'Unknown asset tool or argument.');
  if(name==='import_breed_template'||name==='import_item_template'){
   requireValue(context.target==='petz4'&&(args.uploadId===undefined)!==(args.workFile===undefined),'Select Petz 4 and provide either uploadId or workFile.');
   const templateBytes=args.workFile!==undefined?await context.readWorkFile(args.workFile):context.upload(args.uploadId);
   const asset=importLegacyTemplate(templateBytes,name==='import_item_template');
   inspectAsset(asset);
   return stage(asset);
  }
  if(name==='inspect_filmstrip'||name==='edit_filmstrip'){
   const legacy=context.target==='petz4';
   requireValue((args.assetId===undefined)!==(args.templateId===undefined),'Choose one templateId or assetId.');
   if(legacy)requireValue(args.assetId,'Import an original Petz 4 item first.');
   const input=args.assetId?await context.get(args.assetId):await builtIn(args.kind??'toy',args.templateId);
   requireValue(input&&spriteKinds.includes(input.kind)&&(!args.kind||args.kind===input.kind),'Choose a toy or garment.');
   if(name==='inspect_filmstrip'){
    if(!input.previewOnly){
     requireValue(Boolean(input.petz4)===legacy,'Choose a toy or garment for the selected game.');
     if(legacy)verifyLegacyTemplate(input);
    }
    return inspectFilmstrip(input,args,args.frame===undefined?null:await context.palette());
   }
   requireValue(Boolean(input.petz4)===legacy,'Choose a toy or garment for the selected game.');
   requireValue(!input.previewOnly,'Custom items are for preview only.');
   if(legacy){
    verifyLegacyTemplate(input);
    const baseBytes=legacyOriginal(input)??input.bytes;
    const original=importLegacyTemplate(baseBytes,true);
    const origKey=identityStrings(slice(original.bytes,itemIdentityRows(moduleRows(original)).block)).get(1002);
    const curKey=identityStrings(slice(input.bytes,itemIdentityRows(moduleRows(input)).block)).get(1002);
    const stripsMap=editLegacyFilmstrips(input,original.bytes,origKey?.toUpperCase(),curKey?.toUpperCase(),args);
    const rebuilt=rebuildLegacyItem(original,input,{stripsMap},args,context);
    return stage(legacyTemplateEdit(input,{...input,...rebuilt},verifyStandaloneLegacyItem));
   }
   const original=args.assetId?await builtIn(input.kind,input.templateId):input;
   if(args.assetId!==undefined)changedResources(input,original.bytes);
   const pixels=editFilmstrip(input,args);
   const rebuilt=rebuildItem(original,input,pixels,args,context);
   const edited={...input,...rebuilt,templateId:original.templateId};
   changedResources(edited,original.bytes);
   return stage(edited);
  }
  if(name==='inspect_palette')return inspectPalette(context,args);
  if(name==='create_palette')return stage({kind:'palette',name:fileName(args.name,'palette'),bytes:await makePalette(context,args)},args.replaceAssetId);
  if(name==='inspect_texture'||name==='create_texture'||name==='edit_texture'){
   const source=name==='create_texture'?undefined:await context.get(args.assetId);
   requireValue(name==='create_texture'||source?.kind==='texture','Choose a staged texture.');
   if(name==='inspect_texture')return inspectTexture(source);
   if(args.replace!==undefined)requireValue(typeof args.replace==='boolean','Expected a boolean for replace.');
   const file=source&&args.name===undefined?source.name:fileName(args.name,'texture');
   const asset={kind:'texture',name:file,...await makeTexture(context,args,source)};
   inspectAsset(asset);
   const replaceId=name==='create_texture'?args.replaceAssetId:args.replace?args.assetId:undefined;
   return stage(asset,replaceId);
  }
  const sprites=name==='inspect_toy_sprites'||name==='edit_toy_sprites';
  const {kind=sprites?'toy':undefined,assetId,templateId}=args;
  if(sprites)requireValue(spriteKinds.includes(kind),'Choose toy or clothes for sprite frames.');
  requireValue(modules.includes(kind)||name==='inspect_asset'&&kinds.includes(kind),'Unsupported asset kind.');
  const legacy=context.target==='petz4'&&modules.includes(kind);
  if(legacy&&name==='list_asset_templates')return {kind,templates:legacyTemplates(kind)};
  if(legacy)requireValue(assetId&&templateId===undefined,'Use import_breed_template or import_item_template and select its assetId.');
  if(name==='list_asset_templates')return {kind,templates:(await context.templates(kind))
   .filter(({id})=>standaloneItemTemplate(kind,id))
   .map(({id,name})=>kind==='toy'?{id,name,liveTrial:Boolean(trialToy(id))}:{id,name})};
  requireValue((assetId===undefined)!==(templateId===undefined),'Choose exactly one templateId or assetId.');
  const input=assetId===undefined?await builtIn(kind,templateId):await context.get(assetId);
  requireValue(input?.kind===kind,'This asset is not in the selected category.');
  if(name==='inspect_toy_sprites'){
   if(!input.previewOnly)requireValue(!input.petz4,'This Petz 4 item uses filmstrips. Use inspect_filmstrip.');
   const rows=moduleRows(input).filter(row=>row.type==='SPR');
   requireValue(rows.length,'No SPR sprites found. Use inspect_filmstrip for FLH and FLM filmstrips.');
   if(args.resource===undefined){
    requireValue(args.sequence===undefined&&args.frame===undefined,'Choose a sprite resource.');
    return {resources:rows.map(({name,size})=>({resource:name,capacity:size}))};
   }
   return inspectToySprite(slice(input.bytes,toyResource(rows,args.resource)),args,args.frame===undefined?null:await context.palette());
  }
  if(name==='inspect_asset'&&input.previewOnly)return inspectAsset(input,args);
  requireValue(Boolean(input.petz4)===legacy,'This template is for a different game target.');
  requireValue(!input.previewOnly,'Custom items are for preview only.');
  if(legacy)verifyLegacyTemplate(input);
  if(name==='inspect_asset')return inspectAsset(input,args);
  if(name==='extract_bitmap'){
   const row=bitmapResource(moduleRows(input),args.resource);
   return stage({kind:'texture',name:fileName(args.name,'texture'),...extractBitmap(slice(input.bytes,row))});
  }
  if(legacy){
   requireValue(name==='edit_asset'&&args.breedName===undefined&&args.breedId===undefined&&args.breedDisplayName===undefined&&args.textures===undefined&&args.appearance===undefined,
    'Petz 4 templates support colors, numeric appearance fields and embedded bitmap pixels only.');
   if(spriteKinds.includes(kind)){
    requireValue(args.breedPicture===undefined,'Choose a breed for the Adoption Center picture.');
    const baseBytes=legacyOriginal(input)??input.bytes;
    const original=importLegacyTemplate(baseBytes,true);
    const edited=await editModule(context,input,args,original);
    return stage(legacyTemplateEdit(input,edited,verifyStandaloneLegacyItem));
   }
   requireValue(args.itemName===undefined&&args.itemId===undefined,'Item identity fields apply to toys and clothes only.');
   const edited=await editModule(context,input,args);
   return stage(legacyTemplateEdit(input,edited,replayResources));
  }
  const original=assetId===undefined?input:await builtIn(kind,input.templateId);
  const breed=breedKinds.includes(kind);
  if(assetId!==undefined){
   if(breed){
    const info=inspectCustomBreedFile(input.name,input.bytes);
    const hosted=PETZ_HOSTED_SPECIES.find(row=>row.original===info.parent);
    const expected=hosted?hosted.breed+hosted.extension:info.parent;
    requireValue(expected===original.name,'Wrong breed parent.');
   }else changedResources(input,original.bytes);
  }
  let edited;
  if(name==='edit_toy_sprites'){
   const spriteEdited=editToy(input,args.frames);
   const rebuilt=rebuildItem(original,input,spriteEdited.bytes,args,context);
   edited={...spriteEdited,...rebuilt};
  }else edited=await editModule(context,input,args,original);
  if(!breed)changedResources(edited,original.bytes);
  return stage({...edited,templateId:original.templateId});
 }
 return {tools,call};
}
