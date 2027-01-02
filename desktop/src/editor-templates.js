// The editor only sees the installed application's immutable packets. It never
// opens the player's mounted filesystem or turns a template ID into a URL.
import {PETZ_HOSTED_SPECIES} from '../../web/petz/species.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';
import {loadShippedHorseBreedFiles} from '../../web/petz/native-horse-breeds.js';
import {compileReframedBreedToPe,inspectReframedBreed} from '../../web/petz/reframed-breed-format.js';

const root='/api/native-application/';
const digest=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
const validSize=size=>Number.isSafeInteger(size)&&size>0&&size<=128*1024*1024;
const categories=new Map([['Catz/.cat','cat'],['Dogz/.dog','dog'],['Toyz/.toy','toy'],['Clothes/.clo','clothes']]);

async function verify(bytes,size,sha256){
 if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Installed asset size mismatch.');
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==sha256)throw Error('Installed asset checksum mismatch.');
 return bytes;
}

export async function createEditorTemplates({fetchImpl=globalThis.fetch,pictureKeeper,rebuildNativeApplicationJxl}={}){
 async function get(file){
  const response=await fetchImpl(root+file,{mode:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('Could not load an installed Petz asset.');
  return response;
 }
 async function packet(row,extension){
  if(!digest(row?.sha256)||!validSize(row.size)||row.file!==row.sha256+extension)throw Error('Invalid installed asset packet.');
  const response=await get(row.file);
  return verify(new Uint8Array(await response.arrayBuffer()),row.size,row.sha256);
 }
 const manifest=await (await get('manifest.json')).json();
 if(manifest?.format!=='petz-native-application-v2'||!Array.isArray(manifest.bytes?.files)||!manifest.modules)throw Error('Invalid installed Petz manifest.');
 const files=new Map(manifest.bytes.files.map(file=>[file.name,file]));
 if(files.size!==manifest.bytes.files.length)throw Error('Duplicate installed asset packet.');
 const catalog=new Map();
 for(const [id,ref] of Object.entries(manifest.modules)){
  const match=/^(Catz|Dogz|Clothes|Toyz)\/([^\\/:*?"<>|\x00-\x1f]+(\.[a-z]+))$/.exec(id);
  if(!match)continue;
  const [,folder,name,extension]=match,kind=categories.get(folder+'/'+extension);
  if(!kind)continue;
  const animal=PETZ_HOSTED_SPECIES.find(s=>s.engine===kind&&s.original===name);
  catalog.set(id,{kind:animal?.animal??kind,name:animal?animal.breed+animal.extension:name,ref});
 }

 // Small garments and toys share a byte file. Retain only the last verified
 // file and hand out independent copies of the individual module ranges.
 let last,colors,horsesPromise=null,horseCatalog=null;
 async function ensureHorses(){
  const next=new Map();
  let entries=[];
  try{entries=await loadShippedHorseBreedFiles(url=>fetchImpl(url,{mode:'same-origin',redirect:'error'}));}
  catch{entries=[];}
  for(const entry of entries){
   try{
    const info=inspectReframedBreed(entry.fileName,entry.bytes);
    next.set(info.container,{name:info.fileName,parent:info.parent,rawBytes:entry.bytes,compiled:null});
   }catch{}
  }
  horseCatalog=next;
  return next;
 }
 async function range(ref,hash){
  if(!Array.isArray(ref))throw Error('Missing installed asset range.');
  const [name,offset,size]=ref,file=files.get(name);
  if(!validSize(file?.size)||!digest(file.sha256)||!Number.isSafeInteger(offset)||offset<0||
     !validSize(size)||offset+size>file.size||!digest(hash))throw Error('Invalid installed asset range.');
  if(last?.file!==file){
   let bytes=await packet(file.jxl??file,'.bin');
   if(file.jxl)bytes=await verify(await rebuildNativeApplicationJxl(bytes,file.size,pictureKeeper),file.size,file.sha256);
   last={file,bytes};
  }
  return verify(last.bytes.slice(offset,offset+size),size,hash);
 }
 function templates(kind){
  if(kind==='horse'){
   if(!horseCatalog)return (horsesPromise??=ensureHorses()).then(()=>templates('horse'));
   return [...horseCatalog.entries()].map(([id,item])=>({id,name:item.name})).sort((a,b)=>a.name.localeCompare(b.name));
  }
  const list=[];
  for(const [id,item] of catalog)if(item.kind===kind)list.push({id,name:item.name});
  return list.sort((a,b)=>a.name.localeCompare(b.name));
 }
 async function template(kind,id){
  if(kind==='horse'){
   await (horsesPromise??=ensureHorses());
   const item=horseCatalog.get(id);
   if(!item)throw Error('Unknown installed template for this kind.');
   item.compiled??=compileReframedBreedToPe(item.rawBytes,await template('cat','Catz/'+item.parent),{target:'petz5',fileName:item.name});
   return item.compiled.slice();
  }
  const item=catalog.get(id);
  if(!item||item.kind!==kind||!Array.isArray(item.ref)||item.ref.length!==4)throw Error('Unknown installed template for this kind.');
  return range(item.ref,item.ref[3]);
 }
 async function palette(){
  if(!colors){
   const entry=manifest.entries.find(item=>item.key==='palette');
   const data=JSON.parse(new TextDecoder().decode(await packet(entry,'.json')));
   const bitmap=data.resources?.find(row=>row.kind==='BMP'&&row.name==='PALETTE');
   const ref=bitmap?.encoded?.$nativeBytes;
   if(data.format!=='petz-native-palette-v1'||!ref||ref[2]!==bitmap.size)throw Error('Invalid installed game palette.');
   colors=readPaletteFile(await range(ref,bitmap.sha256));
  }
  return colors.slice();
 }
 async function skin(){
  const entry=manifest.entries.find(item=>item.key==='suitcase');
  const data=JSON.parse(new TextDecoder().decode(await packet(entry,'.json')));
  const row=data.files?.find(item=>item.path==='Skinz/Default.bmp'),ref=row?.encoded?.$nativeBytes;
  if(data.scope!=='case-startup-resources'||!ref||ref[2]!==row.size)throw Error('Invalid installed Case skin.');
  return range(ref,row.sha256);
 }
 return {templates,template,palette,skin};
}
