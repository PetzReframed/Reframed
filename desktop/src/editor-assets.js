// Desktop authoring works on copies of shipped templates. Neither a caller-supplied
// resource offset nor executable bytes are an input to these tools.
import {inspectCustomBreedFile,matchBreedProgram,readBreedModule} from '../../web/petz/custom-breed-file.js';
import {replaceBreedLnz} from '../../web/petz/breed-file.js';
import {editToySprite,inspectToySprite,validateToySprite} from './editor-sprites.js';
import {trialToy} from '../../web/petz/browser-asset-trial.js';
import {nativeDefinitionColor} from '../../web/petz/color-state.js';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {checkLocalFile,localFileName} from '../../web/petz/browser-local-files-types.js';
import {paletteFileName,readPaletteFile} from '../../web/shared/browser-palette-file.js';

const modules=['cat','dog','pig','bunny','toy','clothes'];
const kinds=[...modules,'palette','texture'];
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const slice=(bytes,row)=>bytes.subarray(row.offset,row.offset+row.size);
function requireValue(ok,message){if(!ok)throw Error(message);}
function integer(value,min,max){
 requireValue(Number.isInteger(value)&&value>=min&&value<=max,'Expected an integer from '+min+' to '+max+'.');
 return value;
}
function rgb(color){
 requireValue(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color),'Use #RRGGBB colors.');
 return [1,3,5].map(start=>parseInt(color.slice(start,start+2),16));
}
const fileName=(stem,kind)=>{
 requireValue(typeof stem==='string'&&/^[a-z0-9][a-z0-9 _-]{0,62}$/i.test(stem)&&stem.trim()===stem,'Use a short file stem without a path or extension.');
 return localFileName(stem+'.'+(['palette','texture'].includes(kind)?'bmp':kind),kind);
};

// Palette charts and player-supplied pixel grids use the 8-bit BMP accepted
// by File Manager. Rows supplied to the tool start at the top of the image.
function bitmap(colors,rows){
 const height=rows.length,width=rows[0].length,stride=(width+3)&~3;
 const bytes=new Uint8Array(1078+height*stride),d=view(bytes);
 bytes.set([66,77]);d.setUint32(2,bytes.length,true);d.setUint32(10,1078,true);d.setUint32(14,40,true);
 d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 d.setUint32(34,height*stride,true);d.setUint32(46,256,true);
 colors.forEach((color,index)=>{const [r,g,b]=rgb(color);bytes.set([b,g,r,0],54+index*4);});
 rows.forEach((row,index)=>bytes.set(row,1078+(height-index-1)*stride));
 return bytes;
}
function chart(colors){
 requireValue(Array.isArray(colors)&&colors.length===256,'Supply exactly 256 palette colors.');
 return bitmap(colors,Array.from({length:16},(_,y)=>Uint8Array.from({length:16},(_,x)=>16*y+x)));
}
function texture(colors,rows){
 requireValue(colors&&typeof colors==='object'&&!Array.isArray(colors),'Supply a color for each symbol.');
 const keys=Object.keys(colors);
 requireValue(keys.length&&keys.length<=94&&keys.every(key=>/^[!-~]$/.test(key)),'Use one visible ASCII character per color.');
 requireValue(Array.isArray(rows)&&rows.length>0&&rows.length<=256&&typeof rows[0]==='string'&&rows[0].length>0&&rows[0].length<=256,'Supply a grid up to 256 by 256.');
 const indices=new Map(keys.map((key,index)=>[key,index]));
 return bitmap(keys.map(key=>colors[key]),rows.map(row=>{
  requireValue(typeof row==='string'&&row.length===rows[0].length,'Texture rows must be the same width.');
  return Uint8Array.from(row,key=>{
   requireValue(indices.has(key),'A texture symbol has no color.');
   return indices.get(key);
  });
 }));
}

// Only appearance fields are writable. Ball references, scripts, sounds,
// filenames and the control flow of variation blocks stay in the template.
const columns={
 'ballz info':{color:0,outline:1,size:5},
 'add ball':{x:1,y:2,z:3,color:4,outline:5,size:10},
 'paint ballz':{color:5,outline:6},
 'color info override':{color:1},
 'linez':{color:3,leftColor:4,rightColor:5},
 'move':{x:1,y:2,z:3},
 'default scales':{scale:0},
 '256 eyelid color':{color:0},
 'flat clothing':{color:1,outline:2,size:5},
 'add clothing':{x:1,y:2,z:3,color:4,outline:5,size:9},
};
// LNZ and CLZ readers translate four reserved color codes at load time.
// Expose palette indices while keeping the original spelling of untouched rows.
const isColor=field=>field==='outline'||field.toLowerCase().endsWith('color');
function definition(bytes,type){
 const text=decodeLnzText(bytes),sections=new Map();
 let section='',part=0;
 for(const line of text.matchAll(/[^\r\n]+/g)){
  const content=line[0].split(/;|\/\//,1)[0],trimmed=content.trim();
  if(!trimmed||trimmed[0]==='#')continue;
  const heading=/^\[([^\]]+)\]/.exec(trimmed);
  if(heading){section=heading[1].trim().toLowerCase();part=0;continue;}
  if(!Object.hasOwn(columns,section))continue;
  if(type==='CLZ'){
   if(/^end$/i.test(trimmed)){part++;continue;}
   if(/^[a-z]/i.test(trimmed)){part=0;continue;}
   if(part!==1)continue;
  }
  const prefix=content.match(/^[\t ,\d.+-]+/)?.[0]??'';
  const tokens=[...prefix.matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)];
  if(!tokens.length||type==='CLZ'&&tokens.length<8)continue;
  if(!sections.has(section))sections.set(section,[]);
  const fields={};
  for(const [field,index] of Object.entries(columns[section])){
   const token=tokens[index];
   if(!token||!Number.isInteger(Number(token[0])))continue;
   const raw=Number(token[0]),color=isColor(field);
   fields[field]={value:color?nativeDefinitionColor(raw):raw,color,start:line.index+token.index,length:token[0].length};
  }
  sections.get(section).push(fields);
 }
 return {text,sections};
}
function editDefinition(source,resource,colors,changes,fixed){
 const {text,sections}=definition(source,resource.type),edits=new Map();
 for(const rows of sections.values())for(const fields of rows)for(const token of Object.values(fields)){
  if(token.color&&colors.has(token.value))edits.set(token,colors.get(token.value));
 }
 for(const {section,row,field,value} of changes){
  const token=sections.get(section)?.[integer(row,0,4095)]?.[field];
  requireValue(token&&Object.hasOwn(token,'start'),'Unknown editable field. Use inspect_asset to list rows.');
  const limits=field==='scale'?[30,200]:field==='size'?(section.startsWith('add ')?[1,200]:[-40,100]):
   ['x','y','z'].includes(field)?[-250,250]:[0,255];
  edits.set(token,integer(value,...limits));
 }
 const chunks=[];let at=0;
 for(const [token,value] of [...edits].sort(([a],[b])=>a.start-b.start)){
  if(value===token.value)continue;
  requireValue(!token.color||nativeDefinitionColor(value)===value,'This palette index is reserved in definition colors.');
  const next=String(value).padStart(token.length,' ');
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
function sprite(bytes,{colors,copyFrom,frame,original}={}){
 const d=view(bytes),word=offset=>d.getUint32(offset,true);
 const count=integer(word(0),1,256),base=4+count*4;
 let preview=null,pixels=0,frames=0;
 const used=new Set(),changed=new Set();
 for(let i=0;i<count;i++){
  const at=base+word(4+4*i),limit=i+1===count?bytes.length:base+word(8+4*i);
  const header=at+1+(bytes[at]?bytes[at]+1:0);
  requireValue(limit<=bytes.length&&header+8<=limit,'Invalid sprite directory.');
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

function moduleRows({bytes,kind}){
 const module=readBreedModule(bytes);
 if(['cat','dog','pig','bunny'].includes(kind)){
  const {parent}=matchBreedProgram(module,bytes);
  requireValue(kind==='bunny'?parent.name==='Bunny.cat':kind==='pig'?parent.name==='Pig.dog':
   !(parent.flags&8)&&parent.name.toLowerCase().endsWith('.'+kind),'Wrong breed template.');
 }
 const rows=module.resources.filter(row=>['LNZ','CLZ','SPR','BMP'].includes(row.type)||row.type==='6'&&row.name==='63'||row.type==='10'&&row.name==='1003');
 let total=0;
 for(const row of rows){
  total+=row.size;
  requireValue(total<=bytes.length&&module.sections.some(section=>!(section.flags&0x20000000)&&
   section.offset<=row.offset&&row.offset+row.size<=section.offset+section.rawSize),'Invalid resource range.');
 }
 return rows;
}

// RT_STRING block 63 holds the breed's name (1001) and optional display name
// (1004). Repack only that block, keeping every other string and the program.
function newBreed(bytes,rows,name,id){
 const resource=(type,key)=>{
  const row=rows.find(r=>r.type===type&&r.name===key);
  requireValue(row,'Missing breed identity.');
  return slice(bytes,row);
 };
 const block=resource('6','63'),record=resource('10','1003'),strings=view(block);
 const replacement=new Uint8Array(block.length),d=view(replacement);
 let from=0,to=0;
 for(let i=0;i<16;i++){
  const length=strings.getUint16(from,true),end=from+2+length*2;
  const change=i===9||i===12&&length>0;
  requireValue(end<=block.length&&to+2+(change?name.length:length)*2<=block.length,'Choose a breed name no longer than the original.');
  if(change){
   d.setUint16(to,name.length,true);to+=2;
   for(const c of name){d.setUint16(to,c.charCodeAt(0),true);to+=2;}
  }else{replacement.set(block.subarray(from,end),to);to+=end-from;}
  from=end;
 }
 requireValue(record.length===76,'Missing breed ID.');
 block.set(replacement);view(record).setInt32(68,integer(id,1,32767),true);
}

function editModule(template,{colors=[],changes=[],breedName,breedId}){
 requireValue(Array.isArray(colors)&&colors.length<=256&&Array.isArray(changes)&&changes.length<=512,'Too many changes.');
 const map=new Map();
 for(const {from,to} of colors){
  requireValue(!map.has(from),'Only one replacement per color.');
  map.set(integer(from,0,255),integer(to,0,255));
 }
 const {kind}=template,breed=kind==='cat'||kind==='dog';
 let {name}=template,bytes=new Uint8Array(template.bytes);
 const rows=moduleRows({kind,bytes});
 const definitions=rows.filter(row=>row.type===(kind==='clothes'?'CLZ':'LNZ'));
 for(const change of changes)requireValue(definitions.some(row=>row.name===change.resource),'Unknown definition resource.');
 const replacements=[];
 for(const row of definitions){
  const source=slice(bytes,row);
  const edited=editDefinition(source,row,map,changes.filter(change=>change.resource===row.name),!breed);
  if(!edited)continue;
  if(edited.length===source.length)source.set(edited);
  else replacements.push({name:row.name,language:Number(row.language),before:source,after:edited});
 }
 if(map.size&&(kind==='toy'||kind==='clothes')){
  for(const row of rows)if(row.type==='SPR')sprite(slice(bytes,row),{colors:map});
 }
 if(breedName!==undefined||breedId!==undefined){
  requireValue(breed,'Only cat and dog templates can become additional breeds.');
  name=fileName(breedName,kind);
  newBreed(bytes,rows,breedName,breedId);
 }
 if(replacements.length)bytes=replaceBreedLnz(bytes,replacements);
 requireValue(bytes.length!==template.bytes.length||bytes.some((value,index)=>template.bytes[index]!==value),'No editable value changed. Inspect the template for colors and fields.');
 if(breed)inspectCustomBreedFile(name,bytes);
 return {kind,name,bytes};
}

export function inspectAsset(asset,{resource,section:requested,start=0}={}){
 const {kind,name,bytes}=asset;
 requireValue(kinds.includes(kind),'Unknown asset kind.');
 const fileManager=['cat','dog','texture','palette'].includes(kind);
 const summary={kind,name,size:bytes.length,installation:fileManager?'File Manager':'Desktop appearance'};
 if(kind==='texture')return {...summary,...checkLocalFile('textures',name,bytes).info};
 if(kind==='palette'){
  paletteFileName(name);readPaletteFile(bytes);
  return {...summary,colors:256};
 }
 const definitions=[],sprites=[];
 if(resource!==undefined||requested!==undefined){
  requireValue(typeof resource==='string'&&Object.hasOwn(columns,requested),'Supply both a definition resource and section.');
  const item=moduleRows(asset).find(row=>row.name===resource&&(row.type==='LNZ'||row.type==='CLZ'));
  const rows=item&&definition(slice(bytes,item),item.type).sections.get(requested);
  requireValue(rows,'Unknown definition or section.');
  integer(start,0,rows.length-1);
  return {...summary,resource,section:requested,total:rows.length,rows:rows.slice(start,start+64).map((fields,index)=>({
   row:start+index,...Object.fromEntries(Object.entries(fields).map(([key,token])=>[key,token.value]))
  }))};
 }
 for(const row of moduleRows(asset)){
  if(row.type==='LNZ'||row.type==='CLZ'){
   const {sections}=definition(slice(bytes,row),row.type);
   for(const [section,entries] of sections){
    const colors=new Set();
    for(const fields of entries)if(fields.color)colors.add(fields.color.value);
    definitions.push({resource:row.name,section,rows:entries.length,fields:Object.keys(entries[0]),colors:[...colors]});
   }
  }
  if(row.type==='SPR'){
   const {frames,colors}=sprite(slice(bytes,row));
   if(frames)sprites.push({resource:row.name,frames,colors});
  }
 }
 return {...summary,definitions,sprites};
}

const equal=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
// Use only the installed resource directory. Validate repacked toy frames
// and compare the entire file, including the program and other resources.
export function changedResources(asset,templateBytes){
 const {kind,bytes}=asset;
 requireValue(['pig','bunny','toy','clothes'].includes(kind)&&templateBytes.length===bytes.length,'This template requires fixed-size resources.');
 const clean=new Uint8Array(templateBytes),result=[];
 for(const row of moduleRows({kind,bytes:templateBytes})){
  const dest=slice(clean,row),candidate=slice(bytes,row),{type,name,language}=row;
  if(equal(dest,candidate))continue;
  if(type==='SPR'){
   sprite(dest,{copyFrom:candidate});
   if(kind==='toy'&&!equal(dest,candidate)){
    validateToySprite(slice(templateBytes,row),candidate);
    dest.set(candidate);
   }
  }
  else if(type===(kind==='clothes'?'CLZ':'LNZ')){
   const after=definition(candidate,type),changes=[];
   for(const [section,entries] of definition(dest,type).sections){
    entries.forEach((fields,index)=>{
     for(const [field,token] of Object.entries(fields)){
      const value=after.sections.get(section)?.[index]?.[field]?.value;
      if(value!==token.value)changes.push({section,row:index,field,value});
     }
    });
   }
   const edited=editDefinition(dest,row,new Map(),changes,true);
   if(edited)dest.set(edited);
  }
  requireValue(equal(dest,candidate),'Only supported appearance fields and sprite pixels can change.');
  result.push({type,name,language,bytes:dest.slice()});
 }
 requireValue(result.length&&equal(clean,bytes),'The original template and all other resources must be intact.');
 return result;
}

function renderIndexed({width,height,indices,colors},palette){
 const rgba=new Uint8ClampedArray(width*height*4);
 const table=colors?.map(rgb);
 if(!table)requireValue(palette?.length===1024,'This preview needs the game palette.');
 for(let i=0;i<indices.length;i++){
  const index=indices[i];
  if(index<0)continue;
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
 requireValue(matches.length===1,'Choose a unique toy sprite resource.');
 return matches[0];
}
export function renderAsset(asset,{palette,frame=0,templateBytes,resource,sequence}={}){
 const {bytes,kind}=asset;
 if(resource!==undefined||sequence!==undefined){
  requireValue(kind==='toy'&&resource&&sequence,'Choose a toy resource and sequence.');
  return inspectToySprite(slice(bytes,toyResource(moduleRows(asset),resource)),{resource,sequence,frame},palette,true);
 }
 const bitmap=image=>{
  integer(frame,0,0);
  return {...image,frame,frames:1,source:'bitmap',swatches:[]};
 };
 if(kind==='palette')return bitmap(renderIndexed({width:16,height:16,indices:Uint8Array.from({length:256},(_,i)=>i)},readPaletteFile(bytes)));
 if(kind==='texture'){
  const {width,height,bits}=checkLocalFile('textures',asset.name,bytes).info;
  if(bits===8)return bitmap(renderIndexed(indexedBitmap(bytes)));
  const rgba=new Uint8ClampedArray(width*height*4),stride=(width*3+3)&~3;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=54+(height-1-y)*stride+x*3;
   rgba.set([bytes[i+2],bytes[i+1],bytes[i],255],(y*width+x)*4);
  }
  return bitmap({width,height,rgba});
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
   const part=sprite(slice(bytes,row),{frame:frame-frames,original});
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
 if(preview)return {...renderIndexed(preview,palette),...details,source:'sprite'};
 const portrait=rows.find(row=>row.type==='BMP');
 if(portrait)return {...renderIndexed(indexedBitmap(slice(bytes,portrait))),...details,source:'portrait'};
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
const toySelector={templateId:string,assetId:string};
const frameIndex={type:'integer',minimum:0,maximum:1023};
const coordinate={type:'integer',minimum:-1024,maximum:1024};
const dimension={type:'integer',minimum:1,maximum:256};
const toyFrame=object({resource:string,sequence:string,frame:frameIndex,x:coordinate,y:coordinate,
 width:dimension,height:dimension,pixels:{type:'string',minLength:4,maxLength:349528}});
export const assetEditorTools=[
 {name:'inspect_toy_sprites',description:'Choose templateId or assetId. List toy sprite resources, then pass resource to see named sequences and frame bounds. Add sequence and zero-based frame for top-down base64 pixels. indexAlpha uses pairs of palette index and alpha (0 or 255), with a base64 BGRA palette. rgba uses RGBA bytes with alpha 0, 85, 170 or 255.',inputSchema:object({...toySelector,resource:string,sequence:string,frame:frameIndex},[])},
 {name:'edit_toy_sprites',description:'Stage a toy appearance from templateId or assetId. Replace named frames including their transparent outline. Supply x,y (top left), width,height and top-down base64 pixels in the format returned by inspect_toy_sprites. Keep each resource within its original compressed capacity. Behavior and animation names stay unchanged.',inputSchema:object({...toySelector,frames:{type:'array',minItems:1,maxItems:512,items:toyFrame}},['frames'])},
 {name:'list_asset_templates',description:'List built-in Petz templates of one kind. Clothing uses .clo. Only toys marked liveTrial can be used with pen_run. An edit always starts from a template or its staged copy.',inputSchema:object({kind:kindSchema})},
 {name:'inspect_asset',description:'List editable sections and palette indices for a templateId or assetId. Supply resource, section and optional zero-based start for up to 64 rows, including variation branches.',inputSchema:object({...selector,kind:{type:'string',enum:kinds},resource:string,section:{type:'string',enum:Object.keys(columns)},start:{type:'integer',minimum:0,maximum:4095}},['kind'])},
 {name:'edit_asset',description:'Stage a copy of a built-in template or a previous edit. Map palette indices in definitions and indexed item sprites, or change individual numeric fields. Cat and dog edits replace the breed unless you supply both a new breedName no longer than the original and an unused breedId.',inputSchema:object({
  ...selector,colors:{type:'array',maxItems:256,items:object({from:indexSchema,to:indexSchema})},
  changes:{type:'array',maxItems:512,items:object({resource:string,section:{type:'string',enum:Object.keys(columns)},row:{type:'integer',minimum:0,maximum:4095},field:{type:'string',enum:[...new Set(Object.values(columns).flatMap(Object.keys))]},value:{type:'integer',minimum:-250,maximum:255}})},
  breedName:string,breedId:{type:'integer',minimum:1,maximum:32767},
 },['kind'])},
 {name:'create_palette',description:'Stage a Petz palette BMP. Supply a filename without extension. Either provide all 256 colors in index order or changes to individual game palette entries.',inputSchema:object({
  name:string,colors:{type:'array',minItems:256,maxItems:256,items:colorSchema},
  changes:{type:'array',minItems:1,maxItems:256,items:object({index:indexSchema,color:colorSchema})}
 },['name'])},
 {name:'create_texture',description:'Stage a texture bitmap from equally wide rows of pixel symbols, top first. Supply a filename without extension and one #RRGGBB color per symbol.',inputSchema:object({
  name:string,colors:{type:'object',minProperties:1,maxProperties:94,propertyNames:{pattern:'^[!-~]$'},additionalProperties:colorSchema},
  rows:{type:'array',minItems:1,maxItems:256,items:{type:'string',minLength:1,maxLength:256}},
 })},
];

function editToy(input,frames){
 requireValue(Array.isArray(frames)&&frames.length&&frames.length<=512,'Supply 1 to 512 frames.');
 const rows=moduleRows(input).filter(row=>row.type==='SPR'),groups=new Map();
 let length=0;
 for(const frame of frames){
  requireValue(frame&&Object.keys(frame).every(key=>Object.hasOwn(toyFrame.properties,key))&&
   typeof frame.pixels==='string','Invalid toy frame.');
  length+=frame.pixels.length;
  requireValue(length<=900000,'Supply at most 900000 base64 characters per edit.');
  const row=toyResource(rows,frame.resource);
  if(!groups.has(row))groups.set(row,[]);
  groups.get(row).push(frame);
 }
 const bytes=new Uint8Array(input.bytes);
 for(const [row,edits] of groups)editToySprite(slice(bytes,row),edits);
 return {kind:input.kind,name:input.name,bytes};
}

export function createAssetTools(context){
 const tools=assetEditorTools;
 async function palette({colors,changes}){
  if(changes===undefined)return chart(colors);
  requireValue(colors===undefined&&Array.isArray(changes)&&changes.length>0&&changes.length<=256,'Choose palette changes or a complete color table.');
  const base=await context.palette(),seen=new Set();
  requireValue(base instanceof Uint8Array&&base.length===1024,'Missing game palette.');
  const changed=base.slice();
  for(const {index,color} of changes){
   requireValue(!seen.has(index),'Choose one color for each index.');
   const [r,g,b]=rgb(color);
   changed.set([b,g,r,0],4*integer(index,0,255));
   seen.add(index);
  }
  const bytes=chart(Array(256).fill('#000000'));
  bytes.set(changed,54);
  return bytes;
 }
 async function stage(asset){
  const {id,assetId}=await context.stage(asset);
  const result={kind:asset.kind,name:asset.name,size:asset.bytes.length};
  if(typeof id==='string')result.id=id;
  if(typeof assetId==='string')result.assetId=assetId;
  if(typeof asset.templateId==='string')result.templateId=asset.templateId;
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
  if(name==='create_palette'||name==='create_texture'){
   const kind=name==='create_palette'?'palette':'texture';
   const asset={kind,name:fileName(args.name,kind),bytes:kind==='palette'?await palette(args):texture(args.colors,args.rows)};
   inspectAsset(asset);
   return stage(asset);
  }
  const sprites=name==='inspect_toy_sprites'||name==='edit_toy_sprites';
  const {kind=sprites?'toy':undefined,assetId,templateId}=args;
  requireValue(modules.includes(kind)||name==='inspect_asset'&&kinds.includes(kind),'Unsupported asset kind.');
  if(name==='list_asset_templates')return {kind,templates:(await context.templates(kind)).map(({id,name})=>
   kind==='toy'?{id,name,liveTrial:Boolean(trialToy(id))}:{id,name})};
  requireValue((assetId===undefined)!==(templateId===undefined),'Choose exactly one templateId or assetId.');
  const input=assetId===undefined?await builtIn(kind,templateId):await context.get(assetId);
  requireValue(input?.kind===kind,'This asset is not in the selected category.');
  if(name==='inspect_asset')return inspectAsset(input,args);
  if(name==='inspect_toy_sprites'){
   const rows=moduleRows(input).filter(row=>row.type==='SPR');
   if(args.resource===undefined){
    requireValue(args.sequence===undefined&&args.frame===undefined,'Choose a sprite resource.');
    return {resources:rows.map(({name,size})=>({resource:name,capacity:size}))};
   }
   return inspectToySprite(slice(input.bytes,toyResource(rows,args.resource)),args,args.frame===undefined?null:await context.palette());
  }
  const original=assetId===undefined?input:await builtIn(kind,input.templateId);
  const breed=kind==='cat'||kind==='dog';
  if(assetId!==undefined){
   if(breed)requireValue(inspectCustomBreedFile(input.name,input.bytes).parent===original.name,'Wrong breed parent.');
   else changedResources(input,original.bytes);
  }
  const edited=name==='edit_toy_sprites'?editToy(input,args.frames):editModule(input,args);
  if(!breed)changedResources(edited,original.bytes);
  return stage({...edited,templateId:original.templateId});
 }
 return {tools,call};
}
