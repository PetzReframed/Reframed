// A player item supplies appearance data for an existing toy or garment.
// Its PE code identifies the stock implementation and is never loaded.
import {customBreedSha256,identityStrings,readItemModule} from './custom-breed-file.js';
import {NATIVE_CLOTHING_CATEGORIES} from './native-clothing-categories.js';
import {NATIVE_LEGACY_TOY_LOAD_INFO,legacyToyChildren,legacyToyChildSprites,validNativeItemId} from './native-legacy-toy-load-info.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from './native-item-code-evidence.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {filmstripSprite,validateToySprite} from './browser-item-sprites.js';
import {isNativeResourceName,validateNativeResourceBitmap} from './native-resource-inspection.js';
import {localFileNameWith} from '../shared/browser-local-files-core.js';
import {
 compileReframedItemToPe,
 inspectReframedItem,
 isReframedItemBytes,
 prepareReframedItemResources,
 serializeReframedItem,
} from './reframed-item-format.js';
export {compileReframedItemToPe,isReframedItemBytes,serializeReframedItem} from './reframed-item-format.js';

// Only data fields set by item initializers can be overridden. Keep the
// sprite class, toy category, identity and state under game control.
export const itemAdjectiveFields=Object.freeze({
 color:6,material:7,weight:8,9:9,10:10,11:11,12:12,14:14,19:19,20:20,
 22:22,23:23,24:24,25:25,26:26,27:27,32:32,34:34,35:35,36:36
});
export function itemAdjectiveRange(key){
 return key==='color'?[-1,11]:key==='material'?[-1,26]:[0,100];
}
export function checkedItemAdjectives(kind,values){
 if(!['toy','clothes'].includes(kind)||!values||Object.getPrototypeOf(values)!==Object.prototype||!Object.keys(values).length)
  throw Error('Supply toy or clothing adjectives.');
 for(const [key,value] of Object.entries(values)){
  const [min,max]=itemAdjectiveRange(key);
  if(!Object.hasOwn(itemAdjectiveFields,key)||!Number.isInteger(value)||value<min||value>max)
   throw Error('Invalid item adjective '+key+'.');
 }
 return {...values};
}

export function itemAdjectiveRows(container,values){
 if(values===undefined)return [];
 const kind=container.startsWith('Clothes/')?'clothes':'toy';
 return Object.entries(checkedItemAdjectives(kind,values)).map(([key,value])=>[itemAdjectiveFields[key],value]);
}

// These Petz 4 edits changed the program as well as the artwork. A known
// digest selects only a built-in behavior. Require its named filmstrips
// and matching descriptors below. Never run code from the supplied file.
const phaserProgram='eab2cff58ea9732f5fcc04f98da2dcd5fca4a8360914a44d868ef48fac1ee028';
const sleepRayProgram='cc80d634708b3bfc86a1e5ca7dcdce09f587608965da1885f343c83be2a5c9e7';
const cargoMoonBallProgram='c319b78c6bbcf45cc99c0aeacc4666e73f2d0f0cb0cce2a8df4ffbc7dafe9984';
const atomicBallProgram='7608b45605e18af20c4019a885a632ce647c5d677c9777c8e5f0e5e895d8b719';
const legacyToyPrograms=new Map([
 ['f48c34d55b64659459850ba5733cecad854d39baf90cbd5106c65f7a5ef584be','Wool Chew Doll'],
 ['582c085e95624c535e185ad9b140cbf9ef0d0b609e3b60d0b947e64605156f7f','Coal Bag'],
 ['acb133dd2f3aa1e9a3c0da2cae0b8a9c330d5126ddc5c3be0284a9e5f34e0b7b','Leprechaun'],
 ['4b262b6553b218d2911d68a395405e97226875565e767d8e4d56a8276351a9da','Leprechaun'],
 ['11110fdc5b92b542dc2df36e8a7625f5ad35c9f109598be9e0d8ce5038c7020a','Chewy Sneaker'],
 ['bbcde8536e61b94d9976197ef9301483981fb82dbe659e184781516278e3d37d','Bone Treat Box'],
 ['a1b869db67b3f69e042e53989aecc51074007b56aba5e4be8b048d3876ccd21c','Coal Bag'],
 [cargoMoonBallProgram,'Bone'],
 [atomicBallProgram,'Rubber Star Ball'],
 [phaserProgram,'Water Spray Bottle'],
 [sleepRayProgram,'Water Spray Bottle']
]);
const legacyToyAdjectives=new Map([
 [cargoMoonBallProgram,Object.freeze({color:6,material:9,9:45,10:1,23:20,25:95,26:95})],
 [atomicBallProgram,Object.freeze({color:5,material:9})]
]);

const stock=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>!row.petz4);
const lower=value=>value.toLowerCase();
const same=(a,b)=>lower(a)===lower(b);
const slice=(bytes,row)=>bytes.subarray(row.offset,row.offset+row.size);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const visuals=new Set(['LNZ','CLZ','BMP','SPR']);

export class ItemFileError extends Error{
 constructor(code,message){super(message);this.name='ItemFileError';this.code=code;this.detail=message;}
}
function check(ok,code,message){if(!ok)throw new ItemFileError(code,message);}

export function stockItemById(id){
 return stock.find(row=>row.id===id||row.variantIds?.includes(id));
}

// Renamed Petz 4 clothes can share the exact same program and carry new
// names in every resource. The export directory still names the original
// garment. Use that name only to choose among verified program matches.
function exportName(bytes,sections){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const directory=view.getUint32(60,true)+24+96;
 const rva=view.getUint32(directory,true),size=view.getUint32(directory+4,true);
 const section=sections.find(s=>s.rva<=rva&&rva+size<=s.rva+s.rawSize);
 if(!section||size<40)return;
 const start=section.offset+rva-section.rva;
 const offset=view.getUint32(start+12,true)-rva;
 if(offset<40||offset>=size)return;
 const name=bytes.subarray(start+offset,start+Math.min(size,offset+97)),end=name.indexOf(0);
 if(end>0)return String.fromCharCode(...name.subarray(0,end));
}

function moduleData(bytes){
 let module;
 try{module=readItemModule(bytes);}catch{throw new ItemFileError('file','The toy or clothing file is damaged or too large.');}
 const code=module.sections.filter(section=>section.name==='.text');
 check(code.length===1,'program','Missing or ambiguous item program.');
 const {offset,virtualSize,rawSize}=code[0],size=Math.min(virtualSize,rawSize);
 check(size>0,'program','Missing item program.');
 const sha256=customBreedSha256(bytes.subarray(offset,offset+size));
 const rows=new Map();
 let total=0;
 for(const row of module.resources){
  const {type,name,language}=row,key=type+':'+name.toUpperCase();
  if(!visuals.has(type)&&type!=='FLH'&&type!=='FLM'&&key!=='6:63'&&key!=='10:1003')continue;
  total+=row.size;
  check(isNativeResourceName(name)&&/^\d{1,5}$/.test(language)&&Number(language)<=65535&&
   row.size>0&&total<=bytes.length&&!rows.has(key)&&module.sections.some(s=>!(s.flags&0x20000000)&&
    s.offset<=row.offset&&row.offset+row.size<=s.offset+s.rawSize),'resource','Invalid or duplicate item resource.');
  rows.set(key,row);
 }
 return {sha256,rows,sections:module.sections};
}

export function itemNameWithId(name,id){
 const suffix=' ('+id+')',extension=name.slice(-4);
 return name.slice(0,-4).slice(0,(extension==='.toy'?96:34)-suffix.length).trimEnd()+suffix+extension;
}

function identify(filename,bytes,stored=false){
 const extension=typeof filename==='string'&&/\.(toy|clo)$/i.exec(filename)?.[0].toLowerCase();
 check(extension,'file','Choose a .toy or .clo file.');
 const toy=extension==='.toy',kind=toy?'toy':'clothes',directory=toy?'Toyz':'Clothes';
 const {sha256,rows,sections}=moduleData(bytes);
 const block=rows.get('6:63'),record=rows.get('10:1003');
 check(block&&block.size<=8192&&record?.size>=76,'identity','Missing item name or ID.');
 let strings;
 try{strings=identityStrings(slice(bytes,block));}catch{throw new ItemFileError('identity','Invalid item names.');}
 const stem=strings.get(1001),sourceKey=strings.get(1002)??'';
 check(stem&&/^[\x20-\x7e]+$/.test(stem)&&!/[\\/]/.test(stem),'name','Invalid item name in string 1001.');
 let name=stem+extension,container=directory+'/'+name;
 try{localFileNameWith(name,extension,{reserved:/^mod_/i});}catch{throw new ItemFileError('name','Choose a shorter, valid item name in string 1001.');}
 const data=new DataView(bytes.buffer,bytes.byteOffset+record.offset,record.size);
 const count=data.getInt32(0,true),id=data.getInt32(68,true),flags=data.getInt32(72,true);
 check(count>=1&&record.size===4+72*count,'identity','Invalid item record count.');
 check(validNativeItemId(kind,id),'id','The item ID does not match its file type.');
 if(toy&&sha256==='ce6a791586a5d2fdb51b7d67a699c90ba3f36f8e270dff85652ef69a32d1aa4c')
  throw new ItemFileError('program','This toy is for Babyz. Choose the Petz version.');
 const legacy=toy&&legacyToyPrograms.get(sha256);
 const matches=NATIVE_ITEM_CODE_EVIDENCE.filter(row=>legacy?row.petz4&&row.templateId==='Toyz/'+legacy+'.toy':
  row.sha256===sha256&&row.templateId.startsWith(directory+'/'));
 check(matches.length,'program','This item does not use a supported game template.');
 // Some families share their program. An original ID or an internal resource
 // key disambiguates them, even when the displayed filename has changed.
 const internal=String.fromCharCode(...slice(bytes,record).subarray(4,36)).split('\0',1)[0];
 const hasResource=key=>toy?rows.has('LNZ:'+key)||rows.has('SPR:'+key)||rows.has('FLH:'+key):rows.has('CLZ:'+key);
 const byResource=matches.filter(row=>row.key&&hasResource(row.key.toUpperCase()));
 let parent=matches.find(row=>row.id===id&&same(row.templateId,container))??
  matches.find(row=>row.key&&same(row.key,sourceKey))??matches.find(row=>row.id===id)??
  matches.find(row=>same(row.templateId,container))??matches.find(row=>row.key&&same('Sprite_'+row.key,internal))??
  (byResource.length===1?byResource[0]:matches.length===1?matches[0]:null);
 if(!parent&&!stockItemById(id)&&sourceKey&&hasResource(sourceKey.toUpperCase())){
  const exported=exportName(bytes,sections);
  const named=matches.filter(row=>same(row.templateId,directory+'/'+exported));
  if(named.length===1)parent=named[0];
  else if(toy&&exported&&same(exported,name)&&matches.every(row=>!legacyToyChildren.has(row.templateId)&&(stock.find(s=>s.templateId===row.templateId)?.flags??0)&2))
   parent=matches[0];
 }
 check(parent,'program','The original item template is ambiguous.');
 const {templateId,petz4=false}=parent,original=stock.find(row=>row.templateId===templateId);
 check(original,'program','The original item template is unavailable.');
 const replaces=id===parent.id||id===original.id;
 const child=toy&&legacyToyChildren.get(templateId);
 let childKey;
 if(legacy||child&&!replaces){
  const hasStrip=key=>petz4?rows.has('FLH:'+key.toUpperCase())&&rows.has('FLM:'+key.toUpperCase()):
   rows.has('SPR:'+key.toUpperCase())||rows.has('FLH:'+key.toUpperCase())&&rows.has('FLM:'+key.toUpperCase());
  const hasMain=sourceKey&&(hasStrip(sourceKey)||[...rows.keys()].some(k=>k.startsWith('LNZ:')));
  check(count===(child?2:1)&&(flags&~128)===original.flags&&(flags&2)&&same(internal,'Sprite_'+sourceKey)&&
   hasMain&&hasStrip(sourceKey+'_AWAY'),'identity','Missing or mismatched toy filmstrips.');
  if(child){
   const second=String.fromCharCode(...slice(bytes,record).subarray(76,108)).split('\0',1)[0];
   const childFlags=data.getInt32(144,true);
   childKey=second.slice(7);
   const childPairs=legacyToyChildSprites(templateId,childKey);
   check(/^Sprite_/i.test(second)&&(childFlags===0||childFlags===1)&&childKey&&childPairs&&
    childPairs.every(([,candidateChild])=>!same(candidateChild,sourceKey)&&!same(candidateChild,sourceKey+'_AWAY')&&hasStrip(candidateChild)),
    'identity','Missing or mismatched child toy filmstrip.');
  }
 }
 if(replaces){
  container=templateId;
  name=templateId.slice(directory.length+1);
 }else{
  check(!stockItemById(id)&&!NATIVE_LEGACY_TOY_LOAD_INFO.some(row=>row.records.some(item=>item.id===id)),'id','This ID belongs to another game item.');
  check((childKey||count===1&&!original.variantIds?.length)&&(original.flags&2)&&(flags&2),
   'closet','Choose a supported item offered in the closet.');
  // A clone may retain its original display string. Prefer a safe distinct
  // download name. Give otherwise identical names a stable ID suffix.
  const taken=name=>stock.some(row=>same(row.templateId,directory+'/'+name))||
   NATIVE_LEGACY_TOY_LOAD_INFO.some(row=>same(row.container,directory+'/'+name));
  // Once installed, the catalog path is used by saved games. An update
  // to the same custom ID can change its internal name without moving it.
  if(stored||taken(name)){
   const supplied=filename.slice(0,-4)+extension;
   name=itemNameWithId(name,id);
   if((toy||supplied.length<=38)&&/^[\x20-\x7e]+$/.test(supplied)&&!/[\\/]/.test(supplied)&&!taken(supplied)){
    try{name=localFileNameWith(supplied,extension,{reserved:/^mod_/i});}catch{}
   }
   container=directory+'/'+name;
  }
  check(!taken(name),'name','Choose a distinct item name.');
 }
 // A saved garment path has 64 bytes including the directory and NUL.
 check(toy||name.length<=38,'name','Use at most 34 characters for the clothing name.');
 const info={kind,folder:lower(directory),name,id:replaces?original.id:id,flags,container,path:'C:\\Petz\\Resource\\'+directory+'\\'+name,
  templateId,originalId:original.id,key:original.key,petz4,source:parent.shared?'Petz 4 / 5':petz4?'Petz 4':'Petz 5',replaces:replaces?name:null};
 // The phasers share a program. The two descriptor keys distinguish
 // who can fire them, even when File Manager renames the download.
 if(sha256===phaserProgram||sha256===sleepRayProgram){
  const pair=sourceKey.toUpperCase()+'/'+childKey.toUpperCase();
  const effect=sha256===sleepRayProgram?(pair==='SLPY_S1/SLPM_S1'?'sleep':null):
   pair==='DSPN_P1/MIST_W1'?'playerCase':pair==='DSPN_P2/MIST_P2'?'petCase':null;
  check(effect&&!replaces,'identity','This ray needs its own toy ID and original sprite keys.');
  info.sprayEffect=effect;
 }else if(legacy){
  info.behavior=legacy;
  const adjectives=legacyToyAdjectives.get(sha256);
  if(adjectives)info.adjectives={...adjectives};
 }
 return {info,sourceKey,childKey,rows,parent};
}

export function inspectItemFile(name,bytes,stored=false){
 if(isReframedItemBytes(bytes))return inspectReframedItem(name,bytes,stored).info;
 return identify(name,bytes,stored).info;
}

// Replay simple appearance edits against the original definitions. Retain
// the game's attachment indices, category choices and variation control flow.
// Formatting and comments need not match after a resource editor repacks a file.
const color=[-1,255],position=[-250,250],size=[-40,200],scale=[30,200];
const fields={
 'default scales':{0:scale},
 'ballz info':{0:color,1:color,2:color,5:size},
 'add ball':{1:position,2:position,3:position,4:color,5:color,10:[1,200]},
 'move':{1:position,2:position,3:position},
 'paint ballz':{1:[1,200],2:[-1,1],3:[-1,1],4:[-1,1],5:color,6:color},
 'linez':{3:color,4:color,5:color},
 'flat clothing':{1:color,2:color,5:size},
 'add clothing':{1:position,2:position,3:position,4:color,5:color,9:[0,200]}
};
const texture=/^(?:\\?[a-z0-9_-]+\\)*[a-z0-9_-]{1,96}\.bmp\s+(\d{1,3})(?:\s+256(?:\s*,\s*|\s+)256)?$/i;
function definitionRows(bytes,type){
 check(bytes.length<=256*1024&&!bytes.some(b=>b<32&&b!==9&&b!==10&&b!==13),'appearance','Invalid item definition text.');
 const source=new TextDecoder('latin1').decode(bytes),rows=[];
 let section='',part=0,gap=false,prevEnd=0;
 for(const {0:line,index} of source.matchAll(/[^\r\n]+/g)){
  if(rows.length&&/\n[ \t\r]*\n/.test(source.slice(prevEnd,index)))gap=true;
  prevEnd=index+line.length;
  if(!line.trim()){if(rows.length)gap=true;continue;}
  const text=line.split(/;|\/\//,1)[0].trim();
  if(!text)continue;
  check(text.length<=1024&&rows.length<4096,'appearance','The item definition exceeds the supported size.');
  const heading=/^\[([^\]]+)\]/.exec(text);
  if(heading){section=lower(heading[1].trim());part=0;}
  let table=section;
  if(type==='CLZ'){
   if(/^end$/i.test(text))part++;
   else if(/^[a-z]/i.test(text)&&!text.includes('.'))part=0;
   if(section==='flat clothing'&&part===2)table='paint ballz';
   else if(section==='flat clothing'&&part===3||section==='add clothing'&&part===2)table='linez';
   else if(part!==1)table='';
  }
  if((section==='texture list'||type==='CLZ'&&part===0)&&texture.test(text))table='texture list';
  rows.push({text,table,gap,offset:index+line.indexOf(text)});
  gap=false;
 }
 return rows;
}
function validTexture(text){
 const mode=Number(texture.exec(text)?.[1]);
 // Native texture rows use a 260-byte path and treat any end prefix as the terminator.
 return (mode===0||mode===1||mode>=10&&mode<=149)&&text.search(/\s/)<260&&!/^end/i.test(text);
}
function compatible(row,other){
 const {text,table}=row;
 if(table!==other.table)return false;
 if(text===other.text)return true;
 if(table==='texture list')return texture.test(text)&&validTexture(other.text);
 if(!Object.hasOwn(fields,table))return false;
 const a=text.split(/[\s,]+/),b=other.text.split(/[\s,]+/);
 // The short row before the balls holds scales and optional counts.
 // Never interpret its counts as editable coordinates or colors.
 const dimensions=table==='add clothing'&&a.filter(Boolean).length<=5;
 const ranges=dimensions?{1:scale,2:[1,200]}:fields[table];
 return a.length===b.length&&a.every((token,index)=>{
  if(token===b[index])return true;
  const range=ranges[index],value=Number(b[index]);
  return range&&Number.isFinite(Number(token))&&/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(b[index])&&
   (Number.isInteger(value)||table==='paint ballz'&&index>=2&&index<=4)&&value>=range[0]&&value<=range[1];
 });
}
const fuzz=[-1,7],outline=[-2,64],group=[-1,14];
const toyColor=[-100,255],toySize=[-100,250],movePosition=[-1000,1000];
function checkRow(text,ranges,min=ranges.length){
 const tokens=text.split(/\s*,\s*|\s+/),values=tokens.map(Number);
 check(values.length>=min&&values.length<=ranges.length&&tokens.every((s,i)=>
  /^[+-]?(?:0|[1-9]\d*)$/.test(s)&&values[i]>=ranges[i][0]&&values[i]<=ranges[i][1]),'appearance','Invalid item geometry row.');
 return values;
}
function checkLines(lines,count,lineColor=color,maxEndpoint=count-1){
 const endpoint=[0,maxEndpoint],links=new Uint8Array(maxEndpoint+1);
 for(const row of lines){
  const [a,b]=checkRow(row,[endpoint,endpoint,fuzz,lineColor,lineColor,lineColor,[0,200],[0,200],[-2,64],[-1,1],[-1,1],[-1,1]],8);
  check(a!==b&&++links[a]<=32&&++links[b]<=32,'appearance','Invalid item line connections.');
 }
}
function checkPaintBall(text,count,slot){
 const tokens=text.split(/\s*,\s*|\s+/);
 const ranges=[[0,count-1],[1,250],[-100,100],[-100,100],[-100,100],toyColor,toyColor,fuzz,[-4,64],group,slot,[0,1],toyColor,toyColor,toyColor,toyColor];
 check(tokens.length>=10&&tokens.length<=ranges.length,'appearance','Invalid item paint row.');
 for(let i=0;i<tokens.length;i++){
  const s=tokens[i],value=Number(s),float=i>=2&&i<=4;
  check((float?/^[+-]?(?:(?:0|[1-9]\d*)(?:\.\d*)?|\.\d+)$/:/^[+-]?(?:0|[1-9]\d*)$/).test(s)&&
   Number.isFinite(value)&&value>=ranges[i][0]&&value<=ranges[i][1],'appearance','Invalid item paint row.');
 }
}

// A separate closet item can supply one complete Add Clothing model. The
// first ball hangs from the pet. All other references are garment-local.
function remodelClothing(rows){
 const text=rows.map(row=>row.text.replace(/\s+/g,' '));
 const valid=ok=>check(ok,'appearance','Invalid added clothing model or attachment.');
 const end=text.flatMap((s,i)=>lower(s)==='end'?[i]:[]);
 valid(end.length===3&&end[2]===text.length-1&&end[0]>=2&&NATIVE_CLOTHING_CATEGORIES.includes(text[1]));
 const textures=text.slice(2,end[0]);
 valid(textures.length<=16&&textures.every(validTexture));
 // The native input stream treats a leading zero as octal.
 valid(text.slice(2).every(s=>!/(?:^|[\s,])[+-]?0\d/.test(s)));
 // A final comma terminates a native integer. Keep missing interior values invalid.
 for(let i=end[0]+1;i<end[2];i++)if(/\d\s*,$/.test(text[i]))text[i]=text[i].slice(0,-1).trimEnd();
 const balls=text.slice(end[0]+1,end[1]),lines=text.slice(end[1]+1,end[2]);
 // A second #2.A can reuse the size selection for the attachment before
 // the closing ##. In either spelling each species needs one of each row.
 function pair(dimensions){
  if(balls[0]!=='#2.A'){
   valid(balls.length>0);
   const row=balls.shift();
   return [row,row];
  }
  valid(balls[2]==='#1'&&(balls[4]==='##'||dimensions&&balls[4]==='#2.A'));
  const rows=[balls[1],balls[3]];
  balls.splice(0,balls[4]==='##'?5:4);
  return rows;
 }
 // The optional -1 -1 pair keeps all balls and lines. Explicit counts
 // would resize the geometry when the garment is attached to a pet.
 const sizes=pair(true).map(row=>{
  const values=checkRow(row,[scale,scale,[1,200],[-1,-1],[-1,-1]],3);
  valid(values.length===3||values.length===5);
  return values[2];
 });
 const slot=[-1,textures.length-1],clothingOutline=[-2,64];
 const anchors=pair(false).map((row,i)=>
  checkRow(row,[[-66,66],position,position,position,color,color,fuzz,group,clothingOutline,[1-sizes[i],200],slot]).slice(1,4));
 // The pet and its other garments share the added-ball and line storage.
 valid(balls.length<64&&lines.length<=128);
 const points=[[0,0,0]];
 for(const row of balls){
  const values=checkRow(row,[[0,points.length-1],position,position,position,color,color,fuzz,group,clothingOutline,[0,200],slot]);
  const point=points[values[0]].map((v,i)=>v+values[i+1]);
  valid(anchors.every(anchor=>point.every((v,i)=>Math.abs(v+anchor[i])<=512)));
  points.push(point);
 }
 checkLines(lines,points.length);
 // The native parser compares section names case-sensitively and
 // a blank line ends a section. Give it exactly the validated model.
 text[0]='[Add Clothing]';
 return new TextEncoder().encode(text.join('\r\n')+'\r\n');
}

// A self-contained toy can replace painted details with actual geometry.
// Keep the skeleton used by its animation. Only the extra balls, their lines,
// paint marks, moves, omissions and appearance can change independently.
const toySections=new Map([
 ['num ballz','[Num Ballz]'],
 ['lnz version','[Lnz Version]'],
 ['key balls','[Key Balls]'],
 ['default scales','[Default Scales]'],
 ['draw linez before ballz','[Draw Linez Before Ballz]'],
 ['no texture rotate','[No Texture Rotate]'],
 ['add ball','[Add Ball]'],
 ['omissions','[Omissions]'],
 ['move','[Move]'],
 ['linez','[Linez]'],
 ['ballz info','[Ballz Info]'],
 ['texture list','[Texture List]'],
 ['paint ballz','[Paint Ballz]'],
]);
function remodelToy(before,after,custom=false){
 function sections(rows,exact){
  const parts=new Map();
  for(const {text,table,gap} of rows){
   if(!toySections.has(table))return null;
   if(text[0]==='['){
    if(parts.has(table)||(exact?text!==toySections.get(table):lower(text)!=='['+table+']'))return null;
    parts.set(table,[]);
   }else{
    const variation=table==='paint ballz'&&/^#(?:[1-9]\d*(?:\.[a-z])?|#)$/i.test(text);
    if(!parts.has(table)||text.startsWith('#')&&!variation||exact&&gap)return null;
    parts.get(table).push(text);
   }
  }
  return parts;
 }
 const base=sections(before,false),model=sections(after,true);
 if(!base||!model)return false;
 const fail=message=>{throw new ItemFileError('appearance',message);};
 const list=key=>model.get(key)??[];
 const n=Number(base.get('num ballz')?.[0]);
 if(!Number.isInteger(n)||n<1||n>512||base.get('ballz info')?.length!==n||
    list('num ballz').length!==1||list('num ballz')[0]!==String(n)||list('ballz info').length!==n)return false;
 const version=list('lnz version');
 if(version.length>1)fail('Invalid toy LNZ version.');
 if(version.length===1)checkRow(version[0].split(/\s/)[0],[[1,2]]);
 const drawOrder=list('draw linez before ballz');
 if(drawOrder.length>1)fail('Invalid toy draw order.');
 if(drawOrder.length===1)checkRow(drawOrder[0].split(/\s/)[0],[[0,1]]);
 // The native reader ignores annotations like "head" after a single integer.
 const keys=base.get('key balls')??[];
 if(keys.length!==list('key balls').length||keys.some((key,i)=>key.split(/\s/)[0]!==list('key balls')[i].split(/\s/)[0]))return false;
 const scales=list('default scales');
 if(scales.length!==(base.get('default scales')?.length??0))return false;
 for(const line of scales)checkRow(line.split(/\s/)[0],[scale]);
 const textures=list('texture list');
 if(textures.length>16||textures.some(text=>!validTexture(text)))fail('Unknown toy texture.');
 const slot=[-1,textures.length-1];
 for(const row of list('ballz info'))checkRow(row.replace(/\s+[a-z][a-z0-9_-]*$/i,''),[toyColor,toyColor,toyColor,fuzz,outline,toySize,group,slot]);
 const extra=list('add ball'),lines=list('linez'),paints=list('paint ballz'),omissions=list('omissions'),moves=list('move'),noRotate=list('no texture rotate'),count=n+extra.length;
 // Native Add Ball storage has 445 records. Each line index is one byte,
 // with 32 available slots per endpoint in the native adjacency table.
 if(extra.length>445||count>512||lines.length>256||paints.length>512||omissions.length>count||moves.length>512||noRotate.length>count)
  fail('Too many extra balls or lines.');
 const points=Array.from({length:n},()=>[0,0,0]);
 for(const row of extra){
  const values=checkRow(row,[[0,points.length-1],position,position,position,toyColor,toyColor,toyColor,
    fuzz,group,outline,toySize,[0,20],[0,0],slot,[-1,n-1]],11);
  const point=points[values[0]].map((v,i)=>v+values[1+i]);
  if(point.some(v=>Math.abs(v)>512))fail('An extra ball is too far from its base.');
  points.push(point);
 }
 for(const row of omissions)checkRow(row,[[0,count-1]]);
 for(const row of noRotate)checkRow(row,[[0,count-1]]);
 for(const row of moves)checkRow(row,[[0,n-1],movePosition,movePosition,movePosition,[0,n-1]],4);
 checkLines(lines,count,toyColor,custom?Math.min(511,n+444):count-1);
 let openVariation=false;
 for(const row of paints){
  if(row==='##'){if(!openVariation)fail('Invalid item paint variation.');openVariation=false;continue;}
  if(row.startsWith('#')){openVariation=true;continue;}
  checkPaintBall(row,count,slot);
 }
 if(openVariation)fail('Invalid item paint variation.');
 return true;
}
function prepareDefinition(original,candidate,type,custom){
 const before=definitionRows(original,type),after=definitionRows(candidate,type);
 if(type==='CLZ'&&custom&&lower(before[0]?.text??'')==='[add clothing]'&&lower(after[0]?.text??'')==='[add clothing]'&&
    (before.length!==after.length||before.some((row,i)=>!compatible(row,after[i]))))return remodelClothing(after);
 if(type==='LNZ'&&(before.length!==after.length||before.some((r,i)=>!compatible(r,after[i])))&&remodelToy(before,after,custom))return;
 // Paint rows do not allocate attachment IDs. Permit a changed number
 // of marks anchored to the same balls and texture slots as the template.
 const mark=row=>type==='LNZ'&&row?.table==='paint ballz'&&/^\d/.test(row.text);
 for(let i=0,j=0;i<before.length||j<after.length;){
  if(mark(before[i])){
   const start=i;
   while(mark(before[i]))i++;
   const marks=before.slice(start,i);
   while(mark(after[j])){
    check(marks.some(row=>compatible(row,after[j])),'appearance','The paint row uses an unsupported ball, texture or value.');
    j++;
   }
  }else{
   check(before[i]&&after[j]&&compatible(before[i],after[j]),'appearance','Keep the original item definition structure and attachment references.');
   i++;j++;
  }
 }
 // Blank lines end native sections. Replay compatible edits in the
 // template's layout so an extra blank cannot hide the size row and a
 // missing blank cannot turn unused text into remaps (Elephant Nose).
 if(type==='CLZ'){
  const parts=[];
  let start=0;
  for(const [i,row] of before.entries()){
   const edit=after[i];
   if(row.text===edit.text)continue;
   parts.push(original.subarray(start,row.offset),candidate.subarray(edit.offset,edit.offset+edit.text.length));
   start=row.offset+row.text.length;
  }
  parts.push(original.subarray(start));
  return joinClothingParts(parts);
 }
}

export function prepareItemDefinition(original,candidate,type,custom){
 return prepareDefinition(original,candidate,type,custom);
}

// Petz 4 only had Pant. Keep the longer garment's Petz 5 slot so saved
// outfits and the closet agree, then check every other row as usual.
function upgradePants(original,bytes){
 const decoder=new TextDecoder('latin1');
 if(!/^[ \t]*Pant_Long[ \t]*(?:;|\/\/|$)/m.test(decoder.decode(original)))return bytes;
 const slot=/^[ \t]*Pant(?=[ \t]*(?:;|\/\/|$))/m.exec(decoder.decode(bytes));
 if(!slot)return bytes;
 const offset=slot.index+slot[0].length,result=new Uint8Array(bytes.length+5);
 result.set(bytes.subarray(0,offset));
 result.set(new TextEncoder().encode('_Long'),offset);
 result.set(bytes.subarray(offset),offset+5);
 return result;
}

// Resource lookup uses the filename stem, but the texture cache compares
// the path without checking which garment supplied it. Give each embedded
// pattern a private path while keeping its resource name and mode intact.
export function clothingPictures(definition,file,pictures,edits,type='CLZ'){
 const parts=[],folder=type==='LNZ'?'\\Toyz\\':'\\Clothes\\';
 let start=0;
 for(const {table,text,offset} of definitionRows(definition,type)){
  if(table!=='texture list')continue;
  const path=text.split(/\s/,1)[0],name=path.slice(path.lastIndexOf('\\')+1,-4);
  const picture=pictures.get(name.toUpperCase());
  if(!picture)continue;
  if(!picture.path){
   if(!picture.bytes){
    const row=picture.row,bytes=slice(file,row);
    try{validateNativeResourceBitmap(bytes);}
    catch{throw new ItemFileError('appearance','Invalid embedded item bitmap '+row.name+'.');}
    picture.bytes=clothingBitmap(bytes);
    edits.push({type:'BMP',name:row.name,language:row.language,bytes:picture.bytes});
   }
   picture.path=new TextEncoder().encode(folder+customBreedSha256(picture.bytes)+'\\'+name+'.bmp');
  }
  parts.push(definition.subarray(start,offset),picture.path);
  start=offset+path.length;
 }
 if(!parts.length)return definition;
 parts.push(definition.subarray(start));
 return joinClothingParts(parts);
}

function joinClothingParts(parts){
 const size=parts.reduce((total,part)=>total+part.length,0);
 check(size<=256*1024,'appearance','The clothing definition is too large.');
 const result=new Uint8Array(size);
 let at=0;
 for(const part of parts){result.set(part,at);at+=part.length;}
 return result;
}

// The texture codec reads a bottom-up BMP file with a full color table.
// Resource editors can also store a packed DIB or a shorter palette.
export function clothingBitmap(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const base=bytes[0]===66&&bytes[1]===77?14:0;
 const width=d.getInt32(base+4,true),height=d.getInt32(base+8,true),colors=d.getUint32(base+32,true)||256;
 const start=base?d.getUint32(10,true):40+4*colors,stride=(width+3)&~3;
 const size=1078+stride*Math.abs(height);
 check(size<=4*1024*1024,'appearance','The embedded clothing texture is too large.');
 if(base&&height>0&&colors===256&&start===1078&&size===bytes.length)return new Uint8Array(bytes);
 const out=new Uint8Array(size),header=new DataView(out.buffer);
 out.set([66,77]);out.set(bytes.subarray(base,base+40+4*colors),14);
 header.setUint32(2,size,true);header.setUint32(10,1078,true);
 header.setUint32(22,Math.abs(height),true);header.setUint32(34,size-1078,true);header.setUint32(46,256,true);
 for(let y=0;y<Math.abs(height);y++){
  const at=start+(height>0?y:-height-1-y)*stride;
  out.set(bytes.subarray(at,at+width),1078+y*stride);
 }
 return out;
}

// A renamed item can rename its inner resource identifiers too. Nothing
// outside known visual rows crosses into the stock provider.
function extractItemResources(candidate,info,bytes,originalModuleBytes,onFallback){
 const stockRow=stock.find(row=>row.templateId===info.templateId);
 check(stockRow&&candidate.info.templateId===info.templateId&&candidate.info.kind===info.kind&&
  candidate.info.id===info.id&&candidate.info.name===info.name,'identity','The item or its original template changed.');
 // A runtime holding decoded resources need not load the full module again.
 let originals=originalModuleBytes;
 if(originals instanceof Uint8Array){
  const source=moduleData(originals);
  check(source.sha256===stockRow.sha256,'identity','Wrong original item template.');
  originals=Array.from(source.rows.values(),row=>({...row,bytes:slice(originalModuleBytes,row)}));
 }
 const pristine=row=>candidate.parent.visualHashes?.[row.type+':'+row.name.toUpperCase()]===customBreedSha256(slice(bytes,row));
 const stockLnzCount=originals.filter(row=>row.type==='LNZ').length;
 const result=[],pictures=new Map();
 if(info.kind==='clothes'||info.kind==='toy'&&stockLnzCount>0){
  const stockPictures=new Set(originals.filter(row=>row.type==='BMP').map(row=>row.name.toUpperCase()));
  const stockToyModule=info.kind==='toy'?NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container===info.templateId):null;
  for(const row of candidate.rows.values()){
   if(row.type!=='BMP'||stockPictures.has(row.name.toUpperCase())||pristine(row))continue;
   const stockBmp=stockToyModule?.resources.find(r=>r.type==='BMP'&&r.name.toUpperCase()===row.name.toUpperCase());
   if(stockBmp&&stockBmp.sha256===customBreedSha256(slice(bytes,row)))continue;
   pictures.set(row.name.toUpperCase(),{row});
  }
 }
 let converted=0;
 const childPairs=candidate.childKey?legacyToyChildSprites(info.templateId,candidate.childKey):null;
 const candidateLnzRows=stockLnzCount===1?[...candidate.rows.values()].filter(row=>row.type==='LNZ'):[];
 const resolve=(type,name)=>{
  if(childPairs){
   const upper=name.toUpperCase();
   for(const [stockChild,candidateChild] of childPairs){
    if(upper===stockChild){const found=candidate.rows.get(type+':'+candidateChild);if(found)return found;}
    if(upper===stockChild+'_AWAY'){const found=candidate.rows.get(type+':'+candidateChild+'_AWAY');if(found)return found;}
   }
  }
  const exact=candidate.rows.get(type+':'+name.toUpperCase());
  if(exact)return exact;
  if(stockRow.key&&candidate.sourceKey&&name.toUpperCase().startsWith(stockRow.key.toUpperCase())){
   return candidate.rows.get(type+':'+(candidate.sourceKey+name.slice(stockRow.key.length)).toUpperCase());
  }
  if(type==='LNZ'&&stockRow.key&&candidate.sourceKey){
   const stockPrefix=stockRow.key.split('_',1)[0].toUpperCase();
   if(stockPrefix.length>=3&&name.toUpperCase()===stockPrefix){
    const byPrefix=candidate.rows.get('LNZ:'+candidate.sourceKey.split('_',1)[0].toUpperCase());
    if(byPrefix)return byPrefix;
   }
  }
  if(type==='LNZ'&&candidateLnzRows.length===1)return candidateLnzRows[0];
 };
 for(const {type,name,language,bytes:original} of originals){
  if(!visuals.has(type)||type==='LNZ'&&info.kind!=='toy'||type==='CLZ'&&info.kind!=='clothes')continue;
  const replacement=resolve(type,name);
  if(type==='SPR'&&!replacement){
   const header=resolve('FLH',name),pixels=resolve('FLM',name);
   if(!header&&!pixels)continue;
   check(header&&pixels&&header.language===pixels.language,'appearance','Incomplete Petz 4 filmstrip '+name+'.');
   // Stock Petz 4 filmstrips already have a converted equivalent.
   if(pristine(header)&&pristine(pixels))continue;
   let sprite;
   try{sprite=filmstripSprite(original,slice(bytes,header),slice(bytes,pixels));}
   catch(error){throw new ItemFileError('appearance','Invalid Petz 4 filmstrip '+name+'. '+error.message);}
   if(equal(original,sprite))continue;
   converted+=sprite.length;
   check(converted<=16*1024*1024,'appearance','The converted filmstrips are too large.');
   result.push({type,name,language,bytes:sprite});
   continue;
  }
  if(!replacement)continue;
  const uploaded=slice(bytes,replacement);
  let edited=type==='CLZ'&&candidate.parent.petz4?upgradePants(original,uploaded):uploaded;
  if(equal(original,edited))continue;
  try{
   if(type==='SPR')validateToySprite(original,edited);
   else if(type==='BMP')validateNativeResourceBitmap(edited);
   else edited=prepareDefinition(original,edited,type,!candidate.info.replaces)??edited;
  }catch(error){
   // A retail Petz 4 picture or definition can differ structurally from
   // the Petz 5 behavior's resources. Only an exact original may fall back.
   if(pristine(replacement)){
    onFallback?.({type,name});
    continue;
   }
   if(error instanceof ItemFileError)throw error;
   throw new ItemFileError('appearance','Invalid '+type+' resource '+name+'.');
  }
  if(type==='BMP'&&(info.kind==='clothes'||info.kind==='toy')){
   edited=clothingBitmap(edited);
   pictures.set(name.toUpperCase(),{bytes:edited});
  }
  result.push({type,name,language,bytes:new Uint8Array(edited)});
 }
 // A pattern can change even when the definition is identical to stock.
 if(pictures.size)for(const {type,name,language,bytes:original} of originals){
  if(type!=='CLZ'&&type!=='LNZ')continue;
  const edit=result.find(row=>row.type===type&&row.name===name);
  const linked=clothingPictures(edit?.bytes??original,bytes,pictures,result,type);
  if(edit)edit.bytes=linked;
  else if(linked!==original)result.push({type,name,language,bytes:linked});
 }
 return result;
}

export function itemResources(info,bytes,originalModuleBytes,onFallback){
 if(isReframedItemBytes(bytes)){
  return prepareReframedItemResources(info.name,bytes,()=>originalModuleBytes,{stored:true}).resources;
 }
 return extractItemResources(identify(info.name,bytes,true),info,bytes,originalModuleBytes,onFallback);
}

// Single-pass item verification and resource delta extraction for startup and live sync.
export function prepareItemResources(name,bytes,resolveTemplate,{stored=true}={}){
 if(isReframedItemBytes(bytes))return prepareReframedItemResources(name,bytes,resolveTemplate,{stored});
 const candidate=identify(name,bytes,stored),fallback=[];
 const resources=extractItemResources(candidate,candidate.info,bytes,resolveTemplate(candidate.info.templateId),row=>fallback.push(row.name));
 return {info:candidate.info,resources,fallback};
}

// Convert a verified PE32 .toy / .clo file into modern reframed-item-v1 JSON or flat ZIP bytes.
export function decompilePeItemToReframed(filename,peBytes,originalModuleBytes,{zip=null,adjectives,palettes}={}){
 const candidate=identify(filename,peBytes,false);
 const resources=extractItemResources(candidate,candidate.info,peBytes,originalModuleBytes);
 return serializeReframedItem({
  info:candidate.info,
  resources,
  sourceKey:candidate.sourceKey,
  childKey:candidate.childKey,
  adjectives,
  palettes,
  zip,
 });
}
